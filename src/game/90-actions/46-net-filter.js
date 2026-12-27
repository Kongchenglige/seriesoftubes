// Find a network at a POP (#199): view state only.
Object.assign(ACT,{
 netFind:({q})=>{UI.netQ=String(q??'').slice(0,40);pnSecReset();listReset('pni');renderPanel();},
 netOnly:()=>{UI.netOnly=!UI.netOnly;pnSecReset();listReset('pni');renderPanel();},
 netType:({t})=>{UI.netType=['t1','t2','cdn','eye'].includes(t)&&UI.netType!==t?t:'';pnSecReset();listReset('pni');renderPanel();},
 netPol:({p})=>{UI.netPol=['open','selective','paid','restrictive'].includes(p)&&UI.netPol!==p?p:'';pnSecReset();listReset('pni');renderPanel();},
 ixMemF:({f})=>{UI.ixMemF=['all','elig','on'].includes(f)?f:'all';renderPanel();},
 netClear:()=>{UI.netQ='';UI.netOnly=false;UI.netType='';UI.netPol='';UI.ixMemF='all';pnSecReset();listReset('pni');renderPanel();},
});
