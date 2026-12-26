/* ================= REWIND CHECKPOINTS =================
   Keeps up to 8 monthly solvent snapshots per save slot (in memory + IndexedDB 'sot-rewind',
   never consuming localStorage quota), so on bankruptcy the player can rewind ~6 calendar months
   instead of losing the whole network. */
const REWIND={mem:new Map(),db:null,dbP:null};
function rewindDb(){
  if(RW_IN||typeof indexedDB!=='object'||!indexedDB)return Promise.resolve(null);
  if(REWIND.db)return Promise.resolve(REWIND.db);
  if(REWIND.dbP)return REWIND.dbP;
  return REWIND.dbP=new Promise(res=>{
    try{
      const r=indexedDB.open('sot-rewind',1);
      r.onupgradeneeded=()=>{try{if(!r.result.objectStoreNames.contains('slots'))r.result.createObjectStore('slots',{keyPath:'id'});}catch(e){}};
      r.onsuccess=()=>{REWIND.db=r.result;res(r.result);};
      r.onerror=()=>{REWIND.dbP=null;res(null);};
    }catch(e){REWIND.dbP=null;res(null);}
  });
}
function rewindIdbGet(id){
  return rewindDb().then(db=>!db?null:new Promise(res=>{
    try{const r=db.transaction('slots','readonly').objectStore('slots').get(id);r.onsuccess=()=>res(r.result||null);r.onerror=()=>res(null);}
    catch(e){res(null);}
  }));
}
function rewindIdbPut(id,snaps){
  rewindDb().then(db=>{
    if(!db)return;
    try{db.transaction('slots','readwrite').objectStore('slots').put({id,snaps:snaps.map(x=>({m:x.m,day:x.day,cash:x.cash,raw:x.raw}))});}catch(e){}
  });
}
function rewindIdbDel(id){
  rewindDb().then(db=>{
    if(!db)return;
    try{db.transaction('slots','readwrite').objectStore('slots').delete(id);}catch(e){}
  });
}
function rewindSnap(st,id){
  if(!st||st.lost||st.cash<-100000||st.mode==='puzzle'||!slotOkId(id))return;
  const m=monthIdx(st.day);
  let list=REWIND.mem.get(id);
  if(!list){list=[];REWIND.mem.set(id,list);}
  if(list.some(x=>x.m===m))return;
  const txt=JSON.stringify(packSave(st));
  const ent={m,day:st.day,cash:Math.round(st.cash),raw:txt};
  list.push(ent);
  list.sort((a,b)=>a.day-b.day);
  while(list.length>8)list.shift();
  if(txt.length>=GZ_BG&&gzOk()){
    gzip(txt).then(z=>{ent.raw=z;rewindIdbPut(id,list);},()=>rewindIdbPut(id,list));
  }else rewindIdbPut(id,list);
}
function rewindHydrate(id,st){
  if(!slotOkId(id))return;
  if(st&&!st.lost&&st.cash>=-100000&&st.mode!=='puzzle')rewindSnap(st,id);
  rewindIdbGet(id).then(stored=>{
    if(!stored||!Array.isArray(stored.snaps))return;
    const byM=new Map();
    for(const x of [...stored.snaps,...(REWIND.mem.get(id)||[])]){
      if(!x||typeof x.day!=='number'||typeof x.raw!=='string')continue;
      const m=Number.isInteger(x.m)?x.m:monthIdx(x.day);
      const cur=byM.get(m);
      if(!cur||x.day<cur.day)byM.set(m,{m,day:x.day,cash:Number.isFinite(x.cash)?x.cash:0,raw:x.raw});
    }
    const merged=[...byM.values()].sort((a,b)=>a.day-b.day).slice(-8);
    REWIND.mem.set(id,merged);
    rewindIdbPut(id,merged);
  });
}
function rewindPick(id,curDay){
  if(!slotOkId(id))return null;
  const list=(REWIND.mem.get(id)||[]).filter(x=>x&&x.day<curDay).sort((a,b)=>a.day-b.day);
  if(!list.length)return null;
  const wantM=monthIdx(curDay)-6;
  const sixMo=list.filter(x=>x.m<=wantM||x.day<=curDay-180);
  return {snap:sixMo.length?sixMo[sixMo.length-1]:list[0],isSixMo:sixMo.length>0};
}
function rewindDrop(id){
  if(!slotOkId(id))return;
  REWIND.mem.delete(id);
  rewindIdbDel(id);
}
Object.assign(ACT,{
  rewindLose:()=>{
    const lr=UI.loseRewind;
    if(!lr||!lr.pick||!lr.pick.snap)return;
    const apply=txt=>{
      let s0;
      try{s0=JSON.parse(txt);}catch(e){toast(tr('loop.your_saved_game_could_not_be'),'bad');return;}
      s0.lost=false;
      if(s0.fed&&typeof s0.fed==='object'&&Array.isArray(s0.fed.out))s0.fed.out=[];
      RW.job=null;RW.gen++;
      let nx;
      try{nx=migrate(s0);}catch(e){toast(tr('loop.your_saved_game_could_not_be'),'bad');return;}
      UI.loseRewind=null;
      const id=slotOkId(lr.id)?lr.id:slotRid();
      const kept=(lr.list||[]).filter(x=>x&&x.day<=nx.day).sort((a,b)=>a.day-b.day);
      REWIND.mem.set(id,kept);
      rewindIdbPut(id,kept);
      S=nx;UI.slot=id;ssSet(SLOT_SS,id);
      SLOT.sq[id]=0;SLOT.top[id]=0;delete SLOT.txt[id];SLOT.no.delete(id);
      slotClaim(id,true,()=>{});
      compute();
      gameResume();
      setSpeed(0);
      S.uiSpeed=0;
      renderAll();
      save(true);
      toast(tr('help.rewound_to_date',{date:dateStr(S.day),cash:fmt$(S.cash)}),'good');
      sfx('coin');
    };
    const raw=lr.pick.snap.raw;
    if(raw&&raw.startsWith(GZ))gunzip(raw).then(apply,()=>toast(tr('loop.your_saved_game_could_not_be'),'bad'));
    else apply(raw);
  },
});
