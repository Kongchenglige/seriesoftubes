/* ---------- Standing orders (#98) ----------
   A NOC intern runs the player's standing orders once per game day. Every job goes through the same action a click
   would (ACT.*, pniPlace, the #185/#192 planners), so it costs exactly what the click costs, with toasts and redraws
   muted and one recompute at the end. Without an intern nothing here runs and no random numbers are drawn. */
const INTERN_MO=6000,OPS_LOG=12,OPS_CAPS=[10000,50000,250000,1e6,5e6,0],OPS_CAPS_MO=[1000,2500,5000,10000,25000,0],OPS_FLOORS=[0,50000,250000,1e6,5e6],EXP_CAPS=[50000,250000,1e6,5e6,25e6,0];
// Every intern runs every order, the same way and at the same price; each is better at one part of the job (g: what).
// Annie peers: the IX order every day, the PNI order twice a week. Kevin does maintenance: two line systems a night,
// and never a fat finger. Tracy plans ahead: the capacity orders act as if traffic were OPS_AHEAD higher already.
const INTERNS={
 annie:{i:'📡',n:N_('ops.anycast_annie'),s:N_('ops.annie'),d:N_('ops.annie_d'),g:N_('ops.good_annie')},
 kevin:{i:'🌙',n:N_('ops.kevin_from_the_night_shift'),s:N_('ops.kevin'),d:N_('ops.kevin_d'),g:N_('ops.good_kevin')},
 tracy:{i:'🧭',n:N_('ops.tracy_route'),s:N_('ops.tracy'),d:N_('ops.tracy_d'),g:N_('ops.good_tracy')},
};
// Who is running orders right now (opsOrders()): the intern's quirks are theirs only, the optical team works by its size.
let OPS_WHO='intern';
const OPS_AHEAD=1.1,opsIs=id=>!!S&&!!S.ops&&S.ops.intern===id,opsAhead=()=>OPS_WHO==='intern'&&opsIs('tracy')?OPS_AHEAD:1;
// Deals are not the intern's: the sales desk signs them (39-sales-auto.js).
// The orders, in the order the panel shows them. pop: can be switched off per POP. cap: default monthly budget, of setup
// fees, or (mo) of the running costs the order adds, for caches, which are free to rack but cost rent every month.
const OPS=[
 {k:'transit',i:'📈',pop:1,cap:50000,t:N_('ops.o_transit'),d:N_('ops.o_transit_d'),p:{x:{d:1.5,v:[1.25,1.5,2,3],l:N_('ops.p_x'),f:v=>v+'×'},prov:{d:'cheap',ok:v=>v==='cheap'||v==='have'||(isNet(v)&&!!NET[v].price),l:N_('ops.p_prov')}}},
 {k:'ports',i:'🔌',pop:1,cap:50000,t:N_('ops.o_ports'),d:N_('ops.o_ports_d'),p:{x:{d:1.5,v:[1.25,1.5,2,3],l:N_('ops.p_x'),f:v=>v+'×'}}},
 {k:'vxcup',i:'🔗',pop:1,cap:50000,t:N_('ops.o_vxcup'),d:N_('ops.o_vxcup_d'),p:{at:{d:80,v:[60,70,80,90],l:N_('ops.p_at'),f:v=>v+'%'},add:{d:true,v:[true,false],l:N_('ops.p_vxc_add'),f:v=>v?tr('common.on'):tr('common.off')}}},
 {k:'expand',i:'🗺️',cap:250000,caps:EXP_CAPS,show:()=>!hyper()&&opsAdvOk(),t:N_('ops.o_expand'),d:N_('ops.o_expand_d'),p:{
   via:{d:'auto',v:['auto','wave','iru','build'],l:N_('ops.p_exp_via'),f:v=>tr({auto:N_('ops.exp_auto'),wave:N_('ops.exp_wave'),iru:N_('ops.exp_iru'),build:N_('ops.exp_build')}[v])},
   dual:{d:true,v:[true,false],l:N_('ops.p_exp_dual'),f:v=>v?tr('common.on'):tr('common.off')},
   pay:{d:24,v:[12,18,24,36,60],l:N_('ops.p_exp_pay'),f:v=>trn('ops.exp_mo',v)},
   pace:{d:7,v:[3,7,14,30],l:N_('ops.p_exp_pace'),f:v=>trn('ops.exp_dy',v)}}},
 {k:'routers',i:'🧠',pop:1,cap:250000,t:N_('ops.o_routers'),d:N_('ops.o_routers_desc'),p:{at:{d:80,v:[60,70,80,90],l:N_('ops.p_at'),f:v=>v+'%'},how:{d:'auto',v:['auto','add','swap'],l:N_('ops.p_how'),f:v=>tr({auto:N_('ops.how_auto'),add:N_('ops.how_add'),swap:N_('ops.how_swap')}[v])},
   // A model to standardize on: every POP on a smaller one is swapped to it, busiest first, within the budget.
   model:{d:'next',ok:v=>v==='next'||(Number.isInteger(v)&&!!RG[v]),l:N_('ops.p_model'),f:v=>v==='next'?tr('ops.model_next'):RG[v].n}}},
 {k:'infra',i:'🛡️',pop:1,cap:250000,caps:EXP_CAPS,show:()=>opsAdvOk(),t:N_('ops.o_infra'),d:N_('ops.o_infra_d'),p:{
   gen:{d:true,v:[true,false],l:N_('ops.p_inf_gen'),f:v=>v?tr('common.on'):tr('common.off')},
   site:{d:true,v:[true,false],l:N_('ops.p_inf_site'),f:v=>v?tr('common.on'):tr('common.off')},
   r2:{d:true,v:[true,false],l:N_('ops.p_inf_r2'),f:v=>v?tr('common.on'):tr('common.off')},
   spread:{d:true,v:[true,false],l:N_('ops.p_inf_spread'),f:v=>v?tr('common.on'):tr('common.off')},
   scrub:{d:'auto',v:['off','auto',0,1,2,3],l:N_('ops.p_inf_scrub'),f:v=>v==='off'?tr('common.off'):v==='auto'?tr('ops.inf_scrub_auto'):SCRUB_TIERS[v].n},
   sbuild:{d:true,v:[true,false],l:N_('ops.p_inf_sbuild'),f:v=>v?tr('common.on'):tr('common.off')}}},
 {k:'caches',i:'📦',pop:1,cap:5000,mo:1,t:N_('ops.o_caches'),d:N_('ops.o_caches_d'),p:{g:{d:5,v:[1,5,10,25,50],l:N_('ops.p_g'),f:v=>fmtG(v)},
   // Undersized boxes (#373) made the size a new box would be, before any new box is asked for.
   up:{d:false,v:[false,true],l:N_('ops.p_up'),f:v=>v?tr('common.on'):tr('common.off')}}},
 // Exchanges you founded: the next fabric when traffic outgrows the headroom, or when every seat is taken and a network
 // is waiting to join (each member pays more than the bigger fabric's extra rent). Shown once you run one.
 {k:'fabric',i:'🧵',cap:250000,show:()=>!!S&&Object.keys(S.myIx||{}).length>0,t:N_('ops.o_fabric'),d:N_('ops.o_fabric_d'),p:{x:{d:1.5,v:[1.25,1.5,2,3],l:N_('ops.p_x'),f:v=>v+'×'}}},
 {k:'ix',i:'🔀',t:N_('ops.o_ix'),d:N_('ops.o_ix_d'),p:{}},
 {k:'pni',i:'🤝',pop:1,cap:50000,t:N_('ops.o_pni'),d:N_('ops.o_pni_d'),p:{g:{d:25,v:[5,10,25,50,100],l:N_('ops.p_g'),f:v=>fmtG(v)},tier:{d:0,v:PORT.map((x,i)=>i),l:N_('ops.p_tier'),f:v=>tr('ops.at_least_port',{port:PORT[v].n})},paid:{d:false,v:[false,true],l:N_('ops.p_paid'),f:v=>v?tr('common.on'):tr('common.off')}}},
 {k:'repair',i:'🔧',cap:50000,t:N_('ops.o_repair'),d:N_('ops.o_repair_d'),p:{}},
 {k:'optics',i:'🌈',team:1,cap:250000,t:N_('ops.o_optics'),d:N_('ops.o_optics_d'),p:{at:{d:70,v:[50,60,70,80,90],l:N_('ops.p_at'),f:v=>v+'%'},pick:{d:'cheap',v:['cheap','big'],l:N_('ops.p_pick'),f:v=>tr({cheap:N_('ops.pick_cheap'),big:N_('ops.pick_big')}[v])},
   // New fiber pulls traffic onto itself the day it is lit (#316): the player may want to light it by hand, when the
   // ports behind it are ready. Off: fiber without a channel stays dark; lit fiber still gets more optics when hot.
   fresh:{d:true,v:[true,false],l:N_('ops.p_fresh'),f:v=>v?tr('common.on'):tr('common.off')}}},
 // Line systems up to a bigger one, and optics swapped for bigger ones, on fiber that is full and runs hot, or every fiber up to
 // a chosen line system. A line system swap is a day without that fiber: only where the traffic gets around it.
 {k:'optup',i:'🔭',team:1,cap:250000,t:N_('ops.o_optup'),d:N_('ops.o_optup_d'),p:{at:{d:80,v:[60,70,80,90],l:N_('ops.p_at'),f:v=>v+'%'},
   sys:{d:'next',v:['next','roadm','cl'],l:N_('ops.p_sys'),f:v=>v==='next'?tr('ops.sys_next'):DF_SYS[v].n},swap:{d:true,v:[true,false],l:N_('ops.p_swap'),f:v=>v?tr('common.on'):tr('common.off')}}},
 // Real optics (#338): a fiber of your own whose lit pairs are full and run hot lights its next pair, ROADM and amplifiers.
 // Nothing goes down for it, so it goes ahead where a customer rides the fiber; the optics order then fills the new pair.
 {k:'pair',i:'🧶',team:1,cap:250000,show:()=>optRw(),t:N_('ops.o_pair'),d:N_('ops.o_pair_d'),p:{at:{d:80,v:[60,70,80,90],l:N_('ops.p_at'),f:v=>v+'%'}}},
 // Every lit fiber moved onto newer optics, room to spare or not: the chosen model, or the most that reaches on each
 // fiber (the optical team only). A model only replaces one that carries less on that fiber.
 {k:'optmod',i:'✨',team:1,only:1,cap:1e6,t:N_('ops.o_optmod'),d:N_('ops.o_optmod_d'),p:{to:{d:'best',v:['best',...Object.keys(OPT)],l:N_('ops.p_to'),f:v=>v==='best'?tr('ops.to_best'):OPT[v].n}}},
 // Leased waves that run hot move up a size, where no glass of your own is coming on that route (the optical team only).
 {k:'waveup',i:'🌊',team:1,only:1,cap:250000,t:N_('ops.o_waveup'),d:N_('ops.o_waveup_d'),p:{at:{d:80,v:[60,70,80,90],l:N_('ops.p_at'),f:v=>v+'%'}}},
 {k:'lean',i:'🌿',cap:250000,caps:EXP_CAPS,show:()=>!!S&&((S.lvl||1)>=17||qxOn()),t:N_('ops.o_lean'),d:N_('ops.o_lean_d'),p:{
   tidy:{d:true,v:[true,false],l:N_('ops.p_lean_tidy'),f:v=>v?tr('common.on'):tr('common.off')},
   watts:{d:true,v:[true,false],l:N_('ops.p_lean_watts'),f:v=>v?tr('common.on'):tr('common.off')},
   port:{d:true,v:[true,false],l:N_('ops.p_lean_port'),f:v=>v?tr('common.on'):tr('common.off')}}},
 {k:'drill',i:'🐒',cap:5e6,caps:EXP_CAPS,show:()=>mkDrillOn()&&((S.lvl||1)>=19||qlKind()==='drill'),t:N_('ops.o_drill'),d:N_('ops.o_drill_d'),p:{
   clean:{d:false,v:[false,true],l:N_('ops.p_drill_clean'),f:v=>v?tr('common.on'):tr('common.off')}}},
 {k:'decom',i:'🧹',team:1,t:N_('ops.o_decom'),d:N_('ops.o_decom_d'),p:{keep:{d:true,v:[true,false],l:N_('ops.p_keep'),f:v=>v?tr('common.on'):tr('common.off')}}},
];
const OPSK=Object.fromEntries(OPS.map(o=>[o.k,o])),OPS_POP=OPS.filter(o=>o.pop).map(o=>o.k);
// Optical orders move to the optical team once there is one (96-optical-team.js); some only the team runs.
// Pie orders move to the pie staff once one is hired (99-pie-staff.js); the landing rights order only they run.
const opsTeam=k=>!!OPSK[k].team&&optxOn(),opsPst=k=>!!OPSK[k].pst&&pstOn(),opsMine=k=>!OPSK[k].only&&!opsTeam(k)&&!opsPst(k);
// Orders that belong to another charter, a disabled feature due to challenge modes, or a part of the game not reached yet neither show nor run (d.show).
const opsModeOff=k=>(k==='waveup'||k==='hswave'||k==='vxcup')&&modeOn('autarky')||k==='repair'&&modeOn('perseverance');
const opsUse=k=>{const d=OPSK[k];return !opsModeOff(k)&&(!d.show||d.show());};
const opsCtl=k=>own(OPSK,k)&&!opsModeOff(k)&&(opsTeam(k)||opsPst(k)?true:opsMine(k)&&opsHired());
const OPS_TPL=['bb','transit','ix','kit'];
// What the shift log can say. One line per day: "{name} did this, that and the other."
const OPS_SAY={transit:N_('ops.l_transit'),ports:N_('ops.l_ports'),vxcup:N_('ops.l_vxcup'),nniup:N_('ops.l_nniup'),expand:N_('ops.l_expand'),expbb:N_('ops.l_expbb'),expdual:N_('ops.l_expdual'),infkit:N_('ops.l_infkit'),infscrub:N_('ops.l_infscrub'),fabric:N_('ops.l_fabric'),routers:N_('ops.l_routers'),caches:N_('ops.l_caches'),rs:N_('ops.l_rs'),peer:N_('ops.l_peer'),pni:N_('ops.l_pni'),repair:N_('ops.l_repair'),optics:N_('ops.l_optics'),optup:N_('ops.l_optup'),pair:N_('ops.l_pair'),waveup:N_('ops.l_waveup'),build:N_('ops.l_build'),rush:N_('ops.l_rush'),cacheup:N_('ops.l_cacheup'),optswap:N_('ops.l_optswap'),lean:N_('ops.l_lean'),drill:N_('ops.l_drill'),decom:N_('ops.l_decom'),broke:N_('ops.l_broke'),snag:N_('ops.l_snag'),freeze:N_('ops.l_freeze'),tpb:N_('ops.l_tpb'),tpc:N_('ops.l_tpc'),tpput:N_('ops.l_tpput'),tpcash:N_('ops.l_tpcash')};
// Fat fingers: rare, visible, harmless. Only the LAG one costs anything, and only a little.
const OPS_FF=[N_('ops.ff_desc'),N_('ops.ff_hostname'),N_('ops.ff_typo'),N_('ops.ff_lag'),N_('ops.ff_ping')];
const OPS_FF_RATE={oncall:1/150,bgp:1/60};
function opsNew(){return {intern:null,hired:0,on:Object.fromEntries(OPS.map(o=>[o.k,false])),p:{},cap:{},spent:Object.fromEntries(OPS.filter(o=>o.cap).map(o=>[o.k,0])),addMo:{},mon:0,expDay:-1,skip:{},log:[],wk:null,rep:null,floor:50000,tpl:{bb:true,transit:true,ix:true,kit:true},noTr:[]};}
const opsO=()=>S.ops||(S.ops=opsNew());
const opsHired=()=>!!(S&&S.ops&&S.ops.intern&&own(INTERNS,S.ops.intern));
const opsCanHire=()=>lvl()>=2;
// Heavy custom automation (auto-expand, auto-infra, optical team scale-up & auto-rush) unlocks at Lv9 or Tier 1.
const opsAdvOk=()=>!!S&&(lvl()>=9||(!!R&&isTier1()));
const opsName=(long)=>{const I=INTERNS[S.ops.intern];return I?tr(long?I.n:I.s):'';};
function opsP(k,p){const P=OPSK[k].p[p],v=S.ops.p[k]&&S.ops.p[k][p];return v!==undefined&&(P.ok?P.ok(v):P.v.includes(v))?v:P.d;}
// Every value a setting can take, in the order its list shows them: providers that sell where you have POPs, and router
// models you can buy (only your favourites when you pinned some, #404), smallest first. The current value is always on the list, so the list can show it.
function opsOpts(k,p){const cur=opsP(k,p),L=p==='prov'?['cheap','have',...NETS.filter(n=>n.price&&Object.keys(S.pops).some(c=>sellsAt(n,c))).map(n=>n.id)]
  :p==='to'?['best',...Object.keys(OPT).filter(o=>techOk('opt',o,OPT[o].lvl)).sort((a,b)=>OPT[a].g-OPT[b].g||(a<b?-1:1))]
  :p==='model'?['next',...RG.map((r,i)=>i).filter(i=>rgOpen(i)&&(!rgFavOn()||rgFav(i))).sort((a,b)=>RG[a].cls-RG[b].cls||RG[a].cap-RG[b].cap||a-b)]
  :p==='tier'?OPSK[k].p[p].v.filter(portShown):OPSK[k].p[p].v.slice();
  if(!L.includes(cur))L.push(cur);return L;}
const opsCaps=k=>OPSK[k].caps||(OPSK[k].mo?OPS_CAPS_MO:OPS_CAPS);
// A charter may keep an order's budget under a ceiling that rises with the level (d.capMax(): the largest budget allowed
// now, Infinity for any, "no limit" included). A saved budget over it is held at the ceiling until the level allows it.
const opsCapOk=(k,c)=>{const m=OPSK[k].capMax?OPSK[k].capMax():Infinity;return m===Infinity||c>0&&c<=m;};
const opsCapsNow=k=>opsCaps(k).filter(c=>opsCapOk(k,c));
function opsCap(k){const c=S.ops.cap[k],want=opsCaps(k).includes(c)?c:OPSK[k].cap||0;if(opsCapOk(k,want))return want;
  const L=opsCapsNow(k);return L.filter(x=>x<=(want||Infinity)).at(-1)??L[0]??want;}
const opsHere=(k,c)=>!(S.ops.skip[c]||[]).includes(k);
// Lifeline (#556): the intern spends nothing at a POP cut off from home.
const opsPops=k=>Object.keys(S.pops).filter(c=>opsHere(k,c)&&!homeCut(c));
// Saves are untrusted: rebuild ops from known orders, params, cities and log shapes. Runs after the POPs are repaired,
// so exceptions only survive for POPs that still exist. Old saves get no intern, and the #185 auto-repair toggle becomes
// the repair order. A sales order the intern was running moves to the sales desk (slAutoFrom); #185's auto-accept never
// ran without an intern, so it goes.
function opsSanitize(s){const o=s.ops&&typeof s.ops==='object'&&!Array.isArray(s.ops)?s.ops:{},n=opsNew(),ob=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
  n.intern=typeof o.intern==='string'&&own(INTERNS,o.intern)?o.intern:null;n.hired=int(o.hired,0,1e7,0);n.mon=int(o.mon,0,1e6,0);n.expDay=int(o.expDay,-1,1e7,-1);
  n.floor=OPS_FLOORS.includes(o.floor)?o.floor:n.floor;
  const on=ob(o.on),p=ob(o.p),cap=ob(o.cap),sp=ob(o.spent);
  for(const d of OPS){const k=d.k;n.on[k]=on[k]===true;const q=ob(p[k]),r={};
    for(const pk of Object.keys(d.p)){const P=d.p[pk];if(own(q,pk)&&(P.ok?P.ok(q[pk]):P.v.includes(q[pk])))r[pk]=q[pk];}n.p[k]=r;
    if(d.cap&&opsCaps(k).includes(cap[k]))n.cap[k]=cap[k];if(d.cap)n.spent[k]=Math.max(0,num(sp[k],0));
    {const v=num(ob(o.addMo)[k],0);if(v)n.addMo[k]=Math.max(-1e9,Math.min(1e9,v));}}
  {const t=ob(o.tpl);for(const k of OPS_TPL)if(typeof t[k]==='boolean')n.tpl[k]=t[k];}
  n.noTr=Array.isArray(o.noTr)?[...new Set(o.noTr.filter(x=>isNet(x)&&NET[x].price))]:[];
  {const sk=ob(o.skip);for(const c of Object.keys(sk))if(isCity(c)&&own(s.pops,c)&&Array.isArray(sk[c])){const ks=[...new Set(sk[c].filter(k=>OPS_POP.includes(k)))];if(ks.length)n.skip[c]=ks;}}
  if(Array.isArray(o.log))n.log=o.log.map(opsLogOk).filter(Boolean).slice(0,OPS_LOG);
  n.wk=opsWkOk(o.wk);n.rep=opsWkOk(o.rep);
  slAutoFrom(s,on.sales===true&&!!n.intern,ob(p.sales));if(s.autoRepair===true)n.on.repair=true;delete s.autoSales;delete s.autoRepair;
  s.ops=n;}
// A log entry: {d, i: intern, r: [[kind, n, [where…]]], f: fat-finger index, c: its city, up: paid up front, mo: running costs added}.
const opsWhereOk=w=>typeof w==='string'&&w.length<=48&&/^[a-z0-9~|]+( [+\w.×→⇧]+)?$/i.test(w)&&w.split(' ')[0].split('|').every(x=>isIx(x)||own(OPSK,x)||isNet(x)||own(CRUSTS,x)||pieCcOk(x));
function opsLogOk(e){if(!e||typeof e!=='object'||!own(INTERNS,e.i))return null;const r0=Array.isArray(e.r)?e.r:[],r=r0.filter(x=>Array.isArray(x)&&own(OPS_SAY,x[0])&&Array.isArray(x[2])).map(x=>[x[0],int(x[1],1,1e6,1),x[2].filter(opsWhereOk).slice(0,3)]).slice(0,16);
  const f=Number.isInteger(e.f)&&OPS_FF[e.f]?e.f:undefined,up=int(e.up,0,1e12,0),mo=int(e.mo,-1e9,1e9,0);
  // A day that only signed or declined deals (the retired sales order) has nothing left to say.
  if(r0.length&&!r.length&&f===undefined&&!up&&!mo)return null;
  return {d:int(e.d,0,1e7,0),i:e.i,r,...(f!==undefined&&isCity(e.c)?{f,c:e.c}:{}),...(up?{up}:{}),...(mo?{mo}:{})};}
// A week's tally, for the shift report and the one NOC notice a week: {w: week, i: intern, n: {kind: count}, wh: {kind: [where…]}, up, mo, ff}.
function opsWkOk(x){if(!x||typeof x!=='object'||Array.isArray(x)||!own(INTERNS,x.i))return null;const n={},wh={},xn=x.n&&typeof x.n==='object'?x.n:{},xw=x.wh&&typeof x.wh==='object'?x.wh:{};
  for(const k of Object.keys(OPS_SAY)){if(own(xn,k)){const v=int(xn[k],0,1e6,0);if(v)n[k]=v;}if(own(xw,k)&&Array.isArray(xw[k])){const w=xw[k].filter(opsWhereOk).slice(0,3);if(w.length)wh[k]=w;}}
  // A tally of only the retired sales order says nothing any more.
  const ff=int(x.ff,0,7,0);if(Object.keys(xn).length&&!Object.keys(n).length&&!ff)return null;
  return {w:int(x.w,0,1e6,0),i:x.i,n,wh,up:int(x.up,0,1e12,0),mo:int(x.mo,-1e9,1e9,0),ff};}
const opsWkNew=w=>({w,i:S.ops.intern,n:{},wh:{},up:0,mo:0,ff:0});
const opsWkAny=x=>!!x&&(Object.keys(x.n).length>0||x.ff>0);
// "Kevin's week: topped up transit 2 times (Frankfurt +1×100G), rushed a repair. Week total: …"
function opsWeekLine(x){const I=INTERNS[x.i],name=I?tr(I.s):'',ks=Object.keys(x.n).sort((a,b)=>(a==='broke')-(b==='broke'));
  const parts=ks.map(k=>trn(OPS_SAY[k],x.n[k],{where:(x.wh[k]||[]).map(w=>opsWhere(w,k)).join(', ')}));
  if(x.ff)parts.push(trn('ops.w_oops',x.ff));
  return tr('ops.w_line',{name,list:parts.join(', ')})+(x.up||x.mo?' '+tr('ops.w_money',{cost:fmt$(x.up),mo:opsMo$(x.mo)}):'');}
// The intern's mood, from what the week has been like. No dice: the same day always reads the same.
function opsMood(){const O=S.ops,x=O.wk&&O.wk.w===Math.floor(S.day/7)?O.wk:null,n=x?x.n:{},jobs=Object.keys(n).filter(k=>k!=='broke').reduce((a,k)=>a+n[k],0);
  const k=S.day-O.hired<7?'new':x&&x.ff?'oops':n.snag?'snag':S.inc.some(i=>i.until>S.day&&i.type!=='ddos'&&incBroke(i))?'outage':n.broke?'broke':jobs>=5?'busy':S.day%2?'quiet':O.intern;
  // A change freeze (37-content-core.js) is all anyone talks about.
  {const z=chFrozen();if(z)return tr('ops.mood_frozen',{name:opsName(),show:z.show});}
  // A Hyperscaler's intern talks about regions, backlogs and protests on an ordinary day (95-hyper-orders.js).
  {const x=hsOpsMood(k);if(x)return x;}
  return tr({new:N_('ops.mood_new'),oops:N_('ops.mood_oops'),snag:N_('ops.mood_snag'),outage:N_('ops.mood_outage'),broke:N_('ops.mood_broke'),busy:N_('ops.mood_busy'),quiet:N_('ops.mood_quiet'),
    annie:N_('ops.mood_annie'),kevin:N_('ops.mood_kevin'),tracy:N_('ops.mood_tracy')}[k],{name:opsName()});}
// "fra +1×100G", "fra|ams", "ams~3", "transit" (an order, for the budget line) or "ggl" (a network).
// Peering is always at an exchange, and a city's first exchange has the city's id ("lon" is LYNX): name the exchange (#228).
function opsWhere(w,k){if((k==='peer'||k==='fabric')&&isIx(w)&&ixName(w))return ixName(w);if(k==='pie'&&own(CRUSTS,w))return tr(CRUSTS[w].n);if(k==='lic'&&pieCcOk(w))return pieLicCountry(w);const [a,x]=w.split(' '),nm=a.split('|').map(p=>own(OPSK,p)?tr(OPSK[p].t):isCity(p)?cityName(p):isNet(p)?netName(p):ixName(p)).join('–');return x?nm+' '+(isNet(x)?netName(x):x):nm;}
function opsLine(e){const I=INTERNS[e.i],name=I?tr(I.s):'',parts=e.r.map(([k,n,w])=>trn(OPS_SAY[k],n,{where:w.map(x=>opsWhere(x,k)).join(', ')}));
  return (parts.length?tr('ops.l_line',{name,list:parts.join(', ')}):tr('ops.l_quiet',{name}))+opsPaid(e);}
const opsMo$=v=>(v>0?'+':'')+fmt$(v);
const opsPaid=e=>e.up||e.mo?' '+tr('ops.l_paid',{cost:fmt$(e.up||0),mo:opsMo$(e.mo||0)}):'';
// What the network costs every month before traffic: what a job adds to the bill (ports, routers, rent, links, cache boxes).
// PNIs count from the day they are ordered, at the size they are going to be.
function opsMoNow(){let m=cachesMo()+scrubMo();
  for(const c in S.pops){const p=S.pops[c],rt=p.routers||1;m+=popMo(c)+(ruCity(c)?RU_BOX_MO:0)+(p.gen?GEN_MO:0)+siteMo(p)+(rt-1)*ROUTER_MO+cageMo(rt)+rt*RG[p.rgen||0].mo;}
  for(const l of S.links)m+=(l.mo||0)+(l.kind==='df'?(l.spares?Math.round(150+(l.ch||[]).length*80):0)+(l.regen|0)*REGEN_MO:0);
  if(realEco())m+=txBill(S.transit);else for(const t of S.transit)m+=transitMo(t,0);
  for(const p of S.pni){const q=p.up||p,N=NET[p.net],v=(q.g1?Math.round(PORT[0].pni/2):PORT[q.tier].pni)*(q.n||1)+(N.pol==='paid'&&!paidFree(N)?N.paidFee:0);m+=p.sh&&txOn()?Math.round(v*(1-p.sh)):v;}
  for(const c in S.ixp)if(!S.myIx[c])m+=ixPortMo(c,S.ixp[c])*((S.ixn||{})[c]||1);
  for(const x of S.nni||[])m+=nniMo(x);
  return m;}
const opsFFLine=e=>tr('ops.ff_line',{name:tr(INTERNS[e.i].s),what:tr(OPS_FF[e.f],{city:cityName(e.c)})});
// Mute what a click would show (toasts, sounds, floaters, the full redraw) and keep the player's selection.
function opsQuiet(fn){const a=after,t=toast,s=sfx,f=floater,cm=closeModal,sel=UI.sel,cf=UI.confirm,tab=UI.tab;after=()=>{};toast=()=>{};sfx=()=>{};floater=()=>{};closeModal=()=>{};
  try{return fn();}finally{after=a;toast=t;sfx=s;floater=f;closeModal=cm;UI.confirm=cf;UI.tab=tab;UI.sel=sel&&(sel.type!=='link'||S.links.some(l=>l.id===sel.id))&&(sel.type!=='city'||isCity(sel.id))?sel:null;}}
// One shift's bookkeeping: what got done, and whether a job had to wait for next month's budget.
// dirty: a job changed the network, so R (loads, routing) is out of date until the next compute().
// up/mo: what this shift paid up front and added to the monthly bill.
// mb: the bill as the last job left it, the next job's starting point (#536): adding up a big network twice per job cost
// more than the jobs. Only while nothing else could have changed it: no booking outside a job, no routing, and no
// moment for the player to click (RW.gap, the day let the page run).
function opsShift(){const r=new Map(),broke=new Set();
  return {r,broke,dirty:false,up:0,mo:0,mb:null,did(k,w){this.dirty=true;const x=r.get(k)||{n:0,w:[]};x.n++;if(w&&x.w.length<3&&!x.w.includes(w))x.w.push(w);r.set(k,x);},
    // A job that costs nothing up front still has to pass the cash floor if it adds to the monthly bill.
    // quiet: only asking, so a no is not logged as the budget running out.
    can(k,cost,mo=0,quiet){const O=S.ops,cap=opsCap(k);if(cost<=0&&!(mo>0))return true;
      if(S.cash-Math.max(0,cost)<O.floor||(cap&&(OPSK[k].mo?(O.addMo[k]||0)+mo:(O.spent[k]||0)+cost)>cap)){if(!quiet)broke.add(k);return false;}return true;},
    book(k,d,dm){const O=S.ops;this.mb=null;if(d>0){this.up+=d;if(OPSK[k].cap)O.spent[k]=(O.spent[k]||0)+d;}if(dm){this.mo+=dm;O.addMo[k]=(O.addMo[k]||0)+dm;}},
    // Run a click and book what it really cost; false when the action refused (no ports, no cash, a quote changed).
    pay(k,fn){const b=this.mb,c0=S.cash,m0=b&&b.g===RW.gap?b.m:opsMoNow(),x=fn(),m1=opsMoNow();this.book(k,c0-S.cash,m1-m0);this.mb={m:m1,g:RW.gap};return x===undefined?c0-S.cash>0:x;}};}
// Never buy from a provider that breaks a promise: a customer's "no Cogentle" or "two upstreams", a bank's covenant,
// or Cogentle while it is not speaking to Goggle (the Spat scenario, a de-peering). Only met → failed counts.
const OPS_TREQ=['nocog','twoup'];
const opsTrBanned=id=>!!(S&&S.ops&&Array.isArray(S.ops.noTr)&&S.ops.noTr.includes(id));
function opsTransitOk(n,c){if(opsTrBanned(n.id))return false;if(n.id==='cog'&&(scnRule('spat')||S.ev.depeer>S.day))return false;
  const bz=S.biz.filter(b=>(b.reqs||[]).some(k=>OPS_TREQ.includes(k))),ls=(S.loans||[]).filter(l=>(l.covs||[]).includes('nocog'));if(!bz.length&&!ls.length)return true;
  const chk=()=>bz.map(b=>b.reqs.every(k=>!OPS_TREQ.includes(k)||REQS[k].ok(b))).concat(ls.map(l=>COVS.nocog.ok(l)));
  const was=chk(),all=S.transit;S.transit=all.concat({net:n.id,city:c});try{const now=chk();return was.every((v,i)=>!v||now[i]);}finally{S.transit=all;}}
const cheapestTransit=c=>NETS.filter(n=>sellsAt(n,c)&&opsTransitOk(n,c)).sort((a,b)=>transitPerG(a,c,premOnlyAt(a,c))-transitPerG(b,c,premOnlyAt(b,c)))[0];
// 'cheap' and 'have' (Already connected) name no network: quote the cheapest seller (#249).
const opsProv=c=>{const pv=opsP('transit','prov'),n=isNet(pv)?NET[pv]:null;return n&&sellsAt(n,c)&&opsTransitOk(n,c)?n:cheapestTransit(c);};
// A busy POP's next step, as the intern takes it with "next model": swap to the next model up (a favourite of that class
// if you pinned one; unlocked, sold new or on the shelf, fits, and only
// with a second router to carry the traffic or nothing there yet), and/or add a router (up to RMAX). pick is what
// "auto" does when both are open: swap from four routers on, add before that. The NOC's Routers tab offers the same.
function rtrNext(c){const p=S.pops[c],rt=p.routers||1,nx=rgNext(p.rgen||0),swap=nx>=0&&rgOpen(nx)&&(rgNew(nx)||shelfN(nx)>=rt)&&!modelFits(c,nx)&&(rt>1||popIdle(c)),add=rt<rMax(c);
  return {nx,swap,add,pick:swap&&(rt>=4||!add)?'swap':add?'add':null};}
// How busy the intern finds a POP: forwarding load with its look-ahead, or the share of router ports in use (u, from
// portsAt()), whichever is higher. It works on POPs at or over its "at" setting.
const rtrLoad=(c,u)=>Math.max((R.nodeLoad[c]||0)*opsAhead()/(R.nodeCap[c]||nodeCap(c)||1),u/Math.max(1,portsMax(c)));
// How many LAG members a hot PNI wants at its current port speed (including local overflow when saturated).
function opsPniWantN(x){if(!pniOn(x))return x.n||1;const cap=lagCap(pniG(x),x.n),use=(R.usePni[x.id]||0)*opsAhead();
  if(!(cap>0)||use<cap*0.85)return Math.max(x.n||1,(x.up&&x.up.n)||1);
  const Np=S.ops.on.lean&&opsP('lean','port')?Math.min(opsP('ports','x'),1.25):opsP('ports','x');
  const ov=use>=cap*0.96?pniWant(x.city,x.net):0,wantG=(use+ov)*Np,g=pniG(x);
  let k=Math.max(x.n||1,(x.up&&x.up.n)||1);const lim=PNI_LAG_MAX*SITE_MAX;
  while(k<lim&&lagCap(g,k)<wantG)k++;
  return k;}
// The orders. Each takes the shift and does its jobs through the player's own actions. Most are generators: a yield
// after a job is only a place where a long shift may let a frame through (opsRun()), nothing changes there.
const OPS_RUN={
 *repair(X){purgeInc();for(const i of S.inc.slice())if(i.type!=='ddos'&&i.until>S.day&&i.cost>0&&!(i.slow&&i.rushed)&&X.can('repair',i.cost)&&X.pay('repair',()=>ACT.fixInc({id:i.id}))){X.did('repair');yield;}},
 // POP infrastructure redundancy (backup generator, second site, dual routers, site spread) and DDoS scrubbing rollout/upgrades.
 // Runs before routers so adding a 2nd router lets the routers order immediately swap models hitlessly on the same shift.
 *infra(X){
   const gen=opsP('infra','gen'),site=opsP('infra','site'),r2=opsP('infra','r2')&&!(S.ops.on.lean&&opsP('lean','watts')),spread=opsP('infra','spread');
   const scrub=opsP('infra','scrub'),sbuild=opsP('infra','sbuild');
   const pniSite=new Set();
   for(const x of S.pni){if(!pniOn(x))continue;const P=S.pops[x.city];if(!P||siteN(P)>=SITE_MAX)continue;
     if(opsPniWantN(x)>pniLagTop(P))pniSite.add(x.city);}
   const cs=opsPops('infra').sort((a,b)=>(pniSite.has(b)-pniSite.has(a))||((R.cityDem&&R.cityDem[b])||0)-((R.cityDem&&R.cityDem[a])||0)||(a<b?-1:1));
   let addedMo=0;
   const affordMo=mo=>!R||!Number.isFinite(R.revMo)||!Number.isFinite(R.costMo)||R.revMo-R.costMo-addedMo-mo>Math.max(0,R.costMo*0.05);
   // 1. Per-POP physical redundancy and cross-site spreading (each sub-feature individually toggleable).
   let n1=0;
   for(const c of cs){if(++n1%64===0)yield;const p=S.pops[c];
     if(gen&&!p.gen&&affordMo(GEN_MO)&&X.can('infra',GEN_COST,GEN_MO)&&X.pay('infra',()=>{ACT.addGen({city:c});return !!p.gen;})){addedMo+=GEN_MO;X.did('infkit',c+' +GEN');yield;}
     if(site&&!p.site2&&affordMo(SITE2_MO)&&X.can('infra',SITE2_COST,SITE2_MO)&&X.pay('infra',()=>{ACT.addSite({city:c});return !!p.site2;})){addedMo+=SITE2_MO;X.did('infkit',c+' +DC2');yield;}
     if(site&&p.site2&&pniSite.has(c)&&siteN(p)<SITE_MAX&&!pzOn()){const sn=siteN(p),sc=SITE_COST[sn],sm=SITE_MO[sn];
       if(affordMo(sm)&&X.can('infra',sc,sm)&&X.pay('infra',()=>{ACT.addSite({city:c});return siteN(p)>sn;})){addedMo+=sm;X.did('infkit',c+' +DC'+(sn+1));yield;}}
     if(r2&&(p.routers||1)<2&&rMax(c)>=2){const cost=addCost(c),mo=routerMo(p.rgen||0)+ROUTER_MO+cageMo((p.routers||1)+1)-cageMo(p.routers||1);
       if(affordMo(mo)&&X.can('infra',cost,mo)&&X.pay('infra',()=>{ACT.addRouter({city:c});return (p.routers||1)>=2;})){addedMo+=mo;X.did('infkit',c+' +R2');yield;}}
     if(spread&&p.site2&&siteSpreadPlan(c).length){
       if(X.pay('infra',()=>{const n0=siteSpreadPlan(c).length;ACT.siteSpread({city:c});return siteSpreadPlan(c).length<n0;})){X.did('infkit',c+' ⇧DC2');yield;}}}
   // 2. DDoS scrubbing tier upgrades and regional rollout (30ms coverage).
   if(scrub==='off')return;
   const curLv=lvl()||1;let maxLv=-1;for(let i=0;i<SCRUB_TIERS.length;i++)if(curLv>=SCRUB_TIERS[i].lvl)maxLv=i;
   if(maxLv<0)return;
   const modeMul=S.scrubMode==='ondemand'?0.6:1;
   const scrubBiz=new Set();let hasScrubBiz=false;
   for(const b of S.biz){if(b.type==='scrub')hasScrubBiz=true;if(b.type==='scrub'||BIZ_T[b.type].gaming||b.type==='host')scrubBiz.add(b.city);}
   for(const x of (S.scrubs||[]).slice().sort((a,b)=>((R.cityDem&&R.cityDem[b.city])||0)-((R.cityDem&&R.cityDem[a.city])||0))){
     if(!opsHere('infra',x.city)||homeCut(x.city))continue;
     const t0=x.tier||0;let want=t0;
     if(typeof scrub==='number')want=Math.min(scrub,maxLv);
     else{
       const hot=ddosAll().some(a=>{const m=ddosReport(a);return m&&(m.tf<0.95||(m.scrubbed||0)<a.gbps*0.95)&&a.gbps>SCRUB_TIERS[t0].g*0.8;});
       want=hot?Math.min(t0+1,maxLv):hasScrubBiz?Math.max(t0,Math.min(2,maxLv)):t0;}
     if(want<=t0)continue;
     const T=SCRUB_TIERS[want],cost=Math.round(T.cost*0.6),dmo=Math.round((T.mo-SCRUB_TIERS[t0].mo)*modeMul);
     if(!affordMo(dmo)||!X.can('infra',cost,dmo))continue;
     if(X.pay('infra',()=>{ACT.scrubUp({city:x.city,tier:want});return (x.tier||0)===want;})){addedMo+=Math.max(0,dmo);X.did('infscrub',x.city+' '+SCRUB_TIERS[t0].n+'→'+T.n);yield;}}
   if(!sbuild||ddosOff()||!cs.length)return;
   const bTier=typeof scrub==='number'?Math.min(scrub,maxLv):Math.min(2,maxLv),T=SCRUB_TIERS[bTier];
   const bCost=T.cost,bMo=Math.round(T.mo*((S.scrubs||[]).length?modeMul:1));
   if(!affordMo(bMo)||!X.can('infra',bCost,bMo,true))return;
   yield;
   const scrubs=S.scrubs||[],scrubSet=new Set(scrubs.map(x=>x.city));
   let scrubMs;
   if(!scrubs.length){scrubMs=()=>Infinity;}
   else{
     const lg=latGraph(),sCs=scrubs.map(x=>x.city),d0=latRun(lg,sCs[0]);
     const allConn=!!d0&&sCs.every(sc=>{const k=lg.ix.get(sc);return k!==undefined&&isFinite(d0[k]);});
     if(allConn){
       const dM=sCs.length===1?d0:latRunMulti(lg,sCs);
       scrubMs=c=>{if(scrubSet.has(c))return 0;const k=lg.ix.get(c);if(dM&&k!==undefined&&isFinite(dM[k]))return dM[k];
         let best=Infinity;for(const sc of sCs){const v=kmBetween(c,sc)/100;if(v<best)best=v;}return best;};
     }else{
       const dAll=sCs.map(sc=>[sc,latRun(lg,sc)]);
       scrubMs=c=>{if(scrubSet.has(c))return 0;let best=Infinity;
         for(const [sc,d] of dAll){const lat=latAt(lg,d,sc,c),v=isFinite(lat)?lat:kmBetween(c,sc)/100;if(v<best)best=v;}return best;};}}
   const far=cs.filter(c=>!scrubSet.has(c)&&(scrubMs(c)>=SCRUB_FAR_MS||!!scrubFar(c)));
   if(!far.length)return;
   const needBuild=(!scrubs.length&&(cs.length>=2||scrubBiz.size>0))||
     far.some(c=>!!scrubFar(c)||scrubBiz.has(c))||
     far.reduce((s,c)=>s+((R.cityDem&&R.cityDem[c])||0),0)>=50;
   if(!needBuild)return;
   // Pick the hub in far that covers the most uncovered traffic within ~2800 km (~28 ms).
   const scMap=new Map();for(const h of far){let s=0;for(const c of far)if(kmBetween(h,c)<2800)s+=(R.cityDem&&R.cityDem[c])||1;scMap.set(h,s);}
   const hub=far.slice().sort((a,b)=>scMap.get(b)-scMap.get(a)||((R.cityDem&&R.cityDem[b])||0)-((R.cityDem&&R.cityDem[a])||0)||(a<b?-1:1))[0];
   if(hub&&X.can('infra',bCost,bMo)&&X.pay('infra',()=>{ACT.buildScrub({city:hub,tier:bTier});return (S.scrubs||[]).some(x=>x.city===hub);})){X.did('infscrub',hub+' +'+T.n);yield;}},
 // Ports in use are counted for every POP at once, after the model swaps: a router added or swapped here changes no other POP's count.
 *routers(X){const at=opsP('routers','at')/100,how=opsP('routers','how'),m=opsP('routers','model'),fix=m!=='next'&&!(S.ops.on.lean&&opsP('lean','watts')),cs=opsPops('routers'),load=rtrLoad;
   // A chosen model: swap every POP still on a smaller one to it, the busiest first, while the budget lasts. Never a
   // step down, never a model that is not unlocked or does not fit, and only with a second router or no traffic there.
   if(fix&&rgOpen(m)){const pu=portsAt(cs);for(const c of cs.slice().sort((a,b)=>load(b,pu.get(b))-load(a,pu.get(a)))){const p=S.pops[c],g=p.rgen||0;
     if(p.rupDay===S.day||g===m||RG[m].cap<=RG[g].cap||!(rgNew(m)||shelfN(m)>=(p.routers||1))||modelFits(c,m)||!((p.routers||1)>1||popIdle(c)))continue;
     const cost=swapCost(c,m);if(!X.can('routers',cost))continue;
     if(X.pay('routers',()=>ACT.upRouter({city:c,g:m}))){X.did('routers',c+' ⇧'+RG[m].pn);yield;}}}
   const pniNeed=new Map();
   for(const x of S.pni){if(!pniOn(x))continue;const P=S.pops[x.city];if(!P)continue;
     const wn=Math.min(pniLagTop(P),opsPniWantN(x));
     if(wn>pniLagMax(x.city)&&wn>(pniNeed.get(x.city)||0))pniNeed.set(x.city,wn);}
   const pu=portsAt(cs);
   for(const c of cs){const p=S.pops[c];if(p.rupDay===S.day)continue;
     const ld=load(c,pu.get(c)),wn=pniNeed.get(c)||0,needPni=wn>pniLagMax(c);if(ld<at&&!needPni)continue;
     const steps=needPni?Math.min(4,Math.max(1,Math.ceil(wn/PNI_LAG_RT)-(p.routers||1))):1;
     for(let st=0;st<steps;st++){const rt=p.routers||1,nr=rtrNext(c),nx=nr.nx;
       // A swap with one router is a maintenance window: the intern only swaps where a second router carries the traffic.
       // With a chosen model the swaps are the ones above; a busy POP only gets more routers.
       const swap=!fix&&nr.swap,add=nr.add;
       const doSwap=needPni?false:how==='swap'?swap:how==='add'?false:swap&&(rt>=4||!add);if(!doSwap&&(how==='swap'||!add))break;
       const cost=doSwap?swapCost(c,nx):addCost(c);if(!X.can('routers',cost))break;
       if(!X.pay('routers',()=>doSwap?ACT.upRouter({city:c,g:nx}):ACT.addRouter({city:c})))break;
       X.did('routers',c+(doSwap?' ⇧'+RG[nx].pn:' +1'));yield;if(doSwap)break;}}},
 // Wholesale's transit policy steps first (tpDay(), 49-transit-policy.js); a port it set to backup (tp) is not grown for traffic.
 *transit(X){if(scnRule('noTransit'))return;const N=opsP('transit','x');tpDay(X);
   for(const c of opsPops('transit')){let ts=S.transit.filter(t=>t.city===c&&!t.tp);if(!ts.length)continue;
     // Thirty days of 95th-percentile-ish history per port; their peaks summed is a safe (high) estimate of the POP's peak.
     const peak=ts.reduce((a,t)=>a+(t.hist||[]).reduce((m,v)=>Math.max(m,v),0),0)*opsAhead();if(!(peak>0))continue;
     // "Already connected" (#227): only the providers you buy from here, the smallest first, never a new contract.
     const have=opsP('transit','prov')==='have',n=have?null:opsProv(c);if(!have&&!n)continue;
     const grow=t=>{const k=t.n||1,up=t.tier+1;
       if(k<4&&portOk(c,t.tier))return {cost:PORT[t.tier].setup,go:()=>ACT.lagT({id:t.id,d:1}),w:'+1×'+PORT[t.tier].n};
       if(PORT[up]&&portShown(up)&&portOk(c,up))return {cost:PORT[up].setup*k,go:()=>ACT.buyTransit({city:c,net:t.net,tier:up}),w:PORT[t.tier].n+'→'+PORT[up].n};
       if(k<LAG_MAX&&portOk(c,t.tier))return {cost:PORT[t.tier].setup,go:()=>ACT.lagT({id:t.id,d:1}),w:'+1×'+PORT[t.tier].n};return null;};
     for(let step=0;step<4;step++){const cap=ts.reduce((a,t)=>a+lagCap(PORT[t.tier].g,t.n),0);if(cap>=N*peak)break;
       let job=null;
       if(have){for(const t of ts.filter(x=>!opsTrBanned(x.net)).slice().sort((a,b)=>lagCap(PORT[a.tier].g,a.n)-lagCap(PORT[b.tier].g,b.n)||transitPerG(NET[a.net],c,!!a.premium)-transitPerG(NET[b.net],c,!!b.premium))){job=grow(t);if(job)break;}}
       else{const t=ts.find(x=>x.net===n.id);
         if(t)job=grow(t);
         else{const need=N*peak-cap,ok=PORT.map((P,i)=>i).filter(i=>portShown(i)&&portOk(c,i)),i=ok.find(i=>PORT[i].g>=need)??ok.at(-1);
           if(i!==undefined)job={cost:PORT[i].setup,go:()=>ACT.buyTransit({city:c,net:n.id,tier:i}),w:'+'+PORT[i].n};}}
       if(!job||!X.can('transit',job.cost)||!X.pay('transit',job.go))break;
       X.did('transit',c+' '+job.w);ts=S.transit.filter(t=>t.city===c&&!t.tp);yield;}}},
 // PNIs and IX ports keep Headroom times today's traffic, hottest first. One port at a POP with several routers gets a
 // second in a LAG, so it is not the only way out; anything else moves up to the smallest port size that fits. A PNI
 // augment lands weeks later, so that port waits for it. A flood fills ports for a day or two: not worth buying for.
 *ports(X){if(ddosAll().length||!X.can('ports',1,0,true))return;const N=S.ops.on.lean&&opsP('lean','port')?Math.min(opsP('ports','x'),1.25):opsP('ports','x'),L=[],qh=qlHotSet(),
   // Router ports that pending PNI augments will take when they land are spoken for.
   // Both, by city, are worked out once between two jobs (a job may change them; KV is dropped after each), in the order
   // the PNIs come, as the sum over them was: the same numbers.
   KV={rv:null,pu:new Map()},
   resv=c=>{if(!KV.rv){KV.rv=new Map();for(const p of S.pni)if(p.up)KV.rv.set(p.city,(KV.rv.get(p.city)||0)+Math.max(0,PORT_SLOT(p.up.tier)*(p.up.n||1)-PORT_SLOT(p.tier)*(p.n||1)));}return KV.rv.get(c)||0;},
   used=c=>{let u=KV.pu.get(c);if(u===undefined)KV.pu.set(c,u=portsUsed(c));return u;},room=c=>portsMax(c)-used(c)+1e-9-resv(c);
   // Each port: cap() now, use today, lag() and ups() the jobs it could have as {cost, cap after, w for the log, go}, sig() to see a job took.
   for(const p of S.pni){const c=p.city,use=(R.usePni[p.id]||0)*opsAhead(),sameUp=!!p.up&&p.up.tier===p.tier&&!!p.up.g1===!!p.g1;
     if(!pniOn(p)||(p.up&&!sameUp)||!opsHere('ports',c))continue;
     const curCap=lagCap(pniG(p),p.n),qlP=qh.P.has(p.id),ov=use>=curCap*0.96?pniWant(c,p.net):0;
     const want=qlP?Math.max(N*(use+ov),curCap*1.5):N*(use+ov);
     const effN=()=>p.up?(p.up.n||1):(p.n||1),cap=()=>lagCap(pniG(p),effN());
     if((!qlP&&!(use>0))||cap()>=want)continue;
     if(sameUp&&(cap()>=want*0.95||(use<curCap*0.90&&lagCap(pniG(p),effN()+1)>=want)))continue;
     L.push({city:c,at:c,use,want,u:qlP?Math.max(use/Math.max(1,curCap),1.1):(use+ov)/Math.max(1,curCap),cap,n:effN,rt:(S.pops[c]||{}).routers||1,
       busy:()=>!!p.up&&!(p.up.tier===p.tier&&!!p.up.g1===!!p.g1),sig:()=>[p.tier,p.n||1,!!p.g1,p.up?p.up.tier+':'+p.up.n:''].join(),
       lag:()=>{const cur=effN(),maxAdd=Math.min(pniLagMax(c)-cur,Math.floor(room(c)/PORT_SLOT(p.tier)));if(maxAdd<=0||msfNope(p.net,c))return null;
         const g=pniG(p),uc=1500+PORT[p.tier].setup/2,canUpT=!p.up&&PORT.some((_,ti)=>(p.g1?ti===0:ti>p.tier)&&portShown(ti)&&portOk(c,ti));
         let add=1;if(!canUpT)while(add<maxAdd&&lagCap(g,cur+add)<want)add++;
         if(add>1&&!X.can('ports',uc*add,0,true)){let lo=1,hi=add;while(lo<hi){const m=Math.ceil((lo+hi)/2);if(X.can('ports',uc*m,0,true))lo=m;else hi=m-1;}add=lo;}
         return {cost:uc*add,cap:lagCap(g,cur+add),w:'+'+add+'×'+pniPN(p),go:()=>ACT.lagP({id:p.id,d:add})};},
       ups:()=>{if(p.up)return [];const out=[];for(let t=p.g1?0:p.tier+1;t<PORT.length&&portShown(t);t++){const q=pniQuote(c,p.net,t,resv(c));if(q&&!q.why)out.push({cost:q.cost,cap:lagCap(PORT[t].g,effN()),w:pniPN(p)+'→'+PORT[t].n,go:()=>ACT.pni({city:c,net:p.net,tier:t})});}return out;}});}
   // Nominal capacity, not ixCap(): a LACP fault or one building down halves a LAG for a day or two, not worth a bigger port.
  for(const x in S.ixp){if(modeOn('outcast'))continue;const c=ixCity(x),use=(R.useIx[x]||0)*opsAhead(),n=()=>(S.ixn||{})[x]||1,cap=()=>lagCap(PORT[S.ixp[x]].g,n())*(isRemote(x)?REMOTE_CAP:1),pop=S.pops[c],qlX=qh.X.has(x),want=qlX?Math.max(N*use,cap()*1.5):N*use;if(S.myIx[x]||(!qlX&&!(use>0))||!(cap()>0)||cap()>=want||!opsHere('ports',c))continue;
     const g=()=>PORT[S.ixp[x]].g;
     L.push({city:c,at:x,use,want,u:qlX?Math.max(use/cap(),1.1):use/cap(),cap,n,rt:pop?pop.routers||1:1,busy:()=>false,sig:()=>S.ixp[x]+','+n(),
       lag:()=>pop&&n()<LAG_MAX&&PORT_SLOT(S.ixp[x])<=room(c)?{cost:ixPortMo(x,S.ixp[x]),cap:cap()*lagCap(g(),n()+1)/lagCap(g(),n()),w:'+1×'+PORT[S.ixp[x]].n,go:()=>ACT.lagIx({city:x,d:1})}:null,
       // A remote port (no POP there) stops at 100G; at a POP the router has to take the bigger port.
       ups:()=>{const out=[],t0=S.ixp[x];for(let t=t0+1;t<PORT.length&&portShown(t);t++){if(pop?!portOk(c,t)||(PORT_SLOT(t)-PORT_SLOT(t0))*n()>room(c):t>1)continue;
         out.push({cost:ixPortMo(x,t)*n(),cap:cap()*lagCap(PORT[t].g,n())/lagCap(g(),n()),w:PORT[t0].n+'→'+PORT[t].n,go:()=>ACT.buyIx({city:x,tier:t})});}return out;}});}
   for(const o of L.sort((a,b)=>b.u-a.u))for(let step=0;step<3&&!o.busy()&&o.cap()<o.want;step++){
     const lag=o.lag(),wantLag=o.n()<2&&o.rt>1,ups=wantLag&&lag?null:o.ups(),fit=ups&&(ups.find(u=>u.cap>=o.want)||ups.at(-1)),job=wantLag?lag||fit:fit||lag,was=o.sig();
     if(!job||!X.can('ports',job.cost)||!X.pay('ports',()=>{job.go();return o.sig()!==was;})){KV.rv=null;KV.pu.clear();break;}
     KV.rv=null;KV.pu.clear();X.did('ports',o.at+' '+job.w);yield;}},
 // Virtual circuits (VXCs) on cloud fabrics: step hot circuits up to 50G or 100G (growing fabric NNI ports to fit),
 // and optionally add parallel 100G circuits on pure-VXC POP-to-POP routes once all existing circuits are at 100G.
 *vxcup(X){if(modeOn('autarky'))return;
   const at=opsP('vxcup','at')/100,add=opsP('vxcup','add'),top=VXC.length-1,VXC_PAR_MAX=8;
   const glass=new Set(S.links.filter(l=>l.kind==='df').map(edgeKey));
   const okPop=c=>!S.pops[c]||(opsHere('vxcup',c)&&!homeCut(c));
   const nniPlan=(c,prov,need)=>{if(!S.pops[c])return {ok:true,cost:0,mo:0};
     const pt=nniPort(c,prov);if(!pt)return {ok:false};
     if(nniCap(pt)+1e-9>=need)return {ok:true,cost:0,mo:0};
     if(!opsHere('vxcup',c)||homeCut(c))return {ok:false};
     let t=pt.tier,n=pt.n||1,used=portsUsed(c),max=portsMax(c),cost=0,mo=0;
     for(let step=0;step<8&&lagCap(NNI[t].g,n)+1e-9<need;step++){
       let up=-1;
       for(let k=t+1;k<NNI.length;k++)if(portOk(c,k)&&used+(PORT_SLOT(k)-PORT_SLOT(t))*n<=max+1e-9){up=k;if(lagCap(NNI[k].g,n)+1e-9>=need)break;}
       if(up>=0){used+=(PORT_SLOT(up)-PORT_SLOT(t))*n;cost+=NNI[up].mo*n;mo+=(NNI[up].mo-NNI[t].mo)*n;t=up;}
       else if(n<LAG_MAX&&portOk(c,t)&&used+PORT_SLOT(t)<=max+1e-9){used+=PORT_SLOT(t);cost+=NNI[t].mo;mo+=NNI[t].mo;n++;}
       else return {ok:false};}
     return lagCap(NNI[t].g,n)+1e-9>=need?{ok:true,cost,mo}:{ok:false};};
   function* nniGrow(c,prov,need){if(!S.pops[c])return true;
     const pt=nniPort(c,prov);if(!pt)return false;
     for(let step=0;step<8&&nniCap(pt)+1e-9<need;step++){
       const t0=pt.tier,n=pt.n||1,room=portsMax(c)-portsUsed(c)+1e-9;
       let up=-1;
       for(let k=t0+1;k<NNI.length;k++)if(portOk(c,k)&&(PORT_SLOT(k)-PORT_SLOT(t0))*n<=room){up=k;if(lagCap(NNI[k].g,n)+1e-9>=need)break;}
       if(up>=0){const cost=NNI[up].mo*n,dmo=(NNI[up].mo-NNI[t0].mo)*n;
         if(!X.can('vxcup',cost,dmo)||!X.pay('vxcup',()=>{ACT.buyNni({city:c,prov,tier:up});return pt.tier===up;}))return false;
         X.did('nniup',c+' '+NNI[t0].n+'→'+NNI[up].n);yield;}
       else if(n<LAG_MAX&&portOk(c,t0)&&PORT_SLOT(t0)<=room){const cost=NNI[t0].mo;
         if(!X.can('vxcup',cost,cost)||!X.pay('vxcup',()=>{ACT.lagNni({city:c,prov,d:1});return (pt.n||1)>n;}))return false;
         X.did('nniup',c+' +1×'+NNI[t0].n);yield;}
       else return false;}
     return nniCap(pt)+1e-9>=need;}
   // 0. Expand hot fabric NNI ports (e.g. filled by cloud-exchange customer deals) via tier upgrade or LAG member.
   const hotNni=[];
   for(const pt of S.nni||[]){if(!opsHere('vxcup',pt.city)||homeCut(pt.city))continue;
     const cap=nniCap(pt),used=nniUsed(pt.city,pt.prov);if(!(cap>0)||!(used>0)||used<cap*at)continue;
     const hasBiz=S.biz.some(b=>BIZ_T[b.type].nni&&b.prov===pt.prov&&b.city===pt.city);
     if(!hasBiz&&pt.tier===0&&(pt.n||1)===1&&used<=cap+1e-9)continue;
     hotNni.push({pt,u:used/cap,need:Math.max(used+1,used/at+1)});}
   for(const {pt,need} of hotNni.sort((a,b)=>b.u-a.u)){
     const p=nniPlan(pt.city,pt.prov,need);
     if(!p.ok||!p.cost||!X.can('vxcup',p.cost,p.mo))continue;
     yield* nniGrow(pt.city,pt.prov,need);}
   // 1. Step hot VXCs up (10G → 50G → 100G), hottest first, expanding NNI ports at POP endpoints to fit.
   const hotVxc=[];
   for(const l of S.links){if(l.kind!=='vxc'||linkDown(l)||l.vt>=top||glass.has(edgeKey(l))||!okPop(l.a)||!okPop(l.b))continue;
     const cap=capOf(l),load=((R.load&&R.load[l.id])||0)*opsAhead();if(!(cap>0)||load<cap*at)continue;
     hotVxc.push({l,u:load/cap});}
   for(const {l} of hotVxc.sort((a,b)=>b.u-a.u)){
     const t0=l.vt,t=t0+1;if(!VXC[t])continue;
     const extra=VXC[t].g-VXC[t0].g,nm=vxcMo(l.km,l.sub,t),dmo=nm-(l.mo||0);
     const na=nniUsed(l.a,l.prov)+extra,nb=nniUsed(l.b,l.prov)+extra;
     const pa=nniPlan(l.a,l.prov,na),pb=nniPlan(l.b,l.prov,nb);
     if(!pa.ok||!pb.ok||!X.can('vxcup',pa.cost+pb.cost+nm,pa.mo+pb.mo+dmo))continue;
     if(pa.cost>0&&!(yield* nniGrow(l.a,l.prov,na)))continue;
     if(pb.cost>0&&!(yield* nniGrow(l.b,l.prov,nb)))continue;
     if(X.pay('vxcup',()=>{ACT.upVxc({id:l.id,t});return l.vt===t;})){X.did('vxcup',l.a+'|'+l.b+' '+VXC[t0].n+'→'+VXC[t].n);yield;}}
   // 2. When all VXCs on a pure-VXC POP-to-POP route are already 100G and still hot, optionally add a parallel 100G VXC.
   if(!add)return;
   const byEdge=new Map();
   for(const l of S.links){const k=edgeKey(l);(byEdge.get(k)||byEdge.set(k,[]).get(k)).push(l);}
   const hotPar=[];
   for(const [k,ls] of byEdge){if(glass.has(k)||ls.some(l=>l.kind!=='vxc')||ls.length>=VXC_PAR_MAX)continue;
     const live=ls.filter(l=>!linkDown(l));if(!live.length||live.some(l=>l.vt<top))continue;
     const a=live[0].a,b=live[0].b;if(!S.pops[a]||!S.pops[b]||noTalk(a,b)||!okPop(a)||!okPop(b))continue;
     const cap=live.reduce((s,l)=>s+capOf(l),0),load=live.reduce((s,l)=>s+((R.load&&R.load[l.id])||0),0)*opsAhead();
     if(!(cap>0)||load<cap*at)continue;
     const prov=live.map(l=>l.prov).find(p=>nniPort(a,p)&&nniPort(b,p)&&!(S.ev.fab&&S.ev.fab[p]>S.day));
     if(prov)hotPar.push({a,b,prov,u:load/cap});}
   for(const {a,b,prov} of hotPar.sort((x,y)=>y.u-x.u)){
     const extra=VXC[top].g,nm=vxcMo(linkKm(a,b),isSub(a,b),top);
     const na=nniUsed(a,prov)+extra,nb=nniUsed(b,prov)+extra;
     const pa=nniPlan(a,prov,na),pb=nniPlan(b,prov,nb);
     if(!pa.ok||!pb.ok||!X.can('vxcup',pa.cost+pb.cost+nm,pa.mo+pb.mo+nm))continue;
     if(pa.cost>0&&!(yield* nniGrow(a,prov,na)))continue;
     if(pb.cost>0&&!(yield* nniGrow(b,prov,nb)))continue;
     if(X.pay('vxcup',()=>{const n0=S.links.length;ACT.buyVxc({a,b,prov,t:top});return S.links.length>n0;})){X.did('vxcup',a+'|'+b+' +'+VXC[top].n);yield;}}},
 // Profitable broadband-driven map expansion: launch broadband on connected POPs that lack it, and periodically open
 // the quickest-payback profitable unbuilt city via leased wave, dark-fiber IRU, or self-built land/subsea cable.
 // Never buys transit when Tier 1 or already transit-free; delays broadband on IRU/self-build POPs until fiber is lit.
 *expand(X){if(hyper())return;
   const via=opsP('expand','via'),dual=opsP('expand','dual'),pay=opsP('expand','pay'),pace=opsP('expand','pace');
   const t1Free=isTier1()||scnRule('noTransit');
   const bbRevMo=c=>{const cap=eyeP(c)*rvBbCap(c),gross=cap*EYE_RATE*arpuOf(c)*rvBbArpu(c),
     lev=scnRule('levy'),ac=realEco(),cut=CITY[c].au?(lev?AU_LEVY:(ac?accessCut(c):AU_WHOLESALE)):(ac?accessCut(c):0);
     return gross*(1-cut);};
   const fedTrDeals=(S.fed&&S.fed.deals||[]).filter(d=>d.kind==='transit'&&d.role==='buy'&&d.state==='active');
   const avgTrRate=t1Free?0:(S.transit.length?Math.min(...S.transit.map(t=>transitPerG(NET[t.net],t.city,premOn(t)))):fedTrDeals.length?Math.min(...fedTrDeals.map(d=>d.terms&&Number.isFinite(d.terms.perG)?d.terms.perG:20)):20);
   const estTrMo=c=>t1Free?0:eyeP(c)*rvBbCap(c)*0.45*avgTrRate;
   const popLive=c=>!!S.pops[c]&&!homeCut(c)&&(S.transit.some(t=>t.city===c)||fedTrDeals.some(d=>d.city===c)||S.links.some(l=>(l.a===c||l.b===c)&&!linkDown(l)&&capOf(l)>0));
   const popPeers=c=>{const s=new Set();for(const l of S.links){if(l.a!==c&&l.b!==c)continue;const o=l.a===c?l.b:l.a;if(!S.pops[o]||homeCut(o))continue;if(!linkDown(l)||l.kind==='df'&&l.ready>S.day&&!(l.cut>S.day))s.add(o);}return s;};
   let addedMo=0;
   const affordMo=mo=>!R||!Number.isFinite(R.revMo)||!Number.isFinite(R.costMo)||R.revMo-R.costMo-addedMo-mo>Math.max(0,R.costMo*0.08);
   // 1. Launch broadband on already-built connected POPs that are profitable (e.g. newly lit IRU/self-built POPs).
   for(const c of Object.keys(S.pops).filter(c=>!S.pops[c].bb&&popLive(c)).sort((a,b)=>bbRevMo(b)-bbRevMo(a)||(a<b?-1:1))){
     const net=bbRevMo(c)-estTrMo(c),cost=bbCost(c);
     if(!(net>0)||cost/net>pay||!X.can('expand',cost))continue;
     if(X.pay('expand',()=>{ACT.launchBB({city:c});return !!S.pops[c].bb;})){X.did('expbb',c);yield;}}
   if(!affordMo(1))return;
   const anchors=Object.keys(S.pops).filter(popLive);if(!anchors.length)return;
   const sq=popStdQuote(),stdCost=sq?sq.cost:0,stdMo=sq?sq.mo:0;
   const dfRg=(sq?RG[sq.g].cls:0)<1?(RG.map((r,i)=>i).filter(i=>RG[i].cls>=1&&rgOpen(i)&&rgNew(i)).sort((a,b)=>RG[a].cls-RG[b].cls||RG[a].cost-RG[b].cost||a-b)[0]??-1):-1,dfRgOk=dfRg>=0&&rgOpen(dfRg)&&rgNew(dfRg);
   const dfRgUp=dfRgOk?Math.max(0,Math.round(RG[dfRg].cost*hwMul('rt')*techMul(RG[dfRg].lvl))-tradeIn(0,1)):0;
   const dfRgMo=dfRgOk?RG[dfRg].mo-RG[0].mo:0;
   const kinds=via==='auto'?['iru','build','wave']:[via];
   let seaFresh=typeof Worker==='undefined'||(typeof SEA_SURVEY!=='undefined'&&SEA_SURVEY.failed)?1:4;
   const quoteLink=(a,b,kind)=>{
     if(kind==='wave'){
       if(modeOn('autarky')||noTalk(a,b)||!cnGateOk(a,b)||portsMax(a)-portsUsed(a)<1-1e-9||(S.pops[b]&&portsMax(b)-portsUsed(b)<1-1e-9))return null;
       const ui={v:UI.via,c:UI.cnPrem,r:UI.route};UI.via='';UI.cnPrem=false;UI.route='';
       try{const border=cnCity(a)!==cnCity(b),mult=border?3:1,wr=waveRoute(a,b,mult,border);if(!wr)return null;
         const bRg=S.pops[b]?(S.pops[b].rgen||0):(sq?sq.g:0),maxT=Math.min(RG[S.pops[a].rgen||0].maxLT,RG[bRg].maxLT);
         const ok=LT.map((x,i)=>i).filter(i=>i<=maxT&&!subWaveWhy(i,wr.km,wr.sub)&&!soldOut(a,b,i,wr.cab));if(!ok.length)return null;
         const fullDem=Math.max((S.pops[b]&&R.cityDem&&R.cityDem[b])||0,eyeP(b)*rvBbCap(b));
         const need=Math.max(fullDem*1.25,bbStart(b)*2,10),tier=ok.find(i=>LT[i].g>=need)??ok.at(-1);
         const linkUp=Math.round(waveMo(wr.km,wr.sub,tier)*wr.wm);
         return {a,b,kind:'wave',tier,km:wr.km,sub:wr.sub,linkUp,linkMo:linkUp,instant:true,tag:LT[tier].n};
       }finally{UI.via=ui.v;UI.cnPrem=ui.c;UI.route=ui.r;}}
     if(kind==='iru'){
       if(modeOn('autarky')||glassLvl()<2||RG[S.pops[a].rgen||0].cls<1||(S.pops[b]&&RG[S.pops[b].rgen||0].cls<1)||!dfAllowed(a,b))return null;
       const sc=isSub(a,b)?subDfCable(a,b):null,km=sc?sc.km:landKm(a,b),sys=techOk('sys','roadm',DF_SYS.roadm.lvl)?'roadm':'lite';
       if(!sysSpanOk(sys,km)||glassNoWhy(km,!!sc,false))return null;
       const linkUp=sysCost(sys)+ampCount(km)*ampUp(false)*sysHx(sys),linkMo=dfLeaseAB(a,b,km)+ampCount(km)*AMP_MO;
       return {a,b,kind:'iru',sys,km,sub:!!sc,linkUp,linkMo,instant:false,tag:'IRU'};}
     if(kind==='build'){
       if(RG[S.pops[a].rgen||0].cls<1||(S.pops[b]&&RG[S.pops[b].rgen||0].cls<1))return null;
       if(!isSub(a,b)){
         if(glassLvl()<2||!dfAllowed(a,b))return null;
         const km=landKm(a,b),sys=techOk('sys','roadm',DF_SYS.roadm.lvl)?'roadm':'lite';
         if(!sysSpanOk(sys,km)||glassNoWhy(km,false,true))return null;
         const linkUp=digCost(km)+sysCost(sys)+ampCount(km)*ampUp(true)*sysHx(sys),linkMo=Math.round(km*0.15)+ampCount(km)*AMP_MO;
         return {a,b,kind:'build',sys,km,sub:false,linkUp,linkMo,instant:false,tag:'DF'};}
       if(!cabOpen()||!landing(a)||!landing(b)||cnCity(a)||cnCity(b)||noTalk(a,b))return null;
       seaSync();if(!SEA_NAV.routes.has(seaKey(a,b))&&!SEA_SURVEY.pending.has(seaKey(a,b))){if(seaFresh<=0)return null;seaFresh--;}
       if(ownCabWhy(a,b))return null;
       const u=optxUps(seaQuote(a,b,'standard').km);if(!u)return null;
       const q=sysQuote({lands:[a,b],routes:[[a,b,SUB_PAIRS_MAX]],design:'standard',up:u});if(q.why)return null;
       return {a,b,kind:'build',sub:true,u,km:q.km,linkUp:q.cost,linkMo:Math.round(q.km*OWNCAB_OM),instant:false,tag:'SUB'};}
     return null;};
   const placeLink=q=>{
     const ui={p:UI.pending,v:UI.via,c:UI.cnPrem,r:UI.route,m:UI.lmode,s:UI.dfSrc,y:UI.dfSys,d:UI.seaDesign,t:UI.seaterminal,e:UI.seaengineering,st:UI.dfStr,hc:UI.dfHc};
     const n0=S.links.length;
     try{UI.pending={a:q.a,b:q.b};UI.via='';UI.cnPrem=false;UI.route='';UI.dfStr=UI.dfHc=false;
       if(q.kind==='wave')ACT.buildLink({tier:q.tier});
       else if(q.kind==='iru'){UI.lmode='df';UI.dfSrc='lease';UI.dfSys=q.sys;ACT.orderDf();}
       else if(q.kind==='build'&&!q.sub){UI.lmode='df';UI.dfSrc='build';UI.dfSys=q.sys;ACT.orderDf();}
       else if(q.kind==='build'&&q.sub){UI.lmode='df';UI.dfSrc='cable';UI.seaDesign='standard';UI.seaterminal=q.u.terminal;UI.seaengineering=q.u.engineering;ACT.orderCable();}
       return S.links.length>n0;
     }finally{UI.pending=ui.p;UI.via=ui.v;UI.cnPrem=ui.c;UI.route=ui.r;UI.lmode=ui.m;UI.dfSrc=ui.s;UI.dfSys=ui.y;UI.seaDesign=ui.d;UI.seaterminal=ui.t;UI.seaengineering=ui.e;UI.dfStr=ui.st;UI.dfHc=ui.hc;}};
   // 1.5. When Safe-Metro dual-homing is on, heal at most one existing single-homed POP (or cut-vertex island behind a failing metro) per shift.
   if(dual&&anchors.length>=2){
     const qlBadSet=new Set();if(S.ql&&S.ql.m)for(const m in S.ql.m)if(qlFresh(m))for(const c of S.ql.m[m].b||[])qlBadSet.add(c);
     const leaves=Object.keys(S.pops).filter(c=>!homeCut(c)&&popPeers(c).size<2).sort((a,b)=>(qlBadSet.has(b)-qlBadSet.has(a))||((R.cityDem&&R.cityDem[b])||0)-((R.cityDem&&R.cityDem[a])||0)||(a<b?-1:1));
     let healed=false;
     for(const b of leaves){
       const peers=popPeers(b),cands=anchors.filter(a=>a!==b&&!peers.has(a));if(!cands.length)continue;
       const near=cands.slice().sort((x,y)=>kmBetween(x,b)-kmBetween(y,b)).slice(0,6);
       if(cnCity(b))for(const x of cands.filter(x=>cnGateOk(x,b)&&!near.includes(x)).sort((x,y)=>kmBetween(x,b)-kmBetween(y,b)).slice(0,2))near.push(x);
       let pickQ=null;
       for(const a of near)for(const kind of kinds){
         const q=quoteLink(a,b,kind);if(!q||!affordMo(q.linkMo)||!X.can('expand',q.linkUp,q.linkMo,true))continue;
         const sc=(q.linkUp+12*q.linkMo)*(via==='auto'&&kind!=='wave'?0.85:1);
         if(!pickQ||sc<pickQ.sc)pickQ={...q,sc};}
       if(pickQ&&X.can('expand',pickQ.linkUp,pickQ.linkMo)&&X.pay('expand',()=>placeLink(pickQ))){addedMo+=pickQ.linkMo;X.did('expdual',b+' '+pickQ.tag);healed=true;yield;break;}}
     // Cut-vertex island healing: if a failing Safe Metro disconnects a whole multi-POP island (e.g. Java behind SIN), bridge it to the main component.
     if(!healed&&S.ql&&S.ql.m){
       const adjAll=new Map();
       for(const l of S.links){if(linkDown(l)&&(l.kind!=='df'||!(l.ready>S.day)||l.cut>S.day))continue;
         if(!S.pops[l.a]||!S.pops[l.b]||homeCut(l.a)||homeCut(l.b))continue;
         (adjAll.get(l.a)||adjAll.set(l.a,[]).get(l.a)).push(l.b);(adjAll.get(l.b)||adjAll.set(l.b,[]).get(l.b)).push(l.a);}
       const bfsNo=(start,ban)=>{const seen=new Set([start]),q=[start];for(let i=0;i<q.length;i++)for(const v of adjAll.get(q[i])||[])if(v!==ban&&!seen.has(v)){seen.add(v);q.push(v);}return seen;};
       for(const m of Object.keys(S.ql.m)){const rec=S.ql.m[m];if(!qlFresh(m)||!rec||!rec.b||!rec.b.length)continue;
         const root=anchors.find(a=>a!==m);if(!root)continue;
         let main=bfsNo(root,m);if(main.size<anchors.length/2){const alt=anchors.find(a=>a!==m&&!main.has(a));if(alt){const m2=bfsNo(alt,m);if(m2.size>main.size)main=m2;}}
         const cut=rec.b.find(c=>S.pops[c]&&!homeCut(c)&&!main.has(c));if(!cut)continue;
         const isle=[...bfsNo(cut,m)].filter(c=>S.pops[c]&&!homeCut(c)).sort((a,b)=>((R.cityDem&&R.cityDem[b])||0)-((R.cityDem&&R.cityDem[a])||0)).slice(0,6);
         const mainArr=[...main];let pickQ=null;
         for(const b of isle){const byD=mainArr.slice().sort((x,y)=>kmBetween(x,b)-kmBetween(y,b)),near=byD.slice(0,6);
           for(const x of byD)if(near.length<14&&!near.includes(x)&&(cablesOk(x,b).length||dfAllowed(x,b)))near.push(x);
           for(const a of near)for(const kind of kinds){const q=quoteLink(a,b,kind);if(!q||!affordMo(q.linkMo)||!X.can('expand',q.linkUp,q.linkMo,true))continue;
             const sc=(q.linkUp+12*q.linkMo)*(via==='auto'&&kind!=='wave'?0.85:1);if(!pickQ||sc<pickQ.sc)pickQ={...q,sc};}}
         if(pickQ&&X.can('expand',pickQ.linkUp,pickQ.linkMo)&&X.pay('expand',()=>placeLink(pickQ))){addedMo+=pickQ.linkMo;X.did('expdual',pickQ.b+' '+pickQ.tag);yield;break;}}}}
   // 1.6. Level 15 Fast-Routes: open missing relay POPs along failing qlVia shortest paths (paid at full POP cost).
   if(qlKind()==='lat'){const relays=[];const seenR=new Set();
     for(const h of qlLatHops())for(const c of [h.a,h.b])if(!S.pops[c]&&!seenR.has(c)&&cityOn(c)&&!qlShut(CITY[c])&&!osOn(c)){seenR.add(c);relays.push(c);}
     let opened=0;
     for(const c of relays){if(opened>=2)break;const up=popCost(c)+stdCost,mo=popMo(c)+RG[0].mo+stdMo;
       if(!affordMo(mo)||!X.can('expand',up,mo))continue;
       if(X.pay('expand',()=>{ACT.buildPop({city:c});if(!S.pops[c])return false;
         if(dfRgOk&&RG[S.pops[c].rgen||0].cls<1&&S.cash>=swapCost(c,dfRg))ACT.upRouter({city:c,g:dfRg});return true;})){
         addedMo+=mo;X.did('expand',c);opened++;yield;}}}
   // 2. Open at most one new profitable city per pace interval, only while the network itself is profitable.
   if(S.ops.expDay>=0&&S.day-S.ops.expDay<pace)return;
   const expSig=via+'|'+dual+'|'+pay+'|'+opsCap('expand')+'|'+anchors.length;
   if(!window.__TUBES_TEST__&&UI.expIdle&&UI.expIdle.s===S&&UI.expIdle.sig===expSig&&S.day-UI.expIdle.d<3&&S.cash<=UI.expIdle.c*1.15)return;
   const needDual=dual&&anchors.length>=2;
   let best=null,miss=null,scanN=0;
   for(const C of CITIES){if(++scanN%32===0)yield;const b=C.id;if(S.pops[b]||!cityOn(b)||(cnCity(b)&&!cnOk())||osOn(b))continue;
     const rev=bbRevMo(b),popFixed=popMo(b)+RG[0].mo+stdMo+(ruCity(b)?RU_BOX_MO:0),trMo=estTrMo(b),maxNet=rev-popFixed-trMo;
     if(!(maxNet>0))continue;
     const baseUp=popCost(b)+stdCost+bbCost(b);if(baseUp/maxNet>pay)continue;
     const near=anchors.slice().sort((x,y)=>kmBetween(x,b)-kmBetween(y,b)).slice(0,6);
     if(cnCity(b))for(const x of anchors.filter(x=>cnGateOk(x,b)&&!near.includes(x)).sort((x,y)=>kmBetween(x,b)-kmBetween(y,b)).slice(0,2))near.push(x);
     const wantIx=S.ops.tpl.ix&&!modeOn('outcast')&&!!C.ix&&!isDk(b),ixMo=wantIx?ixPortMo(b,0):0;
     const evalCand=(q1,q2)=>{
       const needDfRg=q1.kind!=='wave'||(!!q2&&q2.kind!=='wave');
       if(needDfRg&&dfRg>=0&&!dfRgOk)return;
       const rUp=needDfRg?dfRgUp:0,rMo=needDfRg?dfRgMo:0;
       const lUp=q1.linkUp+(q2?q2.linkUp:0),lMo=q1.linkMo+(q2?q2.linkMo:0),instant=q1.instant||(!!q2&&q2.instant);
       const totUp=baseUp+rUp+lUp+ixMo,upNow=popCost(b)+stdCost+rUp+lUp+(instant?bbCost(b):0)+ixMo,fixMo=popFixed+rMo+lMo+ixMo,netMo=rev-fixMo-trMo;
       if(!(netMo>0))return;
       const pb=totUp/netMo;if(pb>pay||!affordMo(fixMo))return;
       const dfCnt=(q1.kind!=='wave'?1:0)+(q2&&q2.kind!=='wave'?1:0);
       const score=via==='auto'?(q2?(dfCnt===2?pb*0.85:dfCnt===1?pb*0.92:pb):(dfCnt?pb*0.85:pb)):pb;
       const cand={b,q1,q2,needDfRg,instant,km:Math.min(q1.km,q2?q2.km:Infinity),totUp,upNow,fixMo,netMo,pb,score,wantIx};
       if(!X.can('expand',upNow,fixMo,true)){if(!miss||cand.upNow<miss.upNow)miss=cand;return;}
       if(!best||cand.score<best.score-1e-9||(Math.abs(cand.score-best.score)<=1e-9&&(cand.netMo>best.netMo||(cand.netMo===best.netMo&&cand.b<best.b))))best=cand;};
     if(!needDual){
       for(const a of near)for(const kind of kinds){const q=quoteLink(a,b,kind);if(q)evalCand(q,null);}
     }else{
       const byA=[];
       for(const a of near){let ba=null;
         for(const kind of kinds){const q=quoteLink(a,b,kind);if(!q)continue;if(kind!=='wave'&&dfRg>=0&&!dfRgOk)continue;
           const sc=(q.linkUp+12*q.linkMo)*(via==='auto'&&kind!=='wave'?0.85:1);
           if(!ba||sc<ba.sc)ba={...q,sc};}
         if(ba)byA.push(ba);}
       for(let i=0;i<byA.length;i++)for(let j=i+1;j<byA.length;j++)evalCand(byA[i],byA[j]);}}
   if(!best){UI.expIdle={s:S,sig:expSig,d:S.day,c:S.cash};if(miss)X.can('expand',miss.upNow,miss.fixMo);return;}
   UI.expIdle=null;
   if(!X.can('expand',best.upNow,best.fixMo))return;
   let q1=best.q1,q2=best.q2;if(q2&&q1.kind==='wave'&&q2.kind!=='wave')[q1,q2]=[q2,q1];
   const ok=X.pay('expand',()=>{
     ACT.buildPop({city:best.b});if(!S.pops[best.b])return false;
     if(best.needDfRg&&dfRgOk&&RG[S.pops[best.b].rgen||0].cls<1&&S.cash>=swapCost(best.b,dfRg))ACT.upRouter({city:best.b,g:dfRg});
     if(!placeLink(q1))return false;
     if(q2)placeLink(q2);
     if(best.instant&&!S.pops[best.b].bb&&S.cash>=bbCost(best.b))ACT.launchBB({city:best.b});
     if(best.wantIx&&S.ixp[best.b]===undefined&&S.cash>=ixPortMo(best.b,0))ACT.buyIx({city:best.b,tier:0});
     if(S.ops.tpl.kit){const k=utilityKit(best.b);if(k&&k.cost&&S.cash-k.cost>=S.ops.floor)ACT.utilityKit({city:best.b,cost:k.cost});}
     if(!t1Free&&S.ops.tpl.transit&&best.instant&&best.km>1500){const pn=opsProv(best.b);if(pn&&S.cash-PORT[0].setup>=S.ops.floor)ACT.buyTransit({city:best.b,net:pn.id,tier:0});}
     return true;});
   if(ok){S.ops.expDay=S.day;const tag=q2?(q1.tag===q2.tag?'2×'+q1.tag:q1.tag+'+'+q2.tag):q1.tag;X.did('expand',best.b+' '+tag);yield;}},
 // The optics orders add up what is sold on each fiber once per run (fiberUse(), #533), not once per fiber: optics never
 // change what is sold, and ACT.setChCount() still checks for itself.
 *optics(X){const at0=opsP('optics','at')/100,at=S.ops.on.lean&&opsP('lean','tidy')?Math.min(at0,0.6):at0,big=opsP('optics','pick')==='big',fresh=opsP('optics','fresh'),gpd=(o,l)=>optG(o,l)/optCost(o),fu=fiberUse();
   const qh=qlHotSet(),latNeed=new Set(qlLatHops().filter(h=>h.popA&&h.popB&&h.cap<QL_G).map(h=>h.k)),wantDecom=!!S.ops.on.decom,wLoad=new Map(),wMax=new Map(),eCap=new Map(),maxStep=OPS_WHO==='optx'?Math.min(64,8*Math.max(1,optxN())):8;
   for(const l of S.links){if(linkDown(l))continue;const k=edgeKey(l),c=capOf(l);if(c>0)eCap.set(k,(eCap.get(k)||0)+c);
     if(wantDecom&&l.kind==='wave'&&!l.standby&&!l.premium){wLoad.set(k,(wLoad.get(k)||0)+((R.load&&R.load[l.id])||0));wMax.set(k,Math.max(wMax.get(k)||0,c));}}
   for(const l of S.links){if(l.kind!=='df'||l.ready>S.day||l.eqDown>S.day||l.standby||l.cut>S.day||(!fresh&&!(l.ch||[]).length))continue;
     let cap=dfCap(l);const k=edgeKey(l),rawLoad=((R.load&&R.load[l.id])||0)*opsAhead(),wm=wMax.get(k)||0,wl=wLoad.get(k)||0,qlHot=qh.L.has(k);
     let targetCap=rawLoad/at;
     if(wm>0)targetCap=Math.max(targetCap,(rawLoad+wl)*1.35,wm+1);
     if(latNeed.has(k))targetCap=Math.max(targetCap,QL_G);
     if(qlHot&&cap>0){const c0=qh.capL.get(k)||cap,curE=eCap.get(k)||cap,wantE=Math.max(c0*1.5,c0+16000);if(curE<wantE)targetCap=Math.max(targetCap,cap+(wantE-curE));}
     // New fiber gets its first channel; lit fiber gets more while it runs hot, carries parallel waves to retire, or saturated in N-1 metro trials.
     for(let step=0;step<maxStep&&(cap<=0?!(l.ch||[]).length||mwG(l)>0:cap<targetCap-1e-6);step++){if(dfRoom(l,fu)<=0)break;
       const cnt={};for(const k of l.ch||[])cnt[k]=(cnt[k]||0)+1;
       // The most Gbps per dollar it can afford, on lit fiber too (#509): what the next one really costs, so a spare on
       // the shelf wins, and a tie keeps what is lit. Told to go big (#262), lit fiber gets more of what is lit and new
       // fiber the most Gbps per channel it can afford.
       const fit=Object.keys(OPT).filter(o=>!chWhy(l,o,fu)),nx=o=>opticCountCost(l,o,(cnt[o]||0)+1),ok=o=>X.can('optics',nx(o),0,true),
         cheap=fit.map(o=>[o,optG(o,l)/Math.max(1,nx(o))]).sort((a,b)=>b[1]-a[1]||(cnt[b[0]]||0)-(cnt[a[0]]||0)).map(x=>x[0]),
         o=big?fit.filter(o=>cnt[o]).sort((a,b)=>cnt[b]-cnt[a])[0]||fit.slice().sort((a,b)=>optG(b,l)-optG(a,l)||gpd(b,l)-gpd(a,l)).find(ok)||cheap[0]:cheap.find(ok)||cheap[0];if(!o)break;
       const n=(cnt[o]||0)+1,cost=opticCountCost(l,o,n),before=(l.ch||[]).length;if(!X.can('optics',cost))break;
       X.pay('optics',()=>{ACT.setChCount({id:l.id,o,n});return (l.ch||[]).length>before;});if((l.ch||[]).length<=before)break;
       LEAN_HOLD.set(l.id,S.day+45);const gAdd=optG(o,l);cap+=gAdd;eCap.set(k,(eCap.get(k)||0)+gAdd);X.did('optics',l.a+'|'+l.b);yield;}}},
 *optup(X){const at=opsP('optup','at')/100,goal=opsP('optup','sys'),swap=opsP('optup','swap');let ups=0,tries=0;
   const qh=qlHotSet(),hasWave=S.ops.on.decom?new Set(S.links.filter(l=>l.kind==='wave'&&!l.standby&&!l.premium&&!linkDown(l)).map(edgeKey)):new Set();
   const hot=l=>{const c=dfCap(l),k=edgeKey(l);return c>0&&(((R.load&&R.load[l.id])||0)*opsAhead()>=c*at||qh.L.has(k)||hasWave.has(k));},fu=fiberUse(),full=l=>dfRoom(l,fu)<=0,u=l=>((R.load&&R.load[l.id])||0)/Math.max(1,dfCap(l))+(qh.L.has(edgeKey(l))?1:0);
   // Buyers the fiber cannot serve count as much as your own traffic (#347): waves for bigger optics, spectrum too for a
   // bigger line system. The routes are worked out once a night; the line system swap still never darkens a fiber with
   // a customer on it (opsDark()).
   const rs=S.cm?cmRoutes():null,sold=rs&&cmSold(rs),ids=rs?linkIds():null,gwBy=rs?new Map():null;
   if(gwBy)for(const b of S.biz)if(b.type==='mwave'&&b.gw>S.day-180){const a=gwBy.get(b.link);if(a)a.push(b);else gwBy.set(b.link,[b]);}
   const press=(l,w)=>!!rs&&cmPress(l,rs,sold,w,fu,gwBy,ids);
   const ls=S.links.filter(l=>l.kind==='df'&&!l.seat&&l.ready<=S.day&&!(l.eqDown>S.day)&&!(l.cut>S.day)).sort((a,b)=>u(b)-u(a));
   for(const l of ls){
     // Real optics: one pair at a time up the ladder, as a migration (39-line-systems.js): hitless where its channels move
     // to another pair or C grows into C+L; otherwise a night, booked a week ahead where customers' waves ride it (#537).
     if(optRw()&&!l.sub){const P=sysYs(l),p=P.findIndex(y=>SYS_RANK[y]!==undefined&&SYS_RANK[y]<(goal==='next'?2:SYS_RANK[goal]));
       if(p>=0&&(goal!=='next'||full(l)&&(hot(l)||press(l,false)))&&!l.mnt&&pDown(l)<0&&ups<OPTUP_MAX*opsUpX()&&tries<OPTUP_TRY*opsUpX()&&!(OPTUP_NO.get(l.id)>S.day)){
         const to=P[p]==='lite'?'roadm':'cl',cost=pairSysCost(l,p,to);
         if(!pairSysWhy(l,p,to)&&X.can('optup',cost)){tries++;let ok=true;
           if(migPlan(l,p,to)==='night')ok=mntRiders(l).length?opsAround(l):yield* opsDark(l,X);
           if(!ok)OPTUP_NO.set(l.id,S.day+OPTUP_WAIT);
           else if(X.pay('optup',()=>{ACT.pairSys({id:l.id,p,y:to});return sysYs(l)[p]===to||!!l.mnt;})){ups++;X.did('optup',l.a+'|'+l.b+' ⇧'+SYS_TAG[to]+(l.mnt?' '+dateStr(l.mnt.day):''));yield;continue;}}}}
     // The line system: one step at a time up to the chosen one, or the next one where the fiber is full and hot.
     const want=optRw()&&!l.sub?null:goal==='next'?(full(l)&&(hot(l)||press(l,false))?sysNext(l):null):SYS_RANK[l.sys]<SYS_RANK[goal]?goal:null;
     // With customers' waves on it, a night booked a week ahead (#537), as long as the traffic has a way around.
     if(want&&!l.mnt&&ups<OPTUP_MAX*opsUpX()&&tries<OPTUP_TRY*opsUpX()){const to=sysNext(l),cost=sysUpCost(l);
       if(to&&techOk('sys',to,DF_SYS[to].lvl)&&!(OPTUP_NO.get(l.id)>S.day)&&X.can('optup',cost)){tries++;const rs=opsRides(l)&&l.ready<=S.day,ok=rs?opsAround(l):yield* opsDark(l,X);if(!ok)OPTUP_NO.set(l.id,S.day+OPTUP_WAIT);
         if(ok&&rs){if(X.pay('optup',()=>{ACT.upSys({id:l.id});return !!l.mnt;})){ups++;X.did('optup',l.a+'|'+l.b+' ⇧'+SYS_TAG[to]+' '+dateStr(l.mnt.day));yield;}continue;}
         if(ok){const s0=l.sys,top=goal==='next'?to:goal;
           for(let k=0;k<2&&sysNext(l)&&SYS_RANK[l.sys]<SYS_RANK[top];k++){const nx=sysNext(l);
             if(!techOk('sys',nx,DF_SYS[nx].lvl)||!X.can('optup',sysUpCost(l))||!X.pay('optup',()=>{const s=l.sys;ACT.upSys({id:l.id});return l.sys!==s;}))break;}
           // The fiber is dark until tomorrow: its optics wait.
           if(l.sys!==s0){ups++;X.did('optup',l.a+'|'+l.b+' ⇧'+SYS_TAG[l.sys]);yield;continue;}}}}
     // Optics: a full, hot fiber trades its smallest channels for the biggest optic that fits, one at a time. Hitless, and
     // the old optics go on the shelf as spares.
     if(!swap)continue;
     for(let step=0;step<8&&full(l)&&(hot(l)||press(l,true));step++){const cnt={};for(const k of l.ch||[])cnt[k]=(cnt[k]||0)+1;
       const lit=Object.keys(cnt).sort((a,b)=>optG(a,l)-optG(b,l)),o1=lit[0];if(!o1)break;
       const ports=(o,c)=>S.pops[c]?chPorts(o,c,undefined,l):0,room=(o2,c)=>!S.pops[c]||portsUsed(c)+ports(o2,c)-ports(o1,c)<=portsMax(c)+1e-9;
       // Asked with one small channel already out: a full fiber refuses any optic.
       const ch0=l.ch,i1=ch0.indexOf(o1);l.ch=ch0.filter((k,i)=>i!==i1);let o2;
       try{o2=Object.keys(OPT).filter(o=>optG(o,l)>optG(o1,l)&&!chWhy(l,o,fu)&&room(o,l.a)&&room(o,l.b)).sort((a,b)=>optG(b,l)-optG(a,l)||optCost(a)-optCost(b))[0];}finally{l.ch=ch0;}if(!o2)break;
       const n2=(cnt[o2]||0)+1,cost=opticCountCost(l,o2,n2);if(!X.can('optup',cost))break;
       const was=dfCap(l);
       X.pay('optup',()=>{ACT.setChCount({id:l.id,o:o1,n:cnt[o1]-1});ACT.setChCount({id:l.id,o:o2,n:n2});
         if((l.ch||[]).filter(k=>k===o2).length===n2)return true;ACT.setChCount({id:l.id,o:o1,n:cnt[o1]});return false;});
       if(!(dfCap(l)>was))break;X.did('optswap',l.a+'|'+l.b+' '+fmtCap(optG(o1,l))+'→'+fmtCap(optG(o2,l)));yield;}}},
 // The hottest first, while the budget lasts; ACT.addPair refuses anything a click could not do (a pair not yet full).
 *pair(X){if(!optRw())return;const at=opsP('pair','at')/100,fu=fiberUse(),u=l=>((R.load&&R.load[l.id])||0)*opsAhead()/Math.max(1,dfCap(l));
   const ls=S.links.filter(l=>l.kind==='df'&&l.own&&!l.seat&&isRdm(l.sys)&&l.ready<=S.day&&!(l.eqDown>S.day)&&!(l.cut>S.day)&&dfCap(l)>0&&Math.max(1,l.pairs|0)<pairTop(l)&&dfFull(l,fu)&&u(l)>=at);
   for(const l of ls.sort((a,b)=>u(b)-u(a))){const n=Math.max(1,l.pairs|0);if(!X.can('pair',pairCost(l)))continue;
     if(X.pay('pair',()=>{ACT.addPair({id:l.id});return (l.pairs|0)>n;})){X.did('pair',l.a+'|'+l.b);yield;}}},
 // Modernize: on each lit fiber, the smallest optics first, each swapped for the chosen model (or the most Gbps that reaches
 // there) while it carries more on that fiber. Hitless, as by hand: one out to the spares shelf, the new one in. Capacity
 // only grows, so one routing a fiber is enough.
 *optmod(X){const to=opsP('optmod','to'),fu=fiberUse(),leanTidy=!!(S.ops.on.lean&&opsP('lean','tidy')),pUsed=portsAt(Object.keys(S.pops)),pMax=new Map(),optKeys=Object.keys(OPT);
   for(const c of pUsed.keys())pMax.set(c,portsMax(c)+1e-9);
   for(const l of S.links){if(l.kind!=='df'||l.seat||l.ready>S.day||l.eqDown>S.day||l.cut>S.day||!(l.ch||[]).length)continue;
     const ports=(o,c)=>S.pops[c]?chPorts(o,c,undefined,l):0,topG=to==='best'?optTop(l):(own(OPT,to)?optG(to,l):0);
     if(!(topG>0))continue;
     let n=0;
     for(let step=0;step<chMax(l);step++){const cnt={};for(const k of l.ch)cnt[k]=(cnt[k]||0)+1;
       const lit=Object.keys(cnt).sort((a,b)=>optG(a,l)-optG(b,l)),o1=lit[0];if(!o1)break;
       const g1=optG(o1,l);if(g1>=topG||(to!=='best'&&o1===to))break;
       const room=(o2,c)=>!S.pops[c]||(pUsed.get(c)||0)+ports(o2,c)-ports(o1,c)<=pMax.get(c);
       const curCap=dfCap(l),ld=(R.load&&R.load[l.id])||0;
       const tidyOk=o2=>{if(!leanTidy||l.standby)return true;const nc=curCap+optG(o2,l)-g1;return nc>0&&ld/nc>=QX_IDLE*3;};
       // Asked with one channel already out: a fiber with no free channel refuses any optic.
       const ch0=l.ch,i1=ch0.indexOf(o1);l.ch=ch0.filter((k,i)=>i!==i1);let o2;
       try{const ok=o=>own(OPT,o)&&optG(o,l)>g1&&tidyOk(o)&&!chWhy(l,o,fu)&&room(o,l.a)&&room(o,l.b);
         o2=to==='best'?optKeys.filter(ok).sort((a,b)=>optG(b,l)-optG(a,l)||optCost(a)-optCost(b))[0]:ok(to)?to:null;}finally{l.ch=ch0;}if(!o2)break;
       const n2=(cnt[o2]||0)+1,cost=opticCountCost(l,o2,n2);if(!X.can('optmod',cost))break;
       if(!X.pay('optmod',()=>{ACT.setChCount({id:l.id,o:o1,n:cnt[o1]-1});if(l.ch.filter(k=>k===o1).length!==cnt[o1]-1)return false;ACT.setChCount({id:l.id,o:o2,n:n2});
         if(l.ch.filter(k=>k===o2).length===n2)return true;ACT.setChCount({id:l.id,o:o1,n:cnt[o1]});return false;}))break;
       for(const c of [l.a,l.b])if(S.pops[c])pUsed.set(c,(pUsed.get(c)||0)+ports(o2,c)-ports(o1,c));
       n++;X.did('optswap',l.a+'|'+l.b+' '+fmtCap(g1)+'→'+fmtCap(optG(o2,l)));}
     if(n)yield;}},
 // The boxes sorted by POP once: the boxes racked at one POP change no other POP's plan.
 *caches(X){const g=opsP('caches','g'),up=opsP('caches','up'),by=new Map();for(const x of S.caches){const a=by.get(x.city);if(a)a.push(x);else by.set(x.city,[x]);}
   for(const c of opsPops('caches')){
     if(up&&!hyper()){const sm=(by.get(c)||[]).filter(cacheSmall);if(sm.length){const fit=cacheUpFit(c,sm),mo=cacheUpMo(fit);
       if(fit.length){if(!X.can('caches',0,mo))return;cacheUpSet(fit);X.book('caches',0,mo);X.did('cacheup',c);yield;}}}
     const add=cachePlan(c,by.get(c)||[]);if(!add||!add.length)continue;
     const want=add.filter(x=>cacheDem(c,x.net)>=g),free=()=>portsMax(c)-portsUsed(c)+1e-9;
     for(const x of want){if(cachePortsAdd(c,[x])>free())continue;if(!X.can('caches',0,cacheMo(x)))return;S.caches.push({id:uid(),city:c,net:x.net,site:x.site,...(x.g?{g:x.g}:{})});X.book('caches',0,cacheMo(x));X.did('caches',c);}
     yield;}},
 // A flood is not traffic to build for; a full exchange still grows while networks wait at the door.
 *fabric(X){const N=opsP('fabric','x'),dd=ddosAll().length>0;
   for(const c of Object.keys(S.myIx)){const m=S.myIx[c],f=m.fab|0,nx=MYIX_FAB[f+1];if(!nx||nx.lvl>lvl())continue;
     if(myIxCn(c)&&myIxDpiTier(c)<f)continue;
     const cap=myIxCapG(c),use=dd?0:((R.useIx&&R.useIx[c])||0)*opsAhead(),full=m.members.length>=myIxMaxMem(c)&&myIxCands(c).length>0,cost=myFabCost(c,f+1);
     if(!(use>0&&cap<N*use)&&!full)continue;
     if(!X.can('fabric',cost)||!X.pay('fabric',()=>{ACT.myIxUp({city:c});return (m.fab|0)===f+1;}))continue;
     X.did('fabric',c);yield;}},
 // Weekly, like a person going through PeeringDB on a Monday: route servers, then every willing member (#192).
 ix(X){if(S.day%7&&!opsIs('annie'))return;for(const ix of utilityRouteServers()){S.rs[ix]=true;X.did('rs');}
   for(const row of utilityPeers())for(const id of row.requests){S.peers[id+'@'+row.ix]=true;X.did('peer',row.ix);}},
 // Weekly too: every willing network above the threshold, at its own minimum size and lead time (#181).
 // When an IX port is running hot (>=85%), offload its biggest peers onto local PNIs daily without waiting for Wed/Sat.
 *pni(X){const regDay=S.day%7===3||(opsIs('annie')&&S.day%7===6);
   const hotIx=new Set();
   if(!regDay){const ixd=S.ev&&S.ev.ixdown||{};for(const x in S.ixp){if(ixd[x]>S.day||S.myIx[x])continue;const cap=ixCap(x);if(cap>0&&(R.useIx[x]||0)>=cap*0.85)hotIx.add(ixCity(x));}}
   if(!regDay&&!hotIx.size)return;
   // The batch a few networks at a time; if the player acted in between (an action routes), it is made again in one go.
   // A size no longer on sale (#544): the biggest one that is.
   let tier=opsP('pni','tier');while(tier>0&&!portShown(tier))tier--;
   const g0=RW.gen,it=pniBatchRun(null,tier);let b;for(;;){const s=it.next();if(s.done){b=s.value;break;}yield;}
   if(RW.gen!==g0)b=pniBatch(null,tier);if(!b)return;yield;const g=opsP('pni','g'),paid=opsP('pni','paid');
   // The traffic a PNI there would take over: what your users at that POP send to the network today over transit, an
   // exchange or a PNI elsewhere, the same figure the PNI list shows. Not the city's whole demand: a network's own
   // cache boxes in that POP already serve most of it (#244).
   // pniVal()'s want, without the rest pniVal() prices (the transit it saves, the port): all the order asks (pniWant()).
   const lv=new Map(),loc=q=>{let v=lv.get(q);if(v===undefined)lv.set(q,v=pniWant(q.city,q.net));return v;};
   // Each order quoted again just before it is placed: the player may have ordered the same PNI by hand while the shift
   // let a frame through or waited for a routing, and the batch's quote would order it a second time.
   for(const q0 of b.orders.filter(q=>opsHere('pni',q.city)&&(regDay||hotIx.has(q.city))&&loc(q)>=g&&(paid||NET[q.net].pol!=='paid'||paidFree(NET[q.net]))).sort((a,b)=>loc(b)-loc(a))){
     const q=pniRequote(q0);if(!q)continue;if(!X.can('pni',q.cost))break;if(X.pay('pni',()=>{if(!spend(q.cost))return false;pniPlace(q);return true;}))X.did('pni',q.city+' '+q.net);yield;}},
 // Step hot leased waves up (jumping multiple sizes at once when saturated for headroom), hottest first,
 // also upgrading idle backup waves on Safe-Metro N-1 escape corridors, and adding a parallel max-tier wave
 // when all waves on a non-DF route (e.g. China) are maxed out and still hot or under failover need.
 *waveup(X){if(modeOn('autarky'))return;const at0=opsP('waveup','at')/100,at=S.ops.on.lean&&opsP('lean','tidy')?Math.min(at0,0.65):at0,qh=qlHotSet(),fu=fiberUse();
   const dfByE=new Map();for(const l of S.links)if(l.kind==='df'){const k=edgeKey(l);(dfByE.get(k)||dfByE.set(k,[]).get(k)).push(l);}
   const glass=new Set(dfByE.keys());
   // Routes whose existing dark fibers are all completely maxed out (C+L, 0 free channels) and still N-1 saturated.
   const fullGlass=new Set();
   for(const k of qh.L){const dfs=dfByE.get(k);if(dfs&&dfs.every(l=>l.ready<=S.day&&l.sys==='cl'&&dfRoom(l,fu)<=0))fullGlass.add(k);}
   const okWaveE=k=>!glass.has(k)||fullGlass.has(k);
   const edgeCap=new Map(),qlNeed=new Map(),adjW=new Map();
   for(const l of S.links){if(linkDown(l))continue;const k=edgeKey(l),c=capOf(l);if(c>0)edgeCap.set(k,(edgeCap.get(k)||0)+c);
     if(l.kind==='wave'&&!l.fwv&&okWaveE(k)){(adjW.get(l.a)||adjW.set(l.a,new Set()).get(l.a)).add(l.b);(adjW.get(l.b)||adjW.set(l.b,new Set()).get(l.b)).add(l.a);}}
   const bump=(a,b,need)=>{const k=a<b?a+'|'+b:b+'|'+a;if(okWaveE(k)&&need>(qlNeed.get(k)||0))qlNeed.set(k,need);};
   for(const k of qh.L){if(!okWaveE(k))continue;const ec0=qh.capL.get(k)||edgeCap.get(k)||0;qlNeed.set(k,Math.max(qlNeed.get(k)||0,ec0*1.6,1600));}
   if(S.ql&&S.ql.m){
     for(const m of Object.keys(S.ql.m)){const rec=S.ql.m[m];if(!qlFresh(m)||!rec||!rec.b||!rec.b.length)continue;
       for(const x of rec.b){const need=Math.max((R.cityDem&&R.cityDem[x])||0,200)*1.5;
         const nbs=adjW.get(x);if(!nbs)continue;
         for(const o of nbs){if(o===m)continue;bump(x,o,need);
           const n2=adjW.get(o);if(n2&&n2.size<=4)for(const z of n2)if(z!==m&&z!==x)bump(o,z,need);}}}}
   const hot=[];
   for(const l of S.links){if(l.kind!=='wave'||l.fwv||linkDown(l))continue;const k=edgeKey(l);if(!okWaveE(k))continue;
     const cap=capOf(l),rawLoad=((R.load&&R.load[l.id])||0)*opsAhead(),qNeed=qlNeed.get(k)||0,ec=edgeCap.get(k)||0;
     const qlHot=qNeed>0&&ec<qNeed;
     if(!(cap>0)||(!qlHot&&(rawLoad<cap*at||cktFull(l,at))))continue;
     const load=qlHot?Math.max(rawLoad,Math.min(qNeed,qNeed-ec+cap)):rawLoad;
     hot.push({l,cap,load,u:qlHot?Math.max(load/cap,1.2):load/cap});}
   for(const {l,cap,load} of hot.sort((a,b)=>b.u-a.u)){
     const ups=[];for(let t=l.tier+1;t<LT.length;t++)if(!subWaveWhy(t,l.km,l.sub)&&!soldOut(l.a,l.b,t,l.cable,l.cnProv)&&waveOk(l.a,l.b,t))ups.push(t);
     if(!ups.length)continue;
     const need=load>=cap*0.96?Math.max(load/at*1.5,cap*2.5):load/at*1.25;
     const price=t=>Math.round(waveMo(l.km,l.sub,t)*(l.mult||1)),fit=ups.find(t=>LT[t].g>=need)??ups.at(-1);
     let pickT=fit;
     if(!X.can('waveup',price(pickT),price(pickT)-(l.mo||0),true)){
       const ok=ups.filter(t=>X.can('waveup',price(t),price(t)-(l.mo||0),true));
       pickT=ok.length?ok.at(-1):ups[0];}
     const nm=price(pickT);if(!X.can('waveup',nm,nm-(l.mo||0)))continue;
     if(X.pay('waveup',()=>{const t0=l.tier;ACT.upLink({id:l.id,tier:pickT});return l.tier!==t0;})){
       const k=edgeKey(l);edgeCap.set(k,(edgeCap.get(k)||0)+capOf(l)-cap);X.did('waveup',l.a+'|'+l.b+' '+LT[pickT].n);yield;}}
   // If all active waves on a non-DF (or maxed-out C+L DF) route are already at max tier and combined load >= at (or under Safe-Metro failover need),
   // wake existing standby waves on that route first (free & instant), then add parallel waves (up to 48 where DF is not allowed, e.g. China; 8 elsewhere).
   const byEdge=new Map(),sbByEdge=new Map();
   for(const l of S.links){if(l.kind!=='wave'||l.fwv||linkDown(l))continue;const k=edgeKey(l);if(!okWaveE(k))continue;
     if(l.standby)(sbByEdge.get(k)||sbByEdge.set(k,[]).get(k)).push(l);
     else (byEdge.get(k)||byEdge.set(k,[]).get(k)).push(l);}
   for(const [k,ls] of byEdge){
     const a=ls[0].a,b=ls[0].b,maxW=!dfAllowed(a,b)?48:8;
     if(!S.pops[a]||!S.pops[b]||noTalk(a,b)||!cnGateOk(a,b))continue;
     if(ls.some(l=>{for(let t=l.tier+1;t<LT.length;t++)if(!subWaveWhy(t,l.km,l.sub)&&!soldOut(l.a,l.b,t,l.cable,l.cnProv)&&waveOk(l.a,l.b,t))return true;return false;}))continue;
     let curCap=ls.reduce((s,l)=>s+capOf(l),0),curN=ls.length;
     const load=ls.reduce((s,l)=>s+((R.load&&R.load[l.id])||0),0)*opsAhead(),qNeed=qlNeed.get(k)||0;
     if(!(curCap>0))continue;
     const sbs=(sbByEdge.get(k)||[]).sort((x,y)=>capOf(y)-capOf(x));
     for(const sb of sbs){if(load<curCap*at&&!(qNeed>0&&curCap<qNeed))break;
       if(X.pay('waveup',()=>{ACT.setStandby({id:sb.id,on:false});return !sb.standby;})){LEAN_HOLD.set(sb.id,S.day+45);curCap+=capOf(sb);curN++;X.did('waveup',a+'|'+b+' '+LT[sb.tier].n);yield;}}
     const maxAdd=!dfAllowed(a,b)?4:1;
     for(let add=0;add<maxAdd&&curN<maxW&&(load>=curCap*at||(qNeed>0&&curCap<qNeed));add++){
       if(portsMax(a)-portsUsed(a)<1-1e-9||portsMax(b)-portsUsed(b)<1-1e-9)break;
       const ui={p:UI.pending,v:UI.via,c:UI.cnPrem,r:UI.route};let built=false;
       try{UI.pending={a,b};UI.via='';UI.cnPrem=false;UI.route='';
         const border=cnCity(a)!==cnCity(b),jn=routeJoin(a,b),mult=(!(jn&&jn.k===(landTrenches(a,b)[0]||{}).k)?DIVERSE:1)*(border?3:1),wr=waveRoute(a,b,mult,border);
         if(!wr)break;
         const ok=LT.map((x,i)=>i).filter(i=>waveOk(a,b,i)&&!subWaveWhy(i,wr.km,wr.sub)&&!soldOut(a,b,i,wr.cab));if(!ok.length)break;
         const t=ok.at(-1),nm=Math.round(waveMo(wr.km,wr.sub,t)*wr.wm);
         if(!X.can('waveup',nm,nm))break;
         if(X.pay('waveup',()=>{const n0=S.links.length;ACT.buildLink({tier:t});return S.links.length>n0;})){curCap+=LT[t].g;curN++;built=true;X.did('waveup',a+'|'+b+' +'+LT[t].n);yield;}
       }finally{UI.pending=ui.p;UI.via=ui.v;UI.cnPrem=ui.c;UI.route=ui.r;}
       if(!built)break;}}
   // Level 15 Fast-Routes: lease a direct >=800G wave on the lowest-latency route for failing qlVia hops.
   if(qlKind()==='lat'){let built=0;
     for(const h of qlLatHops()){if(built>=4)break;if(!h.popA||!h.popB||noTalk(h.a,h.b)||!cnGateOk(h.a,h.b))continue;
       if(portsMax(h.a)-portsUsed(h.a)<1-1e-9||portsMax(h.b)-portsUsed(h.b)<1-1e-9)continue;
       const cabs=cablesOk(h.a,h.b).slice().sort((x,y)=>(x.km*(CAB[x.cid].lat||1))-(y.km*(CAB[y.cid].lat||1)));
       const landMs=!h.sub&&!landNoWhy(h.a,h.b)?landKm(h.a,h.b)*1.3/200:Infinity;
       const cabMs=cabs.length?cabs[0].km*(CAB[cabs[0].cid].lat||1)/200:Infinity;
       const pickVia=cabMs<landMs?cabs[0].cid:(isFinite(landMs)?'land':null);if(!pickVia)continue;
       const bestMs=Math.min(landMs,cabMs);
       let fastCap=0,sameVia=0;
       for(const l of S.links)if(edgeKey(l)===h.k&&!linkDown(l)){if(linkLat(l)<=bestMs+0.2)fastCap+=capOf(l);if(l.kind==='wave'&&(pickVia==='land'?!l.sub:l.cable===pickVia))sameVia++;}
       if(fastCap>=QL_G-1e-6||sameVia>=4)continue;
       const ui={p:UI.pending,v:UI.via,c:UI.cnPrem,r:UI.route};
       try{UI.pending={a:h.a,b:h.b};UI.via=pickVia;UI.cnPrem=false;UI.route='';
         const border=cnCity(h.a)!==cnCity(h.b),wr=waveRoute(h.a,h.b,border?3:1,border);if(!wr)continue;
         const ok=LT.map((x,i)=>i).filter(i=>waveOk(h.a,h.b,i)&&!subWaveWhy(i,wr.km,wr.sub)&&!soldOut(h.a,h.b,i,wr.cab));
         const t=ok.find(i=>LT[i].g>=QL_G)??ok.at(-1);if(t===undefined)continue;
         const nm=Math.round(waveMo(wr.km,wr.sub,t)*wr.wm);if(!X.can('waveup',nm,nm))continue;
         if(X.pay('waveup',()=>{const n0=S.links.length;ACT.buildLink({tier:t});return S.links.length>n0;})){X.did('waveup',h.a+'|'+h.b+' +'+LT[t].n);built++;yield;}
       }finally{UI.pending=ui.p;UI.via=ui.v;UI.cnPrem=ui.c;UI.route=ui.r;}}}},
 // Lean & Green optimizer (Levels 22-26): right-sizes idle backup links (standby), oversized idle routers (watts),
 // and oversized edge ports (port efficiency) through real ACT.* actions, real ETFs, and the order's budget.
 *lean(X){if(!qxOn()&&(S.lvl||1)<17)return;
   const doTidy=opsP('lean','tidy'),doWatts=opsP('lean','watts'),doPort=opsP('lean','port');
   // 1. Tidy links: wake standby links on hot pairs (>82%), right-size over-lit idle DFs (returning excess optics to spares),
   // and park genuinely redundant idle links (<5%) as standby without ever re-overloading a hot corridor.
   if(doTidy){
     const byE=new Map(),deg=new Map(),eLoad=new Map(),eActCap=new Map(),eHot=new Set();
     for(const l of S.links){if(linkDown(l)||capOf(l)<=0)continue;const k=edgeKey(l),c=capOf(l),ld=(R.load&&R.load[l.id])||0;
       (byE.get(k)||byE.set(k,[]).get(k)).push(l);
       eLoad.set(k,(eLoad.get(k)||0)+ld);
       if(!l.standby){deg.set(l.a,(deg.get(l.a)||0)+1);deg.set(l.b,(deg.get(l.b)||0)+1);
         eActCap.set(k,(eActCap.get(k)||0)+c);if(ld>=c*0.70&&!cktFull(l,0.70))eHot.add(k);}}
     // 1a. Wake standby links only on hot active pairs (>82%) or when a fully-parked pair actually carries overflow / isolates a city.
     let woke=0;const wokeSet=new Set();
     for(const [k,ls] of byE){const act=ls.filter(l=>!l.standby),sb=ls.filter(l=>l.standby).sort((a,b)=>capOf(b)-capOf(a));if(!sb.length)continue;
       const a=ls[0].a,b=ls[0].b,el=eLoad.get(k)||0;
       const hot=(!act.length&&(el>=capOf(sb[0])*QX_IDLE*1.5||sb.some(l=>((R.load&&R.load[l.id])||0)>=capOf(l)*0.82)||!(deg.get(a)||0)||!(deg.get(b)||0)))
         ||act.some(l=>((R.load&&R.load[l.id])||0)>=capOf(l)*0.82&&!cktFull(l,0.82))
         ||(act.length>0&&el>=(eActCap.get(k)||0)*0.85);
       if(hot&&woke<32){const l=sb[0];if(X.pay('lean',()=>{ACT.setStandby({id:l.id,on:false});return !l.standby;})){
         LEAN_HOLD.set(l.id,S.day+45);wokeSet.add(l.id);deg.set(l.a,(deg.get(l.a)||0)+1);deg.set(l.b,(deg.get(l.b)||0)+1);eActCap.set(k,(eActCap.get(k)||0)+capOf(l));eHot.add(k);
         X.did('lean',l.a+'|'+l.b);woke++;yield;}}}
     // 1b. Right-size over-lit idle DF fibers (<5% util) only when total idle ratio exceeds 8.5%,
     // and skip any fiber that *optics recently expanded (45-day hold prevents scenic-routing / optics oscillation).
     const td0=qxTidy();
     const qh=qlHotSet(),optAt=opsP('optics','at')/100,targetU=Math.min(0.40,optAt*0.6);
     const hasWave=S.ops.on.decom?new Set(S.links.filter(l=>l.kind==='wave'&&!l.standby&&!l.premium&&!linkDown(l)).map(edgeKey)):new Set();
     const latKeep=qlKind()==='lat'?new Set(qlLatHops().map(h=>h.k)):null;
     let trimmedDf=0;
     if(td0.n>0&&td0.idle>td0.n*QX_IDLE_N*0.85)for(const l of S.links){if(trimmedDf>=64||td0.idle-trimmedDf<=td0.n*QX_IDLE_N*0.75)break;if(l.standby||wokeSet.has(l.id)||l.kind!=='df'||linkDown(l)||(LEAN_HOLD.get(l.id)||0)>S.day)continue;
       const c=dfCap(l);if(!(c>0))continue;
       const ld=(R.load&&R.load[l.id])||0;if(ld/c>=QX_IDLE)continue;
       const k=edgeKey(l);if(qh.L.has(k)||hasWave.has(k)||(latKeep&&latKeep.has(k)))continue;
       const targetCap=Math.max(ld/targetU,1);
       if(c<=targetCap)continue;
       const ch=l.ch||[];
       if(ch.length>1){
         const cnt={};for(const o of ch)cnt[o]=(cnt[o]||0)+1;
         const types=Object.keys(cnt).sort((a,b)=>optG(b,l)-optG(a,l));
         let curCap=c,remN=ch.length,didAny=false;
         for(const o of types){const g=optG(o,l);if(!(g>0))continue;
           const maxDrop=Math.min(cnt[o]-(remN===cnt[o]?1:0),Math.floor((curCap-targetCap)/g));
           if(maxDrop<=0)continue;
           const nNew=cnt[o]-maxDrop;
           if(X.pay('lean',()=>{const b0=(l.ch||[]).length;ACT.setChCount({id:l.id,o,n:nNew});return (l.ch||[]).length<b0;})){
             curCap-=maxDrop*g;remN-=maxDrop;didAny=true;}}
         if(didAny){eActCap.set(k,Math.max(0,(eActCap.get(k)||0)-(c-dfCap(l))));X.did('lean',l.a+'|'+l.b);trimmedDf++;yield;continue;}}
       // Oversized remaining optic (single-optic link OR managed-wave link with an oversized spare optic) still under 5% with real load:
       // hitlessly add 1 smaller optic first, then remove 1 bigger optic, keeping utilization safely in [6%, 75%].
       const curCap2=dfCap(l);
       if(ld>1&&curCap2>0&&ld/curCap2<QX_IDLE&&(l.ch||[]).length>=1){
         const cnt2={};for(const o of l.ch)cnt2[o]=(cnt2[o]||0)+1;
         const fu=fiberUse();
         for(const oBig of Object.keys(cnt2).sort((a,b)=>optG(b,l)-optG(a,l))){
           const gBig=optG(oBig,l);if(!(gBig>0))continue;
           const oSmall=Object.keys(OPT).filter(o=>{if(o===oBig)return false;const gS=optG(o,l);if(!(gS>0&&gS<gBig))return false;
             const nc=curCap2-gBig+gS;return nc>=Math.max(targetCap,1)&&ld/nc>=QX_IDLE*1.2&&ld/nc<=0.75&&!chWhy(l,o,fu);})
             .sort((a,b)=>opticCountCost(l,a,(cnt2[a]||0)+1)-opticCountCost(l,b,(cnt2[b]||0)+1)||optG(a,l)-optG(b,l))[0];
           if(!oSmall)continue;
           const nAdd=(cnt2[oSmall]||0)+1,cost=opticCountCost(l,oSmall,nAdd);
           if(!X.can('lean',cost))continue;
           if(X.pay('lean',()=>{const b0=(l.ch||[]).length;ACT.setChCount({id:l.id,o:oSmall,n:nAdd});if((l.ch||[]).length<=b0)return false;
             const b1=(l.ch||[]).length;ACT.setChCount({id:l.id,o:oBig,n:cnt2[oBig]-1});
             if((l.ch||[]).length>=b1){ACT.setChCount({id:l.id,o:oSmall,n:nAdd-1});return false;}return true;})){
             eActCap.set(k,Math.max(0,(eActCap.get(k)||0)-(c-dfCap(l))));X.did('lean',l.a+'|'+l.b);trimmedDf++;yield;break;}}}}
     // 1c. Park genuinely redundant idle links as standby, never on a hot corridor or when parking would overload the pair.
     const td=qxTidy();
     if(td.n>0&&td.idle>td.n*QX_IDLE_N*0.85){
       const cands=[];
       for(const l of S.links){if(l.standby||wokeSet.has(l.id)||linkDown(l)||(LEAN_HOLD.get(l.id)||0)>S.day)continue;const c=capOf(l);if(!(c>0))continue;
         const u=((R.load&&R.load[l.id])||0)/c;if(u>=QX_IDLE)continue;
         const k=edgeKey(l),actPair=(byE.get(k)||[]).filter(x=>!x.standby).length;
         if(eHot.has(k))continue;
         if(actPair>1&&(eLoad.get(k)||0)>=((eActCap.get(k)||0)-c)*0.55)continue;
         if(actPair>1||((deg.get(l.a)||0)>=3&&(deg.get(l.b)||0)>=3))cands.push({l,u,par:actPair>1?1:0});}
       cands.sort((a,b)=>b.par-a.par||a.u-b.u);
       let parked=0;
       for(const {l} of cands){if(parked>=64||td.idle-parked<=td.n*QX_IDLE_N*0.75)break;
         const k=edgeKey(l),c=capOf(l),actPair=(byE.get(k)||[]).filter(x=>!x.standby).length;
         if(eHot.has(k))continue;
         if(actPair>1&&(eLoad.get(k)||0)>=((eActCap.get(k)||0)-c)*0.55)continue;
         if(actPair<=1&&((deg.get(l.a)||0)<=2||(deg.get(l.b)||0)<=2))continue;
         if(X.pay('lean',()=>{ACT.setStandby({id:l.id,on:true});return !!l.standby;})){
           deg.set(l.a,(deg.get(l.a)||1)-1);deg.set(l.b,(deg.get(l.b)||1)-1);eActCap.set(k,Math.max(0,(eActCap.get(k)||0)-c));
           X.did('lean',l.a+'|'+l.b);parked++;yield;}}}}
   // 2. Green watts: remove redundant idle routers or swap oversized routers to lowest-watt fitting models (hitless only).
   if(doWatts&&qxWatts()>QX_W*0.92){
     const needR2=new Set(S.biz.filter(b=>(b.reqs||[]).includes('routers')).map(b=>b.city));
     const pops=Object.keys(S.pops).filter(c=>!homeCut(c)&&S.pops[c].rupDay!==S.day).map(c=>{
       const p=S.pops[c],rt=p.routers||1,m=RG[p.rgen||0],u=clamp((R.nodeLoad[c]||0)/(R.nodeCap[c]||1),0,1);
       return {c,p,rt,m,kw:qxKw(m)*rt*(QX_IDLE_P+(1-QX_IDLE_P)*u),ld:R.nodeLoad[c]||0};
     }).sort((a,b)=>b.kw-a.kw);
     const openModels=RG.map((m,i)=>({i,m,kw:qxKw(m)})).filter(x=>rgOpen(x.i)).sort((a,b)=>a.kw-b.kw);
     const newModels=openModels.filter(x=>rgNew(x.i)||shelfN(x.i)>0);
     const rAt=S.ops.on.routers?opsP('routers','at')/100:0.8,pKeep=Math.max(0.5,rAt-0.12),cKeep=Math.max(1.35,1/pKeep);
     const coreMin=c=>coreOn()&&coreRun()>0&&inCore(c)?RG[S.pops[c].rgen||0].cls:0;
     const pickSmall=(c,rt,m,ld,pu,maxRatio=0.9)=>{const minCls=coreMin(c);
       const ok=x=>x.i!==(S.pops[c].rgen||0)&&x.m.cls>=minCls&&x.kw<qxKw(m)*maxRatio&&x.m.cap*rt>=ld*cKeep&&pu<=x.m.ports*rt*pKeep&&!modelFits(c,x.i);
       return newModels.find(x=>(rgNew(x.i)||shelfN(x.i)>=rt)&&ok(x))||openModels.find(ok)||null;};
     let opsW=0;
     for(const {c,p,rt,m,ld} of pops){if(opsW>=32)break;
       const pu=portsUsed(c),minRt=needR2.has(c)?2:1;
       // First remove redundant extra idle routers (down to 2 if a customer requires dual routers, else 1), keeping headroom below routers.at so routers/lean never ping-pong.
       if(rt>minRt&&(rt-1)*m.cap>=ld*cKeep&&pu<=portsMax(c,undefined,rt-1)*pKeep&&
         !S.pni.some(x=>x.city===c&&(Math.max(x.n||1,(x.up&&x.up.n)||1,opsPniWantN(x))>pniLagMax(c,rt-1)||(pniOn(x)&&(x.n||1)>=pniLagMax(c,rt-1)&&(R.usePni[x.id]||0)>=lagCap(pniG(x),x.n)*0.7)))){
         if(X.pay('lean',()=>{const r0=p.routers;ACT.rmRouter({city:c});return (p.routers||1)<r0;})){X.did('lean',c);opsW++;yield;continue;}}
       // Swap to a lower-wattage fitting model (prefers new/shelf models, falls back to used EoS models when all smaller models are retired).
       if(rt>1||popIdle(c)){
         const pickM=pickSmall(c,rt,m,ld,pu,0.9);
         if(pickM){const cost=Math.max(0,swapNet(c,pickM.i,0));if(X.can('lean',cost)&&X.pay('lean',()=>{const g0=p.rgen||0;ACT.upRouter({city:c,g:pickM.i});return (p.rgen||0)!==g0;})){X.did('lean',c);opsW++;yield;continue;}}}
       // Single-router POP on a huge oversized chassis: hitless rolling swap via temporary 2nd router (add -> swap -> remove) so service never drops.
       else if(rt===1&&qxKw(m)>=20&&rMax(c)>=2){
         const pickM=pickSmall(c,1,m,ld,pu,0.5);
         if(pickM){const addC=addCost(c),estCost=addC+Math.max(0,RG[pickM.i].cost*2);
           if(X.can('lean',estCost)&&X.pay('lean',()=>{const g0=p.rgen||0;ACT.addRouter({city:c});if((p.routers||1)<2)return false;
             ACT.upRouter({city:c,g:pickM.i});ACT.rmRouter({city:c});return (p.rgen||0)!==g0;})){X.did('lean',c);opsW++;yield;continue;}}}}
   }
   // 3. Port efficiency: offload maxed-out saturated public IX ports to low pref when alternate peering exists,
   // and trim oversized PNI/IX/Transit LAGs and idle ports (paying real ETFs).
   if(doPort){const L=qxPorts(),ixd=S.ev&&S.ev.ixdown||{};
     // 3a. Saturated public IX at max port & LAG ceiling: demote to low pref so traffic shifts to nearby PNIs/IXs without spilling onto transit.
     const pniNets=new Set(S.pni.filter(pniOn).map(p=>p.net));
     for(const x in S.ixp){if(S.myIx[x]||homeCut(ixCity(x))||(ixd[x]>S.day))continue;
       if(((S.ixPref&&S.ixPref[x])||'normal')==='low')continue;
       const cap=ixCap(x),u=R.useIx[x]||0;if(!(cap>0)||u<cap*QX_PORT_HI)continue;
       const c=ixCity(x),pop=S.pops[c],t=S.ixp[x],n=(S.ixn||{})[x]||1;
       const canUp=PORT.some((_,ti)=>ti>t&&portShown(ti)&&(pop?portOk(c,ti):ti<=1));
       const canLag=!!pop&&n<LAG_MAX;
       if(canUp||canLag)continue;
       let safe=!S.transit.length;
       if(!safe){const ses=ixSessions(x);safe=true;
         for(const id of ses){if((NET[id]&&NET[id].share||0)<0.01||pniNets.has(id))continue;
           const altIx=Object.keys(S.ixp).some(k=>k!==x&&!(ixd[k]>S.day)&&((S.ixPref&&S.ixPref[k])||'normal')!=='low'&&ixSessions(k).has(id));
           if(!altIx){safe=false;break;}}}
       if(safe&&X.pay('lean',()=>{ACT.setPref({kind:'ix',id:x,v:'low'});return (S.ixPref&&S.ixPref[x])==='low';})){X.did('lean',c);yield;}}
     // 3b. Trim idle low-pref public IX ports immediately, and trim oversized edge ports whenever overall port use < 44%.
     const lowUse=L.length&&qxPortUse(L)<0.44,jobs=[];
     for(const x in S.ixp){if(S.myIx[x]||homeCut(ixCity(x)))continue;const t=S.ixp[x],n=(S.ixn||{})[x]||1,u=R.useIx[x]||0,mul=isRemote(x)?REMOTE_CAP:1,cap=lagCap(PORT[t].g,n)*mul,isLow=((S.ixPref&&S.ixPref[x])||'normal')==='low';
       if(!lowUse&&!(isLow&&u<=10))continue;
       if(n>1&&S.pops[ixCity(x)]&&u<=lagCap(PORT[t].g,n-1)*mul*0.78)jobs.push({idle:cap-u,fee:0,go:()=>{const n0=(S.ixn||{})[x]||1;ACT.lagIx({city:x,d:-1});return ((S.ixn||{})[x]||1)<n0;},w:ixCity(x)});
       else if(t>0&&u<=lagCap(PORT[t-1].g,n)*mul*0.78)jobs.push({idle:cap-u,fee:0,go:()=>{const t0=S.ixp[x];ACT.downIx({city:x});return S.ixp[x]<t0;},w:ixCity(x)});}
     if(lowUse){
       for(const p of S.pni){if(!pniOn(p)||p.up||homeCut(p.city))continue;const u=R.usePni[p.id]||0,n=p.n||1,cap=lagCap(pniG(p),n);
         if(n>1&&u<=lagCap(pniG(p),n-1)*0.78){const fee=etfDiff(etfP,p,{n:n-1});jobs.push({idle:cap-u,fee,go:()=>{const n0=p.n||1;ACT.lagP({id:p.id,d:-1});return (p.n||1)<n0;},w:p.city});}
         else if(!p.g1&&p.tier>pniMin(p.net)&&u<=lagCap(PORT[p.tier-1].g,n)*0.78){const fee=etfDiff(etfP,p,{tier:p.tier-1});jobs.push({idle:cap-u,fee,go:()=>{const t0=p.tier;ACT.downP({id:p.id});return p.tier<t0;},w:p.city});}}
       for(const t of S.transit){if(t.tp||t.down>S.day||homeCut(t.city))continue;const n=t.n||1,u=R.useT[t.id]||0,cap=lagCap(PORT[t.tier].g,n);
         if(n>1&&u<=lagCap(PORT[t.tier].g,n-1)*0.78){const fee=etfTo(t,{n:n-1});jobs.push({idle:cap-u,fee,go:()=>{const n0=t.n||1;ACT.lagT({id:t.id,d:-1});return (t.n||1)<n0;},w:t.city});}
         else if(t.tier>0&&u<=lagCap(PORT[t.tier-1].g,n)*0.78){const fee=etfTo(t,{tier:t.tier-1});jobs.push({idle:cap-u,fee,go:()=>{const t0=t.tier;ACT.downT({id:t.id});return t.tier<t0;},w:t.city});}}}
     if(jobs.length){jobs.sort((a,b)=>b.idle-a.idle);let trimmed=0;
       for(const j of jobs){if(trimmed>=24)break;if(!X.can('lean',j.fee))continue;if(X.pay('lean',j.go)){X.did('lean',j.w);trimmed++;yield;}}}}},
 *drill(X){if(!mkDrillOn()||qlKind()!=='drill')return;
   const clean=opsP('drill','clean');
   const targets=qlTop().slice(0,QX_DRILL);
   const due=targets.filter(c=>S.pops[c]&&popUp(c)&&(!qxDrillOk(c)||S.day-S.qx.dr[c]>=QX_DRILL_OLD-30));
   if(!due.length)return;
   const cost=mkDrillCost();
   if(!X.can('drill',cost,0))return;
   for(const c of due){
     if(mkDrillWhy(c))return;
     let cleared=0;
     if(clean){const pred=bizCityFib(c),n0=S.biz.length;S.biz=S.biz.filter(b=>!pred(b));cleared=n0-S.biz.length;if(cleared)X.dirty=true;}
     const last=S.monkey&&S.monkey.last;
     if(!cleared&&last&&last.c===c&&last.hurt>0&&S.day-last.d<14)continue;
     if(!mkDrillKinds(c).length)continue;
     if(X.pay('drill',()=>{ACT.mkDrill({city:c,cost});return !!(S.monkey&&S.monkey.dr&&S.monkey.dr.c===c);})){
       X.did('drill',c);yield;return;}}},
 // Hand back smaller waves once a bigger link between the same cities carries the pair with a quarter to spare (#102),
 // only those past their term: the intern does not sign off early termination fees (#561).
 // Loads must include what this shift already did (a customer just signed, a repair): opsRun() routes first if a
 // job changed the network and anything could go (opsDecomWaits()).
 *decom(X){const keep=opsP('decom','keep'),qh=qlHotSet(),bizL=new Set(S.biz.map(b=>b.link).filter(Boolean));
   const bz=S.biz.filter(b=>(b.reqs||[]).some(k=>k==='diverse'||k==='sharks'||k==='lat')&&b.city2);
   const latKeep=qlKind()==='lat'?new Set(qlRoutes().flatMap(r=>{const p=[r.a,...qlVia(r.a,r.b),r.b],o=[];for(let i=0;i<p.length-1;i++)o.push(p[i]<p[i+1]?p[i]+'|'+p[i+1]:p[i+1]+'|'+p[i]);return o;})):null;
   const waveAt=S.ops.on.waveup?(S.ops.on.lean&&opsP('lean','tidy')?Math.min(opsP('waveup','at')/100,0.65):opsP('waveup','at')/100):0.8;
   // Protect edges held for active N-1 failing metro trials so *waveup and *decom never ping-pong.
   const qlHold=new Set(qh.L);
   if(S.ql&&S.ql.m){const adjW=new Map();for(const l of S.links)if(!linkDown(l)&&l.kind==='wave'&&!l.fwv){(adjW.get(l.a)||adjW.set(l.a,new Set()).get(l.a)).add(l.b);(adjW.get(l.b)||adjW.set(l.b,new Set()).get(l.b)).add(l.a);}
     for(const m of Object.keys(S.ql.m)){const rec=S.ql.m[m];if(!qlFresh(m)||!rec||!rec.b||!rec.b.length)continue;
       for(const x of rec.b){const nbs=adjW.get(x);if(!nbs)continue;for(const o of nbs){if(o===m)continue;qlHold.add(x<o?x+'|'+o:o+'|'+x);
         const n2=adjW.get(o);if(n2&&n2.size<=4)for(const z of n2)if(z!==m&&z!==x)qlHold.add(o<z?o+'|'+z:z+'|'+o);}}}}
   let was=null,done=0;
   for(const ls of opsPairs().values()){if(ls.length<2||done>=64)continue;const live=ls.filter(l=>!linkDown(l)),act=live.filter(l=>!l.standby),big=(act.length?act:live).reduce((a,l)=>!a||capOf(l)>capOf(a)?l:a,null);if(!big)continue;
     let cap=act.reduce((a,l)=>a+capOf(l),0);const load=live.reduce((a,l)=>a+((R.load&&R.load[l.id])||0),0);
     const kPair=edgeKey(big),bigCap=capOf(big),bigLat=latKeep&&latKeep.has(kPair)?linkLat(big):-Infinity,hotN1=qlHold.has(kPair);
     const small=live.filter(l=>l!==big&&l.kind==='wave'&&!l.premium&&!(l.day>=S.day)&&capOf(l)<=bigCap&&!etfL(l)&&!(latKeep&&latKeep.has(kPair)&&linkLat(l)<bigLat-1e-6)&&!bizL.has(l.id)&&(!hotN1||(!l.standby&&capOf(l)<bigCap))&&(l.standby||capOf(l)<bigCap||!(l.day>S.day-30))).sort((a,b)=>(a.standby?1:0)-(b.standby?1:0)||capOf(b)-capOf(a));
     // The spare is there for when the big link's trench is cut, so it has to live in another trench.
     if(keep&&small.length){const bu=srlgsOf(big),i=small.findIndex(l=>!srlgsOf(l).some(r=>bu.includes(r)));small.splice(Math.max(0,i),1);}
     let didPair=false;
     for(const l of small.reverse()){if(done>=64)break;
       const c=capOf(l),isSb=!!l.standby,need=c<bigCap?load*1.25:Math.max(load*1.25,S.ops.on.waveup?load*opsAhead()/Math.max(0.2,waveAt*0.85):0);
       if((isSb?cap:cap-c)<need)continue;
       let safe=true,checked=false;
       if(bz.length){if(opsDecomDom(l,bz,live))safe=true;else{checked=true;if(!was)was=bz.filter(promiseCheck());safe=opsDecomSafe(l,was);}}
       if(!safe){if(checked)yield;continue;}
       if(!isSb)cap-=c;UI.confirm=l.id;X.pay('decom',()=>ACT.rmLink({id:l.id}));
       if(!S.links.includes(l)){X.did('decom',l.a+'|'+l.b);was=null;didPair=true;done++;const ix=live.indexOf(l);if(ix>=0)live.splice(ix,1);}}
     if(didPair)yield;}},
};
// Line system swaps per shift, and how many fibers a shift may test for one: each test routes the whole network once,
// so a shift costs at most one routing more, and only on a night with a fiber to try. A fiber that failed the test is not tested again for a week
// (not saved: after a reload it is simply tested again).
const opsUpX=()=>OPS_WHO==='optx'?optxUp():opsIs('kevin')?2:1;
const OPTUP_MAX=1,OPTUP_TRY=1,OPTUP_WAIT=7,OPTUP_NO=new Map(),LEAN_HOLD=new Map(),SYS_RANK={lite:0,roadm:1,cl:2},SYS_TAG={roadm:'ROADM',cl:'C+L'};
// Another live path between the fiber's two cities, without it: a plain walk, no routing.
function opsAround(l){const adj={};for(const x of S.links){if(x===l||linkDown(x))continue;(adj[x.a]=adj[x.a]||[]).push(x.b);(adj[x.b]=adj[x.b]||[]).push(x.a);}
  const seen=new Set([l.a]),q=[l.a];while(q.length){const u=q.pop();if(u===l.b)return true;for(const v of adj[u]||[])if(!seen.has(v)){seen.add(v);q.push(v);}}return false;}
// A day without this fiber: does every gigabit still get where it went today, and every circuit stay whole? Today's routing
// is the yardstick (routed again first if this shift already changed the network). Both routings are steps the day
// answers (OPS_ROUTE, then {dark}: opsDarkTrial(), in play in the route worker).
const OPS_ROUTE={route:true};
// Only customers whose waves ride its spectrum hold it up, not dark pairs sold whole (#537).
const opsRides=l=>S.biz.some(b=>b.link===l.id&&(b.type==='wwave'||b.type==='mwave'));
function* opsDark(l,X){if(opsRides(l)||!opsAround(l))return false;if(X.dirty){yield OPS_ROUTE;X.dirty=false;}
  return !!(yield {dark:l.id,s0:R.served,L0:R.l2||{}});}
// The test itself, on the game it is given: R is put back after.
function opsDarkTrial(y){const l=S.links.find(x=>x.id===y.dark);if(!l)return false;const R0=R,e0=l.eqDown,s0=y.s0,L0=y.L0;
  try{l.eqDown=S.day+1;compute();return R.served>=s0-1e-6*Math.max(1,s0)&&Object.keys(L0).every(id=>(R.l2[id]||0)>=L0[id]-1e-6);}
  finally{if(e0===undefined)delete l.eqDown;else l.eqDown=e0;R=R0;}}
// The same test overtaken by an action: its checks, and today's routing as the yardstick, as the game is now.
function opsDarkAgain(y){const l=S.links.find(x=>x.id===y.dark);if(!l||opsRides(l)||!opsAround(l))return false;
  return opsDarkTrial({dark:l.id,s0:R.served,L0:R.l2||{}});}
// Fast dominance check: if another live non-VXC link on the same city pair has identical/subset failure domains,
// <= latency, and terrestrial parity, removing l cannot break diverse, sharks, or lat promises.
function opsDecomDom(l,bz,peers){if(!bz.length)return true;
  const needDiv=bz.some(b=>b.reqs.includes('diverse')),needSh=bz.some(b=>b.reqs.includes('sharks'))&&!l.sub,needLat=bz.some(b=>b.reqs.includes('lat'));
  const lLat=needLat?linkLat(l):0,lSrlg=needDiv?srlgsOf(l):null,k=edgeKey(l),list=peers||S.links;
  for(const x of list){if(x===l||x.kind==='vxc'||(!peers&&edgeKey(x)!==k)||linkDown(x))continue;
    if(needSh&&x.sub)continue;
    if(needLat&&linkLat(x)>lLat+1e-9)continue;
    if(needDiv){const xs=srlgsOf(x);if(!xs.length||!xs.every(r=>lSrlg.includes(r)))continue;}
    return true;}
  return false;}
// A wave can carry a promise: diverse paths, no subsea, a latency budget. Try the network without it first.
function opsDecomSafe(l,was0){const bz=was0||S.biz.filter(b=>(b.reqs||[]).some(k=>k==='diverse'||k==='sharks'||k==='lat')&&b.city2);if(!bz.length)return true;
  if(!was0&&opsDecomDom(l,bz))return true;
  const was=was0||bz.filter(promiseCheck()),all=S.links;S.links=all.filter(x=>x!==l);try{return was.every(promiseCheck());}finally{S.links=all;}}
/* Those promises, asked for many customers on one network: each search is made once and shared (a diversity graph, the
   land islands, one latency search per city a customer starts from). Same answers as diversePaths(), terrestrialPath()
   and bestLat() asked one by one. */
function promiseCheck(){let dg=null,ti=null,lg=null;const dv=new Map(),ld=new Map();
  const div=(a,b)=>{const k=a+'>'+b;let r=dv.get(k);if(r===undefined)dv.set(k,r=divOn(dg||(dg=divGraph()),a,b));return r;};
  const land=(a,b)=>{if(a===b)return true;ti=ti||terrIslands();const A=ti.get(a);return A!==undefined&&A===ti.get(b);};
  const lat=(a,b)=>{lg=lg||latGraph();if(!ld.has(a))ld.set(a,latRun(lg,a));return latAt(lg,ld.get(a),a,b);};
  return b=>(b.reqs||[]).every(k=>k==='diverse'?div(b.city,b.city2):k==='sharks'?land(b.city,b.city2):k==='lat'?latOk(lat(b.city,b.city2),b.latMax):true);}
// The links between each pair of cities, VXCs left out.
function opsPairs(){const by=new Map();for(const l of S.links)if(l.kind!=='vxc'){const k=edgeKey(l);(by.get(k)||by.set(k,[]).get(k)).push(l);}return by;}
function opsDecomWaits(){const keep=opsP('decom','keep'),bizL=new Set(S.biz.map(b=>b.link).filter(Boolean));
  for(const ls of opsPairs().values()){if(ls.length<2)continue;const live=ls.filter(l=>!linkDown(l)),act=live.filter(l=>!l.standby),big=(act.length?act:live).reduce((a,l)=>!a||capOf(l)>capOf(a)?l:a,null);if(!big)continue;
    let n=0;for(const l of live)if(l!==big&&l.kind==='wave'&&!l.premium&&capOf(l)<=capOf(big)&&!etfL(l)&&!bizL.has(l.id))n++;
    if(n>(keep?1:0))return true;}
  return false;}
const OPS_ORDER=['repair','infra','routers','transit','ports','vxcup','fabric','optup','pair','optmod','optics','waveup','caches','ix','pni','expand','lean','drill','decom'];
// The shift: once per game day from dayTick, after outages and events have had their turn.
// One shift. Like a day (dayRun()), it is a generator: each yield is a compute() it needs, answered by the route worker
// in play, so the shift never routes on the page. opsDay() runs it in one go.
function opsDay(d){dayGo(opsRun(d),(g,v)=>g.next(v));}
// A new month: every order starts on a fresh budget, whichever crew runs it.
function opsMonth(d){const O=S.ops,m=monthIdx(d);if(m!==O.mon){O.mon=m;for(const k in O.spent)O.spent[k]=0;O.addMo={};}}
// One crew's orders, in OPS_ORDER (who: 'intern', 'optx' or 'pst'). Each order is a step of the day: a long shift lets the map
// draw between two (DAY_REST). One that trips over something (an odd save, a bug) is paused and noted; payday, goals and
// the save still happen. The interface the orders click through (selection, tab, confirmation) goes on from where the
// last order left it, as in one go; the player's own is back in between.
function* opsOrders(ks,X,who){const O=S.ops;let ui=null;
  // One step of an order, muted (opsQuiet()): a plain order all at once, a generator up to its next yield. A bare yield
  // is a rest; OPS_ROUTE or a {dark} test is a routing the day answers (v, passed back in).
  const step=(k,st,v)=>opsQuiet(()=>{if(ui){UI.sel=ui.sel;UI.confirm=ui.cf;UI.tab=ui.tab;}st.ask=undefined;OPS_WHO=who;
    try{if(!st.it){const r=OPS_RUN[k](X);if(r&&typeof r.next==='function')st.it=r;else st.done=true;}if(!st.done){const s=st.it.next(v);if(s.done)st.done=true;else st.ask=s.value;}}
    catch(err){O.on[k]=false;X.dirty=true;X.did('snag',k);console.error('[tubes] standing order failed',k,err);st.done=true;}
    finally{OPS_WHO='intern';}
    ui={sel:UI.sel,cf:UI.confirm,tab:UI.tab};});
  const order=function*(k){const st={it:null,done:false};let v;for(;;){step(k,st,v);v=undefined;if(st.done)return;
    if(st.ask===OPS_ROUTE){X.mb=null;yield;}else if(st.ask&&st.ask.dark){X.mb=null;v=yield st.ask;}else yield DAY_REST;}};
  // Every order but the last, decommissioning, which reads today's loads: routed first when a job changed them.
  for(const k of ks)if(k!=='decom'&&O.on[k]){yield* order(k);yield DAY_REST;}
  if(ks.includes('decom')&&O.on.decom){if(X.dirty&&opsDecomWaits()){X.mb=null;yield;X.dirty=false;}ui=null;yield* order('decom');}}
// A change freeze (chFrozen, 37-content-core.js): the intern touches nothing today and says so, in the log and the week's report.
function opsStill(d){if(!chFrozen())return false;const O=S.ops;O.log.unshift({d,i:O.intern,r:[['freeze',1,[]]]});O.log.length=Math.min(O.log.length,OPS_LOG);
  if(O.wk)O.wk.n.freeze=(O.wk.n.freeze||0)+1;return true;}
function* opsRun(d){if(!opsHired())return;const O=S.ops;opsMonth(d);
  // A new week: last week's tally becomes the shift report, and the one NOC notice of the week.
  const w=Math.floor(d/7);if(!O.wk||O.wk.w!==w){if(opsWkAny(O.wk)&&O.wk.w<w){O.rep=O.wk;logNote(`<b>${esc(tr('ops.shift_report',{name:opsName()}))}</b> ${esc(opsWeekLine(O.rep))}`,'',[],{a:'ops'});}O.wk=opsWkNew(w);}
  // A change freeze (37-content-core.js): hands off everything today.
  if(opsStill(d))return;
  const X=opsShift();
  yield* opsOrders(OPS_ORDER.filter(k=>opsMine(k)&&opsUse(k)),X,'intern');
  const e={d,i:O.intern,r:[]};for(const [k,x] of X.r)e.r.push([k,x.n,x.w]);if(X.broke.size)e.r.push(['broke',X.broke.size,[...X.broke]]);
  // Very rarely, and never under Change Freeze, the intern fat-fingers something harmless.
  // Kevin rolls the same dice (so a seeded game plays the same whoever is hired) and catches it before pressing Enter.
  const ff=OPS_FF_RATE[rulePreset()];if(ff&&Object.keys(S.pops).length&&Math.random()<ff){const c=pick(Object.keys(S.pops));let f=Math.floor(Math.random()*OPS_FF.length);
    if(!opsIs('kevin')){
    if(f===3){const t=O.on.transit&&opsHere('transit',c)&&!scnRule('noTransit')&&S.transit.find(t=>t.city===c&&!opsTrBanned(t.net)&&(t.n||1)<LAG_MAX&&portOk(c,t.tier)&&PORT[t.tier].setup<=Math.min(20000,S.cash*0.05));if(!t||!opsQuiet(()=>X.pay('transit',()=>ACT.lagT({id:t.id,d:1}))))f=0;else X.dirty=true;}
    e.f=f;e.c=c;toast(esc(opsFFLine(e)),'',[{l:tr('ops.ops'),act:'opsOpen',args:{}}]);}}
  if(X.up)e.up=Math.round(X.up);if(Math.round(X.mo))e.mo=Math.round(X.mo);
  // Stopping at a budget changes nothing a route depends on: no recompute for that.
  const qk=qlKind(),fastSkip=!window.__TUBES_TEST__&&UI.speed>=4&&S.links.length>=200&&!X.r.has('repair')&&qk!=='tidy'&&qk!=='lean'&&qk!=='port';
  if(X.dirty&&!fastSkip)yield;
  if(e.r.length||e.f!==undefined){O.log.unshift(e);O.log.length=Math.min(O.log.length,OPS_LOG);}
  // The day's detail stays in the Ops sheet; the NOC gets one notice a week (above).
  const W=O.wk;for(const [k,n,ws] of e.r){W.n[k]=(W.n[k]||0)+n;const a=W.wh[k]||(W.wh[k]=[]);for(const x of ws)if(a.length<3&&!a.includes(x))a.push(x);}
  W.up+=e.up||0;W.mo+=e.mo||0;if(e.f!==undefined)W.ff=Math.min(7,W.ff+1);}
// New POP from the template: price the whole bundle first, then click through it in one go.
function opsTplQuote(c){if(!S||S.pops[c]||!cityOn(c)||(cnCity(c)&&!cnOk()))return null;const T=S.ops.tpl,parts=[];let cost=popCost(c),net=null,ix=null,kit=null;
  if(T.bb&&!hyper()){cost+=bbCost(c);parts.push(tr('ops.tpl_bb'));}
  if(T.transit&&!scnRule('noTransit')){net=opsProv(c);if(net){cost+=PORT[0].setup;parts.push(tr('ops.tpl_transit'));}}
  // Priced as if the POP were already there (an IX port is dearer from afar). DE-KICKS wants a sales call first, so not those.
  // The standard routers go in first (#261), so they are in the price and the kit is priced for them.
  const sq=popStdQuote();if(sq){cost+=sq.cost;parts.push(tr('ops.tpl_std'));}
  S.pops[c]={day:S.day,bb:null,boost:0,down:0,routers:sq?sq.rt:1,gen:false,rgen:sq?sq.g:0};
  try{if(T.ix&&!modeOn('outcast')&&CITY[c].ix&&!isDk(c)&&S.ixp[c]===undefined){ix=c;cost+=ixPortMo(c,0);parts.push(tr('ops.tpl_ix'));}
    if(T.kit){kit=utilityKit(c);if(kit&&kit.cost){cost+=kit.cost;parts.push(tr('ops.tpl_kit'));}}}finally{delete S.pops[c];}
  return {cost,net:net&&net.id,ix,kit:!!(kit&&kit.cost),parts};}
// The Hyperscaler's own orders (95-hyper-orders.js loads before this file, so it registers them now).
hsOpsReg();
