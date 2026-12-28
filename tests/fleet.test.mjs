import test from 'node:test'
import assert from 'node:assert/strict'
import {sync} from '../desktop/fleet/sync.cjs'
import summary from '../desktop/fleet/summary.cjs'
const {periods}=summary
test('Beijing calendar and reset change',()=>{
 const t=Date.UTC(2026,11,28,1),week=7*86400000
 const list=[[t,'m',2,0,1,t+week,0],[t+50000,'m',2,0,1,t+week+5000,2],[t+86400000,'m',1,0,1,t+week+86400000,0]]
 assert.equal(periods(list,0,t)[0].start,t-9*3600000)
 assert.equal(periods(list,1,t)[0].start,t-9*3600000)
 assert.equal(periods(list,2,t)[0].start,Date.UTC(2026,10,30,16))
 const cycles=periods(list,3,t+week)
 assert.equal(cycles.length,2);assert.equal(cycles[1].end,cycles[0].start)
})
for(const pass of ['','abcdefgh','test-only-long-password'])test('pass length '+pass.length+': two peers, no-op repeat, conflict retry, retained days and password mismatch',async()=>{
 const cfg={repo:'example/codex-usage-sync',name:'Device A',id:'a'.repeat(32),pass}
 const b={...cfg,name:'Device B',id:'b'.repeat(32)}
 const store={};let writes=0,conflict=false
 async function mock(url,options){
  const path=new URL(url).pathname.split('/').at(-1)
  if(options.body){
   if(conflict)return new Response('',{status:409})
   const body=JSON.parse(options.body)
   assert.equal(body.sha,store[path]?.sha)
   const data=Buffer.from(body.content,'base64').toString()
   assert.ok(!data.includes(cfg.name))
   store[path]={data,sha:String(++writes)}
   return Response.json({content:store[path]})
  }
  if(path==='whale-data')return Response.json({tree:[{path:'.whale-store'},...Object.entries(store).map(([path,x])=>({path,sha:x.sha}))]})
  if(store[path])return new Response(store[path].data)
  return Response.json({private:true})
 }
 const d={'2026-12-26':[[1,'m',40,30,1,0,null]]}
 await sync(cfg,d,{},mock)
 const second=await sync(b,d,{},mock)
 assert.deepEqual(second.devices[cfg.id].days,d)
 await sync(cfg,d,{},mock);assert.equal(writes,pass?2:3)
 conflict=true
 const more={'2026-12-27':[[2,'m',44,32,4,0,null]]}
 await assert.rejects(sync(cfg,more,{},mock),/409/)
 conflict=false;await sync(cfg,more,{},mock)
 const check=await sync(b,d,second.files,mock)
 assert.deepEqual(check.devices[cfg.id].days,{...d,...more})
 if(pass)await assert.rejects(sync({...cfg,pass:""},d,{},mock),/原配对密码/)
 await assert.rejects(sync({...cfg,pass:cfg.pass+'xxxxxxxx'},d,{},mock),/解密|自动配对/)
})

test('today is independent of the selected historical period and uses the Beijing day boundary',()=>{
 const start=Math.floor((Date.now()+28800000)/86400000)*86400000-28800000
 const row=(t,n)=>[t,'gpt-6.3-astra',n,0,0,0,null]
 const s={id:'a',devices:{a:{days:{x:[row(start-1,9000),row(start,3000)]}},b:{days:{x:[row(start,1000)]}}}}
 const result=summary(s,{mode:0,index:1})
 assert.equal(result.total,9000)
 assert.equal(result.today.tokens,4000)
 assert.equal(result.today.credits,0.8)
 assert.equal(result.today.local,0.6)
})
