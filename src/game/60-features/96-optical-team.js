/* ---------- The optical engineering team ----------
   A department of its own, from Big League on, and never cheap: optical engineers cost at least $1.2M a year. Once hired
   they take the intern's optical orders over (optics, line systems and optics swaps, handing back waves) and add two of
   their own: bigger leased waves where a wave runs hot, and new routes. Every week they look at what the Lambda Bazaar's
   buyers want between your POPs, add what you pay for leased waves on that route, and plan the routes that pay back
   within your limit: dug fiber on land, your own cable under the sea. They put each in front of you, or build it on
   their own (a switch), within a yearly budget and as many projects at a time as the team can run. And now and then
   they get something wrong: a fat-fingered config darkens a fiber for a day, a build slips, a build costs more. Bigger
   teams run more projects and slip less. Every roll is a hash of the day, so a game without a team keeps its random
   stream (as the sales desk does). S.optx: size, hired, mode (ask|auto), bud (a year's build budget), pay (months a
   route may take to pay back), yr and spent (this year's builds), jobs (links they are building), prop (routes waiting
   for you), log. */
const OPTX={
 s:{i:'🔦',n:N_('optx.s_n'),d:N_('optx.s_d'),mo:100000,proj:1,up:1,err:90},
 m:{i:'🔬',n:N_('optx.m_n'),d:N_('optx.m_d'),mo:250000,proj:2,up:2,err:180},
 l:{i:'🛰️',n:N_('optx.l_n'),d:N_('optx.l_d'),mo:580000,proj:4,up:3,err:360},
};
const OPTX_LV=4,OPTX_BUD=[1e6,5e6,20e6,100e6,0],OPTX_PAY=[24,36,60],OPTX_NS=[1,2,3,4,6,8,12,16],OPTX_PROPS=3,OPTX_LOG=12,OPTX_MISS=['dark','slip','over'];
const optxNew=()=>({size:null,hired:0,mode:'ask',bud:5e6,pay:36,yr:0,spent:0,jobs:[],prop:[],log:[]});
const optxOn=()=>!!(S&&S.optx&&own(OPTX,S.optx.size));
const optxCanHire=()=>glassLvl()>=OPTX_LV&&rule('clock');
const optxN=()=>optxOn()&&opsAdvOk()&&OPTX_NS.includes(S.optx.n)?S.optx.n:1;
const optxMo=()=>optxOn()?OPTX[S.optx.size].mo*optxN():0;
const optxUp=()=>optxOn()?OPTX[S.optx.size].up*optxN():1;
const optxR=q=>(hstr(((S&&S.asn)||0)+'|optx|'+q)%100000)/100000;
// The links the team is still building, and whether it has room for another project.
const optxJobs=()=>{const T=S.optx;return T?S.links.filter(l=>T.jobs.includes(l.id)&&l.ready>S.day):[];};
const optxProj=()=>optxOn()?OPTX[S.optx.size].proj*optxN():0;
const optxBusy=()=>optxJobs().length>=optxProj();
// "No limit" is 0, as the standing orders' budgets.
const optxLeft=()=>{const T=S.optx;return T.bud?Math.max(0,T.bud-T.spent):Infinity;};
// The upgrades a cable that long needs to light (a better terminal, more engineering), or null if no design reaches.
const optxUps=km=>{const n=subNeed(km);return n?{terminal:n.includes('terminal'),engineering:n.includes('engineering')}:null;};
/* What a route between two of your POPs would cost and bring, built by the team: dug fiber on land (up to 1,500 km,
   ROADM where it is unlocked), your own cable under the sea where you may lay one. mo: what the Bazaar's buyers want
   there at today's prices after the broker's cut, plus the leased waves on that route it would replace, less its own
   upkeep. null where the team cannot build it. */
function optxQuote(a,b){if(noTalk(a,b))return null;const sub=isSub(a,b),k=a<b?a+'|'+b:b+'|'+a;
  const lease=S.links.filter(l=>l.kind==='wave'&&!l.fwv&&edgeKey(l)===k).reduce((s,l)=>s+(l.mo||0),0);
  let ownQ=null;
  if(sub){if(!ownCabWhy(a,b)){const u=optxUps(seaQuote(a,b,'standard').km);if(u){const q=seaQuote(a,b,'standard',u),km=q.km,cost=q.cost,days=q.days,up0=Math.round(km*OWNCAB_OM);
    const r=cmRoute(a,b),sell=cmBuildVal(r,cmBuildG(km,true,u))*mkt()*cmCut(),mo=Math.round(sell+lease-up0);
    if(mo>0)ownQ={k,a,b,sub:true,km:Math.round(km),cost:Math.round(cost),days,mo,pb:Math.ceil(cost/mo)};}}}
  else{const km=landKm(a,b),sys=techOk('sys','roadm',DF_SYS.roadm.lvl)?'roadm':'lite';
    if(km<=1500&&dfAllowed(a,b)&&glassLvl()>=2&&sysSpanOk(sys,km)&&!glassNoWhy(km,false,true)){
      const cost=digCost(km)+sysCost(sys)+ampCount(km)*ampUp(true)*sysHx(sys),days=dfBuildDays(km),up0=Math.round(km*0.15);
      const r=cmRoute(a,b),sell=cmBuildVal(r,cmBuildG(km,false,null))*mkt()*cmCut(),mo=Math.round(sell+lease-up0);
      if(mo>0)ownQ={k,a,b,sub:false,km:Math.round(km),cost:Math.round(cost),days,mo,pb:Math.ceil(cost/mo)};}}
  const payLim=S.optx?S.optx.pay:Infinity;
  if(ownQ&&ownQ.pb<=payLim)return ownQ;
  if(lease>0&&!modeOn('autarky')&&dfAllowed(a,b)&&glassLvl()>=2&&S.pops[a]&&S.pops[b]&&RG[S.pops[a].rgen||0].cls>=1&&RG[S.pops[b].rgen||0].cls>=1){
    const sc=sub?subDfCable(a,b):null,km=sc?sc.km:landKm(a,b),sys=techOk('sys','roadm',DF_SYS.roadm.lvl)?'roadm':'lite';
    if(sysSpanOk(sys,km)&&!glassNoWhy(km,!!sc,false)){
      let rg=0;const probe={a,b,kind:'df',own:false,sys,ch:[],km,sub:!!sc,ready:0,cut:0,day:S.day,regen:0};
      while(!Object.keys(OPT).some(o=>!chWhy(probe,o))&&!sc&&rg<REGEN_MAX){rg++;probe.regen=rg;}
      if(Object.keys(OPT).some(o=>!chWhy(probe,o))){
        const cost=sysCost(sys)+ampCount(km)*ampUp(false)*sysHx(sys)+rg*REGEN_COST,up0=dfLeaseAB(a,b,km)+ampCount(km)*AMP_MO+rg*REGEN_MO,mo=Math.round(lease-up0);
        if(mo>0)return {k,a,b,sub:!!sc,iru:true,rg,km:Math.round(km),cost:Math.round(cost),days:leadDays(IRU_DAYS),mo,pb:Math.ceil(cost/mo)};}}}
  return ownQ;}
/* The week's plan: N-1 maxed-out C+L relief routes first, then leased-wave replacement routes ranked by monthly
   savings (so expensive subsea/trunk waves aren't starved by short land routes), then ROI-ranked speculative routes.
   optxPlanRun() yields DAY_REST across chunks so huge 300+ POP networks never freeze the UI thread. */
function* optxPlanRun(fastOnly){const T=S.optx,ps=Object.keys(S.pops).sort(),dfByE=new Map(),lease=new Map(),wCnt=new Map(),d=S.day,w=[],p0=[];
  for(const l of S.links){const k=edgeKey(l);
    if(l.kind==='df')(dfByE.get(k)||dfByE.set(k,[]).get(k)).push(l);
    else if(l.kind==='wave'&&!l.fwv){lease.set(k,(lease.get(k)||0)+(l.mo||0));wCnt.set(k,(wCnt.get(k)||0)+1);}}
  const have=new Set(dfByE.keys()),qh=qlHotSet(),fu=fiberUse();
  const canRoute=(a,b,sub,ls)=>{if(!sub)return glassLvl()>=2&&dfAllowed(a,b)&&(landKm(a,b)<=1500||(ls>0&&!modeOn('autarky')));
    const canCab=cabOpen()&&seaCab(a,b)&&landing(a)&&landing(b)&&!geoGateCc(a,b)&&!geoOwnCabWhy(a,b);
    const canIru=ls>0&&!modeOn('autarky')&&glassLvl()>=2&&dfAllowed(a,b);return canCab||canIru;};
  // P0: N-1 Safe-Metro/Cut bottleneck routes AND Level 15 Fast-Routes hops that need low-latency self-built glass.
  if(T.mode==='auto'){
    for(const h of qlLatHops()){if(!h.popA||!h.popB||dfByE.has(h.k)||noTalk(h.a,h.b)||cnCity(h.a)||cnCity(h.b))continue;
      if(RG[S.pops[h.a].rgen||0].cls<1||RG[S.pops[h.b].rgen||0].cls<1)continue;
      const cabs=cablesOk(h.a,h.b),fastCab=cabs.length?Math.min(...cabs.map(c=>c.km*(CAB[c.cid].lat||1)/200)):Infinity;
      const needOwn=modeOn('autarky')||(h.sub?fastCab>h.flMs*1.16:landKm(h.a,h.b)*1.3/200>h.flMs*1.16);
      if(!needOwn)continue;
      if(h.sub){if(!cabOpen()||!seaCab(h.a,h.b)||!landing(h.a)||!landing(h.b)||geoGateCc(h.a,h.b)||geoOwnCabWhy(h.a,h.b))continue;}
      else if(glassLvl()<2||!dfAllowed(h.a,h.b)||landKm(h.a,h.b)>1500)continue;
      p0.push({a:h.a,b:h.b,ls:lease.get(h.k)||1,v:2e9,lowlat:h.sub});}
    for(const k of qh.L){const dfs=dfByE.get(k),wn=wCnt.get(k)||0;
      const needPar=dfs&&dfs.length<3&&dfs.every(l=>l.ready<=d&&l.sys==='cl'&&dfRoom(l,fu)<=0);
      const needWaveDf=!dfs&&wn>=6;
      if(!needPar&&!needWaveDf)continue;
      const [a,b]=k.split('|');if(!S.pops[a]||!S.pops[b]||noTalk(a,b)||cnCity(a)||cnCity(b))continue;
      if(RG[S.pops[a].rgen||0].cls<1||RG[S.pops[b].rgen||0].cls<1)continue;
      const sub=isSub(a,b);if(!canRoute(a,b,sub,lease.get(k)||1))continue;
      if(!p0.some(x=>(x.a<x.b?x.a+'|'+x.b:x.b+'|'+x.a)===k))p0.push({a,b,ls:lease.get(k)||1,v:1e9+(lease.get(k)||0)});}}
  const p0Set=new Set(p0.map(x=>x.a<x.b?x.a+'|'+x.b:x.b+'|'+x.a));
  for(const [k,ls] of lease){if(have.has(k)||p0Set.has(k))continue;const [a,b]=k.split('|');if(!S.pops[a]||!S.pops[b]||noTalk(a,b)||cnCity(a)||cnCity(b))continue;
    if(RG[S.pops[a].rgen||0].cls<1||RG[S.pops[b].rgen||0].cls<1)continue;
    const sub=isSub(a,b);if(!canRoute(a,b,sub,ls))continue;
    const r=cmRoute(a,b),v=CM_P.reduce((s,p)=>s+cmDem(r,p,d)*cmList(r,p),0)+ls;
    w.push({a,b,ls,v});}
  w.sort((x,y)=>y.ls-x.ls||y.v-x.v||(x.a+x.b<y.a+y.b?-1:1));
  let fresh=typeof Worker==='undefined'||SEA_SURVEY.failed?1:8;const out=[];
  const evalList=function*(list,pri,ignorePay){let n=0;for(const x of list){
    if(isSub(x.a,x.b)&&seaCab(x.a,x.b)&&landing(x.a)&&landing(x.b)){seaSync();if(!SEA_NAV.routes.has(seaKey(x.a,x.b))&&!SEA_SURVEY.pending.has(seaKey(x.a,x.b))){if(fresh<=0)continue;fresh--;}}
    let q=null;
    if(x.lowlat&&!ownCabWhy(x.a,x.b)){const u=optxUps(seaQuote(x.a,x.b,'lowlat').km);
      if(u){const sq=seaQuote(x.a,x.b,'lowlat',u);q={k:x.a<x.b?x.a+'|'+x.b:x.b+'|'+x.a,a:x.a,b:x.b,sub:true,lowlat:true,km:Math.round(sq.km),cost:Math.round(sq.cost),days:sq.days,mo:Math.max(1,Math.round(x.ls)),pb:1};}}
    if(!q)q=optxQuote(x.a,x.b);
    if(!q&&ignorePay&&!modeOn('autarky')&&dfAllowed(x.a,x.b)&&glassLvl()>=2){
      const sub=isSub(x.a,x.b),sc=sub?subDfCable(x.a,x.b):null,km=sc?sc.km:landKm(x.a,x.b),sys=techOk('sys','roadm',DF_SYS.roadm.lvl)?'roadm':'lite';
      if(sysSpanOk(sys,km)&&!glassNoWhy(km,!!sc,false))q={k:x.a<x.b?x.a+'|'+x.b:x.b+'|'+x.a,a:x.a,b:x.b,sub:!!sc,iru:true,rg:0,km:Math.round(km),cost:Math.round(sysCost(sys)+ampCount(km)*ampUp(false)*sysHx(sys)),days:leadDays(IRU_DAYS),mo:1,pb:1};}
    if(q&&(ignorePay||q.pb<=T.pay))out.push({...q,pri});
    if(++n%2===0)yield DAY_REST;}};
  yield* evalList(p0.slice(0,24),2,true);
  yield* evalList(w.slice(0,64),1,false);
  if(!fastOnly&&T&&T.spec){
    const c=[];let step=0;
    for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++){
      if(++step%500===0)yield DAY_REST;
      const a=ps[i],b=ps[j],k=a+'|'+b;if(have.has(k)||lease.has(k)||noTalk(a,b)||cnCity(a)||cnCity(b))continue;
      const sub=isSub(a,b);if(!canRoute(a,b,sub,0))continue;
      const r=cmRoute(a,b),v=CM_P.reduce((s,p)=>s+cmDem(r,p,d)*cmList(r,p),0);
      const km=sub?Math.max(500,kmBetween(a,b)*1.3):Math.max(200,landKm(a,b)),est=sub?km*10000:km*4000;
      c.push({a,b,v,roi:v/est});}
    c.sort((x,y)=>y.roi-x.roi||y.v-x.v||(x.a+x.b<y.a+y.b?-1:1));
    yield* evalList(c.slice(0,48),0,false);}
  return out.sort((x,y)=>(y.pri||0)-(x.pri||0)||(x.pri===1?y.mo-x.mo||x.pb-y.pb:x.pb-y.pb||y.mo-x.mo));}
function optxPlan(){const g=optxPlanRun(false);for(;;){const s=g.next();if(s.done)return s.value;}}
// The build itself: the player's own order (orderDf / orderCable), muted, so it costs what the click costs. true if laid.
function optxBuild(q){const n0=S.links.length,c0=S.cash;
  opsQuiet(()=>{const ui={p:UI.pending,m:UI.lmode,s:UI.dfSrc,y:UI.dfSys,d:UI.seaDesign,t:UI.seaterminal,e:UI.seaengineering,r:UI.dfStr,h:UI.dfHc};UI.dfStr=UI.dfHc=false;
    try{UI.pending={a:q.a,b:q.b};UI.lmode='df';
      if(q.iru){UI.dfSrc='lease';UI.dfSys=techOk('sys','roadm',DF_SYS.roadm.lvl)?'roadm':'lite';ACT.orderDf();
        if(q.rg>0&&S.links.length>n0){const lid=S.links.at(-1).id;for(let i=0;i<q.rg;i++)ACT.regen({id:lid,d:1});}}
      else if(q.sub){const des=q.lowlat?'lowlat':'standard',u=optxUps(seaQuote(q.a,q.b,des).km);if(!u)return;UI.dfSrc='cable';UI.seaDesign=des;UI.seaterminal=u.terminal;UI.seaengineering=u.engineering;ACT.orderCable();}
      else{UI.dfSrc='build';UI.dfSys=techOk('sys','roadm',DF_SYS.roadm.lvl)?'roadm':'lite';ACT.orderDf();}}
    finally{UI.pending=ui.p;UI.lmode=ui.m;UI.dfSrc=ui.s;UI.dfSys=ui.y;UI.seaDesign=ui.d;UI.seaterminal=ui.t;UI.seaengineering=ui.e;UI.dfStr=ui.r;UI.dfHc=ui.h;}});
  if(S.links.length<=n0)return false;const l=S.links.at(-1),T=S.optx;T.jobs.push(l.id);T.spent+=Math.max(0,c0-S.cash);T.prop=T.prop.filter(p=>p.k!==q.k);return true;}
/* A mistake, now and then (one day in 90 for a small team, 360 for a large one): a fat-fingered config darkens a lit
   fiber until tomorrow (only one with another way around it), a build slips one to four weeks, or costs 5 to 15% more.
   Nothing a save cannot recover from. */
function optxOops(d){const T=S.optx,P=OPTX[T.size];if(optxR(d+'|e')>=1/P.err)return null;
  const lit=S.links.filter(l=>l.kind==='df'&&!linkDown(l)&&(l.ch||[]).length&&!S.biz.some(b=>b.link===l.id)&&opsAround(l)),jobs=optxJobs();
  const ks=OPTX_MISS.filter(k=>k==='dark'?lit.length:jobs.length);if(!ks.length)return null;
  const k=ks[Math.floor(optxR(d+'|k')*ks.length)],pickL=a=>a[Math.floor(optxR(d+'|l')*a.length)];
  if(k==='dark'){const l=pickL(lit);l.eqDown=S.day+1;return {k,w:l.a+'|'+l.b};}
  const l=pickL(jobs);
  if(k==='slip'){const n=7+Math.floor(optxR(d+'|n')*22);if(l.sub)setCableReady(l,l.ready+n);else l.ready+=n;return {k,w:l.a+'|'+l.b,n};}
  const c=Math.round((!l.own?(l.mo||0)*2:l.sub?(l.paid||ownCabCost(l.km)):digCost(l.km))*(0.05+0.1*optxR(d+'|o')));S.cash-=c;T.spent+=c;return {k,w:l.a+'|'+l.b,c};}
const optxMissLine=m=>tr({dark:N_('optx.m_dark'),slip:N_('optx.m_slip'),over:N_('optx.m_over')}[m.k],{where:opsWhere(m.w,m.k),n:m.n||0,cost:fmt$(m.c||0)});
const optxLine=e=>{const parts=e.r.map(([k,n,w])=>trn(OPS_SAY[k],n,{where:w.map(x=>opsWhere(x,k)).join(', ')}));
  return (parts.length?tr('optx.l_line',{list:parts.join(', ')}):e.m?'':tr('optx.l_quiet'))+(e.m?(parts.length?' ':'')+optxMissLine(e.m):'')+opsPaid(e);};
// Automatically rush under-construction own land fibers (extra crews) and subsea cables (night shift + 2nd lay ship),
// paying full real costs within the yearly build budget and cash floor.
function optxRush(X){const T=S.optx;if(!T||!T.rush||!opsAdvOk())return;
  for(const l of S.links){if(l.kind!=='df'||!l.own||!(l.ready>S.day))continue;
    if(!l.sub){const k=crewSteps(l);if(k>0){const unit=crewCost(l),c0=S.cash,allCost=k*unit;
      if(allCost<=optxLeft()&&S.cash-allCost>=S.ops.floor){opsQuiet(()=>ACT.crews({id:l.id,all:true}));}
      else{for(let i=0;i<k;i++){if(unit>optxLeft()||S.cash-unit<S.ops.floor)break;opsQuiet(()=>ACT.crews({id:l.id}));}}
      const spent=Math.max(0,c0-S.cash);if(spent>0){T.spent+=spent;X.up+=spent;X.did('rush',l.a+'|'+l.b);}}}
    else{const k=prepSteps(l);if(k>0){const unit=prepCost(l),c0=S.cash,allCost=k*unit;
        if(allCost<=optxLeft()&&S.cash-allCost>=S.ops.floor){opsQuiet(()=>ACT.seaRush({id:l.id,all:true}));}
        else{for(let i=0;i<k;i++){if(unit>optxLeft()||S.cash-unit<S.ops.floor)break;opsQuiet(()=>ACT.seaRush({id:l.id}));}}
        const spent=Math.max(0,c0-S.cash);if(spent>0){T.spent+=spent;X.up+=spent;X.did('rush',l.a+'|'+l.b);}}
      const q=layQuote(l);if(q&&q.cost<=optxLeft()&&S.cash-q.cost>=S.ops.floor){const c0=S.cash;opsQuiet(()=>ACT.layShip({id:l.id}));
        const spent=Math.max(0,c0-S.cash);if(spent>0){T.spent+=spent;X.up+=spent;X.did('rush',l.a+'|'+l.b);}}}}}
// The team's day, after the intern's: its orders, the week's plan on Wednesdays (built or proposed), and a mistake now and then.
function* optxRun(d){if(!optxOn())return;const T=S.optx;opsMonth(d);const y=Math.floor(d/365);if(y!==T.yr){T.yr=y;T.spent=0;}
  T.jobs=T.jobs.filter(id=>S.links.some(l=>l.id===id&&l.ready>d));
  const X=opsShift();yield* opsOrders(OPS_ORDER.filter(opsTeam),X,'optx');
  if(d%7===2||(T.mode==='auto'&&!optxBusy())){const plan=yield* optxPlanRun(d%7!==2);yield DAY_REST;
    if(T.mode==='auto'){for(const q of plan){if(optxBusy())break;if(q.cost>optxLeft()||S.cash-q.cost<S.ops.floor)continue;const c0=S.cash,m0=opsMoNow();if(optxBuild(q)){X.did('build',q.a+'|'+q.b);X.up+=c0-S.cash;X.mo+=opsMoNow()-m0;X.dirty=true;}}}
    else{const old=new Set(T.prop.map(p=>p.k));T.prop=plan.slice(0,OPTX_PROPS);const nw=T.prop.find(p=>!old.has(p.k));
      if(nw)toast(esc(tr('optx.prop_new',{route:cmRouteName(nw),n:nw.pb})),'info',[{l:tr('optx.title'),act:'optxOpen',args:{}}]);}}
  if(T.rush)optxRush(X);
  const m=optxOops(d);if(m){X.dirty=true;toast(esc(optxMissLine(m)),'warn',[{l:tr('optx.title'),act:'optxOpen',args:{}}]);logNote(esc(optxMissLine(m)),'',[],{a:'optx'});}
  const qk=qlKind();
  if(X.dirty&&!(!window.__TUBES_TEST__&&UI.speed>=4&&S.links.length>=200&&qk!=='tidy'&&qk!=='lean'&&qk!=='port'))yield;
  const e={d,r:[]};for(const [k,x] of X.r)e.r.push([k,x.n,x.w]);if(X.broke.size)e.r.push(['broke',X.broke.size,[...X.broke]]);if(m)e.m=m;
  if(X.up)e.up=Math.round(X.up);if(Math.round(X.mo))e.mo=Math.round(X.mo);
  if(e.r.length||e.m){T.log.unshift(e);T.log.length=Math.min(T.log.length,OPTX_LOG);}}
// Saves are untrusted: a known size, values from the lists, jobs that are links, proposals priced again when they are next planned.
function optxFix(s){const o=s.optx&&typeof s.optx==='object'&&!Array.isArray(s.optx)?s.optx:{},n=optxNew(),ids=new Set(s.links.map(l=>l.id));
  n.size=typeof o.size==='string'&&own(OPTX,o.size)?o.size:null;if(n.size&&OPTX_NS.includes(o.n)&&o.n>1)n.n=o.n;if(o.rush===true)n.rush=true;if(o.spec===true)n.spec=true;n.hired=int(o.hired,0,1e7,0);n.mode=o.mode==='auto'?'auto':'ask';
  n.bud=OPTX_BUD.includes(o.bud)?o.bud:n.bud;n.pay=OPTX_PAY.includes(o.pay)?o.pay:n.pay;n.yr=int(o.yr,0,1e5,0);n.spent=Math.max(0,num(o.spent,0));
  if(Array.isArray(o.jobs))n.jobs=[...new Set(o.jobs.filter(id=>typeof id==='string'&&ids.has(id)))].slice(0,64);
  if(Array.isArray(o.prop))n.prop=o.prop.filter(p=>p&&isCity(p.a)&&isCity(p.b)&&p.a<p.b).slice(0,OPTX_PROPS).map(p=>({k:p.a+'|'+p.b,a:p.a,b:p.b,sub:!!p.sub,...(p.iru?{iru:true,rg:int(p.rg,0,REGEN_MAX,0)}:{}),km:int(p.km,0,1e5,0),cost:int(p.cost,0,1e12,0),days:int(p.days,0,1e4,0),mo:int(p.mo,0,1e10,0),pb:int(p.pb,0,1e4,0)}));
  const okW=w=>typeof w==='string'&&w.length<=48&&/^[a-z0-9~|]+( [+\w.×→⇧]+)?$/i.test(w)&&w.split(' ')[0].split('|').every(x=>isIx(x)||own(OPSK,x)||isNet(x));
  if(Array.isArray(o.log))n.log=o.log.filter(e=>e&&typeof e==='object').map(e=>{const r=(Array.isArray(e.r)?e.r:[]).filter(x=>Array.isArray(x)&&own(OPS_SAY,x[0])&&Array.isArray(x[2])).map(x=>[x[0],int(x[1],1,1e6,1),x[2].filter(okW).slice(0,3)]).slice(0,16);
    const m=e.m&&OPTX_MISS.includes(e.m.k)&&okW(e.m.w)?{k:e.m.k,w:e.m.w,...(e.m.n?{n:int(e.m.n,0,365,0)}:{}),...(e.m.c?{c:int(e.m.c,0,1e12,0)}:{})}:null;
    const up=int(e.up,0,1e12,0),mo=int(e.mo,-1e9,1e9,0);return r.length||m?{d:int(e.d,0,1e7,0),r,...(m?{m}:{}),...(up?{up}:{}),...(mo?{mo}:{})}:null;}).filter(Boolean).slice(0,OPTX_LOG);
  s.optx=n;}
