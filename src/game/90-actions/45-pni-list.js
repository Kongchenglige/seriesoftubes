// The PNI list's filter, sort and folded groups (#175, #172): view state only, never saved.
Object.assign(ACT,{
  pniFilter:({f})=>{UI.pniF=['all','t','worth','pni'].includes(f)?f:'all';listReset('pni');renderPanel();},
  pniGrp:({g,o})=>{if(!PNI_GRP.includes(g))return;UI.pniOpen=UI.pniOpen||{};UI.pniOpen[g]=!!o;renderPanel();},
  pniSort:()=>{UI.pniSort=UI.pniSort==='az'?'worth':'az';renderPanel();},
  pniAutoPref:({v}={})=>{if(!S)return;const on=v!==undefined?v==='1'||v===true:!S.pniPref;
    if(on){S.pniPref=true;for(const p of S.pni)if(p.pref!=='low')p.pref='high';toast(tr('pni_list.auto_prefer_on_toast',{n:S.pni.filter(p=>p.pref==='high').length}),'good');}
    else{delete S.pniPref;for(const p of S.pni)if(p.pref==='high')p.pref='normal';toast(tr('pni_list.auto_prefer_off_toast'),'');}
    sfx('click');after();refreshSettings();},
});
