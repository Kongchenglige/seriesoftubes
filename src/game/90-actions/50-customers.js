function bizDroppable(b){return !(BIZ_T[b.type].event&&S.day>=b.start)&&!b.scripted;}
function bizCityFib(c){
  const units=new Set();
  for(const l of S.links)if(l.kind!=='vxc'&&(l.a===c||l.b===c))for(const u of linkUnits(l))units.add(u);
  const byId=linkIds();
  return b=>{if(!BIZ_T[b.type].fiber||!bizDroppable(b))return false;
    if(bCities(b).includes(c))return true;
    const l=b.link&&byId.get(b.link);return !!l&&linkUnits(l).some(u=>units.has(u));};
}
Object.assign(ACT,{
 // List spare capacity with a capacity broker (#203): w waves and p spare pairs, sold as the route's market wants.
 listFiber:({id,w,p})=>{const l=S.links.find(x=>x.id===id);if(!l||l.kind!=='df'||l.ready>S.day||osEnd(l))return;w=Math.max(0,Math.min(freeCh(l)-((l.list&&l.list.w)||0),w|0));p=l.own?Math.max(0,Math.min((pairFree(l)?1:0)-((l.list&&l.list.p)||0),p|0)):0;
   if(!w&&!p){toast(tr('customers.nothing_spare_to_sell_on_this'),'bad');sfx('err');return;}const L=l.list||(l.list={w:0,p:0});L.w+=w;L.p+=p;if(w)L.hw=(L.hw||0)+w;if(p)L.hp=(L.hp||0)+p;
   toast(tr('broker.listed',{a:cityName(l.a),b:cityName(l.b)}),'good');sfx('click');after();},
 unlistFiber:({id})=>{const l=S.links.find(x=>x.id===id);if(!l||!l.list)return;delete l.list;sfx('click');after();},
 accept:({id,auto=false})=>{const o=S.offers.find(x=>x.id===id);if(!o)return;const customer=auto?autoOffer(o):offerCustomer(o);if(!customer)return;if(!bHas(o)){toast(tr('customers.you_need_a_pop_in_every'),'bad');return;}
   // Lifeline (#556): a deal at a POP cut off from home would get nothing from day one. It waits for the path back.
   if(offerCut(o)){toast(tr('customers.lifeline_reconnect_first'),'bad');sfx('err');return;}
   if(o.type==='wwave'){const l=S.links.find(x=>x.id===o.link);if(!l||freeCh(l)<o.slots){toast(tr('customers.not_enough_free_channels_on_that'),'bad');return;}}
   if(BIZ_T[o.type].event&&S.day>=o.start){toast(tr('customers.too_late_the_event_has_already'),'bad');return;}
   // A carrier renting more alien waves on a fiber it already rents grows its contract, like a real order for extra waves,
   // instead of a new customer for every few waves (a big fiber business otherwise fills the save with tiny contracts).
   const more=o.type==='wwave'&&S.biz.find(b=>b.type==='wwave'&&b.link===o.link&&b.name===o.name);
   if(more){const l=S.links.find(x=>x.id===o.link);S.offers=S.offers.filter(x=>x!==o);more.slots=(more.slots||0)+(o.slots||0);more.rate+=o.rate;if(l)more.what=wwWhat(l,more.slots);
     floater(CITY[o.city].x,CITY[o.city].y-30,tr('common.signed'),'#16A866');sfx('coin');after();return;}
   // The shark's commission: one month of what the deal pays, on signing. As at the desk, only while the cash covers it:
   // a huge deal signed by hand otherwise took the company under that evening (#571).
   const com=o.by==='shark'?Math.round(bizMo(customer)):0;
   if(com>0&&S.cash<com){toast(tr('sales.commission_no_cash',{cost:fmt$(com)}),'bad');sfx('err');return;}
   // A transit customer's port goes on your router, or the request waits (49-transit-sales.js).
   if(!txPortTake(o,customer,auto))return;
   S.offers=S.offers.filter(x=>x!==o);txAnswer(o,true);if(o.mk)customer.mk=o.mk;if(o.by)customer.by=o.by;S.biz.push(clSign(customer));
   if(com>0){S.cash-=com;toast(tr('sales.commission',{name:esc(bizName(o)),cost:fmt$(com)}),'');}
   floater(CITY[o.city].x,CITY[o.city].y-30,tr('common.signed'),'#16A866');sfx('coin');after();},
 decline:({id})=>{const o=S.offers.find(x=>x.id===id);if(salesOverride(o)){after();return;}txAnswer(o,false);S.offers=S.offers.filter(x=>x.id!==id);after();},
 dropBiz:({id})=>{const b0=S.biz.find(x=>x.id===id);if(!b0)return;if(BIZ_T[b0.type].event&&S.day>=b0.start){toast(tr('customers.the_event_is_already_running_the'),'bad');sfx('err');return;}if(UI.confirm!==id){UI.confirm=id;renderPanel();return;}S.biz=S.biz.filter(b=>b.id!==id);UI.confirm=null;after();},
 dropBizBulk:({scope,city='',type='',f=''})=>{if(!S)return;
   const c=isCity(city)?city:'';
   let pred=null;
   if(scope==='fiber')pred=c?bizCityFib(c):b=>BIZ_T[b.type].fiber&&bizDroppable(b);
   else if(scope==='filtered')pred=b=>bizDroppable(b)&&(!f||b.mood<60)&&(!c||bCities(b).includes(c))&&(!type||(type==='fiber'?BIZ_T[b.type].fiber:b.type===type));
   else return;
   const hit=S.biz.filter(pred);if(!hit.length)return;
   const key='dbb:'+scope+':'+c+':'+type+':'+f;
   if(UI.confirm!==key){UI.confirm=key;renderPanel();if($('dash')&&!$('dash').hidden)renderDash();return;}
   const dropSet=new Set(hit);S.biz=S.biz.filter(b=>!dropSet.has(b));UI.confirm=null;
   toast(trn('customers.bulk_dropped',hit.length),'good');sfx('click');after();if($('dash')&&!$('dash').hidden)renderDash();},
});
/* The renewal haggle (#178, 75-customer-lifecycle.js): match their price, meet halfway (they take it about two times
   in three), or let them go. */
function clHagOf(id){const b=S.biz.find(x=>x.id===id);return b&&b.hag?b:null;}
Object.assign(ACT,{
  renewMatch:({id})=>{const b=clHagOf(id);if(!b)return;txHagMood(b,b.hag.rate);clRenew(b,b.hag.rate);clNote('ren');toast(tr('lifecycle.matched',{name:esc(bizName(b))}),'good');sfx('coin');after();},
  renewMeet:({id})=>{const b=clHagOf(id);if(!b)return;const mid=clMid(b);
    if(clR(b,'meet')<salesMeet()){txHagMood(b,mid);clRenew(b,mid);clNote('ren');toast(tr('lifecycle.meet_yes',{name:esc(bizName(b)),price:fmt$(clBill(b,b.rate))}),'good');sfx('coin');}
    else{clGone(b,'cheap');toast(tr('lifecycle.meet_no',{name:esc(bizName(b))}),'bad');sfx('err');}after();},
  renewLet:({id})=>{const b=clHagOf(id);if(!b)return;clGone(b,'cheap');toast(tr('lifecycle.let_go',{name:esc(bizName(b))}),'');after();},
  bizThrottle:({id})=>{const b=S.biz.find(x=>x.id===id);if(!b)return;const T=BIZ_T[b.type];if(T.event||T.fiber||T.cap||T.cloud)return;
    if(b.cap){delete b.cap;toast(tr('customers.throttle_off_msg',{name:esc(bizName(b))}),'good');}
    else{b.cap=0.5;toast(tr('customers.throttle_on_msg',{name:esc(bizName(b))}),'warn');}
    sfx('click');after();},
  bizReprice:({id,mul})=>{const b=S.biz.find(x=>x.id===id);if(!b)return;const T=BIZ_T[b.type];if(T.event||T.fiber||T.cap||T.gov||T.cloud||b.scripted)return;
    const m=+mul;if(!Number.isFinite(m)||m<0||m>100)return;
    if(m>1&&b.rpDay!==undefined&&S.day-b.rpDay<30){toast(tr('customers.reprice_cool',{n:30-(S.day-b.rpDay)}),'bad');sfx('err');return;}
    const base=b.rate>0?b.rate:Math.max(1,Math.round(clFair(b)||T.rate||10));
    const want=m===0?0:Math.max(1,Math.round(base*m));
    const res=bizRepriceEval(b,want);
    if(res.how==='drop'){b.rate=res.rate;delete b.cap;delete b.hag;b.mood=Math.min(100,b.mood+15);b.rpDay=S.day;
      toast(tr('customers.reprice_drop',{name:esc(bizName(b)),price:fmt$(bizMo(b))}),'good');sfx('coin');}
    else if(res.ok){b.rate=res.rate;delete b.cap;delete b.hag;b.rpDay=S.day;b.mood=Math.max(20,b.mood-(res.how==='mid'?15:Math.min(35,Math.round((m-1)*18))));
      toast(tr(res.how==='mid'?N_('customers.reprice_mid'):N_('customers.reprice_yes'),{name:esc(bizName(b)),price:fmt$(bizMo(b))}),'good');sfx('coin');}
    else{clGone(b,'price');toast(tr('customers.reprice_walk',{name:esc(bizName(b))}),'bad');sfx('err');}
    after();},
});
