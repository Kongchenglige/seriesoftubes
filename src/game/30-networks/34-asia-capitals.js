// The carriers that sell transit in the cities of 48-cities-asia.js (W3): each country's priced incumbent,
// or where its home networks sell no transit, Hurricane Electric, which sells to anyone anywhere. One carrier per line.
for(const [n,cs] of Object.entries({
 atl:['amd','ccu'],
 cht:['tao','tnn'],
 drz:['bdj','bdo','bth','djb','dps','jog','mea','pdg','pku','plm','ptk','sem','sng','sub','tkg','upg'],
 kdi:['cts','kij','ngo','oka','sdi'],
 kzt:['alm'],
 mpt:['mal','rgn'],
 ptc:['lhe'],
 tmy:['kch','pen'],
 vtl:['dad'],
}))NETS.find(x=>x.id===n).pops.push(...cs);

// Mainland backbones, the Greater Bay Area and content ASes. International cloud ASes have their own routes.
NETS.push(
 {id:'cgb',name:'China Broadnet',asn:7641,type:'eye',cc:'CN',cn:true,pol:'selective',minIx:6,minPni:20,share:.005,up:['cmb','ctc'],col:'#D13B26',pops:['pek','sha','gzh','szx','hgh','nkg','wuh','ctu','ckg','xiy','cgo','jin','csx','she','hrb','gya','zhy','zjk'],ix:['sha','cgo','hgh','szx','zhy'],blurb:tr('networks.china_broadnet')},
 {id:'cer',name:'CERNET',asn:4538,type:'t2',cc:'CN',cn:true,pol:'selective',minIx:2,minPni:8,share:.003,price:26,sellCnOnly:true,col:'#183C91',pops:['pek','sha','gzh','cgo','nkg','wuh','xiy','hgh','ctu','ckg','she','lhw','kmg','nng','szx','qdo','tsn','hfe','csx','hrb','jin','xmn','hkg','lax'],ix:['pek','sha','cgo','hkg','lax'],blurb:tr('networks.cernet')},
 {id:'csn',name:'CSTNET',asn:7497,type:'eye',cc:'CN',cn:true,pol:'selective',minIx:3,minPni:10,share:.002,price:0,col:'#196CCC',pops:['pek','sha','gzh','cgo','hfe','xiy','ctu','kmg','urc','she','lxa','hkg'],ix:['pek','cgo','hkg'],blurb:tr('networks.cstnet')},
 {id:'cnt',name:'CITIC Networks / CPC',asn:17622,type:'t2',cc:'CN',cn:true,pol:'paid',freeLv:11,paidFee:9000,price:42,up:['ctc','cun'],share:.003,col:'#A80025',pops:['pek','sha','gzh','szx','cgo','hgh','ctu','wuh','tsn','qdo','hkg','mfm','tpe','sin','tok'],ix:['hkg','sin'],blurb:tr('networks.citic')},
 {id:'gwb',name:'Great Wall Broadband',asn:17964,type:'eye',cc:'CN',cn:true,pol:'open',up:['cun','cmb','ctc'],share:.003,col:'#FF9B1F',pops:['pek','sha','gzh','szx','cgo','ctu','wuh','xiy','she','tsn','qdo'],ix:['pek','sha','cgo','hgh','szx'],blurb:tr('networks.great_wall')},
 {id:'ali',name:'Alibaba Cloud Intl',asn:45102,type:'cdn',cn:false,pol:'selective',minIx:5,minPni:20,share:.008,col:'#FF8A00',pops:['hkg','sin','tok','kul','jkt','mnl','dxb','fra','lon','sjc','ash','syd'],ix:['hkg','sin','tok','kul','jkt','fra','lon','sjc','ash','syd'],blurb:tr('networks.ali_intl')},
 {id:'tgi',name:'Tencent Cloud Intl',asn:132203,type:'cdn',cn:false,pol:'selective',minIx:5,minPni:20,share:.008,col:'#15AB89',pops:['hkg','sin','tok','icn','jkt','bkk','fra','ams','sjc','ash','sao'],ix:['hkg','sin','tok','icn','fra','ams','sjc','ash','sao'],blurb:tr('networks.tencent_intl')},
 {id:'hwc',name:'Huawei Cloud China',asn:55990,type:'cdn',cn:true,pol:'selective',minIx:4,minPni:15,share:.008,col:'#CA131C',pops:['gya','het','pek','sha','szx','gzh','cgo','hfe','wuh','ctu','hgh','zhy'],ix:['pek','sha','cgo','hgh','szx','zhy'],blurb:tr('networks.huawei_china')},
 {id:'hwi',name:'Huawei Cloud Global',asn:136907,type:'cdn',cn:false,pol:'selective',minIx:4,minPni:15,share:.006,col:'#CC3C52',pops:['hkg','sin','bkk','jnb','ruh','dxb','ist','fra','sao','scl','mex'],ix:['hkg','sin','bkk','jnb','fra','sao','scl'],blurb:tr('networks.huawei_global')},
 {id:'dyc',name:'Douyin / Volcano Engine',asn:138378,type:'cdn',cn:true,pol:'open',share:.015,col:'#252429',pops:['pek','zjk','sha','szx','gzh','hgh','ctu','wuh','cgo','zhy'],ix:['pek','sha','cgo','hgh','szx','zhy'],cache:{name:'Volcano Edge Cache',min:15},blurb:tr('networks.douyin')},
 {id:'kua',name:'Kuaishou & Bilibili CDN',asn:137718,type:'cdn',cn:true,pol:'open',share:.008,col:'#FF600D',pops:['pek','zjk','het','sha','hgh','szx','gzh','cgo','wuh','ctu','zhy'],ix:['pek','sha','cgo','hgh','szx','zhy'],cache:{name:'Kuaishou-Bilibili Video Box',min:10},blurb:tr('networks.video_cdn')},
 {id:'pcc',name:'PCCW Global',asn:3491,type:'t1',pol:'restrictive',share:.02,price:7,col:'#E9741E',pops:['hkg','mfm','sin','tok','osa','icn','tpe','kul','bkk','jkt','mnl','fra','lon','ams','par','mrs','sjc','lax','ash','nyc','jnb','dxb','fuj'],ix:[],blurb:tr('networks.pccw')},
 {id:'hgc',name:'HGC Global Comms',asn:9304,type:'t2',cc:'HK',pol:'selective',minIx:6,minPni:20,price:6,share:.004,up:['ntt','pcc'],col:'#8C4885',pops:['hkg','mfm','sin','tok','tpe','mnl','bkk','kul','lax','lon','fra'],ix:['hkg','sin','tok','ams','fra','lon'],blurb:tr('networks.hgc')},
 {id:'ctm',name:'CTM',asn:4609,type:'eye',cc:'MO',pol:'open',up:['pcc','ntt'],share:.0005,col:'#008576',pops:['mfm','hkg'],ix:['mfm','hkg'],blurb:tr('networks.ctm')},
 {id:'mtel',name:'MTel Macau',asn:133613,type:'eye',cc:'MO',pol:'open',up:['hgc','ctm'],share:.0002,col:'#D3285E',pops:['mfm'],ix:['mfm'],blurb:tr('networks.mtel')});
