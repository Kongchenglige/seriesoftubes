/* ---------- Own Cloud Fabric standing order ('ownfab') ----------
   Automatically deploys and upgrades SDN cloud-exchange nodes on high-demand POPs so the player can sell
   self-service VXC circuits at scale without clicking every city by hand. Unlocked at Lv9+ / Sandbox, default OFF. */
OPS.push({k:'ownfab',i:'☁️',cap:5000000,caps:[500000,2000000,5000000,20000000,0],t:N_('ops.o_ownfab'),d:N_('ops.o_ownfab_d'),show:()=>opsAdvOk()&&ownFabCan(),
  p:{at:{d:75,v:[60,75,85],l:N_('ops.p_at'),f:v=>v+'%'},max:{d:16,v:[4,8,16,32,64],l:N_('ops.p_of_max'),f:v=>''+v}}});
OPSK.ownfab=OPS.at(-1);OPS_SAY.ownfab=N_('ops.l_ownfab');OPS_ORDER.splice(OPS_ORDER.indexOf('caches'),0,'ownfab');
OPS_RUN.ownfab=function*(X){
  if(!opsAdvOk()||!ownFabCan()||!R)return;
  const at=opsP('ownfab','at')/100,maxN=opsP('ownfab','max'),lv=lvl()||1;
  const F=ownFabO(),nodes=F&&F.nodes?Object.keys(F.nodes).filter(c=>S.pops[c]&&!homeCut(c)):[];
  // 1. Upgrade busy SDN nodes first.
  for(const c of nodes){
    if(!opsHere('ownfab',c))continue;
    const nd=F.nodes[c],ti=nd.t|0,nx=OWNFAB_TIERS[ti+1];
    if(!nx||(S.mode!=='sandbox'&&lv<nx.lv))continue;
    const cur=OWNFAB_TIERS[ti];
    if(ownFabUsed(c)<cur.g*at)continue;
    const needSlots=nx.slots-cur.slots;
    if(portsMax(c)-portsUsed(c)<needSlots-1e-9)continue;
    if(!X.can('ownfab',nx.cost,nx.mo-cur.mo))continue;
    if(X.pay('ownfab',()=>{ACT.ownFabUp({city:c});return (F.nodes[c].t|0)>ti;})){
      X.did('ownfab',c+' ⇧'+nx.n);yield;}
  }
  // 2. Deploy new Tier 0 SDN nodes on the busiest POPs without one, up to maxN (at most 2 per shift).
  let curN=ownFabO()?Object.keys(ownFabO().nodes||{}).filter(c=>S.pops[c]).length:0,added=0;
  if(curN>=maxN)return;
  const T0=OWNFAB_TIERS[0];
  const cands=Object.keys(S.pops).filter(c=>!ownFabNode(c)&&!homeCut(c)&&opsHere('ownfab',c)&&!CITY[c].off&&!cnPark(CITY[c])&&portsMax(c)-portsUsed(c)>=T0.slots-1e-9)
    .sort((a,b)=>((R.cityDem&&R.cityDem[b])||0)-((R.cityDem&&R.cityDem[a])||0)||CITY[b].P-CITY[a].P);
  for(const c of cands){
    if(curN>=maxN||added>=2)break;
    if(!X.can('ownfab',T0.cost,T0.mo))break;
    if(X.pay('ownfab',()=>{ACT.ownFabDeploy({city:c});return !!ownFabNode(c);})){
      curN++;added++;X.did('ownfab',c+' '+T0.n);yield;}
  }
};
