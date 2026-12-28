import fs from 'node:fs'
import path from 'node:path'
import {parentPort} from 'node:worker_threads'
import {quotaWindows} from '../../runtime/insights-worker.mjs'
import {createHash} from 'node:crypto'

// Store only usage attributes. A moved session keeps its cache key.
export function scan(home,dir){
 fs.mkdirSync(dir,{recursive:true})
 const files=new Map(), days={}, seen=new Set()
 let skipped=0
 for(const folder of ['sessions','archived_sessions']){
  const base=path.join(home,folder)
  if(!fs.existsSync(base))continue
  for(const rel of fs.readdirSync(base,{recursive:true})){
   if(!rel.endsWith('.jsonl'))continue
   const file=path.join(base,rel),key=createHash('sha256').update(path.basename(file)).digest('hex')
   files.set(key,file)
  }
 }
 for(const [key,file] of files){
  const target=path.join(dir,key+'.json'),stat=fs.statSync(file)
  let c={offset:0,rows:[],model:'unknown'}
  if(fs.existsSync(target))c=JSON.parse(fs.readFileSync(target))
  if(stat.size>c.offset){
   const fd=fs.openSync(file,'r')
   try{
    const buf=Buffer.alloc(512*1024)
    let pos=c.offset,tail=Buffer.alloc(0)
    while(pos<stat.size){
     const n=fs.readSync(fd,buf,0,Math.min(buf.length,stat.size-pos),pos)
     if(!n)break
     pos+=n
     const data=Buffer.concat([tail,buf.subarray(0,n)])
     let from=0,end
     while((end=data.indexOf(10,from))>=0){
      const line=data.subarray(from,end);from=end+1
      const prefix=line.subarray(0,256).toString()
      if(!prefix.includes('"token_count"')&&!prefix.includes('"turn_context"'))continue
      let r
      try{r=JSON.parse(line)}catch{skipped++;continue}
      const p=r.payload,t=Date.parse(r.timestamp)
      if(r.type==='turn_context'){c.model=p.model||'unknown';continue}
      if(r.type!=='event_msg'||p.type!=='token_count'||!Number.isFinite(t))continue
      const q=quotaWindows(p.rate_limits,t,t).find(w=>w.windowDurationMins===10080 && w.resetsAt)
      const a=p.info?.total_token_usage,b=p.info?.last_token_usage
      let v=[0,0,0]
      if(a && a.total_tokens!==c.prev?.total_tokens){
       v=['input_tokens','cached_input_tokens','output_tokens'].map(k=>Math.max(0,(a[k]||0)-(c.prev?.[k]||0)))
       if(!c.prev||a.total_tokens<c.prev.total_tokens){
        if(b)v=[b.input_tokens,b.cached_input_tokens||0,b.output_tokens]
       }
       c.prev=a
      }
      if(q||v[0]+v[2])c.rows.push([t,c.model,...v,q?.resetsAt||0,q?.usedPercent??null,a?.total_tokens||0])
     }
     tail=data.subarray(from)
     c.offset=pos-tail.length
    }
   }finally{fs.closeSync(fd)}
   fs.writeFileSync(target+'.tmp',JSON.stringify(c));fs.renameSync(target+'.tmp',target)
  }
 }
 // Retain historical observations when original logs are archived or removed.
 for(const name of fs.readdirSync(dir).filter(n=>n.endsWith('.json')).sort()){
  for(const row of JSON.parse(fs.readFileSync(path.join(dir,name))).rows){
   const id=row[0]+'-'+row[7]
   if(seen.has(id))continue
   seen.add(id)
   const day=new Date(row[0]+28800000).toISOString().slice(0,10)
   ;(days[day]??=[]).push(row.slice(0,7))
  }
 }
 for(const rows of Object.values(days))rows.sort((a,b)=>a[0]-b[0])
 return {days,skipped}
}
if(parentPort)parentPort.on('message',args=>{
 try{parentPort.postMessage(scan(...args))}catch(e){parentPort.postMessage({error:e.code||'SCAN'})}
})
