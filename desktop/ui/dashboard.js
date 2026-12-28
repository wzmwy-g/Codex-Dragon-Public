(() => {
  'use strict';
  function init() {
    const menu=document.querySelector('.dshwv-menu'), account=window.WhaleAccountView,subscription=window.WhaleSubscriptionView;
    if(!menu||!account||!subscription||!window.WhaleLegacyUsage)return;
    const settings=menu.querySelector('.dshwv-menuview'),usageArea=menu.querySelector('.dshwv-usage-area'),header=menu.querySelector('.whale-account-menu');
    if(!settings||!usageArea||!header)return;
    const originalControls=[...settings.querySelectorAll('button,input,select,textarea')];
    menu.classList.add('whale-dashboard');header.querySelector('strong').textContent='小鲸鱼';
    let page='overview',generation=0,balance=null,lastNotice=null;
    const el=(parent,tag,value,cls)=>{const e=document.createElement(tag);if(value)e.textContent=value;if(cls)e.className=cls;parent.append(e);return e;};
    const nav=el(menu,'nav','','whale-dashboard-tabs');nav.setAttribute('role','tablist');nav.setAttribute('aria-label','小鲸鱼页面');header.after(nav);
    const scroll=el(menu,'div','','whale-dashboard-scroll');
    const overview=el(scroll,'section','','whale-overview');
    const overviewData=el(overview,'div','','whale-overview-data');
    const actions=el(overview,'div','','whale-dashboard-actions');
    const refreshButton=el(actions,'button','刷新');refreshButton.onclick=()=>refresh(true);
    const modeOpen=header.querySelector('.whale-mode-open');actions.append(modeOpen);
    const usage=el(scroll,'section','','whale-usage-page');usage.append(usageArea);
    let updateFleet=()=>{};
    if(window.whaleDesktop?.fleet){
      const box=el(usage,'section','','fleet-mini');usage.prepend(box);
      const bar=el(box,'div','','fleet-tabs'),body=el(box,'div');
      const reload=el(bar,'button','↻','fleet-sync');reload.title='刷新并同步';reload.setAttribute('aria-label',reload.title);
      const toggle=el(settings,'button','','pro-toggle');settings.prepend(toggle);
      toggle.setAttribute('role','switch');el(toggle,'strong','Pro 模式');el(toggle,'i');
      function paintPro(){
        toggle.setAttribute('aria-checked',String(account.pro));
        menu.classList.toggle('is-pro',account.pro);
      }
      toggle.onclick=()=>{account.setPro(!account.pro);paintPro();render()};
      paintPro();
      let mode=3,index=0,seq=0,byTokens=false;const opened=new Set();
      const buttons=['日','周','月','重置周期'].map((label,i)=>{
        const b=el(bar,'button',label);b.onclick=()=>{mode=i;index=0;updateFleet()};return b;
      });
      bar.append(reload);
      const fmt=t=>new Date(t+28800000).toISOString().slice(0,mode===3?16:10).replace('T',' ');
      const note=(p,t)=>el(p,'p',t,'whale-dashboard-note');
      const setup=el(settings,'details','','fleet-mini');el(setup,'summary','多设备同步 · GitHub');
      const desc=note(setup,'每 5 分钟同步。两台设备使用相同的配对密码、不同的名称。');
      function input(label,type='text'){
        const field=el(setup,'label',label),i=el(field,'input');i.type=type;i.autocomplete='off';return i;
      }
      const name=input('设备名'),repo=input('私有仓库 owner/codex-usage-sync'),pass=input('共享密码（至少 16 位）','password'),pat=input('专用令牌（留空使用 Git 登录）','password');
      const controls=el(setup,'div','','fleet-line'),msg=note(setup,'');
      async function act(action,arg){
        const result=await window.whaleDesktop.fleet(action,arg);
        msg.textContent=result?.error||(result?.copied?'已复制，60 秒后清空剪贴板':action==='copy'?'尚未设置密码':'');
        if(result?.ok){pass.value=pat.value='';updateFleet()}
      }
      el(controls,'button','保存同步').onclick=()=>act('save',{name:name.value.trim(),repo:repo.value.trim(),pass:pass.value,token:pat.value.trim()});
      el(controls,'button','复制配对密码').onclick=()=>act('copy');
      el(controls,'button','暂停').onclick=()=>act('stop');
      reload.onclick=()=>act('refresh');
      updateFleet=async()=>{
        const ticket=++seq,s=await window.whaleDesktop.fleet('read',{mode,index});
        if(!s||ticket!==seq)return;
        index=s.index;body.replaceChildren();
        if(!repo.value&&!setup.open)repo.value=s.repo||'';
        if(!name.value&&!setup.open)name.value=s.rows[0]?.name||'';
        desc.textContent=s.status;reload.title=s.status;
        buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mode)));
        if(s.period){
          const line=el(body,'div','','fleet-range');
          const move=(symbol,delta,label)=>{
            const b=el(line,'button',symbol);b.setAttribute('aria-label',label);
            b.disabled=index+delta<0||index+delta>=s.count;
            b.onclick=()=>{index+=delta;updateFleet()};
          };
          move('‹',1,'上一时段');
          const picker=el(line,'select');picker.setAttribute('aria-label','选择时间');
          const short=t=>fmt(t).slice(5).replace('-','/');
          s.ranges.forEach(([a,b],i)=>{
            const label=mode===0?fmt(a):mode===2?fmt(a).slice(0,7):short(a)+' – '+short(b-(mode===3?0:1));
            el(picker,'option',label).value=String(i);
          });
          picker.selectedIndex=index;picker.onchange=()=>{index=picker.selectedIndex;updateFleet()};
          move('›',-1,'下一时段');
          const total=el(body,'div','','fleet-focus'),nums=el(total,'div');
          el(nums,'small','总 Token');el(nums,'strong',s.total.toLocaleString('en-US'));
          el(nums,'span',s.cost.toLocaleString('en-US',{maximumFractionDigits:1})+' 估算积分');
          if(s.snap){
            const ring=el(total,'div','','fleet-ring');
            const left=Math.round(100-s.snap.used);
            ring.style.setProperty('--left',left+'%');ring.title='周额度快照 '+fmt(s.snap.at);
            el(ring,'strong',left+'%');el(ring,'small','周剩余');
          }
          const title=el(body,'div','','fleet-heading');el(title,'strong','设备占比');
          const switcher=el(title,'button',byTokens?'Token ⇄':'积分 ⇄');switcher.title='切换占比口径';
          switcher.onclick=()=>{byTokens=!byTokens;updateFleet()};
          const track=el(body,'div','','fleet-track');
          s.rows.forEach((r,i)=>{
            const color=['#475eb8','#22a798','#eaa34b','#9670bf'][i%4];
            const base=byTokens?s.total:s.cost,share=base?(byTokens?r.total:r.credits)/base*100:0;
            const segment=el(track,'i');segment.style.width=share+'%';segment.style.background=color;
            const d=el(body,'details','','fleet-device'),row=el(d,'summary');
            d.open=opened.has(r.name);d.ontoggle=()=>{if(d.isConnected)d.open?opened.add(r.name):opened.delete(r.name)};
            el(row,'i').style.background=color;el(row,'strong',r.name);
            if(r.local)el(row,'small','本机');
            el(row,'span',byTokens?r.total.toLocaleString():r.credits.toFixed(1));
            el(row,'b',base?share.toFixed(1)+'%':'—');
            for(const [k,label] of [['input','未缓存输入'],['cache','缓存输入'],['out','输出'],['total','Token']])metric(d,label,r[k].toLocaleString());
            if(!r.local&&r.at)note(d,'更新 '+fmt(r.at));
          });
          if(s.missing)note(body,'部分模型未计价');
        }else note(body,'暂无记录');
        if(!s.last||s.status.includes('保留'))note(body,s.status);
      };
      window.whaleDesktop.onFleet(updateFleet);updateFleet();
    }

    const fold=el(usage,'details','','fleet-fold');el(fold,'summary','本机近 7 天明细');const tokenUsage=el(fold,'section','','whale-token-usage');
    scroll.append(settings);settings.classList.add('whale-settings-page');
    // The legacy navigation button remains available from the API overview.
    const legacyNav=[...menu.children].find(e=>e.matches('[data-account-api]'));
    if(legacyNav)overview.append(legacyNav);
    const tabs={};const panels={overview,usage,settings};
    for(const [name,label] of [['overview','概览'],['usage','用量'],['settings','设置']]){
      const button=el(nav,'button',label);button.id='whale-tab-'+name;button.dataset.page=name;button.setAttribute('role','tab');button.setAttribute('aria-controls','whale-page-'+name);button.onclick=()=>select(name);tabs[name]=button;
      panels[name].id='whale-page-'+name;panels[name].setAttribute('role','tabpanel');panels[name].setAttribute('aria-labelledby',button.id);
    }
    nav.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
      const keys=Object.keys(tabs),current=keys.indexOf(page);const next=event.key==='Home'?0:event.key==='End'?2:(current+(event.key==='ArrowRight'?1:2))%3;
      event.preventDefault();select(keys[next]);tabs[keys[next]].focus();
    });
    const finite=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0;
    const token=value=>finite(value)?value.toLocaleString()+' token':'暂无记录';
    const date=value=>value&&Number.isFinite(new Date(value).getTime())?new Date(value).toLocaleString():'重置时间未知';
    const money=(value,currency=balance?.currency||'USD')=>{
      if(typeof value!=='number'||!Number.isFinite(value))return '暂不可用';
      const converted=window.WhaleMoney.convert(value,currency);
      if(converted===null)return '换算暂不可用';
      return converted>0&&converted<.01?'＜'+window.WhaleMoney.symbol()+'0.01':window.WhaleMoney.formatMoney(value,currency);
    };
    function metric(parent,label,value){const box=el(parent,'div','','whale-metric');el(box,'span',label);el(box,'strong',value);return box;}
    function render(){
      overviewData.replaceChildren();tokenUsage.replaceChildren();
      if(account.mode==='subscription'){
        const sub=subscription.snapshot(),grid=el(overviewData,'div','','whale-quota-grid');
        for(const w of sub.windows){
          const box=el(grid,'section','','whale-quota-box');
          el(box,'span',w.label);el(box,'strong','剩余 '+w.remainingText);
          if(w.remainingPercent!==null){const progress=el(box,'progress');progress.max=100;progress.value=w.remainingPercent;progress.setAttribute('aria-label',w.label+'剩余');}
          el(box,'small','重置：'+w.resetText);if(w.statusText)el(box,'small',w.statusText);
          if(w.observedAt)el(box,'small','观测：'+date(w.observedAt));
        }
        if(sub.status!=='ready'||sub.scanLimited||sub.windows.some(w=>w.stale))el(overviewData,'p',sub.reason,'whale-dashboard-note');
        metric(overviewData,'本轮已观测消耗',token(lastNotice?.tokens));
        const totals=sub.tokens;
        if(!account.pro)metric(tokenUsage,'滚动 5 小时',token(totals.last5Hours));metric(tokenUsage,'近 7 天',token(totals.total));
        for(const [key,label] of [['input','输入'],['output','输出'],['cachedInput','缓存输入'],['reasoningOutput','推理输出']])metric(tokenUsage,label,token(totals[key]));
        if(totals.complete===false)el(tokenUsage,'p','扫描尚不完整，仅显示部分记录。','whale-dashboard-note');
        const details=el(tokenUsage,'button','查看订阅额度详情');details.onclick=()=>window.dispatchEvent(new Event('whale-open-insights'));
      }else{
        const view=window.WhaleBalanceView.describe(balance||{}),connection=balance?.connectionInfo;
        if(connection?.name)el(overviewData,'p',connection.name+' · '+(connection.mode==='fixed'?'固定连接':'跟随 Codex'),'whale-connection-source');
        el(overviewData,'span',view.label,'whale-dashboard-label').title=balance?.balanceLabel||view.label;
        el(overviewData,'strong',view.message||money(view.balance),'whale-balance-number');
        if(balance?.stale)el(overviewData,'p','上次成功数据，等待更新','whale-dashboard-note');
        if(balance?.ok===false&&!view.message)el(overviewData,'p','暂时无法查询余额，请在设置中检查接口。','whale-dashboard-note');
        metric(overviewData,'今日已观测消耗',view.canObserve?money(view.todayUsage):'金额未知');
        metric(overviewData,'本轮已观测消耗',lastNotice?lastNotice.costState==='pending'?'待记账':lastNotice.costState==='unknown'?'金额未知':money(lastNotice.amount,lastNotice.currency):'暂无记录');
      }
    }
    async function refresh(manual=false){
      const own=++generation,mode=account.mode;refreshButton.disabled=true;
      try{
        if(mode==='subscription'){
          const result=await subscription.refresh({force:manual});
          if(own===generation&&account.mode===mode){render();if(manual)window.whaleToast?.(subscription.refreshMessage(result));}return;
        }
        const response=await fetch('/dsh-whale/balance.json'+(manual?'?refresh=1':''),{cache:'no-store'});
        if(!response.ok)throw Error('刷新失败');const data=await response.json();
        if(own!==generation||account.mode!==mode)return;
        balance=data;render();
      }catch{if(own===generation){if(mode==='api')balance={ok:false};render();}}
      finally{if(own===generation)refreshButton.disabled=false;}
    }
    function select(next){
      if(!panels[next])return;page=next;
      for(const [key,panel] of Object.entries(panels)){panel.hidden=key!==page;tabs[key].setAttribute('aria-selected',String(key===page));tabs[key].tabIndex=key===page?0:-1;}
      const api=account.mode==='api';usageArea.hidden=!api;fold.hidden=api;usage.querySelector('.fleet-mini')?.toggleAttribute('hidden',api);
      window.WhaleLegacyUsage.stop();
      if(page==='usage')updateFleet();
      if(page==='usage'&&api&&menu.classList.contains('dshwv-menu-open'))window.WhaleLegacyUsage.start();
      scroll.scrollTop=0;render();window.WhaleRendering?.presentFor(100);
    }
    window.WhaleDashboard={select,refresh,get page(){return page;}};
    let wasOpen=false;new MutationObserver(()=>{
      const open=menu.classList.contains('dshwv-menu-open');if(open===wasOpen)return;wasOpen=open;
      if(open){select(page);refresh();}else{window.WhaleLegacyUsage.stop();generation++;refreshButton.disabled=false;}
    }).observe(menu,{attributes:true,attributeFilter:['class']});
    window.addEventListener('whale-account-view',()=>{generation++;lastNotice=null;select(page);if(wasOpen)refresh();});
    subscription.onChange(()=>{if(account.mode==='subscription')render();});
    window.addEventListener('whale-turn-notice',event=>{lastNotice=event.detail;render();});
    window.addEventListener('whale-balance',event=>{balance=event.detail;if(account.mode==='api')render();});
    window.WhaleMoney.onChange(()=>{if(account.mode==='api')render();});
    setInterval(()=>{if(wasOpen&&page!=='settings')refresh();},30000);
    // Moving existing nodes preserves all original handlers and values.
    if(originalControls.some(control=>!settings.contains(control)))throw Error('Dashboard lost an existing settings control');
    select('overview');
  }
  if(document.readyState!=='complete')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
