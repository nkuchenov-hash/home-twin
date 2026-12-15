import fs from 'node:fs';
import assert from 'node:assert/strict';
const db=JSON.parse(fs.readFileSync('apartment-db.json','utf8')),r=db.records,u=r.rooms.find(o=>o.id===3).measurement.upper_entrance_recess,c=u.design_candidate,f=u.furniture_design,a=c.anchor;
const cab=r.photo_objects.find(o=>o.id===13120),shoe=r.photo_objects.find(o=>o.id===13130),v=f.shoe_variants.find(o=>o.id===f.selected_shoe_variant);
assert.equal(v.id,'C');assert.equal(u.width_mm,1610);
const url=id=>'https://petrovich.ru/product/'+id+'/';
const catalog={
 upper:{article:'981659',url:url('981659'),dimensions_mm:[394,467,20],quantity:2,thickness_status:'20 mm family specification; verify supplied item',availability:'not confirmed'},
 lower:{article:'981662',url:url('981662'),dimensions_mm:[494,467,20],quantity:3,thickness_status:'20 mm family specification; verify supplied item',availability:'not confirmed'},
 plywood18:{article:'722265',url:url('722265'),dimensions_mm:[1525,1525,18],quantity:2,quantity_status:'provisional before nesting'},
 plywood12:{article:'722263',url:url('722263'),dimensions_mm:[1525,1525,12],quantity:1},
 plywood6:{article:'722259',url:url('722259'),dimensions_mm:[1525,1525,6],quantity:1},
 seat:{name:'Сращенный щит сосна Экстра',url:'https://krasivydom-spb.ru/listovye-materialy/mebelnyj-shhit/srashhennyj-mebelnyj-shhit-sosna-300x1600x28-ekstra/',dimensions_mm:[1600,300,28],quantity:1,listed_price_rub:2070},
 hinge:{article:'502777',url:url('502777'),dimensions_mm:[30,29],quantity:10,listed_price_rub:50,status:'candidate surface hinge; check load rating, barrel projection, mounting and screw lengths before drilling'},
 tray:{name:'Поддон посудосушителя 450×220×10',url:'https://market.yandex.ru/category/poddony-dlya-posudosushitelya-plastikovyye',dimensions_mm:[450,220,10],quantity:5,status:'catalog listing only, exact seller SKU and removable grid not confirmed; NOT purchase approved'},
 grid:{status:'not selected; removable washable grid must fit measured tray and support shoes'},
 pulls:{status:'not selected; choose recessed pull or magnetic push latch, no additional depth beyond 300 mm'},
 finish:{status:'match sample against existing coat rack; no real photo texture yet'},fixings:{status:'wall substrate, mounting rail, screw length and load not verified'}
};
const wood=c.finish.wood,white=c.finish.white;
const p=(name,x,y,z,w,dep,h,color=wood,group='fixed',extra={})=>({name,x,y,z,w,dep,h,color,group,...extra});
const world=q=>[a.world_x_left-q.x-q.w,a.world_y_back+q.y,a.world_z_floor+q.z,q.w,q.dep,q.h,q.color,...(q.profile?[q.profile]:[])];
const bw=v.clear_bay_width_mm,doors=[];
v.parts=v.parts.filter(q=>q.group!=='shoe-door'&&!q.name.startsWith('Поддон')&&!q.name.startsWith('Борт поддона'));
for(const q of v.parts){
 if(q.name==='Верх обувницы'){q.z=512;q.h=28;q.stock='seat';}
 if(q.name==='Вертикальная опора'){q.h=512;q.dep=259;q.stock='plywood18';}
 if(q.name==='Съёмная полка'){q.dep=253;q.stock='plywood18';}
 if(q.name.startsWith('Задняя стенка')){q.h=Math.min(q.h,512-q.z);q.stock='plywood6';}
}
v.tray_targets=[];
const sample=c.local_parts.filter(q=>q.group==='door-left'&&q.name!=='Ручка');
for(let i=0;i<3;i++){
 const x0=33+i*(bw+18),x=x0+(bw-494)/2,z=42,y=274;
 const parts=sample.map(q=>({...q,x:x+(q.x-445)+(q.x>=804?100:0),y:y+q.y-130,z:z+q.z-1360,w:q.w===324?424:q.w,color:wood,group:'shoe-door',stock:'lower',profile:q.profile?{...q.profile}:undefined}));
 doors.push({bay:i,leaf:0,sku:catalog.lower.article,hinge_side:i===2?'right':'left',dimensions_mm:[494,467,20],parts});
 v.parts.push(...parts,p('Нижняя передняя планка',x0,254,0,bw,18,40,white,'fixed',{stock:'plywood18'}));
 for(const level of v.shelf_levels_mm[i]){
 const tx=x0+(bw-450)/2,ty=21+(253-220)/2,tz=level+18;
 v.tray_targets.push({x:tx,y:ty,z:tz,width_mm:450,depth_mm:220,height_mm:10,source_status:'catalog dimensions, unverified grid and shoe fit'});
 v.parts.push(p('Поддон: условное дно покупного лотка',tx,ty,tz,450,220,2,'#c5c6c2','fixed',{stock:'tray'}));
 for(const [xx,yy,ww,dd] of [[tx,ty,450,2],[tx,ty+218,450,2],[tx,ty+2,2,216],[tx+448,ty+2,2,216]])v.parts.push(p('Борт поддона: условная форма',xx,yy,tz+2,ww,dd,8,'#c5c6c2','fixed',{stock:'tray'}));
 }
}
v.facade_parts=doors;v.catalog=catalog;v.status='catalog_based_design_not_for_cutting';v.material='18 mm plywood; 28 mm pine seat; 6 mm sealed backing; 3 catalog horizontal louver doors';
v.catalog_fit={opening_width_mm:bw,door_side_clearance_mm:(bw-494)/2,door_top_clearance_mm:3,door_bottom_clearance_mm:2,front_reserve_mm:6,shoe_orientation:'300 mm shoes along width; pair width and tray usable internal dimensions unmeasured',hinge_sweep:'not verified'};
for(const d of doors){const P=d.parts;assert.ok(Math.abs(Math.max(...P.map(q=>q.x+q.w))-Math.min(...P.map(q=>q.x))-494)<1e-8);assert.ok(Math.abs(Math.max(...P.map(q=>q.z+q.h))-Math.min(...P.map(q=>q.z))-467)<1e-8);}
assert.ok(v.parts.every(q=>q.w>0&&q.dep>0&&q.h>0&&q.x>=0&&q.x+q.w<=1610.001&&q.y+q.dep<=300.001&&q.z+q.h<=540.001));
const cut=(q,mat,dim)=>({name:q.name,material:mat,dimensions_mm:dim.map(x=>Math.round(x*10)/10)});
const lowerCuts=v.parts.filter(q=>['plywood18','plywood6','seat'].includes(q.stock)).map(q=>cut(q,q.stock,[q.w,q.dep,q.h]));
const upperCuts=c.local_parts.filter(q=>q.group==='fixed'&&!['Электрощиток','Окно счетчика','Замок','Роутер (условно)','Антенна (условно)','Крючок','Конец крючка','LED-профиль'].includes(q.name)).map(q=>cut(q,q.name.startsWith('Задняя стенка')?(q.dep===12?'plywood12':'plywood6'):'plywood18',[q.w,q.dep,q.h]));
f.procurement={catalog,cut_parts:[...lowerCuts,...upperCuts],budget_rub:10000,scope:'previous budget applies to shoe cabinet; upper separate unless owner says otherwise',status:'not priced completely, not approved for purchase',cuts_status:'nominal geometry only; verify nesting, actual wall, hinge mounting and tolerances',unresolved:['tray SKU and grid','hinge rating and opening','pulls and catches','wall anchors and structural seat load','final pricing and availability','real wood texture']};
for(const alt of f.shoe_variants)if(alt!==v)alt.status='archived alternative, not catalog-converted';
shoe.parts=v.parts.map(world);shoe.name='Проект обувницы: три покупных фасада 494×467, корпус под раскрой';shoe.source_refs=[...new Set([...shoe.source_refs,...Object.values(catalog).map(q=>q.url).filter(Boolean)])];
f.verification.facades='catalog outer dimensions, inner slats approximate; hinges and sweep pending';f.verification.trays='catalog envelope only; exact seller SKU and grid unresolved';f.verification.seat_load='28 mm pine seat on four supports, load not verified';f.verification.cutting_ready=false;f.status='catalog_based_preview';
f.verification.door_swing='Owner confirmed outward right from inside; exact hinge position/angle and interaction with shoe fronts remain to be checked against reconstructed opening';f.procurement.unresolved.push('exact entrance trim placement and hinge sweep');db.revision='2026-12-15-entry-catalog-furniture-reconciled';
fs.writeFileSync('apartment-db.json',JSON.stringify(db)+'\n');
console.log(JSON.stringify({revision:db.revision,facades:doors.length,cut_parts:f.procurement.cut_parts.length,clearance:v.catalog_fit}));
