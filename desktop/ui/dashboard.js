(() => {
  'use strict';
  function init() {
    const menu=document.querySelector('.dshwv-menu'), account=window.WhaleAccountView,subscription=window.WhaleSubscriptionView;
    if(!menu||!account||!subscription||!window.WhaleLegacyUsage)return;
    const settings=menu.querySelector('.dshwv-menuview'),usageArea=menu.querySelector('.dshwv-usage-area'),header=menu.querySelector('.whale-account-menu');
    if(!settings||!usageArea||!header)return;
    const originalControls=[...settings.querySelectorAll('button,input,select,textarea')];
    menu.classList.add('whale-dashboard');const updateName=()=>{
      const name=document.documentElement.dataset.pet==='codex'?'小龙娘':'小鲸鱼';
      header.querySelector('strong').textContent=name;document.title=name;
    };updateName();window.addEventListener('whale-style-change',updateName);
    let page='usage',generation=0,balance=null,lastNotice=null;
    const el=(parent,tag,value,cls)=>{const e=document.createElement(tag);if(value)e.textContent=value;if(cls)e.className=cls;parent.append(e);return e;};
    const nav=el(menu,'nav','','whale-dashboard-tabs');nav.setAttribute('role','tablist');nav.setAttribute('aria-label','挂件页面');header.after(nav);
    const scroll=el(menu,'div','','whale-dashboard-scroll');
    const apiSummary=el(scroll,'section','','whale-apiSummary');
    const apiData=el(apiSummary,'div','','whale-apiSummary-data');
    const actions=el(apiSummary,'div','','whale-dashboard-actions');
    const refreshButton=el(actions,'button','刷新');refreshButton.onclick=()=>refresh(true);
    const modeOpen=header.querySelector('.whale-mode-open');actions.append(modeOpen);
    const usage=el(scroll,'section','','whale-usage-page');usage.append(apiSummary,usageArea);
    let updateFleet=()=>{};
    if(window.whaleDesktop?.fleet){
      const box=el(usage,'section','','fleet-mini');usage.prepend(box);
      const bar=el(box,'div','','fleet-tabs'),body=el(box,'div');
      const reload=el(bar,'button','↻','fleet-sync');reload.title='刷新并同步';reload.setAttribute('aria-label',reload.title);
      const pictograms=[
        'M4 5h16v12H4z M9 21h6 M12 17v4 M8 9h8',
        'M4 10h4l5-5v14l-5-5H4z M16 9q3 3 0 6 M19 6q6 6 0 12',
        'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
        'M4 10a8 8 0 0 1 14-3l2 3 M20 5v5h-5 M20 14a8 8 0 0 1-14 3l-2-3 M4 19v-5h5',
        'M12 3l3 6 6 3-6 3-3 6-3-6-6-3 6-3z',
        'M12 3v9 M6.5 5.5a8.5 8.5 0 1 0 11 0'
      ];
      function icon(parent,i){
        const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
        svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',pictograms[i]);svg.append(path);parent.prepend(svg);
      }
      const groups=[...settings.querySelectorAll('.whale-menu-group')];
      groups.forEach((g,i)=>{g.open=false;icon(g.querySelector('summary'),i)});
      const toggle=el(settings,'button','','pro-toggle');settings.prepend(toggle);
      toggle.setAttribute('role','switch');el(toggle,'strong','Pro 模式');el(toggle,'i');icon(toggle,4);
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
      const setup=el(settings,'details','','fleet-mini fleet-pair');toggle.after(setup);
      const follow=settings.querySelector('.fleet-follow');
      if(follow){toggle.after(follow);icon(follow,0)}
      const login=settings.querySelector('.fleet-login');
      if(login){toggle.after(login);icon(login,5)}
      const heading=el(setup,'summary','多设备同步');icon(heading,3);
      const badge=el(heading,'span','','sync-badge');
      for(const g of [setup,...groups])g.addEventListener('toggle',()=>{
        if(!g.open)return;
        for(const other of [setup,...groups])if(other!==g)other.open=false;
        requestAnimationFrame(()=>{if(g.open)scroll.scrollTop+=g.getBoundingClientRect().top-scroll.getBoundingClientRect().top-4});
      });
      const desc=note(setup,'');
      function input(label,type='text'){
        const field=el(setup,'label',label),i=el(field,'input');i.type=type;i.autocomplete='off';return i;
      }
      const name=input('设备名'),repo=input('GitHub 私有仓库'),pass=input('配对密码','password'),pat=input('访问令牌','password');
      pass.placeholder='可选，至少 8 位或留空自动配对';pat.placeholder='可选，默认使用 Git 登录';
      let saved=false,edited=false,clear=false;
      pass.oninput=()=>{edited=true;clear=false};
      const controls=el(setup,'div','','fleet-line'),msg=note(setup,'');
      const save=el(controls,'button','保存并开启'),manual=el(controls,'button','手动更新');
      let state=null,pending='';
      function paintSync(){
        if(!state)return;
        const configured=!!state.repo,on=!!state.enabled,working=!!pending||state.busy;
        const changed=name.value.trim()!==(state.rows[0]?.name||'')||repo.value.trim()!==(state.repo||'')||clear||(edited&&!!pass.value)||!!pat.value.trim();
        save.textContent=pending==='save'?'保存中…':!configured?'保存并开启':!changed?'已保存':on?'保存修改':'保存并开启';
        save.disabled=!!working||!name.value.trim()||!repo.value.trim()||!changed;
        manual.disabled=!!working||!on;
        manual.textContent=pending==='manual'?'更新中…':'手动更新';
        pause.hidden=!configured;
        pause.disabled=!!working;
        pause.textContent=pending==='stop'?'暂停中…':pending==='resume'?'恢复中…':on?'暂停同步':'恢复同步';
        pause.classList.toggle('resume',!on);
        const problem=/保留|失败|不可用|无法/.test(state.status);
        badge.textContent=!on?(configured?'已暂停':'未配置'):state.busy?'同步中…':problem?'同步失败':'自动同步中';
        badge.dataset.tone=problem||(!on&&configured)?'warn':on?'on':'off';
        const last=state.last?'上次成功 '+new Date(state.last).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',second:'2-digit'}):'';
        desc.textContent=problem?state.status:!on?'仅统计本机':state.busy?state.status:[last,'每 5 分钟'].filter(Boolean).join(' · ');
      }
      setup.addEventListener('input',()=>{msg.textContent='';paintSync()});
      async function act(action,arg){
        pending=action;msg.textContent='';paintSync();
        const fields=[name,repo,pass,pat];
        if(action==='save')fields.forEach(f=>f.disabled=true);
        try{
          const result=await window.whaleDesktop.fleet(action,arg);
          if(result?.error){msg.textContent=result.error;return}
          if(result?.copied){msg.textContent='已复制，60 秒后清空剪贴板';return}
          if(action==='save'){hidePass();clear=edited=false;pass.value=pat.value='';name.value=arg.name;repo.value=arg.repo}
          if(action==='manual')msg.textContent='更新完成';
          await updateFleet();
        }catch{msg.textContent='操作失败，请重试'}
        finally{pending='';fields.forEach(f=>f.disabled=false);paintSync()}
      }
      save.onclick=()=>act('save',{name:name.value.trim(),repo:repo.value.trim(),...(clear||(edited&&pass.value)||!saved?{pass:pass.value}:{}),...(pat.value.trim()?{token:pat.value.trim()}:{})});
      manual.title='按已保存的设置立即同步';
      manual.onclick=()=>act('manual');
      const copyPass=el(controls,'button','复制配对密码');
      copyPass.onclick=()=>act('copy');
      const reveal=el(controls,'button','查看密码');
      let timer;
      function hidePass(){
        clearTimeout(timer);
        if(!edited)pass.value='';
        pass.type='password';reveal.textContent='查看密码';
      }
      reveal.onclick=async()=>{
        if(pass.type==='text')return hidePass();
        if(!edited)pass.value=(await window.whaleDesktop.fleet('reveal')).value;
        pass.type='text';reveal.textContent='隐藏密码';timer=setTimeout(hidePass,10000);
      };
      setup.addEventListener('toggle',()=>{if(!setup.open)hidePass()});
      const clearPass=el(controls,'button','清空密码');
      clearPass.onclick=()=>{hidePass();pass.value='';clear=edited=true;pass.placeholder='保存后使用自动配对';paintSync()};
      const pause=el(controls,'button','暂停同步');
      pause.onclick=()=>act(state.enabled?'stop':'resume');
      reload.onclick=()=>window.whaleDesktop.fleet('refresh');
      updateFleet=async()=>{
        const ticket=++seq,s=await window.whaleDesktop.fleet('read',{mode,index});
        if(!s||ticket!==seq)return;
        saved=s.hasPass;
        if(!edited)pass.placeholder=saved?'•••••••• 已设置，留空沿用':'可选，至少 8 位或留空自动配对';
        reveal.hidden=copyPass.hidden=clearPass.hidden=!saved;
        window.whaleDaily=s.today;
        window.whaleCycle=s.cycle;
        subscription.setFleetWeek?.(s.weekly);
        window.dispatchEvent(new Event('whale-daily-change'));
        index=s.index;body.replaceChildren();
        if(!state){repo.value=s.repo||'';name.value=s.rows[0]?.name||''}
        state=s;paintSync();
        reload.title=s.status;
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
          if(s.snap && index===0 && s.snap.reset<=Date.now()){
            el(total,'small','周额度等待新快照');
          }else if(s.snap){
            const ring=el(total,'div','','fleet-ring');
            const left=Math.round(100-s.snap.used);
            ring.style.setProperty('--left',left+'%');ring.title=(s.snap.kind==='early'?'提前重置 · ':s.snap.kind==='normal'?'正常重置 · ':'')+'周额度快照 '+fmt(s.snap.at);
            el(ring,'strong',left+'%');el(ring,'small','周剩余');
          }
          const title=el(body,'div','','fleet-heading');el(title,'strong','设备占比');
          const switcher=el(title,'button',byTokens?'Token ⇄':'积分 ⇄');switcher.title='切换占比口径';
          switcher.onclick=()=>{byTokens=!byTokens;updateFleet()};
          const track=el(body,'div','','fleet-track');
          s.rows.forEach((r,i)=>{
            const color=(document.documentElement.dataset.pet==='codex'?['#8b5ac8','#d596d6','#92678e','#a392dd']:['#475eb8','#22a798','#eaa34b','#9670bf'])[i%4];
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
      window.whaleDesktop.onFleet(async()=>{
        await updateFleet();
        if(!state?.busy && account.mode==='subscription')void subscription.refresh({force:true});
      });window.addEventListener('whale-style-change',updateFleet);updateFleet();
    }

    const fold=el(usage,'details','','fleet-fold');el(fold,'summary','本机近 7 天明细');const tokenUsage=el(fold,'section','','whale-token-usage');
    scroll.append(settings);settings.classList.add('whale-settings-page');
    menu.querySelector(':scope > [data-account-api]')?.remove();
    const tabs={};const panels={usage,settings};
    for(const [name,label] of [['usage','用量'],['settings','设置']]){
      const button=el(nav,'button',label);button.id='whale-tab-'+name;button.dataset.page=name;button.setAttribute('role','tab');button.setAttribute('aria-controls','whale-page-'+name);button.onclick=()=>select(name);tabs[name]=button;
      panels[name].id='whale-page-'+name;panels[name].setAttribute('role','tabpanel');panels[name].setAttribute('aria-labelledby',button.id);
    }
    nav.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
      const keys=Object.keys(tabs),current=keys.indexOf(page);const next=event.key==='Home'?0:event.key==='End'?keys.length-1:(current+(event.key==='ArrowRight'?1:-1)+keys.length)%keys.length;
      event.preventDefault();select(keys[next]);tabs[keys[next]].focus();
    });
    const finite=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0;
    const token=value=>finite(value)?value.toLocaleString()+' token':'暂无记录';
    
    const money=(value,currency=balance?.currency||'USD')=>{
      if(typeof value!=='number'||!Number.isFinite(value))return '暂不可用';
      const converted=window.WhaleMoney.convert(value,currency);
      if(converted===null)return '换算暂不可用';
      return converted>0&&converted<.01?'＜'+window.WhaleMoney.symbol()+'0.01':window.WhaleMoney.formatMoney(value,currency);
    };
    function metric(parent,label,value){const box=el(parent,'div','','whale-metric');el(box,'span',label);el(box,'strong',value);return box;}
    function render(){
      apiData.replaceChildren();tokenUsage.replaceChildren();
      if(account.mode==='subscription'){
        const sub=subscription.snapshot();
        const totals=sub.tokens;
        if(!account.pro)metric(tokenUsage,'滚动 5 小时',token(totals.last5Hours));metric(tokenUsage,'近 7 天',token(totals.total));
        for(const [key,label] of [['input','输入'],['output','输出'],['cachedInput','缓存输入'],['reasoningOutput','推理输出']])metric(tokenUsage,label,token(totals[key]));
        if(totals.complete===false)el(tokenUsage,'p','扫描尚不完整，仅显示部分记录。','whale-dashboard-note');
        const details=el(tokenUsage,'button','查看订阅额度详情');details.onclick=()=>window.dispatchEvent(new Event('whale-open-insights'));
      }else{
        const view=window.WhaleBalanceView.describe(balance||{}),connection=balance?.connectionInfo;
        if(connection?.name)el(apiData,'p',connection.name+' · '+(connection.mode==='fixed'?'固定连接':'跟随 Codex'),'whale-connection-source');
        el(apiData,'span',view.label,'whale-dashboard-label').title=balance?.balanceLabel||view.label;
        el(apiData,'strong',view.message||money(view.balance),'whale-balance-number');
        if(balance?.stale)el(apiData,'p','上次成功数据，等待更新','whale-dashboard-note');
        if(balance?.ok===false&&!view.message)el(apiData,'p','暂时无法查询余额，请在设置中检查接口。','whale-dashboard-note');
        metric(apiData,'今日已观测消耗',view.canObserve?money(view.todayUsage):'金额未知');
        metric(apiData,'本轮已观测消耗',lastNotice?lastNotice.costState==='pending'?'待记账':lastNotice.costState==='unknown'?'金额未知':money(lastNotice.amount,lastNotice.currency):'暂无记录');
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
      const api=account.mode==='api';apiSummary.hidden=!api;usageArea.hidden=!api;fold.hidden=api;usage.querySelector('.fleet-mini')?.toggleAttribute('hidden',api);
      window.WhaleLegacyUsage.stop();
      if(!api)updateFleet();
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
    select('usage');
  }
  if(document.readyState!=='complete')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
