import test from 'node:test'
import assert from 'node:assert/strict'
import summary from '../desktop/fleet/summary.cjs'
import fs from 'node:fs'
import vm from 'node:vm'
const box={module:{exports:{}},Date,AbortController,setTimeout,clearTimeout}
vm.runInNewContext(fs.readFileSync(new URL('../desktop/ui/subscription-view.js',import.meta.url),'utf8'),box)
const view=box.module.exports
const week=7*86400000
const row=(t,end,used)=>[t,'test',0,0,0,end,used]
const sample=(observedAt,resetsAt,usedPercent)=>({windowDurationMins:10080,observedAt,resetsAt,usedPercent})
test('weekly boundary, early reset and clock jitter stay separate',()=>{
 const t=Date.UTC(2025,0,1),end=t+week
 const cycles=summary.periods([row(t,end,41),row(t+1000,end+2000,42),
  row(t+2000,end+2000,40),row(end+2000,end+week,3),row(end+80000,end+week+80000,0),
  row(end+90000,end+week+90000,1),row(end+95000,end+week+94000,150)],3,end+100000)
 assert.deepEqual(cycles.map(c=>c.kind),['early','normal','initial'])
 assert.equal(cycles[1].end,cycles[0].start)
 assert.equal(cycles[0].used,1)
})
test('live week follows observation time across peers and ignores historical selection',()=>{
 const t=Date.now()-200000, end=t+week
 const devices={a:{days:{a:[row(t+90000,end+90000,0)]}},b:{days:{b:[row(t,end,45),row(t+week,end+week,50)]}}}
 const state={enabled:true,id:'b',devices}
 const s=summary(state,{mode:3,index:1})
 assert.equal(s.snap.used,45)
 assert.equal(s.weekly.usedPercent,0)
 assert.equal(summary(state,{mode:0}).weekly.observedAt,t+90000)
 assert.equal(summary({...state,enabled:false}).weekly,null)
})
test('bubble reacts to remote reset, ignores delayed older data, accepts newer local and clears on invalidation',async()=>{
 const t=Date.now()-250000
 let local=sample(t,t+week,54),boundary=0
 const store=view.createStore({fetchImpl:async()=>({ok:true,json:async()=>({ok:true,subscription:{available:true,fleetAfter:boundary,windows:[local]}})})})
 let bubble
 store.onChange(s=>{bubble=view.bubbleValues(s).quota_week_remaining})
 await store.refresh()
 assert.equal(bubble,'46.0%')
 store.setFleetWeek(sample(t+90000,t+week+90000,0))
 assert.equal(bubble,'100.0%')
 store.setFleetWeek(sample(t+1000,t+week,55))
 await store.refresh({force:true})
 assert.equal(bubble,'100.0%')
 local=sample(t+120000,t+week+90000,2)
 await store.refresh({force:true})
 assert.equal(bubble,'98.0%')
 store.invalidate()
 assert.equal(bubble,'未知')
 boundary=t+200000
 store.setFleetWeek(sample(t+180000,t+week+90000,5))
 await store.refresh()
 assert.equal(bubble,'98.0%')
})
test('deadline immediately hides expired percentage and forces another local scan',async()=>{
 let now=Date.UTC(2025,0,1),calls=0
 const timers=[],initial=sample(now,now+5000,86)
 const store=view.createStore({now:()=>now,schedule:(fn,ms)=>{const x={fn,ms};timers.push(x);return x},cancel:x=>{x.cancelled=true},
 fetchImpl:async()=>{calls++;return {ok:true,json:async()=>({ok:true,subscription:{available:true,windows:[initial]}})}}})
 await store.refresh()
 const timer=timers.find(x=>!x.cancelled&&x.ms===5000)
 now+=5000;timer.fn()
 assert.equal(view.bubbleValues(store.snapshot()).quota_week_remaining,'等待新快照')
 await store.refresh()
 assert.equal(calls,2)
})

test('bubble counts today across reset but shares only current cycle credits, even in history',()=>{
 const now=Date.UTC(2026,1,2,4),reset=now-3600000,end=reset+week
 const usage=(t,n,e,u)=>[t,'gpt-6.3-astra',n,0,0,e,u]
 const devices={a:{days:{a:[usage(reset,10000000,end,0)]}},
  b:{days:{b:[usage(reset-1000,30000000,now+86400000,50)]}}}
 const clock=Date.now
 try{
  Date.now=()=>now
  const s=summary({devices,id:'a'},{mode:3,index:1})
  box.window={whaleDaily:s.today,whaleCycle:s.cycle}
  const values=()=>view.bubbleValues({windows:[{windowDurationMins:10080,resetsAt:end}],tokens:{}})
  assert.equal(values().fleet_daily,'0.40 亿 Token')
  assert.equal(values().fleet_share,'100.0%')
  Date.now=()=>now+86400000
  assert.equal(values().fleet_share,'100.0%')
  assert.equal(values().fleet_daily,'—')
  devices.b.days.b.push(usage(now,30000000,end,5))
  box.window.whaleCycle=summary({devices,id:'a'},{mode:2}).cycle
  assert.equal(values().fleet_share,'25.0%')
  Date.now=()=>end
  assert.equal(values().fleet_share,'—')
  assert.equal(summary({devices,id:'a'}).cycle,null)
 }finally{Date.now=clock;delete box.window}
})
