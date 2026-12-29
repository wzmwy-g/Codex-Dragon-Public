const offset=28800000,day=86400000
function periods(rows,mode,now){
 const p=[]
 if(mode===3){
  for(const [t,,,,,reset,used] of rows){
   if(!Number.isFinite(t)||t>now||!Number.isFinite(reset)||reset<=t||
      !Number.isFinite(used)||used<0||used>100)continue
   let v=p.at(-1)
   const normal=v&&t>=v.end
   const early=v&&!normal&&used<v.used&&Math.abs(reset-v.end)>60000
   if(!v||normal||early){
    if(early)v.end=t
    const start=early?t:Math.max(Math.min(t,reset-7*day),v?.end||0)
    p.push(v={start,end:reset,kind:early?'early':normal?'normal':'initial'})
   }
   Object.assign(v,{end:reset,used,at:t,reset})
  }
  return p.reverse()
 }
 if(!rows.length)return []
 for(let t=now;t>=rows[0][0];){
  const d=new Date(t+offset)
  d.setUTCHours(0,0,0,0)
  if(mode===1)d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7)
  if(mode===2)d.setUTCDate(1)
  const start=+d-offset
  if(mode===2)d.setUTCMonth(d.getUTCMonth()+1)
  p.push({start,end:mode===2?+d-offset:start+(mode===1?7:1)*day})
  t=start-1
 }
 return p
}
module.exports=function summarize(s,{mode=3,index=0}={}){
 const entries=Object.entries(s.devices).map(([id,d])=>({...d,local:id===s.id,rows:Object.values(d.days).flat()})).sort((a,b)=>Number(b.local)-Number(a.local))
 const all=entries.flatMap(d=>d.rows).sort((a,b)=>a[0]-b[0])
 const now=Date.now(),start=Math.floor((now+offset)/day)*day-offset
 const today={start,tokens:0,credits:0,local:0,unpriced:0}
 // The live quota is independent of the period selected in the dashboard.
 const cycles=periods(all,3,now)
 const list=mode===3?cycles:periods(all,mode,now)
 const latest=cycles[0]
 const cycle=latest && latest.start<=now && now<latest.end
  ? {start:latest.start,end:latest.end,credits:0,local:0} : null
 const weekly=s.enabled&&latest?{windowDurationMins:10080,observedAt:latest.at,
  resetsAt:latest.reset,usedPercent:latest.used,kind:latest.kind}:null
 index=Math.max(0,Math.min(list.length-1,index))
 const period=list[index]
 const rows=entries.map(d=>{
  let input=0,cache=0,out=0,credits=0,missing=0
  for(const [t,m,i,c,o] of d.rows){
   const amount=m==='gpt-6.3-astra'?((i-c)*200+c*10+o*1000)/1e6:null
   if(cycle && t>=cycle.start && t<=now && amount!==null){
    cycle.credits+=amount
    if(d.local)cycle.local+=amount
   }
   if(t>=start&&t<start+day){
    today.tokens+=i+o
    if(amount===null)today.unpriced+=i+o
    else {today.credits+=amount;if(d.local)today.local+=amount}
   }
   if(!period||t<period.start||t>=period.end)continue
   input+=i-c;cache+=c;out+=o
   if(amount!==null)credits+=amount
   else missing+=i+o
  }
  return {...d,input,cache,out,credits,missing,total:input+cache+out}
 })
 const sum=k=>rows.reduce((a,b)=>a+b[k],0),total=sum('total'),cost=sum('credits')
 const snap=mode===3?period:all.filter(r=>r[5]&&r[0]>=period?.start&&r[0]<period?.end).map(r=>({reset:r[5],used:r[6],at:r[0]})).at(-1)

 return {today,cycle,weekly,busy:s.busy,hasPass:!!s.hasPass,status:s.status,enabled:s.enabled,repo:s.repo,last:s.last,period,index,ranges:list.map(p=>[p.start,p.end]),count:list.length,snap,cost,total,missing:sum('missing'),rows:rows.map(({days,rows,...r})=>r)}
}
module.exports.periods=periods
