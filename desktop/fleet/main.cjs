const {safeStorage,ipcMain,app}=require('electron')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {Worker}=require('node:worker_threads')
// Resolve a credential only for the fixed GitHub host. Never persist GCM output.
function credential(repo){
 return new Promise((resolve,reject)=>{
  const child=require('node:child_process').execFile('git',['credential','fill'],{
   cwd:os.homedir(),timeout:15000,windowsHide:true,env:{...process.env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'never'}
  },(error,out)=>{
   const token=out?.match(/^password=(.+)$/m)?.[1]
   if(error||!token)reject(Error('未找到 GitHub 登录，请填写专用令牌'))
   else resolve(token)
  })
  child.stdin.on('error',()=>{})
  child.stdin.end('protocol=https\nhost=github.com\nusername='+repo.split('/')[0]+'\n\n')
 })
}
const {sync,merge,open,keyFor}=require('./sync.cjs')
module.exports=function start(isMainFrame){
 const dir=path.join(app.getPath('appData'),'WhaleUsageV1')
 fs.mkdirSync(dir,{recursive:true})
 function save(name,value){
  const f=path.join(dir,name)
  fs.writeFileSync(f+'.tmp',value);fs.renameSync(f+'.tmp',f)
 }
 function read(name){const f=path.join(dir,name);return fs.existsSync(f)?fs.readFileSync(f):null}
 const config=read('private.bin')
 let locked=false, cfg={id:require('node:crypto').randomBytes(16).toString('hex'),name:'本机'}
 if(config){try{cfg=JSON.parse(safeStorage.decryptString(config))}catch{locked=true}}
 let win,days={},devices={},files={},busy=false,status='正在读取本地日志',last=0
 if(cfg.repo){
  try{
   const key=keyFor(cfg.pass,cfg.repo)||Buffer.from(cfg.autoKey||'','hex')
   files=JSON.parse(read(cfg.id+'.json')||'{}')
   for(const [p,v] of Object.entries(files)){
    const part=open(key,p,v.data),d=devices[p.slice(0,32)]??={days:{},at:0}
    Object.assign(d.days,part.days)
    if(part.at>d.at)Object.assign(d,{name:part.name,at:part.at})
   }
  }catch{files={};devices={}}
 }
 function state(){
  const own={...devices[cfg.id]?.days}
  for(const [date,rows] of Object.entries(days))own[date]=merge(own[date],rows)
  return {devices:{...devices,[cfg.id]:{days:own,name:cfg.name}},id:cfg.id,repo:cfg.repo,hasPass:!!cfg.pass,status,last,busy,enabled:cfg.enabled}
 }
 function send(){if(win&&!win.isDestroyed())win.send('fleet-refresh')}
 let resetTimer
 function scheduleReset(){
  clearTimeout(resetTimer)
  if(!cfg.enabled)return
  const now=Date.now()
  let latest=0,reset=0
  for(const device of Object.values({...devices,local:{days}}))
   for(const rows of Object.values(device.days))
    for(const [at,,,,,end,used] of rows)
     if(at>latest&&at<=now&&end>at&&Number.isFinite(used)){latest=at;reset=end}
  if(reset>now&&reset-now<=8*86400000)
   resetTimer=setTimeout(()=>void tick(),reset-now+250).unref()
 }
 async function tick(){
  if(busy)return
  busy=true;status='统计中…';send()
  try{
   const report=await new Promise((resolve,reject)=>{
    const worker=new Worker(path.join(__dirname,'scan.mjs'),{workerData:{fleet:true}})
    worker.once('error',reject);worker.once('message',data=>{worker.terminate();resolve(data)})
    worker.postMessage([process.env.CODEX_HOME||path.join(os.homedir(),'.codex'),path.join(dir,'local')])
   })
   if(report.error)throw Error('读取日志失败 '+report.error)
   days=report.days
   if(cfg.enabled){
    status='正在同步加密用量…';send()
    const result=await sync({...cfg,token:cfg.token||await credential(cfg.repo)},days,files,(url,opts)=>require("electron").net.fetch(url,{...opts,cache:"no-store",credentials:"omit"}))
    if(result.autoKey&&cfg.autoKey!==result.autoKey){
     cfg.autoKey=result.autoKey;save('private.bin',safeStorage.encryptString(JSON.stringify(cfg)))
    }
    files=result.files;devices=result.devices;save(cfg.id+'.json',JSON.stringify(files))
    last=Date.now();status='已同步 · 每 5 分钟更新'
   }else status=locked?'系统密钥不可用，请使用原来的配置目录':cfg.repo?'已暂停 · 仅统计本机':'本地模式 · 未上传'
   if(report.skipped)status+=' · 部分记录无法解析'
  }catch(e){status='保留本地数据 · '+e.message}
  finally{busy=false;scheduleReset();save('last-status.txt',new Date().toISOString()+' '+status);send()}
 }
 ipcMain.handle('usage-action',async(e,action,arg)=>{
  if(!isMainFrame(e))return
  win=e.sender
  if(action==='reveal')return {value:cfg.pass||''}
  if(action==='copy'&&!cfg.pass)return {error:'未设置配对密码'}
  if(action==='copy' && cfg.pass){
   require('electron').clipboard.writeText(cfg.pass)
   const copied=cfg.pass
   setTimeout(()=>{const cb=require('electron').clipboard;if(cb.readText()===copied)cb.clear()},60000).unref()
   return {copied:true}
  }
  if(action==='read')return require('./summary.cjs')(state(),arg)
  if(busy)return {error:'请等待本次刷新结束'}
  if(action==='manual'){
   if(!cfg.enabled||!cfg.repo)return {error:'请先保存并开启同步'}
   const previous=last
   await tick()
   return last!==previous?{ok:true}:{error:status}
  }
  if(action==='resume'&&!cfg.repo)return {error:'请先配置仓库'}
  if(action==='save'||action==='stop'||action==='resume'){
   if(locked)return {error:'请使用原来的 Windows 用户和配置目录'}
   if(!safeStorage.isEncryptionAvailable()||safeStorage.getSelectedStorageBackend?.()==='basic_text')return {error:'系统安全存储不可用'}
   const next=action==='stop'?{...cfg,enabled:false}:{...cfg,...arg,enabled:true,id:cfg.id}
   if(next.enabled){
    if(next.repo!==cfg.repo||next.pass)delete next.autoKey
    if(!next.name)return {error:'请填全同步设置'}
    try{
     keyFor(next.pass,next.repo)
     if(next.pass!==cfg.pass||next.repo!==cfg.repo){
      busy=true
      const check=await sync({...next,token:next.token||await credential(next.repo)}, {}, {},(url,opts)=>require('electron').net.fetch(url,{...opts,credentials:'omit'}))
      if(check.autoKey)next.autoKey=check.autoKey
     }
    }catch(e){return {error:e.message}}finally{busy=false}
   }
   save('private.bin',safeStorage.encryptString(JSON.stringify(next)))
   if(next.repo!==cfg.repo||next.pass!==cfg.pass){files={};devices={};last=0}
   cfg=next
   if(action==='stop'){
    clearTimeout(resetTimer)
    status='已暂停 · 仅统计本机'
    save('last-status.txt',new Date().toISOString()+' '+status);send()
    return {ok:true}
   }
  }
  void tick();return {ok:true}
 })
 setInterval(tick,300000).unref();void tick()
}
