/* ---------- traceroute and looking glass ---------- */
const slug=t=>String(t).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'x';
// The three ways a customer's circuit can be routed (RT in 90-sites-and-service.js), applied to the trace: follow the metrics,
// lowest latency, or the quietest links (one path; a scenic circuit may share the load between two).
const TR_MODES=['normal','fast','scenic'];
const trUtil=l=>{const c=capOf(l);return c>0?Math.max(0,((R.load&&R.load[l.id])||0)/c):0;};
// bh: a cut-off POP whose backhaul through orbit (R.pie.bh, as compute() routed it) the trace may take: only to or from that POP.
function trPaths(src,mode,bh,ip=false){
  const pops=Object.keys(S.pops).filter(popUp),rem=remoteCities(),cities=pops.concat(rem),si=CIDX[src],
    adj=new Array(CITIES.length),by={},EA=[],rules=ip&&teRules();
  for(const c of cities)adj[CIDX[c]]=[];
  const add=e=>{adj[e.ai].push([e.bi,e]);adj[e.bi].push([e.ai,e]);};
  // Use compute's city pairs and IGP metrics. Show a physical link that fills first on the chosen pair.
  for(const l of lpHops()){if(linkDown(l)||(ip&&l.l2Only)||!adj[CIDX[l.a]]||!adj[CIDX[l.b]])continue;
    const k=edgeKey(l);(by[k]||(by[k]=[])).push(l);}
  for(const k in by){
    const links=by[k],q=links.some(l=>l.met!==undefined)?pairLead(links,k):null,
      metric=(q?q.w:Math.min(...links.map(l=>linkW(l,k))))*(rules&&rules.avoid.has(k)?60:1);
    let l=links[0],best=Infinity,cap=0;
    for(const x of links){cap+=capOf(x);
      const w=(mode==='fast'?linkLat(x)+0.05:mode==='scenic'?metric*(1+10*trUtil(x)):metric)
        +(x.standby||q&&!q.first.includes(x)?1e-6:0);
      if(w<best){l=x;best=w;}}
    const e={a:l.a,b:l.b,ai:CIDX[l.a],bi:CIDX[l.b],l,links,cap,w:ip&&mode==='normal'?metric:best};
    EA.push(e);add(e);
  }
  const B=trBh(bh);if(B){const l={id:'pie:bh:'+B.city,a:B.city,b:B.land,bh:B};
    add({ai:CIDX[l.a],bi:CIDX[l.b],l,cap:B.cap,w:PIE_BH_W});}
  const dist={[src]:0},paths=[],raw=!ip||!cnCity(src)?dijkstra(adj,si,e=>e.w):null;
  const {IGWS,down}=ip?cnIpAnchors(pops,EA):{},plan=ip&&cnIpSearch(adj,IGWS,e=>e.w,v=>down.has(v));
  for(const c of cities){if(c===src)continue;const i=CIDX[c];
    if(ip&&(CN_MAINLAND[si]||CN_MAINLAND[i])){
      if(down.has(si)||down.has(i))continue;
      const r=plan.route(si,i);if(r.path){dist[c]=r.d;paths[i]=r.path;}
    }else if(raw.D[i]<Infinity)dist[c]=raw.D[i];}
  const path=dst=>{if(dist[dst]===undefined)return null;if(dst===src)return [];
    const i=CIDX[dst],walk=paths[i]||walkI(raw.P,si,i).path.reverse();let u=si;
    return walk.map(e=>{const from=CITIES[u].id;u=e.ai===u?e.bi:e.ai;return {l:e.l,from,to:CITIES[u].id};});};
  // Any live premium wave gives the pair its lower loss.
  const premium=h=>by[edgeKey(h.l)]?.some(l=>l.premium);
  return {dist,path,premium};
}
function trExits(net){const day=S.day,ev=S.ev,leak=ev.leak&&ev.leak.until>day?ev.leak.net:null,out=[];
  for(const x of S.caches)if(x.net===net&&cacheOkAt(NET[net],x.city)&&popUp(x.city)&&!siteDown(x.city,x.site||'a'))out.push({k:'c',rank:0,city:x.city,pref:'normal',lab:tr('common.name_cache',{name:cacheName(net)}),used:R.useCache[x.id]||0,cap:cacheG(x)});
  // A peer's customer cone (#85): one AS hop more, so tried after direct peering and before transit, as in compute().
  for(const p of S.pni)if(CONE_S[p.net].has(net)&&pniOn(p)&&txPniUse(p)&&popUp(p.city)&&liveN(p.city,p.site,p.n))out.push({k:'p',rank:p.net===net?2:CONE_RANK,via:p.net===net?null:p.net,city:p.city,pref:p.pref||'normal',lab:tr('common.pni_with_net',{net:netName(p.net)}),used:R.usePni[p.id]||0,cap:liveCap(pniG(p),p.city,p.site,p.n)});
  for(const c in S.ixp){const ses=ixSessions(c),via=ses.has(net)?null:ANC[net].find(u=>ses.has(u))||null;if((ses.has(net)||via)&&(popUp(ixCity(c))||remoteCities().includes(ixCity(c)))&&!(ev.ixdown&&ev.ixdown[c]>day))out.push({k:'ix',rank:via?CONE_RANK:2,via,city:ixCity(c),id:c,pref:(S.ixPref&&S.ixPref[c])||'normal',lab:tr('common.ix_peering',{ix:ixName(c)}),used:R.useIx[c]||0,cap:ixCap(c)});}
  for(const t of S.transit)if(popUp(t.city)&&!(t.down>day)&&liveN(t.city,t.site,t.n)&&net!==leak&&!((ev.depeer>day||scnRule('spat'))&&t.net==='cog'&&net==='ggl'))out.push({k:'t',rank:3,city:t.city,pref:t.pref||'normal',carry:!!t.carry,lab:tr('traceroute.name_transit',{name:netName(t.net)}),tnet:t.net,prem:premOn(t),used:R.useT[t.id]||0,cap:liveCap(PORT[t.tier].g,t.city,t.site,t.n)});
  fedTrExits(net,out);
  if(txOn())txTrExits(net,out);
  return out;}
// coneChain(peer,net): [peer, …, net], the shortest walk down customer links (the network's up lists, read backwards).
function coneChain(top,id){const prev={[id]:null},q=[id];while(q.length){const x=q.shift();if(x===top)break;for(const u of NET[x].up||[])if(NET[u]&&!(u in prev)){prev[u]=x;q.push(u);}}
  if(!(top in prev))return [top,id];const out=[];for(let x=top;x!==null;x=prev[x])out.push(x);return out;}
// The backhaul of cut-off POP c, if it has one today.
const trBh=c=>c&&R&&R.pie&&R.pie.bh?R.pie.bh.find(b=>b.city===c&&b.cap>0)||null:null;
function traceroute(src,to,mode){mode=TR_MODES.includes(mode)?mode:'normal';const bh=trBh(src)?src:to.city&&trBh(to.city)?to.city:null,P=trPaths(src,mode,bh,!!to.net),me=slug(S.name)+'.net',lines=[],ip=(a,b)=>`100.64.${a%250}.${b%250}`;let rtt=0.3,n=1;
  const hop=(host,addr,extra,note)=>{rtt+=extra;lines.push(`${String(n++).padStart(2)}  ${host} (${addr})  ${rtt.toFixed(1)} ms${note?'   ← '+note:''}`);};
  hop(`lo0.cr1.${src}.${me}`,ip(hstr(src),1),0,tr('traceroute.city_your_router',{city:cityName(src)}));
  // Through orbit: up at one dish, across space with lasers, down at the other, each hop's round trip as compute() priced it.
  const walk=path=>{for(const h of path){const l=h.l;if(l.bh){const b=l.bh,cr=CRUSTS[b.cr],e={bh:{city:b.city,land:b.land,cr:b.cr,las:b.las,km:b.km}};
      for(const x of pieBhHops(e,h.from===b.city)){const ms=x.ms*2+0.05;if(x.k==='up')hop(`dish.${x.city}.${me}`,ip(hstr(x.city),5),ms,tr('traceroute.sky_up',{city:cityName(x.city),crust:tr(cr.n)}));
        else if(x.k==='las')hop(`laser.${b.cr}.${me}`,`10.255.${hstr(b.cr)%250}.${(x.km|0)%250}`,ms,tr('traceroute.sky_laser',{km:Math.round(x.km).toLocaleString()}));
        else hop(`dish.${x.city}.${me}`,ip(hstr(x.city),6),ms,tr('traceroute.sky_down',{city:cityName(x.city)}));}continue;}
    const lat=linkLat(l)*2+0.15;hop(`ae${1+hstr(l.id)%9}.cr1.${h.to}.${me}`,ip(hstr(h.to),2),lat,`${cityName(h.to)} · ${l.kind==='df'?tr('common.own_dark_fiber'):l.kind==='spec'?tr('spectrum.rented_from',{host:WAVECO[l.host]}):l.kind==='vxc'?tr('common.fabric_circuit'):l.kind==='lp'?tr('optical_grid.express_wave'):l.cable?CAB[l.cable].name:tr('common.terrestrial_wave')} · ${capName(l)}`);}};
  if(to.city){const path=P.path(to.city);lines.unshift(`traceroute to ${to.city}.${me} (${cityName(to.city)}), 30 hops max`);if(!path){lines.push(' 2  * * *   ← '+tr('traceroute.no_working_path_between_these_pops'));return {text:lines.join('\n'),why:tr('traceroute.no_path_every_route_between_these')};}walk(path);const bw=trBhWhy(bh,path);return {text:lines.join('\n'),why:bw+(S.te&&S.te.on?trn('traceroute.internal_path_over_n_link_chosen',path.length):trn('traceroute.internal_path_over_n_link_chosen_8620',path.length))};}
  const N=NET[to.net],ex=trExits(to.net).filter(e=>P.dist[e.city]!==undefined);
  lines.unshift(`traceroute to www.${slug(N.name)}.example (${netName(N)}, AS${N.asn}) from ${cityName(src)}, 30 hops max`);
  if(!ex.length){lines.push(' 2  * * *\n 3  * * *   ← '+tr('traceroute.n_network_unreachable'));return {text:lines.join('\n'),why:tr('traceroute.nothing_on_your_network_reaches_net',{net:netName(N),city:cityName(src)}),asPath:null};}
  // As in compute(): a carrier's own port (or its customers' carrier) goes before other transit, at this POP or anywhere when it
  // carries, except from a POP with a Prefer-marked transit port, where Prefer keeps the say.
  const hiHere=S.transit.some(t=>t.city===src&&t.pref==='high'&&popUp(t.city)&&!(t.down>S.day)&&liveN(t.city,t.site,t.n)),dtier=e=>hiHere||e.k!=='t'||e.pref==='low'?0:directTier(e.tnet,N.id);
  const rk=e=>{const r=e.pref==='low'?4:e.rank,t=dtier(e);return t&&(e.carry||e.city===src)?Math.min(r,DIRECT_RANK[t][e.carry?0:1]):r;};
  ex.sort((a,b)=>rk(a)-rk(b)||(a.pref==='high'?0:1)-(b.pref==='high'?0:1)||P.dist[a.city]+(a.k==='ix'?PNI_TIE:0)-P.dist[b.city]-(b.k==='ix'?PNI_TIE:0));
  const e=ex.find(x=>x.used<x.cap*0.999)||ex[0],ep=P.path(e.city);walk(ep);
  const direct=e.k==='t'&&rk(e)<3?' '+(dtier(e)===1?tr('traceroute.the_carrier_s_own_port_beats_other',{net:netName(N)}):tr('traceroute.net_buys_transit_from_carrier_so_that',{net:netName(N),carrier:netName(e.tnet)})):'';
  let asPath=[S.asn];
  if(e.k==='t'){const T=NET[e.tnet];asPath.push(T.asn);hop(`be-${S.asn}.${e.city}.${slug(T.name)}.net`,`203.0.113.${hstr(e.city)%250}`,0.4,tr('traceroute.hand_off_to_net',{net:netName(T)}));
    if(T.id!==N.id){const NP0=trPops(N),NP1=(NP0&&NP0.length?NP0:[e.city]).filter(c=>(!isNoTransit(c)||c===e.city||N.cc==='KP')&&(N.cn||!cnCity(e.city)||!cnCity(c))),
        tArm={ctc:'ctg',cun:'cug',cmb:'cmi'}[T.id],tPops=tArm&&NET[tArm]?(T.pops||[]).concat(NET[tArm].pops||[]):T.pops,
        meet=tPops?NP1.filter(c=>tPops.includes(c)):[],big=!meet.length&&cnCity(e.city)&&!N.cn?NP1.filter(c=>BIGC.includes(c)):[],
        cand=meet.length?meet:big.length?big:NP1.length?NP1:(NP0&&NP0.length?NP0:[e.city]),
        far=cand.reduce((a,c)=>kmBetween(e.city,c)<kmBetween(e.city,a)?c:a,cand[0]);
      const sub=CITY[far]?isSub(e.city,far):false,cabs=CITY[far]?cablesFor(e.city,far):[],
        hopMs=CITY[far]&&far!==e.city?(cabs.length?Math.min(...cabs.map(c=>linkLat({kind:'wave',a:e.city,b:far,km:c.km,sub:true,cable:c.cid}))):linkLat({kind:'wave',a:e.city,b:far,km:sub?Math.round(kmBetween(e.city,far)*1.25):landKm(e.city,far),sub})):0;
      hop(`ae-2.core.${far}.${slug(T.name)}.net`,`203.0.113.${(hstr(far)+7)%250}`,hopMs*2+0.3,CITY[far]?tr('traceroute.net_carries_it_to_city',{net:netName(T),city:cityName(far)}):'');
      hop(`${slug(N.name)}-peer.${far}.${slug(T.name)}.net`,`198.51.100.${hstr(N.id)%250}`,0.4,tr('traceroute.net_hands_it_to_to',{net:netName(T),to:netName(N)}));}}
  else if(e.k==='ix'){hop(`${slug(ixName(e.city))}.peering.${e.city}`,`185.0.${hstr(e.city)%250}.${hstr(N.id)%250}`,0.3,tr('traceroute.across_the_ix_switch',{ix:ixName(e.city)}));}
  else if(e.k==='p'){hop(`pni-${slug(NET[e.via||N.id].name)}.${e.city}.${me}`,ip(hstr(N.id),3),0.2,tr('traceroute.private_cross_connect'));}
  // Down the cone one customer at a time: the shortest chain of upstreams from the peer to the network, each AS on the path.
  if(e.via){const ch=coneChain(e.via,N.id);for(let i=0;i<ch.length-1;i++){const V=NET[ch[i]],C=NET[ch[i+1]];asPath.push(V.asn);hop(`${slug(C.name)}-cust.${e.city}.${slug(V.name)}.net`,`198.51.100.${(hstr(V.id)+3)%250}`,1.2,tr('traceroute.net_hands_it_to_its_customer',{net:netName(V),to:netName(C)}));}}
  else if(e.k==='c'){hop(`cache-${slug(N.name)}.${e.city}.${me}`,ip(hstr(N.id),4),0.1,tr('traceroute.embedded_cache_in_your_rack'));}
  asPath.push(N.asn);if(e.k!=='c')hop(`www.${slug(N.name)}.example`,`198.51.100.${(hstr(N.id)+1)%250}`,0.5+(e.k==='t'?1:0.2),`${netName(N)}`);
  const order=e.tc?(e.via?tr('traceroute.a_transit_customer_s_customers_come'):tr('traceroute.a_transit_customer_s_port_beats')):e.via?tr('traceroute.a_peer_s_customers_come_after'):{c:tr('traceroute.caches_beat_pnis'),p:tr('traceroute.pnis_beat_ix_peering'),ix:tr('traceroute.ix_peering_beats_transit'),t:tr('traceroute.transit_is_the_last_resort')}[e.k];
  const carrier=e.k==='p'?e.via||N.id:e.tnet,strict=S.ev.gfw>S.day;
  let loss=gfwLoss(e.prem||e.k==='p'&&!e.tc&&NET[carrier].cn,strict,carrier);
  if(ep.some(P.premium))loss=Math.min(loss,gfwLoss(true,strict));
  const cn=gfwCrosses(cnCity(src),cnCity(e.city),!!N.cn,e.k==='t',ep.some(h=>cnCity(h.from)!==cnCity(h.to)))?' '+tr('traceroute.crossing_the_great_firewall_here',{p:Math.round(loss*1000)/10}):'';
  return {text:lines.join('\n'),why:`${trBhWhy(bh,ep)}${tr('traceroute.exit_exit_in_city',{exit:e.lab,city:cityName(e.city)})} ${tr('traceroute.rule_and_closer_exits_win_ties',{rule:order[0].toUpperCase()+order.slice(1)})}${e.pref!=='normal'&&!e.tc?tr('traceroute.this_one_is_set_to_mode',{mode:e.pref==='high'?tr('common.prefer'):tr('common.backup_only')}):''}.${direct}${e.used>=e.cap*0.999?' '+tr('traceroute.it_is_full_so_some_traffic'):''}${cn}`,asPath};}
// A note when the trace rode a cut-off POP's backhaul: why, and what orbit adds.
function trBhWhy(c,path){const b=trBh(c);return b&&path&&path.some(h=>h.l.bh)?tr('traceroute.bh_why',{city:cityName(c),dish:cityName(b.land),ms:pieMs(2*b.ms)})+' ':'';}
// A circuit riding orbit (R.pie.flows, kind 'c'): its hops as compute() routed them, fiber legs, up, across space and down.
const trSkyList=()=>R&&R.pie&&R.pie.flows?R.pie.flows.filter(f=>f.k==='c'&&f.hops&&f.hops.some(h=>h.k==='las')):[];
function trSky(id){const f=trSkyList().find(x=>x.id===id),b=f&&S.biz.find(x=>x.id===id);if(!f||!b)return null;const me=slug(S.name)+'.net',lines=[],ip=(a,c)=>`100.64.${a%250}.${c%250}`;let rtt=0.3,n=1;
  const hop=(host,addr,ms,note)=>{rtt+=ms;lines.push(`${String(n++).padStart(2)}  ${host} (${addr})  ${rtt.toFixed(1)} ms${note?'   ← '+note:''}`);};
  lines.push(`traceroute to ${f.b}.${me} (${cityName(f.b)}) for ${b.name}, 30 hops max`);
  hop(`lo0.cr1.${f.a}.${me}`,ip(hstr(f.a),1),0,tr('traceroute.city_your_router',{city:cityName(f.a)}));
  // Round trip, as for the fiber hops: twice the one-way latency.
  for(const h of f.hops){const ms=h.ms*2+0.05,cr=h.cr&&CRUSTS[h.cr]?CRUSTS[h.cr]:null;
    if(h.k==='f')hop(`ae1.cr1.${h.city}.${me}`,ip(hstr(h.city),2),ms,cityName(h.city));
    else if(h.k==='up')hop(`dish.${h.city}.${me}`,ip(hstr(h.city),5),ms,tr('traceroute.sky_up',{city:cityName(h.city),crust:cr?tr(cr.n):''}));
    else if(h.k==='las')hop(`laser.${h.cr||'sky'}.${me}`,`10.255.${hstr(h.cr||'x')%250}.${(h.km|0)%250}`,ms,tr('traceroute.sky_laser',{km:Math.round(h.km).toLocaleString()}));
    else hop(`dish.${h.city}.${me}`,ip(hstr(h.city),6),ms,tr('traceroute.sky_down',{city:cityName(h.city)}));}
  const fm=pieFiberMs(f);
  return {text:lines.join('\n'),why:isFinite(fm)?tr('traceroute.sky_why',{o:pieMs(f.ms||0),f:pieMs(fm)}):tr('traceroute.sky_why_nofiber',{o:pieMs(f.ms||0)}),asPath:null};}
function traceModal(src,to,mode){const pops=Object.keys(S.pops).sort((a,b)=>cityName(a).localeCompare(cityName(b)));src=src&&S.pops[src]?src:UI.trFrom&&S.pops[UI.trFrom]?UI.trFrom:S.home&&S.pops[S.home]?S.home:pops[0];
  const nets=NETS.slice().sort((a,b)=>b.share-a.share),t=to||UI.trTo||'net:ggl';UI.trFrom=src;UI.trTo=t;mode=TR_MODES.includes(mode)?mode:UI.trMode||'normal';UI.trMode=mode;
  const sky=trSkyList(),r=(t.startsWith('sky:')&&trSky(t.slice(4)))||(t.startsWith('net:')||t.startsWith('sky:')?traceroute(src,{net:t.startsWith('net:')?t.slice(4):'ggl'},mode):traceroute(src,{city:t.slice(5)},mode));
  openModal(`<div style="display:flex;align-items:center"><div><div class="eyebrow">${tr('common.looking_glass')}</div><h2 style="font-size:26px">${tr('common.traceroute')}</h2></div><button class="x" data-act="closeModal" aria-label="${tr('common.close')}">×</button></div>
  <div class="trsel"><label>${tr('common.from')} <select id="trFrom">${pops.map(c=>`<option value="${c}"${c===src?' selected':''}>${esc(cityName(c))}</option>`).join('')}</select></label>
  <label>${tr('common.to')} <select id="trTo"><optgroup label="${tr('common.networks')}">${nets.map(n=>`<option value="net:${n.id}"${t==='net:'+n.id?' selected':''}>${fedBot(n)}${esc(netName(n))} (AS${n.asn})</option>`).join('')}</optgroup><optgroup label="${tr('common.your_pops')}">${pops.filter(c=>c!==src).map(c=>`<option value="city:${c}"${t==='city:'+c?' selected':''}>${esc(cityName(c))}</option>`).join('')}</optgroup>${sky.length?`<optgroup label="${tr('traceroute.circuits_through_orbit')}">${sky.map(f=>{const b=S.biz.find(x=>x.id===f.id);return `<option value="sky:${esc(f.id)}"${t==='sky:'+f.id?' selected':''}>🛰️ ${esc(b?b.name:f.id)}</option>`;}).join('')}</optgroup>`:''}</select></label>${btn(tr('common.run'),'traceRun',{},'pink sm')}</div>
  <div class="btns"><span class="meta" style="align-self:center">${tr('common.route_4a2e')}</span>${TR_MODES.map(m=>segB(RT[m],'traceMode',{m},mode===m)).join('')}</div>
  ${mode!=='normal'?`<p class="note">${tr('traceroute.your_traffic_follows_the_metrics_this',{mode:RT[mode]})}</p>`:''}<pre class="term">${esc(r.text)}</pre>${r.asPath?`<p class="meta">${tr('traceroute.as_path_path',{path:r.asPath.map(a=>'AS'+a).join(' → ')})}</p>`:''}<p class="note">${esc(r.why)}</p>
  <div class="btns">${btn(tr('common.copy'),'traceCopy',{},'ghost sm')}</div>`);UI.trText=r.text;}

