/* ---------- Targeted AS invitations & anchor-tenant discounts for your own IX ----------
   Just as real IX operators (DE-CIX, AMS-IX, LINX, Equinix) bootstrap new fabrics by offering
   fee waivers or discounts to anchor eyeballs, CDNs, and peers, you can invite eligible ASNs
   directly onto S.myIx[x] at full price, 50% off, or free anchor ($0/mo + onboarding subsidy).
   Strict Tier 1 carriers only join bilaterally on a free anchor port once you reach Tier 1
   and only where they already operate a local POP. All state lives in optional fields m.disc
   and m.bl on S.myIx[x], keeping saves 100% vanilla-compatible. */
const MYIX_INV_TIERS=['full','half','free'];
const MYIX_INV_MUL={full:1,half:0.5,free:0};
const MYIX_INV_L={full:N_('myix_inv.full'),half:N_('myix_inv.half'),free:N_('myix_inv.free')};
const myIxDisc=(m,id)=>m&&m.disc&&typeof m.disc[id]==='number'?m.disc[id]:1;
const myIxIsBl=(m,id)=>!!(m&&Array.isArray(m.bl)&&m.bl.includes(id));
// Classic-mode monthly revenue of one owned IX, honouring per-member discounts & free anchors.
function myIxClassicRev(x){const m=S&&S.myIx&&S.myIx[x];if(!m)return 0;let s=0;for(const id of m.members)s+=Math.round(MYIX_FEE*myIxDisc(m,id));return s;}
// Anchor tenants (free-port giants or Tier 1s) accelerate organic member growth on your IX (up to 50% faster).
function myIxAnchorCount(x){const m=S&&S.myIx&&S.myIx[x];if(!m||!m.disc)return 0;let n=0;
  for(const id of m.members)if(m.disc[id]===0&&NET[id]&&(NET[id].type==='t1'||(NET[id].share||0)>=0.02))n++;return n;}
function myIxAnchorMul(x){return Math.max(0.5,1-0.15*myIxAnchorCount(x));}
// Eligible networks that can be invited to S.myIx[x].
function myIxInviteCands(x){const m=S&&S.myIx&&S.myIx[x];if(!m)return [];const c=ixCity(x),C=CITY[c];if(!C)return [];
  return NETS.filter(n=>{if(n.fed||merged(n.id)||m.members.includes(n.id)||txDark(n.id))return false;
    const strictT1=n.type==='t1'&&n.pol!=='selective';
    if(strictT1)return n.pops.includes(c);
    return n.pops.includes(c)||n.pops.some(p=>CITY[p]&&CITY[p].reg===C.reg);});}
// Upfront outreach / onboarding / cross-connect subsidy cost for inviting network n at tier.
function myIxInviteCost(x,n,tier){const sh=Math.max(0.002,netShare(n.id)||0.002),strictT1=n.type==='t1'&&n.pol!=='selective';
  if(tier==='full')return 5000;
  if(tier==='half')return Math.round(12000+sh*400000);
  return Math.round(25000+sh*1200000+(strictT1?150000:0));}
// Empty string if network n accepts an invite to x at tier; otherwise the reason they decline.
function myIxInviteWhy(x,n,tier){const m=S&&S.myIx&&S.myIx[x];if(!m)return tr('myix_inv.why_full');
  if(m.members.length>=myFab(x).max)return tr('myix_inv.why_full');
  if(txOn()&&txCust(n.id))return tr('myix_inv.why_cust');
  const strictT1=n.type==='t1'&&n.pol!=='selective';
  if(strictT1){
    if(S.mode!=='sandbox'&&!isTier1())return tr('myix_inv.why_t1_only');
    if(tier!=='free')return tr('myix_inv.why_t1_free');
    return '';}
  const riv=ixRiv(x),effMembers=m.members.length+myIxAnchorCount(x),smallRiv=riv&&effMembers<RIVIX_BIG_AT;
  const big=n.pol==='selective'||n.pol==='paid'||(n.share||0)>=RIVIX_BIG||n.type==='t1';
  if(tier==='full'){
    if(smallRiv&&big)return tr('myix_inv.why_need_disc');
    if(n.pol==='paid'||(n.share||0)>=0.03||n.type==='t1')return tr('myix_inv.why_need_disc');
    return '';}
  if(tier==='half'){
    if(n.pol==='paid'||(smallRiv&&((n.share||0)>=0.03||n.type==='t1')))return tr('myix_inv.why_need_free');
    return '';}
  return '';}
// Render per-member discount/bilateral badges + "Restore full price" control in My IX member rows.
function myIxMemberBadge(x,id){const m=S&&S.myIx&&S.myIx[x];if(!m)return '';
  const d=myIxDisc(m,id),bl=myIxIsBl(m,id);
  let out='';
  if(d===0)out+=` <span class="tag worth">${tr('myix_inv.tag_free')}</span>`;
  else if(d<1)out+=` <span class="tag open">${tr('myix_inv.tag_half')}</span>`;
  if(bl)out+=` <span class="tag st">${tr('myix_inv.tag_bl')}</span>`;
  return out;}
function myIxMemberCtl(x,id){const m=S&&S.myIx&&S.myIx[x];if(!m||myIxDisc(m,id)>=1)return '';
  return btn(tr('myix_inv.restore'),'myIxFullPrice',{city:x,net:id},'ghost sm');}
// Render collapsible "Invite networks" panel inside My IX section.
function myIxInviteHtml(x){const m=S&&S.myIx&&S.myIx[x];if(!m||m.members.length>=myFab(x).max)return '';
  const key='ixinv:'+x,open=pnOpen(key);
  const cands=myIxInviteCands(x).filter(n=>netKeep(n,false))
    .sort((a,b)=>(b.type==='t1'?0.001:0)+(netShare(b.id)||0)-((a.type==='t1'?0.001:0)+(netShare(a.id)||0)));
  let h=`<div style="margin-top:10px">${foldB(`${tr('myix_inv.title')} <small>${cands.length}</small>`,'panelFold',{k:key,o:open?0:1},open)}`;
  if(!open)return h+`</div>`;
  h+=`<p class="note" style="margin:6px 0">${tr('myix_inv.lead')}</p>`;
  if(!cands.length)return h+`<p class="empty">${tr('myix_inv.none')}</p></div>`;
  const show=cands.slice(0,pnN('ixinvl:'+x,cands.length,5));
  for(const n of show){
    const shPct=(netShare(n.id)*100).toFixed(netShare(n.id)<0.01?1:0);
    const btns=MYIX_INV_TIERS.map(t=>{
      const why=myIxInviteWhy(x,n,t),cost=myIxInviteCost(x,n,t),dis=!!why||S.cash<cost;
      const lab=`${tr(MYIX_INV_L[t])} · ${fmt$(cost)}`;
      return btn(lab,'myIxInvite',{city:x,net:n.id,tier:t},t==='free'?'pink sm':'sm',dis,why||'');
    }).join('');
    h+=`<div class="row">${logo(n)}<div class="grow"><div class="nm">${esc(n.name)}</div><div class="meta"><span class="tag ${n.type}">${TYPE_L[n.type]}</span> <span class="tag ${n.pol}">${npolL(n.pol)}</span> · ${shPct}%</div><div class="btns" style="margin-top:4px">${btns}</div></div></div>`;
  }
  h+=pnMore('ixinvl:'+x,cands.length,n=>trn('hud_and_panels.n_more_networks',n),5)+`</div>`;
  return h;}
