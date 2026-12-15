import fs from 'node:fs';
import assert from 'node:assert/strict';
const db=JSON.parse(fs.readFileSync('apartment-db.json','utf8')),r=db.records,u=r.rooms.find(o=>o.id===3).measurement.upper_entrance_recess,c=u.design_candidate,f=u.furniture_design;
assert.equal(u.width_mm,1610);
const {wood,white}=c.finish,base=c.local_parts.filter(q=>q.group==='door-left'&&q.name!=='Ручка');
const doors={294:{sku:'ЖДК467х294',url:'https://tokc.ru/stolyarnie_izdeliya/zhalyuziynie_dverci/zhalyuziynie_dverci_225',size:[294,467,20],note:'20 mm family depth, verify actual frame and finish'},394:{sku:'981659',url:'https://petrovich.ru/product/981659/',size:[394,467,20]},494:{sku:'981662',url:'https://petrovich.ru/product/981662/',size:[494,467,20]},594:{sku:'981665',url:'https://petrovich.ru/product/981665/',size:[594,467,20]}};
const catalog={doors,plywood18:{sku:'722265',url:'https://petrovich.ru/product/722265/',size:[1525,1525,18]},plywood12:{sku:'109068',url:'https://rf.petrovich.ru/product/109068/',size:[1525,1525,12]},plywood6:{sku:'1205467',url:'https://petrovich.ru/product/1205467/',size:[1525,1525,6]},seat:{sku:'pine-300x1600x28-extra',url:'https://krasivydom-spb.ru/listovye-materialy/mebelnyj-shhit/srashhennyj-mebelnyj-shhit-sosna-300x1600x28-ekstra/',size:[1600,300,28],listed_price_rub:2070},tray:{sku:'Mallony 191307 R-055',url:'https://delvera.ru/forma-dlya-zapekaniya-s-reshetkoy-mallony-r-055/',size:[375,255,50],grid_size_mm:[350,210],grid_source:'https://www.das33.ru/tovary_dlya_doma/posuda/formy_dlya_vypechki_i_zamorozki/?PAGEN_1=2&SORT_FIELD=PRICE_ASC&SORT_TO=30&VIEW=LINE',note:'carbon steel with nonstick coating; salt/wet footwear durability and actual fit not verified; dry after use'},stainless_alternative:{sku:'Gastromix GN 1/2-40 + G5718',size:[325,265,40],url:'https://entero.ru/item/91937',grid_url:'https://ooopht.ru/51309/',note:'requires separate depth redesign; not in current models'},hinge:{sku:'502777',url:'https://petrovich.ru/product/502777/',size:[30,29],note:'candidate non-spring surface hinge, load and mounting geometry not validated'},push:{sku:'AMF13/SST',url:'https://tdmspb.ru/catalog/products/60354/',size:[80,22,8],note:'surface mounted magnetic push; confirm stroke and hinge compatibility'},hooks:{sku:'K102BAZ',url:'https://spb-mk.ru/catalog/kryuchki_mebelnye/',note:'catalog model; screw and dimensions not verified'},mounting:{note:'wall substrate and fasteners not selected; do not drill near live wiring'}};
const p=(name,x,y,z,w,dep,h,color,stock,extra={})=>({name,x,y,z,w,dep,h,color,stock,...extra});
function leaf(x,y,z,w,color,group){return base.map(q=>({...q,x:x+q.x-445+(q.x>=804?w-394:0),y:y+q.y-130,z:z+q.z-1360,w:q.w===324?w-70:q.w,color,group,stock:'door-'+w}));}
const specs=[
{id:'A',name:'Три равные секции',width:1580,bays:[503,502,503],facades:[494,494,494],levels:[[70,280],[70,315],[70,280]],upper:'open',dry:[]},
{id:'B',name:'Высокая обувь и широкая секция',width:1580,bays:[403,602,503],facades:[394,594,494],levels:[[70],[70,315],[70,280]],upper:'closed',dry:[]},
{id:'C',name:'Четыре секции, отдельная хозяйственная',width:1600,bays:[302,403,402,403],facades:[294,394,394,394],levels:[[70,280],[70,315],[70,280],[70,280]],upper:'tall',dry:[0]}
];
function build(s){
 const parts=[],trays=[],facades=[],cuts=[],x0=(1610-s.width)/2,add=(...args)=>{const q=p(...args);parts.push(q);if(['plywood18','plywood6','seat'].includes(q.stock))cuts.push({name:q.name,stock:q.stock,dimensions_mm:[q.w,q.dep,q.h]});return q};
 add('Сиденье',x0,15,512,s.width,285,28,wood,'seat');
 let x=x0;add('Опора',x,15,0,18,263,512,white,'plywood18');x+=18;
 for(let i=0;i<s.bays.length;i++){
  const w=s.bays[i],dw=s.facades[i],end=x+w,dx=x+(w-dw)/2;
  for(const z of s.levels[i]){
   add('Съёмная полка',x,21,z,w,257,18,white,'plywood18');
   for(const xx of [x,end-18])add('Опорная рейка полки',xx,21,z-18,18,257,18,white,'plywood18');
   if(!s.dry.includes(i)){
    const tx=x+(w-375)/2,ty=22,tz=z+18;
    trays.push({x:tx,y:ty,z:tz,width_mm:375,depth_mm:255,height_mm:50,stock:'tray'});
    add('Поддон — габаритная модель',tx,ty,tz,375,255,1,'#494949','tray');
    for(const [xx,yy,ww,dd] of [[tx,ty,375,2],[tx,ty+253,375,2],[tx,ty+2,2,251],[tx+373,ty+2,2,251]])add('Борт — приблизительный профиль',xx,yy,tz+1,ww,dd,49,'#494949','tray');
    // Grid envelope 350 x 210; rods approximate, not a manufacturer's mesh.
    for(let k=0;k<11;k++)add('Пруток съёмной решётки',tx+12.5,ty+22.5+k*20,tz+12,350,2,2,'#b3b4b1','tray');
   }
  }
  const lo=Math.max(x,600),hi=Math.min(end,760);
  const back=(a,z,ww,h)=>{if(ww>0&&h>0)add('Защитная спинка',a,15,z,ww,6,h,white,'plywood6')};
  if(lo<hi){back(x,75,lo-x,437);back(hi,75,end-hi,437);back(lo,75,hi-lo,85);back(lo,310,hi-lo,202)}else back(x,75,w,437);
  add('Нижняя планка',x,259,0,w,18,40,white,'plywood18');
  const dp=leaf(dx,280,42,dw,wood,'shoe-door');parts.push(...dp);
  facades.push({bay:i,x:dx,dimensions_mm:[dw,467,20],sku:doors[dw].sku,parts:dp,side_clearance_mm:(w-dw)/2,hinges:2,push:1});
  assert.ok(w-dw>=8,'door mounting margin');assert.ok(s.dry.includes(i)||w>=375+8,'tray lateral gap');
  add('Опора',end,15,0,18,263,512,white,'plywood18');x=end+18;
 }
 assert.equal(x,x0+s.width);assert.ok(parts.every(q=>q.x>=0&&q.x+q.w<=1610.001&&q.y>=0&&q.y+q.dep<=300.001&&q.z>=0&&q.z+q.h<=540.001));
 for(const d of facades){assert.ok(Math.abs(Math.max(...d.parts.map(q=>q.x+q.w))-Math.min(...d.parts.map(q=>q.x))-d.dimensions_mm[0])<1e-7);}
 let upper=c.local_parts.map(q=>({...q}));
 if(s.upper==='closed'){
   upper.push(p('Монтажная планка средней дверцы',857,6,1358,12,124,472,white,'plywood18'),p('Монтажная планка средней дверцы',1170,6,1358,12,124,472,white,'plywood18'),...leaf(872.5,130,1360,294,white,'door-middle'));
 }else if(s.upper==='tall')upper=upper.filter(q=>q.name!=='Полка для ключей');
 const cutUpper=upper.filter(q=>q.group==='fixed'&&!['Электрощиток','Окно счетчика','Замок','Роутер (условно)','Антенна (условно)','Крючок','Конец крючка','LED-профиль'].includes(q.name)).map(q=>({name:q.name,stock:q.name.startsWith('Задняя стенка')?(q.dep===12?'plywood12':'plywood6'):'plywood18',dimensions_mm:[q.w,q.dep,q.h]}));
 return {...s,extent_mm:{x:[x0,x0+s.width],z:[0,540],depth_from_wall:300},parts,upper_parts:upper,facade_parts:facades,tray_targets:trays,cut_parts:[...cuts,...cutUpper],counts:{lower_doors:facades.length,upper_doors:s.upper==='closed'?3:2,trays:trays.length,hinges:2*(facades.length+(s.upper==='closed'?3:2)),lower_push:facades.length},status:'dimensioned catalog-envelope concept; not approved for cutting'};
}
const variants=specs.map(build);
f.catalog_design_options={schema:1,source:'owner dimensions and verified public catalog product envelopes, 2026-12-15',default_view:'A',variants,catalog,verification:{outer_dimensions:'checked',hardware:'mounting dimensions and loaded hinge sweep not verified',shoe_fit:'350x210 usable grid; verify actual longest/widest pair and salt resistance',availability:'catalog entries found, local stock not confirmed',budget:'10000 RUB lower unit target not confirmed',texture:'existing furniture palette, not photographic material',upper:'existing utility positions retained; relocation allowed but not required; clearance and wall fixing not verified'}};
db.revision='2026-12-15-entry-three-catalog-design-options';
fs.writeFileSync('apartment-db.json',JSON.stringify(db)+'\n');
console.log(JSON.stringify(variants.map(v=>({id:v.id,width:v.width,bays:v.bays,counts:v.counts,cuts:v.cut_parts.length}))));
