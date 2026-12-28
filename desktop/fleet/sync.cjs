const crypto=require('node:crypto'), z=require('node:zlib')
const branch='whale-data'
function keyFor(pass,repo){
 if(!/^[\w-]+\/codex-usage-sync$/i.test(repo)||typeof pass!=="string"||(pass && pass.length<8))throw Error('请输入 owner/codex-usage-sync 和至少 8 位的配对密码，或留空自动配对')
 if(!pass)return null
 return crypto.scryptSync(pass,'whale:v1:'+repo.toLowerCase(),32,{N:65536,maxmem:128*1024*1024})
}
function seal(key,path,value){
 const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv)
 cipher.setAAD(Buffer.from(path))
 const data=cipher.update(z.gzipSync(JSON.stringify(value)))
 return Buffer.concat([iv,data,cipher.final(),cipher.getAuthTag()]).toString('base64')
}
function open(key,path,b64){
 const b=Buffer.from(b64,'base64'),d=crypto.createDecipheriv('aes-256-gcm',key,b.subarray(0,12))
 d.setAAD(Buffer.from(path));d.setAuthTag(b.subarray(-16))
 try{return JSON.parse(z.gunzipSync(Buffer.concat([d.update(b.subarray(12,-16)),d.final()]),{maxOutputLength:64*1024*1024}))}
 catch{throw Error('解密失败，请核对两端的共享密码。未覆盖远端数据。')}
}
function merge(a=[],b=[]){
 const rows=new Map()
 for(const r of [...a,...b])rows.set(r.join('|'),r)
 return [...rows.values()].sort((x,y)=>x[0]-y[0])
}
async function sync(cfg,days,cache={},request=fetch){
 const {repo,token,id,name}=cfg;let key=keyFor(cfg.pass,repo)
 async function api(path,body,raw=false){
  const r=await request('https://api.github.com/repos/'+repo+path,{
   method:body?'PUT':'GET',body:body?JSON.stringify(body):undefined,redirect:'error',
   headers:{Authorization:'Bearer '+token,Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json','User-Agent':'Whale-Usage','Content-Type':'application/json'},signal:AbortSignal.timeout(25000)})
  if(!r.ok)throw Error('GitHub '+r.status+' · 检查私有仓库、分支及 Contents 读写权限；冲突将在下次重试')
  return raw?r.text():r.json()
 }
 if(!(await api('')).private)throw Error('已拒绝向公开仓库同步')
 const {tree,truncated}=await api('/git/trees/'+branch)
 if(truncated||!tree.some(t=>t.path==='.whale-store'))throw Error('缺少专用存储标记或目录不完整')
 const marker='.whale-pair-key'
 const auto=tree.some(t=>t.path===marker)
 if(auto&&key)throw Error('该仓库使用自动配对，请清空配对密码')
 if(!key){
  if(auto){
   const raw=await api('/contents/'+marker+'?ref='+branch,null,true)
   if(!/^[a-f0-9]{64}$/.test(raw))throw Error('自动配对密钥无效')
   key=Buffer.from(raw,'hex')
  }else{
   if(tree.some(t=>t.path.endsWith('.enc')))throw Error('已有加密数据，请填写原配对密码')
   key=crypto.randomBytes(32)
   await api('/contents/'+marker,{branch,message:'Initialize automatic pairing',content:Buffer.from(key.toString('hex')).toString('base64')})
  }
 }
 const files={...cache}
 for(const {path,sha} of tree){
  if(!/^[a-f0-9]{32}-\d{4}-\d\d\.enc$/.test(path)||files[path]?.sha===sha)continue
  const data=await api('/contents/'+path+'?ref='+branch,null,true)
  files[path]={sha,data}
 }
 const months={},devices={}
 for(const [day,rows] of Object.entries(days))(months[day.slice(0,7)]??={})[day]=rows
 for(const [path,{data}] of Object.entries(files)){
  const value=open(key,path,data),uid=path.slice(0,32)
  const device=devices[uid]??={days:{},at:0}
  if(value.at>device.at)Object.assign(device,{at:value.at,name:value.name})
  Object.assign(device.days,value.days)
 }
 for(const [month,part] of Object.entries(months)){
  const path=id+'-'+month+'.enc',old=files[path],prior=old&&open(key,path,old.data)
  const combined={...prior?.days}
  for(const [day,rows] of Object.entries(part))combined[day]=merge(combined[day],rows)
  if(prior?.name===name&&JSON.stringify(combined)===JSON.stringify(prior.days))continue
  const data=seal(key,path,{days:combined,name,at:Date.now()})
  const res=await api('/contents/'+path,{branch,message:'Update encrypted usage',sha:old?.sha,content:Buffer.from(data).toString('base64')})
  files[path]={sha:res.content.sha,data}
 }
 return {files,devices,autoKey:auto||!cfg.pass?key.toString('hex'):undefined}
}
module.exports={sync,merge,open,seal,keyFor}
