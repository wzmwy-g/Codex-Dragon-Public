import { spawn } from 'node:child_process';
import path from 'node:path';
import { createInterface } from 'node:readline';

// Only retain the weekly counters. The app server handles login itself.
export function officialWeek(result, at, accountId) {
  if (result?.accountId && accountId && result.accountId !== accountId) return null;
  const bucket = result?.rateLimitsByLimitId?.codex ?? result?.rateLimits;
  if (!bucket || bucket.limitId !== 'codex') return null;
  const w = [bucket.primary, bucket.secondary].find(x => x?.windowDurationMins === 10080);
  if (!w || !Number.isFinite(w.usedPercent) || w.usedPercent < 0 || w.usedPercent > 100 ||
      !Number.isSafeInteger(w.resetsAt) || w.resetsAt * 1000 <= at) return null;
  return { windowDurationMins:10080, usedPercent:w.usedPercent, remainingPercent:100-w.usedPercent,
    resetsAt:w.resetsAt*1000, observedAt:at, source:'codex-live' };
}

export function readOfficialWeek(exe, home, accountId) {
  if (!exe || !path.isAbsolute(exe)) return Promise.resolve(null);
  return new Promise(resolve => {
    let child, timer, done=false;
    function finish(value=null) {
      if(done)return;
      done=true;
      clearTimeout(timer);
      child?.stdin?.end();
      child?.stdout?.destroy();
      if(child?.pid && child.exitCode===null){
        const stop=setTimeout(()=>{if(child.exitCode===null)child.kill()},500);
        stop.unref();
      }
      resolve(value);
    }
    try {
      child=spawn(exe,['app-server'],{cwd:path.dirname(exe),windowsHide:true,
        env:{...process.env,CODEX_HOME:home},stdio:['pipe','pipe','ignore']});
      timer=setTimeout(()=>finish(),4000);
      child.once('error',()=>finish());
      child.once('close',()=>finish());
      child.stdin.on('error',()=>finish());
      const send=msg=>child.stdin.write(JSON.stringify({jsonrpc:'2.0',...msg})+'\n');
      const lines=createInterface({input:child.stdout,crlfDelay:Infinity});
      lines.on('line',line=>{
        if(done)return;
        let msg;
        try{msg=JSON.parse(line)}catch{return}
        if(msg.id===1 && msg.result){
          send({method:'initialized',params:{}});
          send({id:2,method:'account/rateLimits/read',params:{}});
        }else if(msg.id===2)finish(officialWeek(msg.result,Date.now(),accountId));
        else if(msg.id===1 && msg.error)finish();
      });
      send({id:1,method:'initialize',params:{clientInfo:{name:'codex_dragon',version:'0.4.1'},capabilities:{experimentalApi:true}}});
    } catch {finish()}
  });
}
