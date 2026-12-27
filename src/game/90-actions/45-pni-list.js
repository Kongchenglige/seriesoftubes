// The PNI list's filter, sort and folded groups (#175, #172): view state only, never saved.
// Safe single-port congested capacity expansion helper (runs inside opsQuiet without triggering unwanted modals).
function growHotPort(k,id){const free=c=>portsMax(c)-portsUsed(c),nx=(t,T=PORT)=>T.findIndex((_,i)=>i>t&&portShown(i));
  if(k==='t'){const t=S.transit.find(x=>x.id===id);if(!t||!S.pops[t.city])return false;const n=t.n||1;
    if(n<LAG_MAX&&portOk(t.city,t.tier)&&free(t.city)>=PORT_SLOT(t.tier)&&S.cash>=PORT[t.tier].setup){ACT.lagT({id:t.id,d:1});return (t.n||1)>n;}
    const i=nx(t.tier);if(i>=0&&portOk(t.city,i)&&free(t.city)>=(PORT_SLOT(i)-PORT_SLOT(t.tier))*n&&S.cash>=PORT[i].setup*n){ACT.buyTransit({city:t.city,net:t.net,tier:i});return t.tier===i;}
    return false;}
  if(k==='p'){const p=S.pni.find(x=>x.id===id);if(!p||!S.pops[p.city]||!pniOn(p)||p.up||msfNope(p.net,p.city))return false;const n=p.n||1;
    if(n<pniLagMax(p.city)&&free(p.city)>=PORT_SLOT(p.tier)&&S.cash>=1500+PORT[p.tier].setup/2){ACT.lagP({id:p.id,d:1});return !!p.up||(p.n||1)>n;}
    const i=p.g1?0:nx(p.tier),cost=i>=0?(1500+PORT[i].setup/2)*n:0;
    if(i>=0&&portOk(p.city,i)&&free(p.city)>=(PORT_SLOT(i)-PORT_SLOT(p.tier))*n&&S.cash>=cost){ACT.pni({city:p.city,net:p.net,tier:i});return !!p.up||p.tier===i;}
    return false;}
  if(k==='ix'){const c=id,city=ixCity(c);if(S.ixp[c]===undefined||S.myIx[c]||modeOn('outcast'))return false;const t0=S.ixp[c],n=(S.ixn||{})[c]||1;
    if(S.pops[city]&&n<LAG_MAX&&free(city)>=PORT_SLOT(t0)&&S.cash>=ixPortMo(c,t0)){ACT.lagIx({city:c,d:1});return ((S.ixn||{})[c]||1)>n;}
    const i=nx(t0);if(i>=0&&(!S.pops[city]?i<=1:portOk(city,i)&&free(city)>=(PORT_SLOT(i)-PORT_SLOT(t0))*n)&&S.cash>=ixPortMo(c,i)*n){ACT.buyIx({city:c,tier:i});return S.ixp[c]===i;}
    return false;}
  return false;}
Object.assign(ACT,{
  pniFilter:({f})=>{UI.pniF=['all','t','worth','pni'].includes(f)?f:'all';listReset('pni');renderPanel();},
  pniGrp:({g,o})=>{if(!PNI_GRP.includes(g))return;UI.pniOpen=UI.pniOpen||{};UI.pniOpen[g]=!!o;renderPanel();},
  pniSort:()=>{UI.pniSort=UI.pniSort==='az'?'worth':'az';renderPanel();},
  pniAutoPref:({v}={})=>{if(!S)return;const on=v!==undefined?v==='1'||v===true:!S.pniPref;
    if(on){S.pniPref=true;for(const p of S.pni)if(p.pref!=='low')p.pref='high';toast(tr('pni_list.auto_prefer_on_toast',{n:S.pni.filter(p=>p.pref==='high').length}),'good');}
    else{delete S.pniPref;for(const p of S.pni)if(p.pref==='high')p.pref='normal';toast(tr('pni_list.auto_prefer_off_toast'),'');}
    sfx('click');after();refreshSettings();},
  batchPniGroups:({o})=>{UI.pniOpen=UI.pniOpen||{};for(const g of PNI_GRP)UI.pniOpen[g]=!!o;renderPanel();},
  batchCityTPref:({city,v})=>{if(!S||!S.pops[city]||!own(PREF,v))return;let n=0;for(const t of S.transit)if(t.city===city){t.pref=v;delete t.tp;n++;}if(n){sfx('click');after();toast(tr('batch.done_n',{n}),'good');}},
  batchCityTCarry:({city,on})=>{if(!S||!S.pops[city])return;let n=0;for(const t of S.transit)if(t.city===city){if(on)t.carry=true;else delete t.carry;n++;}if(n){sfx('click');after();toast(tr('batch.done_n',{n}),'good');}},
  batchCityTFold:({city,o})=>{if(!S||!S.pops[city])return;for(const t of S.transit)if(t.city===city)pnState().open['t:'+t.id]=!!o;renderPanel();},
  batchCityTHot:({city})=>{if(!S||!S.pops[city])return;const hs=S.transit.filter(t=>t.city===city&&lagCap(PORT[t.tier].g,t.n)>0&&(R.useT[t.id]||0)/lagCap(PORT[t.tier].g,t.n)>=0.8);
    let n=0;opsQuiet(()=>{for(const t of hs)if(growHotPort('t',t.id))n++;});if(n){sfx('build');after();toast(tr('batch.grown_n',{n}),'good');}else{toast(tr('interface.not_enough_cash_wait_for_revenue'),'bad');sfx('err');}},
  batchCityPniPref:({city,v})=>{if(!S||!S.pops[city]||!own(PREF,v))return;let n=0;for(const p of S.pni)if(p.city===city){p.pref=v;n++;}if(n){sfx('click');after();toast(tr('batch.done_n',{n}),'good');}},
  batchCityPniFold:({city,o})=>{if(!S||!S.pops[city])return;for(const p of S.pni)if(p.city===city&&pniOn(p))pnState().open['p:'+p.id]=!!o;renderPanel();},
  batchCityIx:({city})=>{if(!S||!S.pops[city])return;const out=modeOn('outcast'),ixs=ixIdsIn(city).filter(x=>S.ixp[x]!==undefined&&!S.myIx[x]);let n=0;
    for(const x of ixs){if(!out&&!S.rs[x]){S.rs[x]=true;n++;}const set=ixSessions(x);for(const id of ixMembers(x))if(!set.has(id)&&!S.peers[id+'@'+x]&&peerOk(id,'ix',x).ok){S.peers[id+'@'+x]=true;n++;}}
    if(n){sfx('build');after();toast(tr('batch.done_n',{n}),'good');}},
  batchCityPni:({city})=>{if(!S||!S.pops[city])return;const cands=pniRows(city).filter(r=>!r.pn&&r.chk&&r.chk.ok&&!r.chk.fee&&r.v&&r.v.worth).sort((a,b)=>b.v.val-a.v.val);
    let n=0;opsQuiet(()=>{for(const r of cands){const tier=Math.max(pniMin(r.n.id),r.v.tier||0),cost=1500+PORT[tier].setup/2;
      if(!portOk(city,tier)||portsMax(city)-portsUsed(city)<PORT_SLOT(tier)||S.cash<cost)continue;ACT.pni({city,net:r.n.id,tier});n++;}});
    if(n){sfx('build');after();toast(tr('batch.done_n',{n}),'good');}else{toast(tr('interface.not_enough_cash_wait_for_revenue'),'bad');sfx('err');}},
  batchCityCache:({city})=>{if(!S||!S.pops[city]||hyper())return;const add=utilityCachesFit(city,cachePlan(city)||[]);
    if(!add.length){toast(tr('utilities.caches_none_fit'),'bad');sfx('err');return;}
    for(const c of add)S.caches.push({id:uid(),city,net:c.net,site:c.site,...(c.g?{g:c.g}:{})});
    sfx('build');after();toast(tr('utilities.caches_requested',{n:add.length,city:cityName(city)}),'good');},
  batchCityPeerHot:({city})=>{if(!S||!S.pops[city])return;const ixs=ixIdsIn(city).filter(x=>S.ixp[x]!==undefined&&!S.myIx[x]&&ixCap(x)>0&&(R.useIx[x]||0)/ixCap(x)>=0.8),
      ps=S.pni.filter(p=>p.city===city&&pniOn(p)&&!p.up&&lagCap(pniG(p),p.n)>0&&(R.usePni[p.id]||0)/lagCap(pniG(p),p.n)>=0.8);
    let n=0;opsQuiet(()=>{for(const x of ixs)if(growHotPort('ix',x))n++;for(const p of ps)if(growHotPort('p',p.id))n++;});
    if(n){sfx('build');after();toast(tr('batch.grown_n',{n}),'good');}else{toast(tr('interface.not_enough_cash_wait_for_revenue'),'bad');sfx('err');}},
  connBatchPref:({v})=>{if(!S||!own(PREF,v))return;const F=UI.cf||{},rows=conns().filter(r=>connMatch(r,F));let n=0;
    for(const r of rows){if(r.k==='t'){const t=S.transit.find(x=>x.id===r.id);if(t){t.pref=v;delete t.tp;n++;}}else if(r.k==='p'){const p=S.pni.find(x=>x.id===r.id);if(p){p.pref=v;n++;}}else if(r.k==='ix'&&S.ixp[r.id]!==undefined){S.ixPref=S.ixPref||{};S.ixPref[r.id]=v;n++;}}
    if(n){sfx('click');after();renderDash();toast(tr('batch.done_n',{n}),'good');}},
  connBatchCarry:({on})=>{if(!S)return;const F=UI.cf||{},rows=conns().filter(r=>r.k==='t'&&connMatch(r,F));let n=0;
    for(const r of rows){const t=S.transit.find(x=>x.id===r.id);if(t){if(on)t.carry=true;else delete t.carry;n++;}}
    if(n){sfx('click');after();renderDash();toast(tr('batch.done_n',{n}),'good');}},
  connBatchHot:()=>{if(!S)return;const F=UI.cf||{},rows=conns().filter(r=>!r.mine&&(r.k==='t'||r.k==='p'||r.k==='ix')&&r.cap>0&&r.use/r.cap>=0.8&&connMatch(r,F));
    let n=0;opsQuiet(()=>{for(const r of rows)if(growHotPort(r.k,r.id))n++;});
    if(n){sfx('build');after();renderDash();toast(tr('batch.grown_n',{n}),'good');}else{toast(tr('interface.not_enough_cash_wait_for_revenue'),'bad');sfx('err');}},
});
