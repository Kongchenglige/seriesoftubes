/* ---------- Own Cloud Fabric & VXC Sales (Equinix Fabric / Megaport model) ----------
   Deploy SDN fabric switches on your POPs (Lv3+, real capex, monthly opex, and router port slots)
   to sell on-demand L2 VXC circuits (type 'ownvxc') between your fabric nodes. Every VXC rides
   your real backbone links and routers (BIZ_T.ownvxc, l2:true) and counts against both endpoint
   SDN switch capacities. Stored in optional S.ownFab so old & vanilla saves load cleanly. */
const OWNFAB_LV=3;
const OWNFAB_TIERS=[
  {n:'400G',g:400,cost:120000,mo:6000,slots:1,lv:3},
  {n:'1.6T',g:1600,cost:350000,mo:18000,slots:2,lv:4},
  {n:'6.4T',g:6400,cost:1100000,mo:45000,slots:4,lv:6},
  {n:'25.6T',g:25600,cost:3200000,mo:110000,slots:8,lv:9}
];
const OWNFAB_PRICES=[0.8,1,1.25];
const ownFabO=()=>S&&S.ownFab?S.ownFab:null;
const ownFabInit=()=>(S.ownFab||(S.ownFab={nodes:{},price:1,auto:true,next:S.day+2}));
const ownFabNode=c=>{const F=ownFabO();return F&&F.nodes&&F.nodes[c]?F.nodes[c]:null;};
const ownFabTier=c=>{const n=ownFabNode(c);return n?OWNFAB_TIERS[Math.min(OWNFAB_TIERS.length-1,Math.max(0,n.t|0))]:null;};
const ownFabCap=c=>{const T=ownFabTier(c);return T?T.g:0;};
const ownFabSlots=c=>{const T=ownFabTier(c);return T?T.slots:0;};
const ownFabVxcs=c=>(S&&S.biz||[]).filter(b=>b.type==='ownvxc'&&(!c||b.city===c||b.city2===c));
const ownFabUsed=c=>ownFabVxcs(c).reduce((a,b)=>a+(b.bw||0),0);
const ownFabMo=()=>{const F=ownFabO();if(!F||!F.nodes)return 0;let m=0;for(const c in F.nodes)if(S.pops[c]){const T=ownFabTier(c);if(T)m+=T.mo;}return m;};
const ownFabRev=c=>ownFabVxcs(c).reduce((a,b)=>a+(b.bw||0)*(b.rate||0),0);
const ownFabCan=()=>!!S&&!hyper()&&(S.mode==='sandbox'||(lvl()||1)>=OWNFAB_LV);
function ownFabSanitize(s){
  if(!s.ownFab||typeof s.ownFab!=='object'||Array.isArray(s.ownFab)){delete s.ownFab;return;}
  const F=s.ownFab,nodes={};
  if(F.nodes&&typeof F.nodes==='object')for(const c of Object.keys(F.nodes)){
    if(isCity(c)&&s.pops&&s.pops[c]&&F.nodes[c]&&typeof F.nodes[c]==='object')
      nodes[c]={t:int(F.nodes[c].t,0,OWNFAB_TIERS.length-1,0)};}
  if(!Object.keys(nodes).length){delete s.ownFab;return;}
  s.ownFab={nodes,price:OWNFAB_PRICES.includes(F.price)?F.price:1,auto:F.auto!==false,next:num(F.next,s.day+2)};
}
function ownFabDay(d){
  const F=ownFabO();if(!F||!F.nodes||hyper()||d<(F.next||0))return;
  const live=Object.keys(F.nodes).filter(c=>S.pops[c]&&popUp(c));
  if(live.length<2)return;
  const mult=F.price||1;
  const gap=mult<=0.85?2+Math.floor(Math.random()*3):mult>=1.2?9+Math.floor(Math.random()*7):4+Math.floor(Math.random()*4);
  F.next=d+gap;
  const allV=ownFabVxcs();
  if(allV.length>=Math.min(120,live.length*8))return;
  // Find fabric nodes with >= 10G spare SDN capacity (targeting <=80% load so nodes stay healthy).
  const freeMap=new Map();
  for(const c of live){const cap=ownFabCap(c),used=ownFabUsed(c),rem=Math.floor(cap*0.85-used);if(rem>=10)freeMap.set(c,rem);}
  const avail=[...freeMap.keys()];
  if(avail.length<2)return;
  // Try up to 8 random pairs to find a backbone-connected pair with room.
  let a=null,b=null,lim=0;
  for(let tries=0;tries<8;tries++){
    const x=pick(avail),y=pick(avail.filter(z=>z!==x));
    if(!y)break;
    if(allV.filter(v=>(v.city===x&&v.city2===y)||(v.city===y&&v.city2===x)).length>=6)continue;
    if(!isFinite(bestLat(x,y)))continue;
    a=x;b=y;lim=Math.min(freeMap.get(x),freeMap.get(y));break;
  }
  if(!a||!b||lim<10)return;
  const bigNodes=ownFabCap(a)>=1600&&ownFabCap(b)>=1600;
  const sizes=(bigNodes?[50,100,400]:[10,50,100]).filter(g=>g<=lim);
  if(!sizes.length)return;
  const bw=pick(sizes);
  const km=kmBetween(a,b);
  const rate=Math.round((150+km*0.08)*BIZ_T.ownvxc.km*mult);
  const base=pick(BIZ_N.filter(n=>!S.usedNames.includes(n)).concat(BIZ_N)).replace(/ (Inc\.|Co\.|Ltd)$/,'');
  useName(base);
  const name=base+' VXC';
  if(F.auto){
    const rec={id:uid(),city:a,city2:b,name,type:'ownvxc',bw,rate,reqs:[],route:'normal',mood:100,since:d};
    S.biz.push(rec);
    logNote(esc(tr('own_fab.new_vxc_log',{name,bw:fmtG(bw),a:CITY[a].name,b:CITY[b].name,rev:fmt$(bw*rate)})),'',[],{a:'ownFabOpen'});
  }else{
    S.offers.push({id:uid(),city:a,city2:b,name,type:'ownvxc',bw,rate,reqs:[],exp:d+40});
  }
}
function ownFabNocBtn(){
  if(!ownFabCan())return '';
  const n=ownFabO()?Object.keys(ownFabO().nodes||{}).length:0;
  return btn(`☁️ ${tr('own_fab.title')}${n?` <small>${n}</small>`:''}`,'ownFabOpen',{},'');
}
function ownFabIxBtn(city){
  if(!ownFabCan()||!S.pops[city])return '';
  const T=ownFabTier(city);
  return T?btn(tr('own_fab.manage'),'ownFabOpen',{},'ghost sm'):btn(tr('own_fab.title'),'ownFabDeploy',{city},'ghost sm',S.cash<OWNFAB_TIERS[0].cost);
}
function ownFabCityHtml(c){
  if(!S||!S.pops[c]||hyper())return '';
  const T=ownFabTier(c),can=ownFabCan(),nNodes=ownFabO()?Object.keys(ownFabO().nodes||{}).length:0;
  const sum=T?`${T.n} · ${fmtG(ownFabUsed(c))}/${fmtG(T.g)}`:tr('common.none_304f');
  return pnSec('ownfab',tr('own_fab.title'),{sum,lead:`<p class="lead">${tr('own_fab.lead')}</p>`,body:()=>{
    if(!can)return `<p class="why">${tr('own_fab.need_lv',{lv:OWNFAB_LV})}</p>`;
    if(!T){const T0=OWNFAB_TIERS[0];
      return `<div class="btns">${btn(tr('own_fab.deploy',{name:T0.n,cost:fmt$(T0.cost),mo:fmt$(T0.mo)}),'ownFabDeploy',{city:c},'pink sm',S.cash<T0.cost)}${nNodes?btn(tr('own_fab.manage'),'ownFabOpen',{},'ghost sm'):''}</div>`;}
    const used=ownFabUsed(c),vs=ownFabVxcs(c),rev=ownFabRev(c),ti=ownFabNode(c).t|0,nx=OWNFAB_TIERS[ti+1];
    const upBtn=nx?btn(tr('own_fab.upgrade',{name:nx.n,cost:fmt$(nx.cost),mo:fmt$(nx.mo)}),'ownFabUp',{city:c},'pink sm',(S.mode!=='sandbox'&&(lvl()||1)<nx.lv)||S.cash<nx.cost):'';
    return `<div class="kv"><span>${tr('own_fab.node_cap',{name:T.n,mo:fmt$(T.mo)})}</span><b>${tr('own_fab.vxc_sold',{used:fmtG(used),cap:fmtG(T.g),n:vs.length,rev:fmt$(rev)})}</b></div>
      <div class="bar ${barCls(T.g?used/T.g:0)}"><i style="width:${Math.min(100,T.g?used/T.g*100:0)}%"></i></div>
      ${nNodes<2?`<p class="note">${tr('own_fab.need_two')}</p>`:''}
      <div class="btns">${upBtn}${btn(tr('own_fab.manage'),'ownFabOpen',{},'sm')}${btn(tr('own_fab.remove'),'ownFabRm',{city:c},'ghost sm',vs.length>0)}</div>`;
  }});
}
function ownFabModal(){
  const F=ownFabO(),nodes=F?Object.keys(F.nodes||{}).filter(c=>S.pops[c]):[],vs=ownFabVxcs();
  const rev=ownFabRev(),cost=ownFabMo(),net=rev-cost,curP=F?F.price:1,autoOn=F?!!F.auto:true;
  const pLabels={0.8:N_('own_fab.p_low'),1:N_('own_fab.p_std'),1.25:N_('own_fab.p_high')};
  const pBtns=OWNFAB_PRICES.map(p=>segB(tr(pLabels[p]),'ownFabPrice',{v:p},curP===p)).join('');
  const nodeRows=nodes.map(c=>{const T=ownFabTier(c),used=ownFabUsed(c),ti=ownFabNode(c).t|0,nx=OWNFAB_TIERS[ti+1],cv=ownFabVxcs(c);
    return `<div class="row"><div class="grow"><div class="nm">${esc(CITY[c].name)} <small>${T.n}</small></div><div class="meta">${fmtG(used)} / ${fmtG(T.g)} · ${cv.length} VXC · ${fmt$(T.mo)}/mo</div></div>
      ${nx?btn(`⇧ ${nx.n} · ${fmt$(nx.cost)}`,'ownFabUp',{city:c},'sm',(S.mode!=='sandbox'&&(lvl()||1)<nx.lv)||S.cash<nx.cost):''}
      ${btn(tr('own_fab.remove'),'ownFabRm',{city:c},'ghost sm',cv.length>0)}</div>`;}).join('');
  const vxcRows=vs.slice(0,25).map(b=>{const sf=clamp((R.l2&&R.l2[b.id]||0)/Math.max(1,b.bw),0,1);
    return `<div class="row"><div class="grow"><div class="nm">${esc(b.name)}</div><div class="meta">${esc(CITY[b.city].name)} ⇄ ${esc(CITY[b.city2].name)} · ${fmtG(b.bw)} · ${pct(sf)} · ${fmt$(b.bw*b.rate)}/mo</div></div>
      ${btn(tr('own_fab.cancel_vxc'),'ownFabCancelVxc',{id:b.id},'ghost sm')}</div>`;}).join('');
  openModal(`<div style="display:flex;align-items:center"><h2 style="font-size:24px;flex:1;min-width:0">${tr('own_fab.title')}</h2><button class="x" data-act="closeModal" aria-label="${tr('common.close')}">×</button></div>
    <p class="lead">${tr('own_fab.lead')}</p>
    <div class="kv"><span>${tr('own_fab.rev_line')}</span><b>${fmt$(rev)}/mo</b></div>
    <div class="kv"><span>${tr('own_fab.cost_line')}</span><b>${fmt$(cost)}/mo</b></div>
    <div class="kv"><span>${tr('own_fab.net_line')}</span><b style="color:${net>=0?'var(--good)':'var(--bad)'}">${(net>=0?'+':'')+fmt$(net)}/mo</b></div>
    <div class="btns" style="margin-top:8px"><span class="meta" style="align-self:center">${tr('own_fab.pricing')}</span>${pBtns}${btn(autoOn?tr('own_fab.auto_on'):tr('own_fab.auto_off'),'ownFabAuto',{},autoOn?'green sm':'ghost sm')}</div>
    <h3 class="sub4" style="margin-top:12px">${tr('own_fab.nodes_hd',{n:nodes.length})}</h3>${nodeRows}
    <h3 class="sub4" style="margin-top:12px">${tr('own_fab.vxcs_hd',{n:vs.length})}</h3>${vxcRows||`<p class="note">${tr('own_fab.no_vxcs')}</p>`}`);
}
