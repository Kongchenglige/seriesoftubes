/* ---------- Actions for Targeted My IX Invites & Own Cloud Fabric (VXC) ---------- */
Object.assign(ACT,{
 myIxInvite:({city,net,tier})=>{
   const m=S&&S.myIx&&S.myIx[city],n=NET[net];
   if(!m||!n||!MYIX_INV_TIERS.includes(tier)||m.members.includes(net))return;
   if(!myIxInviteCands(city).some(x=>x.id===net))return;
   const why=myIxInviteWhy(city,n,tier);
   if(why){toast(why,'bad');sfx('err');return;}
   const cost=myIxInviteCost(city,n,tier);
   if(!spend(cost))return;
   m.members.push(net);
   const mul=MYIX_INV_MUL[tier];
   if(mul<1){m.disc=m.disc||{};m.disc[net]=mul;}
   if(n.type==='t1'&&n.pol!=='selective'||n.pol==='paid'){m.bl=m.bl||[];if(!m.bl.includes(net))m.bl.push(net);}
   if(txOn()){m.j=m.j||{};m.j[net]=S.day;if(m.lv)delete m.lv[net];myIxBust();}
   const fee=txOn()?myIxBills(city).v[net]||0:Math.round(MYIX_FEE*mul);
   const msg=tier==='free'?tr('myix_inv.joined_free',{net:esc(n.name),ix:esc(m.name)}):tier==='half'?tr('myix_inv.joined_half',{net:esc(n.name),ix:esc(m.name),fee:fmt$(fee)}):tr('myix_inv.joined_full',{net:esc(n.name),ix:esc(m.name),fee:fmt$(fee)});
   toast(msg,'good');sfx('coin');after();},
 myIxFullPrice:({city,net})=>{
   const m=S&&S.myIx&&S.myIx[city],n=NET[net];
   if(!m||!n||!m.members.includes(net)||!(m.disc&&net in m.disc))return;
   delete m.disc[net];if(!Object.keys(m.disc).length)delete m.disc;
   const strictT1=n.type==='t1'&&n.pol!=='selective';
   const leave=strictT1||n.pol==='paid'||((n.share||0)>=0.02&&m.members.length<15&&Math.random()<0.5);
   if(leave){
     m.members=m.members.filter(x=>x!==net);
     if(m.bl){m.bl=m.bl.filter(x=>x!==net);if(!m.bl.length)delete m.bl;}
     if(txOn()){m.lv=m.lv||{};m.lv[net]=S.day;if(m.j)delete m.j[net];myIxBust();}
     toast(tr('myix_inv.restored_left',{net:esc(n.name),ix:esc(m.name)}),'bad');sfx('alert');
   }else{
     if(txOn())myIxBust();
     toast(tr('myix_inv.restored_stay',{net:esc(n.name),ix:esc(m.name)}),'good');sfx('coin');
   }
   after();},
 ownFabOpen:()=>{if(!ownFabO())return;ownFabModal();},
 ownFabDeploy:({city})=>{
   if(!ownFabCan()||!isCity(city)||!S.pops[city]||ownFabNode(city))return;
   const T=OWNFAB_TIERS[0];
   if(!portGate(city,T.slots)||!spend(T.cost))return;
   const F=ownFabInit();F.nodes[city]={t:0};
   toast(tr('own_fab.deployed',{name:T.n,city:CITY[city].name}),'good');sfx('build');after();},
 ownFabUp:({city})=>{
   const nd=ownFabNode(city);if(!nd||!S.pops[city])return;
   const nx=OWNFAB_TIERS[(nd.t|0)+1];if(!nx)return;
   if(S.mode!=='sandbox'&&(lvl()||1)<nx.lv){toast(tr('own_fab.need_lv',{lv:nx.lv}),'bad');sfx('err');return;}
   const dSlots=nx.slots-OWNFAB_TIERS[nd.t|0].slots;
   if(!portGate(city,dSlots)||!spend(nx.cost))return;
   nd.t=(nd.t|0)+1;
   toast(tr('own_fab.upgraded',{city:CITY[city].name,name:nx.n}),'good');sfx('build');after();if($('modal')&&!$('modal').hidden)ownFabModal();},
 ownFabRm:({city})=>{
   const F=ownFabO();if(!F||!F.nodes[city])return;
   if(ownFabVxcs(city).length){toast(tr('own_fab.has_vxcs',{city:CITY[city].name}),'bad');sfx('err');return;}
   delete F.nodes[city];if(!Object.keys(F.nodes).length)delete S.ownFab;
   toast(tr('own_fab.removed',{city:CITY[city].name}),'good');sfx('click');after();if($('modal')&&!$('modal').hidden){if(ownFabO())ownFabModal();else closeModal();}},
 ownFabAuto:()=>{const F=ownFabO();if(!F)return;F.auto=!F.auto;sfx('click');ownFabModal();},
 ownFabPrice:({v})=>{const F=ownFabO();v=+v;if(!F||!OWNFAB_PRICES.includes(v))return;F.price=v;sfx('click');ownFabModal();},
 ownFabCancelVxc:({id})=>{const i=S.biz.findIndex(b=>b.id===id&&b.type==='ownvxc');if(i<0)return;S.biz.splice(i,1);sfx('click');after();if($('modal')&&!$('modal').hidden)ownFabModal();}
});
