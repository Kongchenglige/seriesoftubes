const NET=Object.fromEntries(NETS.map(n=>[n.id,n])),NET_IDS=NETS.map(n=>n.id);
// Localized display names only. RouteScript, saved contracts and DNS labels use the canonical NET names.
const NET_ZH={
  ctc:'中国电信',cun:'中国联通',cmb:'中国移动',cgb:'中国广电',cer:'教育网 CERNET',csn:'中国科技网 CSTNET',
  cnt:'中信网络',gwb:'长城宽带',ctm:'澳门电讯 CTM',mtel:'澳门电讯 MTel',pcc:'电讯盈科国际 PCCW Global',
  hgc:'环球全域电讯 HGC',hkb:'香港宽频 HKBN',hkt:'香港电讯 HKT',cht:'中华电信',fet:'远传电信',
  abc:'阿里云（中国）',ali:'阿里云国际',tcs:'腾讯云（中国）',tgi:'腾讯云国际',hwc:'华为云（中国）',hwi:'华为云国际',
  dyc:'抖音集团 / 火山引擎',bdc:'字节跳动国际 / TikTok',byd:'百度',kua:'快手',
  lvl:'流明科技 Lumen',ntt:'日本电信电话 NTT Global',tly:'Arelion 国际骨干网',cog:'科根特 Cogent',
  tat:'塔塔通信',tng:'法国电信 Orange',dtk:'德国电信',skl:'意大利电信 Sparkle',att:'美国电话电报 AT&T',
  gnt:'GTT 国际通信',drz:'飓风电气 Hurricane Electric',sgt:'新加坡电信',vdp:'沃达丰',cmc:'康卡斯特',
  spc:'查特通信 Spectrum',vzn:'威瑞森 Verizon',tmo:'美国 T-Mobile',rtc:'俄罗斯电信',tsy:'澳洲电讯',
  kdi:'日本凯迪迪爱 KDDI',pld:'菲律宾长途电话 PLDT',jio:'信实 Jio',atl:'巴蒂电信 Airtel',vtl:'越南军队电信',
  stc:'沙特电信',teg:'埃及电信',ggl:'谷歌',nfx:'奈飞 Netflix',fbk:'Meta（脸书）',akm:'阿卡迈 Akamai',
  cfl:'Cloudflare 全球网络',amz:'亚马逊云科技 AWS',msf:'微软',slw:'Fastly 边缘云',ydx:'扬德克斯 Yandex',
  vkl:'俄罗斯社交网络 VK',ovh:'OVH 云',sca:'Scaleway 云',mlv:'美客多'
};
function netName(n){
  const x=typeof n==='string'?NET[n]:n;
  return LANG==='zh'&&!x.fed&&NET_ZH[x.id]||x.name;
}
/* Customer cones (#85): a network announces to its peers itself and everyone who buys transit from it, and their
   customers in turn. So a PNI or a session with a network reaches its whole cone, and peering with every Tier 1 brings
   their customers along. Built once at load: CONE[id] lists the network first, then its cone; CONE_S is the same as a
   Set, and DOWN[id] holds the cone without the network itself (empty for most). */
/* Who buys from whom follows the real networks' upstreams (bgp.he.net, CAIDA AS Rank, Oct 2026). Added in 2.0: Kyiv
   Superstar (Cogent, Tell-Ya), Ooh-redoo and Du-opoly (Ta-Ta, Tell-Ya), Safari-Comic (Cogent, Lumen, Sea-Comedy),
   PLDT (Not That, Ta-Ta), TIM-Tam (its sibling Sparkle), Floptus (its parent Singtel), Sky-High and
   Tele-Nor-Way (Tell-Ya, Lumen), Virgin Mediocre (Lumen, Not That), and the long tail (tailUp()). The rest stay
   islands because they are too: the content giants, the transit-free incumbents (Doitsche, Comcast, Reliance Jio, Bee-Tee),
   China and Korea, and Australia's big ISPs, which buy only from Australian carriers. Smaller Australians do sit in Tier 1
   cones: Kangaroo Courier buys from Cogent, Doodoo and Spin2wintel from Hocus Pocus (Not That, Tell-Ya), Lintel from
   Speedyloop (Tell-Ya). */
const CONE={},CONE_S={},DOWN={};
{const dn={};for(const n of NETS)for(const u of n.up||[])(dn[u]||(dn[u]=[])).push(n.id);
 for(const n of NETS){const s=new Set([n.id]),q=[n.id];while(q.length){for(const y of dn[q.pop()]||[])if(!s.has(y)){s.add(y);q.push(y);}}
   CONE[n.id]=[...s];CONE_S[n.id]=s;DOWN[n.id]=CONE[n.id].slice(1);}}
// ANC[id]: every network whose cone holds it, nearest upstream first (who brings it along, for the panels).
const ANC={};for(const n of NETS){const o=[],q=(n.up||[]).slice();while(q.length){const u=q.shift();if(o.includes(u)||!NETS.some(x=>x.id===u))continue;o.push(u);q.push(...(NETS.find(x=>x.id===u).up||[]));}ANC[n.id]=o;}
// The networks a PNI with each network reaches: its customer cone. CONE_RANK: where routing tries a peer's cone.
const PNI_NETS=CONE,CONE_RANK=2.5;
/* PNIs and IX ports are both peering (#298): traffic leaves at the nearest one, not over the ocean to a PNI. At the same
   distance the PNI goes first: an IX port counts as this much further away, far below any link's weight. */
const PNI_TIE=1e-3;
for(const X of XIX){X.members=NETS.filter(n=>Array.isArray(n.ix)&&n.ix.includes(X.id)||!n.tail&&(X.core?X.core.includes(n.id):(n.ix==='ALL'||Array.isArray(n.ix)&&n.ix.includes(X.c))&&hstr(n.id+'|'+X.id)%100<(n.ix==='ALL'?72:X.take*100))).map(n=>n.id);}
const NSH={}; {const t=NETS.reduce((a,n)=>a+n.share,0); NETS.forEach(n=>NSH[n.id]=n.share/t);}
// After Glitch leaves Korea, Seoul viewers watch half as much of it and the rest moves to everyone else.
const NSH_KRX={}; {const w=id=>NSH[id]*(id==='amz'?0.5:1),t=NETS.reduce((a,n)=>a+w(n.id),0); NETS.forEach(n=>NSH_KRX[n.id]=w(n.id)/t);}
const CN_W={
  dyc:.18,tcs:.18,abc:.12,ctc:.11,cmb:.10,cun:.07,hwc:.04,kua:.04,byd:.03,
  cgb:.005,cer:.003,csn:.002,gwb:.003,cnt:.002,
  msf:.03,akm:.03,amz:.02,cfl:.015,ali:.007,tgi:.006,hwi:.004,drz:.003
};
const RU_W={ydx:.24,vkl:.12,rtc:.14,ggl:.12,bdc:.08,akm:.05,cfl:.06,msf:.04,amz:.03,tly:.02,cog:.02,drz:.01};
const NSH_RU={}; {const t=Object.values(RU_W).reduce((a,b)=>a+b,0); for(const k in RU_W)NSH_RU[k]=RU_W[k]/t;}
const NSH_CN={}; {const t=Object.values(CN_W).reduce((a,b)=>a+b,0); for(const k in CN_W)NSH_CN[k]=CN_W[k]/t;}
const CN_BLOCKED=NETS.filter(n=>!CN_W[n.id]&&n.type==='cdn').map(netName);
const TYPE_L={t1:tr('common.tier_1'),t2:tr('common.tier_2'),cdn:tr('common.cdn_content'),eye:tr('common.eyeballs')};
const initials=n=>n.name.replace(/[^A-Za-z ]/g,'').split(' ').filter(Boolean).map(w=>w[0]).join('').slice(0,3).toUpperCase();

