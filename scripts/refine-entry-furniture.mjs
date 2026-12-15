import fs from 'node:fs';
import assert from 'node:assert/strict';
const db=JSON.parse(fs.readFileSync('apartment-db.json','utf8')),r=db.records;
const u=r.rooms.find(o=>o.id===3).measurement.upper_entrance_recess,c=u.design_candidate,a=c.anchor,f=u.furniture_design;
const by=id=>r.photo_objects.find(o=>o.id===id),cab=by(13120),shoe=by(13130),coat=by(13128);
assert.ok(cab&&shoe&&coat&&f);assert.equal(u.width_mm,1610);
const white=coat.parts[0][6],wood=coat.parts[2][6],rib=coat.parts[10][6],dark=coat.parts[9][6];
const p=(name,x,y,z,w,dep,h,color=wood,group='fixed')=>({name,x,y,z,w,dep,h,color,group});
const world=q=>[a.world_x_left-q.x-q.w,a.world_y_back+q.y,a.world_z_floor+q.z,q.w,q.dep,q.h,q.color,...(q.profile?[q.profile]:[])];
const notFurniture=new Set(['Электрощиток','Окно счетчика','Замок','Роутер (условно)','Антенна (условно)']);
const fixed=c.local_parts.filter(q=>!q.name.startsWith('Задняя стенка')&&!q.name.startsWith('Крючок')&&q.name!=='Конец крючка').map(q=>({...q,color:q.color==='#353431'||q.color==='#eee9dd'&&!notFurniture.has(q.name)?white:q.color==='#b88c57'?wood:q.color}));
// 12 mm mounting-grade plywood key back, interrupted around all existing devices; no back behind panel.
fixed.push(p('Задняя стенка ключницы слева',28,0,1358,52,12,472),p('Задняя стенка ключницы справа',210,0,1358,220,12,472),p('Задняя стенка над устройствами',80,0,1745,130,12,85),p('Задняя стенка открытой полки',857,0,1358,325,6,472),p('Задняя стенка роутера съёмная',1200,0,1358,382,6,472));
for(const x of [235,285,335,385])fixed.push(p('Крючок',x,12,1445,6,26,32,'#a5a9aa'),p('Конец крючка',x,33,1445,6,5,12,'#a5a9aa'));
// Stop rear edges of shelves at backing; keep their front edges unchanged.
for(const q of fixed){if(q.name==='Полка для ключей'||q.name==='Полка для роутера'){q.y=6;q.dep-=6;}}
c.local_parts=fixed;cab.parts=fixed.filter(q=>!notFurniture.has(q.name)).map(world);
c.finish={reference_object_id:13128,white,wood,rib,dark,grain_status:'shared palette from reconstructed existing furniture; actual photo grain not recovered'};
c.backing={key_panel_mm:12,other_panel_mm:6,device_opening_mm:{x:[80,210],z:[1358,1745]},electrical_panel_back:false,hook_attachment:'12 mm plywood, short screws with verified bite; panel fixed to structural cabinet frame, no drilling into wiring zone'};
for(const v of f.shoe_variants){
 const n=v.shelf_levels_mm.length,bw=v.clear_bay_width_mm;
 v.parts=v.parts.filter(q=>q.group!=='shoe-door'&&!q.name.startsWith('Задняя стенка')).map(q=>({...q,color:q.color==='#b88c57'?(q.name==='Верх обувницы'?wood:white):q.color}));
 for(const q of v.parts)if(q.name==='Съёмная полка'){q.y=21;q.dep=261;}
 // Backing starts behind the shelves. Keep an access opening around the photographed low hatch x620..740 z180..290.
 for(let i=0;i<n;i++){
  const x=33+i*(bw+18),end=x+bw,lo=Math.max(x,600),hi=Math.min(end,760);
  const back=(x,z,w,h)=>{if(w>0&&h>0)v.parts.push(p('Задняя стенка обувницы 6 мм',x,15,z,w,6,h,white));};
  if(lo<hi){back(x,0,lo-x,516);back(hi,0,end-hi,516);back(lo,0,hi-lo,160);back(lo,310,hi-lo,206);}else back(x,0,bw,516);
 }
 // Closed ventilated vertical slat doors in all bays; no decorative solid board blocking the gaps.
 v.facade_parts=[];
 for(let i=0;i<n;i++){
  const start=33+i*(bw+18),count=n===2?2:1;
  for(let j=0;j<count;j++){
   const x=start+j*bw/count+3,w=bw/count-6,arr=[],add=(name,x,y,z,w,d,h,col)=>arr.push(p(name,x,y,z,w,d,h,col,'shoe-door'));
   add('Стойка фасада',x,282,7,30,18,504,wood);add('Стойка фасада',x+w-30,282,7,30,18,504,wood);
   for(const z of [7,481])add('Поперечина фасада',x+30,282,z,w-60,18,30,wood);
   const inner=w-60,N=Math.max(1,Math.floor(inner/21)),pitch=inner/N,sw=14;
   for(let k=0;k<N;k++)add('Вертикальная ламель',x+30+k*pitch+(pitch-sw)/2,282,37,sw,18,444,rib);
   v.facade_parts.push({bay:i,leaf:j,parts:arr});v.parts.push(...arr);
  }
 }
 v.default_facade='closed';v.facade_options=['closed'];v.backing={thickness_mm:6,access_opening_mm:{x:[600,760],z:[160,310]},finish:white,removable_trays:true};v.material='18 mm plywood; 24 mm seat; 6 mm sealed backing; ventilated vertical slat doors';
 assert.ok(v.parts.every(q=>q.x>=0&&q.x+q.w<=1610.001&&q.y>=0&&q.y+q.dep<=300.001&&q.z>=0&&q.z+q.h<=540.001));
 assert.equal(new Set(v.facade_parts.map(q=>q.bay)).size,n);
}
const active=f.shoe_variants.find(v=>v.id===f.selected_shoe_variant);assert.ok(active);
shoe.parts=active.parts.map(world);shoe.name='Кандидат: закрытая обувница с защитной задней стенкой';
f.verification.facades='all bays closed; hinges and physical swing not validated';f.verification.backing='protective plywood with access cutouts; actual device positions photo-estimated';f.verification.finish='palette matched to existing coat rack object 13128; source woodgrain unverified';
f.verification.outlet='device window x80–210 z1358–1745; plug clearance needs actual measurement';
f.status='owner_requested_closed_backed_matching_finish_preview';
db.revision='2026-12-15-entry-closed-backed-matched-furniture';
fs.writeFileSync('apartment-db.json',JSON.stringify(db)+'\n');
console.log(JSON.stringify({revision:db.revision,upperParts:cab.parts.length,lowerParts:shoe.parts.length,closedBays:active.facade_parts.length,finish:c.finish}));
