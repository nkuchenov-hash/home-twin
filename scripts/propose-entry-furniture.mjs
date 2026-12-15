// Reproducible design proposal; never run on main before verification.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const path=process.argv[2]||'apartment-db.json';
const db=JSON.parse(fs.readFileSync(path,'utf8')),r=db.records;
const u=r.rooms.find(x=>x.id===3).measurement.upper_entrance_recess,c=u.design_candidate,a=c.anchor;
const s=db.survey.photo_surveys.find(x=>x.feature_id==='apartment-entrance-zone').footwear_storage_planning;
assert.equal(u.width_mm,1610);assert.equal(s.maximum_total_depth_mm,300);
assert.ok(!r.photo_objects.some(q=>q.id===13130),'Already applied or ID conflict');
const wood='#b88c57',edge='#353431',tray='#c5c6c2',t=18;
const p=(name,x,y,z,w,dep,h,color=wood,group='fixed')=>({name,x,y,z,w,dep,h,color,group});
const world=q=>[a.world_x_left-q.x-q.w,a.world_y_back+q.y,a.world_z_floor+q.z,q.w,q.dep,q.h,q.color,...(q.profile?[q.profile]:[])];
const extra=[p('Продолжение верхней полки',10,0,1830,420,150,18),p('Левая боковина',10,0,1358,18,130,472,edge),p('Нижняя полка слева от провода',28,0,1340,52,150,18),p('Нижняя полка справа от провода',200,0,1340,230,150,18),p('Передняя перемычка над свободным проходом провода',80,85,1340,120,65,18)];
function make(id,name,levels,bays){
 const parts=[],width=1580,x0=15,y0=15,depth=285,H=540,bw=(width-(bays+1)*t)/bays,trays=[];
 parts.push(p('Верх обувницы',x0,y0,H-24,width,depth,24));
 for(let i=0;i<=bays;i++)parts.push(p('Вертикальная опора',x0+i*(bw+t),y0,0,t,depth,H-24));
 for(let i=0;i<bays;i++){const x=x0+t+i*(bw+t);
  for(const z of levels[i]){parts.push(p('Съёмная полка',x,y0,z,bw,267,t));const w=Math.min(470,bw-10),d=250,tx=x+(bw-w)/2,ty=y0+(267-d)/2,tz=z+t;
   trays.push({x:tx,y:ty,z:tz,width_mm:w,depth_mm:d,height_mm:25,source_status:'design_target_not_catalog_verified'});
   parts.push(p('Поддон: дно',tx,ty,tz,w,d,3,tray));
   for(const q of [[tx,ty,w,3],[tx,ty+d-3,w,3],[tx,ty+3,3,d-6],[tx+w-3,ty+3,3,d-6]])parts.push(p('Борт поддона',q[0],q[1],tz+3,q[2],q[3],22,tray));
  }
 }
 return {id,name,extent_mm:{x:[x0,x0+width],depth_from_wall:300,z:[0,H]},shelf_levels_mm:levels,clear_bay_width_mm:bw,tray_targets:trays,parts,material:'18 mm plywood; 24 mm top; washable removable trays',status:'design_candidate_not_for_cutting',floor_trays_allowed:false};
}
const variants=[make('A','Три секции, шесть поддонов',[[70,280],[70,315],[70,280]],3),make('B','Две секции, четыре поддона',[[70,280],[70,280]],2),make('C','Высокая секция для ботинок и четыре обычные полки',[[70],[70,315],[70,280]],3)];
for(const v of variants){const n=v.shelf_levels_mm.length,bw=v.clear_bay_width_mm;v.facade_options=['open','mixed','closed'];v.default_facade='mixed';v.facade_parts=[];for(let i=0;i<n;i++){const start=33+i*(bw+18);const count=n===2?2:1;for(let j=0;j<count;j++){const x=start+j*bw/count+3,w=bw/count-6;const a=[];a.push(p('Стойка фасада',x,282,7,30,18,504,'#b88c57','shoe-door'),p('Стойка фасада',x+w-30,282,7,30,18,504,'#b88c57','shoe-door'));for(const z of [7,481])a.push(p('Поперечина',x+30,282,z,w-60,18,30,'#b88c57','shoe-door'));for(let z=40;z<470;z+=24)a.push(p('Ламель фасада',x+30,282,z,w-60,18,15,'#b88c57','shoe-door'));v.facade_parts.push({bay:i,leaf:j,parts:a});if(i!==0)v.parts.push(...a);}}}
const chosen=variants.find(v=>v.id===(process.argv[3]||'C'));assert.ok(chosen);
for(const v of variants){assert.ok(v.parts.every(q=>q.x>=0&&q.x+q.w<=u.width_mm&&q.y+q.dep<=300&&q.z>=0&&q.z+q.h<=540));assert.ok(v.tray_targets.every(q=>q.z>0&&q.depth_mm<=300));}
const keyVariants=[{id:'A',name:'Домофон в открытой нише слева, ключница в центре',hooks_x_mm:[910,975,1040,1105],hook_z_mm:1445},{id:'B',name:'Домофон и ключи в общей открытой нише слева; центральная секция для мелочей',hooks_x_mm:[230,285,340,395],hook_z_mm:1445},{id:'C',name:'Домофон слева, центральная ключница без верхней полки',hooks_x_mm:[910,975,1040,1105],hook_z_mm:1445}];
u.furniture_design={schema:1,source:'owner survey; previous footwear candidate rejected',status:'unverified_design_preview',selected_shoe_variant:chosen.id,selected_key_variant:'B',shoe_variants:variants,key_variants:keyVariants,upper_extension_local_parts:extra,limits:{width_mm:u.width_mm,max_depth_mm:s.maximum_total_depth_mm,previous_budget_rub:s.max_total_price_rub,price_verified:false},verification:{door_swing:'unknown',intercom_coordinates:'photo estimate',trays:'size targets only, old 320 mm trays incompatible; 250 mm target with recessed front',lower_wall_cover:'photo estimate; middle shelf moved above hatch, lower tray removable; access needs physical check',outlet:'photo-estimated x112–194 z1650–1725; open compartment no back, no shelf in plug zone',intercom_cord:'cutout x80–200 depth 85; actual route unmeasured',switch:'photo-estimated x102–172 z810–885; above lower cabinet',facades:'lower mixed concept, clearance and hinges unverified',world_anchor:'provisional',seat_load:'not verified',cutting_ready:false}};
c.local_parts=[...c.local_parts.map(q=>q.name==='Крючок'||q.name==='Конец крючка'?{...q,x:q.x-680}:q),...extra];c.cabinet_extent_mm.x=[10,1600];c.cabinet_extent_mm.z=[1340,1848];c.open_left_zone_mm=420;c.status='extended_open_intercom_niche_concept_not_for_cutting';
const cab=r.photo_objects.find(q=>q.id===13120);cab.parts=[...cab.parts.map(q=>q[3]===6&&q[6]==='#a5a9aa'&&q[2]===a.world_z_floor+1445?[q[0]+680,...q.slice(1)]:q),...extra.map(world)];cab.name='Кандидат: ключница, открытый домофон, отдельный щиток и роутер';cab.preview_bounds=[[a.world_x_left-1600,a.world_y_back,a.world_z_floor+1331],[a.world_x_left-10,a.world_y_back+168,a.world_z_floor+1848]];
const id=13130,xMin=a.world_x_left-1595,xMax=a.world_x_left-15,yMin=a.world_y_back+15,yMax=a.world_y_back+300;
r.photo_objects.push({id,room:3,name:'Кандидат: фанерная обувница, вариант '+chosen.id,parts:chosen.parts.map(world),photos:[],source_refs:u.reference_files,category:'furniture',plan_role:'furniture',status:'planned_not_purchased',geometry_status:'dimensioned_design_candidate_provisional_anchor',actual_dimensions_mm:null,actual_coordinates_mm:null,design_dimensions_mm:[1580,285,540],preview_bounds:[[xMin,yMin,a.world_z_floor],[xMax,yMax,a.world_z_floor+540]],plan_rings:[[[xMin,yMin],[xMax,yMin],[xMax,yMax],[xMin,yMax],[xMin,yMin]]],purchase_fit_verified:false,feature_id:'upper-entry-recess'});
s.selected_preview='custom-plywood-'+chosen.id;s.status='custom_design_preview_not_verified';s.custom_design_object_id=id;
db.revision='2026-12-15-entry-shoe-key-utility-clearance-preview';
fs.writeFileSync(path,JSON.stringify(db,null,2)+'\n');
console.log(JSON.stringify({active:chosen.name,variants:variants.map(v=>({id:v.id,clear_bay:v.clear_bay_width_mm,trays:v.tray_targets.length})),status:'local envelope assertions passed; strict and browser checks still required'},null,2));
