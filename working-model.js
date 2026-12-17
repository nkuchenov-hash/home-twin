/* Canonical Home Twin working geometry. Every view consumes the same D object. */
(function(){'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b)),mix=(a,b,t)=>a+(b-a)*t,eq=(a,b,t=.15)=>Math.abs(a-b)<=t;
const assert=(v,m)=>{if(!v)throw Error('Геометрия: '+m)};
const ext=(p,j)=>[Math.min(...p.map(v=>v[j])),Math.max(...p.map(v=>v[j]))],bounds=p=>[ext(p,0)[0],ext(p,1)[0],ext(p,0)[1],ext(p,1)[1]];
const area=r=>Math.abs(r.reduce((a,p,i)=>{const q=r[(i+1)%r.length];return a+p[0]*q[1]-q[0]*p[1]},0))/2;
function interpolate(v,x,y){if(v<x[0]||v>x[x.length-1])return v;let i=0;while(i<x.length-2&&v>x[i+1])i++;return mix(y[i],y[i+1],(v-x[i])/(x[i+1]-x[i]));}

/* Additional room surveys compile into the same plan, elevations and 3D surfaces.
   The wardrobe anchor is a provisional interpretation of the hall-side archive
   corner. Measured lengths do not certify its position or wall construction. */
function compileAdditionalRooms(D,g){
 const E=D.engineering,M=D.models[1],W=D.working;
 for(const rec of g.additional_surveys||[]){
  if(rec.id!=='wardrobe')continue;
  const id=9,src=D.root_faces_2018.find(f=>f.id===3437215),side=D.root_faces_2018.find(f=>f.id===3440234);
  if(!src||!side||D.user_confirmations.rooms.some(r=>r.id===id))continue;
  const pts=src.loops.flat(),near=ext(pts,1)[0],edge=pts.filter(p=>p[0]>5000&&p[0]<6000).map(p=>p[0]);
  if(!edge.length)continue;
  const x0=Math.min(...edge),y0=near,x1=x0+rec.width_mm,y1=y0+rec.length_mm;
  const sideX=ext(side.loops.flat(),0)[0],sideY=ext(side.loops.flat(),1)[0];
  const z=ext(D.root_faces_2018.find(f=>f.id===3438717).loops.flat(),2)[0],H=rec.height_mm??2550,t=rec.partition_thickness_mm??75,dh=rec.opening_height_mm??2100;
  const v=y1-rec.external_wall_to_opening_mm,u=v-rec.opening_width_mm;
  if(![x0,y0,x1,y1,z,H,t,dh,u,v].every(Number.isFinite)||Math.abs(x1-sideX)>30||u<=y0||v>=y1||t<=0||dh>H)continue;
  const contour=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],closed=[...contour,contour[0]],floorId=-9000;
  const status='provisional_anchor_measured_dimensions',color=[35,65,52,255];
  const surface=(pts,kind='wall')=>W.surfaces.push({pts,color:kind==='floor'?[166,133,98,255]:color,kind,side:'wardrobe',status});
  const rect=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d],[a,b]];
  function box(a,b,c,d,lo,hi,section=true){
   if(c<=a||d<=b||hi<=lo)return;
   if(section)E.inferred_walls.push({rings:[rect(a,b,c,d)],status,source_face:null});
   const q=[[a,b],[c,b],[c,d],[a,d]];
   for(let j=0;j<4;j++){const p=q[j],r=q[(j+1)%4];surface([[...p,lo],[...r,lo],[...r,hi],[...p,hi]])}
   surface(q.map(p=>[...p,hi]));surface(q.map(p=>[...p,lo]));
  }
  // Existing hall wall and kitchen-side plane are retained. The unmeasured
  // new thickness is drawn inward so it does not narrow the existing hall door.
  box(x0,y0,x0+t,u,z,z+H);box(x0,v,x0+t,y1-t,z,z+H);
  box(x0,u,x0+t,v,z+dh,z+H,false);
  box(x0,y1-t,x1,y1,z,z+H);
  // Existing shared wall is retained; no unmeasured extra lining is generated.
  surface(contour.map(p=>[...p,z+1]),'floor');
  const gross=area(contour)/1e6;
  E.floors.push({id:floorId,rings:[closed],area:gross,source_status:status});
  E.room_geometry[String(id)]={floor_id:floorId,bounds:[x0,y0,x1,y1],display_bounds:[x0,y0,x1,y1],area_m2:gross,area_type:rec.dimension_reference==='external'?'external_envelope':'unknown',clear_floor_area_m2:null,status,source_status:status};
  const parent=D.user_confirmations.rooms.find(r=>r.id===rec.parent_room_id);
  if(parent){parent.archive_label_xy_mm=parent.label_xy_mm;parent.label_xy_mm=[x0-650,y1+1150];parent.notes='Гардеробная: новый обмер; положение перегородок предварительное.'}
  D.user_confirmations.rooms.push({id,name:'Гардеробная',label_xy_mm:[(x0+x1)/2,(y0+y1)/2],nominal_ceiling_mm:H,ceiling_actual_mm:rec.height_mm??null,notes:rec.dimension_reference==='external'?'Наружные размеры; проём до потолка. Толщина перегородок и положение предварительные.':'Положение, ориентация проёма, высота и толщина перегородок предварительные.',working_only:true});
  const row=(n,v,s='обмер')=>[n,v,s],flat=(a,b,c,d)=>[[[a,b],[c,b],[c,d],[a,d]]];
  function elevation(name,n,a,b,rings,rows,parts){
   const face=-9100-n,group='wardrobe-'+name;
   E.wallgroups[group]={faces:[face],rings,width:Math.hypot(b[0]-a[0],b[1]-a[1]),height:H,source_status:status,room_id:id,side:name};
   E.face_to_wall[String(face)]=group;W.face_measurements[group]=rows;
   for(const [p,q] of parts??[[a,b]])M.segments.push({id:face,a:p,b:q,length:Math.hypot(q[0]-p[0],q[1]-p[1]),source_status:status});
  }
  const hw=y1-y0,ww=x1-x0,off=u-y0,ow=v-u;
  elevation('left',1,[x0,y0],[x0,y1],[flat(0,0,off,H),flat(off+ow,0,hw,H),...(dh<H?[flat(off,dh,off+ow,H)]:[])],
   [row('Длина',hw),row('От верхней наружной стены до прохода',hw-off-ow),row('Ширина прохода',ow),row('Нижний простенок',off,'расчёт'),row('Высота прохода',rec.opening_height_mm??null,rec.opening_height_mm==null?'не измерено':'обмер'),row('Высота потолка',rec.height_mm??null,rec.height_mm==null?'не измерено':'обмер'),row('Фанера',rec.wall_materials?.plywood_mm??null,rec.wall_materials?.plywood_mm!=null?'со слов владельца':'не измерено'),row('Толщина перегородки (гипсокартон + фанера)',rec.partition_thickness_mm??null,'не измерено')],[[[x0,y0],[x0,u]],[[x0,v],[x0,y1]]]);
  elevation('right',2,[x1,y0],[x1,y1],[flat(0,0,hw,H)],[row('Длина',hw)]);
  elevation('near',3,[x0,y0],[x1,y0],[flat(0,0,ww,H)],[row('Ширина',ww)]);
  elevation('far',4,[x0,y1],[x1,y1],[flat(0,0,ww,H)],[row('Ширина',ww)]);
  let di=-9200;const dim=(a,b,label,source_status='measured',offset_mm=350)=>M.dims.push({id:di--,a:[...a,z],b:[...b,z],length_mm:Math.hypot(b[0]-a[0],b[1]-a[1]),label,offset_mm,source_status,room_id:id});
  dim([x0,y1],[x1,y1],'Ширина', 'measured',-500);dim([x1,y0],[x1,y1],'Длина','measured',-550);
  dim([x0,v],[x0,y1],'До прохода');dim([x0,u],[x0,v],'Проход');dim([x0,y0],[x0,u],'Остаток простенка',rec.opening_wall_axis==='long'?'calculated':'owner_approximate');
  D.room_measurements[String(id)]=rec;
  W.rooms[String(id)]={room_id:id,revision:rec.revision,anchor:[x0,y0,z],contour,area_m2:gross,height_mm:H,status,unresolved:{anchor:true,opening_axis:rec.opening_wall_axis!=='long',partition_thickness:rec.partition_thickness_mm==null,opening_height:rec.opening_height_mm==null,finished_ceiling:rec.height_mm==null},assumptions:{opening_wall:'long_side_from_wardrobe_outer_far_wall',partition_thickness_mm:t,opening_height_mm:dh,area_type:rec.dimension_reference==='external'?'external_envelope':'rectangle_not_verified_clear_floor'}};
 }
}


/* Reflected ceiling plan and optional project geometry, derived from the same
   apartment frame. Actual power outlet and ceiling finish dimensions unmeasured. */
function compileLivingLighting(D,g){
 const req=g.living_lighting;if(!req)return;
 const E=D.engineering,W=D.working,M=D.models[1],ward=W.rooms['9'];
 const wall=D.root_faces_2018.find(f=>f.id===3438717),north=D.root_faces_2018.find(f=>f.id===3437137),kitchen=D.root_faces_2018.find(f=>f.id===3440234);
 if(!wall||!north||!kitchen)return;
 const x0=ext(wall.loops.flat(),0)[0],x1=ext(kitchen.loops.flat(),0)[0],y1=ext(north.loops.flat(),1)[0],y0=ward?bounds(ward.contour)[3]:11052,z=ext(wall.loops.flat(),2)[0]+req.ceiling_height_mm;
 if(x1-x0<2200||y1-y0<2200)return;
 const cx=(x0+x1)/2,cy=(y0+y1)/2,pad=250;
 const region=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
 const color={white:[235,232,223,255],green:[31,58,47,255],black:[42,42,42,255],light:[255,232,174,255]};
 const make=(arr,a,b,c,d,lo,hi,col)=>{if(c<=a||d<=b||hi<=lo)return;const p=[[a,b],[c,b],[c,d],[a,d]];for(let i=0;i<4;i++){const q=p[i],r=p[(i+1)%4];arr.push({pts:[[...q,lo],[...r,lo],[...r,hi],[...q,hi]],color:col})}arr.push({pts:p.map(q=>[...q,lo]),color:col},{pts:p.map(q=>[...q,hi]),color:col})};
 const ceiling=[];make(ceiling,x0,y0,x1,y1,z,z+12,color.white);const border=req.border_width_mm??125;
 make(ceiling,x0,y0,x1,y0+border,z-18,z,color.green);make(ceiling,x0,y1-border,x1,y1,z-18,z,color.green);make(ceiling,x0,y0+border,x0+border,y1-border,z-18,z,color.green);make(ceiling,x1-border,y0+border,x1,y1-border,z-18,z,color.green);
 const xa=x0+pad,xb=x1-pad,ya=y0+pad,yb=y1-pad,feed=[xb,cy]; // schematic, not an electrical survey
 const defs={
  linear:{name:'Прямой чёрный трек',segments:[[[xa,cy],[xb,cy]]]},
  l_shape:{name:'Г-образный трек',segments:[[[xa,cy],[xb,cy]],[[xb,cy],[xb,yb]]]},
  t_shape:{name:'Т-образный трек',segments:[[[xa,cy],[xb,cy]],[[cx,ya],[cx,yb]]]},
  parallel:{name:'Два параллельных трека',segments:[[[xa,cy-650],[xb,cy-650]],[[xa,cy+650],[xb,cy+650]],[[xb,cy-650],[xb,cy+650]]]},
  frame:{name:'Прямоугольная система',segments:[[[xa,ya],[xb,ya]],[[xb,ya],[xb,yb]],[[xb,yb],[xa,yb]],[[xa,yb],[xa,ya]]]},
  white_linear:{name:'Прямой белый трек',segments:[[[xa,cy],[xb,cy]]],white:true}
 };
 const designs={};
 for(const id of req.schemes){const def=defs[id];if(!def)continue;const surfaces=[],fixtures=[],col=def.white?color.white:color.black;
  for(const [a,b] of def.segments){const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len;
   make(surfaces,Math.min(a[0],b[0])-20,Math.min(a[1],b[1])-20,Math.max(a[0],b[0])+20,Math.max(a[1],b[1])+20,z-35,z,col);
   if(len<850)continue;
   const cnt=Math.max(2,Math.floor(len/620));
   for(let j=0;j<cnt;j++){const f=(j+.5)/cnt,x=a[0]+dx*f,y=a[1]+dy*f,type=j%2===1?'diffuse':'spot';fixtures.push({x,y,type,axis:[ux,uy]});
    if(type==='diffuse'){const half=Math.min(210,len/cnt*.33),xx=Math.abs(ux)*half+Math.abs(uy)*16,yy=Math.abs(uy)*half+Math.abs(ux)*16;make(surfaces,x-xx,y-yy,x+xx,y+yy,z-45,z-35,color.light)}
    else{const lo=z-115,hi=z-35,r=34,n=16,ring=Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),y+r*Math.sin(i*2*Math.PI/n)]);for(let i=0;i<n;i++){const a=ring[i],b=ring[(i+1)%n];surfaces.push({pts:[[...a,lo],[...b,lo],[...b,hi],[...a,hi]],color:col});surfaces.push({pts:[[x,y,lo],[...a,lo],[...b,lo]],color:color.light})}}
   }
  }
  designs[id]={...def,surfaces,fixtures,total_length_mm:def.segments.reduce((v,[a,b])=>v+Math.hypot(b[0]-a[0],b[1]-a[1]),0)};
 }
 W.living_lighting={...req,region,z,ceiling,designs,feed_estimate:feed,placement_status:'provisional_main_zone_only',border_width_mm:border,actual_finish_geometry_status:'photo_inspired_not_measured'};
 const near=D.root_faces_2018.find(f=>f.id===3437215);if(near&&ward){const n=ext(near.loops.flat(),1)[0],w=ward.contour[0][0],left=x0+60,poly=[[left,n],[w,n],[w,y0],[x1,y0],[x1,y1],[x0,y1],[x0,n+250],[left,n+250]],closed=[...poly,poly[0]];
  E.floors.push({id:-9500,rings:[closed],area:area(poly)/1e6,source_status:'approximate_archive_contour'});
  E.room_geometry['5']={floor_id:-9500,bounds:bounds(poly),area_m2:area(poly)/1e6,source_status:'approximate_archive_contour',status:'provisional_living_excludes_wardrobe_envelope'};
 }
}


// The only geometry for a window assembly is built from its frame bounds.
// Pane counts are photo observations; profile thickness and equal spacing are visual symbols.
function windowFaces(a,b,low,high,count,plane,add,side){
 assert(b>a&&high>low&&Number.isInteger(count)&&count>0,'оконный блок');
 const p=Math.min(48,(b-a)/(count*8),(high-low)/8),step=(b-a)/count;
 const part=(u,v,l,h,kind)=>{if(v>u&&h>l)add([plane(u,l),plane(v,l),plane(v,h),plane(u,h)],kind,side,'visual_profile_unmeasured')};
 part(a,b,low,low+p,'frame');part(a,b,high-p,high,'frame');
 for(let i=0;i<count;i++){
  const u=a+i*step,v=a+(i+1)*step,lo=u+(i===0?p:p/2),hi=v-(i===count-1?p:p/2);
  part(u,lo,low+p,high-p,'frame');part(hi,v,low+p,high-p,'frame');
  part(lo,hi,low+p,high-p,'glass');
 }
 return {pane_count:count,division_status:'photo_count_visual_spacing',profile_mm:null,visual_profile_mm:p};
}
function cylinderFaces(x,y,z0,z1,r,add){
 assert([x,y,z0,z1,r].every(Number.isFinite)&&z1>z0&&r>0,'труба');
 const ring=Array.from({length:24},(_,i)=>[x+r*Math.cos(i*Math.PI/12),y+r*Math.sin(i*Math.PI/12)]);
 for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];add([[...a,z0],[...b,z0],[...b,z1],[...a,z1]],'pipe','far','measured');}
 add(ring.map(q=>[...q,z1]),'pipe','far','measured');
 return ring;
}

// Separate the measured sill and frame height from the unmeasured frame bottom.
function windowVertical(rec,z,H){
 const sill=rec.sill_top_z_mm??rec.archive_sill_z_mm;
 const bottom=rec.frame_bottom_z_mm??sill;
 const height=rec.frame_height_mm??(rec.archive_head_z_mm-rec.archive_sill_z_mm);
 assert([sill,bottom,height].every(Number.isFinite)&&sill>=0&&bottom>=0&&height>0&&bottom+height<=H,'вертикальная цепочка окна');
 return {sill_z:z+sill,frame_bottom_z:z+bottom,head_z:z+bottom+height,frame_height_mm:height,sill_status:rec.sill_top_z_mm==null?'archive':'measured',frame_height_status:rec.frame_height_mm==null?'archive':'measured',frame_bottom_status:rec.frame_bottom_z_mm==null?'conditional':'measured'};
}

/* Canonical structural data and calculated dimensions. Source geometries are
   imported once, rather than being opened as an independent working model. */
function restoreLivingRightWall(D){
 const E=D.engineering,M=D.models[1],W=D.working;
 const f=D.root_faces_2018.find(x=>x.id===3440234),cap=D.root_faces_2018.find(x=>x.id===3439594),near=D.root_faces_2018.find(x=>x.id===3437215),far=D.root_faces_2018.find(x=>x.id===3437137);
 if(!f||!cap||!near||!far)return;
 const [x0,x1]=ext(cap.loops.flat(),0),[y0,y1]=ext(cap.loops.flat(),1),[z0,z1]=ext(f.loops.flat(),2),yn=ext(near.loops.flat(),1)[0],yf=ext(far.loops.flat(),1)[0],t=x1-x0;
 assert(t>0&&y1>y0&&z1>z0&&eq(x0,ext(f.loops.flat(),0)[0],.1),'сечение правой стены');
 E.inferred_walls=E.inferred_walls.filter(x=>x.source_face!==cap.id);
 const col=[35,65,52,255],records=[];
 function section(id,ya,yb,source,solid){
  const ring=[[x0,ya],[x1,ya],[x1,yb],[x0,yb],[x0,ya]],record={id,room_ids:[5,7],section:ring,vertical_range_mm:[z0,z1],source_status:source,field_verified:false,opening_status:solid?'source_supported':'unknown',source_refs:[f.id,cap.id]};
  records.push(record);
  if(solid)E.walls.push([ring]);else E.inferred_walls.push({id,rings:[ring],status:'calculated_unverified',source_face:null});
  const add=pts=>W.surfaces.push({pts,color:col,kind:'wall',side:'living_right',status:source,entity_id:id});
  if(!solid)add([[x0,ya,z0],[x0,yb,z0],[x0,yb,z1],[x0,ya,z1]]);
  add([[x1,ya,z0],[x1,yb,z0],[x1,yb,z1],[x1,ya,z1]]);
  add([[x0,ya,z0],[x1,ya,z0],[x1,ya,z1],[x0,ya,z1]]);
  add([[x0,yb,z0],[x1,yb,z0],[x1,yb,z1],[x0,yb,z1]]);
  if(!solid)add([[x0,ya,z1],[x0,yb,z1],[x1,yb,z1],[x1,ya,z1]]);
 }
 section('wall-living-right-core',y0,y1,'archive_section_reconstructed',true);
 // The adjacent spans are candidate closures; actual openings are not known.
 // They are explicitly yellow in the drawing and separately labelled in the database.
 if(y0>yn)section('wall-living-right-near',yn,y0,'calculated_unverified',false);
 if(yf>y1)section('wall-living-right-far',y1,yf,'calculated_unverified',false);
 W.wall_sections=[...(W.wall_sections||[]),...records];
 const row=(n,v)=>[n,Math.round(v*10)/10,'расчёт — не уточнено'];
 const group=E.face_to_wall[String(f.id)];if(group!=null){E.wallgroups[group].room_id=5;E.wallgroups[group].side='right';W.face_measurements[group]=[row('Длина основного участка',y1-y0),row('Толщина по сечению',t),row('Высота',z1-z0),row('Полная расчётная длина правой границы',yf-yn),row('Участок до основной стены',y0-yn),row('Участок после основной стены',yf-y1)];}
 let id=-9600;const dim=(a,b,label,off)=>M.dims.push({id:id--,a:[...a,z0],b:[...b,z0],length_mm:Math.hypot(b[0]-a[0],b[1]-a[1]),label,offset_mm:off,room_id:5,source_status:'calculated_unverified'});
 dim([x0,yn],[x0,yf],'Правая граница',-690);dim([x0,y0],[x0,y1],'Участок правой стены',-370);dim([x0,(y0+y1)/2],[x1,(y0+y1)/2],'Толщина правой стены',-210);
 for(const rec of records.filter(r=>r.opening_status==='unknown')){const n=rec.section[0],p=rec.section[3],face=-9700-id;const a=[n[0],n[1]],b=[p[0],p[1]],key=rec.id;M.segments.push({id:face,a,b,length:Math.hypot(b[0]-a[0],b[1]-a[1]),source_status:'calculated_unverified'});E.face_to_wall[String(face)]=key;E.wallgroups[key]={faces:[face],rings:[[[[0,0],[b[1]-a[1],0],[b[1]-a[1],z1-z0],[0,z1-z0]]]],width:b[1]-a[1],height:z1-z0,room_id:5,side:'right'};W.face_measurements[key]=[row('Длина участка',b[1]-a[1]),row('Толщина',t),row('Высота',z1-z0),['Проёмы',null,'не уточнено']];id--;}
 const room=E.room_geometry['5'];if(room){const n=room.bounds;dim([n[0],n[3]],[n[2],n[3]],'Ширина',-500);dim([n[0],n[1]],[n[0],n[3]],'Длина',-500);}
}
function triangulateFace(loops,normal){
 const axes=normal.map(Math.abs),[u,v]=[0,1,2].filter(j=>j!==axes.indexOf(Math.max(...axes))),eps=1e-6,edges=[],xs=[];
 for(const raw of loops){const ring=raw.filter(p=>p.length>=3&&p.every(Number.isFinite));if(ring.length<3)continue;
  for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];xs.push(a[u]);if(Math.abs(a[u]-b[u])>eps)edges.push({a,b});}
 }
 xs.sort((a,b)=>a-b);const uniq=xs.filter((x,i)=>!i||x-xs[i-1]>eps),out=[];
 const at=(e,x)=>{const t=(x-e.a[u])/(e.b[u]-e.a[u]);return e.a.map((p,j)=>p+(e.b[j]-p)*t);};
 const emit=(a,b,c)=>{const n=Math.abs((b[u]-a[u])*(c[v]-a[v])-(b[v]-a[v])*(c[u]-a[u]));if(n>eps)out.push([a,b,c]);};
 for(let i=1;i<uniq.length;i++){const l=uniq[i-1],r=uniq[i],m=(l+r)/2;
  const hit=edges.filter(e=>Math.min(e.a[u],e.b[u])<m&&Math.max(e.a[u],e.b[u])>m).map(e=>({e,y:at(e,m)[v]})).sort((a,b)=>a.y-b.y);
  if(hit.length%2)continue;
  for(let k=0;k<hit.length;k+=2){const a=at(hit[k].e,l),b=at(hit[k].e,r),c=at(hit[k+1].e,r),d=at(hit[k+1].e,l);emit(a,b,c);emit(a,c,d);}
 }
 return out;
}
// Subtract existing coplanar archived triangles from the reconstructed wall
// sides. This fills only missing portions and avoids overlapping surfaces.
function missingWallSides(outline,z0,z1,existing,internalContact=()=>false){
 const result=[],eps=1e-6;
 const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
 const clip=(poly,a,b,sign)=>{
  const out=[];for(let i=0;i<poly.length;i++){
   const p=poly[i],q=poly[(i+1)%poly.length],u=sign*cross(a,b,p),v=sign*cross(a,b,q);
   if(u>=-eps)out.push(p);
   if((u>eps&&v< -eps)||(u< -eps&&v>eps)){const t=u/(u-v);out.push([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])]);}
  }
  return out.length>=3&&area(out)>eps?out:[];
 };
 const subtract=(poly,tri)=>{
  const sign=cross(tri[0],tri[1],tri[2])>=0?1:-1;let inside=poly;const outside=[];
  for(let i=0;i<3&&inside.length;i++){const a=tri[i],b=tri[(i+1)%3],part=clip(inside,a,b,-sign);if(part.length)outside.push(part);inside=clip(inside,a,b,sign);}
  return outside;
 };
 for(let i=0;i<outline.length;i++){
  const a=outline[i],b=outline[(i+1)%outline.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<eps)continue;
  if(internalContact(a,b))continue;
  const u=[(b[0]-a[0])/L,(b[1]-a[1])/L],project=p=>[(p[0]-a[0])*u[0]+(p[1]-a[1])*u[1],p[2]],world=p=>[a[0]+p[0]*u[0],a[1]+p[0]*u[1],p[1]];
  let pieces=[[[0,z0],[L,z0],[L,z1],[0,z1]]];
  for(const t of existing){
   if(t.length!==3||!t.every(p=>Math.abs((p[0]-a[0])*u[1]-(p[1]-a[1])*u[0])<.01))continue;
   const q=t.map(project);if(area(q)<eps||Math.max(...q.map(p=>p[0]))<=0||Math.min(...q.map(p=>p[0]))>=L||Math.max(...q.map(p=>p[1]))<=z0||Math.min(...q.map(p=>p[1]))>=z1)continue;
   pieces=pieces.flatMap(p=>subtract(p,q));if(!pieces.length)break;
  }
  for(const p of pieces)for(let j=1;j+1<p.length;j++)if(area([p[0],p[j],p[j+1]])>eps)result.push([p[0],p[j],p[j+1]].map(world));
 }
 return result;
}
function restoreBathroomPartition(db){
 const r=db.records,id='wall-bathroom-corridor-shaft',refs=[3436898,3436891,3436650,3437971,3438171];
 const [inner,step,outer,office,jamb]=refs.map(id=>r.segments.find(v=>v.id===id));
 if(!inner||!step||!outer||!office||!jamb)return false;
 const a=inner.a.slice(0,2),b=jamb.a.slice(0,2),c=outer.a.slice(0,2),d=[office.b[0],office.a[1]],f=inner.b.slice(0,2);
 // Join the current office-side wall edge rather than the obsolete
 // archival rectangle. The door ends at the original jamb.
 const neighbor=r.walls.find(w=>w.id==='wall-section-6'),cap=r.architecture.find(w=>w.id==='face-3438001');
 const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
 const capPts=cap?.triangles.flat()||[];
 // The archived cap supplies the common seam endpoint, while the
 // finished office plane supplies its Y. Do not select an arbitrary
 // nearby vertex of the shaft itself (that leaves a triangular gap).
 const edges=neighbor?.rings.flatMap(ring=>ring.map((p,i)=>[p,ring[(i+1)%ring.length]]))||[];
 const contact=[...new Map(edges.map(e=>distance(e[0],f)<.01?e:distance(e[1],f)<.01?[e[1],e[0]]:null).filter(e=>e&&Math.abs(e[1][1]-d[1])<.01&&capPts.some(p=>distance(p,e[1])<.01)).map(e=>[JSON.stringify(e),e])).values()];
 assert(contact.length===1&&capPts.some(p=>distance(p,f)<.01),'bathroom shaft common section contact requires source evidence');
 const [oldF,near]=contact[0];
 assert(near[0]<f[0]&&near[1]===d[1],'bathroom shaft seam endpoint must be on office plane');
 neighbor.rings=neighbor.rings.map(ring=>ring.map(p=>distance(p,oldF)<1e-8?f:p));
 neighbor.source_refs=[...new Set([...(neighbor.source_refs||[]),cap.id,'face-3436869','working-face-1'])];
 neighbor.source_status='derived_from_common_bathroom_partition_contact';neighbor.field_verified=false;
 const outerFace=r.architecture.find(v=>v.id==='face-3436650');
 const chain=outerFace?[...new Map(outerFace.triangles.flat().filter(p=>p[1]>=b[1]-.001&&p[1]<=c[1]+.001).map(p=>[p.slice(0,2).map(v=>v.toFixed(5)).join(','),p.slice(0,2)])).values()].sort((p,q)=>p[1]-q[1]):[b,c];
 assert(chain.length>=2&&Math.hypot(chain[0][0]-b[0],chain[0][1]-b[1])<.01&&Math.hypot(chain.at(-1)[0]-c[0],chain.at(-1)[1]-c[1])<.01,'shaft wall finished face chain');
 const q=near,outline=[a,...chain,d,q,f].filter((p,i,all)=>i===0||Math.hypot(p[0]-all[i-1][0],p[1]-all[i-1][1])>.01);
 if(!outline.flat().every(Number.isFinite)||b[0]<=a[0]||Math.abs(b[1]-a[1])>2||d[1]<=f[1]||Math.abs(step.b[0]-a[0])>2||area(outline)<=0)return false;
 const arch=r.architecture.find(v=>v.source_ref===3436898||v.id==='face-3436898');
 if(!arch?.triangles?.length)return false;
 const zs=arch.triangles.flat().map(p=>p[2]),z0=Math.min(...zs),z1=Math.max(...zs),status='calculated_unverified';
 if(!Number.isFinite(z0)||!Number.isFinite(z1)||z1-z0<1800)return false;
 const ring=[...outline,outline[0]],triangles=[];
 for(const z of [z0,z1])triangles.push(...triangulateFace([outline.map(p=>[...p,z])],[0,0,1]));
 if(!triangles.length)return false;
 const archived=r.architecture.filter(w=>w.id!==id&&['wall','architecture','reveal'].includes(w.kind)).flatMap(w=>w.triangles||[]);
 triangles.push(...missingWallSides(outline,z0,z1,archived,(p,q)=>p===near&&q===f||p===f&&q===near));
 r.walls=r.walls.filter(w=>w.id!==id);r.uncertain_walls=r.uncertain_walls.filter(w=>w.id!==id);r.architecture=r.architecture.filter(w=>w.id!==id);
 r.walls.push({id,rings:[ring],source_status:status,field_verified:false,source_refs:[...refs,cap.id,neighbor.id],internal_contact:{neighbor_id:neighbor.id,edge:[near,f],source_refs:[cap.id,'face-3436869','working-face-1'],field_verified:false},room_ids:[2,3,4],vertical_range_mm:[z0,z1],opening_status:'source_wall_geometry'});
 r.architecture.push({id,kind:'wall',source_status:status,color:[229,230,224,255],source_refs:[...refs,cap.id,neighbor.id],field_verified:false,triangles});return true;
}
function alignBathroomFixtures(db){
 const r=db.records,room=r.rooms.find(x=>x.id===2),wall=r.segments.find(x=>x.id===3436898),back=r.segments.find(x=>x.id===3436869);
 const vanity=r.photo_objects.find(x=>x.id===1015),mirror=r.photo_objects.find(x=>x.id===1016),socket=r.photo_objects.find(x=>x.id===1017);
 if(!room?.geometry||!wall||!back||!vanity||!mirror||!socket)return false;
 const right=wall.a[0],rear=back.a[1],left=room.geometry.bounds[0],status='visual_estimate_not_verified';
 if(![right,rear,left].every(Number.isFinite)||right-left<1100)return false;
 const partBounds=parts=>[Array.from({length:3},(_,i)=>Math.min(...parts.map(p=>p[i]))),Array.from({length:3},(_,i)=>Math.max(...parts.map(p=>p[i]+p[i+3])))];
 const protectedObject=o=>o.field_verified===true||o.geometry_verified===true||o.source_status==='owner_confirmed'||o.status==='owner_confirmed'||Array.isArray(o.actual_coordinates_mm)||Array.isArray(o.actual_dimensions_mm);
 const relocate=(o,dx,dy)=>{if(protectedObject(o))return; o.parts=o.parts.map(p=>[p[0]+dx,p[1]+dy,...p.slice(2)]);o.preview_bounds=partBounds(o.parts);o.plan_rings=rectangleOutline(o.parts.map(([x,y,z,dx,dy])=>[x,y,x+dx,y+dy]));o.geometry_status=status;};
 // Photo shows the cabinet flush against the tiled right and back walls,
 // with the toilet to the left. Retain its estimated size, not the bad origin.
 const vb=partBounds(vanity.parts),dx=right-2-vb[1][0],dy=rear-2-vb[1][1];relocate(vanity,dx,dy);
 const mb=partBounds(mirror.parts),aligned=partBounds(vanity.parts),newCenter=(aligned[0][0]+aligned[1][0])/2;relocate(mirror,newCenter-(mb[0][0]+mb[1][0])/2,rear-2-mb[1][1]);
 const sb=partBounds(socket.parts);relocate(socket,right-2-sb[1][0],0);
 if(!protectedObject(vanity)){vanity.anchor=vanity.anchor||'По фото: вплотную к правой и задней стенам; габариты расчётные.';if(vanity.part_shapes?.length!==vanity.parts.length)vanity.part_shapes=vanity.parts.map((_,i)=>i===5?'basin':'box');}
 if(!protectedObject(mirror)){mirror.anchor='По фото: овальное зеркало над раковиной, привязка расчётная.';mirror.part_shapes=['ellipse_y'];}
 if(!protectedObject(socket))socket.anchor='По фото: на правой стене рядом с тумбой; высота и продольная привязка не измерены.';
 for(const o of r.photo_objects.filter(q=>q.room===2)){
 if(!protectedObject(o)){o.preview_bounds=partBounds(o.parts);o.plan_rings=rectangleOutline(o.parts.map(([x,y,z,dx,dy])=>[x,y,x+dx,y+dy]));}
 }
 // Toilet visible to the left of the vanity. Model only a plausible visual
 // placeholder constrained by available space. Do not claim a measured size.
 const gap=aligned[0][0]-left;
 const floor=r.architecture.find(q=>q.id==='floor-room-2'),z=floor?.triangles?.[0]?.[0]?.[2];
 if(gap>320&&Number.isFinite(z)){
 const width=Math.min(395,gap-30),x=left+(gap-width)/2,y=rear-690;
 const parts=[[x+width*.18,y+100,z,width*.64,470,350,'#f1f0eb'],[x,y+20,z+320,width,510,125,'#eeeae1'],[x+8,y+30,z+437,width-16,470,23,'#63442e'],[x+20,rear-195,z+420,width-40,190,340,'#f2f0ec']];
 const o={id:1018,room:2,name:'Унитаз (визуальная реконструкция)',anchor:'Слева от тумбы на фотографии. Модель и размеры не идентифицированы.',photos:[1,2],status:'photo_observed',geometry_status:status,actual_dimensions_mm:null,actual_coordinates_mm:null,parts,part_shapes:['oval_z','basin','seat','box'],preview_bounds:partBounds(parts)};
 if(!r.photo_objects.some(q=>q.id===1018)){o.plan_rings=rectangleOutline(parts.map(([x,y,z,dx,dy])=>[x,y,x+dx,y+dy]));r.photo_objects.push(o);}
 }
 return true;
}
function restoreBathroomFloor(db){
 const r=db.records,room=r.rooms.find(x=>x.id===2);
 if(!room)return false;
 const existing=room.geometry&&r.floors.find(f=>f.id===room.geometry.floor_id);
 if(existing?.rings?.[0]?.length>=4&&existing.area>0)return false;
 // The archived internal wall segments already define the bathroom.
 // Bridge only the real door and window along the clear-floor perimeter.
 // No measurements or coordinates are embedded in public source code.
 const refs=[[3436929,'b'],[3436929,'a'],[3436921,'a'],[3438171,'b'],[3436891,'b'],[3436898,'b'],[3436869,'b'],[3438128,'a'],[3438139,'b']];
 const outline=refs.map(([id,end])=>r.segments.find(s=>s.id===id)?.[end]?.slice(0,2));
 if(outline.some(p=>!p||p.length!==2||!p.every(Number.isFinite)))return false;
 const base=r.architecture.find(f=>f.source_ref===3436929||f.id==='face-3436929');
 const z=base&&Math.min(...base.triangles.flat().map(p=>p[2]));
 if(!Number.isFinite(z))return false;
 const gross=area(outline)/1e6,b=bounds(outline);
 if(gross<=0||b[2]<=b[0]||b[3]<=b[1])return false;
 const ring=[...outline,outline[0]],floorId=-9802,status='calculated_unverified',source_refs=[...new Set(refs.map(v=>v[0]))];
 const triangles=triangulateFace([outline.map(p=>[...p,z])],[0,0,1]);
 if(!triangles.length)return false;
 const ta=triangles.reduce((sum,t)=>sum+area(t.map(p=>p.slice(0,2))),0)/1e6;
 assert(Math.abs(ta-gross)<1e-6,'контур пола ванной');
 r.floors=r.floors.filter(f=>f.id!==floorId);
 r.floors.push({id:floorId,rings:[ring],area:gross,source_status:status,source_refs});
 room.geometry={floor_id:floorId,bounds:b,area_m2:gross,status:'archive_wall_contour_reconstructed',source_status:status,source_refs};
 r.architecture=r.architecture.filter(f=>f.id!=='floor-room-2');
 r.architecture.push({id:'floor-room-2',kind:'floor',source_status:status,color:[166,133,98,255],triangles});
 const labels=['Стена у ванны','Простенок до дверного проёма','Дверной проём по архиву','Простенок у выступа','Глубина выступа','Стена до выступа','Простенок у окна','Оконный проём по архиву','Простенок у ванны'];
 r.measurements=r.measurements.filter(d=>!(d.id<=-98020&&d.id>=-98028&&d.room_id===2));
 for(let i=0;i<outline.length;i++){const a=outline[i],b=outline[(i+1)%outline.length];r.measurements.push({id:-98020-i,room_id:2,a:[...a,z],b:[...b,z],length_mm:Math.hypot(b[0]-a[0],b[1]-a[1]),label:labels[i],offset_mm:210,source_status:status,observed_mm:null});}
 return true;
}
function makeDatabase(geom,survey){
 const D=geom.data,E=D.engineering,M=D.models[1],W=D.working,cp=o=>JSON.parse(JSON.stringify(o));
 const rooms=D.user_confirmations.rooms.map(r=>({...r,geometry:E.room_geometry[String(r.id)]||null,measurement:D.room_measurements[String(r.id)]||null,working:W.rooms[String(r.id)]||null}));
 const walls=E.walls.map((rings,i)=>{const w=(W.wall_sections||[]).find(w=>JSON.stringify(w.section)===JSON.stringify(rings[0]));return {id:w?.id||'wall-section-'+i,rings,source_status:w?.source_status||'imported_working_section',field_verified:false,...(w?{source_refs:w.source_refs,room_ids:w.room_ids,vertical_range_mm:w.vertical_range_mm,opening_status:w.opening_status}:{})};});
 const uncertain=E.inferred_walls.map((f,i)=>({...f,id:f.id||'unverified-section-'+i,field_verified:false,source_status:f.status||'unverified'}));
 const elevations=Object.entries(E.wallgroups).map(([id,f])=>({id,geometry:f,measurements:W.face_measurements[id]||[]}));
 const windows=E.windows.map(w=>({...w,source_status:w.source_status||'imported',field_verified:w.source_status?.startsWith('measured')||false}));
 const objects=E.objects.map(o=>({...o,source_status:o.source_status||'imported',field_verified:false,asset_translation_mm:geom.point([0,0,0],o.id)}));
 const architecture=[];
 for(const f of D.root_faces_2018){const triangles=triangulateFace(f.loops,f.normal).filter(t=>!geom.dropTriangle(t)).map(t=>t.map(p=>geom.point(p)));
  if(!triangles.length)continue;
  const p=triangles[0][0],horizontal=Math.abs(f.normal[2])>.8,living=p[0]>3300&&p[0]<7000&&p[1]>8300&&p[1]<14300;
  const color=horizontal?(p[2]<150?[166,133,98,255]:[235,233,226,255]):living?[35,65,52,255]:[229,230,224,255];
  architecture.push({id:'face-'+f.id,source_ref:f.id,kind:'architecture',source_status:'imported_geometry',color,triangles});
 }
 for(const [i,f] of W.surfaces.entries()){const normal=[0,1,2].map(j=>{const a=f.pts[0],b=f.pts[1],c=f.pts[2],k=(j+1)%3,l=(j+2)%3;return (b[k]-a[k])*(c[l]-a[l])-(b[l]-a[l])*(c[k]-a[k]);});const triangles=triangulateFace([f.pts],normal);if(triangles.length)architecture.push({id:(f.entity_id||'working-face')+'-'+i,kind:f.kind,source_status:f.status||'working',color:f.color,triangles});}
 const floorMap=new Map(E.floors.map(f=>[String(f.id),f]));for(const room of rooms){const rg=room.geometry,f=rg&&floorMap.get(String(rg.floor_id));if(!f||![5,2].includes(room.id))continue;const triangles=triangulateFace(f.rings.map(r=>r.map(p=>[...p,17.07])),[0,0,1]);if(triangles.length)architecture.push({id:'floor-room-'+room.id,kind:'floor',source_status:f.source_status||'imported',color:[166,133,98,255],triangles});}
 const {models,root_faces_2018,engineering,working,room_measurements,photo_layer,user_confirmations,source_records,...base}=D;
 const db={schema:'home-twin-apartment',version:1,unit:'mm',revision:'2026-12-11-r19',survey:cp(survey),
  records:{rooms,walls,uncertain_walls:uncertain,elevations,windows,floors:E.floors,objects,photo_objects:D.photo_layer.objects,measurements:M.dims,segments:M.segments,context:M.context,faces:M.faces,architecture,engineering_observations:D.user_confirmations.known_objects||[],plan_features:W.plan_features,lighting:W.living_lighting||null},
  meta:{base,user:{...user_confirmations,rooms:undefined,known_objects:undefined},photo:{...photo_layer,objects:undefined},model:{...M,segments:undefined,faces:undefined,dims:undefined,context:undefined},engineering:{...E,walls:undefined,inferred_walls:undefined,wallgroups:undefined,windows:undefined,floors:undefined,objects:undefined,room_geometry:undefined},working:{...W,rooms:undefined,surfaces:undefined,face_measurements:undefined,plan_features:undefined,living_lighting:undefined},skip_asset_ids:[...geom.skipObjects],source_records:source_records||{}}};
 assert(rooms.length>=8&&walls.length>0&&architecture.length>0,'полнота базы');
 restoreBathroomFloor(db);
 restoreBathroomPartition(db);
 applyBathroomShaftSurvey(db);
 alignBathroomFixtures(db);
 ensureCanonicalRoomFloors(db);
 mountBathroomRobes(db);
 completeBathroomDetails(db);
 reconstructBathroomTub(db);
 reconstructBathroomDoor(db);
 reconstructLivingDoor(db);
 reconstructBedroomDoor(db);
 instantiateSharedInteriorDoors(db);
 completeSharedWoodFloor(db);
 completeDoorwayFloorTransitions(db);
 completeEntryBaseboards(db);
 inventoryApartment(db);
 return cp(db);
}

// Owner measurements and world-coordinate geometry share one calculation.
function entryConstraints(db){
 const r=db.records,e=db.survey.photo_surveys.find(q=>q.feature_id==='apartment-entrance-zone'),m=e?.owner_measurements_mm;
 if(!m)return null;
 const room=r.rooms.find(q=>q.id===3),floor=r.floors.find(q=>q.id===room.geometry.floor_id);
 const anchor=e.coordinate_reference.working_world_anchor_mm,dir=e.coordinate_reference.working_world_direction;
 const cut=anchor[0]+dir[0]*m.floor_transition_from_corner,clear=m.transition_clear_width_between_baseboards,baseboard=m.baseboard_projection;
 assert([cut,clear,baseboard].every(Number.isFinite)&&clear>0&&baseboard>=0,'entrance observations');
 const ys=floor.rings[0].slice(0,-1).flatMap((a,i)=>{const b=floor.rings[0][i+1];return (a[0]<=cut&&b[0]>cut||b[0]<=cut&&a[0]>cut)?[a[1]+(b[1]-a[1])*(cut-a[0])/(b[0]-a[0])]:[]}).sort((a,b)=>a-b);
 assert(ys.length===2,'entrance cross-section must have two boundaries');
 const width=clear+2*baseboard,actual=ys[1]-ys[0];
 return {cut,clear,baseboard,width,actual,residual:actual-width,near:ys[0]+baseboard,far:ys[0]+baseboard+clear,measured_target_wall_points:[[cut,ys[0]],[cut,ys[0]+width]],actual_wall_points:ys.map(y=>[cut,y]),world_anchor_status:e.coordinate_reference.working_anchor_status};
}
// One measured entrance survey is authoritative; room, finish and plan values
// are derived projections, not separately editable measurements.
function syncEntryMeasurements(db){
 const r=db.records,e=db.survey.photo_surveys?.find(q=>q.feature_id==='apartment-entrance-zone');
 if(!e)return;
 const room=r.rooms.find(q=>q.id===3),z=room?.measurement?.entrance_zone;
 const f=r.floor_finishes?.find(q=>q.id==='entrance-wood-look-tile'),m=e.owner_measurements_mm;
 if(!z||!f||!m)return;
 const c=entryConstraints(db),tiles=e.floor.tile_dimensions_mm;
 assert(c&&m.floor_transition_from_corner>0&&Array.isArray(tiles)&&tiles.length===2&&tiles.every(v=>Number.isFinite(v)&&v>0),'entrance canonical measurements');
 assert(e.baseboard?.both_sides_equal_assumption===true,'independent baseboard projections require an explicit dimension chain');
 Object.assign(e.floor.transition,{distance_along_wall_mm:m.floor_transition_from_corner,width_mm:c.clear,wall_to_wall_mm:c.width,wall_to_wall_status:'calculated_from_clear_span_and_baseboard_projections',working_world_x_mm:c.cut,working_strip_length_mm:c.clear,working_actual_wall_width_mm:c.actual,working_width_residual_mm:c.residual});
 Object.assign(e.floor,{entry_clear_width_mm:c.width});
 e.baseboard.projection_mm=c.baseboard;
 Object.assign(z,{transition_from_right_wall_corner_mm:m.floor_transition_from_corner,entry_width_mm:c.width,clear_between_baseboards_mm:c.clear,baseboard_projection_mm:c.baseboard,tile_dimensions_mm:[...tiles],working_world_anchor_mm:[...e.coordinate_reference.working_world_anchor_mm],working_transition_x_mm:c.cut,working_actual_wall_width_mm:c.actual,working_width_residual_mm:c.residual});
 Object.assign(f,{actual_dimensions_mm:[...tiles],working_transition_x_mm:c.cut,transition_clear_width_mm:c.clear,transition_baseboard_projection_mm:c.baseboard,transition_wall_width_mm:c.width,transition_width_source:'derived_from_canonical_entrance_survey'});
 if(f.baseboard)Object.assign(f.baseboard,{projection_mm:c.baseboard,actual_height_mm:e.baseboard.height_mm??null,working_height_mm:e.baseboard.height_mm??f.baseboard.working_height_mm,height_status:e.baseboard.height_mm!=null?'owner_measured':'photo_estimate_not_measured'});
 if(Number.isFinite(e.floor.joint_mm))f.working_joint_mm=e.floor.joint_mm;
 e.floor.transition.working_actual_wall_points=c.actual_wall_points;
 e.floor.transition.working_measured_target_wall_points=c.measured_target_wall_points;
 // Plan and 3D consume the same canonical finish; unresolved boundary placement
 // remains a strict geometric residual, never a copied successful value.
}

 // Split shared triangle edges at collinear vertices; keep only boundary edges.
function projectedWallOutline(tris,axis,reverse=false){
  const vertices=new Map(),edges=new Map(),key=p=>p.map(v=>Math.round(v*1e6)/1e6).join(',');
  const pts=tris.flat().map(p=>[p[axis],p[2]]),lo=Math.min(...pts.map(p=>p[0])),hi=Math.max(...pts.map(p=>p[0]));
  const ts=tris.map(t=>t.map(p=>[reverse?hi-p[axis]:p[axis]-lo,p[2]]));
  for(const p of ts.flat())vertices.set(key(p),p);
  for(const t of ts)for(let i=0;i<3;i++){
   const p=t[i],q=t[(i+1)%3],dx=q[0]-p[0],dy=q[1]-p[1],l=dx*dx+dy*dy;if(l<1e-12)continue;
   const cuts=[...vertices].map(([k,v])=>({k,t:((v[0]-p[0])*dx+(v[1]-p[1])*dy)/l,cross:Math.abs((v[0]-p[0])*dy-(v[1]-p[1])*dx)/Math.sqrt(l)})).filter(v=>v.cross<1e-6&&v.t>=-1e-9&&v.t<=1+1e-9).sort((a,b)=>a.t-b.t);
   for(let j=1;j<cuts.length;j++){const pair=[cuts[j-1].k,cuts[j].k].sort(),k=pair.join('|');if(pair[0]===pair[1])continue;if(edges.has(k))edges.delete(k);else edges.set(k,pair);}
  }
  const rings=[];
  while(edges.size){const [k,pair]=edges.entries().next().value;edges.delete(k);const chain=[...pair];
   while(chain.at(-1)!==chain[0]){const next=[...edges].find(([,e])=>e.includes(chain.at(-1)));assert(next,'open projected wall boundary');edges.delete(next[0]);chain.push(next[1].find(v=>v!==chain.at(-1)));assert(chain.length<=vertices.size+1,'invalid projected wall boundary');}
   rings.push(chain.map(k=>vertices.get(k)));
  }
  return {rings,width:hi-lo,height:Math.max(...pts.map(p=>p[1]))-Math.min(...pts.map(p=>p[1]))};
 }

function syncEntryProjections(db){
 const r=db.records,a=r.rooms.find(q=>q.id===3)?.measurement?.upper_entrance_recess;
 if(!a?.design_candidate?.anchor)return;
 const ids=[3435117,3435161,3435854,3435868,...(a.recess_depth_right_mm===0?[]:[3435178])],get=id=>r.architecture.find(q=>q.id==='face-'+id)?.triangles;
 if(!ids.every(id=>get(id)?.length))return;

 for(const [id,axis,rev] of [[3435117,0,false],[3435161,0,true],[3435178,1,false],[3435854,1,true]]){
  const tris=get(id);if(!tris?.length)continue;const pts=tris.flat(),seg=r.segments.find(q=>q.id===id),face=r.faces.find(q=>q.id===id);
  if(seg){const floorPts=a.upper_recess_geometry?pts.filter(p=>Math.abs(p[2]-a.design_candidate.anchor.world_z_floor)<.01):pts;const segPts=floorPts.length?floorPts:pts;const low=segPts.reduce((a,b)=>b[axis]<a[axis]?b:a),high=segPts.reduce((a,b)=>b[axis]>a[axis]?b:a);seg.a=low.slice(0,2);seg.b=high.slice(0,2);seg.length=Math.hypot(...seg.a.map((v,i)=>v-seg.b[i]));seg.source_status='derived_from_canonical_3d_face';}
  if(face){face.loops=projectedWallOutline(tris,axis,rev).rings.map(q=>q.slice(0,-1));face.source_status='derived_from_canonical_3d_face';}
 }
 for(const [id,group,axis,offsetSign] of [['34',[3435117,3435868],0,-1],['75',[3435117,3435868],0,-1],['36',[3435161],0,-1],['37',[3435178],1,-1],['74',[3435854],1,1]]){
  const e=r.elevations.find(q=>q.id===id),tris=group.flatMap(n=>get(n)||[]);if(!e||!tris.length)continue;
  const p=projectedWallOutline(tris,axis),other=1-axis;
  e.geometry.rings=[p.rings];e.geometry.width=p.width;e.geometry.height=p.height;e.geometry.plane_offset=offsetSign*tris[0][0][other];e.geometry.source_status='derived_from_canonical_3d_face_projection';
 }
}

// Measured tile dimensions exclude grout: pitch, not the physical tile, increases.
function entryTileModule(entry){
 const [length,width]=entry.actual_dimensions_mm,g=entry.working_joint_mm;
 assert([length,width,g].every(Number.isFinite)&&length>0&&width>0&&g>=0,'entry tile module');
 return {length,width,g,pitchX:width+g,pitchY:length+g};
}
function completeEntryBaseboards(db){
 const r=db.records,id='entrance-photo-baseboards',entry=r.floor_finishes.find(q=>q.id==='entrance-wood-look-tile'),b=entry?.baseboard;
 r.architecture=r.architecture.filter(q=>q.id!==id);
 if(!b)return;
 const room=r.rooms.find(q=>q.id===3),floor=r.floors.find(q=>q.id===room.geometry.floor_id),ring=floor.rings[0],z=r.architecture.find(q=>q.id==='face-'+floor.id)?.triangles?.[0]?.[0]?.[2];
 if(!Number.isFinite(z))return;
 const c=entryConstraints(db),depth=c.baseboard,h=b.working_height_mm;
 const wallFaceRuns=db.survey.photo_surveys.find(q=>q.feature_id==='apartment-entrance-zone')?.baseboard?.wall_face_runs||[];
 assert(depth===b.projection_mm&&h>0,'entry baseboard dimensions');
 const recess=room.measurement.upper_entrance_recess,anchor=recess.design_candidate.anchor,back=anchor.world_y_back,xMax=anchor.world_x_left,cornerX=xMax-recess.width_mm;
 const xRight=ring.filter(p=>Math.abs(p[0]-xMax)<5).map(p=>p[0]),kitchenY=Math.max(...ring.map(p=>p[1])),leftArm=ring.find(p=>Math.abs(p[1]-kitchenY)<.01&&p[0]>cornerX-100&&p[0]<cornerX+200)?.[0];
 const openings=b.opening_object_ids.map(n=>{const p=r.photo_objects.find(q=>q.id===n);if(p)return p.preview_bounds;const o=r.objects.find(q=>q.id===n);return o?[o.min,o.max]:null;}).filter(Boolean);
 const orientation=Math.sign(ring.slice(0,-1).reduce((sum,p,i)=>sum+p[0]*ring[i+1][1]-p[1]*ring[i+1][0],0)),triangles=[],runs=[];
 const box=(p,q,n)=>{const a=[...p,z],b=[...q,z],c=[q[0]+n[0]*depth,q[1]+n[1]*depth,z],d=[p[0]+n[0]*depth,p[1]+n[1]*depth,z],lo=[a,b,c,d],hi=lo.map(p=>[p[0],p[1],z+h]);for(const v of [lo,hi,[lo[0],lo[1],hi[1],hi[0]],[lo[1],lo[2],hi[2],hi[1]],[lo[2],lo[3],hi[3],hi[2]],[lo[3],lo[0],hi[0],hi[3]]])triangles.push([v[0],v[1],v[2]],[v[0],v[2],v[3]]);};
 for(let i=0;i<ring.length-1;i++){
  const p=ring[i],q=ring[i+1],dx=q[0]-p[0],dy=q[1]-p[1],L=Math.hypot(dx,dy);if(L<.1)continue;
  const u=[dx/L,dy/L],n=[-u[1]*orientation,u[0]*orientation],minX=Math.min(p[0],q[0]),maxX=Math.max(p[0],q[0]),minY=Math.min(p[1],q[1]),maxY=Math.max(p[1],q[1]);
  const nicheWall=minY>=back-1&&maxY<=back+52&&maxX>=cornerX-100;
  const entryDoorWall=minX>=Math.min(...xRight)-5&&maxX<=xMax+5&&minY>=back-1;
  const kitchenWall=Math.abs(minY-kitchenY)<.01&&Math.abs(maxY-kitchenY)<.01&&Number.isFinite(leftArm)&&minX>=leftArm-1;
  const rackWall=Number.isFinite(leftArm)&&Math.abs(minX-leftArm)<.01&&Math.abs(maxX-leftArm)<.01&&minY>=back+1000;
  if(rackWall&&wallFaceRuns.some(v=>v.replaces_floor_outline_run))continue;
  if(!nicheWall&&!entryDoorWall&&!kitchenWall&&!rackWall)continue;
  let segments=[[0,L]];
  if(nicheWall&&L>1000&&minX<cornerX-300){const cut=(cornerX-300-p[0])/u[0];segments=u[0]>0?[[Math.max(0,cut),L]]:[[0,Math.min(L,cut)]];}
  for(const [lo,hi] of openings){
   const corners=[[lo[0],lo[1]],[hi[0],lo[1]],[hi[0],hi[1]],[lo[0],hi[1]]],normal=corners.map(v=>(v[0]-p[0])*n[0]+(v[1]-p[1])*n[1]);
   if(Math.min(...normal)>70||Math.max(...normal)<-70)continue;
   const along=corners.map(v=>(v[0]-p[0])*u[0]+(v[1]-p[1])*u[1]),a=Math.min(...along),b=Math.max(...along);
   segments=segments.flatMap(([l,k])=>b<=l||a>=k?[[l,k]]:[[l,Math.min(k,a)],[Math.max(l,b),k]].filter(([x,y])=>y-x>.1));
  }
  for(const [l,k] of segments){if(k-l<.1)continue;const a=[p[0]+l*u[0],p[1]+l*u[1]],b=[p[0]+k*u[0],p[1]+k*u[1]];box(a,b,n);runs.push({wall_edge:i,a,b,normal:n,projection_mm:depth});}
 }
 // The white pier and rack wall have photo-observed skirting. Use the actual
 // vertical architectural face, not the offset/diagonal imported floor edge.
 for(const spec of wallFaceRuns){
  const face=r.architecture.find(q=>q.id===spec.face_id),pts=face?.triangles.flat();
  assert(pts?.length,'photo-observed skirting wall face missing '+spec.face_id);
  const ax=spec.axis,other=1-ax,[lo,hi]=ext(pts,ax),[v0,v1]=ext(pts,other);
  assert(hi>lo&&Math.abs(v1-v0)<.01,'skirting wall face must be vertical and planar '+spec.face_id);
  const p=ax===0?[lo,v0]:[v0,lo],q=ax===0?[hi,v0]:[v0,hi],n=spec.inward_normal;
  box(p,q,n);runs.push({wall_face_id:spec.face_id,a:p,b:q,normal:n,projection_mm:depth,source_status:spec.source_status});
 }
 if(triangles.length)r.architecture.push({id,room_id:3,kind:'finish',parent_floor_id:floor.id,material_id:entry.id,source_status:b.source_status,source_refs:b.source_refs,field_verified:false,render_only:true,color:b.color,triangles,runs,working_height_mm:h});
}

// One apartment-wide material and a fixed world-coordinate plank grid.
// The geometry remains the canonical floor contour, including holes.
// One measured projection and one photographed finish for every dry room.
function completeCommonBaseboards(db){
 const r=db.records,p=r.baseboard_standard;if(!p)return;
 const room=id=>r.rooms.find(q=>q.id===id),floor=id=>r.floors.find(q=>q.id===room(id)?.geometry?.floor_id);
 const z=r.architecture.find(q=>q.id==='working-face-0')?.triangles?.[0]?.[0]?.[2];
 if(!Number.isFinite(z))return;
 const h=p.working_height_mm,t=p.projection_mm,margin=r.interior_door_standard?.frame_profile?.visible_casing_width_mm??65;
 r.architecture=r.architecture.filter(a=>!a.id.startsWith('common-baseboard-')&&a.id!=='office-photo-finish-baseboard');
 const entry=r.architecture.find(a=>a.id==='entrance-photo-baseboards');
 if(entry){const old=Math.min(...entry.triangles.flat().map(q=>q[2]));entry.triangles=entry.triangles.map(tr=>tr.map(q=>[q[0],q[1],q[2]+z-old]));entry.color=p.color;entry.material_id=p.id;}
 const masks=[];
 const push=(b,pad=margin)=>{if(b?.length===6&&b.every(Number.isFinite))masks.push([b[0]-pad,b[1]-pad,b[3]+pad,b[4]+pad]);};
 let livingPassage=null;
 for(const a of r.rooms)for(const o of a.geometry?.openings||[])if(o.kind==='door'){
  const b=o.working_opening_bounds_mm??o.working_detail?.working_opening_bounds_mm;
  if(o.id==='living-entry'&&b?.length===6){
   livingPassage=b;
   // The recess has real side walls. Mask only the actual frame and the open
   // cross-section, never the entire depth of the passage.
   const trim=r.architecture.filter(q=>q.id.startsWith('living-entry-shared-frame-trim-')&&q.id.endsWith('-edges')).flatMap(q=>q.triangles.flat());
   const low=trim.length?Math.min(...trim.map(q=>q[1])):b[1]-margin,high=trim.length?Math.max(...trim.map(q=>q[1])):b[1]+margin;
   masks.push([b[0]-margin,low,b[3]+margin,high]);
   masks.push([b[0]-margin,b[4]-.1,b[3]+margin,b[4]+.1]);
  }else push(b);
 }
 const office=room(4)?.working;
 if(office?.door?.outer&&office.anchor)push([office.door.outer[0],office.anchor[1]-180,z,office.door.outer[1],office.anchor[1],z+2100],0);
 const bath=room(2)?.geometry?.openings?.find(q=>q.kind==='door')?.swing;
 if(bath){const [x,y]=bath.hinge_world_xy_mm,yy=bath.free_edge_closed_world_xy_mm[1];push([x,Math.min(y,yy),z,x+140,Math.max(y,yy),z+2100]);}
 for(const id of [13125,81,86]){
  const o=r.photo_objects.find(q=>q.id===id),a=r.objects.find(q=>q.id===id),b=o?.preview_bounds??(a?[a.min,a.max]:null);
  if(b?.length===2)push([...b[0],...b[1]],0);
 }
 // Full-height built-in doors must remain operable. Their closed frontage
 // is not a wall surface, even where the corridor floor ring follows it.
 const cupboard=r.living_wardrobe_geometry_audit?.entry_cupboard;
 const facade=r.photo_objects.find(q=>q.id===cupboard?.photo_review?.model_photo_object_ids?.[0]);
 const front=cupboard?.working_closed_frame_plane_y_mm;
 const fp=facade?.plan_rings?.flat();
 if(fp?.length&&Number.isFinite(front)){
  const xs=fp.map(q=>q[0]);masks.push([Math.min(...xs),front-t-.1,Math.max(...xs),front+t+.1]);
 }
 const leftCupboard=r.objects.find(q=>q.id===58);
 if(leftCupboard?.min?.length===3&&leftCupboard.max?.length===3&&leftCupboard.min[2]<z+h){
  push([...leftCupboard.min,...leftCupboard.max],0);
 }
 const clip=(ranges,a,b)=>ranges.flatMap(([l,k])=>b<=l||a>=k?[[l,k]]:[[l,Math.min(k,a)],[Math.max(l,b),k]].filter(([x,y])=>y-x>.1));
 const interval=(a,u,L,box)=>{
  let lo=0,hi=L;for(let i=0;i<2;i++){if(Math.abs(u[i])<1e-8){if(a[i]<box[i]||a[i]>box[i+2])return null;continue;}
   const q=(box[i]-a[i])/u[i],w=(box[i+2]-a[i])/u[i];lo=Math.max(lo,Math.min(q,w));hi=Math.min(hi,Math.max(q,w));}
  return hi>lo?[lo,hi]:null;
 };
 // Reclip the previously photo-traced entrance runs against the same door casing
 // envelopes as the newly generated runs. Keep their measured wall-face anchors.
 if(entry?.runs?.length){
  const runs=[],triangles=[],quad=(a,b,c,d)=>triangles.push([a,b,c],[a,c,d]);
  for(const old of entry.runs){
   const {a,b,normal:n}=old,entryT=old.projection_mm,entryH=entry.working_height_mm,L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.1)continue;
   const u=[(b[0]-a[0])/L,(b[1]-a[1])/L];
   let ranges=[[0,L]];for(const m of masks){const q=interval(a,u,L,m);if(q)ranges=clip(ranges,...q);}
   for(const [lo,hi] of ranges){
    if(hi-lo<.1)continue;
    const A=[a[0]+u[0]*lo,a[1]+u[1]*lo],B=[a[0]+u[0]*hi,a[1]+u[1]*hi],C=[B[0]+n[0]*entryT,B[1]+n[1]*entryT],D=[A[0]+n[0]*entryT,A[1]+n[1]*entryT];
    const l=[A,B,C,D].map(q=>[...q,z]),k=[A,B,C,D].map(q=>[...q,z+entryH]);
    quad(l[3],l[2],k[2],k[3]);quad(k[0],k[1],k[2],k[3]);quad(l[0],l[3],k[3],k[0]);quad(l[2],l[1],k[1],k[2]);
    runs.push({...old,a:A,b:B,length_mm:hi-lo,projection_mm:entryT});
   }
  }
  entry.runs=runs;entry.triangles=triangles;
 }
 for(const id of p.room_ids){
  const f=floor(id),ring=f?.rings?.[0];if(!ring?.length)continue;
  const closed=ring.length>1&&Math.hypot(ring[0][0]-ring.at(-1)[0],ring[0][1]-ring.at(-1)[1])<.001?ring.slice(0,-1):ring;
  const sign=Math.sign(closed.reduce((v,a,i)=>{const b=closed[(i+1)%closed.length];return v+a[0]*b[1]-a[1]*b[0]},0));
  const triangles=[],runs=[],quad=(a,b,c,d)=>triangles.push([a,b,c],[a,c,d]);
  for(let i=0;i<closed.length;i++){
   const a=closed[i],b=closed[(i+1)%closed.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<2)continue;
   const u=[(b[0]-a[0])/L,(b[1]-a[1])/L],n=[-u[1]*sign,u[0]*sign];
   let ranges=[[0,L]];
   for(const mask of masks){const q=interval(a,u,L,mask);if(q)ranges=clip(ranges,...q);}
   if(id===3&&livingPassage&&Math.abs(u[0])<.001&&[livingPassage[0],livingPassage[3]].some(x=>Math.abs(a[0]-x)<5)&&Math.min(a[1],b[1])>=livingPassage[1]-1&&Math.max(a[1],b[1])<=livingPassage[4]+1){
    // Retain only recess side intervals backed by an actual canonical wall.
    const supports=[];
    for(const w of r.walls)for(const rr of w.rings||[])for(let j=0;j<rr.length;j++){
     const A=rr[j],B=rr[(j+1)%rr.length];if(Math.abs(A[0]-a[0])>5||Math.abs(B[0]-a[0])>5||Math.abs(A[1]-B[1])<.1)continue;
     const x=(A[1]-a[1])/u[1],y=(B[1]-a[1])/u[1];supports.push([Math.min(x,y),Math.max(x,y)]);
    }
    const merged=[];for(const s of supports.sort((a,b)=>a[0]-b[0])){const prev=merged.at(-1);if(prev&&s[0]<=prev[1]+.01)prev[1]=Math.max(prev[1],s[1]);else merged.push(s);}
    ranges=ranges.flatMap(([l,k])=>merged.map(([x,y])=>[Math.max(l,x),Math.min(k,y)]).filter(([x,y])=>y-x>2));
   }
   // The wardrobe opening is an unobstructed passage, not a wall to cover.
   if((id===5||id===9)&&Math.abs(a[0]-5166.475316)<2&&Math.abs(b[0]-5166.475316)<2){
    const wr=room(9)?.measurement,opening=wr?.opening_width_mm;
    const ring9=floor(9)?.rings?.[0]??[],ys=ring9.filter(v=>Math.abs(v[0]-a[0])<2).map(v=>v[1]);
    if(Number.isFinite(opening)&&ys.length>=2){const q=interval(a,u,L,[a[0]-2,Math.min(...ys),a[0]+2,Math.max(...ys)]);if(q)ranges=clip(ranges,...q);}
   }
   if(id===3)for(const e of entry?.runs??[]){
    const dist=v=>(v[0]-a[0])*n[0]+(v[1]-a[1])*n[1];
    if(Math.abs(dist(e.a))>80||Math.abs(dist(e.b))>80)continue;
    const along=v=>(v[0]-a[0])*u[0]+(v[1]-a[1])*u[1];
    ranges=clip(ranges,Math.min(along(e.a),along(e.b)),Math.max(along(e.a),along(e.b)));
   }
   for(const [lo,hi] of ranges){if(hi-lo<2)continue;
    const A=[a[0]+u[0]*lo,a[1]+u[1]*lo],B=[a[0]+u[0]*hi,a[1]+u[1]*hi],C=[B[0]+n[0]*t,B[1]+n[1]*t],D=[A[0]+n[0]*t,A[1]+n[1]*t];
    const l=[A,B,C,D].map(q=>[...q,z]),k=[A,B,C,D].map(q=>[...q,z+h]);
    quad(l[3],l[2],k[2],k[3]);quad(k[0],k[1],k[2],k[3]);quad(l[0],l[3],k[3],k[0]);quad(l[2],l[1],k[1],k[2]);
    runs.push({a:A,b:B,normal:n,length_mm:hi-lo,projection_mm:t});
   }
  }
  if(triangles.length)r.architecture.push({id:'common-baseboard-'+id,room_id:id,kind:'finish',material_id:p.id,source_status:'owner_scope_photo_profile_working_wall_contour',source_refs:p.source_refs,field_verified:false,render_only:true,color:p.color,triangles,runs,working_height_mm:h});
 }
 for(const item of r.architecture.filter(a=>['common-baseboard-5','common-baseboard-9'].includes(a.id)))joinCommonBaseboardCorners(item,z);
 joinCorridorBaseboardCorners(r.architecture.filter(a=>['entrance-photo-baseboards','common-baseboard-3'].includes(a.id)),z);
 p.geometry_audit={room_ids:r.architecture.filter(a=>a.id.startsWith('common-baseboard-')).map(a=>a.room_id),excluded_room_ids:p.absent_room_ids,kitchen_status:p.kitchen?.present===false?'owner_excluded':'separate_photo_missing',coverage_status:'working_floor_contour_openings_clipped_not_field_verified'};
}


// Join actual skirting strips, preserving all run anchors and survey values.
function joinCommonBaseboardCorners(item,z){
 const h=item.working_height_mm,rings=item.runs.map(({a,b,normal:n,projection_mm:t})=>[a,b,[b[0]+n[0]*t,b[1]+n[1]*t],[a[0]+n[0]*t,a[1]+n[1]*t]]);
 const top=triangulateWallComponentUnion(rings),triangles=top.map(t=>t.map(p=>[...p,z+h]));
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>a[0]*b[1]-a[1]*b[0],dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
 const inside=p=>rings.some(r=>{let hit=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;});
 const edges=rings.flatMap(r=>r.map((a,i)=>[a,r[(i+1)%r.length]])),seen=new Set(),boundary=[];
 for(const [a,b] of edges){
  const u=sub(b,a),len=Math.hypot(...u);if(len<1e-8)continue;
  const ts=[0,1];
  for(const [c,d] of edges){
   const v=sub(d,c),w=sub(c,a),k=cross(u,v);
   if(Math.abs(k)>1e-8){const t=cross(w,v)/k,q=cross(w,u)/k;if(t>0&&t<1&&q>=-1e-9&&q<=1+1e-9)ts.push(t);}
   else if(Math.abs(cross(w,u))/len<1e-8)for(const p of [c,d]){const t=dot(sub(p,a),u)/(len*len);if(t>0&&t<1)ts.push(t);}
  }
  ts.sort((a,b)=>a-b);
  for(let i=1;i<ts.length;i++){
   const l=ts[i-1],k=ts[i];if((k-l)*len<1e-7)continue;
   const at=t=>a.map((x,j)=>x+t*u[j]),m=at((l+k)/2),eps=Math.min(1e-5,(k-l)*len/10),n=[-u[1]/len*eps,u[0]/len*eps];
   const left=inside(m.map((x,j)=>x+n[j])),right=inside(m.map((x,j)=>x-n[j]));if(left===right)continue;
   const p=at(l),q=at(k),key=[p,q].map(v=>v.map(x=>Math.round(x*1e7)).join(',')).sort().join(';');
   if(seen.has(key))continue;seen.add(key);
   const wallBack=item.runs.some(run=>{const v=sub(run.b,run.a),L=Math.hypot(...v),w=sub(m,run.a),t=dot(w,v)/(L*L);return Math.abs(cross(w,v))/L<1e-7&&t>=-1e-9&&t<=1+1e-9;});
   boundary.push({a:p,b:q,wall_back:wallBack});
   if(wallBack)continue;
   const [A,B]=left?[p,q]:[q,p];
   // Counterclockwise top, outward vertical normals.
   triangles.push([[...A,z],[...B,z],[...B,z+h]],[[...A,z],[...B,z+h],[...A,z+h]]);
  }
 }
 const input=item.runs.reduce((n,q)=>n+Math.hypot(q.b[0]-q.a[0],q.b[1]-q.a[1])*q.projection_mm,0),union=top.reduce((n,t)=>n+area(t),0);
 item.triangles=triangles;
 item.corner_union_audit={input_strip_area_mm2:input,union_area_mm2:union,removed_overlap_mm2:input-union,boundary,source:'same_physical_run_footprints',field_verified:false};
}


// Corridor skirting groups have independent source runs and measured
// heights. Derive their exposed tops and height-layered union boundary
// without changing either source or extending a strip into a doorway.
function joinCorridorBaseboardCorners(items,z){
 if(!items.length)return;
 const footprint=({a,b,normal:n,projection_mm:t})=>[a,b,[b[0]+n[0]*t,b[1]+n[1]*t],[a[0]+n[0]*t,a[1]+n[1]*t]];
 const groups=items.map((item,index)=>({item,index,h:item.working_height_mm,rings:item.runs.map(footprint)})).sort((a,b)=>b.h-a.h||a.index-b.index);
 const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
 const covered=[];
 for(const g of groups){
  const own=triangulateWallComponentUnion(g.rings),top=triangulateWallComponentUnion(g.rings,covered);
  g.item.triangles=top.map(t=>t.map(p=>[...p,z+g.h]));
  g.item.corner_union_audit={input_strip_area_mm2:g.item.runs.reduce((n,q)=>n+Math.hypot(q.b[0]-q.a[0],q.b[1]-q.a[1])*q.projection_mm,0),own_union_area_mm2:own.reduce((n,t)=>n+area(t),0),exposed_top_area_mm2:top.reduce((n,t)=>n+area(t),0),source:'height_layered_corridor_union',field_verified:false};
  covered.push(...g.rings);
 }
 const heights=[0,...new Set(groups.map(g=>g.h))].sort((a,b)=>a-b);
 const contains=(ring,p)=>{const s=cross(ring[0],ring[1],ring[2])>=0?1:-1;return ring.every((a,i)=>s*cross(a,ring[(i+1)%ring.length],p)>=-1e-8);};
 for(let i=1;i<heights.length;i++){
  const lo=heights[i-1],hi=heights[i],active=groups.filter(g=>g.h>=hi),slab={runs:active.flatMap(g=>g.item.runs),working_height_mm:hi-lo};
  joinCommonBaseboardCorners(slab,z+lo);
  for(const e of slab.corner_union_audit.boundary){
   if(e.wall_back)continue;
   const a=e.a,b=e.b,m=a.map((x,j)=>(x+b[j])/2),dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy),eps=Math.min(1e-5,L/10),n=[-dy/L*eps,dx/L*eps];
   const left=active.find(g=>g.rings.some(r=>contains(r,m.map((x,j)=>x+n[j])))),right=active.find(g=>g.rings.some(r=>contains(r,m.map((x,j)=>x-n[j]))));
   const owner=left||right;assert(owner,'corridor boundary without source');
   const [A,B]=left?[a,b]:[b,a],l=z+lo,k=z+hi;
   owner.item.triangles.push([[...A,l],[...B,l],[...B,k]],[[...A,l],[...B,k],[...A,k]]);
  }
 }
}

// Retriangulate only edge-connected, coplanar joint patches; preserve their outer
// boundary, material, and area. Never discard a valid cell to satisfy the mesh gate.
function repairFloorJointTriangles(input){
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 if(input.every(t=>Math.abs(cross(...t))>=.02))return input;
 const key=p=>p.map(x=>Math.round(x*1e7)).join(','),ek=(a,b)=>[key(a),key(b)].sort().join(';');
 const map=new Map(),dead=new Set(),replacement=[],tris=input.map(t=>cross(...t)<0?[t[0],t[2],t[1]]:t);
 for(let i=0;i<tris.length;i++)for(let j=0;j<3;j++){const k=ek(tris[i][j],tris[i][(j+1)%3]);if(!map.has(k))map.set(k,[]);map.get(k).push(i);}
 function attempt(ids){
  const edges=new Map();
  for(const i of ids)for(let j=0;j<3;j++){const a=tris[i][j],b=tris[i][(j+1)%3],k=ek(a,b);if(edges.has(k)){const e=edges.get(k);if(key(e[0])!==key(b)||key(e[1])!==key(a))return null;edges.delete(k);}else edges.set(k,[a,b]);}
  const next=new Map();for(const [a,b] of edges.values()){if(next.has(key(a)))return null;next.set(key(a),[a,b]);}
  const start=next.keys().next().value;let at=start,ring=[];do{const e=next.get(at);if(!e||ring.length>=edges.size)return null;ring.push(e[0]);at=key(e[1]);}while(at!==start);
  if(ring.length!==edges.size)return null;
  let changed=true;while(changed&&ring.length>3){changed=false;for(let i=0;i<ring.length;i++){const a=ring[(i+ring.length-1)%ring.length],b=ring[i],c=ring[(i+1)%ring.length];if(Math.abs(cross(a,b,c))<1e-8&&(b[0]-a[0])*(b[0]-c[0])+(b[1]-a[1])*(b[1]-c[1])<=1e-12){ring.splice(i,1);changed=true;break;}}}
  const out=[];while(ring.length>3){let best=-1,score=.02;for(let i=0;i<ring.length;i++){const a=ring[(i+ring.length-1)%ring.length],b=ring[i],c=ring[(i+1)%ring.length],A=cross(a,b,c);if(A<=score)continue;if(ring.some((p,j)=>j!==i&&j!==(i+ring.length-1)%ring.length&&j!==(i+1)%ring.length&&cross(a,b,p)>=-1e-9&&cross(b,c,p)>=-1e-9&&cross(c,a,p)>=-1e-9))continue;best=i;score=A;}if(best<0)return null;out.push([ring[(best+ring.length-1)%ring.length],ring[best],ring[(best+1)%ring.length]]);ring.splice(best,1);}
  if(cross(...ring)<.02)return null;out.push(ring);
  const old=[...ids].reduce((n,i)=>n+cross(...tris[i]),0),now=out.reduce((n,t)=>n+cross(...t),0);return Math.abs(old-now)<1e-7?out:null;
 }
 for(let i=0;i<tris.length;i++){if(dead.has(i)||cross(...tris[i])>=.02)continue;let ids=new Set([i]),found=false;for(let k=0;k<8;k++){let out=attempt(ids);if(out){ids.forEach(j=>dead.add(j));replacement.push(...out);found=true;break;}let more=new Set(ids);for(const j of ids)for(let q=0;q<3;q++)for(const n of map.get(ek(tris[j][q],tris[j][(q+1)%3]))||[])if(!dead.has(n))more.add(n);if(more.size===ids.size||more.size>150)break;ids=more;}if(!found)throw Error('Floor joint sliver cannot be retriangulated without changing the boundary: '+i);}
 return [...input.filter((_,i)=>!dead.has(i)),...replacement];
}

function completeSharedWoodFloor(db){
 const r=db.records,prefix='shared-wood-floor-',f=(r.floor_finishes||[]).find(q=>q.id==='apartment-shared-wood-floor');
 if(!f)return;
 r.architecture=r.architecture.filter(a=>!a.id.startsWith(prefix)&&!a.id.startsWith('entrance-tile-floor-')&&!a.id.startsWith('living-photo-floor-')&&!a.id.startsWith('office-photo-finish-floor-'));
 if(!f.colors?.length||!(f.plank_width_mm>20&&f.plank_length_mm>20&&f.joint_mm>=0&&f.joint_mm<f.plank_width_mm/4))return;
 const [ox,oy]=f.origin_xy_mm,w=f.plank_width_mm,L=f.plank_length_mm,g=f.joint_mm;
 const mod=(a,n)=>((a%n)+n)%n;
 function clip(poly,axis,val,sign){
  const out=[];if(!poly.length)return out;
  for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=sign*(a[axis]-val),db=sign*(b[axis]-val);
   if(da>=0)out.push(a);
   if((da>=0)!==(db>=0)){const t=da/(da-db);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);}
  }return out;
 }
 for(const room of r.rooms.filter(q=>f.room_ids.includes(q.id))){
  const floor=r.floors.find(q=>q.id===room.geometry?.floor_id);
  if(!floor?.rings?.length)continue;
  const base=r.architecture.find(q=>q.id==='floor-room-'+room.id)||(room.id===4?r.architecture.find(q=>q.id==='working-face-0'&&q.kind==='floor'):r.architecture.find(q=>q.id==='face-'+floor.id));
  const z0=base?.triangles?.[0]?.[0]?.[2];
  if(!Number.isFinite(z0))continue;
  let ts=triangulateFace(floor.rings.map(ring=>ring.map(p=>[p[0],p[1],z0])),[0,0,1]);
  if(!ts.length)continue;
  const entry=room.id===3?(r.floor_finishes||[]).find(q=>q.id==='entrance-wood-look-tile'):null;
  if(entry&&Number.isFinite(entry.working_transition_x_mm)){
   const constraint=entryConstraints(db),cut=constraint.cut;
   const split=(sign)=>ts.flatMap(tri=>{const p=clip(tri.map(v=>v.slice(0,2)),0,cut,sign),out=[];for(let k=1;k+1<p.length;k++)out.push([p[0],p[k],p[k+1]].map(v=>[...v,z0]));return out;});
   const tileTs=split(1);ts=split(-1);
   // CORE-P61-Q01: the owner confirmed equal finished tile/parquet levels.
   // Preserve the existing visual grout recess and separate threshold trim;
   // neither is an independent finished-floor datum.
   const levelObs=db.survey.photo_surveys.find(q=>q.feature_id==='apartment-entrance-zone')?.floor?.transition?.level_observation;
   const tileTopOffset=levelObs?.tile_minus_parquet_mm===0?0:.8;
   const {width:tw,length:tl,g,pitchX,pitchY}=entryTileModule(entry);
   const bb=bounds(floor.rings.flat()),groups=entry.colors.map(()=>[]),grout=[],strip=[];
   const emit=(poly,arr,z)=>{for(let k=1;k+1<poly.length;k++){const a=poly[0],b=poly[k],c=poly[k+1];if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))>.02)arr.push([a,b,c].map(q=>[q[0],q[1],z]));}};
   for(const tri of tileTs)emit(tri.map(v=>v.slice(0,2)),grout,z0+tileTopOffset-.45);
   for(let i=0;cut+i*pitchX<bb[2];i++){const x=cut+i*pitchX,phase=bb[1]-mod(i,3)*pitchY/3;
    for(let j=0;phase+j*pitchY<bb[3];j++){const y=phase+j*pitchY;
     for(const tri of tileTs){let p=tri.map(v=>v.slice(0,2));p=clip(p,0,x+g/2,1);p=clip(p,0,x+g/2+tw,-1);p=clip(p,1,y+g/2,1);p=clip(p,1,y+g/2+tl,-1);emit(p,groups[mod(i*7+j*11,groups.length)],z0+tileTopOffset);}
    }
   }
   // The physical threshold spans the measured clear distance between skirting boards.
   // Do not silently stretch it to the old SketchUp floor contour.
   const {clear,near,far}=constraint;
   for(const tri of tileTs){let p=tri.map(v=>v.slice(0,2));p=clip(p,0,cut+entry.working_transition_strip_width_mm,-1);if(Number.isFinite(near)&&Number.isFinite(far)&&clear>0){p=clip(p,1,near,1);p=clip(p,1,far,-1);}emit(p,strip,z0+2);}
   const layer=(id,color,triangles)=>({id:'entrance-tile-floor-'+id,room_id:3,kind:'finish',parent_floor_id:floor.id,material_id:entry.id,source_status:entry.source_status,field_verified:false,render_only:true,color,triangles});
   if(grout.length)r.architecture.push(layer('grout',entry.joint_color,grout));
   groups.forEach((g,i)=>{if(g.length)r.architecture.push(layer('tile-'+i,entry.colors[i],g));});
   if(strip.length)r.architecture.push(layer('threshold',entry.threshold_color,strip));
  }
  // Dry-room planks and joints form a single non-overlapping flat finish.
  // Keep the structural floor for plan/measurement use, not as a second render layer.
  const flat=true;
  base.render_suppressed_by=f.id;
  const [x0,y0,x1,y1]=bounds(floor.rings.flat()),z=z0+(flat?0:.8),groups=f.colors.map(()=>[]),joints=[];
  const emitRect=(rect,target)=>{
   if(rect[1]-rect[0]<1e-8||rect[3]-rect[2]<1e-8)return;
   for(const tri of ts){
    let p=tri.map(v=>v.slice(0,2));p=clip(p,0,rect[0],1);p=clip(p,0,rect[1],-1);p=clip(p,1,rect[2],1);p=clip(p,1,rect[3],-1);
    for(let k=1;k+1<p.length;k++){const a=p[0],b=p[k],c=p[k+1],A=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]));
     if(A>1e-8)target.push([a,b,c].map(q=>[q[0],q[1],z]));
    }
   }
  };
  for(let i=Math.floor((x0-ox)/w);ox+i*w<x1;i++){
   const x=ox+i*w,phase=oy-mod(i,3)*L/3;
   for(let j=Math.floor((y0-phase)/L);phase+j*L<y1;j++){
    const y=phase+j*L,rect=[Math.max(x0,x+g/2),Math.min(x1,x+w-g/2),Math.max(y0,y+g/2),Math.min(y1,y+L-g/2)];
    if(flat&&g>0){
     // Partition each complete module into four joint strips and its central plank.
     const a=x,b=x+w,c=y,d=y+L,h=g/2;
     for(const strip of [[a,a+h,c,d],[b-h,b,c,d],[a+h,b-h,c,c+h],[a+h,b-h,d-h,d]])emitRect(strip,joints);
    }
    emitRect(rect,groups[mod(i*7+j*11,groups.length)]);
   }
  }
  if(joints.length)r.architecture.push({id:prefix+room.id+'-joints',room_id:room.id,kind:'finish',parent_floor_id:floor.id,material_id:f.id,source_status:f.source_status,source_refs:f.source_refs,field_verified:false,render_only:true,color:f.joint_color,triangles:repairFloorJointTriangles(joints)});
  for(let i=0;i<groups.length;i++)if(groups[i].length)r.architecture.push({id:prefix+room.id+'-'+i,room_id:room.id,kind:'finish',parent_floor_id:floor.id,material_id:f.id,source_status:f.source_status,source_refs:f.source_refs,field_verified:false,render_only:true,color:f.colors[i],triangles:groups[i]});
 }
}
// One measured grid, shared by the clear floor and the existing entrance
// transition. Partition each source polygon; never overlay a second floor.

// K05: room-facing finishes are material subdivisions of the existing
// canonical boundary, not a second wall or a coplanar overlay.
function applyKitchenWallFinishes(db,surfaces){
 const r=db.records,room=r.rooms.find(q=>q.id===7),tile=r.wall_finishes.find(q=>q.id==='kitchen-cooking-wall-tile');
 if(!tile?.source_face_ids||!room)return surfaces;
 const [x,y,X,Y]=room.geometry.bounds,z=r.architecture.find(q=>q.id==='face-'+room.geometry.floor_id).triangles[0][0][2],eps=1e-6;
 const specs=r.wall_finishes.filter(q=>q.room_id===7&&q.source_face_ids?.length);
 const area=(t,a,b)=>Math.abs((t[1][a]-t[0][a])*(t[2][b]-t[0][b])-(t[1][b]-t[0][b])*(t[2][a]-t[0][a]))/2;
 const clip=(p,axis,at,sign)=>{const out=[];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],u=sign*(a[axis]-at),v=sign*(b[axis]-at);if(u>=0)out.push(a);if((u>=0)!==(v>=0)){const t=u/(u-v);out.push(a.map((q,j)=>q+t*(b[j]-q)));}}return out;};
 const fan=(p,a,b)=>{const out=[];for(let i=1;i+1<p.length;i++){const t=[p[0],p[i],p[i+1]];if(area(t,a,b)>1e-8)out.push(t);}return out;};
 const plane=(p,a,b)=>p.every(q=>Math.abs(q[a]-b)<eps);
 const audit={};
 const note=(f,s,pts,role)=>{const a=plane(pts,0,pts[0][0])?1:0;const q=audit[f.id]??={source_surface_ids:[],area_mm2:0,grout_area_mm2:0,field_verified:false};if(!q.source_surface_ids.includes(s.entity_id))q.source_surface_ids.push(s.entity_id);q.area_mm2+=area(pts,a,2);if(role==='grout')q.grout_area_mm2+=area(pts,a,2);return {...s,pts,color:role==='grout'?f.grout_rgba:f.material==='ceramic_tile'?f.tile_rgba:f.working_rgba,material_id:f.id,finish_role:role};};
 const out=surfaces.flatMap(s=>{
  const f=specs.find(q=>q.source_face_ids.includes(s.entity_id));if(!f)return [s];
  const p=s.pts,axis=plane(p,0,p[0][0])?0:plane(p,1,p[0][1])?1:-1;if(axis<0||Math.max(...p.map(q=>q[2]))-Math.min(...p.map(q=>q[2]))<eps)return [s];
  const u=1-axis;
  if(f.material==='ceramic_tile'){
   if(!plane(p,0,X))return [s];
   const tw=f.actual_tile_width_mm,th=f.actual_tile_height_mm,g=f.actual_grout_mm;
   assert(tw>0&&th>0&&g>0&&g<Math.min(tw,th),'Kitchen cooking wall module');
   const source=r.architecture.find(q=>q.id===s.entity_id),origin=[Math.min(...source.triangles.flat().map(q=>q[1])),z];
   const bands=(a,origin,size)=>{const step=size+g,lo=Math.min(...p.map(q=>q[a])),hi=Math.max(...p.map(q=>q[a])),out=[];for(let i=Math.floor((lo-origin)/step);origin+i*step<hi;i++){const b=origin+i*step;out.push([b,b+size,false],[b+size,b+step,true]);}return out;};
   const parts=[];for(const a of bands(1,origin[0],tw))for(const b of bands(2,origin[1],th)){
    const q=clip(clip(clip(clip(p,1,a[0],1),1,a[1],-1),2,b[0],1),2,b[1],-1);
    for(const t of fan(q,1,2))parts.push(note(f,s,t,a[2]||b[2]?'grout':'tile'));
   }
   assert(Math.abs(parts.reduce((n,t)=>n+area(t.pts,1,2),0)-area(p,1,2))<.01,'Kitchen wall tile exact source coverage');
   return parts;
  }
  let lo=-Infinity,hi=Infinity;
  if(f.selector==='room_min_x'){if(!plane(p,0,x))return [s];lo=y;hi=Y;}
  if(f.selector==='room_max_y'){if(!plane(p,1,Y))return [s];lo=x;hi=X;}
  if(f.selector==='entry_room_facing'){
   if(plane(p,1,y)){lo=x;hi=X;}else if(!['face-3440091','face-3439640'].includes(s.entity_id))return [s];
  }
  if(lo===-Infinity)return [note(f,s,p,'paint')];
  if(p.every(q=>q[u]>=lo-eps&&q[u]<=hi+eps))return [note(f,s,p,'paint')];
  const a=fan(clip(p,u,lo,-1),u,2),b=fan(clip(clip(p,u,lo,1),u,hi,-1),u,2),c=fan(clip(p,u,hi,1),u,2);
  return [...a.map(pts=>({...s,pts})),...b.map(pts=>note(f,s,pts,'paint')),...c.map(pts=>({...s,pts}))];
 });
 for(const f of specs){assert(audit[f.id]?.area_mm2>0,'Kitchen missing material source '+f.id);f.runtime_coverage=audit[f.id];}
 // Existing elevations retain their structural geometry and reference the same finish records.
 for(const e of r.elevations){const ids=(e.geometry?.faces||[]).map(q=>'face-'+q);const matches=specs.filter(f=>f.source_face_ids.some(id=>ids.includes(id)));if(matches.length)e.geometry.kitchen_finish_refs=matches.map(f=>({material_id:f.id,source_face_ids:f.source_face_ids.filter(id=>ids.includes(id)),tile_pitch_mm:f.material==='ceramic_tile'?[f.actual_tile_width_mm+f.actual_grout_mm,f.actual_tile_height_mm+f.actual_grout_mm]:null,field_verified:false}));}
 return out;
}

function completeKitchenCheckerboard(db){
 const r=db.records,f=r.floor_finishes?.find(q=>q.id==='kitchen-checkerboard-floor'),room=r.rooms.find(q=>q.id===7);
 if(!f||!room)return;
 const floor=r.floors.find(q=>q.id===room.geometry?.floor_id),base=r.architecture.find(q=>q.id==='face-'+floor?.id);
 if(!floor?.rings?.length||!base?.triangles?.length)return;
 const side=f.actual_dimensions_mm[0],g=f.actual_joint_mm,pitch=side+g;
 assert(f.actual_dimensions_mm[1]===side&&Number.isFinite(side)&&side>20&&Number.isFinite(g)&&g>=0&&g<side/4,'Kitchen checkerboard module');
 const [x0,y0,,Y]=bounds(floor.rings.flat()),z=base.triangles[0][0][2],h=g/2;
 // K-photo-06: the last transverse grout line is near the window wall.
 // A photo estimate may refine only the provisional Y phase. A measured
 // origin always wins, and the unknown X phase and parity remain unverified.
 let workingOrigin=[x0,y0];
 if(f.working_origin_policy==='clear_floor_min_x_photo_window_wall_joint_y'&&f.working_window_wall_joint&&!f.actual_origin_xy_mm){
  const offset=f.working_window_wall_joint.distance_from_baseboard_face_mm,projection=r.baseboard_standard?.kitchen?.actual_projection_mm;
  assert(Number.isFinite(offset)&&offset>=0&&offset<pitch&&Number.isFinite(projection)&&projection>=0,'Kitchen photo-estimated wall joint anchor');
  const lastJoint=Y-projection-offset;
  workingOrigin=[x0,lastJoint-Math.floor((lastJoint-y0)/pitch)*pitch];
 }
 const [ox,oy]=f.actual_origin_xy_mm??workingOrigin;
 const ts=triangulateFace(floor.rings.map(ring=>ring.map(p=>[p[0],p[1],z])),[0,0,1]);
 f.runtime_texture_grid={grid_mm:[ox,oy,pitch,pitch],joint_mm:g,field_verified:f.layout_verified===true};
 assert(ts.length>0&&Number.isFinite(z),'Kitchen checkerboard canonical floor');
 const prefix='kitchen-checkerboard-',colors=[...f.colors,f.joint_color];
 r.architecture=r.architecture.filter(a=>!a.id.startsWith(prefix));
 function clip(poly,axis,val,sign){
  const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=sign*(a[axis]-val),db=sign*(b[axis]-val);if(da>=0)out.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);}}return out;
 }
 function partition(domain,source,key,parent,level=z){
  assert(domain.every(tr=>tr.every(p=>Math.abs(p[2]-level)<1e-6)),'Kitchen finish domain must be at the canonical finished level');
  const [x,y,X,Y]=bounds(domain.flat()),groups=[[],[],[]],ids=[];
  function emit(a,b,c,d,group){
   if(b-a<1e-8||d-c<1e-8)return;
   for(const tri of domain){let p=tri.map(v=>v.slice(0,2));p=clip(p,0,a,1);p=clip(p,0,b,-1);p=clip(p,1,c,1);p=clip(p,1,d,-1);
    for(let k=1;k+1<p.length;k++){const A=p[0],B=p[k],C=p[k+1],cross=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);if(Math.abs(cross)>1e-8)groups[group].push([A,B,C].map(v=>[...v,level]));}
   }
  }
  for(let i=Math.floor((x-ox)/pitch);ox+i*pitch<X;i++)for(let j=Math.floor((y-oy)/pitch);oy+j*pitch<Y;j++){
   const a=ox+i*pitch,b=a+pitch,c=oy+j*pitch,d=c+pitch;
   emit(a+h,b-h,c+h,d-h,((i+j+f.working_phase)%2+2)%2);
   if(g){emit(a,a+h,c,d,2);emit(b-h,b,c,d,2);emit(a+h,b-h,c,c+h,2);emit(a+h,b-h,d-h,d,2);}
  }
  source.render_suppressed_by=f.id;
  for(let i=0;i<groups.length;i++)if(groups[i].length){
   const id=prefix+key+['black','white','joints'][i];ids.push(id);
   r.architecture.push({id,room_id:7,kind:'finish',parent_floor_id:parent,source_surface_id:source.id,material_id:f.id,source_status:f.source_status,source_refs:f.source_refs,field_verified:false,module_field_verified:f.field_verified,layout_verified:f.layout_verified,render_only:true,color:colors[i],triangles:groups[i]});
  }
  return ids;
 }
 partition(ts,base,'',floor.id);
 const transition=r.architecture.find(q=>q.id==='doorway-floor-kitchen-room');
 if(transition?.triangles?.length){
  // The door's kitchen-side transition is outside the clear-floor domain.
  // Leave the hall side and the established flush material joint unchanged.
  assert(transition.triangles.flat().every(p=>p[1]<=y0+1e-6),'Kitchen entrance transition overlaps clear floor');
  const ids=partition(transition.triangles,transition,'entry-',null);
  const rec=r.doorway_floor_transitions?.find(q=>q.id==='kitchen-entry');
  if(rec){rec.source_surface_ids=rec.surface_ids.slice();rec.surface_ids=rec.surface_ids.flatMap(id=>id===transition.id?ids:[id]);}
 }
 // Photo K-photo-06 shows the same chessboard on the raised balcony sill.
 // Retain its exact existing finished plane and outline; no threshold size
 // or installed-frame depth is asserted from this archival surface.
 const sill=r.architecture.find(q=>q.id==='face-3439283'),aperture=r.balcony_aperture_evidence?.find(q=>q.id==='balcony-door-2');
 if(sill?.triangles?.length&&aperture){
  const level=aperture.world_z_range_mm[0];
  const ids=partition(sill.triangles,sill,'balcony-sill-',null,level);
  f.runtime_balcony_sill={source_surface_id:sill.id,surface_ids:ids,level_mm:level,relative_height_mm:level-z,extent_status:'archive_finished_sill_photo_supported_not_measured',layout_verified:false};
 }

}

// Separate kitchen skirting: measured profile, provisional photo-supported
// visible wall runs. Do not copy the brown 80-mm common standard.
function completeKitchenBaseboard(db){
 const r=db.records,p=r.baseboard_standard?.kitchen,room=r.rooms.find(q=>q.id===7);
 if(!p?.present||!room)return;
 const floor=r.floors.find(q=>q.id===room.geometry?.floor_id),base=r.architecture.find(q=>q.id==='face-'+floor?.id);
 if(!floor?.rings?.length||!base?.triangles?.length)return;
 const [x,y,X,Y]=bounds(floor.rings.flat()),z=base.triangles[0][0][2],h=p.actual_height_mm,t=p.actual_projection_mm;
 assert(Number.isFinite(h)&&h>0&&Number.isFinite(t)&&t>0,'Kitchen measured skirting profile');
 const runs=[],eps=1e-6;
 // K-photo-01/02/06: window-side wall at max Y; K-photo-03:
 // dining-side wall at min X. Other wall lengths remain unverified.
 const specs=[{axis:0,plane:Y,lo:x,hi:X,normal:[0,-1],refs:['K-photo-01','K-photo-02','K-photo-06']},{axis:1,plane:x,lo:y,hi:Y,normal:[1,0],refs:['K-photo-03']}];
 const clip=(ranges,a,b)=>ranges.flatMap(([l,k])=>b<=l||a>=k?[[l,k]]:[[l,Math.min(k,a)],[Math.max(l,b),k]].filter(([u,v])=>v-u>eps));
 // Only archive fixed kitchen units and refrigerator can mask these wall runs.
 const fixed=r.objects.filter(q=>[87,89,90,91,92,93,94,95,96].includes(q.id)&&q.min?.length===3&&q.max?.length===3);
 for(const spec of specs){
  const {axis,plane,lo,hi,normal,refs}=spec,c=1-axis;
  let ranges=[[lo,hi]];
  for(const q of fixed){
   const inside=plane+normal[c]*t,min=Math.min(plane,inside),max=Math.max(plane,inside);
   if(q.min[2]<z+h&&q.max[2]>z&&q.min[c]<max&&q.max[c]>min)ranges=clip(ranges,q.min[axis],q.max[axis]);
  }
  for(const [a,b] of ranges){
   const at=v=>axis===0?[v,plane]:[plane,v];
   runs.push({a:at(a),b:at(b),normal,projection_mm:t,length_mm:b-a,source_refs:refs});
  }
 }
 const item={id:'kitchen-photo-baseboard',room_id:7,kind:'finish',material_id:'kitchen-black-baseboard',source_status:p.source_status,source_refs:p.source_refs,field_verified:false,profile_field_verified:true,coverage_verified:false,render_only:true,color:p.working_color,triangles:[],runs,working_height_mm:h};
 r.architecture=r.architecture.filter(q=>q.id!==item.id);
 if(runs.length){joinCommonBaseboardCorners(item,z);r.architecture.push(item);}
 p.runtime_coverage={surface_id:item.id,scope:'photo_supported_window_and_dining_walls_only_archive_fixed_unit_masks',length_mm:runs.reduce((n,q)=>n+q.length_mm,0),coverage_verified:false};
 if(r.baseboard_standard.geometry_audit)r.baseboard_standard.geometry_audit.kitchen_status='separate_measured_profile_partial_photo_coverage';
}

function ensureCanonicalRoomFloors(db){
 const r=db.records;
 const living=r.rooms.find(x=>x.id===5);
 // Older source revisions have no living floor. Recover it from the eight
 // archived wall corner endpoints only when the wardrobe has not been added.
 if(living&&!living.geometry&&!r.rooms.some(x=>x.id===9)){
  const refs=[[3437137,'a'],[3437159,'b'],[3440234,'a'],[3440234,'b'],[3437215,'b'],[3437215,'a'],[3438770,'a'],[3438668,'b']];
  const outline=refs.map(([id,end])=>r.segments.find(s=>s.id===id)?.[end]?.slice(0,2));
  if(outline.every(p=>p?.length===2&&p.every(Number.isFinite))&&area(outline)>0){
   const id=-9805,source_refs=[...new Set(refs.map(v=>v[0]))],a=area(outline)/1e6;
   r.floors=r.floors.filter(f=>f.id!==id);
   r.floors.push({id,rings:[[...outline,outline[0]]],area:a,source_status:'calculated_unverified',source_refs});
   living.geometry={floor_id:id,bounds:bounds(outline),area_m2:a,source_status:'calculated_unverified',status:'archive_wall_contour_reconstructed',source_refs};
  }
 }
 for(const room of r.rooms.filter(q=>q.id===2||q.id===5)){
  const f=r.floors.find(q=>q.id===room.geometry?.floor_id);
  if(!f?.rings?.length)continue;
  const sourceId=room.id===2?3436929:3437137;
  const wall=r.architecture.find(q=>q.source_ref===sourceId||q.id==='face-'+sourceId);
  if(!wall?.triangles?.length)continue;
  const z=Math.min(...wall.triangles.flat().map(p=>p[2]));
  if(!Number.isFinite(z))continue;
  const triangles=triangulateFace(f.rings.map(ring=>ring.map(p=>[...p.slice(0,2),z])),[0,0,1]);
  if(!triangles.length)continue;
  const id='floor-room-'+room.id;
  r.architecture=r.architecture.filter(q=>q.id!==id);
  r.architecture.push({id,room_id:room.id,kind:'floor',source_status:f.source_status||'calculated_unverified',color:room.id===2?[56,57,54,255]:[174,168,155,255],triangles});
 }
}

// Owner-measured tiled shaft at the window/toilet corner. The two measured
// finished faces cut the clear floor/ceiling; hidden construction is unknown.
// Owner-measured bathroom assembly: regenerate related geometry from one survey.
function syncBathroomMeasuredAssembly(db,X,Y,rear,z0){
 const r=db.records,s=r.bathroom_shaft_survey,m=s.countertop_measurement_mm,h=s.hatch_dimensions_mm,p=s.hatch_position_mm,rel=s.hatch_countertop_relation,box=s.lower_box_dimensions_mm,hr=s.hatch_recess_geometry;
 if(!m||!h||!p||!rel||!box||!hr)return;
 const [v,e,t,n,k]=[1015,1020,1018,1031,1032].map(id=>r.photo_objects.find(o=>o.id===id));if(!v||!e||!t||!n||!k)return;
 // Reconstruct unmeasured fixture anchors from the photo-observed relationships.
 const layout=s.fixture_photo_layout;
 if(layout&&!v.actual_dimensions_mm&&!v.actual_coordinates_mm&&!t.actual_dimensions_mm&&!t.actual_coordinates_mm){
  const front=Y+(layout.countertop_front_actual_mm??layout.countertop_front_from_shaft_outer_corner_working_mm),back=rear-2,left=X+2+box.width;
  const oldLeft=v.parts[1][0],oldRight=oldLeft+v.parts[1][3],oldFront=v.parts[1][1],oldBack=v.parts[2][1]+v.parts[2][4],sink=v.parts[5];
  const right=oldRight,sw=sink[3],sd=sink[4],sx=(left+right-sw)/2,sy=(front+back-sd)/2;
  assert(right-left>sw+40&&back-front>sd+40,'photo-derived vanity footprint cannot fit existing basin');
  const map=(n,a,b,c,d,e,f,g,h)=>n<=b?e+(n-a)*(f-e)/(b-a):n>=c?g+(n-c)*(h-g)/(d-c):f+(n-b)*(g-f)/(c-b);
  const mx=n=>map(n,oldLeft,sink[0],sink[0]+sw,oldRight,left,sx,sx+sw,right);
  const my=n=>map(n,oldFront,sink[1],sink[1]+sd,oldBack,front,sy,sy+sd,back);
  const fx=sx-sink[0],fy=Math.min(sy-sink[1],back-Math.max(...v.parts.slice(10).map(p=>p[1]+p[4])));
  v.parts=v.parts.map((p,i)=>{if(i===5||i>=10)return [p[0]+fx,p[1]+(i===5?sy-sink[1]:fy),...p.slice(2)];const x=mx(p[0]),y=my(p[1]);return [x,y,p[2],mx(p[0]+p[3])-x,my(p[1]+p[4])-y,p[5],...p.slice(6)];});
  // The actual seat is in front of the slab, the tank below it, and
  // the lower communication box remains behind/beside the toilet.
  const seat=t.parts[2],lid=t.parts[4],dx=(X+2+left)/2-(seat[0]+seat[3]/2),dy=front-(lid[1]+lid[4]);
  t.parts=t.parts.map(p=>[p[0]+dx,p[1]+dy,...p.slice(2)]);
  // The original photo shows a tall oval wooden lid, not the previous
  // almost circular plate. Its working height is explicitly unmeasured.
  if(t.bowl_profile?.working_lid_height_mm&&t.bowl_profile.actual_lid_height_mm==null){
   const lid=t.parts[4],seat=t.parts[2];
   lid[2]=seat[2]+seat[5]-8;
   lid[5]=t.bowl_profile.working_lid_height_mm;
  }
  t.geometry_status='photo_estimate_from_box_and_countertop_relationships_not_measured';
  t.photo_layout_source_refs=layout.source_refs;
  v.photo_layout_source_refs=layout.source_refs;
  const mirror=r.photo_objects.find(q=>q.id===1016);
  if(mirror&&!mirror.actual_dimensions_mm&&!mirror.actual_coordinates_mm&&mirror.parts.length===1){
   const q=mirror.parts[0],w=Math.min(q[3],right-left);q[0]=(left+right-w)/2;q[5]*=w/q[3];q[3]=w;
  }
 }
 const top=z0+m.top_above_finished_floor,bottom=top-m.thickness,ht=top+rel.exact_offset_mm,hb=ht-h.height;
 assert([top,bottom,ht,hb,h.width,box.width,box.depth,box.height].every(Number.isFinite)&&m.thickness>0&&h.width>0&&h.height>0&&box.width>0&&box.depth>0&&box.height>0&&hb<bottom&&ht>top,'bathroom measured assembly');
 const oldTop=v.parts[1][2]+v.parts[1][5],oldBottom=v.parts[1][2],dt=top-oldTop,dbot=bottom-oldBottom;
 assert(v.parts.length===15&&v.parts.slice(1,5).every(q=>Math.abs(q[2]-oldBottom)<.01&&Math.abs(q[2]+q[5]-oldTop)<.01),'bathroom countertop part layout');
 v.parts=v.parts.map((q,i)=>{const a=q.slice();if(i>=1&&i<=4){a[2]=bottom;a[5]=m.thickness;}else a[2]+=i===0||(i>=6&&i<=9)?dbot:dt;return a;});
 const old=e.parts[0],left=X+2,join=Math.min(...v.parts.slice(1,5).map(q=>q[0])),front=v.parts[1][1],back=rear-2;
 assert(join>left&&back>front,'bathroom countertop horizontal chain');
 e.parts=[[left,front,bottom,join-left,back-front,m.thickness,...old.slice(6)]];
 m.bottom_above_finished_floor=m.top_above_finished_floor-m.thickness;
 for(const o of [v,e])o.owner_measurement={...o.owner_measurement,countertop_top_above_floor_mm:m.top_above_finished_floor,countertop_thickness_mm:m.thickness};
 e.actual_dimensions_mm=[null,null,m.thickness];
 const offset=p.horizontal_photo_estimate?.actual_offset_mm??p.horizontal_photo_estimate?.working_offset_mm??p.offset_from_outer_corner_mm,hy=Y+offset;
 assert(offset>0&&hy+h.width<rear&&hr.working_depth_mm>0,'bathroom hatch horizontal chain');
 const oldK=k.parts[0],oldW=oldK[4],oldH=oldK[5],oldX=oldK[0],oldY=oldK[1],oldZ=oldK[2],newX=X-hr.working_depth_mm+.1;
 k.parts=k.parts.map(q=>[newX+(q[0]-oldX),hy+(q[1]-oldY)*h.width/oldW,hb+(q[2]-oldZ)*h.height/oldH,q[3],q[4]*h.width/oldW,q[5]*h.height/oldH,...q.slice(6)]);
 k.actual_dimensions_mm=[null,h.width,h.height];k.owner_measurement={...k.owner_measurement,width_height_pair_mm:[h.width,h.height],countertop_offset_mm:rel.exact_offset_mm,bottom_above_floor_mm:hb-z0,top_above_floor_mm:ht-z0};
 Object.assign(p,{bottom_world_z_mm:hb,top_world_z_mm:ht,bottom_above_floor_mm:hb-z0,top_above_floor_mm:ht-z0,horizontal_start_world_y_mm:hy,offset_from_outer_corner_mm:offset,offset_from_inner_corner_mm:rear-hy-h.width});
 Object.assign(rel,{height_below_countertop_top_mm:top-hb,height_below_countertop_bottom_mm:bottom-hb});
 Object.assign(hr,{face_opening_width_mm:h.width,face_opening_height_mm:h.height});
 // The cutout follows the estimated toilet base; its physical shape is unverified.
 const c=s.lower_box_geometry?.clearance_mm??2,base=t.parts[0],bx=X+c,by=rear-c-box.depth,br=rear-c,bx1=bx+box.width;
 const nl=Math.max(bx,base[0]-c),nr=Math.min(bx1,base[0]+base[3]+c),nb=Math.min(br,Math.max(by,base[1]+base[4]+c));
 const color=n.parts[0][6];
 if(nr<=nl||nb<=by)n.parts=[[bx,by,z0,box.width,box.depth,box.height,color]];
 else{
  assert(nl>bx&&nr<bx1&&nb<br,'bathroom estimated toilet notch needs review');
  n.parts=[[bx,nb,z0,box.width,br-nb,box.height,color],[bx,by,z0,nl-bx,nb-by,box.height,color],[nr,by,z0,bx1-nr,nb-by,box.height,color]];
 }
 n.actual_dimensions_mm=[box.width,box.depth,box.height];n.owner_measurement={...n.owner_measurement,...box};
 n.tile_finish={tile_dimensions_mm:r.bathroom_tile_profile.measured_tile_dimensions_mm,grout_mm:r.bathroom_tile_profile.measured_grout_mm,source_refs:['bath-photo-03','bath-photo-04'],layout_status:'photo_estimate_not_measured'};
 t.bowl_profile={...t.bowl_profile,wood_finish:'photo_observed_wood_grain',lid_bumpers:{count:2,source_refs:['bath-photo-04','bath-photo-12'],size_status:'visual_estimate_not_measured'}};
 if(s.lower_box_geometry)s.lower_box_geometry.outer_dimensions_mm=[box.width,box.depth,box.height];
 for(const o of [v,e,n,k]){
  o.preview_bounds=[Array.from({length:3},(_,i)=>Math.min(...o.parts.map(q=>q[i]))),Array.from({length:3},(_,i)=>Math.max(...o.parts.map(q=>q[i]+q[i+3])))];
  o.plan_rings=rectangleOutline(o.parts.map(([x,y,z,w,d])=>[x,y,x+w,y+d]));
 }
}
// Bath-photo-01/05/06: tiled ledge beneath the radiator abuts the
// shaft, and the paper holder and brush hang on the shaft return.
// Hidden end and front alignment remain working photo estimates.
function syncBathroomRadiatorLedge(db,X,Y,x,z0){
 const r=db.records,s=r.bathroom_shaft_survey,layout=s.radiator_ledge_photo_layout;
 const ledge=r.photo_objects.find(q=>q.id===1024),rad=r.photo_objects.find(q=>q.id===1023),access=r.photo_objects.find(q=>q.id===1035),tub=r.objects.find(q=>q.id===1);
 if(!layout||!ledge||!rad||!tub)return;
 const protectedObject=o=>o.field_verified===true||o.actual_coordinates_mm!=null||o.actual_dimensions_mm!=null;
 const bounds=o=>{o.preview_bounds=[Array.from({length:3},(_,j)=>Math.min(...o.parts.map(p=>p[j]))),Array.from({length:3},(_,j)=>Math.max(...o.parts.map(p=>p[j]+p[j+3])))];o.plan_rings=rectangleOutline(o.parts.map(([a,b,z,w,d])=>[a,b,a+w,b+d]));};
 if(!protectedObject(ledge)){
  const apron=r.photo_objects.find(q=>q.id===1030),start=Math.max(tub.max[1],...(apron?.parts||[]).map(p=>p[1]+p[4]))+layout.working_tub_end_gap_mm;
  const back=x+2,front=layout.actual_front_from_window_wall_mm==null?X:x+layout.actual_front_from_window_wall_mm,height=layout.actual_height_mm??layout.working_height_mm;
  assert(front>back&&Y>start&&height>0,'bathroom radiator ledge photo constraints');
  ledge.parts=[[back,start,z0,front-back,Y-start,height,ledge.parts[0][6]]];
  ledge.geometry_status='photo_estimate_aligned_to_shaft_and_tub_not_measured';
  ledge.anchor='По фото: плиточный уступ под радиатором до торца шахты; передний край рабоче совмещён с плоскостью шахты, скрытый край у ванны не обмерен.';
  ledge.tile_finish={tile_dimensions_mm:r.bathroom_tile_profile.measured_tile_dimensions_mm,grout_mm:r.bathroom_tile_profile.measured_grout_mm,grid_origin_mm:[back,Y,z0],source_refs:layout.source_refs,layout_status:'window_wall_grid_alignment_photo_estimate_not_measured'};
  bounds(ledge);
 }
 if(access&&!protectedObject(access)&&[4,5].includes(access.parts.length)){
  const [paper,roll,cup,handle]=access.parts,dy=Y-.1-Math.max(paper[1]+paper[4],roll[1]+roll[4]),paperDx=x+layout.working_paper_center_from_wall_mm-(paper[0]+paper[3]/2);
  const cupRearGap=layout.working_brush_bracket_projection_mm,dx=x+layout.working_brush_center_from_wall_mm-(cup[0]+cup[3]/2),cy=Y-cupRearGap-(cup[1]+cup[4]);
  const move=(p,a,b)=>[p[0]+a,p[1]+b,...p.slice(2)];
  const c=move(cup,dx,cy),h=move(handle,dx,cy),p=move(paper,paperDx,dy),q=move(roll,paperDx,dy);
  const bracketW=28,bracketH=22,bracketX=c[0]+c[3]/2-bracketW/2,bracketZ=c[2]+c[5]*.76;
  access.parts=[p,q,c,h,[bracketX,c[1]+c[4]-1,bracketZ,bracketW,cupRearGap+.9,bracketH,'#a78b4b']];
  access.part_shapes=['box','box','box','box','box'];
  access.wall_sides=['shaft_return'];
  access.anchor='Держатель бумаги и подвесной ёршик на торце шахты по фото 01/05; высота и положение оценочные.';
  access.geometry_status='photo_estimate_mounted_on_shaft_return_not_measured';
  bounds(access);
 }
}

function applyBathroomShaftSurvey(db){
 const r=db.records,s=r.bathroom_shaft_survey,room=r.rooms.find(q=>q.id===2),f=r.floors.find(q=>q.id===room?.geometry?.floor_id);
 if(!s||!f||s.archive_floor_ring?.length!==10)return false;
 const p=s.archive_floor_ring,x=p[6][0],y=p[6][1],X=x+s.depth_mm,Y=y-s.working_width_mm;
 assert(X> x&&Y>p[7][1]&&Y<y,'обмер шахты ванной');
 const q=[[X,y],[X,Y],[x,Y]],ring=[...p.slice(0,6),...q,...p.slice(7)];
 f.rings=[ring];f.area=area(ring.slice(0,-1))/1e6;f.source_status='mixed_archive_and_owner_shaft_survey';
 room.geometry.area_m2=f.area;room.geometry.source_status=f.source_status;room.geometry.status='archive_contour_with_owner_measured_shaft';
 const z0=room.geometry.ceiling.world_z_mm-room.geometry.ceiling.height_mm,z1=z0+(room.ceiling_actual_mm??room.geometry.ceiling.height_mm);
 const sr=[[x,Y],[X,Y],[X,y],[x,y],[x,Y]],id=s.id;
 r.walls=r.walls.filter(w=>w.id!==id);r.walls.push({id,rings:[sr],room_ids:[2],source_status:'owner_measured_finished_enclosure_archived_anchor',field_verified:false,dimensions_mm:{depth:s.depth_mm,width_range:s.width_range_mm,working_width:s.working_width_mm},vertical_range_mm:[z0,z1],source_refs:[s.photo_reference],material:s.material,hidden_construction_status:'unknown'});
 syncBathroomMeasuredAssembly(db,X,Y,y,z0);
 syncBathroomRadiatorLedge(db,X,Y,x,z0);
 const triangles=[],hp=s.hatch_position_mm,hm=s.hatch_dimensions_mm,hr=s.hatch_recess_geometry;
 const quad=(A,B,C,D)=>[[A,B,C],[A,C,D]],plane=(x,a,b,c,d)=>quad([x,b,c],[x,a,c],[x,a,d],[x,b,d]);
 const ya=hp?.horizontal_start_world_y_mm,yb=ya+hm?.width,za=z0+hp?.bottom_above_floor_mm,zb=z0+hp?.top_above_floor_mm;
 if(hr&&ya>Y&&yb<y&&za>z0&&zb<z1){
  for(const a of [[Y,ya,z0,z1],[yb,y,z0,z1],[ya,yb,z0,za],[ya,yb,zb,z1]])triangles.push(...plane(X,...a));
  const bx=X-hr.working_depth_mm;
  // Slice the measured hatch at the same bounds as the reveal mesh.
  // The floor stays outside the shaft: this recess begins above it, and
  // hidden construction and actual recess depth remain unverified.
  const shaft=r.walls.find(w=>w.id===id);
  shaft.recess_section={entity_id:'bathroom-hatch-recess',cut_world_z_mm:PLAN_CUT_WORLD_Z_MM,opening_y_range_mm:[ya,yb],opening_z_range_mm:[za,zb],working_depth_mm:hr.working_depth_mm,actual_depth_mm:hr.actual_depth_mm,depth_status:hr.depth_status,field_verified:false};
  if(PLAN_CUT_WORLD_Z_MM>=za&&PLAN_CUT_WORLD_Z_MM<zb){
   assert(bx>x&&bx<X,'shaft recess depth outside enclosure');
   shaft.rings=[[[x,Y],[X,Y],[X,ya],[bx,ya],[bx,yb],[X,yb],[X,y],[x,y],[x,Y]]];
   shaft.recess_section.active_at_cut=true;
  }else shaft.recess_section.active_at_cut=false;
  r.architecture=r.architecture.filter(a=>a.id!=='bathroom-hatch-recess');
  r.architecture.push({id:'bathroom-hatch-recess',room_id:2,kind:'reveal',source_status:'owner_measured_opening_visual_recess_depth',field_verified:false,color:[55,52,48,255],triangles:[...plane(bx,ya,yb,za,zb),...quad([X,ya,za],[bx,ya,za],[bx,ya,zb],[X,ya,zb]),...quad([X,yb,za],[X,yb,zb],[bx,yb,zb],[bx,yb,za]),...quad([X,ya,za],[X,yb,za],[bx,yb,za],[bx,ya,za]),...quad([X,ya,zb],[bx,ya,zb],[bx,yb,zb],[X,yb,zb])]});
 }else triangles.push(...plane(X,Y,y,z0,z1));
 const A=[...q[1],z0],B=[...q[2],z0],C=[...q[2],z1],D=[...q[1],z1];triangles.push([A,B,C],[A,C,D]);
 r.architecture=r.architecture.filter(a=>a.id!==id);r.architecture.push({id,room_id:2,kind:'wall',color:[244,241,235,255],source_status:'owner_measured_finished_enclosure_archived_anchor',source_refs:[s.photo_reference],triangles});
 // Retain original segment identifiers and archive endpoints as provenance.
 const seg=(id,a,b)=>{const old=r.segments.find(v=>v.id===id);if(old){old.a=a;old.b=b;old.length=Math.hypot(b[0]-a[0],b[1]-a[1]);old.source_status='mixed_archive_and_owner_shaft_survey';}};
 seg(3436869,p[5],q[0]);seg(3438128,p[7],q[2]);
 r.segments=r.segments.filter(v=>![-98210,-98211].includes(v.id));
 for(const [id,a,b] of [[-98210,q[0],q[1]],[-98211,q[1],q[2]]])r.segments.push({id,a,b,length:Math.hypot(b[0]-a[0],b[1]-a[1]),room_id:2,source_status:'measured'});
 for(const [id,a,b] of [[-98025,p[5],q[0]],[-98026,q[2],p[7]]]){const d=r.measurements.find(v=>v.id===id);if(d){d.a=[...a,z0];d.b=[...b,z0];d.source_status='calculated_unverified';d.observed_mm=null;}}
 return true;
}

function mountBathroomRobes(db){
 const r=db.records,o=r.photo_objects.find(q=>q.id===1036),m=o?.wall_mount,room=r.rooms.find(q=>q.id===2),p=r.floors.find(q=>q.id===room?.geometry?.floor_id)?.rings?.[0];
 if(!m||!p||!room?.geometry?.ceiling)return;
 const a=p[4],b=p[3],wallY=a[1],L=b[0]-a[0],z0=room.geometry.ceiling.world_z_mm-room.geometry.ceiling.height_mm,t=r.bathroom_tile_profile;
 assert(m.wall_side==='step'&&L>0&&Math.abs(b[1]-wallY)<1e-6,'bath robe wall mount face');
 const surface=wallY-t.grout_surface_offset_working_mm-t.face_raise_from_grout_working_mm,parts=[],shapes=[];
 for(const q of m.robes){
  const cx=a[0]+q.center_from_inner_corner_mm,top=z0+q.bottom_above_floor_mm+q.height_mm,hw=m.working_hook_width_mm,hh=m.working_hook_height_mm,hp=m.working_hook_projection_mm,d=m.working_cloth_depth_mm;
  assert(cx-q.width_mm/2>=a[0]&&cx+q.width_mm/2<=b[0]&&top<room.geometry.ceiling.world_z_mm,'bath robe within host wall');
  // The mounting plate penetrates the relief slightly, the peg reaches into the gathered cloth.
  parts.push([cx-hw/2,surface-3,top-hh/2,hw,wallY-(surface-3)-.01,hh,m.working_hook_color],[cx-hw/4,surface-hp,top-5,hw/2,hp-2,10,m.working_hook_color],[cx-hw/4,surface-hp,top-5,hw/2,8,15,m.working_hook_color],[cx-q.width_mm/2,surface-hp-d/2,top-q.height_mm,q.width_mm,d,q.height_mm,q.color]);
  shapes.push('hook_plate','hook_peg','hook_tip','hanging_robe');
 }
 o.parts=parts;o.part_shapes=shapes;o.preview_bounds=[Array.from({length:3},(_,i)=>Math.min(...parts.map(p=>p[i]))),Array.from({length:3},(_,i)=>Math.max(...parts.map(p=>p[i]+p[i+3])))];o.plan_rings=rectangleOutline(parts.map(([x,y,z,dx,dy])=>[x,y,x+dx,y+dy]));
 m.resolved_wall_y_mm=wallY;m.resolved_finished_face_y_mm=surface;
}

function completeBathroomDetails(db){
 const r=db.records,room=r.rooms.find(q=>q.id===2),f=r.floors.find(q=>q.id===room?.geometry?.floor_id);
 if(!f?.rings?.[0]||![10,12].includes(f.rings[0].length))return false;
 const p=f.rings[0],source=id=>r.architecture.find(q=>q.source_ref===id||q.id==='face-'+id),wall=source(3436929),head=source(3434296),jamb=source(3434219),doorHead=source(3436814);
 if(!wall||!head||!jamb||!doorHead)return false;
 const range=a=>{const z=a.triangles.flat().map(q=>q[2]);return [Math.min(...z),Math.max(...z)]};
 const [z0,z1]=range(wall),H=room.ceiling_actual_mm??z1-z0,[wlo,whi]=range(jamb).map(v=>v-z0),dh=range(doorHead)[1]-z0;
 if(!(H>2000&&wlo>0&&whi<H&&dh<H&&dh>0))return false;
 // Recessed luminaire follows the finished ceiling plane.
 const ceilingFixture=r.photo_objects.find(q=>q.id===1039);
 if(ceilingFixture?.ceiling_mount?.type==='recessed'){
  const part=ceilingFixture.parts[0],trim=ceilingFixture.ceiling_mount.working_visible_trim_mm;
  assert(trim>0&&trim<part[3]&&trim<part[4],'bathroom recessed light trim');
  part[2]=z0+H-trim;part[5]=trim;
  ceilingFixture.preview_bounds=[[part[0],part[1],part[2]],[part[0]+part[3],part[1]+part[4],part[2]+part[5]]];
 }
 const status='calculated_unverified',prefix='bathroom-elevation-',rect=(a,b,c,d)=>[[a,c],[b,c],[b,d],[a,d]];
 const shaft=p.length===12;
 const specs=[
 {name:'Стена у ванны',side:'bath',a:0,b:1,faces:[3436929]},
 {name:'Стена с дверью',side:'entrance',a:1,b:3,faces:[3436921,3438171],opening:{kind:'door',a:2,b:3,lo:0,hi:dh}},
 {name:'Торец выступа',side:'step',a:3,b:4,faces:[3436891]},
 {name:'Правая стена у тумбы',side:'vanity_right',a:4,b:5,faces:[3436898]},
 {name:'Стена за раковиной',side:'vanity_back',a:5,b:6,faces:[3436869]},
 {name:'Стена с окном',side:'window',a:shaft?8:6,b:0,faces:[3438128,3438139],opening:{kind:'window',a:shaft?10:8,b:shaft?9:7,lo:wlo,hi:whi}},
 ...(shaft?[{name:'Длинная грань шахты',side:'shaft_long',a:6,b:7,faces:[-98210]},{name:'Торец шахты',side:'shaft_return',a:7,b:8,faces:[-98211]}]:[])
 ];
 const makeProjection=(q,a,u,len)=>{const pp=q.parts||[],out=[];for(let i=0;i<pp.length;i++){const [x,y,z,dx,dy,dz]=pp[i],corners=[[x,y],[x+dx,y],[x+dx,y+dy],[x,y+dy]],t=corners.map(v=>(v[0]-a[0])*u[0]+(v[1]-a[1])*u[1]),l=Math.max(0,Math.min(...t)),h=Math.min(len,Math.max(...t));if(h-l<1)continue;const lo=Math.max(0,z-z0),hi=Math.min(H,z+dz-z0);if(hi-lo<1)continue;const shape=q.part_shapes?.[i];const ring=shape==='ellipse_y'?Array.from({length:48},(_,k)=>[(l+h)/2+(h-l)/2*Math.cos(k*Math.PI/24),(lo+hi)/2+(hi-lo)/2*Math.sin(k*Math.PI/24)]):rect(l,h,lo,hi);out.push({rings:[ring],kind:'furniture',id:q.id,name:q.name,status:q.geometry_status||status});}return out;};
 r.elevations=r.elevations.filter(e=>!String(e.id).startsWith(prefix));
 r.measurements=r.measurements.filter(d=>!(d.id<=-98100&&d.id>=-98129&&d.room_id===2));
 const map=db.meta.engineering.face_to_wall||(db.meta.engineering.face_to_wall={});
 for(let i=0;i<specs.length;i++){
  const s=specs[i],a=p[s.a],b=p[s.b],len=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/len,(b[1]-a[1])/len],at=q=>(q[0]-a[0])*u[0]+(q[1]-a[1])*u[1],id=prefix+s.side,details=[];
  const add=(kind,l,h,lo,hi)=>{if(h-l>.01&&hi-lo>.01)details.push({kind,ring:rect(l,h,lo,hi),status});};
  let op=null;if(s.opening){const o=s.opening,t=[at(p[o.a]),at(p[o.b])].sort((a,b)=>a-b);op={kind:o.kind,start_mm:Math.max(0,t[0]),end_mm:Math.min(len,t[1]),bottom_mm:o.lo,top_mm:o.hi,source_status:status};add('wall',0,op.start_mm,0,H);add('wall',op.end_mm,len,0,H);add('wall',op.start_mm,op.end_mm,0,o.lo);add('wall',op.start_mm,op.end_mm,o.hi,H);add(o.kind==='window'?'glass':'door',op.start_mm,op.end_mm,o.lo,o.hi);}
  else if(s.side==='shaft_long'&&r.bathroom_shaft_survey?.hatch_recess_geometry){
   const hp=r.bathroom_shaft_survey.hatch_position_mm,hm=r.bathroom_shaft_survey.hatch_dimensions_mm,lo=a[1]-hp.horizontal_start_world_y_mm-hm.width,hi=lo+hm.width,bot=hp.bottom_above_floor_mm,top=hp.top_above_floor_mm;
   if(lo>0&&hi<len&&bot>0&&top<H){
     // This is the very same physical opening as the recess cut in the 3D
     // shaft surface: its owner-measured size and photo-estimated horizontal
     // location are derived from the canonical shaft survey.
     op={kind:'service_hatch',start_mm:lo,end_mm:hi,bottom_mm:bot,top_mm:top,
      source_status:'owner_measured_size_photo_estimated_position',field_verified:false,
      horizontal_uncertainty_mm:hp.horizontal_photo_estimate?.uncertainty_mm??null,
      actual_recess_depth_mm:r.bathroom_shaft_survey.hatch_recess_geometry.actual_depth_mm};
     add('wall',0,lo,0,H);add('wall',hi,len,0,H);
     add('wall',lo,hi,0,bot);add('wall',lo,hi,top,H);
     add('service_hatch',lo,hi,bot,top);
    }else add('wall',0,len,0,H);
  }else add('wall',0,len,0,H);
  const object_details=[];
  const ids=s.side==='vanity_back'?[1015,1016,1018]:s.side==='vanity_right'?[1017,1015]:[];
  for(const q of r.photo_objects.filter(q=>q.room===2&&(q.wall_sides?.includes(s.side)||(!q.wall_sides&&ids.includes(q.id)))))object_details.push(...makeProjection(q,a,u,len));
  if(s.side==='bath'){const tub=r.objects.find(q=>q.id===1);if(tub?.min&&tub?.max){const q={id:tub.id,name:tub.name,parts:[[...tub.min,...tub.max.map((v,j)=>v-tub.min[j]),'#fff']]};object_details.push(...makeProjection(q,a,u,len));}}
  const measuredShaft=s.side==='shaft_long'||s.side==='shaft_return';
  const measurements=[['Длина стены',Math.round(len*10)/10,measuredShaft?(s.side==='shaft_long'?'обмер 503–504 мм':'обмер'):'расчёт'],['Высота по архиву',Math.round(H*10)/10,'не уточнено']];
  if(op){const source=op.kind==='service_hatch'?'обмер владельца; положение по фото':'SKP';
    measurements.push(['Ширина проёма',Math.round((op.end_mm-op.start_mm)*10)/10,source],['Высота проёма',Math.round((op.top_mm-op.bottom_mm)*10)/10,source],['Высота низа проёма',Math.round(op.bottom_mm*10)/10,op.kind==='service_hatch'?'расчёт по обмеру столешницы':'SKP']);}
  r.elevations.push({id,geometry:{room_id:2,side:s.side,name:s.name,faces:s.faces,rings:details.map(d=>[d.ring]),details,object_details,width:len,height:H,opening:op,source_status:status},measurements});
  for(const face of s.faces)map[String(face)]=id;
  r.measurements.push({id:-98100-i,room_id:2,a:[...a,z0],b:[...b,z0],length_mm:len,label:s.name,source_status:measuredShaft?'measured':status,observed_mm:measuredShaft?len:null,offset_mm:330});
 }
 const ceilingId='bathroom-derived-ceiling',outline=p.slice(0,-1),Z=z0+H;
 // The archived entrance lintel is recessed relative to the lower floor
 // boundary. Derive the ceiling perimeter at the actual ceiling elevation;
 // never move the door, change its opening, or infer a finish thickness.
 const lintel=source(3436821),leftReturn=source(3436946),rightReturn=source(3436583);
 const upperAudit={source_ids:['face-3436821','face-3436946','face-3436583'],ceiling_world_z_mm:Z,status:'unresolved_source_section',field_verified:false,ceiling_area_delta_m2:0,perimeter_xy_mm:outline};
 const eps=1e-7,section=(face,z)=>{
  if(!face?.triangles.length)return [];
  return face.triangles.flatMap(t=>{
   const hits=[];
   for(let i=0;i<3;i++){const a=t[i],b=t[(i+1)%3];if(Math.abs(a[2]-z)<eps)hits.push(a.slice(0,2));if((a[2]<z&&b[2]>z)||(a[2]>z&&b[2]<z))hits.push(a.slice(0,2).map((v,j)=>v+(b[j]-v)*(z-a[2])/(b[2]-a[2])));}
   const pts=hits.filter((p,i)=>!hits.slice(0,i).some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<eps));
   return pts.length===2?[pts]:[];
  });
 };
 const atX=(edges,x)=>{
  for(const [a,b] of edges){if(x<Math.min(a[0],b[0])-eps||x>Math.max(a[0],b[0])+eps||Math.abs(b[0]-a[0])<eps)continue;return [x,a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])];}
  return null;
 };
 // Derive low-Y lintel corners at the intersection with the existing
 // skewed return, not its far end. Preserve plane, head heights and far edge.
 // This is a working junction, not a survey; larger changes need evidence.
 if(lintel?.triangles.length===2&&leftReturn&&rightReturn){
  const pts=lintel.triangles.flat(),X=pts[0][0],ys=pts.map(q=>q[1]),zs=pts.map(q=>q[2]),L=Math.min(...ys),R=Math.max(...ys),B=Math.min(...zs),T=Math.max(...zs);
  const a=atX(section(leftReturn,B),X),b=atX(section(leftReturn,T),X),c=atX(section(rightReturn,B),X),e=atX(section(rightReturn,T),X);
  if(pts.every(q=>Math.abs(q[0]-X)<eps)&&a&&b&&c&&e&&Math.abs(c[1]-R)<eps&&Math.abs(e[1]-R)<eps&&Math.abs(a[1]-L)<1&&Math.abs(b[1]-L)<1&&a[1]<R&&b[1]<R){
   const A=[X,a[1],B],C=[X,b[1],T],D=[X,R,T],F=[X,R,B];
   lintel.triangles=[[A,F,D],[A,D,C]];
   lintel.source_status='calculated_existing_lintel_return_intersection';lintel.source_refs=['face-3436946','face-3436583'];lintel.field_verified=false;
   const face=r.faces.find(q=>q.id===3436821),el=r.elevations.find(q=>q.id==='128');
   if(face)face.loops=[[[0,B],[0,T],[b[1]-R,T],[a[1]-R,B]]];
   if(el){const origin=Math.min(a[1],b[1]);el.geometry.rings=[[[[R-origin,B],[R-origin,T],[b[1]-origin,T],[a[1]-origin,B],[R-origin,B]]]];el.geometry.width=R-origin;el.geometry.height=T-B;}
   upperAudit.lintel_join_derived=true;
   // The top face belongs to this same junction; leaving its archived
   // rectangular corner behind creates a wedge between it and the lintel.
   const cap=source(3436827),farReturn=source(3436618);
   if(cap?.triangles.length===2&&farReturn){
    const cp=cap.triangles.flat(),U=Math.max(...cp.map(q=>q[0]));
    const near=atX(section(leftReturn,T),X),far=atX(section(leftReturn,T),U);
    const back=atX(section(farReturn,T),U);
    if(U>X&&near&&far&&back&&Math.abs(back[1]-R)<eps&&cp.every(q=>Math.abs(q[2]-T)<eps&&(Math.abs(q[0]-X)<eps||Math.abs(q[0]-U)<eps)&&(Math.abs(q[1]-R)<eps||Math.abs(q[1]-L)<1||Math.abs(q[1]-(Math.abs(q[0]-X)<eps?near[1]:far[1]))<eps))){
     const C0=[X,near[1],T],C1=[U,far[1],T],C2=[U,R,T],C3=[X,R,T];
     cap.triangles=[[C0,C1,C2],[C0,C2,C3]];
     cap.source_status='calculated_existing_lintel_cap_return_intersections';
     cap.source_refs=[lintel.id,leftReturn.id,rightReturn.id,farReturn.id];cap.field_verified=false;
     upperAudit.cap_join_derived=true;
    }
   }
  }
 }
 const ls=section(lintel,Z).flat(),left=section(leftReturn,Z),right=section(rightReturn,Z),same=(a,b)=>a&&b&&Math.hypot(a[0]-b[0],a[1]-b[1])<eps;
 if(ls.length){
  const lo=ls.reduce((a,b)=>a[1]<b[1]?a:b),hi=ls.reduce((a,b)=>a[1]>b[1]?a:b),X=lo[0];
  const a=atX(left,p[2][0]),b=atX(left,X),c=atX(right,X),d=atX(right,p[3][0]);
  if(ls.every(q=>Math.abs(q[0]-X)<eps)&&X>p[2][0]&&same(a,p[2])&&b&&same(c,hi)&&same(d,p[3])&&b[1]<=lo[1]+eps&&lo[1]<hi[1]){
   const oldArea=area(outline);
   outline.splice(3,0,b,...(same(b,lo)?[]:[lo]),hi);
   Object.assign(upperAudit,{status:'derived_from_existing_upper_faces_unverified_join',header_edge_xy_mm:[lo,hi],return_edge_xy_mm:[a,b],unresolved_join_mm:Math.hypot(lo[0]-b[0],lo[1]-b[1]),ceiling_area_delta_m2:(area(outline)-oldArea)/1e6});
  }
 }
 r.bathroom_ceiling_boundary_audit=upperAudit;
 const tris=triangulateFace([outline.map(q=>[...q,Z])],[0,0,1]);
 assert(Math.abs(tris.reduce((n,t)=>n+area(t.map(q=>q.slice(0,2))),0)-area(outline))<.1,'площадь потолка ванной');
 r.architecture=r.architecture.filter(q=>q.id!==ceilingId);
 r.architecture.push({id:ceilingId,room_id:2,kind:'ceiling',source_status:room.ceiling_actual_mm!=null?'owner_measured':status,material:room.ceiling_construction?.material??null,construction_status:room.ceiling_construction?.source_status??null,source_refs:upperAudit.source_ids,field_verified:false,color:[241,240,236,255],triangles:tris});

 // Photo-observed bathroom tile finish: generated from canonical wall endpoints.
 // This is surface material only; it never creates, fills or modifies a structural wall.
 // The tile module and grout are owner-measured; only tile contours are visually estimated.
 r.architecture=r.architecture.filter(q=>!String(q.id).startsWith('bathroom-photo-finish-'));
 for(const finish of (r.wall_finishes||[]).filter(q=>q.room_id===2&&q.material==='ceramic_tile')){
  const spec=specs.find(s=>s.side===finish.side);
  const el=r.elevations.find(e=>e.id===prefix+finish.side)?.geometry;
  if(!spec||!el)continue; // Tile only wall portions outside door and window openings.
  const a=p[spec.a],b=p[spec.b],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const tx=(b[0]-a[0])/len,ty=(b[1]-a[1])/len,nx=-ty,ny=tx;
  const tw=finish.tile_width_mm,th=finish.tile_height_mm,joint=finish.grout_mm;
  if(!(tw>40&&th>40&&joint>0&&joint<tw/8&&joint<th/8))continue;
  const surf=(u0,u1,h0,h1,offset)=>{const v=(u,h)=>[a[0]+tx*u+nx*offset,a[1]+ty*u+ny*offset,z0+h];
   const q=[v(u0,h0),v(u1,h0),v(u1,h1),v(u0,h1)];
   // The floor contour is CCW; these triangles must face the room interior.
   return [[q[0],q[2],q[1]],[q[0],q[3],q[2]]];};
  const wallRects=el.details.filter(q=>q.kind==='wall').map(q=>{const us=q.ring.map(v=>v[0]),hs=q.ring.map(v=>v[1]);return [Math.min(...us),Math.max(...us),Math.min(...hs),Math.max(...hs)]});
  const profile=r.bathroom_tile_profile;
  assert(profile?.profile_field_verified===false&&profile?.measured_grout_mm===joint&&profile?.measured_tile_dimensions_mm?.[0]===tw&&profile?.measured_tile_dimensions_mm?.[1]===th,'canonical tile profile or measured module mismatch');
  // One continuous ceramic surface per tile: inset raised face and four
  // bevel facets, with no overlapping second grid or additional outline mesh.
  const grout=[],tiles=[],tileModules=[],triangleColors=[];
  const groutOffset=profile.grout_surface_offset_working_mm,edgeOffset=groutOffset+profile.edge_raise_from_grout_working_mm,faceOffset=groutOffset+profile.face_raise_from_grout_working_mm;
  const bevel=profile.bevel_inset_working_mm;
  assert(bevel>0&&bevel<Math.min(tw,th)/4&&edgeOffset<faceOffset,'Invalid ceramic relief');
  const gridStart=Number.isFinite(finish.horizontal_grid_start_mm)?finish.horizontal_grid_start_mm:(finish.horizontal_grid_anchor==='outer_corner'?(len%(tw+joint)-(tw+joint)):0);
  const gridPitch=tw+joint,verticalPitch=th+joint,firstU=gridStart+Math.floor((0-gridStart)/gridPitch)*gridPitch;
  const emit=(out,u0,u1,h0,h1)=>{
   for(const [l,r,bot,top] of wallRects){
    const aa=Math.max(l,u0),bb=Math.min(r,u1),cc=Math.max(bot,h0),dd=Math.min(top,h1);
    if(bb-aa>1e-4&&dd-cc>1e-4)out.push(...surf(aa,bb,cc,dd,groutOffset));
   }
  };
  // Clip each sloped facet against structural wall rectangles, interpolating
  // the depth at cuts (door, window, hatch, ceiling). Every projected point
  // belongs to exactly one ceramic facet or one grout polygon.
  function clipFacet(poly,axis,bound,sign){
   const out=[];for(let i=0;i<poly.length;i++){const A=poly[i],B=poly[(i+1)%poly.length],da=sign*(A[axis]-bound),db=sign*(B[axis]-bound);
    if(da>=-1e-9)out.push(A);if((da>0&&db<0)||(da<0&&db>0)){const f=da/(da-db);out.push(A.map((v,j)=>v+f*(B[j]-v)));}}
   return out;
  }
  function emitFacet(poly,shade=1){
   for(const [l,r,bot,top] of wallRects){
    let clipped=poly;for(const [axis,bound,sign] of [[0,l,1],[0,r,-1],[1,bot,1],[1,top,-1]]){clipped=clipFacet(clipped,axis,bound,sign);if(clipped.length<3)break;}
    if(clipped.length<3)continue;
    const world=clipped.map(([u,h,depth])=>[a[0]+tx*u+nx*depth,a[1]+ty*u+ny*depth,z0+h]);
    for(let i=1;i+1<clipped.length;i++){const A=clipped[0],B=clipped[i],C=clipped[i+1];if(Math.abs((B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]))>1e-6){tiles.push([world[0],world[i+1],world[i]]);triangleColors.push(finish.tile_rgba.map((v,j)=>j===3?v:Math.min(255,Math.round(v*shade))));}}
   }
  }
  // Photo-observed decoration; grid locations and relief depth remain estimates.
  const decor=finish.side==='bath'?[{column:1,row:13,pattern:'round_dots',nx:5,ny:4,source:'bath-photo-02'},{column:Math.floor(len/gridPitch)-1,row:11,pattern:'padded_squares',nx:5,ny:4,source:'bath-photo-08'},{column:Math.floor(len/gridPitch)-1,row:8,pattern:'offset_rectangles',nx:3,ny:3,source:'bath-photo-08'}]:[];
  if(finish.side==='bath')profile.decorative_tiles_working=decor.map(q=>({...q,side:finish.side,position_status:'photo_grid_estimate_not_measured',relief_height_mm:1.6}));
  function emitDecorativeFace(ring,style){
   const [u0,h0,depth]=ring[0],[u1,h1]=ring[2],N=style.nx*8,M=style.ny*8;
   const point=(i,j)=>{
    const u=i/N,v=j/M,edge=Math.min(1,Math.min(u,1-u)*style.nx*5,Math.min(v,1-v)*style.ny*5);
    const row=Math.min(style.ny-1,Math.floor(v*style.ny)),x=2*((u*style.nx+(style.pattern==='offset_rectangles'&&row%2?.5:0))%1)-1,y=2*((v*style.ny)%1)-1;
    const bump=style.pattern==='round_dots'?Math.max(0,1-(x*x+y*y)/.64)**1.5:Math.max(0,1-(Math.abs(x)/.85)**6-(Math.abs(y)/.82)**6)**1.5;
    return [u0+(u1-u0)*u,h0+(h1-h0)*v,depth+1.6*edge*bump];
   };
   for(let i=0;i<N;i++)for(let j=0;j<M;j++){
    const A=point(i,j),B=point(i+1,j),C=point(i+1,j+1),D=point(i,j+1);
    const shade=(P,Q,R)=>Math.max(.91,Math.min(1.055,1+(R[2]-P[2])*.045));
    emitFacet([A,B,C],shade(A,B,C));emitFacet([A,C,D],shade(A,C,D));
   }
  }
  for(let u=firstU;u<len;u+=gridPitch)for(let h=0;h<H;h+=verticalPitch){
   const u0=u+joint/2,u1=u0+tw,h0=h+joint/2,h1=h0+th;
   const rings=profile.relief_bands_working.map(b=>{const s=bevel*b.inset_fraction,depth=edgeOffset+(faceOffset-edgeOffset)*b.raise_fraction;return [[u0+s,h0+s,depth],[u1-s,h0+s,depth],[u1-s,h1-s,depth],[u0+s,h1-s,depth]]});
   const style=decor.find(q=>q.column===Math.round((u-gridStart)/gridPitch)&&q.row===Math.round(h/verticalPitch));
   const start=tiles.length;if(style)emitDecorativeFace(rings[rings.length-1],style);else emitFacet(rings[rings.length-1]);
   for(let k=0;k<rings.length-1;k++)for(let i=0;i<4;i++){const j=(i+1)%4;emitFacet([rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i]],profile.relief_bands_working[k].face_shade[i]);}
   if(tiles.length>start)tileModules.push({u_mm:u0,h_mm:h0,width_mm:tw,height_mm:th,first_triangle:start,triangle_count:tiles.length-start,...(style?{decorative_variant:style.pattern,decorative_source:style.source,decorative_position_status:'photo_grid_estimate_not_measured'}:{})});
   emit(grout,u,u0,h,h+verticalPitch);
   emit(grout,u1,u+gridPitch,h,h+verticalPitch);
   emit(grout,u0,u1,h,h0);
   emit(grout,u0,u1,h1,h+verticalPitch);
  }
  const shared={room_id:2,kind:'finish',source_status:finish.source_status,
   render_only:true,field_verified:false,source_refs:finish.source_refs};
  r.architecture.push({id:'bathroom-photo-finish-'+finish.side+'-grout',...shared,
   color:finish.grout_rgba,triangles:grout});
  r.architecture.push({id:'bathroom-photo-finish-'+finish.side+'-tile',...shared,
   color:finish.tile_rgba,triangles:tiles,triangle_colors:triangleColors,tile_modules:tileModules});
  // Avoid a second mesh perimeter: it does not exist on the owner's tile layout.
 }

 r.architecture=r.architecture.filter(a=>!String(a.id).startsWith('bathroom-photo-floor-'));
 const ff=(r.floor_finishes||[]).find(q=>q.room_id===2);
 if(ff?.plank_width_mm>20&&ff.plank_length_mm>20){
 // Clip each decorative plank against the same physical floor mesh used
 // by the plan and 3D. No separate set of rectangular floor patches.
 const floorMesh=r.architecture.find(q=>q.id==='floor-room-2');
 const groups=ff.colors.map(()=>[]),w=ff.plank_width_mm,L=ff.plank_length_mm,g=ff.grout_mm;
 if(floorMesh?.triangles?.length&&groups.length){
  const pts=floorMesh.triangles.flat(),min=k=>Math.min(...pts.map(q=>q[k])),max=k=>Math.max(...pts.map(q=>q[k]));
  const x0=min(0),x1=max(0),y0=min(1),y1=max(1);
  const clip=(poly,axis,val,sign)=>{const out=[];for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length],da=sign*(a[axis]-val),db=sign*(b[axis]-val);
   if(da>=0)out.push(a);
   if((da>=0)!==(db>=0)){const t=da/(da-db);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);}
  }return out;};
  for(let y=y0,j=0;y<y1;y+=w,j++)for(let x=x0-(j%2)*L/2,k=0;x<x1;x+=L,k++){
   const rect=[Math.max(x0,x+g/2),Math.min(x1,x+L-g/2),Math.max(y0,y+g/2),Math.min(y1,y+w-g/2)];
   if(rect[1]-rect[0]<.1||rect[3]-rect[2]<.1)continue;
   for(const tri of floorMesh.triangles){
    let poly=tri.map(q=>q.slice(0,2));
    poly=clip(poly,0,rect[0],1);poly=clip(poly,0,rect[1],-1);
    poly=clip(poly,1,rect[2],1);poly=clip(poly,1,rect[3],-1);
    for(let q=1;q+1<poly.length;q++){
     const A=poly[0],B=poly[q],C=poly[q+1];
     if(Math.abs((B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]))<.02)continue;
     groups[(j+k)%groups.length].push([A,B,C].map(p=>[p[0],p[1],z0+.8]));
    }
   }
  }
 }
 for(let i=0;i<groups.length;i++)r.architecture.push({id:'bathroom-photo-floor-'+i,room_id:2,kind:'finish',color:ff.colors[i],source_status:ff.source_status,source_refs:ff.source_refs,render_only:true,triangles:groups[i]});
 }
 // Visual glazing is a derivative of the same archived window and opening.
 // A single pane is displayed; number of sashes and the exact glass depth
 // remain unknown, so neither the archive nor field dimensions are altered.
 const glazingId='bathroom-window-glazing';
 r.architecture=r.architecture.filter(q=>q.id!==glazingId);
 const archiveWindow=r.windows.find(q=>q.id===3434296);
 const windowElevation=r.elevations.find(q=>q.id===prefix+'window')?.geometry?.opening;
 const wr=archiveWindow?.rings?.[0];
 if(wr?.length>=4&&windowElevation?.kind==='window'){
  const xs=wr.map(q=>q[0]),ys=wr.map(q=>q[1]);
  const xlo=Math.min(...xs),xhi=Math.max(...xs),ylo=Math.min(...ys),yhi=Math.max(...ys);
  const lo=z0+windowElevation.bottom_mm,hi=z0+windowElevation.top_mm;
  const span=yhi-ylo,expected=windowElevation.end_mm-windowElevation.start_mm;
  if([xlo,xhi,ylo,yhi,lo,hi].every(Number.isFinite)&&xhi-xlo>10&&hi-lo>100&&Math.abs(span-expected)<3){
   const x=(xlo+xhi)/2,a=[x,ylo,lo],b=[x,yhi,lo],c=[x,yhi,hi],d=[x,ylo,hi];
   r.architecture.push({id:glazingId,room_id:2,kind:'glass',color:[182,205,216,95],
    source_status:'calculated_unverified',field_verified:false,render_only:true,
    source_refs:[3434296],plane_status:'window_depth_visual_estimate_not_measured',
    triangles:[[a,b,c],[a,c,d]]});
  }
 }

 room.geometry.ceiling={height_mm:H,world_z_mm:z0+H,area_m2:area(outline)/1e6,source_status:room.ceiling_actual_mm!=null?'owner_measured':status,actual_height_mm:room.ceiling_actual_mm??null,construction_type:room.ceiling_construction?.type??null,construction_status:room.ceiling_construction?.source_status??null,recessed_luminaires:room.ceiling_construction?.recessed_luminaires??null};
 room.geometry.openings=r.elevations.filter(e=>e.geometry.room_id===2&&e.geometry.opening).map(e=>({...e.geometry.opening,side:e.geometry.side}));
 // Bathroom door: the direction and hinge side are an owner-confirmed
 // observation; the width and jamb coordinates are archived geometry.
 // The 90° arc is schematic, not a measured maximum opening angle.
 const bathDoor=r.objects.find(q=>q.id===63),confirmed=bathDoor?.opening_observation;
 const swingId='bathroom-door-63';
 r.plan_features=r.plan_features.filter(q=>q.entity_id!==swingId);
 const doorOpening=room.geometry.openings.find(q=>q.side==='entrance'&&q.kind==='door');
 if(doorOpening&&confirmed?.source==='owner_confirmed'&&
    confirmed.direction==='outward_to_corridor'&&
    confirmed.hinge_side_from_bathroom==='left'&&
    confirmed.viewpoint==='bathroom_facing_corridor'){
  const hinge=p[3],free=p[2],width=Math.hypot(hinge[0]-free[0],hinge[1]-free[1]);
  assert(Math.abs(hinge[0]-free[0])<.1&&hinge[1]>free[1]&&width>600&&width<1000,'bathroom entrance hinge orientation');
  // Looking out of the bathroom is +X; the viewer's left is +Y.
  const end=[hinge[0]+width,hinge[1]];
  doorOpening.swing={source:'owner_confirmed',viewpoint:confirmed.viewpoint,
   direction:confirmed.direction,hinge_side_from_bathroom:confirmed.hinge_side_from_bathroom,
   hinge_world_xy_mm:[...hinge],free_edge_closed_world_xy_mm:[...free],
   schematic_open_end_world_xy_mm:end,schematic_angle_deg:90,
   actual_open_angle_deg:confirmed.actual_open_angle_deg??null,
   width_source:'archived_opening_not_measured',status:'direction_confirmed_angle_schematic'};
  // Both the room opening and its wall elevation must describe the same
  // physical doorway, rather than silently diverging after a confirmation.
  const entranceElevation=r.elevations.find(q=>q.id==='bathroom-elevation-entrance');
  if(entranceElevation?.geometry?.opening){
   entranceElevation.geometry.opening.swing=doorOpening.swing;
   entranceElevation.measurements=[
    ...entranceElevation.measurements.filter(q=>q[0]!=='Открывание'),
    ['Открывание','Наружу в коридор; петли слева из ванной','подтверждено владельцем']
   ];
  }
  r.plan_features.push({kind:'door_swing',entity_id:swingId,room_id:2,
   points:[[...hinge],[...free],end],radius_mm:width,sweep:1,
   status:'owner_confirmed_direction_hinge_schematic_angle'});
 }
 return true;
}
// A room audit is derived, not a second geometry source. Unknown physical
// elements remain observations, never fabricated meshes or dimensions.
function bathroomGeometryAudit(db){
 const r=db.records,room=r.rooms.find(q=>q.id===2),floor=r.floors.find(q=>q.id===room?.geometry?.floor_id),ring=floor?.rings?.[0];
 if(!ring?.length)return {status:'missing_room_geometry'};
 const parts=r.photo_objects.filter(q=>Number(q.room)===2).map(q=>({id:q.id,source:'photo',parts:q.parts||[],intended_overlap_ids:q.intended_overlap_ids||[]}));
 const tub=r.objects.find(q=>q.id===1);
 if(tub?.min?.length===3&&tub?.max?.length===3)parts.push({id:tub.id,source:'archive',parts:[[...tub.min,...tub.max.map((v,i)=>v-tub.min[i])]]});
 const valid=p=>Array.isArray(p)&&p.slice(0,6).length===6&&p.slice(0,6).every(Number.isFinite)&&p.slice(3,6).every(v=>v>0);
 const collision_candidates=[],expected_interface_candidates=[],invalid_parts=[],outside=[];
 const inside=(x,y)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
 for(const o of parts)for(const p of o.parts){if(!valid(p)){invalid_parts.push(o.id);continue;}const [x,y,z,w,d]=p;const tol=Math.min(.5,w/4,d/4);const shaft=r.bathroom_shaft_survey,hp=shaft?.hatch_position_mm,hr=shaft?.hatch_recess_geometry;const sx=ring[6]?.[0],base=room.geometry.ceiling.world_z_mm-room.geometry.ceiling.height_mm;if(o.id===1022&&o.parts.length===2&&x<room.geometry.bounds[0]&&o.parts.indexOf(p)===1){const spec=r.exterior_wall_template.windows.find(q=>q.id===3434296),section=r.windows.find(q=>q.id===spec.id)?.working_section;if(section&&Math.abs(x-section.frame_inside_plane_mm)<.01&&Math.abs(x+w-spec.inside)<.01&&Math.abs(y-spec.lo)<.01&&Math.abs(y+d-spec.hi)<.01&&Math.abs(z+p[5]-spec.bottom)<.01)continue;}if(o.id===1032&&hr&&x>=sx-hr.working_depth_mm-.01&&x+w<=sx+.01&&y>=hp.horizontal_start_world_y_mm-.01&&y+d<=hp.horizontal_start_world_y_mm+shaft.hatch_dimensions_mm.width+.01&&z>=base+hp.bottom_above_floor_mm-.01&&z+p[5]<=base+hp.top_above_floor_mm+.01)continue;if(![[x+tol,y+tol],[x+w-tol,y+tol],[x+tol,y+d-tol],[x+w-tol,y+d-tol]].every(q=>inside(...q)))outside.push(o.id);}
 for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){
  const a=parts[i],b=parts[j];let max=0;
  for(const p of a.parts.filter(valid))for(const q of b.parts.filter(valid)){const v=[0,1,2].map(k=>Math.min(p[k]+p[k+3],q[k]+q[k+3])-Math.max(p[k],q[k]));if(v.every(n=>n>1))max=Math.max(max,v.reduce((x,y)=>x*y,1));}
  if(max>0){const expected=a.intended_overlap_ids?.find(q=>q.id===b.id)||b.intended_overlap_ids?.find(q=>q.id===a.id);const rec={a:a.id,b:b.id,bounding_overlap_mm3:max};if(expected)expected_interface_candidates.push({...rec,reason:expected.reason});else collision_candidates.push(rec);}
 }
 const observations=(r.engineering_observations||[]).filter(q=>Number(q.room_id)===2);
 return {status:'derived_archive_check_not_field_verified',checked_object_ids:parts.map(q=>q.id),collision_candidates,expected_interface_candidates,invalid_parts:[...new Set(invalid_parts)],outside_footprint_candidates:[...new Set(outside)],opening_count:room.geometry.openings?.length??null,elevation_count:r.elevations.filter(q=>q.geometry?.room_id===2).length,observations:observations.map(q=>({type:q.type,location_description:q.location_description,dimensions_mm:q.dimensions_mm??null,coordinates_mm:q.coordinates_mm??null,status:q.status})),photo_match_verified:false};
}
function inventoryApartment(db){
 const r=db.records,rooms=r.rooms,valid=p=>Array.isArray(p)&&p.length>=3&&p.slice(0,3).every(Number.isFinite);
 const hasBounds=b=>Array.isArray(b)&&b.length===2&&b.every(valid)&&b[0].every((v,i)=>b[1][i]>=v);
 const round=v=>Math.round(v*10)/10;
 function inside(p,ring){let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit}
 const floor=rooms.map(room=>({id:room.id,ring:r.floors.find(f=>f.id===room.geometry?.floor_id)?.rings?.[0]})).filter(q=>q.ring?.length>=4);
 // A centre alone cannot classify a long multi-room assembly as furniture.
 const classify=b=>{if(!hasBounds(b))return null;const a=b[0],z=b[1],tx=Math.min(.5,(z[0]-a[0])/4),ty=Math.min(.5,(z[1]-a[1])/4);const pts=[[a[0]+tx,a[1]+ty],[z[0]-tx,a[1]+ty],[a[0]+tx,z[1]-ty],[z[0]-tx,z[1]-ty],[(a[0]+z[0])/2,(a[1]+z[1])/2]];const matches=floor.filter(f=>pts.every(p=>inside(p,f.ring)));return matches.length===1?matches[0].id:null;};
 function record(o,b,source,roomId,photoRefs){
  const g=hasBounds(b)?b:null,estimated=g?g[1].slice(0,3).map((v,i)=>round(v-g[0][i])):null;
  const partial=Array.isArray(o.actual_dimensions_mm)&&o.actual_dimensions_mm.length===3&&o.actual_dimensions_mm.some(v=>Number.isFinite(v)&&v>0)?o.actual_dimensions_mm:null;
  const measured=partial&&partial.every(v=>Number.isFinite(v)&&v>0)?partial:null;
  return {id:source+'-'+o.id,source_id:o.id,name:o.name,category:o.category||'photo_object',room_id:roomId??null,room_status:source==='photo'?'photo_assignment':roomId==null?'unresolved':'calculated_from_footprint',source,geometry_bounds_mm:g,dimensions_mm:measured||estimated,dimensions_status:measured?'measured':estimated?'calculated_unverified':'unknown',photo_refs:photoRefs,photo_match_status:source==='photo'?'visual_estimate_not_verified':'not_verified',physical_status:o.status==='planned_not_delivered'||o.physical_delivery_status==='future'?'planned_not_delivered':o.status==='design_option'?'design_option':o.current_model===false?'superseded':'current_working',actual_dimensions_mm:partial,actual_coordinates_mm:o.actual_coordinates_mm??null};
 }
 const items=[];
 for(const o of r.objects){const b=o.id===3&&o.working_cabin_geometry?o.working_cabin_geometry.assembly_bounds_mm:[o.min,o.max];items.push(record(o,b,'archive',classify(b),[]));}
 for(const o of r.photo_objects){const ps=(o.parts||[]).filter(p=>Array.isArray(p)&&p.slice(0,6).length===6&&p.slice(0,6).every(Number.isFinite)&&p.slice(3,6).every(v=>v>0));
  const b=ps.length?[Array.from({length:3},(_,j)=>Math.min(...ps.map(p=>p[j]))),Array.from({length:3},(_,j)=>Math.max(...ps.map(p=>p[j]+p[j+3])))]:o.preview_bounds;
  if(hasBounds(b))o.preview_bounds=b;
  const photos=[...new Set(o.photos||[])];items.push(record(o,b,'photo',Number(o.room)||null,photos));
 }
 // Existing kitchen cabinet identities are explicitly supported by the photo
 // module inventory; do not reclassify a superseded archival body as foreign
 // merely because its inaccurate footprint crosses the measured wall.
 const kitchen=r.kitchen_geometry_audit?.cabinet_reconstruction;
 for(const module of kitchen?.modules||[]){
  const item=items.find(q=>q.source==='archive'&&q.source_id===module.archive_id);
  const old=r.objects.find(q=>q.id===module.archive_id),active=r.photo_objects.find(q=>q.id===old?.render_suppressed_by);
  assert(item&&old&&active&&active.room===7&&active.supersedes_archive_ids?.includes(old.id),'Kitchen archive association requires current photo replacement');
  assert(kitchen.source_refs.includes(module.photo),'Kitchen archive association needs known photo evidence');
  item.footprint_room_id=item.room_id;item.room_id=7;item.room_status='photo_observed_archive_candidate';
  item.source_photo_refs=[module.photo];item.photo_match_status='archive_candidate_not_geometry_verified';
 }
 // Photo-observed room association and archive footprint are independent evidence.
 // Keep the existing archive identity; a photo match is a candidate, not an accepted mesh.
 const showerSurvey=(db.survey.photo_surveys||[]).find(q=>q.room_id===6&&q.feature_id==='shower-photo-survey-2026-12-16');
 const showerEvidence=[];
 if(showerSurvey){
  const validRefs=new Set(showerSurvey.persistent_archive?.files?.map(q=>q.id)||[]);
  const linked=new Set(),linkedSurfaces=new Set();
  for(const feature of showerSurvey.observed_features||[]){
   const refs=[...new Set(feature.refs||[])];assert(refs.length&&refs.every(q=>validRefs.has(q)),'Unknown shower source photo '+feature.id);
   const archiveIds=feature.archive_ids||[];
   const associations=archiveIds.map(id=>{
    const item=items.find(q=>q.source==='archive'&&q.source_id===id);
    assert(item&&!linked.has(id),'Missing or duplicate shower archive candidate '+id);linked.add(id);
    const footprintRoom=item.room_id;
    item.footprint_room_id=footprintRoom;
    item.room_id=showerSurvey.room_id;item.room_status='photo_observed_archive_candidate';
    item.source_photo_refs=refs;item.source_feature_id=feature.id;
    item.photo_match_status='archive_candidate_not_geometry_verified';
    if(id===3&&r.shower_cabin_photo_audit?.archive_render_replaced){item.photo_match_status='photo_reconstructed_working_geometry_not_verified';item.surface_ids=r.shower_cabin_photo_audit.surface_ids.slice();}
    const fixture=r.shower_fixture_photo_audit?.fixtures.find(q=>q.id===id);if(fixture){item.photo_match_status='photo_reconstructed_working_geometry_not_verified';item.surface_ids=fixture.surface_ids.slice();}
    return {inventory_id:item.id,archive_id:id,footprint_room_id:footprintRoom,physical_status:item.physical_status,field_verified:false};
   });
   // Existing loose archive faces can constitute one physical furniture candidate.
   // Keep the original triangles, but give their group a single inventory identity.
   const surfaceGroups=(feature.archive_surface_groups||[]).map(group=>{
    assert(group.surface_ids?.length&&group.source_refs?.length&&group.source_refs.every(q=>refs.includes(q)),'Invalid shower surface group provenance '+group.id);
    const surfaces=group.surface_ids.map(id=>{
     const s=r.architecture.find(q=>q.id===id);
     assert(s?.triangles?.length&&!linkedSurfaces.has(id),'Missing or duplicate shower furniture surface '+id);
     linkedSurfaces.add(id);return s;
    });
    const pts=surfaces.flatMap(q=>q.triangles.flat()),b=[0,1,2].map(j=>ext(pts,j));
    const replacement=r.photo_objects.find(q=>q.id===group.working_front_reconstruction?.replacement_id&&q.source_group_id===group.id);
    if(replacement)assert(surfaces.every(q=>q.render_suppressed_by===replacement.id),'Shower cabinet source faces must be superseded');
    const item={...record(group,[b.map(q=>q[0]),b.map(q=>q[1])],'archive_surface',showerSurvey.room_id,[]),room_status:'photo_observed_archive_candidate',source_feature_id:feature.id,source_photo_refs:group.source_refs.slice(),surface_ids:group.surface_ids.slice(),photo_match_status:group.source_status,physical_status:replacement?'superseded':'current_working',replacement_id:replacement?.id??null,photo_observed_front:group.photo_observed_front,archive_front_layout:group.archive_front_layout};
    items.push(item);
    return {inventory_id:item.id,canonical_id:group.id,surface_ids:item.surface_ids,source_refs:item.source_photo_refs,field_verified:false};
   });
   showerEvidence.push({id:feature.id,room_id:showerSurvey.room_id,source_refs:refs,canonical_id:feature.canonical_id??null,archive_candidates:associations,archive_surface_candidates:surfaceGroups,status:associations.length||surfaceGroups.length?'archive_candidate_not_geometry_verified':'observed_feature_mapping_pending',field_verified:false});
  }
 }
 // Room 6: each actual luminaire has one inventory identity.
 const sh=rooms.find(q=>q.id===6),layout=sh?.geometry?.ceiling?.luminaire_layout,owner=sh?.ceiling_construction?.owner_lighting_observation;
 if(layout&&owner){
  assert(layout.fixtures.length===owner.recessed_count,'SH-Q07 recessed fixture count');
  for(const f of layout.fixtures){
   const surfaces=f.surface_ids.map(id=>r.architecture.find(q=>q.id===id));
   assert(surfaces.every(q=>q?.room_id===6&&q.triangles.length),'SH-Q07 fixture surface identity');
   const pts=surfaces.flatMap(q=>q.triangles.flat()),b=[0,1,2].map(j=>ext(pts,j));
   items.push({...record({id:f.id,name:'Встроенный светильник GU10',category:'lighting'},[b.map(q=>q[0]),b.map(q=>q[1])],'derived',6,[]),room_status:'owner_confirmed_room',source_photo_refs:f.source_refs,source_feature_id:'SH-Q07',surface_ids:f.surface_ids.slice(),photo_match_status:'working_geometry_not_field_verified',physical_status:'current_working'});
  }
  assert(owner.vanity_fixture_count===1&&owner.vanity_spot_count===2,'SH-Q07 one double vanity fixture');
  items.push({...record({id:'shower-vanity-double-light',name:'Двойной светильник над раковинами',category:'lighting'},null,'owner_observation',6,[]),room_status:'owner_confirmed_room',source_feature_id:owner.id,photo_match_status:'geometry_pending',physical_status:'owner_confirmed_geometry_pending',lamp_count:owner.vanity_spot_count,approximate_globe_diameter_mm:owner.vanity_globe_diameter_approx_mm,surface_ids:[]});
 }
 const result={items,photo_refs:[...new Set(items.filter(o=>o.source==='photo').flatMap(o=>(o.photo_refs||[]).map(ref=>String(o.room_id)+':'+String(ref))))],photo_ref_identity:'room_id:photo_index',rooms:rooms.map(room=>{const a=items.filter(o=>o.room_id===room.id);return {id:room.id,name:room.name,has_floor:floor.some(f=>f.id===room.id),archive_objects:a.filter(o=>o.source==='archive').length,photo_objects:a.filter(o=>o.source==='photo').length,confirmed_dimensions:a.filter(o=>o.dimensions_status==='measured').length};}),unassigned:items.filter(o=>o.room_id==null).length,photo_archive_completeness:'unknown',photo_match_verified:false};
 result.shower_photo_evidence=showerEvidence;r.inventory=result;r.bathroom_geometry_audit=bathroomGeometryAudit(db);return result;
}

function officeMeasurementAudit(db){
 const r=db.records,room=r.rooms.find(o=>o.id===db.survey.room_id),g=room?.measurement,w=room?.working;
 if(!g||!w?.anchor||!w.end||!w.side||!w.door)return [];
 const id='room-'+room.id,rows=[],[x0,near,z]=w.anchor,far=near+w.length_mm;
 const append=(key,label,observation,geometry,status,method='обмер / рабочая геометрия',unit='мм')=>{
  const v=Number.isFinite(observation)?observation:null,k=Number.isFinite(geometry)?geometry:null;
  const residual=v!=null&&k!=null?k-v:null,verified=status==='measured'&&v!=null&&(residual==null||Math.abs(residual)<.51);
  rows.push({entity:id+'-'+key,label,value_mm:k??v,unit,status:verified?'confirmed':k==null&&v==null?'unknown':'calculated_unverified',observed_mm:v,calculated_mm:k,residual_mm:residual,method,observation_status:status});
 };
 const p=g.plan,e=g.entrance,n=g.end_window,s=g.side_window,pi=g.pipes,N=w.end,S=w.side;
 const add=(...args)=>append(...args);
 add('width-entrance','Ширина у входа',p.near_width_mm,w.near_width_mm,'measured');
 add('width-end','Ширина у торца',p.far_width_mm,w.far_width_mm,'measured');
 add('length','Длина кабинета',p.length_mm,w.length_mm,p.length_status==='owner_confirmed_component_chain'?'calculated_from_confirmed_components':'approximate',p.length_candidate_components_mm.join(' + ')+(p.length_status==='owner_confirmed_component_chain'?'; сумма подтверждённых компонентов, не прямой обмер':'; рабочая цепочка'));
 add('height','Высота потолка',p.finished_ceiling_mm,w.height_mm,'measured');
 add('door-span','Ширина между наличниками',e.inner_span_mm,w.door.inner[1]-w.door.inner[0],'measured');
 add('door-top-trim-width','Дверь: ширина верхнего наличника (контроль)',e.top_trim_width_mm,w.door.top_trim_width_mm,e.top_trim_width_mm!=null?'measured':'archive');
 add('door-outer-trim-height','Дверь: высота верхнего внешнего края наличника (контроль)',e.outer_trim_height_mm,w.door.outer_trim_height_mm,e.outer_trim_height_mm!=null?'measured':'archive');
 add('door-leaf-height','Дверь: высота полотна (контроль)',e.leaf_height_mm,w.door.leaf?.height_mm,e.leaf_height_mm!=null?'measured':'archive');
 add('door-trim','Ширина наличника',e.trim_width_mm,w.door.inner[0]-w.door.outer[0],'measured');
 add('door-long','Длинный простенок до внутреннего края наличника',e.inner_door_edges_plan_x_mm[0],w.door.inner[0]-x0,'measured');
 add('door-short','Короткий простенок до внутреннего края наличника',p.near_width_mm-e.inner_door_edges_plan_x_mm[1],x0+w.near_width_mm-w.door.inner[1],'measured');
 for(const [key,a,b,dep,niche] of [['end',n,N,n.inner_wall_to_frame_mm,n.wall_plane_niche_width_mm],['side',s,S,s.reveal_mm,s.width_mm]]){
  const prefix=key==='end'?'Торцевое окно':'Боковое окно';
  add(key+'-frame-width',prefix+': ширина рамы',a.frame_width_mm,b.frame[1]-b.frame[0],key==='end'||a.frame_width_status==='owner_measured'?'measured':'approximate');
  add(key+'-niche-width',prefix+': ширина ниши',niche,key==='end'?b.niche[1]-b.niche[0]:b.opening[1]-b.opening[0],key==='end'?'measured':'archive');
  add(key+'-reveal',prefix+': внутренний откос',dep,key==='end'?b.frame_y-far:x0-b.frame_x,'measured');
  add(key+'-frame-height',prefix+': высота рамы',a.frame_height_mm,b.head_z-b.frame_bottom_z,'measured');
  add(key+'-sill-z',prefix+': высота подоконника',a.sill_top_z_mm,b.sill_z-z,'measured');
  add(key+'-bottom',prefix+': низ рамы',a.frame_bottom_z_mm,b.frame_bottom_z-z,'measured');
  add(key+'-head',prefix+': верх рамы',null,b.head_z-z,'calculated','низ + высота');
  add(key+'-head-clear',prefix+': от верха до потолка',null,z+w.height_mm-b.head_z,'calculated','высота потолка − верх рамы');
  if(a.section){add(key+'-frame-depth',prefix+': глубина блока',a.section.frame_depth_mm,b.frame_depth_mm,'approximate','типовой обмер');
    add(key+'-external-reveal',prefix+': наружный откос',a.section.external_reveal_mm,null,'approximate','типовой обмер');
    add(key+'-wall-depth',prefix+': толщина стены',null,a.section.wall_thickness_mm,'calculated','внутренний откос + блок + наружный откос');}
 }
 add('side-end-clear','Боковое окно: от торца до рамы',s.end_corner_to_window_mm,far-S.frame[1],'measured');
 add('side-entry-clear','Боковое окно: от входа до рамы',s.window_to_entrance_wall_mm,S.frame[0]-near,'measured');
 add('end-sill-width','Торцевой подоконник: длина',n.sill_length_mm,N.sill[1]-N.sill[0],'measured');
 add('end-sill-left','Торцевой подоконник: от левого угла',n.sill_edges_mm[0],N.sill[0]-x0,'measured');
 add('end-sill-right','Торцевой подоконник: до правого угла',p.far_width_mm-n.sill_edges_mm[1],x0+w.far_width_mm-N.sill[1],'measured');
 const projections=n.front_projection_mm_by_end??[n.sill_projection_mm,n.sill_projection_mm];
 add('end-sill-proj','Торцевой подоконник: выступ вперёд слева',projections[0],far-N.sill_front_y,'measured');
 add('end-sill-proj-right','Торцевой подоконник: выступ вперёд справа',projections[1],far-(N.sill_front_y_right??N.sill_front_y),'measured');
 add('end-sill-left-overhang','Торцевой подоконник: левый выступ',n.side_overhang_mm[0],null,'measured','исходный обмер; не заменять расчётной центровкой');
 add('end-sill-right-overhang','Торцевой подоконник: правый выступ',n.side_overhang_mm[1],null,'measured','исходный обмер; не заменять расчётной центровкой');
 add('end-niche-residual','Разница ширины ниши по двум цепочкам',null,n.sill_length_mm-n.side_overhang_mm[0]-n.side_overhang_mm[1]-n.wall_plane_niche_width_mm,'calculated','сохранено исходное расхождение, не корректировать обмеры');
 const pipe=w.pipes;
 if(pipe){add('pipe-diameter','Трубы: диаметр',pi.diameter_mm,pipe.diameter_mm,'measured');add('pipe-gap','Трубы: просвет',pi.clear_gap_mm,pipe.axis_x_mm[1]-pipe.axis_x_mm[0]-pipe.diameter_mm,'measured');add('pipe-axis-gap','Трубы: межосевое расстояние',null,pipe.axis_x_mm[1]-pipe.axis_x_mm[0],'calculated');add('pipe-sill-gap','Трубы: от подоконника до края первой трубы',pi.sill_gap_mm,pipe.axis_x_mm[0]-pipe.diameter_mm/2-N.sill[1],'measured');add('pipe-wall-gap','Трубы: от стены до края',pi.wall_clearance_mm,far-pipe.axis_y_mm-pipe.diameter_mm/2,'approximate');add('pipe-height','Трубы: высота',pi.z_extent_mm?pi.z_extent_mm[1]-pi.z_extent_mm[0]:null,pipe.z_extent_mm?pipe.z_extent_mm[1]-pipe.z_extent_mm[0]:null,'measured');}
 const lights=r.objects.filter(o=>o.category==='lighting'&&o.min[1]>=near&&o.max[1]<=far&&o.min[0]>=x0&&o.max[0]<=x0+w.near_width_mm+200);
 w.engineering={status:'partial',lighting_archive:lights.map(o=>({id:o.id,name:o.name,bounds_mm:[o.min,o.max],status:'archive_not_confirmed_current'})),sockets:{status:'unknown',coordinates_mm:null,count:null},switches:{status:'unknown',coordinates_mm:null,count:null},wiring:{status:'unknown',routes:null}};
 add('lighting-count','Светильники: количество в архиве',null,lights.length,'archive','SKP; актуальность не подтверждена','шт.');
 add('socket-count','Розетки: количество',null,null,'unknown','нет фактических данных','шт.');
 add('switch-count','Выключатели: количество',null,null,'unknown','нет фактических данных','шт.');
 w.dimension_audit={records:rows.length,confirmed:rows.filter(r=>r.status==='confirmed').length,conflicts:rows.filter(r=>r.observation_status==='measured'&&r.residual_mm!=null&&Math.abs(r.residual_mm)>.51),engineering_status:'partial'};
 return rows;
}

function calculateDatabase(db){
 const r=db.records,out=[],add=(entity,label,value,verified=false,method='геометрия')=>out.push({entity,label,value_mm:value==null?null:Math.round(value*100)/100,status:value==null?'unknown':verified?'confirmed':'calculated_unverified',method});
 for(const w of [...r.walls,...r.uncertain_walls]){const p=w.rings[0],b=bounds(p);add(w.id,'Габарит X',b[2]-b[0]);add(w.id,'Габарит Y',b[3]-b[1]);for(let i=0;i<p.length-1;i++)add(w.id,'Грань '+(i+1),Math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]));if(w.vertical_range_mm)add(w.id,'Высота',w.vertical_range_mm[1]-w.vertical_range_mm[0]);}
 for(const room of r.rooms){const b=room.geometry?.bounds;if(b){add('room-'+room.id,'Габарит X',b[2]-b[0]);add('room-'+room.id,'Габарит Y',b[3]-b[1]);}add('room-'+room.id,'Высота потолка',room.geometry?.ceiling?.height_mm??room.ceiling_actual_mm??room.nominal_ceiling_mm,room.ceiling_actual_mm!=null,room.geometry?.ceiling?'рабочая геометрия потолка':'обмер / номинальная высота');}
 for(const w of r.windows){add('window-'+w.id,'Ширина',w.width,w.field_verified);add('window-'+w.id,'Глубина',w.frame_depth_mm??w.depth,w.field_verified&&w.frame_depth_mm!=null);if(w.section){for(const [label,key] of [['Внутренний откос','internal_reveal_mm'],['Толщина оконного блока','frame_depth_mm'],['Наружный откос','external_reveal_mm'],['Толщина стены по цепочке','wall_thickness_mm']])add('window-'+w.id,label,w.section[key],false,key==='wall_thickness_mm'?'расчёт по типовому узлу':'типовой узел / индивидуальный обмер');}}
 for(const room of r.rooms){const w=room.working;if(!w?.door?.leaf)continue;const id='room-'+room.id;
 add(id,'Потолок: отметка от пола',w.ceiling?.height_mm??null,room.measurement?.plan?.finished_ceiling_mm!=null,'обмер / расчёт');
 add(id,'Дверь: высота внутреннего проёма',w.door.height_mm,room.measurement?.entrance?.actual_height_mm!=null||w.door.height_status==='calculated_from_confirmed_trim_dimensions',w.door.height_status==='calculated_from_confirmed_trim_dimensions'?'расчёт по подтверждённым размерам: внешний верх минус ширина верхнего наличника':w.door.height_status==='calculated_from_outer_trim_assumed_top_width'?'расчёт: высота внешнего края минус предполагаемая ширина верхнего наличника':'обмер / SKP');
 add(id,'Дверь: высота верхнего внешнего края наличника',w.door.outer_trim_height_mm,room.measurement?.entrance?.outer_trim_height_mm!=null,'обмер');
 add(id,'Дверь: ширина верхнего наличника',w.door.top_trim_width_mm,room.measurement?.entrance?.top_trim_width_mm!=null,w.door.top_trim_width_status==='assumed_equal_to_side_trim'?'принята равной боковому, не измерена':'обмер / расчёт');
 add(id,'Дверь: зазор под полотном',w.door.leaf.bottom_clearance_mm,room.measurement?.entrance?.leaf_bottom_clearance_mm!=null,w.door.leaf.bottom_clearance_status==='owner_authorized_estimate'?'рабочее приближение, согласовано владельцем':'обмер / расчёт');
 add(id,'Дверь: высота полотна',w.door.leaf.height_mm,room.measurement?.entrance?.leaf_height_mm!=null,'обмер полотна');
 add(id,'Дверь: толщина полотна',w.door.leaf.thickness_mm,room.measurement?.entrance?.leaf_thickness_mm!=null,room.measurement?.entrance?.leaf_thickness_mm!=null?'обмер владельца':'расчётный визуальный параметр');
 const ownerSwing=room.measurement?.entrance?.swing;
 out.push({entity:id,label:'Дверь: направление открывания',value_mm:null,value_text:ownerSwing?.status==='owner_confirmed'?'Петли слева из кабинета (справа из коридора), внутрь к стене':null,status:ownerSwing?.status==='owner_confirmed'?'confirmed':'unknown',method:ownerSwing?.status==='owner_confirmed'?'со слов владельца; угол открывания не измерен':'нет фактических данных'});
 if(ownerSwing?.working_handle_estimate?.projection_status==='owner_accepted_working')out.push({entity:id,label:'Дверь: выступ ручки',value_mm:ownerSwing.working_handle_estimate.projection_from_leaf_face_mm,status:'owner_accepted_working',method:'согласовано владельцем без точного обмера'});
 if(w.door.leaf.handle_contact)out.push({entity:id,label:'Дверь: расчётный угол до упора ручки',value_mm:null,value_text:Math.round(w.door.leaf.handle_contact.angle_deg*10)/10+'°',status:'calculated_unverified',method:ownerSwing?.working_handle_estimate?.projection_status==='owner_accepted_working'?'Обмер проёма и простенка; выступ ручки согласован, положение ручки расчётное':'Обмер проёма и простенка; выступ и положение ручки не измерены'});
 add(id,'Торцевой подоконник: толщина',w.end.sill_thickness_mm,false,w.end.sill_thickness_status==='owner_accepted_working'?'согласовано владельцем без точного обмера':'расчётный визуальный параметр');if(w.end.sill_thickness_status==='owner_accepted_working')out.at(-1).status='owner_accepted_working';
 if(w.side.sill){add(id,'Боковой подоконник: длина',w.side.sill.length_mm,false,'расчёт по аналогии');add(id,'Боковой подоконник: выступ',w.side.sill.projection_mm,false,'расчёт по аналогии');add(id,'Боковой подоконник: толщина',w.side.sill.thickness_mm,false,w.side.sill.thickness_status==='owner_accepted_working'?'согласовано владельцем без точного обмера':'расчётный визуальный параметр');if(w.side.sill.thickness_status==='owner_accepted_working')out.at(-1).status='owner_accepted_working';}
 }
 for(const o of r.objects)for(let j=0;j<3;j++)add('object-'+o.id,['X','Y','Z'][j],o.max[j]-o.min[j],o.field_verified);
 for(const o of r.photo_objects){const p=o.preview_bounds;for(let j=0;p&&j<3;j++)add('photo-'+o.id,['X','Y','Z'][j],p[1][j]-p[0][j],Number.isFinite(o.actual_dimensions_mm?.[j])&&Math.abs(o.actual_dimensions_mm[j]-(p[1][j]-p[0][j]))<.01);for(const [k,l] of [['armrest_height','Высота подлокотников'],['backrest_height','Высота спинки'],['back_cushion_height','Высота подушек спинки'],['seat_height','Высота сиденья от пола'],['back_cushion_own_height','Собственная высота подушки спинки'],['tabletop_thickness','Толщина столешницы']])if(Number.isFinite(o.owner_measurements_mm?.[k]))add('photo-'+o.id,l,o.owner_measurements_mm[k],true,'обмер владельца');if(Number.isFinite(o.owner_approximate_dimensions_mm?.armrest_width))out.push({entity:'photo-'+o.id,label:'Толщина боковины подлокотника',value_mm:o.owner_approximate_dimensions_mm.armrest_width,status:'owner_approximate',method:'приблизительный обмер владельца'});if(Number.isFinite(o.owner_approximate_dimensions_mm?.usable_seat_depth))out.push({entity:'photo-'+o.id,label:'Полезная глубина сиденья',value_mm:o.owner_approximate_dimensions_mm.usable_seat_depth,status:'owner_approximate',method:'приблизительный обмер владельца'});if(Number.isFinite(o.owner_approximate_dimensions_mm?.current_height))out.push({entity:'photo-'+o.id,label:'Текущая высота регулируемого стола',value_mm:o.owner_approximate_dimensions_mm.current_height,status:'owner_approximate',method:'приблизительный обмер владельца'});}
 for(const d of r.measurements){if(d.a&&d.b){const length=Math.hypot(...d.a.map((v,j)=>v-d.b[j]));if(d.observed_mm===undefined)d.observed_mm=d.source_status==='measured'?d.length_mm:null;d.calculated_mm=length;d.residual_mm=d.observed_mm==null?null:length-d.observed_mm;d.length_mm=length;const agrees=d.observed_mm!=null&&Math.abs(d.residual_mm)<.5;if(d.observed_mm!=null)d.source_status=agrees?'measured':'calculated_unverified';}add('dimension-'+d.id,d.label||'Размер',d.length_mm,d.source_status==='measured','координаты концов');const rec=out.at(-1);rec.observed_mm=d.observed_mm??null;rec.residual_mm=d.residual_mm??null;}
 for(const e of r.elevations){const w=e.geometry;add('elevation-'+e.id,'Ширина развёртки',w.width);add('elevation-'+e.id,'Высота развёртки',w.height);}
 for(const s of r.segments)add('segment-'+s.id,'Длина отрезка',Math.hypot(...s.a.map((v,i)=>v-s.b[i])),s.source_status==='measured','координаты концов');
 const entry=db.survey.photo_surveys?.find(q=>q.feature_id==='apartment-entrance-zone');if(entry){const m=entry.owner_measurements_mm||{};for(const [id,label,v] of [['entry-floor-transition','От угла стены до порожка',m.floor_transition_from_corner],['entry-transition-clear-width','Между плинтусами',m.transition_clear_width_between_baseboards],['entry-baseboard-projection','Толщина плинтуса',m.baseboard_projection],['entry-floor-tile-length','Длина плитки прихожей',entry.floor.tile_dimensions_mm?.[0]],['entry-floor-tile-width','Ширина плитки прихожей',entry.floor.tile_dimensions_mm?.[1]]])if(Number.isFinite(v))add(id,label,v,true,'обмер владельца');if(Number.isFinite(entry.floor.entry_clear_width_mm))add('entry-transition-wall-width','Между стенами по линии порожка',entry.floor.entry_clear_width_mm,false,'расчёт по обмеру плинтусов');}
 // Bathroom engineering dimensions: distinguish observed constraints from
 // model-only separations. A bounding-envelope gap is not a certified aisle.
 const bath=r.rooms.find(o=>o.id===2),shaft=r.bathroom_shaft_survey,bo=id=>r.photo_objects.find(o=>o.id===id)?.preview_bounds,tub=r.objects.find(o=>o.id===1);
 if(bath?.geometry?.ceiling&&shaft&&tub&&[1015,1018,1020,1022,1023,1031,1032].every(id=>bo(id))){
  const z=bath.geometry.ceiling.world_z_mm-bath.geometry.ceiling.height_mm;
  const opening=k=>bath.geometry.openings.find(q=>q.kind===k);
  const rec=(id,label,v,obs=null,method='расчёт по рабочей геометрии, не обмер')=>{
   add('bathroom-'+id,label,v,Number.isFinite(obs)&&Math.abs(v-obs)<.01,method);
   Object.assign(out.at(-1),{observed_mm:obs,calculated_mm:v,residual_mm:Number.isFinite(obs)&&Number.isFinite(v)?v-obs:null});
  };
  const m=shaft.countertop_measurement_mm,h=shaft.hatch_dimensions_mm,rel=shaft.hatch_countertop_relation;
  const ct=bo(1020),op=opening('service_hatch');
  rec('countertop-top','Верх столешницы от пола',ct[1][2]-z,m.top_above_finished_floor,'обмер владельца / рабочая геометрия');
  rec('countertop-thickness','Толщина столешницы',ct[1][2]-ct[0][2],m.thickness,'обмер владельца / рабочая геометрия');
  rec('hatch-width','Ширина ревизионного проёма',op.end_mm-op.start_mm,h.width,'обмер владельца / развёртка');
  rec('hatch-height','Высота ревизионного проёма',op.top_mm-op.bottom_mm,h.height,'обмер владельца / развёртка');
  rec('hatch-offset','Верх проёма выше столешницы',op.top_mm-(ct[1][2]-z),rel.exact_offset_mm,'обмер владельца / развёртка');
  rec('hatch-depth','Фактическая глубина ревизионной ниши',shaft.hatch_recess_geometry.actual_depth_mm,null,'обмер отсутствует');
  rec('hatch-depth-working','Рабочая глубина ревизионной ниши',shaft.hatch_recess_geometry.working_depth_mm,null,'оценка, не обмер');
  for(const kind of ['door','window']){const o=opening(kind),n=kind==='door'?'Дверной проём':'Оконный проём';if(o){rec(kind+'-width',n+': ширина',o.end_mm-o.start_mm);rec(kind+'-height',n+': высота',o.top_mm-o.bottom_mm);rec(kind+'-bottom',n+': низ от пола',o.bottom_mm);}}
  const gap=(id,label,a,b,axis)=>rec(id,label,b[0][axis]-a[1][axis],null,'расстояние между габаритными плоскостями модели; не ширина прохода');
  gap('tub-toilet','Ванна — унитаз: расстояние по Y',[tub.min,tub.max],bo(1018),1);
  gap('tub-vanity','Ванна — тумба: расстояние по Y',[tub.min,tub.max],bo(1015),1);
  gap('toilet-vanity','Унитаз — тумба: расстояние по X',bo(1018),bo(1015),0);
  gap('radiator-sill','Радиатор — подоконник: расстояние по Z',bo(1023),bo(1022),2);
  rec('vanity-bottom','Низ тумбы от пола',bo(1015)[0][2]-z);
 }
 out.push(...officeMeasurementAudit(db));
 return out;
}

// Exposed vertical wall sides exclude material-to-material contact.
function wardrobeContactRemainder(x,y,Y,z,Z,c,reverse=false){
 const lo=Math.max(y,c.y_mm[0]),hi=Math.min(Y,c.y_mm[1]),bot=Math.max(z,c.z_mm[0]),top=Math.min(Z,c.z_mm[1]);
 const rects=hi>lo&&top>bot?[[y,lo,z,Z],[hi,Y,z,Z],[lo,hi,z,bot],[lo,hi,top,Z]]:[[y,Y,z,Z]];
 return rects.filter(([a,b,h,H])=>b>a&&H>h).map(([a,b,h,H])=>{
  if(reverse)[a,b]=[b,a];return [[x,a,h],[x,b,h],[x,b,H],[x,a,H]];
 });
}
// Owner-confirmed L topology; archive candidates do not prove material height or thickness.
// Zone 5: extend the owner-confirmed L-wall outside skin to the common
// finished ceiling. Preserve the cupboard lining and concealed material seam.
function completeLargeCupboardOuterHeight(db){
 const r=db.records,s=db.survey.large_cupboard_foam_block_topology;
 r.architecture=r.architecture.filter(q=>!['entry-cupboard-left-front-upper-return','living-entry-hall-upper-skin'].includes(q.id));
 for(const w of r.walls.filter(q=>['wall-section-3','wall-section-14'].includes(q.id)))delete w.confirmed_finished_vertical_range_mm;
 if(s?.full_height_wall_confirmed!==true||s.vertical_continuity_behind_separator!==true){delete r.large_cupboard_outer_height_audit;return;}
 const face=id=>r.architecture.find(q=>q.id===id),wall=id=>r.walls.find(q=>q.id===id);
 const block=wall('wall-section-14'),ret=wall('wall-section-3'),outer=face('face-3439785'),front=face('entry-cupboard-left-front-return'),ward=face('ceiling-room-9'),hall=face('ceiling-room-3'),ply=face('wardrobe-cupboard-adjacent-plywood');
 assert(block&&ret&&outer&&front&&ward&&hall&&ply,'C05 outer height sources');
 const [bx,by,bX,bY]=bounds(block.rings[0]),[rx,ry,rX,rY]=bounds(ret.rings[0]);
 const [z,plyTop]=ext(ply.triangles.flat(),2),[wz,wZ]=ext(ward.triangles.flat(),2),[hz,Z]=ext(hall.triangles.flat(),2),same=(a,b)=>Math.abs(a-b)<1e-6;
 // Exterior skin faces the corridor; its finished top follows that room's
 // actual ceiling, not the independently measured wardrobe plywood height.
 // Unequal ceilings do not prove the shape of the concealed masonry above them.
 assert(same(wz,wZ)&&same(hz,Z)&&same(plyTop,wZ)&&same(bx,rx)&&Math.abs(by-rY)<.001,'C05 ceiling and L source planes');
 const commonCeiling=same(wZ,Z);
 const sourceTop=Math.max(...face('entry-cupboard-lining-left').triangles.flat().map(p=>p[2]));
 assert(sourceTop<Z&&sourceTop>z,'C05 cupboard finish below common ceiling');
 const quad=(a,b,c,d)=>[[a,b,c],[a,c,d]];
 const rebuild=(q,axis,plane,lo,hi)=>{
  const pts=q.triangles.flat(),other=1-axis,[low,high]=ext(pts,other),[bottom,top]=ext(pts,2);
  assert(pts.every(p=>same(p[axis],plane))&&same(low,lo)&&same(high,hi)&&(same(top,sourceTop)||same(top,Z)),'C05 outer skin source '+q.id);
  const a=axis===0?[plane,lo,bottom]:[lo,plane,bottom],b=axis===0?[plane,hi,bottom]:[hi,plane,bottom];
  q.triangles=quad(a,b,[b[0],b[1],Z],[a[0],a[1],Z]);
  q.source_status='derived_owner_confirmed_full_height_existing_cupboard_outer_plane';
  return {id:q.id,axis,plane_mm:plane,span_mm:[lo,hi],z_mm:[bottom,Z],added_area_mm2:(hi-lo)*(Z-sourceTop)};
 };
 const faces=[rebuild(outer,0,bx,ry,bY)];
 // The lower front return is already owned by an archive face. Do not
 // unsuppress it; add only its missing upper continuation from the same plane.
 const owner=face(front.render_suppressed_by);
 assert(owner&&owner.triangles.some(t=>t.every(p=>same(p[1],ry)&&p[0]>=bx-1e-6&&p[0]<=rX+1e-6)&&t.some(p=>same(p[2],sourceTop))),'C05 front owner source');
 const id='entry-cupboard-left-front-upper-return';
 r.architecture.push({id,kind:'wall',feature_id:'entry-cupboard-right',source_status:'derived_owner_confirmed_full_height_existing_cupboard_outer_plane',source_refs:[owner.id,ret.id,hall.id,s.id],field_verified:false,color:owner.color,triangles:quad([bx,ry,sourceTop],[rX,ry,sourceTop],[rX,ry,Z],[bx,ry,Z])});
 faces.push({id,axis:1,plane_mm:ry,span_mm:[bx,rX],z_mm:[sourceTop,Z],added_area_mm2:(rX-bx)*(Z-sourceTop)});
 // Continue the existing corridor-facing header and left pier above
 // their archived top. The opposite finished wall already meets the
 // ceiling. This derives only the exposed skin, not hidden masonry.
 const opening=r.rooms.find(q=>q.id===5).geometry.openings.find(q=>q.id==='living-entry').working_detail.working_opening_bounds_mm;
 const left=wall('wall-section-1'),opposite=face('face-3437215'),cap=face('face-3437199');
 const [lx,ly,lX]=bounds(left.rings[0]);
 assert(same(lX,opening[0])&&same(opening[1],ly)&&opening[5]<sourceTop&&opposite&&cap,'C05 hall header source planes');
 const topEdges=owner.triangles.filter(t=>t.every(p=>same(p[1],ly))).map(t=>t.filter(p=>same(p[2],sourceTop))).filter(t=>t.length===2).map(t=>ext(t,0)).sort((a,b)=>a[0]-b[0]);
 assert(topEdges.some(([a,b])=>same(a,lx)&&same(b,lX))&&topEdges.some(([a,b])=>same(a,lX)&&same(b,bx)),'C05 hall header archive top edges');
 const capPts=cap.triangles.flat(),oppPts=opposite.triangles.flat();
 assert(capPts.some(p=>same(p[0],lx)&&same(p[1],ly)&&same(p[2],sourceTop))&&oppPts.some(p=>same(p[0],lX)&&p[2]>=Z-1e-6),'C05 hall header cap and opposite wall support');
 const headerId='living-entry-hall-upper-skin';
 const header={id:headerId,axis:1,plane_mm:ly,span_mm:[lx,bx],z_mm:[sourceTop,Z],added_area_mm2:(bx-lx)*(Z-sourceTop),source_refs:[owner.id,left.id,opposite.id,cap.id,hall.id,'living-entry'],field_verified:false};
 r.architecture.push({id:headerId,kind:'wall',feature_id:'living-entry',source_status:'derived_existing_hall_wall_to_finished_ceiling',source_refs:header.source_refs,field_verified:false,color:owner.color,triangles:quad([lx,ly,sourceTop],[bx,ly,sourceTop],[bx,ly,Z],[lx,ly,Z])});
 if(commonCeiling)for(const w of [block,ret])w.confirmed_finished_vertical_range_mm=[z,Z];
 r.large_cupboard_outer_height_audit={observation_id:s.id,source_refs:[block.id,ret.id,ward.id,hall.id,ply.id],floor_z_mm:z,ceiling_z_mm:Z,wardrobe_ceiling_z_mm:wZ,common_ceiling:commonCeiling,archive_top_z_mm:sourceTop,extension_mm:Z-sourceTop,faces,hall_header:header,hidden_material_boundary_verified:false,concealed_upper_contact_verified:false,field_verified:false};
}
function auditLargeCupboardFoamBlockTopology(db){
 const s=db.survey.large_cupboard_foam_block_topology,r=db.records;if(!s)return;
 const [back,ret]=s.candidate_wall_ids.map(id=>r.walls.find(q=>q.id===id));
 const door=r.rooms.find(q=>q.id===5).geometry.openings.find(q=>q.id===s.door_opening_candidate_id);
 assert(back&&ret&&door,'HT-Z5 L-wall candidates missing');
 const [x,y,X,Y]=bounds(back.rings[0]),[u,v,U,V]=bounds(ret.rings[0]);
 const overlap=[Math.min(X,U)-Math.max(x,u),Math.min(Y,V)-Math.max(y,v)];
 const main=r.uncertain_walls.find(q=>q.id==='wall-living-right-near'),[a,b,A,B]=bounds(main.rings[0]);
 const horizontal=X-x>Y-y,vertical=V-v>U-u,mainVertical=B-b>A-a;
 r.large_cupboard_foam_block_topology_audit={observation_id:s.id,source_refs:[back.id,ret.id,main.id,door.id],plan_shape:s.plan_shape,perpendicular_candidates:horizontal&&vertical&&mainVertical,corner_overlap_xy_mm:overlap,corner_connected:overlap.every(n=>n>=-0.001),door_return_edge_x_mm:u,door_archive_opening_edge_x_mm:door.working_detail.working_opening_bounds_mm[3],door_edge_residual_mm:u-door.working_detail.working_opening_bounds_mm[3],candidate_mapping_status:s.candidate_mapping_status,vertical_continuity_behind_separator:s.vertical_continuity_behind_separator,material_boundary_verified:false,full_height_verified:false,field_verified:false};
}
// C05: derive the assembly from actual section and finish planes, not the nominal estimate.
// The plywood is a real layer, not a hollow interval. Its visible front is
// the existing lining face; the back directly contacts the foam-block section.
// Derive the plan section from these same two planes without emitting a duplicate skin.
function syncLargeCupboardRearLining(db){
 const r=db.records,o=db.survey.large_cupboard_foam_block_topology?.assembly_observation;
 if(!o)return;
 const id='entry-cupboard-rear-plywood-section',f=r.architecture.find(q=>q.id==='entry-cupboard-lining-rear'),b=r.walls.find(q=>q.id==='wall-section-14'),p=r.uncertain_walls.find(q=>q.id==='wardrobe-cupboard-adjacent-plywood');
 const [x,y,X]=bounds(f.triangles.flat()),B=bounds(b.rings.flat())[1],D=bounds(p.rings.flat())[3],z=ext(f.triangles.flat(),2),[lo,hi]=o.plywood_each_side_range_mm;
 assert(B-y>=lo-1e-7&&B-y<=hi+1e-7,'Cupboard lining must respect owner range');
 assert(f.triangles.flat().every(q=>Math.abs(q[1]-y)<1e-7),'Cupboard lining finished plane');
 const ring=[[x,y],[X,y],[X,B],[x,B],[x,y]];
 r.uncertain_walls=r.uncertain_walls.filter(q=>q.id!==id);
 r.uncertain_walls.push({id,rings:[ring],room_ids:[3,9],feature_id:'entry-cupboard-right',name:'Задняя фанерная облицовка большого шкафа',source_refs:[f.id,b.id,o.id],source_status:'working_minimal_adjustment_within_owner_range_not_measured',field_verified:false,vertical_range_mm:z,dimensions:{model_thickness_mm:B-y,measured_thickness_mm:null,owner_approximate_thickness_range_mm:[lo,hi]},materials:{description:'Фанера',working_thickness_mm:B-y,actual_thickness_mm:null,substrate_wall_id:b.id,attachment:'direct_to_foam_block'}});
 b.materials.assembly_model_thickness_mm=D-y;b.materials.assembly_model_includes_cupboard_lining=true;b.materials.cupboard_interior_lining.working_thickness_mm=B-y;
 f.kind='architecture';f.boundary_role='finished_material_boundary';f.source_status='visible_finish_of_owner_range_working_plywood_section';f.material_section_id=id;
}

function auditLargeCupboardAssembly(db){
 const r=db.records,o=db.survey.large_cupboard_foam_block_topology?.assembly_observation;if(!o)return;
 const b=r.walls.find(q=>q.id==='wall-section-14'),p=r.uncertain_walls.find(q=>q.id==='wardrobe-cupboard-adjacent-plywood'),f=r.architecture.find(q=>q.id==='entry-cupboard-lining-rear'),g=r.architecture.find(q=>q.id===p.id);
 const [lo,hi]=o.plywood_each_side_range_mm,nom=o.foam_block_nominal_estimate_mm;
 const ys=q=>q.rings.flat().map(v=>v[1]),by=ys(b),py=ys(p),rear=f.triangles[0][0][1],B=Math.min(...by),C=Math.max(...by),D=Math.max(...py),P=Math.min(...py);
 assert(f.triangles.flat().every(v=>Math.abs(v[1]-rear)<1e-6)&&Math.abs(C-P)<1e-6&&g.triangles.flat().some(v=>Math.abs(v[1]-D)<1e-6),'C05 actual material plane references');
 assert(lo>0&&hi>=lo&&nom>0,'C05 source range');
 const range=[nom+2*lo,nom+2*hi],lining=B-rear,span=D-rear,block=C-B,ward=D-C;
 r.large_cupboard_assembly_audit={observation_id:o.id,source_ids:[f.id,b.id,p.id],working_planes_y_mm:[rear,B,C,D],working_cupboard_depth_mm:r.corridor_cupboard_depth_audit.large.depth_mm,working_cupboard_lining_candidate_mm:lining,working_block_mm:block,working_wardrobe_plywood_mm:ward,working_finished_span_mm:span,owner_lining_range_mm:[lo,hi],conditional_nominal_span_range_mm:range,cupboard_lining_shortfall_to_range_mm:Math.max(0,lo-lining,lining-hi),nominal_span_shortfall_mm:Math.max(0,range[0]-span,span-range[1]),block_range_if_existing_finished_planes_fixed_mm:[span-2*hi,span-2*lo],finished_span_range_if_archive_block_preserved_mm:[block+2*lo,block+2*hi],actual_assembly_thickness_mm:null,material_boundary_verified:false,field_verified:false};
}
function reconcileWardrobeRightContact(db){
 const r=db.records,wall=id=>r.uncertain_walls.find(q=>q.id===id),face=id=>r.architecture.find(q=>q.id===id);
 const ply=wall('wardrobe-cupboard-adjacent-plywood'),near=wall('wall-living-right-near'),far=wall('unverified-section-3');
 const [ ,y,x,Y]=bounds(ply.rings[0]),[nx,ny, ,nY]=bounds(near.rings[0]),[z,Z]=ply.vertical_range_mm;
 const [nz,nZ]=near.vertical_range_mm??db.meta.working.wall_sections.find(q=>q.id===near.id).vertical_range_mm;
 const [, ,fx,fy]=bounds(far.rings[0]),same=(a,b)=>Math.abs(a-b)<.00001;
 const upper=face('wardrobe-existing-right-wall-upper-face');
 assert(same(nx,x)&&same(fx,x)&&ny<=y&&nY>=Y&&nz<=z&&z<nZ&&nZ<Z&&fy>Y,'wardrobe plywood/right wall physical contact');
 const c={x_mm:x,y_mm:[y,Y],z_mm:[z,Z],source_refs:[ply.id,near.id,upper.id],internal_contact_area_mm2:(Y-y)*(Z-z),field_verified:false};
 // Rebuild upper side from material endpoints, not previously clipped mesh.
 const q=face(ply.id),internal=q.triangles.filter(t=>t.every(p=>same(p[0],x)));
 assert(internal.length===2||internal.length===0&&r.wardrobe_right_contact_audit,'wardrobe plywood end face');
 q.triangles=q.triangles.filter(t=>!internal.includes(t));q.source_status='derived_from_wardrobe_plywood_section_and_adjacent_wall_contact';
 upper.triangles=wardrobeContactRemainder(x,y,fy,nZ,Z,c).flatMap(([a,b,d,e])=>[[a,b,d],[a,d,e]]);
 upper.source_status='derived_from_existing_upper_wall_and_wardrobe_plywood_contact';
 // The archive-backed foam block footprint overlaps the right wall by a
 // narrow strip. Derive only the vertical intervals supported by the two
 // existing cupboard-back faces; the unobserved band remains unresolved.
 const block=r.walls.find(q=>q.id==='wall-section-14'),skins=['face-3439827','face-3437045'].map(id=>face(id));
 const [bx,by,bX,bY]=bounds(block.rings[0]);
 assert(bx<x&&bX>x&&same(bY,y)&&by>=ny-1e-5,'cupboard block/right wall common footprint');
 const archiveRanges=skins.map(q=>{
  const pts=q.triangles.flat(),[lo,hi]=ext(pts,2);
  assert(pts.every(p=>same(p[1],by))&&hi>lo,'cupboard back source plane');
  return [Math.max(lo,nz),Math.min(hi,nZ)];
 }).filter(([lo,hi])=>hi>lo).sort((a,b)=>a[0]-b[0]);
 assert(archiveRanges.every((a,i)=>i===0||a[0]>=archiveRanges[i-1][1]),'cupboard back source intervals overlap');
 const owner=db.survey.large_cupboard_foam_block_topology,confirmed=owner?.full_height_wall_confirmed===true&&owner?.vertical_continuity_behind_separator===true;
 // Owner-confirmed continuous wall: merge contact only within the existing right-wall mesh.
 const ranges=confirmed?[[Math.max(z,nz),Math.min(Z,nZ)]]:archiveRanges;
 assert(ranges.every(([lo,hi])=>hi>lo),'cupboard block contact height');
 c.block_contacts=ranges.map(([lo,hi])=>({x_mm:x,y_mm:[by,bY],z_mm:[lo,hi]}));
 c.block_contact_audit={source_refs:[block.id,...skins.map(q=>q.id),near.id],overlap_width_mm:Math.min(bX,bounds(near.rings[0])[2])-x,overlap_plan_area_mm2:(Math.min(bX,bounds(near.rings[0])[2])-x)*(bY-by),excluded_internal_side_area_mm2:ranges.reduce((n,[lo,hi])=>n+(hi-lo)*(bY-by),0),supported_z_ranges_mm:ranges,archive_z_ranges_mm:archiveRanges,owner_confirmed_continuity:confirmed,owner_observation_id:confirmed?owner.id:null,owner_wall_height_mm:confirmed?Z-z:null,unresolved_upper_contact_mm:confirmed?Math.max(0,Z-nZ):null,material_boundary_verified:false,full_height_verified:false};
 r.wardrobe_right_contact_audit=c;
}

// The lower pier meets the left edge of the cupboard's plywood lining.
function reconcileWardrobeNearPierContact(db){
 const r=db.records,wall=id=>r.uncertain_walls.find(q=>q.id===id),face=id=>r.architecture.find(q=>q.id===id);
 const pier=wall('unverified-section-1'),ply=wall('wardrobe-cupboard-adjacent-plywood'),opposite=wall('unverified-section-2');
 const [px,y,x,Y]=bounds(pier.rings[0]),[lx,py, ,pY]=bounds(ply.rings[0]),[z,Z]=pier.vertical_range_mm;
 const [ox, ,oX]=bounds(opposite.rings[0]),same=(a,b)=>Math.abs(a-b)<.00001;
 assert(same(x,lx)&&same(px,ox)&&same(x,oX)&&same(y,py)&&pY<Y&&ply.vertical_range_mm.every((v,i)=>same(v,pier.vertical_range_mm[i])),'wardrobe lower pier/plywood contact');
 const c={x_mm:x,y_mm:[py,pY],z_mm:[z,Z],source_refs:[pier.id,ply.id],internal_contact_area_mm2:(pY-py)*(Z-z),field_verified:false};
 const side=face('wardrobe-working-face-44'),lining=face(ply.id),internal=lining.triangles.filter(t=>t.every(p=>same(p[0],x)));
 assert(internal.length===2||internal.length===0&&r.wardrobe_near_pier_contact_audit,'wardrobe plywood left end face');
 lining.triangles=lining.triangles.filter(t=>!internal.includes(t));
 // Rebuild every time from the two final physical footprints.
 side.triangles=wardrobeContactRemainder(x,y,Y,z,Z,c).flatMap(([a,b,d,e])=>[[a,b,d],[a,d,e]]);
 side.source_status='derived_from_wardrobe_pier_and_plywood_contact';
 r.wardrobe_near_pier_contact_audit=c;
}

// C05: two different source IDs may cover the very same archived top
// plane. Preserve the archive owner and subtract only its proven overlap
// from the generated right-wall cap, independently of hidden material layers.
function auditWardrobeRightCapOwnership(db){
 const r=db.records,near=r.uncertain_walls.find(q=>q.id==='wall-living-right-near'),block=r.walls.find(q=>q.id==='wall-section-14'),src=r.architecture.find(q=>q.id==='face-3437199');
 delete r.wardrobe_right_cap_ownership_audit;
 if(!near||!block||!src||src.render_suppressed_by||src.boundary_role==='internal_wall_contact')return;
 const [x,y,X,Y]=bounds(near.rings[0]),[bx,by,bX,bY]=bounds(block.rings[0]),range=near.vertical_range_mm??db.meta.working.wall_sections.find(q=>q.id===near.id)?.vertical_range_mm;
 if(!range)return;
 const z=range[1],same=(a,b)=>Math.abs(a-b)<1e-8,rect=(p,u,v,U,V)=>p.every(q=>(same(q[0],u)||same(q[0],U))&&(same(q[1],v)||same(q[1],V)));
 if(near.rings.length!==1||near.rings[0].length!==5||!rect(near.rings[0],x,y,X,Y)||new Set(near.rings[0].map(q=>q.slice(0,2).join(','))).size!==4)return;
 const lo=Math.max(x,bx),hi=Math.min(X,bX),bot=Math.max(y,by),top=Math.min(Y,bY);
 if(!(hi>lo&&top>bot))return;
 const area=t=>Math.abs((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[2][0]-t[0][0])*(t[1][1]-t[0][1]))/2;
 const ts=src.triangles.filter(t=>t.every(q=>same(q[2],z))&&area(t)>1e-9);
 let owner=null;
 for(let i=0;i<ts.length&&!owner;i++)for(let j=i+1;j<ts.length&&!owner;j++){
  const a=ts[i],b=ts[j],pts=[...a,...b],[u,v,U,V]=bounds(pts);
  if(u>lo+1e-8||U<hi-1e-8||v>bot+1e-8||V<top-1e-8||!rect(pts,u,v,U,V))continue;
  const keys=t=>new Set(t.map(p=>p.slice(0,2).join(','))),ka=keys(a),kb=keys(b),common=[...ka].filter(k=>kb.has(k));
  if(new Set([...ka,...kb]).size!==4||common.length!==2)continue;
  const [A,B]=common.map(k=>k.split(',').map(Number));
  if(same(A[0],B[0])||same(A[1],B[1])||Math.abs(area(a)+area(b)-(U-u)*(V-v))>1e-6)continue;
  owner={bounds:[u,v,U,V],triangles:[a,b]};
 }
 if(!owner)return; // Never subtract a cap unless actual archive coverage is proven.
 const remain=[[x,y,lo,Y],[hi,y,X,Y],[lo,y,hi,bot],[lo,top,hi,Y]].filter(([a,b,c,d])=>c>a&&d>b);
 const removed=(hi-lo)*(top-bot),total=(X-x)*(Y-y),rest=remain.reduce((n,[a,b,c,d])=>n+(c-a)*(d-b),0);
 assert(Math.abs(total-rest-removed)<1e-6,'C05 top cap area conservation');
 r.wardrobe_right_cap_ownership_audit={source_refs:[src.id,block.id,near.id],archive_owner_id:src.id,generated_owner_id:near.id,plane_z_mm:z,overlap_xy_mm:[lo,bot,hi,top],source_rectangle_xy_mm:owner.bounds,remaining_rectangles_xy_mm:remain,source_generated_area_mm2:total,retained_generated_area_mm2:rest,removed_duplicate_area_mm2:removed,material_boundary_verified:false,concealed_upper_contact_verified:false};
}

function rightWallSurfaces(db){
 const r=db.records,records=[...r.walls,...r.uncertain_walls].filter(w=>w.id?.startsWith('wall-living-right-')),out=[];
 for(const w of records){const range=w.vertical_range_mm??db.meta.working.wall_sections?.find(x=>x.id===w.id)?.vertical_range_mm;if(!range)continue;const [z0,z1]=range,p=w.rings[0].slice(0,-1),col=[35,65,52,255],add=pts=>out.push({pts,color:col,kind:'wall',status:w.source_status||'calculated_unverified',entity_id:w.id});
  const north=w.id==='wall-living-right-far'?r.living_corner_junction_audit?.north?.north_contact:null;
  if(north){
   assert(Math.abs(z1-north.contact_z_mm[1])<1e-8&&north.contact_z_mm[0]>z0,'north internal contact height');
   const a=north.original_far_ring[2],b=north.original_far_ring[3],z=north.contact_z_mm[0];
   add([[...a,z0],[...b,z0],[...b,z],[...a,z]]);
  }
  for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],c=r.wardrobe_right_contact_audit;if(north&&north.contact_chain_xy.some((q,i,arr)=>i>0&&q[0]===a[0]&&q[1]===a[1]&&arr[i-1][0]===b[0]&&arr[i-1][1]===b[1]))continue;if(w.id==='wall-living-right-near'&&c&&Math.abs(a[0]-c.x_mm)<.00001&&Math.abs(b[0]-c.x_mm)<.00001){let rects=wardrobeContactRemainder(c.x_mm,Math.min(a[1],b[1]),Math.max(a[1],b[1]),z0,z1,c,a[1]>b[1]);for(const contact of c.block_contacts||[])rects=rects.flatMap(q=>wardrobeContactRemainder(c.x_mm,ext(q,1)[0],ext(q,1)[1],ext(q,2)[0],ext(q,2)[1],contact,a[1]>b[1]));for(const quad of rects)add(quad);}else if(w.id==='wall-living-right-far'&&Math.abs(a[0]-b[0])<1e-8){
   // The existing balcony-facing skin owns its exact rectangle. The
   // derived prism must emit only the remainder of this same boundary.
   const source=r.architecture.find(q=>q.id==='face-3434656');
   const ts=source&&!source.render_suppressed_by?source.triangles:[];
   const same=ts.length>0&&ts.every(t=>t.every(p=>Math.abs(p[0]-a[0])<1e-8));
   if(same){
    const ps=ts.flat(),yr=ext(ps,1),zr=ext(ps,2);
    const area=ts.reduce((v,[u,p,q])=>v+Math.abs((p[1]-u[1])*(q[2]-u[2])-(p[2]-u[2])*(q[1]-u[1]))/2,0);
    assert(Math.abs(area-(yr[1]-yr[0])*(zr[1]-zr[0]))<1e-5,'balcony source skin is not a full rectangle');
    for(const quad of wardrobeContactRemainder(a[0],Math.min(a[1],b[1]),Math.max(a[1],b[1]),z0,z1,{y_mm:yr,z_mm:zr},a[1]>b[1]))add(quad);
   }else add([[...a,z0],[...b,z0],[...b,z1],[...a,z1]]);
  }else add([[...a,z0],[...b,z0],[...b,z1],[...a,z1]]);}
  for(const z of [z0,z1]){
   const cap=r.wardrobe_right_cap_ownership_audit;
   if(w.id===cap?.generated_owner_id&&z===cap.plane_z_mm&&z===z1){
    for(const [a,b,A,B] of cap.remaining_rectangles_xy_mm)for(const pts of triangulateFace([[[a,b,z],[A,b,z],[A,B,z],[a,B,z]]],[0,0,1]))add(pts);
   }else for(const pts of triangulateFace([(north&&z===z0?north.original_far_ring.slice(0,-1):p).map(q=>[...q,z])],[0,0,1]))add(pts);
  }
 }
 for(const w of records)for(const pts of [...(w.living_finished_upper_skin?.faces||[]),...(w.kitchen_finished_upper_skin?.faces||[])])out.push({pts,color:[35,65,52,255],kind:'wall',status:'owner_confirmed_height_existing_visible_wall_skin_hidden_top_unverified',entity_id:w.id});
 return out;
}


/* Correct reference of owner-measured 615 mm: upper outer wardrobe wall,
   not the hall-side end. Migrate all records atomically, retaining all other rooms. */
function correctWardrobeOpening(db){
 const r=db.records,room=r.rooms.find(o=>o.id===9),survey=db.survey.additional_surveys.find(o=>o.id==='wardrobe');
 assert(room&&survey&&room.measurement&&room.working,'запись гардеробной');
 const m=room.measurement,w=room.working,[x0,y0,z]=w.anchor,L=m.length_mm,B=m.width_mm,H=m.height_mm,t=w.assumptions.partition_thickness_mm;
 const y1=y0+L,offset=m.external_wall_to_opening_mm,opening=m.opening_width_mm,oldU=y0+offset,oldV=oldU+opening,v=y1-offset,u=v-opening;
 assert([x0,y0,z,L,B,H,t,offset,opening].every(Number.isFinite)&&u>y0&&v<y1&&offset>t&&m.opening_height_mm===H,'размерная цепочка гардеробной');
 const near=(a,b)=>Math.abs(a-b)<.001,oldStatus='provisional_anchor_measured_dimensions';
 if(m.opening_reference!=='wardrobe_outer_far_wall'){
  const left=r.uncertain_walls.filter(a=>a.status===oldStatus&&a.rings[0].every(p=>p[0]>=x0-.001&&p[0]<=x0+t+.001));
  assert(left.length===2,'две перегородки прохода');
  const transform=p=>[p[0],near(p[1],oldU)?u:near(p[1],oldV)?v:p[1],...p.slice(2)];
  for(const a of left)a.rings=a.rings.map(ring=>ring.map(transform));
  const surfaces=r.architecture.filter(a=>a.source_status===oldStatus&&a.kind==='wall'&&a.triangles.flat().every(p=>p[0]>=x0-.001&&p[0]<=x0+t+.001)&&a.triangles.flat().some(p=>near(p[1],oldU)||near(p[1],oldV)));
  assert(surfaces.length>=8,'3D грани двух перегородок');
  for(const a of surfaces)a.triangles=a.triangles.map(tr=>tr.map(transform));
  const segments=r.segments.filter(d=>d.id===-9101);assert(segments.length===2,'линии стены с проёмом');
  for(const d of segments){d.a=transform(d.a);d.b=transform(d.b);d.length=Math.hypot(...d.a.map((p,j)=>p-d.b[j]));}
 }
 const e=r.elevations.find(e=>e.id==='wardrobe-left'),d2=r.measurements.find(d=>d.id===-9202),d3=r.measurements.find(d=>d.id===-9203),d4=r.measurements.find(d=>d.id===-9204);
 assert(e&&d2&&d3&&d4,'развёртка и размерная цепочка');
 const flat=(a,b)=>[[[a,0],[b,0],[b,H],[a,H]]];e.geometry.rings=[flat(0,u-y0),flat(v-y0,L)];e.geometry.width=L;e.geometry.height=H;
 e.measurements=e.measurements.map(row=>row[0].includes('до прохода')?['От верхней наружной стены до прохода',offset,'обмер']:row[0]==='Оставшийся простенок'||row[0]==='Нижний простенок'?['Нижний простенок',u-y0,'расчёт']:row);
 function set(d,a,b,label,measured){const len=Math.round((b-a)*1000)/1000;Object.assign(d,{a:[x0,a,z],b:[x0,b,z],label,length_mm:len,calculated_mm:len,observed_mm:measured?len:null,residual_mm:measured?0:null,source_status:measured?'measured':'calculated'});}
 set(d2,v,y1,'До прохода',true);set(d3,u,v,'Проход',true);set(d4,y0,u,'Остаток простенка',false);
 for(const a of [m,survey])Object.assign(a,{revision:3,opening_reference:'wardrobe_outer_far_wall',opening_reference_status:'owner_confirmed',opening_offset_from_upper_outer_wall_mm:offset,lower_pier_calculated_mm:u-y0});
 w.revision=3;w.assumptions.opening_wall='long_side_from_wardrobe_outer_far_wall';w.assumptions.opening_reference='wardrobe_outer_far_wall';w.unresolved.opening_reference=false;
 room.notes='Наружные габариты 1610 × 2635; 615 мм от верхней наружной стены гардеробной до прохода; проход 780 мм до потолка. Толщина перегородок и положение предварительные.';
 db.revision='2026-12-11-wardrobe-opening-r3';delete db.derived_dimensions;
 assert(near(y1-v,615)&&near(v-u,780)&&near(u-y0,1240),'контроль размерной цепочки');
 const hit=r.segments.filter(d=>d.id===-9101).sort((a,b)=>a.a[1]-b.a[1]);assert(hit.length===2&&near(hit[0].b[1],u)&&near(hit[1].a[1],v),'контроль проёма плана');
 return db;
}


/* Rebuild office detail records at database opening. All inputs are in the
   canonical room survey and world coordinates. No separate office renderer. */

/* Union of axis-aligned rectangular parts, without filling empty gaps
   between disconnected objects (e.g. the two radiators in the office). */
function rectangleOutline(rects){
 const boxes=rects.filter(p=>p.length===4&&p.every(Number.isFinite)&&p[2]>p[0]&&p[3]>p[1]);if(!boxes.length)return [];
 const xs=[...new Set(boxes.flatMap(p=>[p[0],p[2]]))].sort((a,b)=>a-b),ys=[...new Set(boxes.flatMap(p=>[p[1],p[3]]))].sort((a,b)=>a-b);
 const used=Array.from({length:xs.length-1},(_,i)=>Array.from({length:ys.length-1},(_,j)=>boxes.some(b=>xs[i]>=b[0]&&xs[i+1]<=b[2]&&ys[j]>=b[1]&&ys[j+1]<=b[3])));
 const edges=new Map(),key=p=>p.join(','),emit=(a,b)=>{const k=key(a);if(!edges.has(k))edges.set(k,[]);edges.get(k).push(b);},on=(i,j)=>used[i]?.[j]===true;
 for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++)if(on(i,j)){
  const a=[xs[i],ys[j]],b=[xs[i+1],ys[j]],c=[xs[i+1],ys[j+1]],d=[xs[i],ys[j+1]];
  if(!on(i,j-1))emit(a,b);if(!on(i+1,j))emit(b,c);if(!on(i,j+1))emit(c,d);if(!on(i-1,j))emit(d,a);
 }
 const rings=[];while(edges.size){const start=edges.keys().next().value,ring=[start.split(',').map(Number)];let k=start,guard=0;
  do{const v=edges.get(k);if(!v?.length)break;const p=v.pop();if(!v.length)edges.delete(k);ring.push(p);k=key(p);if(++guard>xs.length*ys.length*4)throw Error('контур предмета');}while(k!==start);
  if(k===start&&ring.length>=4)rings.push(ring);
 }
 return rings;
}
function officeFurnitureProjections(db,room){
 const r=db.records,w=room.working,[x0,near,z]=w.anchor,far=near+w.length_mm,L=w.length_mm,A=w.near_width_mm,B=w.far_width_mm,R=Math.hypot(L,A-B),right=y=>x0+A+(B-A)*(y-near)/L;
 const projected={near:[],far:[],left:[],right:[]};
 for(const o of r.photo_objects.filter(q=>Number(q.room)===room.id)){
  const parts=(o.parts||[]).filter(p=>p.slice(0,6).every(Number.isFinite)&&p.slice(3,6).every(v=>v>0));if(!parts.length)continue;
  // Preserve circular silhouettes for objects entirely made of vertical
  // round parts (plants, pots, pendant lights). AABB unions made them boxes.
  const round=parts.filter(p=>p[7]?.axis==='z'&&['ellipsoid','cylinder'].includes(p[7]?.shape));
  const others=parts.filter(p=>!round.includes(p));
  if(round.length&&!others.length){
   const contains=(a,b)=>a[0]>=b[0]-0.01&&a[1]>=b[1]-0.01&&a[0]+a[3]<=b[0]+b[3]+0.01&&a[1]+a[4]<=b[1]+b[4]+0.01;
   const circles=round.filter((p,i)=>!round.some((q,j)=>i!==j&&contains(p,q)&&(p[3]*p[4]<q[3]*q[4]-0.01||(Math.abs(p[3]*p[4]-q[3]*q[4])<=0.01&&i>j))));
   o.plan_rings=circles.map(([x,y,z,dx,dy])=>Array.from({length:32},(_,i)=>{const a=i*2*Math.PI/32;return [x+dx/2+dx/2*Math.cos(a),y+dy/2+dy/2*Math.sin(a)]}));
   o.plan_shape_status='photo_reference_round_components';
  }else{
   o.plan_rings=rectangleOutline(parts.map(([x,y,z,dx,dy])=>[x,y,x+dx,y+dy]));
   o.plan_shape_status=o.external_mesh?'source_mesh_component_bounds_projection':'photo_reference_bounding_components';
  }
  const by={near:[],far:[],left:[],right:[]};
  for(const [x,y,h,dx,dy,dz] of parts){
   const distances=[['near',Math.abs(y-near)],['far',Math.abs(far-y-dy)],['left',Math.abs(x-x0)],['right',Math.abs(right(y+dy/2)-x-dx)]].sort((a,b)=>a[1]-b[1]);
   const side=distances[0][0];if(distances[0][1]>600)continue;
   const a=side==='near'||side==='far'?x-x0:side==='right'?(y-near)*R/L:y-near;
   const width=side==='near'||side==='far'?dx:side==='right'?dy*R/L:dy;
   by[side].push([a,h-z,a+width,h+dz-z]);
  }
  for(const side of Object.keys(by)){const rings=rectangleOutline(by[side]);if(rings.length)projected[side].push({id:o.id,name:o.name,kind:'furniture',rings,status:'visual_estimate'});}
 }
 for(const e of r.elevations.filter(q=>q.geometry?.room_id===room.id))e.geometry.object_details=projected[e.geometry.side]||[];
}


/* Canonical ceiling, derived from the same closed contour as the floor.
   Preserve imported upper wall faces; they are not room ceilings. */
function completeOfficeCeiling(db,room){
 const w=room.working,g=room.measurement;if(!w?.contour||!w.anchor||!g?.plan)return;
 const r=db.records,z=w.anchor[2],height=g.plan.finished_ceiling_mm??w.height_mm,top=z+height,ring=w.contour.slice();
 if(ring.length>1&&Math.hypot(ring[0][0]-ring.at(-1)[0],ring[0][1]-ring.at(-1)[1])<.001)ring.pop();
 if(ring.length!==4||!ring.flat().every(Number.isFinite)||!Number.isFinite(top))return;
 const id='office-confirmed-ceiling',triangles=triangulateFace([ring.map(p=>[...p,top])],[0,0,1]);
 assert(Math.abs(triangles.reduce((sum,t)=>sum+area(t.map(p=>p.slice(0,2))),0)-area(ring))<.1,'площадь потолка кабинета');
 r.architecture=r.architecture.filter(a=>a.id!==id);
 r.architecture.push({id,kind:'ceiling',room_id:room.id,source_status:g.plan.finished_ceiling_mm!=null?'owner_confirmed_height_calculated_contour':'calculated_unverified',color:[235,233,226,255],triangles});
 w.ceiling={height_mm:height,world_z_mm:top,contour:ring,area_m2:area(ring)/1e6,source_status:g.plan.finished_ceiling_mm!=null?'confirmed_height_calculated_contour':'calculated_unverified'};
}


/* Build local exterior window sections from the room survey, including the
   full depth of the frame and reveal. Archive exterior faces are clipped
   locally; the perimeter of neighbouring rooms is not extrapolated. */
function subtractBox(poly,box){
 let inside=poly,parts=[];
 for(const [j,k,sign] of [[0,box[0],1],[0,box[2],-1],[1,box[1],1],[1,box[3],-1],...(box.length===6?[[2,box[4],1],[2,box[5],-1]]:[])]){
  if(inside.length<3)break;
  const yes=[],no=[];
  for(let i=0;i<inside.length;i++){
   const p=inside[i],q=inside[(i+1)%inside.length],u=sign*(p[j]-k),v=sign*(q[j]-k);
   (u>=-1e-8?yes:no).push(p);
   if((u>=-1e-8)!==(v>=-1e-8)){const t=u/(u-v),a=p.map((n,m)=>n+(q[m]-n)*t);if(a.every(Number.isFinite)){yes.push(a);no.push(a);}}
  }
  if(no.length>=3)parts.push(no);inside=yes;
 }
 return {parts,inside};
}
// First migrated geometric bodies: one volume for both horizontal section
// and rendering mesh. This runtime model is explicitly partial.
const PLAN_CUT_WORLD_Z_MM=1000;
function verticalPrismSection(body,z){
 const [lo,hi]=body.vertical_range_mm;
 return z>=lo&&z<hi?[[...body.footprint.map(p=>p.slice()),body.footprint[0].slice()]]:[];
}
// Triangulate a simple polygon using only its original vertices. A scanline
// triangulation adds vertices on cap edges and can leave T-junctions where
// the cap meets the side faces. This triangulation is conforming.
function prismCapIndices(p,id){
 const eps=1e-8,linear=1e-7;
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const signed=p.slice(1,-1).reduce((n,b,i)=>n+cross(p[0],b,p[i+2]),0);
 assert(p.length>=3&&Math.abs(signed)>eps,'empty prism footprint '+id);
 const on=(a,b,c)=>Math.abs(cross(a,b,c))<=eps&&c[0]>=Math.min(a[0],b[0])-linear&&c[0]<=Math.max(a[0],b[0])+linear&&c[1]>=Math.min(a[1],b[1])-linear&&c[1]<=Math.max(a[1],b[1])+linear;
 const intersects=(a,b,c,d)=>{
  const u=cross(a,b,c),v=cross(a,b,d),w=cross(c,d,a),x=cross(c,d,b);
  return ((u>eps&&v< -eps||u< -eps&&v>eps)&&(w>eps&&x< -eps||w< -eps&&x>eps))||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
 };
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length],c=p[(i+p.length-1)%p.length];
  assert(Math.hypot(a[0]-b[0],a[1]-b[1])>linear,'duplicate prism vertex '+id);
  assert(Math.abs(cross(c,a,b))>eps||(b[0]-a[0])*(c[0]-a[0])+(b[1]-a[1])*(c[1]-a[1])<0,'backtracking prism boundary '+id);
  for(let j=i+1;j<p.length;j++){
   if(j===i+1||i===0&&j===p.length-1)continue;
   assert(!intersects(a,b,p[j],p[(j+1)%p.length]),'self-intersecting prism footprint '+id);
  }
 }
 const remaining=p.map((_,i)=>i);if(signed<0)remaining.reverse();
 const tris=[];
 while(remaining.length>3){
  let found=false;
  for(let i=0;i<remaining.length;i++){
   const ia=remaining[(i+remaining.length-1)%remaining.length],ib=remaining[i],ic=remaining[(i+1)%remaining.length],a=p[ia],b=p[ib],c=p[ic];
   if(cross(a,b,c)<=eps)continue;
   // Inclusive test prevents a diagonal crossing another boundary vertex.
   if(remaining.some(j=>j!==ia&&j!==ib&&j!==ic&&cross(a,b,p[j])>=-eps&&cross(b,c,p[j])>=-eps&&cross(c,a,p[j])>=-eps))continue;
   tris.push([ia,ib,ic]);remaining.splice(i,1);found=true;break;
  }
  assert(found,'cannot triangulate simple prism footprint '+id);
 }
 assert(cross(...remaining.map(i=>p[i]))>eps,'degenerate prism cap '+id);
 tris.push(remaining.slice());
 assert(Math.abs(tris.reduce((n,t)=>n+cross(...t.map(i=>p[i])),0)-Math.abs(signed))<Math.max(eps,Math.abs(signed)*1e-12),'prism cap area mismatch '+id);
 return {tris,signed};
}
function verticalPrismTriangles(body){
 const p=body.footprint,[lo,hi]=body.vertical_range_mm;
 assert(p.length>=3&&p.every(q=>q.length===2&&q.every(Number.isFinite))&&Number.isFinite(lo)&&Number.isFinite(hi)&&hi>lo,'invalid vertical prism '+body.id);
 const {tris,signed}=prismCapIndices(p,body.id);
 const at=(i,z)=>[...p[i],z];
 const triangles=tris.flatMap(([a,b,c])=>[[at(a,lo),at(c,lo),at(b,lo)],[at(a,hi),at(b,hi),at(c,hi)]]);
 for(let i=0;i<p.length;i++){
  const j=(i+1)%p.length,A=at(i,lo),B=at(j,lo),C=at(j,hi),D=at(i,hi);
  triangles.push(...(signed>0?[[A,B,C],[A,C,D]]:[[A,C,B],[A,D,C]]));
 }
 return triangles;
}
function prismWallRecord(body,z){
 const rings=verticalPrismSection(body,z);
 return rings.length?{id:body.id,rings,source_status:body.source_status,field_verified:false,room_ids:body.room_ids.slice(),vertical_range_mm:body.vertical_range_mm.slice(),resolved_body_id:body.id,source_refs:body.source_refs?.slice()}:null;
}

function completeOfficeExterior(db,room){
 const r=db.records,w=room.working,g=room.measurement,t=g?.exterior_wall_defaults;
 if(!t||!w?.end||!w?.side||!w.anchor)return;
 const [x0,near,z]=w.anchor,far=near+w.length_mm,H=w.height_mm,B=w.far_width_mm,N=w.end,S=w.side;
 const depth=t.frame_depth_mm,out=t.external_reveal_mm,commonT=g.side_window.reveal_mm+depth+out,outerX=x0-commonT,outerY=far+commonT;
 const endOut=outerY-N.frame_y-depth;assert(endOut>0,'common exterior thickness preserves measured end reveal');
 const updateSection=(section,reveal,external)=>({...section,internal_reveal_mm:reveal,frame_depth_mm:depth,external_reveal_mm:external,wall_thickness_mm:commonT,wall_thickness_status:'derived_equal_wall_working_not_field_measured',external_parameters_status:external===out?t.source_status:'calculated_to_preserve_measured_internal_reveal'});
 g.end_window.section=updateSection(g.end_window.section,g.end_window.inner_wall_to_frame_mm,endOut);
 g.side_window.section=updateSection(g.side_window.section,g.side_window.reveal_mm,out);
 const prefix='office-envelope-',status='calculated_unverified',color=[229,230,224,255],bodies=[],solid=[],walls=[];
 const sections=[
 {id:'left',axis:1,inside:x0,frame:S.frame_x,outer:outerX,start:near,end:far,niche:S.opening,opening:S.frame,low:S.frame_bottom_z,high:S.head_z},
 {id:'far',axis:0,inside:far,frame:N.frame_y,outer:outerY,start:outerX,end:x0+B,niche:N.niche,opening:N.frame,low:N.frame_bottom_z,high:N.head_z}
 ];
 const crossArea=t=>{const [a,b,c]=t,u=b.map((v,j)=>v-a[j]),v=c.map((n,j)=>n-a[j]);return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;};
 const fan=p=>p.slice(1,-1).map((q,i)=>[p[0],q,p[i+2]]).filter(t=>crossArea(t)>.00001);
 const prism=(id,ring,lo,hi)=>{
  const body={id:prefix+id,type:'vertical_prism',kind:'wall',room_ids:[room.id],footprint:ring.map(p=>p.slice()),vertical_range_mm:[lo,hi],source_status:status,field_verified:false,source_refs:['records.rooms[id=4].measurement.'+(id.startsWith('left')?'side_window':'end_window'),'records.rooms[id=4].measurement.exterior_wall_defaults','records.rooms[id=4].working.anchor']};
  bodies.push(body);
  solid.push({id:body.id,kind:'wall',room_id:room.id,source_status:status,color,triangles:verticalPrismTriangles(body),resolved_body_id:body.id});
  const section=prismWallRecord(body,PLAN_CUT_WORLD_Z_MM);if(section)walls.push(section);
 };
 for(const s of sections){
  const pos=(u,n)=>s.axis===0?[u,n]:[n,u];
  const [a,b]=s.niche,[c,d]=s.opening;
  assert([a,b,c,d,s.low,s.high,s.outer].every(Number.isFinite)&&s.start<a&&b<s.end&&d>c&&s.high>s.low&&s.low>z&&s.high<z+H,'оконный узел фасада');
  const piers=[[pos(s.start,s.inside),pos(a,s.inside),pos(c,s.frame),pos(c,s.outer),pos(s.start,s.outer)],[pos(b,s.inside),pos(s.end,s.inside),pos(s.end,s.outer),pos(d,s.outer),pos(d,s.frame)]];
  const opening=[pos(a,s.inside),pos(c,s.frame),pos(c,s.outer),pos(d,s.outer),pos(d,s.frame),pos(b,s.inside)];
  for(let i=0;i<piers.length;i++)prism(s.id+'-pier-'+i,piers[i],z,z+H);
  prism(s.id+'-below',opening,z,s.low);prism(s.id+'-above',opening,s.high,z+H);
  const win=r.windows.find(q=>q.frame_line&&q.frame_line.every(p=>Math.abs(p[1-s.axis]-s.frame)<.02)&&Math.abs(Math.min(...q.frame_line.map(p=>p[s.axis]))-c)<.02);
  if(win){for(const body of bodies.filter(q=>q.id.startsWith(prefix+s.id+'-')))body.window_id=win.id;win.rings=[[...opening,opening[0]]];win.exterior_geometry_status=status;win.wall_normal_thickness_mm=Math.abs(s.outer-s.inside);win.section=updateSection(win.section,Math.abs(s.frame-s.inside),s.id==='far'?endOut:out);}
 }
 const boxes=[[outerX-1,near,x0,far,z-1,z+H+1],[outerX-1,far,x0+B,Math.max(outerY,N.frame_y+depth+out)+1,z-1,z+H+1]];
 // Split source triangles along the exact two local wall strips.
 r.architecture=r.architecture.filter(a=>!a.id.startsWith(prefix)).map(a=>{
  if(!['architecture','wall','reveal'].includes(a.kind)||!a.triangles.length)return a;
  let changed=false;
  const triangles=a.triangles.flatMap(t=>{
   let polys=[t];for(const box of boxes){polys=polys.flatMap(p=>{const q=subtractBox(p,box);if(q.inside.length<3||fan(q.inside).length===0)return [p];changed=true;return q.parts;});}
   return polys.flatMap(fan);
  });return changed?{...a,triangles}:a;
 }).filter(a=>a.triangles.length);
 r.architecture.push(...solid);
 // The cut-plane rings follow the same piers, without rendering the wall
 // above and below the window as opaque plan geometry.
 r.walls=r.walls.filter(a=>!a.id.startsWith(prefix)).map(a=>{
  let changed=false,rings=a.rings;
  for(const box of boxes){rings=rings.flatMap(raw=>{
   const p=raw.slice();if(p.length>1&&Math.hypot(p[0][0]-p.at(-1)[0],p[0][1]-p.at(-1)[1])<.001)p.pop();
   const q=subtractBox(p,box.slice(0,4));if(q.inside.length<3||area(q.inside)<.01)return [raw];changed=true;
   return q.parts.filter(v=>area(v)>.01).map(v=>[...v,v[0]]);
  });}
  return changed?{...a,rings}:a;
 }).filter(a=>a.rings.length);
 r.walls.push(...walls);
 r.resolved_geometry={schema:1,unit:'mm',scope:'office_envelope_pilot',solids:bodies};
 w.exterior={status,outer_left_x_mm:outerX,outer_end_y_mm:outerY,left_thickness_mm:x0-outerX,end_thickness_mm:outerY-far,reference:'Внутренний контур сохранён; наружные плоскости по расчётной цепочке окон. Сопряжения с соседними участками не подтверждены.'};
 for(const e of r.elevations.filter(q=>q.geometry?.room_id===room.id)){
  const s=sections.find(v=>v.id===e.geometry.side);if(!s)continue;
  const labels=['Наружный откос','Расчётная толщина стены'];
  e.measurements=[...e.measurements.filter(v=>!labels.includes(v[0])),[labels[0],s.id==='far'?endOut:out,s.id==='far'?'расчёт по единой толщине стены':'типовой приблизительный обмер'],[labels[1],Math.abs(s.outer-s.inside),'расчёт, не уточнено']];
 }
}


/* An actual photo survey can replace archived objects without destroying the
   original record. Local geometry is translated using the canonical room anchor. */
function applyRoomPhotoSurvey(db,room){
 const survey=db.survey.photo_surveys?.find(q=>q.room_id===room.id);
 if(!survey||!room.working?.anchor)return;
 const r=db.records,anchor=room.working.anchor,hidden=new Set(survey.superseded_archive_ids||[]);
 // Migrate old office survey IDs that overlapped the bathroom namespace.
 const canonicalId=id=>room.id===4&&id>=1015&&id<=1023?14000+(id-1000):id;
 const excluded=new Set((survey.owner_excluded_object_ids||[]).map(canonicalId)),activeObjects=survey.objects.filter(q=>!excluded.has(canonicalId(q.id)));
 const ids=new Set(activeObjects.map(q=>canonicalId(q.id))),foreignIds=new Set(r.photo_objects.filter(q=>Number(q.room)!==room.id).map(q=>q.id));
 assert(ids.size===activeObjects.length&&[...ids].every(id=>!foreignIds.has(id)),'уникальные идентификаторы фотообъектов');
 // The desk accessories were reconstructed at the original provisional tabletop height.
 // Resolve their vertical support against the canonical desk every time the room is built.
 const desk=room.id===4?survey.objects.find(o=>canonicalId(o.id)===14015):null;
 const deskTop=desk?.parts?.length?Math.max(...desk.parts.map(p=>p[2]+p[5])):null;
 const mapped=activeObjects.map(o=>{
  const onDesk=room.id===4&&canonicalId(o.id)===14019&&Number.isFinite(deskTop);
  const localBottom=onDesk?Math.min(...o.parts.map(p=>p[2])):0;
  const supportShift=onDesk?deskTop-localBottom:0;
  const parts=o.parts.map(p=>[p[0]+anchor[0],p[1]+anchor[1],p[2]+anchor[2]+supportShift,...p.slice(3)]);
  const bounds=[Array.from({length:3},(_,j)=>Math.min(...parts.map(p=>p[j]))),Array.from({length:3},(_,j)=>Math.max(...parts.map(p=>p[j]+p[j+3])))];
  assert(parts.length&&parts.every(p=>p.slice(0,6).every(Number.isFinite)&&p.slice(3,6).every(v=>v>0)),'фотокомпоненты');
  return {...o,id:canonicalId(o.id),room:room.id,parts,preview_bounds:bounds,photos:o.photos||[],status:'photo_reference_reconstruction',geometry_status:o.external_mesh?'owner_supplied_product_mesh_position_unverified':o.owner_measurements_mm?'owner_measured_dimensions_visual_shape_unverified':'visual_estimate_not_measured',actual_dimensions_mm:Array.isArray(o.actual_dimensions_mm)?o.actual_dimensions_mm:null,actual_coordinates_mm:null};
 });
 r.photo_objects=[...r.photo_objects.filter(q=>Number(q.room)!==room.id||(!ids.has(canonicalId(q.id))&&!excluded.has(canonicalId(q.id)))),...mapped];
 for(const o of r.objects){if(hidden.has(o.id)){o.source_status='superseded_photo';o.current_model=false;}}
 db.meta.photo.archive_hidden_in_preview=[...new Set([...(db.meta.photo.archive_hidden_in_preview||[]),...hidden])];
 db.meta.skip_asset_ids=[...new Set([...db.meta.skip_asset_ids,...hidden])];
 room.working.photo_reconstruction={source_count:survey.source_count,objects:mapped.length,status:'visual_geometry_not_photogrammetry',verified:false,source_date:survey.source_date};
}

/* Appearance from the seven original office photographs. All estimated
 * finish modules are render-only and never change surveyed structural dimensions. */
function completeOfficePhotoFinish(db,room,finish){
 const r=db.records,w=room.working,[x0,y0,z0]=w.anchor,L=w.length_mm,y1=y0+L;
 const right=y=>x0+w.near_width_mm+(w.far_width_mm-w.near_width_mm)*(y-y0)/L;
 const prefix='office-photo-finish-';
 r.architecture=r.architecture.filter(a=>!a.id.startsWith(prefix));
 if(!finish)return;
 const add=(id,kind,color,triangles,source_status)=>{
  if(triangles.length)r.architecture.push({id:prefix+id,room_id:room.id,kind,color,triangles,render_only:true,field_verified:false,source_status,source_refs:finish.source_refs});
 };
 const quad=(out,a,b,c,d)=>out.push([a,b,c],[a,c,d]);
 if(!(r.floor_finishes||[]).some(q=>q.id==='apartment-shared-wood-floor'&&q.room_ids.includes(room.id))){
 const f=finish.floor,groups=f.colors.map(()=>[]),pw=f.working_plank_width_mm,pl=f.working_plank_length_mm,g=f.working_joint_mm;
 for(let i=0,x=x0;x<right(y0)-1;x+=pw,i++){
  for(let j=0,y=y0-(i%3)*pl/3;y<y1;y+=pl,j++){
   const ya=Math.max(y0,y+g/2),yb=Math.min(y1,y+pl-g/2),xa=x+g/2;
   const xb1=Math.min(right(ya),x+pw-g/2),xb2=Math.min(right(yb),x+pw-g/2);
   if(yb-ya<1||Math.min(xb1,xb2)-xa<1)continue;
   const z=z0+.8;
   quad(groups[(i*7+j*11)%groups.length],[xa,ya,z],[xb1,ya,z],[xb2,yb,z],[xa,yb,z]);
  }
 }
 for(let i=0;i<groups.length;i++)add('floor-'+i,'finish',f.colors[i],groups[i],f.source_status);
 }
 const b=finish.baseboard,h=b.working_height_mm,t=b.working_depth_mm,base=[];
 const strip=(a,c,n)=>{
  const p=[a[0]+n[0]*t,a[1]+n[1]*t],q=[c[0]+n[0]*t,c[1]+n[1]*t];
  const zz=z0+.9,hi=z0+h;
  quad(base,[...p,zz],[...q,zz],[...q,hi],[...p,hi]);
  quad(base,[...a,hi],[...c,hi],[...q,hi],[...p,hi]);
  quad(base,[...a,zz],[...p,zz],[...p,hi],[...a,hi]);
  quad(base,[...c,zz],[...q,zz],[...q,hi],[...c,hi]);
 };
 strip([x0,y0],[x0,y1],[1,0]);
 strip([right(y0),y0],[right(y1),y1],[-1,0]);
 strip([x0,y1],[right(y1),y1],[0,-1]);
 const [da,dbb]=w.door.outer;
 if(da>x0+1)strip([x0,y0],[da,y0],[0,1]);
 if(right(y0)>dbb+1)strip([dbb,y0],[right(y0),y0],[0,1]);
 add('baseboard','finish',b.color,base,b.source_status);
 const door=finish.door,leaf=w.door.leaf;
 for(const a of r.architecture)if(a.kind==='trim'&&a.id.startsWith('working-face-')&&a.triangles.flat().every(p=>Math.abs(p[1]-y0)<.01&&p[0]>=da-.01&&p[0]<=dbb+.01))a.color=door.trim_color;
 if(leaf?.mesh_plan_ring?.length===4){
  const ring=leaf.mesh_plan_ring,lo=leaf.bottom_z_mm,hi=lo+leaf.height_mm;
  // Both door faces show two framed panels; the photographed proportions are estimates.
  const panels=[],hardware=[];
  for(const [a,c] of [[ring[0],ring[3]],[ring[1],ring[2]]]){
   const len=Math.hypot(c[0]-a[0],c[1]-a[1]),ux=(c[0]-a[0])/len,uy=(c[1]-a[1])/len;
   const center=ring.reduce((s,p)=>[s[0]+p[0]/4,s[1]+p[1]/4],[0,0]);
   const nx0=-uy,ny0=ux,sign=((a[0]-center[0])*nx0+(a[1]-center[1])*ny0)>0?1:-1,nx=nx0*sign,ny=ny0*sign;
   const p=(u,z,d=.7)=>[a[0]+u*ux+d*nx,a[1]+u*uy+d*ny,z];
   const band=(u,v,l,h)=>quad(panels,p(u,l),p(v,l),p(v,h),p(u,h));
   const inset=95,stroke=12;
   for(const [l,h] of [[lo+150,lo+840],[lo+975,hi-145]]){
    band(inset,inset+stroke,l,h);band(len-inset-stroke,len-inset,l,h);
    band(inset+stroke,len-inset-stroke,l,l+stroke);band(inset+stroke,len-inset-stroke,h-stroke,h);
   }
   const u=len-65,hh=lo+990;
   const block=(u0,u1,zl,zh,d0,d1)=>{
    const A=p(u0,zl,d0),B=p(u1,zl,d0),C=p(u1,zh,d0),D=p(u0,zh,d0),E=p(u0,zl,d1),F=p(u1,zl,d1),G=p(u1,zh,d1),H=p(u0,zh,d1);
    quad(hardware,A,B,C,D);quad(hardware,E,F,G,H);quad(hardware,A,B,F,E);quad(hardware,B,C,G,F);quad(hardware,C,D,H,G);quad(hardware,D,A,E,H);
   };
   block(u-15,u+15,hh-26,hh+26,.9,5);block(u-8,u+8,hh-8,hh+8,5,45);block(u-90,u+9,hh-8,hh+8,45,60);
  }
  add('door-panels','finish',door.panel_color,panels,door.source_status);
  add('door-hardware','finish',door.handle_color,hardware,door.source_status);
 }
}

/* Photo-observed radiator branches. The known main risers and owner-measured
 * panel envelope remain independent of the estimated branch routing. */
function completeOfficeRadiatorConnections(db,room){
 const r=db.records,w=room.working,s=db.survey.photo_surveys?.find(q=>q.room_id===room.id)?.radiator_detail_survey;
 const prefix='office-radiator-connection-';r.architecture=r.architecture.filter(q=>!q.id.startsWith(prefix));
 if(!s)return;
 const [x0,y0,z0]=w.anchor,far=y0+w.length_mm;
 const append=(name,pts,source)=>{
  const tris=[],radius=s.working_connection_diameter_mm/2,N=12;
  for(let k=1;k<pts.length;k++){
   const a=pts[k-1],b=pts[k],v=b.map((p,j)=>p-a[j]),len=Math.hypot(...v);if(len<.1)continue;
   const d=v.map(p=>p/len),ref=Math.abs(d[2])>.9?[1,0,0]:[0,0,1];
   const cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   const u0=cross(d,ref),ul=Math.hypot(...u0),u=u0.map(x=>x/ul),n=cross(d,u);
   const p=(base,i)=>base.map((v,j)=>v+radius*(u[j]*Math.cos(i*2*Math.PI/N)+n[j]*Math.sin(i*2*Math.PI/N)));
   for(let i=0;i<N;i++){const A=p(a,i),B=p(a,i+1),C=p(b,i+1),D=p(b,i);tris.push([A,B,C],[A,C,D]);}
  }
  r.architecture.push({id:prefix+name,kind:'pipe',room_id:room.id,color:[227,226,218,255],source_status:'photo_observed_route_estimated',field_verified:false,render_only:true,source_refs:[source],triangles:tris});
 };
 const right=r.photo_objects.find(q=>q.id===1012),left=r.photo_objects.find(q=>q.id===14024);
 if(!right||!left)return;
 const [ra,rb]=right.preview_bounds,[la,lb]=left.preview_bounds;
 const rx=rb[0],ry=far-right.working_wall_clearance_mm-right.working_depth_mm/2,rz=[ra[2]+35,rb[2]-35];
 const [p0,p1]=w.pipes.axis_x_mm,py=w.pipes.axis_y_mm;
 append('right-upper',[[rx,ry,rz[1]],[p0-35,ry,rz[1]],[p0,py,rz[1]]],s.source_refs[0]);
 append('right-lower',[[rx,ry,rz[0]],[p1-35,ry,rz[0]],[p1,py,rz[0]]],s.source_refs[0]);
 const ly=lb[1],lx=x0+left.working_wall_clearance_mm+left.working_depth_mm/2,lz=[la[2]+35,lb[2]-35],sy=y0+s.working_side_riser_axis_y_mm,sx=x0+s.working_side_riser_wall_offset_mm;
 append('left-upper',[[lx,ly,lz[1]],[lx,sy-45,lz[1]],[sx,sy,lz[1]+35],[sx,sy,z0+w.height_mm]],s.source_refs[1]);
 append('left-lower',[[lx,ly,lz[0]],[lx,sy-45,lz[0]],[sx,sy,lz[0]-25],[sx,sy,z0]],s.source_refs[1]);
}

// One continuous PVC sill: closed body and rounded downward nose share edges,
 // never overlapping coplanar solids. ring starts with the two room-facing corners.
function continuousPvcSill(ring,inward,z,body,profile){
 const h=profile.fascia_height_mm,w=profile.working_nose_depth_mm,ru=profile.working_upper_radius_mm,rl=profile.working_lower_radius_mm;
 assert(h>body&&body>ru&&w>Math.max(ru,rl)&&h>ru+rl,'PVC sill profile dimensions');
 const shift=(p,d)=>[p[0]+inward[0]*d,p[1]+inward[1]*d],at=(p,d,zz)=>[...shift(p,d),z+zz];
 const outline=[shift(ring[0],w),shift(ring[1],w),...ring.slice(2)],tris=[];
 const face=(pts,n)=>{for(const tr of triangulateFace([pts],n)){const a=tr[1].map((v,i)=>v-tr[0][i]),b=tr[2].map((v,i)=>v-tr[0][i]),c=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];tris.push(c.reduce((sum,v,i)=>sum+v*n[i],0)<0?[tr[0],tr[2],tr[1]]:tr);}};
 const quad=(a,b,c,d,n)=>face([a,b,c,d],n);
 const winding=Math.sign(outline.reduce((sum,p,i)=>{const q=outline[(i+1)%outline.length];return sum+p[0]*q[1]-p[1]*q[0]},0));
 face(outline.map(p=>[...p,z]),[0,0,1]);face(outline.map(p=>[...p,z-body]),[0,0,-1]);
 for(let i=1;i<outline.length;i++){const a=outline[i],b=outline[(i+1)%outline.length],n=[winding*(b[1]-a[1]),winding*(a[0]-b[0]),0];quad([...a,z],[...b,z],[...b,z-body],[...a,z-body],n);}
 const section=[[w,0]];
 for(let i=0;i<=8;i++){const a=Math.PI/2+i*Math.PI/16;section.push([i===8?0:ru+ru*Math.cos(a),i===0?0:-ru+ru*Math.sin(a)]);}
 for(let i=0;i<=8;i++){const a=Math.PI+i*Math.PI/16;section.push([i===0?0:rl+rl*Math.cos(a),i===8?-h:-h+rl+rl*Math.sin(a)]);}
 section.push([w,-h],[w,-body]);
 for(let i=0;i<section.length-1;i++){const [d,a]=section[i],[e,b]=section[i+1],n=[inward[0]*(b-a),inward[1]*(b-a),-(e-d)];quad(at(ring[0],d,a),at(ring[1],d,a),at(ring[1],e,b),at(ring[0],e,b),n);}
 const tangent=ring[1].map((v,i)=>v-ring[0][i]);for(const [i,sign] of [[0,-1],[1,1]])face(section.map(([d,a])=>at(ring[i],d,a)),[tangent[0]*sign,tangent[1]*sign,0]);
 return tris;
}

function completeOfficeDetails(db){
 const r=db.records,room=r.rooms.find(q=>q.id===db.survey.room_id),g=room?.measurement,w=room?.working;
 if(!g?.entrance||!w?.door||!w.end||!w.side||!w.anchor)return;
 const [x0,near,z]=w.anchor,far=near+w.length_mm,H=w.height_mm,ep=g.entrance,door=w.door;
 // Reconcile the measured outer trim height in the canonical entrance wall, without changing the source archive.
 if(Number.isFinite(ep.outer_trim_height_mm)){
  const oldInner=door.height_mm,oldOuter=door.outer_trim_height_mm??(oldInner+ep.trim_width_mm);
  const newOuter=ep.outer_trim_height_mm,newInner=ep.actual_height_mm??(newOuter-(ep.top_trim_width_mm??ep.trim_width_mm));
  assert(newInner>0&&newOuter>newInner&&newOuter<H,'высота дверного наличника');
  const move=h=>Math.abs(h-oldOuter)<.01?newOuter:Math.abs(h-oldInner)<.01?newInner:h;
  const [a,b]=door.outer;
  // Only previously generated room-side wall/trim surfaces, not original archive surfaces or the opposite wall.
  for(const f of r.architecture){
   if(!f.id.startsWith('working-face-')||!['wall','trim'].includes(f.kind))continue;
   const pts=f.triangles.flat();
   if(!pts.length||!pts.every(q=>Math.abs(q[1]-near)<.01&&q[0]>=a-.01&&q[0]<=b+.01))continue;
   f.triangles=f.triangles.map(tri=>tri.map(p=>[p[0],p[1],z+move(p[2]-z)]));
  }
  for(const e of r.elevations.filter(e=>e.geometry?.room_id===room.id&&e.geometry?.side==='near')){
   for(const f of e.geometry.details??[]){
    if(!['wall','trim'].includes(f.kind)||!f.ring.every(q=>q[0]>=a-x0-.01&&q[0]<=b-x0+.01))continue;
    f.ring=f.ring.map(q=>[q[0],move(q[1])]);
   }
   e.geometry.rings=e.geometry.details.map(f=>[f.ring]);
   e.measurements=e.measurements.filter(q=>q[0]!=='Высота двери');
  }
  door.height_mm=newInner;door.height_status=ep.actual_height_mm!=null?'owner_measured':ep.top_trim_width_mm!=null?'calculated_from_confirmed_trim_dimensions':'calculated_from_outer_trim_assumed_top_width';
  door.outer_trim_height_mm=newOuter;door.outer_trim_height_status='owner_measured';
  door.top_trim_width_mm=newOuter-newInner;
  door.top_trim_width_status=ep.top_trim_width_mm!=null?'owner_confirmed':ep.actual_height_mm!=null?'calculated_from_two_measured_heights':'assumed_equal_to_side_trim';
 }
 const finish=db.survey.photo_surveys?.find(s=>s.room_id===room.id)?.room_finish;
 const color={frame:[247,246,242,255],glass:finish?.glass?.color??[178,209,221,255],sill:[241,241,234,255],door:finish?.door?.leaf_color??[204,189,167,255]};
 const status='calculated_unverified',prefix='office-detail-';
 const architecture=[],plan=[],parts={near:[],far:[],left:[]};
 const add=(id,kind,pts,normal,source=status)=>{
  const triangles=triangulateFace([pts],normal);
  if(triangles.length)architecture.push({id:prefix+id+'-'+architecture.length,kind,source_status:source,color:color[kind],triangles});
 };
 const prism=(id,kind,ring,lo,hi,source=status)=>{
  for(const z of [lo,hi])add(id,kind,ring.map(p=>[...p,z]),[0,0,1],source);
  for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];add(id,kind,[[...a,lo],[...b,lo],[...b,hi],[...a,hi]],[b[1]-a[1],a[0]-b[0],0],source);}
 };
 const detail=(side,kind,a,b,l,h)=>{if(b>a&&h>l)parts[side].push({kind,status,ring:[[a,l-z],[b,l-z],[b,h-z],[a,h-z]]});};
 const leaf=ep.leaf_thickness_mm??40,dh=ep.leaf_height_mm??door.height_mm,swing=ep.swing??null;
 const bottomClearance=ep.leaf_bottom_clearance_mm??ep.leaf_bottom_clearance_working_mm??0;
 const leafBottom=z+bottomClearance;
 if(door.inner[1]>door.inner[0]&&dh>0&&dh<H&&leaf>0){
  const [a,b]=door.inner,ring=[[a,near-leaf],[b,near-leaf],[b,near],[a,near]];
  // Convert the owner's viewing direction to the local plan, which looks into the room from the corridor.
  const fromRoom=swing?.hinges_viewpoint==='office_facing_corridor',fromHall=swing?.hinges_viewpoint==='corridor_facing_office';
  const knownInward=(fromRoom||fromHall)&&['left','right'].includes(swing?.hinge_side)&&swing.direction==='inward';
  const hingeRight=knownInward&&(fromRoom?swing.hinge_side==='left':swing.hinge_side==='right');
  const hx=hingeRight?b:a,free=hingeRight?a:b,radius=b-a;
  // Measured angle stays null. Hardware geometry is an explicit unmeasured working assumption.
  const hinge=knownInward?[hx,near]:null,hardware=swing?.working_handle_estimate;
  let angle=90,contact=null;
  if(knownInward&&hingeRight&&swing.opening_limit==='handle_contacts_wall'&&hardware&&Number.isFinite(hardware.projection_from_leaf_face_mm)&&Number.isFinite(hardware.contact_inset_from_free_edge_mm)){
   const reach=radius-hardware.contact_inset_from_free_edge_mm,projection=hardware.projection_from_leaf_face_mm;
   const wallX=y=>x0+w.near_width_mm+(w.far_width_mm-w.near_width_mm)*(y-near)/w.length_mm;
   const point=d=>[hx+reach*Math.sin(d)+projection*Math.cos(d),near+reach*Math.cos(d)-projection*Math.sin(d)];
   const gap=d=>{const p=point(d);return wallX(p[1])-p[0];};
   if(reach>0&&projection>0&&gap(0)>0&&gap(Math.PI/4)<0){
    let lo=0,hi=Math.PI/4;for(let i=0;i<48;i++){const m=(lo+hi)/2;if(gap(m)>0)lo=m;else hi=m;}
    const d=(lo+hi)/2;angle=90+d*180/Math.PI;
    contact={angle_deg:angle,status:'calculated_unverified',hinge_to_wall_mm:wallX(near)-hx,assumed_handle_projection_mm:hardware.projection_from_leaf_face_mm,assumed_handle_contact_inset_mm:hardware.contact_inset_from_free_edge_mm,point_xy_mm:point(d),wall_gap_mm:gap(d)};
   }
  }
  const theta=angle*Math.PI/180,sign=hingeRight?-1:1,dx=sign*Math.cos(theta),dy=Math.sin(theta),nx=-dy,ny=dx;
  const endPoint=[hx+radius*dx,near+radius*dy];
  // Rotate the same one-sided closed leaf about its recorded hinge. The
  // wall-facing face of the right-hinged leaf lies on the hinge line,
  // so handle projection is measured from that face, not half thickness.
  const shift=hingeRight?leaf:-leaf;
  const openLeaf=knownInward?[[hx+nx*shift,near+ny*shift],[hx,near],endPoint,[endPoint[0]+nx*shift,endPoint[1]+ny*shift]]:null;
  const showOpen=!!contact;
  door.leaf={thickness_mm:leaf,thickness_status:ep.leaf_thickness_mm!=null?'owner_measured':'calculated_unverified',height_mm:dh,height_status:ep.leaf_height_mm!=null?'owner_measured':'calculated_unverified',bottom_z_mm:leafBottom,bottom_clearance_mm:bottomClearance,bottom_clearance_status:ep.leaf_bottom_clearance_mm!=null?'measured':ep.leaf_bottom_clearance_working_mm!=null?'owner_authorized_estimate':'unmeasured_floor_aligned_reference',plan_ring:ring,status,position:showOpen?'open_calculated_reference':'closed_visual_reference',swing,hinge_side:knownInward?(hingeRight?'right_from_corridor':'left_from_corridor'):null,hinge_plan_xy:hinge,schematic_open_plan_ring:openLeaf,schematic_open_angle_deg:knownInward?angle:null,open_angle_status:contact?'calculated_unverified':swing?.open_angle_deg==null?'not_measured':'owner_confirmed',handle_contact:contact,mesh_plan_ring:showOpen?openLeaf:ring};
  prism('door','door',door.leaf.mesh_plan_ring,leafBottom,leafBottom+dh);
  plan.push({kind:'door_leaf',entity_id:prefix+'door',points:ring,status});
  if(knownInward)plan.push({kind:'door_swing',entity_id:prefix+'door',points:[[hx,near],[free,near],endPoint],radius_mm:radius,sweep:hingeRight?0:1,status:contact?'calculated_handle_contact_angle':'owner_confirmed_hinge_direction_schematic_angle'});
  detail('near','door',a-x0,b-x0,leafBottom,leafBottom+dh);
 }
 const depth=g.exterior_wall_defaults?.frame_depth_mm;
 const makeWindow=(side,rec,win,axis,outward,plane,base)=>{
  if(!win.frame||!(depth>0))return;
  const [a,b]=win.frame,low=win.frame_bottom_z,high=win.head_z;if(![a,b,low,high].every(Number.isFinite)||b<=a||high<=low)return;
  const n=1-axis,xy=(u,d)=>axis===0?[u,plane+outward*d]:[plane+outward*d,u];
  const rect=(u,v,l,h,kind)=>{
   if(kind==='glass'){add(side+'-glass','glass',[[...xy(u,depth/2),l],[...xy(v,depth/2),l],[...xy(v,depth/2),h],[...xy(u,depth/2),h]],n===0?[1,0,0]:[0,1,0]);}
   else prism(side+'-frame','frame',[xy(u,0),xy(v,0),xy(v,depth),xy(u,depth)],l,h);
   detail(side,kind,u-base,v-base,l,h);
  };
  windowFaces(a,b,low,high,win.pane_count??(side==='far'?3:2),(u,h)=>[u,h],(pts,kind)=>rect(pts[0][0],pts[1][0],pts[0][1],pts[2][1],kind),side);
  win.frame_depth_mm=depth;win.frame_depth_status='owner_approximate_apartment_default';
  const poly=[xy(a,0),xy(b,0),xy(b,depth),xy(a,depth)];
  const window=r.windows.find(q=>q.frame_line&&q.frame_line.every(p=>Math.abs(p[n]-plane)<.01)&&Math.abs(Math.min(...q.frame_line.map(p=>p[axis]))-a)<.01);
  if(window)window.frame_profile_polygon=poly;
 };
 makeWindow('far',g.end_window,w.end,0,1,w.end.frame_y,x0);
 makeWindow('left',g.side_window,w.side,1,-1,w.side.frame_x,near);
 const thick=g.end_window.sill_thickness_mm??20,profile=db.survey.window_sill_profile;
 if(thick>0&&profile){
  const ns=w.end,ss=w.side,sd=g.side_window.sill_dimensions_mm,[pl,pr]=g.end_window.front_projection_mm_by_end??[g.end_window.sill_projection_mm,g.end_window.sill_projection_mm];
  ns.sill_front_y=far-pl;ns.sill_front_y_right=far-pr;ns.front_projection_mm_by_end=[pl,pr];
  const [a,b]=ns.sill,[n0,n1]=ns.niche,[f0,f1]=ns.frame;
  const endRing=[[a,far-pl],[b,far-pr],[b,far],[n1,far],[f1,ns.frame_y],[f0,ns.frame_y],[n0,far],[a,far]];
  const putSill=(key,side,ring,inward,top,l,h,source)=>{
   const id=prefix+key+'-sill';
   const triangles=continuousPvcSill(ring,inward,top,thick,profile);
   architecture.push({id,room_id:room.id,kind:'sill',source_status:source,material_id:profile.id,color:profile.color,triangles,plan_ring:ring,fascia_height_mm:profile.fascia_height_mm,field_verified:false});
   plan.push({kind:'sill',entity_id:id,room_id:room.id,points:ring,status:source});
   detail(side,'sill',l,h,top-profile.fascia_height_mm,top);
  };
  putSill('far','far',endRing,[0,1],ns.sill_z,a-x0,b-x0,'owner_measured_projection_and_fascia_working_radius');
  ns.sill_thickness_mm=thick;ns.sill_thickness_status=g.end_window.sill_thickness_status??status;ns.sill_fascia_height_mm=profile.fascia_height_mm;ns.sill_plan_ring=endRing;
  if(sd){
   const [a,b]=sd.edge_positions_plan_y_mm.map(v=>near+v),p=sd.projection_mm,[s0,s1]=ss.opening;
   const ring=[[x0+p,a],[x0+p,b],[x0,b],[x0,s1],[ss.frame_x,s1],[ss.frame_x,s0],[x0,s0],[x0,a]];
   ss.sill={...sd,edges_world_y_mm:[a,b],front_world_x_mm:x0+p,thickness_mm:thick,thickness_status:sd.thickness_status??g.end_window.sill_thickness_status??status,fascia_height_mm:profile.fascia_height_mm,plan_ring:ring};
   putSill('left','left',ring,[-1,0],ss.sill_z,a-near,b-near,'owner_fascia_height_working_side_projection');
  }
  const oldDim=r.measurements.find(q=>q.room_id===room.id&&q.label==='Выступ подоконника');
  if(oldDim){const make=(id,x,p,label)=>({...oldDim,id,a:[x,far-p,z],b:[x,far,z],length_mm:p,calculated_mm:p,observed_mm:p,residual_mm:0,label});
   r.measurements=r.measurements.filter(q=>q.id!==oldDim.id&&q.id!==-19751);r.measurements.push(make(oldDim.id,a,pl,'Выступ подоконника слева'),make(-19751,b,pr,'Выступ подоконника справа'));
  }
 }
 // Replace only office detail surfaces; retain other rooms and original structural faces.
 const atOfficeDetail=a=>{if(!['frame','glass','sill','side_sill'].includes(a.kind))return false;const pts=a.triangles.flat();if(!pts.length)return false;
  return pts.every(p=>p[0]>=w.side.frame_x-.01&&p[0]<=x0+w.far_width_mm+.01&&p[1]>=near-.01&&p[1]<=w.end.frame_y+.01)&&pts.some(p=>Math.abs(p[0]-w.side.frame_x)<.01||Math.abs(p[1]-w.end.frame_y)<.01||Math.abs(p[2]-w.end.sill_z)<.01);
 };
 r.architecture=[...r.architecture.filter(a=>!a.id.startsWith(prefix)&&!atOfficeDetail(a)),...architecture];
 r.plan_features=[...r.plan_features.filter(f=>f.entity_id!==prefix+'door'&&f.kind!=='sill'),...plan];
 for(const e of r.elevations.filter(e=>e.geometry?.room_id===room.id)){
  const side=e.geometry.side,extra=parts[side];if(!extra)continue;
  const old=e.geometry.details||[];
  const retained=old.filter(f=>!['frame','glass','sill','door'].includes(f.kind));
  e.geometry.details=[...retained,...extra];if(retained.length)e.geometry.rings=e.geometry.details.map(f=>[f.ring]);
  const replaceRows=(rows)=>{const names=new Set(rows.map(q=>q[0]));e.measurements=[...e.measurements.filter(q=>!names.has(q[0])),...rows];};
  if(side==='near')replaceRows([['Высота внутреннего проёма',door.height_mm,ep.actual_height_mm==null?(door.height_status==='calculated_from_confirmed_trim_dimensions'?'расчёт по подтверждённым размерам':door.height_status==='calculated_from_outer_trim_assumed_top_width'?'расчёт по высоте и ширине наличника':'архив SKP, не уточнено'):'обмер'],['Верхний внешний край наличника',door.outer_trim_height_mm??null,ep.outer_trim_height_mm==null?'не измерено':'обмер'],['Ширина верхнего наличника',door.top_trim_width_mm??null,door.top_trim_width_status==='owner_confirmed'?'подтверждено владельцем':door.top_trim_width_status==='assumed_equal_to_side_trim'?'предположительно как боковой':'обмер / расчёт'],['Высота полотна',dh,ep.leaf_height_mm==null?'расчёт, не уточнено':'обмер'],['Зазор под полотном',ep.leaf_bottom_clearance_mm??ep.leaf_bottom_clearance_working_mm??null,ep.leaf_bottom_clearance_mm!=null?'обмер':ep.leaf_bottom_clearance_working_mm!=null?'приближение, согласовано владельцем':'не измерено'],['Толщина полотна',leaf,ep.leaf_thickness_mm!=null?'обмер':'расчёт, не уточнено'],['Открывание',swing?.status==='owner_confirmed'?'Петли слева из кабинета (справа из коридора), внутрь к стене':null,swing?.status==='owner_confirmed'?'со слов владельца':'не уточнено']]);
  else replaceRows([['Высота фасада подоконника',profile?.fascia_height_mm??null,'обмер владельца'],...(side==='far'?[['Выступ вперёд слева',w.end.front_projection_mm_by_end?.[0]??null,'обмер владельца'],['Выступ вперёд справа',w.end.front_projection_mm_by_end?.[1]??null,'обмер владельца']]:[]),['Толщина подоконника',thick,g.end_window.sill_thickness_status==='owner_accepted_working'?'согласованный рабочий размер':'расчёт, не уточнено'],['Глубина оконного блока',depth??null,depth==null?'не уточнено':'типовой обмер']]);
 }
 w.unresolved={...w.unresolved,door_leaf_thickness:ep.leaf_thickness_mm==null,door_swing:ep.swing==null,door_open_angle:ep.swing?.open_angle_deg==null,door_handle_geometry:!['measured','owner_accepted_projection_inset_estimated'].includes(ep.swing?.working_handle_estimate?.status),door_leaf_height:ep.leaf_height_mm==null,door_outer_trim_height:ep.outer_trim_height_mm==null,door_top_trim_width:ep.top_trim_width_mm==null,door_leaf_bottom_clearance:ep.leaf_bottom_clearance_mm==null&&ep.leaf_bottom_clearance_working_mm==null,sill_thickness:g.end_window.sill_thickness_mm==null};
 room.ceiling_actual_mm=g.plan.finished_ceiling_mm??room.ceiling_actual_mm;
 applyRoomPhotoSurvey(db,room);
 officeFurnitureProjections(db,room);
 completeOfficeCeiling(db,room);
 completeOfficeExterior(db,room);
 completeOfficePhotoFinish(db,room,finish);
 completeOfficeRadiatorConnections(db,room);
 // Derive an office inventory with independent confidence status and bounds checks.
 w.inventory=[...r.objects.filter(o=>{const c=o.min.map((p,j)=>(p+o.max[j])/2);return c[0]>=x0&&c[0]<=x0+w.near_width_mm&&c[1]>=near&&c[1]<=far;}).map(o=>({id:o.id,name:o.name,bounds:[o.min,o.max],status:o.current_model===false?'superseded_photo':'archive_unverified'})),...r.photo_objects.filter(o=>Number(o.room)===room.id).map(o=>({id:o.id,name:o.name,bounds:o.preview_bounds,status:'visual_estimate'}))];
}

/* Canonical correction: unsupported generated lining along the existing right wall.
   Keep the owner's measurements and archive wall; remove only matching generated geometry. */
function removeUnsupportedWardrobeLining(db){
 const r=db.records,room=r.rooms.find(o=>o.id===9),m=room?.measurement,w=room?.working;
 if(!m||!w?.anchor||!w.assumptions)return;
 const [x0,y0]=w.anchor,x1=x0+m.width_mm,y1=y0+m.length_mm,t=w.assumptions.partition_thickness_mm;
 if(![x0,y0,x1,y1,t].every(Number.isFinite)||t<=0)return;
 const tol=.01,near=(a,b)=>Math.abs(a-b)<=tol,status='provisional_anchor_measured_dimensions';
 const candidates=r.uncertain_walls.filter(a=>{
  const p=a.rings?.[0];if(!p?.length||!(a.status===status||a.source_status===status))return false;
  const b=bounds(p);
  return near(b[0],x1-t)&&near(b[2],x1)&&near(b[1],y0)&&b[3]>y0+tol&&b[3]<=y1-t+tol;
 });
 assert(candidates.length<=1,'неоднозначная лишняя перегородка гардеробной');
 if(candidates.length===1){
  const a=candidates[0],b=bounds(a.rings[0]);
  const faces=r.architecture.filter(f=>f.kind==='wall'&&f.source_status===status&&f.triangles?.length&&f.triangles.flat().every(p=>p[0]>=b[0]-tol&&p[0]<=b[2]+tol&&p[1]>=b[1]-tol&&p[1]<=b[3]+tol));
  const removed=new Set(faces.map(f=>f.id));
  r.uncertain_walls=r.uncertain_walls.filter(q=>q!==a);
  r.architecture=r.architecture.filter(f=>!removed.has(f.id));
  r.geometry_corrections=r.geometry_corrections||[];
  r.geometry_corrections.push({id:'wardrobe-unsupported-right-lining',removed_wall_id:a.id,removed_face_ids:[...removed],reason:'Неподтверждённая добавочная перегородка вдоль существующей стены',source:'generated_geometry_not_owner_measurement',status:'removed'});
 }
 const e=r.elevations.find(e=>e.id==='wardrobe-right');
 if(e)e.geometry.description='Существующая правая стена; дополнительная перегородка не подтверждена';
 w.assumptions.right_wall='existing_shared_wall_no_added_lining';
 for(const a of r.uncertain_walls){
  const p=a.rings?.[0];if(!p?.length||!(a.status===status||a.source_status===status))continue;
  const b=bounds(p);
  if(b[0]<x0-tol||b[1]<y0-tol||b[2]>x1+tol||b[3]>y1+tol)continue;
  const left=near(b[0],x0)&&near(b[2],x0+t),upper=near(b[1],y1-t)&&near(b[3],y1);
  if(!left&&!upper)continue;
  a.room_ids=[5,9];a.name=upper?'Верхняя перегородка гардеробной':'Простенок гардеробной со стороны прохода';a.purpose='Разделение гостиной и гардеробной';
  a.materials={composition:m.wall_materials??null,description:'Гипсокартон и фанера',status:'owner_reported',total_thickness_mm:m.partition_thickness_mm??null};
  a.dimensions={length_mm:Math.max(b[2]-b[0],b[3]-b[1]),model_thickness_mm:t,measured_thickness_mm:m.partition_thickness_mm??null,height_mm:m.height_mm??null,status:'provisional_geometry'};
 }
}


/* Printable engineering sheets are derived on demand, never a second model. */
// Render-only triangle normalization: eliminate exactly coincident faces with
// identical category/material, without editing the canonical records.
function uniqueRenderTriangles(surfaces){
 const out=[],seen=new Set(),scale=1e5;
 for(const f of surfaces){
  const poly=f.pts||[];
  if(poly.length<3)continue;
  for(let i=1;i+1<poly.length;i++){
   const pts=[poly[0],poly[i],poly[i+1]];
   if(pts.some(p=>!Array.isArray(p)||p.length!==3||p.some(x=>!Number.isFinite(x))))continue;
   // Keep the canonical parquet partition complete: its generator already
   // rejects degenerate triangles at a doubled area of 1e-8 mm². The legacy
   // display-only sliver filter must not delete valid cells of that partition.
   const u=pts[1].map((v,j)=>v-pts[0][j]),v=pts[2].map((n,j)=>n-pts[0][j]);
   const twiceArea=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);
   const exactFloorPartition=f.kind==='finish'&&f.entity_id?.startsWith('shared-wood-floor-');
   // The shaft wall is a canonical difference of the wall boundary and
   // archived coplanar faces. Its valid small cells close the same physical
   // section; a display-area heuristic must not remove them.
   const exactStructuralPartition=f.kind==='wall'&&f.entity_id==='wall-bathroom-corridor-shaft'||f.kind==='architecture'&&['face-3436058','face-3438369'].includes(f.entity_id);
   if(twiceArea<(exactFloorPartition||exactStructuralPartition?1e-8:0.02))continue;
   const token=f.kind+'|'+(f.color||[]).join(',')+'|'+pts.map(p=>p.map(x=>Math.round(x*scale)).join(':')).sort().join(';');
   if(seen.has(token))continue;
   seen.add(token);out.push({...f,pts});
  }
 }
 return out;
}
// Derive the entrance floor from the same corrected ring used by the plan.

/* Rebuild the entry cupboard junction from the owner survey. The wardrobe
 external envelope stays fixed; the archive anchor and frame thickness are provisional. */
function reconcileEntryCupboard(db){
 const r=db.records,s=db.survey.photo_surveys.find(q=>q.feature_id==='entry-cupboard-right'),spec=s?.observations?.facade?.adjacent_white_pier_alignment;
 if(!spec||spec.source_status!=='owner_confirmed')return;
 const hall=r.rooms.find(q=>q.id===3),ward=r.rooms.find(q=>q.id===9),hf=r.floors.find(q=>q.id===hall.geometry.floor_id),wf=r.floors.find(q=>q.id===ward.geometry.floor_id);
 const audit=r.living_wardrobe_geometry_audit,a=audit.entry_cupboard,face=id=>r.architecture.find(q=>q.id===id),obj=id=>r.photo_objects.find(q=>q.id===id),byId=(list,id)=>list.find(q=>q.id===id);
 const pier=face(spec.reference_face_id),fac=obj(spec.object_id),frame=fac.parts.filter(p=>p[3]===35&&p[4]===26&&p[5]>400),block=byId(r.walls,a.foam_block_wall_id),ply=byId(r.uncertain_walls,a.plywood_wall_id);
 const c=entryConstraints(db),target=c.measured_target_wall_points[1][1],front=frame[0][1],pierY=pier.triangles[0][0][1],lining=face('entry-cupboard-lining-rear'),rear=lining.triangles[0][0][1],oldBlock=Math.min(...block.rings[0].map(p=>p[1])),oldBack=Math.max(...block.rings[0].map(p=>p[1])),oldFinish=Math.max(...ply.rings[0].map(p=>p[1]));
 // A reported plywood interval is a constraint, not an exact measurement.
 // Choose the closest admissible working thickness to the archive, keeping
 // the measured clear cupboard depth and the independently archived block width.
 const assembly=db.survey.large_cupboard_foam_block_topology?.assembly_observation,range=assembly?.plywood_each_side_range_mm;
 if(range)assert(range.length===2&&range[0]>0&&range[1]>=range[0],'Owner cupboard lining range');
 const liningThickness=range?clamp(oldBlock-rear,range[0],range[1]):oldBlock-rear;
 const depth=ward.measurement.entry_cupboard_wall.cupboard_internal_depth_mm,doorT=frame[0][4],newFront=target-spec.offset_mm,newRear=newFront+doorT+depth,newBlock=newRear+liningThickness,newBack=newBlock+(oldBack-oldBlock),newFinish=newBack+(oldFinish-oldBack);
 const near=(a,b)=>Math.abs(a-b)<.03,delta=newFront-front,dr=newRear-rear,dp=target-pierY,df=newFinish-oldFinish;
 assert(frame.length===12&&frame.every(p=>near(p[1],front))&&pier.triangles.flat().every(p=>near(p[1],pierY))&&depth>0,'cupboard planes');
 const pierX=pier.triangles.flat().map(p=>p[0]);
 assert(c.cut>Math.min(...pierX)&&c.cut<Math.max(...pierX),'threshold must cross the photographed pier; recheck topology if moved outside');
 if([delta,dr,dp,df,c.residual].every(v=>Math.abs(v)<1e-7))return;
 const oldNom=a.facade_bounds_mm[1],newNom=newFront+(oldNom-front),shift=(p,dy)=>[p[0],p[1]+dy,...p.slice(2)];
 // Use a continuous mapping through the actual finished rear plane and
 // substrate plane; the visible interior depth must not expand with plywood.
 const dbk=newBlock-oldBlock,liningChanged=Math.abs(dbk-dr)>1e-8;
 if(liningChanged)assert(oldNom<rear&&rear<oldBlock,'Cupboard lining source planes must be ordered');
 const mapY=y=>Math.abs(y-rear)<1e-6?newRear:y<=oldNom?y+(newNom-oldNom):!liningChanged?(y<oldBlock?newNom+(y-oldNom)*(newBlock-newNom)/(oldBlock-oldNom):y+dr):y<=rear?mix(newNom,newRear,(y-oldNom)/(rear-oldNom)):y<oldBlock?mix(newRear,newBlock,(y-rear)/(oldBlock-rear)):y+dbk;
 const cupboardPoint=p=>[p[0],mapY(p[1]),...p.slice(2)],archMap=(q,fn)=>{if(q)q.triangles=q.triangles.map(tr=>tr.map(fn))},ringMap=(q,fn)=>{if(q?.rings)q.rings=q.rings.map(ring=>ring.map(fn))};
 const areaOf=f=>f.rings.reduce((n,ring,i)=>n+(i?-1:1)*area(ring)/1e6,0),oldWardArea=wf.area;
 const edgeX=[ward.working.anchor[0],ward.geometry.bounds[2],6785.475316,6937.46],ring=hf.rings[0],idx=ring.findIndex((p,i)=>near(p[0],edgeX[0])&&i>0&&near(ring[i-1][0],edgeX[0]));
 assert(idx>=0&&edgeX.every((x,j)=>near(ring[idx+j][0],x)),'hall cupboard floor junction');
 for(let i=idx;i<idx+4;i++)ring[i][1]=target;
 hf.area=areaOf(hf);hall.geometry.area_m2=hf.area;hf.source_status='owner_width_and_flush_constraint_archive_anchor_provisional';hall.geometry.source_status=hf.source_status;
 for(const id of [...a.restored_face_ids,'entry-cupboard-right-floor',...a.photo_review.lining_surface_ids])archMap(face(id),cupboardPoint);
 for(const id of a.wall_ids)ringMap(byId(r.walls,id),cupboardPoint);
 for(const seg of r.segments.filter(q=>q.feature_id==='entry-cupboard-right')){seg.a=cupboardPoint(seg.a);seg.b=cupboardPoint(seg.b);seg.length=Math.hypot(...seg.a.map((v,i)=>v-seg.b[i]));}
 function moveObject(o,dy){o.parts=o.parts.map(p=>shift(p,dy));if(o.preview_bounds)o.preview_bounds=o.preview_bounds.map(p=>shift(p,dy));if(o.plan_rings)o.plan_rings=o.plan_rings.map(ring=>ring.map(p=>shift(p,dy)));}
 moveObject(fac,delta);for(const id of [13102,13103])moveObject(obj(id),dr);
 const footprint=fac.plan_rings?.[0];if(footprint){const y1=Math.max(...footprint.map(p=>p[1]));for(const p of footprint)if(near(p[1],y1))p[1]=newBlock;}
 const oldPierLow=pierY-10,pierPoint=p=>near(p[1],pierY)||near(p[1],oldPierLow)?shift(p,dp):p.slice();
 for(const id of ['face-3437240','face-3438955','face-3438971','face-3438983','face-3439901','face-3439908'])archMap(face(id),pierPoint);
 const left=face('face-3439833');left.triangles=left.triangles.map(tr=>tr.every(p=>p[0]>=5169.124872-.001)?tr.map(p=>shift(p,dp)):tr);
 for(const seg of r.segments.filter(q=>[3437240,3439901,3439833].includes(q.id))){if(seg.id===3439833&&Math.min(seg.a[0],seg.b[0])<5169.124872-.001)continue;seg.a=pierPoint(seg.a);seg.b=pierPoint(seg.b);seg.length=Math.hypot(...seg.a.map((v,i)=>v-seg.b[i]));}
 const rearPoint=p=>near(p[1],oldFinish)?shift(p,df):near(p[1],oldBack)?shift(p,dbk):p.slice();
 ringMap(ply,p=>shift(p,dbk));archMap(face(ply.id),p=>shift(p,dbk));
 const first=byId(r.uncertain_walls,'unverified-section-1');ringMap(first,rearPoint);first.dimensions.length_mm=Math.max(...first.rings[0].map(p=>p[1]))-newBack;
 for(const id of ['wardrobe-working-face-43','wardrobe-working-face-44','wardrobe-working-face-46','wardrobe-working-face-47','wardrobe-working-face-48','wardrobe-existing-right-wall-upper-face'])archMap(face(id),rearPoint);
 const nearWall=byId(r.walls,'wall-living-right-near-door-reference')||byId(r.uncertain_walls,'wall-living-right-near-door-reference'),blockPoint=p=>near(p[1],oldBlock)?shift(p,dbk):p.slice();
 ringMap(nearWall,blockPoint);archMap(face('wall-living-right-near-door-reference'),blockPoint);
 const ceiling=face('face-3437199');ceiling.triangles=ceiling.triangles.map(tr=>tr.every(p=>p[0]>=5245.224173-.001)?tr.map(p=>shift(p,dbk)):tr);
 ringMap(wf,rearPoint);wf.area=areaOf(wf);ward.geometry.clear_floor_area_m2=wf.area;ward.working.clear_floor_area_m2=wf.area;ward.working.clear_floor_contour=wf.rings[0].slice(0,-1).map(p=>p.slice());
 const floor3d=face('floor-room-9'),z=floor3d.triangles[0][0][2];floor3d.triangles=triangulateFace(wf.rings.map(ring=>ring.map(p=>[...p,z])),[0,0,1]);
 moveObject(obj(15003),df);
 const g=ward.geometry.cabinet_reconstruction,bodies=g.object_ids.map(id=>obj(id).plan_rings[0].map(p=>p[1])).map(v=>[Math.min(...v),Math.max(...v)]).sort((a,b)=>a[0]-b[0]),jambs=r.segments.filter(q=>q.id===-9101).sort((a,b)=>a.a[1]-b.a[1]);
 g.internal_length_model_mm=Math.max(...wf.rings[0].map(p=>p[1]))-newFinish;g.internal_length_shortfall_to_strict_lower_bound_mm=Math.max(0,1950-g.internal_length_model_mm);
 g.clearance_between_units_mm=bodies[1][0]-bodies[0][1];g.clearance_between_cabinet_projections_mm-=df;
 g.working_recess_mm=[jambs[0].b[1]-bodies[0][1],bodies[1][0]-jambs[1].a[1]];g.working_near_wall_offset_mm+=dbk;
 Object.assign(a,{facade_bounds_mm:[a.facade_bounds_mm[0],newNom,a.facade_bounds_mm[2],newBlock],rear_wall_y_mm:newBack,wardrobe_finish_plane_y_mm:newFinish,working_offset_from_archive_mm:newNom-a.archive_facade_bounds_mm[1],working_offset_status:'derived_from_owner_width_flush_and_internal_depth_archive_anchor_provisional',working_closed_frame_plane_y_mm:newFront,working_inner_door_plane_y_mm:newFront+doorT,working_rear_finished_plane_y_mm:newRear,working_internal_depth_mm:depth});
 ward.working.assumptions.cupboard_offset_from_archive_mm=a.working_offset_from_archive_mm;
 const ev=r.elevations.find(q=>q.id==='wardrobe-near');ev.geometry.plane_offset=newFinish;
 const el=r.elevations.find(q=>q.id==='wardrobe-left'),y0=ward.working.anchor[1];for(const poly of el.geometry.rings[0])for(const p of poly)if(near(p[0],oldBack-y0))p[0]=newBack-y0;
 audit.areas_m2.wardrobe_clear=wf.area;audit.areas_m2.corridor=hf.area;a.reserved_wardrobe_floor_area_m2-=wf.area-oldWardArea;audit.areas_m2.entry_cupboard_reserved_zone=a.reserved_wardrobe_floor_area_m2;audit.wardrobe_cabinets=JSON.parse(JSON.stringify(g));
 spec.working_reference_status='calculated_from_owner_span_and_archive_near_wall_anchor_not_field_verified';
 spec.working_plane_y_mm=target;spec.working_depth_reference='inside face of closed 26 mm working door frame to rear lining; actual frame thickness not measured';
}

/* Complete the existing cupboard side wall from its own plan section, not
   from the interior lining. Preserve the owner-confirmed flush front and
   the measured wardrobe envelope and cupboard depth. */
function completeCupboardJunction(db){
 const r=db.records,ward=r.rooms.find(q=>q.id===9),hall=r.rooms.find(q=>q.id===3),living=r.rooms.find(q=>q.id===5),a=r.living_wardrobe_geometry_audit?.entry_cupboard;
 if(!a||!ward||!hall||!living)return;
 const face=id=>r.architecture.find(q=>q.id===id),outer=face('face-3439785'),lining=face('entry-cupboard-lining-left'),wall=r.walls.find(q=>q.id==='wall-section-3'),fac=r.photo_objects.find(q=>q.id===13101);
 if(!outer||!lining||!wall||!fac)return;
 const pts=outer.triangles.flat(),x=Math.min(...pts.map(p=>p[0])),yBack=Math.max(...pts.map(p=>p[1])),z0=Math.min(...pts.map(p=>p[2])),zTop=Math.max(...lining.triangles.flat().map(p=>p[2])),front=a.working_closed_frame_plane_y_mm;
 const inner=Math.max(...wall.rings[0].map(p=>p[0]));
 assert([x,yBack,z0,zTop,front,inner].every(Number.isFinite)&&inner>x&&yBack>front&&zTop>z0,'cupboard junction dimensions');
 const quad=(p,q,t,u)=>[[p,q,t],[p,t,u]];
 // Replace rather than layer the exterior face: no coplanar duplicates.
 outer.triangles=quad([x,front,z0],[x,yBack,z0],[x,yBack,zTop],[x,front,zTop]);
 outer.source_status='derived_from_existing_cupboard_side_wall_and_ceiling';
 const id='entry-cupboard-left-front-return';
 r.architecture=r.architecture.filter(q=>q.id!==id);
 r.architecture.push({id,kind:'architecture',feature_id:'entry-cupboard-right',source_status:'calculated_from_existing_wall_and_owner_confirmed_flush_front',field_verified:false,color:outer.color,triangles:quad([x,front,z0],[inner,front,z0],[inner,front,zTop],[x,front,zTop])});
 // The plan must include the same front plane and side wall as the renderer.
 const oldFront=Math.min(...wall.rings[0].map(v=>v[1]));
 for(const p of wall.rings[0])if(Math.abs(p[1]-oldFront)<.03||Math.abs(p[1]-front)<.03)p[1]=front;
 // Both jambs and the cabinet footprint share the closed frame plane.
 // A handle projection is not a wall/furniture boundary at plan scale.
 const right=r.walls.find(q=>q.id==='wall-section-13'),pier=face('face-3437240'),rear=face('entry-cupboard-lining-rear');
 const leftX=Math.min(...lining.triangles.flat().map(p=>p[0])),rightX=Math.min(...face('entry-cupboard-lining-right').triangles.flat().map(p=>p[0]));
 const rearY=rear.triangles[0][0][1];
 if(right&&pier){
  const old=Math.min(...right.rings[0].map(p=>p[1]));
  for(const p of right.rings[0])if(Math.abs(p[1]-old)<.03)p[1]=front;
 }
 fac.plan_rings=[[[leftX,front],[rightX,front],[rightX,rearY],[leftX,rearY],[leftX,front]]];
 fac.plan_shape_status='derived_from_closed_frame_and_finished_internal_wall_planes';
 // Place the room name and its area in the aisle, not over a cabinet.
 const units=[15002,15003].map(id=>r.photo_objects.find(q=>q.id===id)).filter(Boolean);
 if(units.length===2){
  const spans=units.map(o=>o.plan_rings[0].map(p=>p[1])).map(v=>[Math.min(...v),Math.max(...v)]).sort((a,b)=>a[0]-b[0]);
  ward.label_xy_mm=[(ward.geometry.bounds[0]+ward.geometry.bounds[2])/2,(spans[0][1]+spans[1][0])/2+115];
 }
 const seg=r.segments.find(q=>q.id===3439785);
 if(seg){seg.a=[x,front];seg.b=[x,yBack];seg.length=yBack-front;seg.source_status=outer.source_status;}
 const wf=r.floors.find(q=>q.id===ward.geometry.floor_id),hf=r.floors.find(q=>q.id===hall.geometry.floor_id),lf=r.floors.find(q=>q.id===living.geometry.floor_id);
 const audit=r.living_wardrobe_geometry_audit;
 const surfaceArea=q=>q.triangles.reduce((sum,t)=>sum+Math.abs((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[2][0]-t[0][0])*(t[1][1]-t[0][1]))/2e6,0);
 const wf3=face('floor-room-9'),wc3=face('ceiling-room-9');
 if(wf&&wf3&&wc3){
  const z=wc3.triangles[0][0][2];
  wc3.triangles=triangulateFace(wf.rings.map(ring=>ring.map(p=>[...p,z])),[0,0,-1]);
  ward.geometry.clear_floor_area_m2=wf.area;ward.working.clear_floor_area_m2=wf.area;
  audit.areas_m2.wardrobe_clear=wf.area;
  audit.area_checks={...audit.area_checks,wardrobe_plan_m2:wf.area,wardrobe_floor_3d_m2:surfaceArea(wf3),wardrobe_ceiling_3d_m2:surfaceArea(wc3),corridor_plan_m2:hf.area,corridor_floor_3d_m2:surfaceArea(face('face-'+hf.id)),living_plan_m2:lf.area};
  const gross=ward.measurement.width_mm*ward.measurement.length_mm/1e6;
  ward.geometry.area_m2=gross;ward.geometry.area_type='external_envelope';
  audit.area_checks.wardrobe_external_envelope_m2=gross;
 }
 a.side_wall_completion={source_status:'derived_existing_plan_and_ceiling_not_field_measured',front_plane_mm:front,outer_x_mm:x,inner_x_mm:inner,top_world_z_mm:zTop,face_ids:[outer.id,id]};
}

// Derive the missing cupboard corner cut from its existing physical wall faces.
// Owner-confirmed ordinary right angle: align only the living-side face
// above the left cupboard back wall. Preserve the cupboard below that plane.
// The corridor clear-floor boundary and wall cuts share the actual finished
// face chains, including measured-return junctions and intermediate vertices.
// The small corridor cupboard shares the large cupboard's owner-confirmed clear depth.
// Retain the living-facing wall plane; the intervening assembly is not a measured material thickness.
function reconcileSmallCupboardDepth(db){
 const r=db.records;
 // These annotations are outputs of the two physical clear-depth checks.
 // Rebuild them at their solver stage, like the bathroom annotations.
 r.measurements=r.measurements.filter(q=>![-98201,-98202].includes(q.id));
 const s=db.survey.corridor_cupboard_clear_depth;if(!s)return;
 const face=id=>r.architecture.find(q=>q.id===id),rear=face('face-3437056'),door=r.objects.find(q=>q.id===62);
 const depth=r.rooms.find(q=>q.id===9).measurement.entry_cupboard_wall.cupboard_internal_depth_mm;
 const big=r.living_wardrobe_geometry_audit.entry_cupboard,front=big.working_closed_frame_plane_y_mm;
 const inner=Math.max(...door.outline.flat().map(p=>p[1])),old=rear.triangles[0][0][1],target=inner+depth;
 const [x,,X]=bounds(rear.triangles.flat()),outside=Math.min(...face('face-3437215').triangles.flat().filter(p=>p[0]>=x-.05&&p[0]<=X+.05&&p[1]>target).map(p=>p[1]));
 assert(Math.abs(Math.min(...door.outline.flat().map(p=>p[1]))-front)<.02&&depth>0&&Number.isFinite(outside)&&target<outside,'small cupboard depth planes');
 const near=(a,b)=>Math.abs(a-b)<.05,map=p=>{
  if(p[0]<x-.05||p[0]>X+.05)return p;
  if(near(p[1],old))return [p[0],target,...p.slice(2)];
  // The archived shelf/side-wall junction follows the rear plane without changing its offset.
  if(p[1]<old&&p[1]>old-30&&p[1]>inner)return [p[0],p[1]+target-old,...p.slice(2)];
  return p;
 };
 if(!near(old,target)){
  for(const id of ['face-3437056','face-3437072','face-3437199','face-3438770','face-3438647','face-3438941']){const q=face(id);q.triangles=q.triangles.map(tr=>tr.map(map));}
  for(const q of r.walls.filter(q=>['wall-section-1','wall-section-12'].includes(q.id)))q.rings=q.rings.map(ring=>ring.map(map));
  for(const q of r.segments.filter(q=>[3437056,3437072,3438770,3438647,3438941].includes(q.id))){q.a=map(q.a);q.b=map(q.b);q.length=Math.hypot(...q.a.map((v,i)=>v-q.b[i]));}
  const hall=r.rooms.find(q=>q.id===3),f=r.floors.find(q=>q.id===hall.geometry.floor_id),mesh=face('face-'+f.id);
  f.rings=f.rings.map(q=>q.map(map));f.area=f.rings.reduce((n,q,i)=>n+(i?-1:1)*area(q)/1e6,0);hall.geometry.area_m2=f.area;
  if(mesh){const z=mesh.triangles[0][0][2];mesh.triangles=triangulateFace(f.rings.map(q=>q.map(p=>[...p,z])),[0,0,1]);}
  const ev=r.elevations.find(q=>q.geometry?.faces?.includes(3437056));if(ev)ev.geometry.plane_offset=target;
 }
 const largeRear=face('entry-cupboard-lining-rear'),largeFrame=r.photo_objects.find(q=>q.id===13101).parts.find(p=>p[3]===35&&p[4]===26&&p[5]>400);
 const bigInner=largeFrame[1]+largeFrame[4],bigRear=largeRear.triangles[0][0][1],smallRear=rear.triangles[0][0][1];
 assert(Math.abs(bigRear-bigInner-depth)<.01&&Math.abs(smallRear-inner-depth)<.01,'both corridor cupboard clear depths');
 const largeX=bounds(largeRear.triangles.flat()),z=rear.triangles[0][0][2];
 r.corridor_cupboard_depth_audit={owner_depth_mm:depth,small:{front_y_mm:front,inner_y_mm:inner,rear_y_mm:smallRear,depth_mm:smallRear-inner,back_assembly_working_depth_mm:outside-target,back_assembly_material_status:'unknown_not_measured',source_refs:[62,'face-3437056']},large:{inner_y_mm:bigInner,rear_y_mm:bigRear,depth_mm:bigRear-bigInner,source_refs:[13101,'entry-cupboard-lining-rear']},field_verified:false};
 for(const [id,label,mid,a,b] of [[-98201,'Чистая глубина малого встроенного шкафа',(x+X)/2,inner,smallRear],[-98202,'Чистая глубина большого встроенного шкафа',(largeX[0]+largeX[2])/2,bigInner,bigRear]]){
  const item={id,room_id:3,label,a:[mid,a,z],b:[mid,b,z],length_mm:b-a,observed_mm:depth,source_status:'measured',offset_mm:0,overview_eligible:false,dimension_kind:'cupboard_clear_depth'};
  r.measurements.push(item);
 }
}

function reconcileCorridorFaceChains(db){
 const r=db.records,hall=r.rooms.find(q=>q.id===3),floor=r.floors.find(q=>q.id===hall.geometry.floor_id),mesh=r.architecture.find(q=>q.id==='face-'+floor.id);
 const face=id=>r.architecture.find(q=>q.id===id);
 const chain=(id,y,Y)=>[...new Map(face(id).triangles.flat().filter(p=>p[1]>=y-.01&&p[1]<=Y+.01).map(p=>[p.slice(0,2).map(v=>v.toFixed(5)).join(','),p.slice(0,2)])).values()].sort((p,q)=>p[1]-q[1]);
 const replace=(ring,test,points)=>{
  const idx=ring.map((p,i)=>test(p)?i:-1).filter(i=>i>=0);
  assert(idx.length>=2&&idx.every((n,i)=>n===idx[0]+i),'corridor contiguous face chain');
  const first=idx[0],last=idx.at(-1),q=points.slice();
  if(ring[first][1]>ring[last][1])q.reverse();
  return [...ring.slice(0,first),...q,...ring.slice(last+1)];
 };
 const shower=chain('face-3439958',7291.86,7841.87),south=chain('face-3436594',6017.86,6953.07),shaft=chain('face-3436650',7663.29,officeCorridorReturnPlane(r).y+.01);
 // The pier end belongs to the bedroom pier, not wall-section-11.
 // Both exposed source faces contribute to the clear floor boundary.
 const pierEnd=chain('face-3436119',6017.86,6017.87).sort((a,b)=>a[0]-b[0]);
 assert(pierEnd.length===2&&pierEnd[0][0]===south[0][0]&&pierEnd[0][1]===south[0][1],'Corridor pier end joins wall chain');
 const southFloorChain=[pierEnd[1],...south];
 const end=chain('face-3439933',8385.86,8385.87)[0];
 assert(shower.length===3&&south.length>=4&&shaft.length===3&&end,'corridor source face vertices');
 const oldArea=floor.area;
 let ring=floor.rings[0];
 ring=replace(ring,p=>p[0]>=8486&&p[0]<8488&&p[1]>=7291.85&&p[1]<=8385.88,[...shower,end]);
 ring=replace(ring,p=>p[0]>=2299&&p[0]<=2322&&p[1]>=6017.85&&p[1]<=6953.08,southFloorChain);
 ring=replace(ring,p=>p[0]>=2260&&p[0]<=2294&&p[1]>=7663.28&&p[1]<=officeCorridorReturnPlane(r).y+.02,shaft);
 floor.rings[0]=ring;floor.area=floor.rings.reduce((n,q,i)=>n+(i?-1:1)*area(q)/1e6,0);hall.geometry.area_m2=floor.area;hall.geometry.bounds=bounds(floor.rings.flat());
 const z=mesh.triangles[0][0][2];mesh.triangles=triangulateFace(floor.rings.map(q=>q.map(p=>[...p,z])),[0,0,1]);
 const w=r.walls.find(q=>q.id==='wall-section-0');
 w.rings=w.rings.map(q=>replace(q,p=>p[0]>=8486&&p[0]<8488&&p[1]>=7291.85&&p[1]<=8385.88,[...shower,end]));
 w.source_refs=['face-3439958','face-3439933'];w.source_status='calculated_from_existing_corridor_finished_face_chain';
 r.corridor_face_chain_audit={shower,south,pier_end:pierEnd,south_floor_chain:southFloorChain,shaft,previous_floor_m2:oldArea,current_floor_m2:floor.area,field_verified:false};
}
function reconcileLivingStraightCorner(db){
 const r=db.records,room=r.rooms.find(q=>q.id===5),floor=r.floors.find(q=>q.id===room.geometry.floor_id),face=id=>r.architecture.find(q=>q.id===id);
 const left=bounds(face('face-3438717').triangles.flat())[0],old=bounds(face('face-3438770').triangles.flat())[0],y=bounds(face('face-3437215').triangles.flat())[3],Y=bounds(face('face-3438678').triangles.flat())[3];
 if(Math.abs(old-left)<.001)return;
 assert(old>left&&Y>y&&old-left<100,'living straight corner owner correction');
 const map=p=>p[0]>=left-.01&&p[0]<=old+.01&&p[1]>=y-.01&&p[1]<=Y+.01?[left,p[1],...p.slice(2)]:p;
 const ring=floor.rings[0],before=area(ring);
 floor.rings=floor.rings.map(q=>q.map(map));floor.area=area(floor.rings[0])/1e6;
 for(const [kind,n] of [['floor',1],['ceiling',-1]]){
  const q=face(kind+'-room-5'),z=q.triangles[0][0][2];
  q.triangles=triangulateFace(floor.rings.map(ring=>ring.map(p=>[...p,z])),[0,0,n]);
 }
 room.geometry.bounds=bounds(floor.rings.flat());room.geometry.area_m2=floor.area;
 const ids=['face-3436565','face-3437199','face-3437215','face-3438656','face-3438668','face-3438678','face-3438686','face-3438694','face-3438770','face-3438796'];
 const triArea=t=>{const a=t[1].map((x,i)=>x-t[0][i]),b=t[2].map((x,i)=>x-t[0][i]);return Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])/2;};
 for(const q of r.architecture.filter(q=>ids.includes(q.id))){
  q.triangles=q.triangles.map(tr=>tr.map(map)).filter(tr=>triArea(tr)>1e-7);
  q.source_status='owner_confirmed_straight_living_corner_working_coordinates';q.field_verified=false;
 }
 r.architecture=r.architecture.filter(q=>!ids.includes(q.id)||q.triangles.length);
 const w=r.walls.find(q=>q.id==='wall-section-12');
 w.rings=w.rings.map(q=>q.map(map));
 for(const q of r.segments.filter(q=>ids.includes('face-'+q.id))){q.a=map(q.a);q.b=map(q.b);q.length=Math.hypot(...q.a.map((v,i)=>v-q.b[i]));}
 r.living_straight_corner_audit={old_inside_x_mm:old,new_inside_x_mm:left,range_y_mm:[y,Y],removed_offset_mm:old-left,added_clear_floor_mm2:area(floor.rings[0])-before,source_status:'owner_confirmed_no_step_working_coordinates',field_verified:false};
}
function reconcileLivingCornerJunctions(db){
 const r=db.records,face=id=>r.architecture.find(q=>q.id===id),wall=id=>r.walls.find(q=>q.id===id),B=id=>bounds(face(id).triangles.flat());
 const back=B('face-3437056'),side=B('face-3437072'),jamb=B('face-3438536'),room=B('face-3437215');
 const a=wall('wall-section-1'),b=wall('wall-section-12'),left=back[0],x=side[0],X=jamb[0],y=back[1],Y=room[3],front=jamb[1];
 assert(X>x&&Y>y&&y>front&&Math.abs(back[2]-x)<.01,'left cupboard physical returns');
 const rect=(x,y,X,Y)=>[[x,y],[X,y],[X,Y],[x,Y],[x,y]];
 // Snap the existing back wall's junction edge to the exact side face;
 // preserve the rest of the section, including the straightened room corner.
 b.rings=b.rings.map(q=>q.map(p=>Math.abs(p[0]-x)<.01&&p[1]>=y-.01&&p[1]<=Y+.01?[x,Math.abs(p[1]-y)<.01?y:Math.abs(p[1]-Y)<.01?Y:p[1]]:p));
 a.rings=[rect(x,front,X,Y)];
 a.source_refs=['face-3437072','face-3438536','face-3437215','face-3437056'];
 a.source_status='calculated_from_existing_left_cupboard_and_door_returns';
 const pier=wall('shared-exterior-3437783-pier-1');
 // The archive comparison fixture intentionally removes the shared exterior template.
 // In that mode retain the archive exterior return without manufacturing a pier.
 if(!pier){r.living_corner_junction_audit={left_cupboard:{x_mm:[x,X],y_mm:[y,Y],restored_section_mm2:(X-x)*(Y-y),source_refs:a.source_refs},north:{status:'shared_exterior_template_not_applied'},field_verified:false};return;}
 const ret=wall('wall-section-17'),end=B('face-3439408'),inner=B('face-3437175'),bal=B('face-3434656');
 const x0=inner[0],x1=end[2],y0=inner[1],endY=end[1];
 const far=r.uncertain_walls.find(q=>q.id==='wall-living-right-far'),farEnd=bounds(far.rings[0])[3];
 const pEnd=bounds(pier.rings[0])[3],pX=bounds(pier.rings[0])[2];
 assert(Math.abs(x0-pX)<.001&&Math.abs(x1-bal[0])<.001&&endY>farEnd&&pEnd>endY,'living-balcony facade junction');
 // Use the physical edge of the existing return cap as the shared
 // partition between the three touching sections; preserve their union.
 const [west,south,east]=bounds(far.rings[0]);
 const oldFar=[[west,south],[x1,south],[x1,farEnd],[west,y0],[west,south]];
 const cap=face('face-3439434'),cp=cap.triangles.flat(),capZ=cp[0][2],floorZ=pier.vertical_range_mm[0];
 assert(cp.every(p=>Math.abs(p[2]-capZ)<1e-8)&&west<x0&&Math.abs(east-x1)<1e-8,'north return cap geometry');
 const capChain=[...new Set(cp.map(p=>p[0]))].sort((a,b)=>a-b).map(x=>[x,Math.min(...cp.filter(p=>p[0]===x).map(p=>p[1]))]);
 assert(capChain[0][0]===x0&&Math.abs(capChain[0][1]-y0)<1e-8&&capChain.at(-1)[0]===x1&&Math.abs(capChain.at(-1)[1]-farEnd)<1e-8,'north return cap edge mismatch');
 const contactChain=[[west,y0],...capChain];
 ret.rings=[[...capChain,[x1,endY],[x0,endY],capChain[0]]];
 far.rings=[[[west,south],[x1,south],...contactChain.slice().reverse(),[west,south]]];
 const farMeta=db.meta.working.wall_sections.find(q=>q.id===far.id);
 if(farMeta)farMeta.section=far.rings[0].map(p=>p.slice());
 // The final strip of the old planar facade skin is a buried contact,
 // not an exposed wall finish. Retain the source outline and its upper
 // sloping band, and the full skin below the known common floor.
 const skin=face('face-3437159'),flat=skin.triangles.filter(t=>t.every(p=>Math.abs(p[1]-y0)<1e-8)),sp=flat.flat();
 const [sx,SX]=ext(sp,0),[sz,SZ]=ext(sp,2);
 assert(sx<west&&Math.abs(SX-x0)<1e-8&&sz<floorZ&&SZ>=capZ&&!skin.triangle_colors,'north facade contact skin');
 const flatArea=flat.reduce((a,[u,v,w])=>a+Math.abs((v[0]-u[0])*(w[2]-u[2])-(v[2]-u[2])*(w[0]-u[0]))/2,0),fullArea=(SX-sx)*(SZ-sz),contactArea=(x0-west)*(capZ-floorZ);
 assert(Math.min(Math.abs(flatArea-fullArea),Math.abs(flatArea-fullArea+contactArea))<1e-5,'north facade contact source is not rectangular');
 const quads=wardrobeContactRemainder(y0,sx,SX,sz,SZ,{y_mm:[west,x0],z_mm:[floorZ,capZ]},false).map(q=>q.map(p=>[p[1],p[0],p[2]]));
 skin.triangles=[...quads.flatMap(([a,b,c,d])=>[[a,b,c],[a,c,d]]),...skin.triangles.filter(t=>!flat.includes(t))];
 const northContact={original_far_ring:oldFar,contact_chain_xy:contactChain,contact_z_mm:[floorZ,capZ],cap_source_id:cap.id,skin_source_id:skin.id,skin_contact_area_mm2:contactArea};
 ret.source_refs=['face-3439408','face-3437175','face-3434656',pier.id,far.id];ret.source_status='calculated_from_exact_existing_balcony_return_faces';
 const id='living-north-facade-exposed-end',p=face('shared-exterior-3437783-outer'),z0=pier.vertical_range_mm[0],z1=pier.vertical_range_mm[1];
 r.architecture=r.architecture.filter(q=>q.id!==id);
 const A=[x0,endY,z0],B0=[x0,pEnd,z0],C=[x0,pEnd,z1],D=[x0,endY,z1];
 r.architecture.push({id,kind:'wall',triangles:[[A,B0,C],[A,C,D]],color:p.color,source_refs:ret.source_refs,source_status:ret.source_status,field_verified:false});
 for(const i of ['face-3437175','face-3439419'])face(i).render_suppressed_by=id;
 r.living_corner_junction_audit={left_cupboard:{x_mm:[x,X],y_mm:[y,Y],restored_section_mm2:(X-x)*(Y-y),source_refs:a.source_refs},north:{shared_x_mm:x0,balcony_return_end_y_mm:endY,facade_end_y_mm:pEnd,source_refs:ret.source_refs,north_contact:northContact},field_verified:false};
}
// Two touching provisional wardrobe wall volumes have one exposed boundary.
// Derive the L-shaped shell from the same section rectangles as the plan.
function reconcileWardrobeFarJunction(db){
 const r=db.records,wall=id=>r.uncertain_walls.find(q=>q.id===id),face=n=>r.architecture.find(q=>q.id==='wardrobe-working-face-'+n);
 const pier=wall('unverified-section-2'),cross=wall('unverified-section-3');
 const [x,y,X,Y]=bounds(pier.rings[0]),[a,b,A,B]=bounds(cross.rings[0]),[z0,z1]=pier.vertical_range_mm;
 const near=(p,q)=>Math.abs(p-q)<.00001;
 assert(near(x,a)&&near(Y,b)&&X>x&&A>X&&B>Y&&Y>y&&z1>z0&&cross.vertical_range_mm.every((v,i)=>near(v,pier.vertical_range_mm[i])),'wardrobe common far junction');
 const ring=[[x,y],[X,y],[X,Y],[A,Y],[A,B],[x,B]],refs=[pier.id,cross.id],ids=[49,50,55,56,57,52];
 const update=(n,triangles)=>{
  const q=face(n);assert(q,'wardrobe source face '+n);
  q.triangles=triangles;q.source_refs=refs;q.source_status='derived_from_common_provisional_wardrobe_wall_sections';q.field_verified=false;
  delete q.render_suppressed_by;
 };
 for(let i=0;i<ring.length;i++){
  const p=ring[i],q=ring[(i+1)%ring.length],u=[...p,z0],v=[...q,z0],w=[...q,z1],t=[...p,z1];
  update(ids[i],[[u,v,w],[u,w,t]]);
 }
 const closed=[...ring,ring[0]];
 update(53,triangulateFace([closed.map(p=>[...p,z1])],[0,0,1]));
 update(54,triangulateFace([closed.map(p=>[...p,z0])],[0,0,-1]));
 // 51 is wholly internal; 58/59/60 are replaced by the merged exterior
 // side and caps. Retain source records, not duplicate active surfaces.
 for(const n of [51,58,59,60])face(n).render_suppressed_by='wardrobe-working-face-55';
 r.wardrobe_far_junction_audit={source_refs:refs,footprint:closed,vertical_range_mm:[z0,z1],internal_contact_area_mm2:(X-x)*(z1-z0),field_verified:false};
}

function reconcileLivingRightWallSection(db){
 const r=db.records,id='wall-living-right-near',w=r.uncertain_walls.find(q=>q.id===id),face=r.architecture.find(q=>q.id===id+'-door-reference'),e=r.elevations.find(q=>q.id===id),meta=db.meta.working.wall_sections.find(q=>q.id===id);
 if(!w||!face||!e)return;
 const [x,y,X,Y]=bounds(face.triangles.flat()),old=bounds(w.rings[0]);
 assert(Math.abs(old[0]-x)<.01&&Math.abs(old[2]-X)<.01&&Math.abs(old[3]-Y)<.01&&Y>y,'right wall section/mesh agreement');
 w.rings=[[[x,y],[X,y],[X,Y],[x,Y],[x,y]]];w.dimensions.length_mm=Y-y;
 w.source_status='calculated_from_existing_wall_mesh_and_cupboard_return';
 if(meta){meta.section=w.rings[0];meta.source_status=w.source_status;}
 const H=e.geometry.height;e.geometry.width=Y-y;e.geometry.rings=[[[[0,0],[Y-y,0],[Y-y,H],[0,H]]]];
 // A reopened working section is not a new archival observation. Retain
 // the original source start only for the same already reconciled section.
 const previous=r.living_right_wall_section_audit;
 const sourceStart=previous?.mesh_ref===face.id&&previous.start_y_mm===old[1]&&previous.end_y_mm===old[3]&&Number.isFinite(previous.old_start_y_mm)?previous.old_start_y_mm:old[1];
 r.living_right_wall_section_audit={old_start_y_mm:sourceStart,start_y_mm:y,end_y_mm:Y,mesh_ref:face.id,field_verified:false};
}
// Keep the independent owner observation separate from the calculated geometry.
// A conflict with the provisional archive corner must remain visible, not be
// overwritten by a derived length or silently resolved by moving another room.
// Dimension endpoints follow the final physical geometry, not the archived
// section offsets. Keep the original values separately for diagnostics.

// Close the existing cupboard jamb skins to the confirmed common facade plane.
// The archived inner skins stopped 6 mm behind their own front return after
// alignment. Keep their existing height intervals, including any unknown gap.
function syncCupboardFrontReturns(db){
 const r=db.records,a=r.living_wardrobe_geometry_audit?.entry_cupboard;
 if(!a)return;
 const front=a.working_closed_frame_plane_y_mm,find=id=>r.architecture.find(q=>q.id===id);
 const groups=[
  {wall:'wall-section-3',cap:'entry-cupboard-left-front-return',side:['face-3439820','face-3438566'],inner:1},
  {wall:'wall-section-13',cap:'face-3437240',side:['face-3439793','face-3438572','face-3438596'],inner:0}
 ];
 const audit=[];
 for(const g of groups){
  const cap=find(g.cap),section=r.walls.find(q=>q.id===g.wall),faces=g.side.map(find);
  if(!cap||!section||faces.some(q=>!q?.triangles.length))continue;
  const cp=cap.triangles.flat(),xp=ext(cp,0),x=faces[0].triangles[0][0][0],oldX=xp[g.inner],sx=ext(section.rings.flat(),0)[g.inner];
  // Only reconcile coordinate transcription at an already existing edge.
  if(!cp.every(p=>Math.abs(p[1]-front)<1e-8)||Math.abs(oldX-x)>.01||Math.abs(sx-x)>.01)continue;
  const [z,Z]=ext(cp,2);
  if(!faces.every(f=>f.triangles.flat().every(p=>Math.abs(p[0]-x)<1e-8&&p[2]>=z-1e-8&&p[2]<=Z+1e-8)))continue;
  const previous=r.cupboard_front_return_audit?.find(q=>q.wall_id===g.wall&&q.cap_id===g.cap&&q.front_y_mm===front&&q.inner_x_mm===x);
  const intervals=[];
  for(const f of faces){
   const pts=f.triangles.flat(),[y,Y]=ext(pts,1),[lo,hi]=ext(pts,2);
   if(y<front-1e-8||Y<=front||!pts.every(p=>Math.abs(p[1]-y)<1e-8||Math.abs(p[1]-Y)<1e-8))continue;
   f.triangles=f.triangles.map(t=>t.map(p=>Math.abs(p[1]-y)<1e-8?[p[0],front,p[2]]:p));
   const history=previous?.intervals?.find(q=>q.face_id===f.id&&q.z_range_mm[0]===lo&&q.z_range_mm[1]===hi);
   const sourceY=y===front&&Number.isFinite(history?.previous_front_y_mm)&&history.previous_front_y_mm>=front?history.previous_front_y_mm:y;
   intervals.push({face_id:f.id,previous_front_y_mm:sourceY,z_range_mm:[lo,hi],restored_area_mm2:(sourceY-front)*(hi-lo)});
  }
  cap.triangles=cap.triangles.map(t=>t.map(p=>p[0]===oldX?[x,p[1],p[2]]:p));
  section.rings=section.rings.map(ring=>ring.map(p=>p[0]===sx?[x,p[1]]:p));
  if(g.inner===1&&a.side_wall_completion)a.side_wall_completion.inner_x_mm=x;
  const sourceX=sx===x&&Number.isFinite(previous?.previous_section_x_mm)&&Math.abs(previous.previous_section_x_mm-x)<=.01?previous.previous_section_x_mm:sx;
  audit.push({wall_id:g.wall,cap_id:g.cap,front_y_mm:front,inner_x_mm:x,previous_section_x_mm:sourceX,intervals,field_verified:false});
 }
 // One physical cap is already present in the existing hall masonry face.
 // Keep the derived record for provenance, not as a second active surface.
 const derived=find('entry-cupboard-left-front-return'),source=find('face-3439833');
 if(derived&&source&&!source.render_suppressed_by){
  const key=t=>t.map(p=>p.join(',')).sort().join(';');
  const A=derived.triangles.map(key),B=source.triangles.map(key);
  if(derived.kind===source.kind&&derived.color.join(',')===source.color.join(',')&&A.length&&A.every(k=>B.filter(q=>q===k).length===1)){
   derived.render_suppressed_by=source.id;derived.same_physical_surface_as=source.id;
   derived.source_refs=[...new Set([...(derived.source_refs||[]),source.id])];
  }else if(derived.same_physical_surface_as===source.id){
   delete derived.render_suppressed_by;delete derived.same_physical_surface_as;
  }
 }
 r.cupboard_front_return_audit=audit;
}

function syncFinalLivingDimensions(db){
 const r=db.records,l=r.rooms.find(q=>q.id===5),w=r.rooms.find(q=>q.id===9),f=r.floors.find(q=>q.id===l.geometry.floor_id);
 const [x0,,x1,north]=bounds(f.rings.flat()),z=w.working.anchor[2];
 const door=l.geometry.openings.find(q=>q.id==='living-entry'),op=door.working_detail.working_opening_bounds_mm;
 const wnd=l.geometry.openings.find(q=>q.id==='living-window').opening_bounds_world_mm;
 const near=r.uncertain_walls.find(q=>q.id==='wall-living-right-near'),far=r.uncertain_walls.find(q=>q.id==='wall-living-right-far'),n=bounds(near.rings[0]);
 const innerFar=far.rings.flat().filter(p=>Math.abs(p[0]-x1)<.01).map(p=>p[1]),farStart=Math.min(...innerFar),farEnd=Math.max(...innerFar);
 const set=(id,A,B,refs,label)=>{
  const d=r.measurements.find(q=>q.id===id);if(!d||d.observed_mm!=null)return;
  d.archive_dimension??={a:d.a.slice(),b:d.b.slice(),length_mm:d.length_mm,label:d.label};
  const length=Math.hypot(B[0]-A[0],B[1]-A[1]);
  Object.assign(d,{a:[...A,z],b:[...B,z],length_mm:length,calculated_mm:length,source_status:'calculated_unverified',source_refs:refs});
  if(label)d.label=label;
 };
 set(-9600,[x1,op[1]],[x1,north],['living-entry',f.id],'От фронтальной плоскости двери до оконной стены');
 const core=r.walls.find(q=>q.id==='wall-living-right-core');
 if(core){
  const [a,b,c,d]=bounds(core.rings.flat()),mid=(b+d)/2;
  set(-9601,[a,b],[a,d],[core.id]);
  set(-9602,[a,mid],[c,mid],[core.id]);
 }
 set(-9605,[x0,north],[x1,north],[f.id]);
 set(-9606,[op[0],op[4]],[op[0],north],['living-entry',f.id]);
 set(-9607,[x1,n[1]],[x1,n[3]],[near.id],'Длина ближнего участка общей стены');
 set(-9608,[x1,farStart],[x1,farEnd],[far.id],'Длина дальнего участка по стороне гостиной');
 set(-9610,[x0,north],[wnd[0],north],['living-window',f.id]);
 set(-9611,[wnd[0],north],[wnd[3],north],['living-window']);
 set(-9612,[wnd[3],north],[x1,north],['living-window',f.id]);
 set(-9613,[op[0],op[1]],[op[3],op[1]],['living-entry']);
 set(-9614,[op[0],op[1]],[op[0],op[4]],['living-entry']);
 const y=(op[4]+w.geometry.bounds[3])/2;
 set(-9615,[x0,y],[w.geometry.bounds[0],y],[f.id,'unverified-section-1','unverified-section-2']);
 // The old 181 mm archived opening is not the active section after the
 // common facade reconstruction. Use the same opening as the 3D model.
 const win=r.windows.find(q=>q.id===3437783);
 if(win?.working_section){
  const section=win.working_section,opening=l.geometry.openings.find(q=>q.id==='living-window');
  win.archive_opening_geometry??=JSON.parse(JSON.stringify(win.opening_geometry));
  win.opening_geometry=opening;
  win.section.archive_reconciliation_status??=win.section.reconciliation_status;
  win.section.reconciliation_status=section.source_status;
  set(-9616,[wnd[0],section.inside_plane_mm],[wnd[0],section.outside_plane_mm],['living-window',win.id],'Глубина оконного проёма (расчётная)');
 }
 // The far wall has different lengths on its two faces. This elevation is
 // explicitly the living-room side, not the longer balcony-side edge.
 const e=r.elevations.find(q=>q.id===far.id);
 const H=e.geometry.height,L=farEnd-farStart;
 e.geometry.width=L;e.geometry.rings=[[[[0,0],[L,0],[L,H],[0,H]]]];
 door.depth_mm=op[4]-op[1];
 w.geometry.display_bounds=w.geometry.bounds.slice();
 r.living_dimension_projection_audit={source_status:'calculated_from_final_geometry_not_field_measured',far_wall_living_side_mm:L,far_wall_other_side_mm:bounds(far.rings[0])[3]-bounds(far.rings[0])[1],door_opening_depth_mm:door.depth_mm,updated_ids:[-9600,...(core?[-9601,-9602]:[]),-9605,-9606,-9607,-9608,-9610,-9611,-9612,-9613,-9614,-9615,...(win?.working_section?[-9616]:[])]};
}
function auditLivingMeasuredDepth(db){
 const obs=db.survey.living_main_zone_depth;if(!obs)return;
 const r=db.records,w=r.rooms.find(q=>q.id===9),l=r.rooms.find(q=>q.id===5),floor=r.floors.find(q=>q.id===l.geometry.floor_id);
 const north=bounds(floor.rings.flat())[3],south=w.geometry.bounds[3],value=north-south;
 const d=r.measurements.find(q=>q.id===-9609),x=w.geometry.bounds[2],z=w.working.anchor[2];
 Object.assign(d,{a:[x,south,z],b:[x,north,z],observed_mm:obs.value_mm,calculated_mm:value,length_mm:value,residual_mm:value-obs.value_mm,source_status:Math.abs(value-obs.value_mm)<.5?'measured':'calculated_unverified'});
 r.living_measured_depth_audit={observation_id:obs.id,observed_mm:obs.value_mm,calculated_mm:value,residual_mm:value-obs.value_mm,window_wall_y_mm:north,wardrobe_end_y_mm:south,required_wardrobe_end_y_mm:north-obs.value_mm,required_reference_corner_y_mm:north-obs.value_mm-(db.survey.additional_surveys.find(q=>q.id==='wardrobe').wall_segment_observation?.value_mm??w.measurement.length_mm),current_reference_corner_y_mm:w.working.anchor[1],status:Math.abs(value-obs.value_mm)<.5?'agrees':'unresolved_constraint_conflict'};
}
// Independent physical datum: use the installed living-side cut casing, not the solved chain.
function auditWardrobePhotoDatum(db){
 const s=db.survey.additional_surveys.find(q=>q.id==='wardrobe'),photo=s?.length_reference?.photo_observation;
 if(!photo?.physical_reference_identified)return;
 const r=db.records,d=r.living_measured_depth_audit,side=r.architecture.find(q=>q.id==='face-3439785');
 const door=r.plan_features.find(q=>q.kind==='door_opening_symbol'&&q.entity_id==='living-entry'),wall=side.triangles.flat(),leaf=ext(door.closed_leaf,1);
 const items=door.casings.map(c=>{const pts=r.architecture.find(q=>q.id===c.entity_id).triangles.flat();return {id:c.entity_id,x:ext(pts,0),y:ext(pts,1),planX:ext(c.points,0),planY:ext(c.points,1)};}).filter(c=>c.x[0]>Math.max(...door.closed_leaf.map(p=>p[0]))&&c.y[0]>=leaf[1]-.01);
 assert(items.length===1,'Unique room-facing cut casing datum');
 const c=items[0],x=wall[0][0],y=c.y[1],gap=Math.abs(c.x[1]-x),target=s.wall_segment_observation?.value_mm??s.length_mm,res=d.wardrobe_end_y_mm-y-target;
 const planMatches=c.x.every((v,i)=>Math.abs(v-c.planX[i])<.01)&&c.y.every((v,i)=>Math.abs(v-c.planY[i])<.01);
 const [lo,hi]=ext(wall,1),onWall=c.y[0]>=lo-.01&&y<=hi+.01;
 r.wardrobe_photo_datum_audit={observation_id:photo.id,casing_id:c.id,wall_id:side.id,visible_corner_xy_mm:[x,y],casing_depth_interval_mm:c.y,edge_to_wall_gap_mm:gap,plan_matches_mesh:planMatches,edge_on_wall_return:onWall,required_corner_y_mm:d.required_reference_corner_y_mm,physical_wardrobe_length_mm:d.wardrobe_end_y_mm-y,observed_wardrobe_length_mm:target,measurement_scope:s.wall_segment_observation?'wall_segment_not_room_length':'legacy_reference',observed_wall_segment_mm:target,actual_wall_segment_mm:d.wardrobe_end_y_mm-y,measured_room_length_mm:null,physical_length_residual_mm:res,required_shift_mm:d.required_reference_corner_y_mm-y,closed_leaf_room_face_y_mm:leaf[1],status:Math.abs(res)<.01&&gap<.01&&planMatches&&onWall?'geometry_agrees_with_photo_datum':'unresolved_physical_datum_conflict',field_verified:false};
}
// HT-Z2-B01-03: compare owner measurements to the installed casing meshes, not a nominal door plane.
// HT-Z2-B01-11: retain the direct owner observation separately from both indirect chains.
function auditLivingDirectWindowToCasing(db){
 const r=db.records,o=db.survey.living_main_zone_depth.direct_window_to_casing_observation;
 if(!o)return;
 // Owner rejected the former window-to-casing interpretation, not the value.
 if(o.reference_status==='owner_rejected_window_to_casing_reference_other_wall_segment_unbound'){
  assert(o.source_status==='owner_measured'&&Number.isFinite(o.value_mm)&&o.value_mm>0&&o.scope==='segment_of_another_wall'&&o.reference===null&&o.wall_id===null&&o.endpoint_a===null&&o.endpoint_b===null,'Unbound owner wall segment provenance');
  r.living_direct_window_to_casing_audit={observation_id:o.id,observed_mm:o.value_mm,status:'unbound_other_wall_segment',source_ids:[],actual_mm:null,residual_mm:null,required_casing_y_mm:null,same_scope_as_other_chains:false,geometry_translation_authorized:false,field_verified:false};
  return;
 }
 const datum=r.wardrobe_photo_datum_audit,a=r.living_measured_casing_audit;
 assert(o.source_status==='owner_measured'&&Number.isFinite(o.value_mm)&&o.value_mm>0&&datum&&a?.office_installation_depth,'Direct living length sources');
 const pts=id=>r.architecture.find(q=>q.id===id).triangles.flat();
 const windowId='face-3437137',window=ext(pts(windowId),1)[0],casing=ext(pts(datum.casing_id),1)[1];
 const living=db.survey.living_main_zone_depth.value_mm,wardrobe=db.survey.additional_surveys.find(q=>q.id==='wardrobe').length_mm,source=db.survey.additional_surveys.find(q=>q.id==='wardrobe').length_reference.corridor_photo_observation;
 const office=db.survey.plan.length_mm+source.office_installation_depth_mm+source.office_to_living_corridor_casing_span_mm-source.casing_outer_to_outer_depth_mm;
 r.living_direct_window_to_casing_audit={observation_id:o.id,source_ids:[windowId,datum.casing_id],observed_mm:o.value_mm,actual_mm:window-casing,residual_mm:window-casing-o.value_mm,required_casing_y_mm:window-o.value_mm,conditional_wardrobe_chain_mm:living+wardrobe,conditional_office_chain_mm:office,wardrobe_chain_minus_direct_mm:living+wardrobe-o.value_mm,office_chain_minus_direct_mm:office-o.value_mm,required_wardrobe_remainder_mm:o.value_mm-living,geometry_translation_authorized:false,field_verified:false};
}
function auditLivingMeasuredCasingPlanes(db){
 const r=db.records,s=db.survey.additional_surveys.find(q=>q.id==='wardrobe'),o=s?.length_reference?.corridor_photo_observation;
 if(o?.measurement_observation?.source_status!=='owner_measured')return;
 const f=r.plan_features.find(q=>q.kind==='door_opening_symbol'&&q.entity_id==='living-entry');
 const get=id=>r.architecture.find(q=>q.id===id).triangles.flat();
 const nearId='living-entry-shared-frame-trim-room-right-edges',farId='living-entry-shared-frame-trim-hall-right-edges';
 const near=ext(get(nearId),1)[0],far=ext(get(farId),1)[1];
 const frame=r.photo_objects.find(q=>q.id===13101).parts.filter(q=>q[3]===35&&q[4]===26&&q[5]>400);
 assert(frame.length===12&&frame.every(q=>Math.abs(q[1]-frame[0][1])<.001),'Measured cupboard frame plane');
 const F=frame[0][1],A=o.casing_outer_to_outer_depth_mm,B=o.corridor_casing_to_cupboard_frame_signed_offset_mm;
 assert(Number.isFinite(A)&&A>0&&Number.isFinite(B),'Measured living casing planes');
 const planNear=ext(f.casings.find(q=>q.entity_id===nearId).points,1)[0],planFar=ext(f.casings.find(q=>q.entity_id===farId).points,1)[1];
 const required=r.living_measured_depth_audit.required_reference_corner_y_mm,targetNear=F-B,targetFar=targetNear+A;
 r.living_measured_casing_audit={observation_id:o.measurement_observation.id,source_ids:[nearId,farId,13101],near_y_mm:near,far_y_mm:far,cupboard_frame_y_mm:F,observed_depth_mm:A,actual_depth_mm:far-near,depth_residual_mm:far-near-A,observed_signed_offset_mm:B,actual_signed_offset_mm:F-near,offset_residual_mm:F-near-B,plan_matches_mesh:Math.abs(planNear-near)<.001&&Math.abs(planFar-far)<.001,required_near_y_mm:required-A,required_far_y_mm:required,target_near_from_cupboard_y_mm:targetNear,target_far_from_cupboard_y_mm:targetFar,remaining_chain_residual_mm:required-targetFar,field_verified:false};
 if(o.office_casing_span_observation?.source_status==='owner_measured'){
  const C=o.office_to_living_corridor_casing_span_mm,officeId='office-entry-shared-frame-trim-room-right-edges';
  const office=ext(get(officeId),1)[0],officeSymbol=r.plan_features.find(q=>q.kind==='door_opening_symbol'&&q.entity_id==='office-detail-door'),officePlan=ext(officeSymbol.casings.find(q=>q.entity_id===officeId).points,1)[0];
  const window=r.living_measured_depth_audit.window_wall_y_mm,officeInner=r.rooms.find(q=>q.id===4).working.anchor[1];
  assert(Number.isFinite(C)&&C>0&&office>near,'Measured office/living longitudinal casing span');
  r.living_measured_casing_audit.office_span={observation_id:o.office_casing_span_observation.id,source_id:officeId,office_near_y_mm:office,actual_span_mm:office-near,observed_span_mm:C,residual_mm:office-near-C,plan_matches_mesh:Math.abs(officePlan-office)<.001,required_office_casing_y_mm:required-A+C,office_world_anchor_residual_mm:office-(required-A+C),required_office_casing_to_common_window_mm:window-(required-A+C),office_inner_face_to_required_casing_mm:officeInner-(required-A+C),actual_office_inner_face_to_casing_mm:officeInner-office,required_living_casing_from_office_y_mm:office-C,field_verified:false};
  if(o.office_installation_depth_observation?.source_status==='owner_measured'){
   const observed=o.office_installation_depth_mm,room=r.rooms.find(q=>q.id===4),faceId='working-face-2';
   const faceY=ext(get(faceId),1);
   assert(Number.isFinite(observed)&&observed>0&&faceY[1]-faceY[0]<.001,'Measured office installation depth and planar finished wall');
   const inner=faceY[0],floor=r.floors.find(q=>q.id===room.geometry.floor_id);
   assert(Math.abs(officeInner-inner)<.001&&floor.rings.some(ring=>ring.some((p,i)=>i+1<ring.length&&Math.abs(p[1]-inner)<.001&&Math.abs(ring[i+1][1]-inner)<.001&&Math.abs(p[0]-ring[i+1][0])>1)),'Office physical finished wall must coincide with floor boundary');
   const targetOfficeCasing=required-A+C,requiredInner=targetOfficeCasing+observed;
   const hallJambY=ext(officeSymbol.jambs.flat(),1)[0],projection=hallJambY-office;
   // Measure the office from its own physical floor; a common facade is only a hypothesis.
   const officeFar=ext(floor.rings.flat(),1)[1],officeLength=officeFar-inner;
   const ownerLength=db.survey.plan.length_mm;
   assert(Number.isFinite(ownerLength)&&ownerLength>0&&officeLength>0,'Office longitudinal chain evidence');
   const requiredOfficeFar=requiredInner+ownerLength;
   const closure={office_floor_id:floor.id,living_floor_id:r.rooms.find(q=>q.id===5).geometry.floor_id,office_window_plane_y_mm:officeFar,living_window_plane_y_mm:window,actual_office_length_mm:officeLength,owner_working_length_mm:ownerLength,owner_length_status:db.survey.plan.length_status,actual_window_plane_offset_mm:officeFar-window,required_window_plane_offset_mm:requiredOfficeFar-window,window_plane_offset_residual_mm:officeFar-requiredOfficeFar,required_office_window_plane_y_mm:requiredOfficeFar,required_office_inner_if_window_fixed_y_mm:officeFar-ownerLength,common_facade_field_verified:false};
   const alignment=db.survey.office_living_facade_alignment;
   if(alignment?.source_status==='owner_confirmed_relative_alignment'){
    assert(alignment.offset_mm===0,'CORE-P53-Q01 confirmed relative facade alignment');
    const officeFace='office-envelope-far-pier-1',livingFace='face-3437137';
    const officePts=get(officeFace),livingPts=get(livingFace);
    const officePlane=ext(officePts,1)[0],livingPlane=ext(livingPts,1)[0];
    assert(ext(livingPts,1)[1]-livingPlane<.001,'Living window wall finished plane');
    closure.relative_alignment={observation_id:alignment.id,source_status:alignment.source_status,expected_offset_mm:alignment.offset_mm,actual_offset_mm:officePlane-livingPlane,residual_mm:officePlane-livingPlane-alignment.offset_mm,office_face_id:officeFace,living_face_id:livingFace,office_face_y_mm:officePlane,living_face_y_mm:livingPlane,office_floor_contact_residual_mm:officeFar-officePlane,living_floor_contact_residual_mm:window-livingPlane,absolute_world_coordinates_measured:false};
    closure.required_length_from_confirmed_relative_alignment_mm=window+alignment.offset_mm-requiredInner;
    closure.working_length_residual_mm=officeLength-closure.required_length_from_confirmed_relative_alignment_mm;
    closure.approximate_chain_residual_mm=ownerLength-closure.required_length_from_confirmed_relative_alignment_mm;
    closure.length_target_status='derived_from_owner_confirmed_alignment_and_linked_dimensions_not_direct_measurement';
    const side=db.survey.side_window;
    if(side.frame_width_observation?.source_status==='owner_confirmed_exact'){
     const components=[side.end_corner_to_window_mm,side.frame_width_mm,side.window_to_entrance_wall_mm];
     assert(side.frame_width_observation.value_mm===side.frame_width_mm,'Confirmed side-window width source mismatch');
     const chain=components.reduce((a,b)=>a+b,0);
     closure.confirmed_component_chain={observation_id:side.frame_width_observation.id,components_mm:components,total_mm:chain,required_common_datum_length_mm:closure.required_length_from_confirmed_relative_alignment_mm,residual_mm:chain-closure.required_length_from_confirmed_relative_alignment_mm,direct_room_length_measured:false,field_verified:false,status:'unresolved_reference_chain_conflict'};
     // B01: expose the unproved endpoint identity, not a new measured offset.
     // With a common far plane, side-near minus door-near equals the
     // conditional chain difference only IF casing and wardrobe datum coincide.
     const difference=closure.required_length_from_confirmed_relative_alignment_mm-chain;
     const authority=db.survey.plan.length_authority;
     if(authority?.source_status==='owner_directed_authoritative_length'){
      assert(authority.value_source==='survey.plan.length_mm','Office authoritative length source');
      const fixedNear=officeFar-ownerLength,fixedOfficeCasing=fixedNear-observed;
      const fixedLivingHallCasing=fixedOfficeCasing-C,fixedLivingRoomCasing=fixedLivingHallCasing+A;
      closure.owner_authoritative_length={
       observation_id:authority.id,target_mm:ownerLength,actual_mm:officeLength,
       residual_mm:officeLength-ownerLength,
       conditional_other_chain_mm:closure.required_length_from_confirmed_relative_alignment_mm,
       conditional_other_chain_is_length_target:false,
       fixed_office_finished_near_y_mm:fixedNear,
       candidate_office_casing_y_mm:fixedOfficeCasing,
       candidate_living_hall_casing_y_mm:fixedLivingHallCasing,
       candidate_living_room_casing_y_mm:fixedLivingRoomCasing,
       candidate_casing_minus_conditional_wardrobe_datum_mm:fixedLivingRoomCasing-required,
       candidate_coordinates_field_verified:false,
       geometry_translation_authorized:false
      };
      closure.length_target_status='owner_directed_authoritative_length_other_chain_diagnostic_only';
      // Independent opposite-wall measurement; do not overwrite the owner's 5248 mm source.
      const check=db.survey.plan.right_wall_check_2026_12_17;
      if(check?.baseboard_confirmation?.source_status==='owner_confirmed_common_profile_in_office'){
       const values=check.components_mm,projection=r.baseboard_standard.projection_mm;
       assert(values.length===2&&values.every(x=>Number.isFinite(x)&&x>0)&&Number.isFinite(projection)&&projection>=0&&check.baseboard_confirmation.end_count===2,'Office right-wall source components');
       const sideId='working-face-15',points=get(sideId),yr=ext(points,1);
       const end=y=>{const xs=ext(points.filter(p=>Math.abs(p[1]-y)<1e-8),0);assert(xs[1]-xs[0]<1e-8,'Office right-wall unique endpoint');return [xs[0],y];};
       const endpoints=yr.map(end),actual=Math.hypot(endpoints[1][0]-endpoints[0][0],endpoints[1][1]-endpoints[0][1]);
       const same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.001;
       assert(floor.rings.some(ring=>ring.some((p,i)=>i+1<ring.length&&((same(p,endpoints[0])&&same(ring[i+1],endpoints[1]))||(same(p,endpoints[1])&&same(ring[i+1],endpoints[0]))))),'Office right wall must meet physical floor edge');
       const clear=values.reduce((a,b)=>a+b,0),observed=clear+2*projection;
       closure.independent_right_wall_check={
        observation_id:check.id,source_ids:[sideId,floor.id,r.baseboard_standard.id],
        between_end_baseboards_mm:clear,common_baseboard_projection_mm:projection,
        observed_finished_wall_length_mm:observed,actual_finished_wall_length_mm:actual,
        residual_mm:actual-observed,owner_authoritative_length_mm:ownerLength,
        opposite_wall_observation_difference_mm:ownerLength-observed,
        actual_endpoints_xy_mm:endpoints,supersedes_authoritative_length:false,
        geometry_translation_authorized:false,field_verified:false
       };
       const dim=r.measurements.find(q=>q.id===-4);
       if(dim)Object.assign(dim,{observed_mm:observed,calculated_mm:actual,residual_mm:actual-observed,observation_id:check.id,source_status:'calculated'});
      }
     }
     closure.datum_resolution={
      id:'HT-Z2-B01-07',
      assumption:'wardrobe_reference_equals_living_room_casing_outer_plane_and_side_chain_uses_same_finished_end_planes',
      assumption_field_verified:false,
      conditional_length_difference_mm:difference,
      side_chain_near_minus_door_wall_if_shared_far_and_casing_datum_mm:difference,
      casing_minus_wardrobe_datum_if_side_chain_same_end_planes_mm:difference,
      actual_side_chain_near_minus_door_wall_mm:null,
      actual_side_chain_far_minus_door_wall_mm:null,
      actual_casing_minus_wardrobe_datum_mm:null,
      geometry_translation_authorized:false,
      source_observation_ids:[s.length_reference.photo_observation.id,o.measurement_observation.id,o.office_casing_span_observation.id,o.office_installation_depth_observation.id,alignment.id,side.frame_width_observation.id],
      status:authority?.source_status==='owner_directed_authoritative_length'?'owner_length_confirmed_reference_chain_unresolved':Math.abs(difference)<1e-6?'conditional_chain_closes_endpoints_unverified':'owner_advice_required_on_physical_endpoint_identity'
     };
     const nearCheck=db.survey.plan.near_wall_alignment_2026_12_17;
     if(nearCheck?.source_status==='owner_confirmed_relative_alignment'){
      assert(Number.isFinite(nearCheck.offset_mm),'Office side-chain near datum observation');
      const pierId='office-envelope-left-pier-0',pier=get(pierId),sideNear=ext(pier,1)[0],sideX=ext(pier,0)[1];
      assert(floor.rings.some(ring=>ring.some(v=>Math.abs(v[0]-sideX)<.001&&Math.abs(v[1]-sideNear)<.001)),'Side-window near corner contacts actual office floor');
      const b=closure.datum_resolution;
      b.actual_side_chain_near_minus_door_wall_mm=nearCheck.offset_mm;
      b.source_observation_ids.push(nearCheck.id);
      b.near_wall_alignment={observation_id:nearCheck.id,source_ids:[pierId,faceId,floor.id],observed_mm:nearCheck.offset_mm,actual_mesh_mm:sideNear-inner,residual_mm:sideNear-inner-nearCheck.offset_mm,field_verified:false};
      // With the fixed office length and common window planes, the remaining signed
      // casing/wardrobe residual is conditional on the two living-length endpoints
      // sharing a plane. Do not assign it to a physical step or move geometry.
      b.remaining_casing_minus_wardrobe_datum_if_far_and_living_joint_shared_mm=difference-nearCheck.offset_mm;
      const joint=db.survey.living_main_zone_depth.shared_wardrobe_end_plane_observation;
      if(joint?.source_status==='owner_confirmed_same_physical_plane'){
       assert(joint.offset_mm===0,'Owner confirmed same wardrobe end plane');
       b.shared_wardrobe_end_plane_observation_id=joint.id;
       b.source_observation_ids.push(joint.id);
       b.confirmed_living_plus_wardrobe_mm=db.survey.living_main_zone_depth.value_mm+(s.wall_segment_observation?.value_mm??s.length_mm);
       b.office_to_living_chain_mm=ownerLength+observed+C-A;
       b.common_end_chain_difference_mm=b.confirmed_living_plus_wardrobe_mm-b.office_to_living_chain_mm;
       b.common_end_chain_status=s.wall_segment_observation?'owner_confirmed_distinct_scopes_arithmetic_difference_not_geometry_residual':'common_wardrobe_endpoint_confirmed_other_physical_references_not_reconciled';
      }
     }
    }
   }
   r.living_measured_casing_audit.office_installation_depth={observation_id:o.office_installation_depth_observation.id,source_ids:[officeId,faceId,floor.id],observed_mm:observed,actual_mm:inner-office,residual_mm:inner-office-observed,points_xy_mm:[[ext(get(officeId),0)[1],office],[ext(get(officeId),0)[1],inner]],actual_inner_wall_y_mm:inner,actual_corridor_casing_y_mm:office,actual_corridor_jamb_face_y_mm:hallJambY,working_casing_projection_mm:projection,required_casing_if_inner_fixed_y_mm:inner-observed,required_casing_displacement_if_inner_fixed_mm:inner-observed-office,required_finished_wall_if_casing_fixed_y_mm:office+observed,required_finished_wall_if_joint_chain_y_mm:requiredInner,required_office_length_if_common_facade_mm:window-requiredInner,working_office_length_mm:officeLength,conditional_length_delta_mm:window-requiredInner-officeLength,longitudinal_closure:closure,required_living_casing_y_mm:required-A,required_office_casing_y_mm:targetOfficeCasing,world_anchor_status:'conditional_common_facade_and_wardrobe_datum_not_field_verified',field_verified:false};
  }
 }
}
function anchorWardrobeToLivingCorner(db){
 const r=db.records,wardrobe=r.rooms.find(q=>q.id===9),living=r.rooms.find(q=>q.id===5);
 const survey=db.survey.additional_surveys.find(q=>q.id==='wardrobe'),reference=survey?.length_reference;
 if(reference?.kind!=='living_room_interior_corner_left_of_door')return;
 const findFace=id=>r.architecture.find(q=>q.id===id);
 const side=findFace('face-3439785');
 // The back of the built-in cupboard is a material boundary, not the
 // owner-identified dimension datum. Solve the measured longitudinal chain
 // against the common facade while preserving the separately measured cupboard.
 const [cornerX,sideFront, ,cupboardBack]=bounds(side.triangles.flat());
 const depth=db.survey.living_main_zone_depth,office=r.rooms.find(q=>q.id===4)?.working?.exterior;
 const north=office?office.outer_end_y_mm-office.end_thickness_mm:null;
 const origin=depth&&Number.isFinite(north)?north-depth.value_mm-survey.length_mm:cupboardBack;
 assert(origin>=sideFront-.01&&origin<=cupboardBack+.01,'solved wardrobe dimension datum outside existing side return');
 const w=wardrobe.working,[x,oldOrigin,z]=w.anchor,far=origin+survey.length_mm;
 const oldFar=wardrobe.geometry.bounds[3],newJamb=far-survey.external_wall_to_opening_mm-survey.opening_width_mm;
 const oldNearPier=Math.min(...r.uncertain_walls.find(q=>q.id==='unverified-section-1').rings[0].map(p=>p[1]));
 assert(origin<newJamb&&newJamb<far&&Math.abs(cornerX-x)<10,'wardrobe anchor at living-room doorway corner');
 const delta=far-oldFar,move=(p,dy)=>[p[0],p[1]+dy,...p.slice(2)];
 const otherJamb=newJamb+survey.opening_width_mm;
 const jambs=r.segments.filter(q=>q.id===-9101).sort((a,b)=>a.a[1]-b.a[1]);
 const oldJambs=[jambs[0].b[1],jambs[1].a[1]];
 const measuredY=y=>Math.abs(y-oldOrigin)<.01?origin:
  Math.abs(y-oldJambs[0])<.01?newJamb:Math.abs(y-oldJambs[1])<.01?otherJamb:y+delta;
 const measuredPoint=p=>[p[0],measuredY(p[1]),...p.slice(2)];
 const nearPier=newJamb-origin;
 Object.assign(wardrobe.measurement,{
  length_mm:survey.length_mm,opening_width_mm:survey.opening_width_mm,
  external_wall_to_opening_mm:survey.external_wall_to_opening_mm,
  opening_offset_from_upper_outer_wall_mm:survey.external_wall_to_opening_mm,
  opposite_outer_wall_to_opening_mm:survey.external_wall_to_opening_mm,
  lower_pier_calculated_mm:nearPier,door_wall_to_opening_mm:survey.door_wall_to_opening_mm
 });
 const dimensionTargets=[[-9200,survey.width_mm],[-9201,survey.length_mm],[-9202,survey.external_wall_to_opening_mm],[-9203,survey.opening_width_mm],[-9204,survey.door_wall_to_opening_mm]];
 for(const [id,target] of dimensionTargets){
  const q=r.measurements.find(q=>q.id===id);
  q.a=measuredPoint(q.a);q.b=measuredPoint(q.b);
  const length=Math.hypot(q.b[0]-q.a[0],q.b[1]-q.a[1]);
  q.length_mm=q.calculated_mm=Math.round(length*1e6)/1e6;
  q.observed_mm=target;
  q.residual_mm=q.calculated_mm-target;
  if(id===-9200)q.offset_mm=250;
  if(id===-9201){
   if(survey.wall_segment_observation){q.label='Длина';q.observed_mm=null;q.residual_mm=null;q.source_status='calculated_unverified';q.reference_scope='working_wardrobe_envelope_not_measured_wall_segment';}
   q.a[0]=cornerX;
   q.b[0]=cornerX;
   q.offset_mm=650;
  }
  if(id===-9201||id===-9204)q.reference_source_ref=side.id;
  if(id===-9204)q.label='От внутреннего угла гостиной до прохода';
 }
 for(const q of r.segments.filter(q=>q.id<=-9101&&q.id>=-9104)){
  q.a=measuredPoint(q.a);q.b=measuredPoint(q.b);
  q.length=Math.hypot(q.b[0]-q.a[0],q.b[1]-q.a[1]);
 }
 const partitionPoint=p=>Math.abs(p[1]-oldNearPier)<.01?p:measuredPoint(p);
 for(const q of r.uncertain_walls.filter(q=>['unverified-section-1','unverified-section-2','unverified-section-3'].includes(q.id))){
  q.rings=q.rings.map(ring=>ring.map(partitionPoint));
  const [,y0, ,y1]=bounds(q.rings[0]);
  q.dimensions.length_mm=q.id==='unverified-section-3'?survey.width_mm:y1-y0;
 }
 for(const q of r.architecture.filter(q=>/^wardrobe-working-face-(4[3-9]|5[0-9]|60)$/.test(q.id)||q.id==='wardrobe-existing-right-wall-upper-face')){
  q.triangles=q.triangles.map(tr=>tr.map(partitionPoint));
 }
 const a=r.living_wardrobe_geometry_audit,finish=a.entry_cupboard.wardrobe_finish_plane_y_mm;
 const wardPoint=p=>Math.abs(p[1]-finish)<.01?p:measuredPoint(p);
 const livingPoint=p=>Math.abs(p[1]-oldFar)<.01?move(p,delta):p;
 for(const [room,transform] of [[wardrobe,wardPoint],[living,livingPoint]]){
  const suffix='room-'+room.id,f=r.floors.find(q=>q.id===room.geometry.floor_id);
  f.rings=f.rings.map(ring=>ring.map(transform));
  for(const [kind,normal] of [['floor',1],['ceiling',-1]]){
   const face=findFace(kind+'-'+suffix),height=face.triangles[0][0][2];
   face.triangles=triangulateFace(f.rings.map(ring=>ring.map(p=>[...p,height])),[0,0,normal]);
  }
 }
 const farCabinet=r.photo_objects.find(q=>q.id===15002),nearCabinet=r.photo_objects.find(q=>q.id===15003);
 farCabinet.parts=farCabinet.parts.map(p=>move(p,delta));
 farCabinet.plan_rings=farCabinet.plan_rings.map(ring=>ring.map(p=>move(p,delta)));
 farCabinet.preview_bounds=farCabinet.preview_bounds.map(p=>move(p,delta));
 const cabinet=wardrobe.geometry.cabinet_reconstruction;
 const gap=farCabinet.plan_rings[0][0][1]-nearCabinet.plan_rings[0][2][1];
 cabinet.clearance_between_units_mm=gap;
 cabinet.clearance_between_cabinet_projections_mm+=delta;
 cabinet.working_recess_mm=[newJamb-nearCabinet.plan_rings[0][2][1],farCabinet.plan_rings[0][0][1]-otherJamb];
 cabinet.clearance_between_units_status='calculated_from_final_cabinet_footprints';
 cabinet.entry_clear_between_cabinet_bodies_mm=Math.min(survey.opening_width_mm,gap);
 cabinet.entry_alignment_status='calculated_from_final_jambs_and_cabinet_footprints_not_field_verified';
 cabinet.internal_length_model_mm=farCabinet.plan_rings[0][2][1]-finish;
 cabinet.internal_length_shortfall_to_strict_lower_bound_mm=Math.max(0,cabinet.owner_entry_constraint.minimum_internal_length_exclusive_mm-cabinet.internal_length_model_mm);
 a.wardrobe_cabinets=JSON.parse(JSON.stringify(cabinet));
 wardrobe.geometry.bounds=[x,origin,x+survey.width_mm,far];
 wardrobe.geometry.area_m2=w.area_m2=survey.width_mm*survey.length_mm/1e6;
 w.anchor=[x,origin,z];
 w.contour=[[x,origin],[x+survey.width_mm,origin],[x+survey.width_mm,far],[x,far]];
 w.clear_floor_contour=r.floors.find(q=>q.id===wardrobe.geometry.floor_id).rings[0].slice(0,-1);
 w.assumptions.anchor_reference=depth?'solved_owner_depth_chain_provisional_corner_on_cupboard_side':'living_room_left_interior_corner_at_cupboard_side_return';
 // Preserve the actual pre-solve source datum on reopening a derived DB.
 const prior=w.anchor_reconciliation,anchorStatus=depth?'solved_from_two_owner_lengths_absolute_corner_unverified':'owner_confirmed_reference_working_world_coordinate';
 const sourceOrigin=prior?.source_ref===side.id&&prior.status===anchorStatus&&Math.abs(prior.corrected_y_mm-oldOrigin)<1e-6?prior.previous_y_mm:oldOrigin;
 w.anchor_reconciliation={previous_y_mm:sourceOrigin,corrected_y_mm:origin,shift_y_mm:origin-sourceOrigin,source_ref:side.id,status:anchorStatus};
 const left=r.elevations.find(q=>q.id==='wardrobe-left'),right=r.elevations.find(q=>q.id==='wardrobe-right');
 const elevation=(a,b)=>[[[a,0],[b,0],[b,survey.height_mm],[a,survey.height_mm]]];
 // The dimension datum is not the start of the actual new partition.
 const physicalNearStart=bounds(r.uncertain_walls.find(q=>q.id==='unverified-section-1').rings[0])[1];
 left.geometry.rings=[elevation(physicalNearStart-origin,newJamb-origin),elevation(otherJamb-origin,survey.length_mm)];
 left.geometry.dimension_datum_offset_to_physical_pier_mm=physicalNearStart-origin;
 left.geometry.width=right.geometry.width=survey.length_mm;
 right.geometry.rings=[elevation(0,survey.length_mm)];
 const sofa=r.photo_objects.find(q=>q.id===15006&&q.status==='planned_not_delivered');
 if(sofa?.preview_bounds[0][1]<=far){
  const shift=far+1-sofa.preview_bounds[0][1];
  sofa.parts=sofa.parts.map(p=>move(p,shift));
  sofa.preview_bounds=sofa.preview_bounds.map(p=>move(p,shift));
  sofa.plan_rings=sofa.plan_rings?.map(ring=>ring.map(p=>move(p,shift)));
 }
 const lighting=r.lighting;
 if(lighting?.room_id===living.id&&Math.abs(delta)>.001){
  const [,south, ,north]=lighting.current_geometry_reference.main_zone_bounds_mm;
  const remapY=y=>mix(far,north,(y-south)/(north-south));
  const mapPoint=p=>[p[0],remapY(p[1]),...p.slice(2)];
  const mapFace=f=>({...f,pts:f.pts.map(mapPoint)});
  const mapFixture=f=>({...f,y:remapY(f.y),target_mm:f.target_mm?.length?mapPoint(f.target_mm):f.target_mm});
  lighting.region=lighting.region.map(mapPoint);
  lighting.ceiling=lighting.ceiling.map(mapFace);
  lighting.feed_estimate=mapPoint(lighting.feed_estimate);
  lighting.current_geometry_reference.main_zone_bounds_mm[1]=far;
  for(const d of Object.values(lighting.designs)){
   d.segments=d.segments.map(segment=>segment.map(mapPoint));
   d.surfaces=d.surfaces.map(mapFace);
   d.fixtures=d.fixtures.map(mapFixture);
   d.total_length_mm=d.segments.reduce((sum,[a,b])=>sum+Math.hypot(b[0]-a[0],b[1]-a[1]),0);
  }
  lighting.supplementary_surfaces=lighting.supplementary_surfaces.map(mapFace);
  lighting.supplementary_fixtures=lighting.supplementary_fixtures.map(mapFixture);
 }
 a.wardrobe_length_reference={kind:reference.kind,corner_world_xy_mm:[cornerX,origin],source_ref:side.id,field_verified:false,physical_corner_verified:false,source_status:depth?'solved_from_two_owner_lengths_not_archive_cupboard_back':'archive_cupboard_back',cupboard_back_y_mm:cupboardBack,reference_to_cupboard_back_mm:cupboardBack-origin,source_observation_ids:[depth?.id,survey.id].filter(Boolean)};
}

function reconcileEntryFloor(db){
 const r=db.records,room=r.rooms.find(q=>q.id===3),survey=room?.measurement?.upper_entrance_recess;
 if(!survey||!String(survey.geometry_status).startsWith('local_wall_and_floor_contours_reconciled'))return;
 const f=r.floors.find(q=>q.id===room.geometry?.floor_id),face=r.architecture.find(q=>q.id==='face-'+f?.id);
 if(!f?.rings?.length||!face?.triangles?.length)return;
 const z=face.triangles[0][0][2],triangles=triangulateFace(f.rings.map(ring=>ring.map(p=>[p[0],p[1],z])),[0,0,1]);
 assert(triangles.length>0,'entrance floor triangulation');
 face.triangles=triangles;face.source_status=f.source_status;face.field_verified=false;
}
// Detailed bathroom door from the existing canonical opening and a photo-sampled material profile.
// Every moving face uses the same hinge group. Source image stays private.
function reconstructBathroomDoor(db){
 const r=db.records,o=r.objects.find(q=>q.id===63),p=o?.photo_review?.surface_profile;
 const room=r.rooms.find(q=>q.id===2),opening=room?.geometry?.openings?.find(q=>q.kind==='door'&&q.side==='entrance'),s=opening?.swing;
 if(!p||!s)return;
 const prefix='bath-door-photo-',hinge=s.hinge_world_xy_mm,free=s.free_edge_closed_world_xy_mm,W=Math.hypot(hinge[0]-free[0],hinge[1]-free[1]),m=p.working_estimates_mm,k=p.proportions;
 const z0=room.geometry.ceiling.world_z_mm-room.geometry.ceiling.height_mm,Z=z0+m.clearance_bottom,H=opening.top_mm-m.clearance_bottom-m.head_clearance,t=m.leaf_thickness;
 if(!(W>600&&H>1800&&Math.abs(hinge[0]-free[0])<.1&&hinge[1]>free[1]))throw Error('Bathroom photo door geometry');
 r.architecture=r.architecture.filter(a=>!a.id.startsWith(prefix));
 const put=(id,kind,color,triangles)=>r.architecture.push({id:prefix+id,room_id:2,parent_opening_id:'bathroom-door-63',kind,color,triangles,source_status:'photo_proportions_archive_opening_not_measured',source_refs:[p.source],field_verified:false,render_only:true});
 const xyz=(x,u,z)=>[hinge[0]+x,hinge[1]-u,Z+z];
 function quad(a,b,c,d){return [[a,b,c],[a,c,d]]}
 function box(id,x0,x1,u0,u1,z1,z2,mat,kind='door'){
  const pts=[[x0,u0,z1],[x0,u1,z1],[x0,u1,z2],[x0,u0,z2],[x1,u0,z1],[x1,u1,z1],[x1,u1,z2],[x1,u0,z2]].map(a=>xyz(...a));
  const color=Array.isArray(mat)?mat:[...p.samples[mat].rgb,255];
  const sides=[[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]];
  let ts=sides.flatMap(a=>quad(...a.map(i=>pts[i])));
  if(Array.isArray(mat)){ts.push(...quad(pts[0],pts[1],pts[2],pts[3]),...quad(pts[4],pts[7],pts[6],pts[5]));put(id,kind,color,ts);return}
  put(id+'-edges',kind,color,ts);
  const sample=p.samples[mat],[nx,ny]=p.grid_size,buckets=new Map();
  assert(sample.grid.length===nx*ny,'bathroom door texture sample dimensions');
  for(const x of [x0,x1])for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
   const u=u0+(u1-u0)*i/nx,v=u0+(u1-u0)*(i+1)/nx,a=z1+(z2-z1)*j/ny,b=z1+(z2-z1)*(j+1)/ny;
   const shift=(parseInt(sample.grid[(ny-1-j)*nx+i],16)-7)*1.3,key=String(shift);
   if(!buckets.has(key))buckets.set(key,[]);
   buckets.get(key).push(...quad(xyz(x,u,a),xyz(x,v,a),xyz(x,v,b),xyz(x,u,b)));
  }
  let n=0;for(const [shift,tris] of buckets)put(id+'-texture-'+n++,kind,[...sample.rgb.map(v=>Math.max(0,Math.min(255,Math.round(v+Number(shift))))),255],tris);
 }
 const A=k.hinge_stile*W,B=(1-k.handle_stile)*W,G=B-k.glass_width*W,C=G-k.glass_stile*W,L=k.bottom_rail*H,U=(1-k.top_rail)*H,M=k.middle_rail_bottom*H,N=k.middle_rail_top*H;
 const leaf=(id,u0,u1,a,b,material='panel',x0=0,x1=t)=>box('leaf-'+id,x0,x1,u0,u1,a,b,material);
 leaf('hinge-stile',0,A,0,H,'stile');leaf('handle-stile',B,W,0,H,'stile');
 leaf('bottom-rail',A,B,0,L);leaf('middle-rail',A,B,M,N);leaf('top-rail',A,B,U,H);
 for(const [name,lo,hi,count] of [['lower',L,M,3],['upper',N,U,4]]){
  leaf(name+'-glass-stile',C,G,lo,hi,'stile');
  for(let i=0;i<count;i++){const a=lo+(hi-lo)*i/count,b=lo+(hi-lo)*(i+1)/count;leaf(name+'-panel-'+i,A,C,a+(i?1:0),b-(i<count-1?1:0),'panel',2,t-2);if(i<count-1)box('leaf-'+name+'-joint-'+i,4,t-4,A,C,b-1,b+1,[63,49,39,255]);}
  box('leaf-'+name+'-glazing',t/2-2,t/2+2,G,B,lo,hi,[198,196,186,180],'glass');
 }
 const zHandle=Math.min(H-80,m.handle_height),uHandle=W-42,metal=[151,149,140,255];
 for(const [side,x] of [['bath',-1],['hall',t+1]]){
  const sign=side==='bath'?-1:1,span=(a,b)=>[Math.min(a,b),Math.max(a,b)];
  box('leaf-'+side+'-handle-plate',...span(x,x+sign*5),uHandle-22,uHandle+22,zHandle-22,zHandle+22,metal);
  box('leaf-'+side+'-handle-post',...span(x,x+sign*m.handle_projection),uHandle-7,uHandle+7,zHandle-7,zHandle+7,metal);
  box('leaf-'+side+'-handle-lever',...span(x+sign*(m.handle_projection-10),x+sign*m.handle_projection),uHandle-105,uHandle+7,zHandle-7,zHandle+7,metal);
  box('leaf-'+side+'-lock',...span(x,x+sign*5),uHandle-19,uHandle+19,zHandle-80,zHandle-42,metal);
 }
 const depth=o.max[0]-hinge[0],j=24,trim=m.trim_width,head=opening.top_mm-m.clearance_bottom;
 box('frame-left',0,depth,-j,0,-m.clearance_bottom,head,'stile','frame');
 box('frame-right',0,depth,W,W+j,-m.clearance_bottom,head,'stile','frame');
 box('frame-head',0,depth,0,W,head,head+j,'panel','frame');
 for(const [name,x0,x1] of [['bath',-m.trim_projection,0],['hall',depth,depth+m.trim_projection]]){
  box('trim-'+name+'-left',x0,x1,-trim,0,-m.clearance_bottom,head+trim,'trim','trim');
  box('trim-'+name+'-right',x0,x1,W,W+trim,-m.clearance_bottom,head+trim,'trim','trim');
  box('trim-'+name+'-head',x0,x1,0,W,head,head+trim,'panel','trim');
 }
 o.photo_review.reconstruction={source_status:'photo_estimate',geometry_prefix:prefix,leaf_width_mm:W,leaf_height_mm:H,hinge_world_xy_mm:hinge,base_angle_deg:0};
}
// Source-derived living door appearance. Canonical opening, swing and leaf bounds are unchanged.
function reconstructLivingDoor(db){
 const r=db.records,room=r.rooms.find(q=>q.id===5),d=room?.geometry?.openings?.find(q=>q.id==='living-entry')?.working_detail,p=d?.photo_surface_profile;
 if(!p)return;
 const arc=r.plan_features.find(q=>q.entity_id==='living-entry'&&q.kind==='door_swing'),h=arc?.points?.[0],end=arc?.points?.[2],b=d.working_leaf_closed_bounds_mm;
 if(!h||!end||!b)throw Error('Missing living door canonical geometry');
 const W=arc.radius_mm,H=b[5]-b[2],Z=b[2],t=b[4]-b[1],u=[(end[0]-h[0])/W,(end[1]-h[1])/W],n=[u[1],-u[0]],k=p.proportions,pre='living-entry-detail-leaf-';
 const xyz=(x,y,z)=>[h[0]+x*u[0]+y*n[0],h[1]+x*u[1]+y*n[1],Z+z];
 r.architecture=r.architecture.filter(a=>!a.id.startsWith(pre)&&a.id!=='living-entry-detail-glazing');
 const ids=[];
 function put(id,kind,color,triangles){const key=pre+id;ids.push(key);r.architecture.push({id:key,room_id:5,kind,color,triangles,source_status:'photo_proportions_archive_dimensions_not_measured',source_refs:[3438536,3438159],field_verified:false,render_only:true});}
 const quad=(a,b,c,d)=>[[a,b,c],[a,c,d]];
 function box(id,x0,x1,z0,z1,y0,y1,mat,kind='frame'){
  const q=[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]].map(a=>xyz(...a));
  const color=Array.isArray(mat)?mat:[...p.samples[mat].rgb,255],edges=[[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]].flatMap(v=>quad(...v.map(i=>q[i])));
  if(Array.isArray(mat)){put(id,kind,color,[...edges,...quad(q[0],q[1],q[2],q[3]),...quad(q[4],q[7],q[6],q[5])]);return}
  put(id+'-edges',kind,color,edges);const sample=p.samples[mat], [nx,ny]=p.grid_size,groups=new Map();
  for(const y of [y0,y1])for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
   const a=x0+(x1-x0)*i/nx,b=x0+(x1-x0)*(i+1)/nx,c=z0+(z1-z0)*j/ny,e=z0+(z1-z0)*(j+1)/ny;
   const shade=(parseInt(sample.grid[(ny-1-j)*nx+i],16)-7)*1.3;
   if(!groups.has(shade))groups.set(shade,[]);groups.get(shade).push(...quad(xyz(a,y,c),xyz(b,y,c),xyz(b,y,e),xyz(a,y,e)));
  }
  let index=0;for(const [shade,triangles] of groups)put(id+'-texture-'+index++,kind,[...sample.rgb.map(x=>Math.max(0,Math.min(255,Math.round(x+shade)))),255],triangles);
 }
 const A=k.hinge_stile*W,B=(1-k.handle_stile)*W,G=B-k.glazing_width*W,C=G-k.glazing_stile*W,L=k.bottom_rail*H,U=(1-k.top_rail)*H,M=k.middle_bottom*H,N=k.middle_top*H;
 const leaf=(id,x0,x1,z0,z1,mat='panel',y0=-t/2,y1=t/2)=>box(id,x0,x1,z0,z1,y0,y1,mat);
 leaf('hinge-stile',0,A,0,H,'stile');leaf('handle-stile',B,W,0,H,'stile');
 leaf('bottom-rail',A,B,0,L);leaf('middle-rail',A,B,M,N);leaf('top-rail',A,B,U,H);
 for(const [name,lo,hi,count] of [['lower',L,M,k.lower_panels],['upper',N,U,k.upper_panels]]){
  leaf(name+'-glass-stile',C,G,lo,hi,'stile');
  for(let i=0;i<count;i++){const a=lo+(hi-lo)*i/count,b=lo+(hi-lo)*(i+1)/count;leaf(name+'-panel-'+i,A,C,a+(i?1:0),b-(i<count-1?1:0),'panel',-t/2+2,t/2-2);if(i<count-1)box(name+'-joint-'+i,A,C,b-1,b+1,-t/2+4,t/2-4,[136,119,105,255]);}
  box(name+'-glazing',G,B,lo,hi,-2,2,[218,214,205,185],'glass');
 }
 const z=Math.min(H-80,p.estimated_hardware_mm.handle_height),x=W-50,metal=[151,145,132,255],projection=p.estimated_hardware_mm.projection;
 for(const side of [-1,1]){const y=side*t/2,range=(a,b)=>[Math.min(a,b),Math.max(a,b)],label=side<0?'room':'hall';
  box(label+'-handle-plate',x-24,x+24,z-23,z+23,...range(y,y+side*5),metal);
  box(label+'-handle-post',x-7,x+7,z-7,z+7,...range(y,y+side*projection),metal);
  box(label+'-handle-lever',x-105,x+7,z-7,z+7,...range(y+side*(projection-10),y+side*projection),metal);
 }
 const frameIds=r.architecture.filter(a=>/^living-entry-detail-(jamb-|head$)/.test(a.id));for(const a of frameIds){a.color=[...p.samples.stile.rgb,255];a.source_status='photo_finish_archive_frame_geometry_not_measured';}
 d.element_ids=[...frameIds.map(a=>a.id),...ids];
 d.working_glazing_width_mm=B-G;d.working_glazing_count=2;
}
// Bedroom door: original private photo provides materials and proportions; source CAD faces provide the opening.
function sharedInteriorDoorProfile(db){
 const r=db.records,bed=db.survey.photo_surveys.find(x=>x.room_id===1)?.door_photo_profile,ref=r.rooms.find(q=>q.id===(r.interior_door_standard?.appearance_reference_room_id??5))?.geometry?.openings?.find(q=>q.id==='living-entry')?.working_detail?.photo_surface_profile;
 if(!bed||!ref)return null;
 // Owner confirmed all interior room doors are the same product. Keep raw photo observations unchanged.
 // The brighter living-room photo is a provisional colour reference, not a calibrated measurement.
 const cp=value=>JSON.parse(JSON.stringify(value));
 const samples={panel:cp(ref.samples.panel),stile:cp(ref.samples.stile),trim:cp(ref.samples.stile)};
 // One visible casing width: the owner's measured office profile. The archive-side projection is provisional.
 const span=r.rooms.find(q=>q.id===4)?.measurement?.entrance?.trim_width_mm??(bed.working_dimensions_mm.trim_width+bed.working_dimensions_mm.jamb_width);
 const trim=bed.working_dimensions_mm.trim_width,jamb=span-trim;
 assert(jamb>0,'Shared door casing width exceeds archive-side projection');
 const frame_profile={visible_casing_width_mm:span,trim_width:trim,jamb_width:jamb,bathroom_reveal_inset_mm:5,source_status:'office_measured_visible_width_shared_owner_confirmed; jamb_depth_split_provisional'};
 return {id:'interior-door-common-v1',source_status:'owner_confirmed_same_construction_photo_reference_colour_provisional',reference_room_id:5,frame_profile,wood_texture:{source_file:'IMG_20261130_141429_889.jpg',source:'rectified and lighting-normalized crop of real bedroom door panel',texture_id:'door-photo-grain-v1',grain_orientation:'horizontal panels and head; vertical stiles and jambs',status:'photo_sample_approximate_physical_scale'},grid_size:cp(ref.grid_size),samples,proportions:cp(ref.proportions),upper_panel_count:ref.proportions.upper_panels,lower_panel_count:ref.proportions.lower_panels};
}
function reconstructBedroomDoor(db){
 const r=db.records,room=r.rooms.find(x=>x.id===1),raw=db.survey.photo_surveys.find(x=>x.room_id===1)?.door_photo_profile,shared=sharedInteriorDoorProfile(db);
 if(!room||!raw)return;
 const p=shared?{...raw,working_dimensions_mm:{...raw.working_dimensions_mm,trim_width:shared.frame_profile.trim_width,jamb_width:shared.frame_profile.jamb_width},samples:shared.samples,grid_size:shared.grid_size,proportions:{...raw.proportions,...shared.proportions},observations:{...raw.observations,upper_panel_count:shared.upper_panel_count,lower_panel_count:shared.lower_panel_count}}:raw;
 const ref=p.geometry_refs,pts=id=>r.architecture.find(q=>q.id===id)?.triangles.flat()||[],L=pts(ref.left_jamb),R=pts(ref.right_jamb),T=pts(ref.head),F=pts(ref.threshold);
 assert([L,R,T,F].every(a=>a.length),'Bedroom door source opening absent');
 const left=L[0][0],right=R[0][0],near=Math.min(...L.map(v=>v[1])),far=Math.max(...R.map(v=>v[1])),floor=F[0][2],top=T[0][2],m=p.working_dimensions_mm,k=p.proportions,t=m.leaf_thickness,j=m.jamb_width,trim=m.trim_width;
 assert(right-left>600&&top-floor>1800&&far>near,'Bedroom opening source geometry');
 const hinge=[right-j-m.side_clearance,near],free=[left+j+m.side_clearance,near],W=hinge[0]-free[0],Z=floor+m.clearance_bottom,H=top-j-m.clearance_top-Z,pre='bedroom-entry-detail-',swingEnd=[hinge[0],hinge[1]-W];
 r.architecture=r.architecture.filter(a=>!a.id.startsWith(pre));
 const ids=[],put=(id,kind,color,triangles)=>{const key=pre+id;ids.push(key);r.architecture.push({id:key,room_id:1,parent_opening_id:'bedroom-entry',kind,color,triangles,source_status:'photo_proportions_archive_opening_not_measured',source_refs:[p.source_file,p.source_drive_id,...Object.values(ref)],field_verified:false,render_only:true});};
 const quad=(a,b,c,d)=>[[a,b,c],[a,c,d]];
 function box(id,x0,x1,y0,y1,z0,z1,material,kind='door',local=false){
  assert(x1>x0&&y1>y0&&z1>z0,'Bedroom door nonpositive part '+id);
  const xyz=(x,y,z)=>local?[hinge[0]-x,hinge[1]+y,Z+z]:[x,y,z],q=[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]].map(a=>xyz(...a));
  const color=Array.isArray(material)?material:[...p.samples[material].rgb,255],edges=[[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]].flatMap(v=>quad(...v.map(i=>q[i])));
  if(Array.isArray(material)){put(id,kind,color,[...edges,...quad(q[0],q[1],q[2],q[3]),...quad(q[4],q[7],q[6],q[5])]);return;}
  put(id+'-edges',kind,color,edges);const sample=p.samples[material],[nx,ny]=p.grid_size,buckets=new Map();
  // The jamb ends are entirely covered by the casings; do not emit coincident hidden end faces.
  if(kind==='frame')return;
  assert(sample.grid.length===nx*ny,'Bedroom texture sample length');
  for(const y of [y0,y1])for(let i=0;i<nx;i++)for(let v=0;v<ny;v++){
   const a=x0+(x1-x0)*i/nx,b=x0+(x1-x0)*(i+1)/nx,c=z0+(z1-z0)*v/ny,d=z0+(z1-z0)*(v+1)/ny;
   const shade=(parseInt(sample.grid[(ny-1-v)*nx+i],16)-7)*1.3;
   if(!buckets.has(shade))buckets.set(shade,[]);buckets.get(shade).push(...quad(xyz(a,y,c),xyz(b,y,c),xyz(b,y,d),xyz(a,y,d)));
  }
  let n=0;for(const [shade,ts] of buckets)put(id+'-texture-'+n++,kind,[...sample.rgb,255],ts);
 }
 const A=k.hinge_stile*W,B=(1-k.handle_stile)*W,G=B-k.glazing_width*W,C=G-k.glazing_stile*W,lo=k.bottom_rail*H,hi=(1-k.top_rail)*H,M=k.middle_bottom*H,N=k.middle_top*H;
 const leaf=(id,x0,x1,z0,z1,material='panel',y0=0,y1=t,kind='door')=>box('leaf-'+id,x0,x1,y0,y1,z0,z1,material,kind,true);
 leaf('hinge-stile',0,A,0,H,'stile');leaf('handle-stile',B,W,0,H,'stile');leaf('bottom-rail',A,B,0,lo);leaf('middle-rail',A,B,M,N);leaf('top-rail',A,B,hi,H);
 for(const [name,z0,z1,count] of [['lower',lo,M,p.observations.lower_panel_count],['upper',N,hi,p.observations.upper_panel_count]]){
  leaf(name+'-glass-stile',C,G,z0,z1,'stile');
  for(let i=0;i<count;i++){const a=z0+(z1-z0)*i/count,b=z0+(z1-z0)*(i+1)/count;leaf(name+'-panel-'+i,A,C,a+(i?1:0),b-(i<count-1?1:0),'panel',2,t-2);if(i<count-1)leaf(name+'-joint-'+i,A,C,b-1,b+1,[63,55,49,255],4,t-4);}
  leaf(name+'-glazing',G,B,z0,z1,[107,104,101,178],t/2-2,t/2+2,'glass');
 }
 const stripZ=(M+N)/2,handleZ=Math.min(H-80,m.handle_height),hx=W-45,metal=[146,140,132,255],dark=[40,37,35,255];
 for(const side of [-1,1]){
  const y=side<0?0:t,range=(a,b)=>[Math.min(a,b),Math.max(a,b)],label=side<0?'room':'hall';
  leaf(label+'-strip',A+6,B-5,stripZ-2,stripZ+2,metal,...range(y,y+side*2));
  leaf(label+'-handle-plate',hx-22,hx+22,handleZ-24,handleZ+24,metal,...range(y,y+side*5));
  leaf(label+'-handle-post',hx-7,hx+7,handleZ-7,handleZ+7,metal,...range(y,y+side*m.handle_projection));
  leaf(label+'-handle-lever',hx-105,hx+7,handleZ-7,handleZ+7,metal,...range(y+side*(m.handle_projection-11),y+side*m.handle_projection));
 }
 for(const zz of [H*.16,H*.84])leaf('hinge-'+Math.round(zz),0,7,zz-30,zz+30,metal,-4,4);
 box('jamb-left',left,left+j,near,far,floor,top,'stile','frame');box('jamb-right',right-j,right,near,far,floor,top,'stile','frame');box('jamb-head',left+j,right-j,near,far,top-j,top,'stile','frame');
 for(const [side,y0,y1] of [['room',near-m.trim_projection,near],['hall',far,far+m.trim_projection]]){
  // Exact butt joints: no coplanar strip of overlapping visible faces at the lining/casing seam.
  const a=y0,b=y1;
  box('trim-'+side+'-left',left-trim,left+j,a,b,floor,top+trim,'trim','trim');box('trim-'+side+'-right',right-j,right+trim,a,b,floor,top+trim,'trim','trim');box('trim-'+side+'-head',left+j,right-j,a,b,top-j,top+trim,'trim','trim');
 }
 const detail={id:'bedroom-entry',kind:'door',source_status:'photo_reviewed_archive_opening',working_opening_bounds_mm:[left,near,floor,right,far,top],working_leaf_dimensions_mm:[W,t,H],actual_leaf_dimensions_mm:null,hinge_side_from_bedroom:'right',actual_opening_direction:null,working_opening_direction:'inward_photo_inferred',working_glazing_count:2,working_rendered_state:'closed',element_ids:ids,field_verified:false};
 room.geometry.openings=[...(room.geometry.openings||[]).filter(q=>q.id!=='bedroom-entry'),detail];
 r.plan_features=r.plan_features.filter(q=>q.entity_id!=='bedroom-entry');
 r.plan_features.push({kind:'door_leaf',entity_id:'bedroom-entry',room_id:1,points:[[hinge[0],near],[free[0],near],[free[0],near+t],[hinge[0],near+t]],status:'archive_opening_photo_estimated_leaf'},{kind:'door_swing',entity_id:'bedroom-entry',room_id:1,points:[hinge,free,swingEnd],radius_mm:W,sweep:1,status:'photo_inferred_direction_schematic_angle',rendered_state:'closed'});
}
// Instantiate one photo-derived leaf mesh at each existing opening, never change measured opening geometry.
// Corridor-side office door and masonry share the same archived return plane.
// The source faces remain evidence even when the old door infill is suppressed.
function officeCorridorReturnPlane(r){
 const refs=['face-3438935','face-3438863','face-3436553','face-3436565'];
 const pts=id=>r.architecture.find(q=>q.id===id)?.triangles.flat().map(p=>p.slice(0,2))||[];
 const returns=refs.slice(0,2).map(pts),ends=returns.flat();
 assert(returns.every(q=>q.length),'Office corridor return faces missing');
 const y=ends[0][1];
 assert(ends.every(p=>Math.abs(p[1]-y)<1e-8),'Office corridor return source plane');
 const caps=refs.slice(2).map(id=>pts(id).filter(p=>Math.abs(p[1]-y)<1e-8));
 assert(caps.every(q=>q.length),'Office corridor return cap plane missing');
 return {y,ends,capPoints:caps.flat(),source_refs:refs,field_verified:false};
}
// HT-Z2-B01-05: solve the actual corridor-side wall and frame boundary
// from the measured installation depth, retaining the 5248 mm office.
function solveMeasuredOfficeCorridorDepth(db){
 const r=db.records,o=db.survey.additional_surveys.find(q=>q.id==='wardrobe')?.length_reference?.corridor_photo_observation;
 if(o?.office_installation_depth_observation?.source_status!=='owner_measured')return;
 const near=r.rooms.find(q=>q.id===4).working.anchor[1],projection=db.survey.photo_surveys.find(q=>q.room_id===1).door_photo_profile.working_dimensions_mm.trim_projection;
 const plane=officeCorridorReturnPlane(r),old=plane.y,target=near-o.office_installation_depth_mm+projection;
 assert(Number.isFinite(target)&&target<near&&near-target<250,'Measured office corridor return depth');
 if(Math.abs(old-target)<1e-8)return;
 const [x,X]=ext([...plane.ends,...plane.capPoints],0);
 const map=p=>p[0]>=x-.01&&p[0]<=X+.01&&Math.abs(p[1]-old)<.01?[p[0],target,...p.slice(2)]:p;
 for(const f of r.architecture)f.triangles=f.triangles.map(tr=>tr.map(map));
 for(const f of [...r.walls,...r.uncertain_walls,...r.floors])f.rings=f.rings.map(ring=>ring.map(map));
 for(const f of r.segments){const A=map(f.a),B=map(f.b);if(A!==f.a||B!==f.b){f.a=A;f.b=B;f.length=Math.hypot(...f.a.map((v,i)=>v-f.b[i]));}}
 for(const f of r.floors)f.area=f.rings.reduce((n,ring,i)=>n+(i?-1:1)*area(ring)/1e6,0);
}
function instantiateSharedInteriorDoors(db){
 const r=db.records,profile=sharedInteriorDoorProfile(db),bed=r.rooms.find(q=>q.id===1)?.geometry?.openings?.find(q=>q.id==='bedroom-entry');
 if(!profile||!bed)return;
 const sourcePrefix='bedroom-entry-detail-leaf-',source=r.architecture.filter(a=>a.id.startsWith(sourcePrefix)),base=r.plan_features.find(f=>f.entity_id==='bedroom-entry'&&f.kind==='door_swing');
 if(!source.length||!base)return;
 const [W,T,H]=bed.working_leaf_dimensions_mm,raw=db.survey.photo_surveys.find(q=>q.room_id===1).door_photo_profile;
 const workingStopDepth=8,workingStopGap=.5;
 // Shared feasible working assembly, not an actual hinge survey.
 const positiveDepthLeafPose=(axis,near,far,hingeAlong,w,t)=>{
  const depth=near+workingStopDepth+workingStopGap;
  const origin=axis===0?[depth,hingeAlong]:[hingeAlong,depth],u=axis===0?[0,-1]:[-1,0],n=axis===0?[1,0]:[0,1];
  assert(depth+t<=far,'Positive-depth door working assembly fits frame');
  const h=origin.map((v,i)=>v+n[i]*t),c=h.map((v,i)=>v+u[i]*w),o=h.map((v,i)=>v+n[i]*w);
  return {origin,u,n,points:[h,c,o]};
 };
 const commonDimensions={...raw.working_dimensions_mm,trim_width:profile.frame_profile.trim_width,jamb_width:profile.frame_profile.jamb_width},casing=profile.frame_profile.visible_casing_width_mm;
 const floor=bed.working_opening_bounds_mm[2]+raw.working_dimensions_mm.clearance_bottom,hinge=base.points[0],sourceProjection=raw.working_dimensions_mm.handle_projection;
 const unit=(a,b)=>{const d=b.map((v,i)=>v-a[i]),l=Math.hypot(...d);return d.map(v=>v/l)};
 const mid=(a,b)=>a.map((v,i)=>(v+b[i])/2);
 const targets=[];
 const living=r.rooms.find(q=>q.id===5)?.geometry?.openings?.find(q=>q.id==='living-entry')?.working_detail,ls=r.plan_features.find(f=>f.entity_id==='living-entry'&&f.kind==='door_swing');
 if(living&&ls){
  const b=living.working_leaf_closed_bounds_mm,t=b[4]-b[1],w=b[3]-b[0],u=unit(ls.points[0],ls.points[2]),n=[u[1],-u[0]];
  // A positive-depth inward opening requires a working pivot on the room
  // face, not the middle of the leaf. The closed leaf and frame stay fixed.
  // The actual hinge offset and opening angle are still unmeasured.
  const h=[b[3],b[4]],c=[b[0],b[4]],o=h.map((v,i)=>v+u[i]*w);
  ls.points=[h,c,o];ls.radius_mm=w;ls.axis_status='calculated_opening_face_not_measured';
  living.working_hinge_world_xy_mm=h.slice();
  const door=r.rooms.find(q=>q.id===5).geometry.openings.find(q=>q.id==='living-entry');
  if(door.swing)door.swing.hinge_world_xy_mm=h.slice();
  const origin=h.map((v,i)=>v-n[i]*t);
  const old=r.plan_features.find(f=>f.entity_id==='living-entry'&&f.kind==='door_leaf');
  if(old)old.points=[origin,h,o,o.map((v,i)=>v-n[i]*t)];
  targets.push({id:'living-entry',room:5,prefix:'living-entry-detail-leaf-',origin,u,n,w,t,h:b[5]-b[2],z:b[2],projection:living.photo_surface_profile.estimated_hardware_mm.projection,match:a=>/^living-entry-detail-(leaf-|glazing)/.test(a.id),detail:living});
 }
 const bath=r.rooms.find(q=>q.id===2),bo=bath?.geometry?.openings?.find(q=>q.kind==='door'&&q.side==='entrance'),obj=r.objects.find(q=>q.id===63),bp=obj?.photo_review?.surface_profile,br=obj?.photo_review?.reconstruction;
 const measuredBath=db.survey.p0_junction_owner_measurements?.bathroom;
 const bathMeasuredProfile=measuredBath&&bo?.swing?{high:bo.swing.hinge_world_xy_mm[1]-measuredBath.room_side_left_corner_to_outer_casing_mm-measuredBath.room_side_left_casing_width_mm,span:measuredBath.maximum_inner_frame_body_span_mm,depth:measuredBath.frame_depth_excluding_casings_mm}:null;
 if(bo?.swing&&bp&&br){
  const h=bo.swing.hinge_world_xy_mm,m=bp.working_estimates_mm,w=bathMeasuredProfile?bathMeasuredProfile.span-6:br.leaf_width_mm-16,t=m.leaf_thickness;
  const refs=['face-3436814','face-3436594'],far=Math.max(...refs.flatMap(id=>r.architecture.find(a=>a.id===id).triangles.flat().map(p=>p[0])));
  const pose=positiveDepthLeafPose(0,h[0],bathMeasuredProfile?h[0]+bathMeasuredProfile.depth:far,bathMeasuredProfile?bathMeasuredProfile.high-3:h[1]-8,w,t);
  const arc=r.plan_features.find(f=>f.entity_id==='bathroom-door-63'&&f.kind==='door_swing');
  assert(arc,'Missing bathroom opening observation arc');
  arc.points=pose.points;arc.radius_mm=w;arc.axis_status='calculated_working_not_measured';
  bo.working_kinematic_reference={source_status:'minimum_feasible_outward_assembly_from_existing_working_profile',field_verified:false,actual_hinge_xy_mm:null,closed_leaf_plane_x_mm:pose.origin[0],hinge_world_xy_mm:pose.points[0],points:pose.points,leaf_width_mm:w,leaf_thickness_mm:t,stop_depth_mm:workingStopDepth,stop_gap_mm:workingStopGap,source_refs:refs};
  const elev=r.elevations.find(e=>e.id==='bathroom-elevation-entrance');
  if(elev?.geometry?.opening)elev.geometry.opening.working_kinematic_reference=bo.working_kinematic_reference;
  targets.push({id:'bathroom-door-63',room:2,prefix:'bath-door-photo-leaf-',origin:pose.origin,u:pose.u,n:pose.n,w,t,h:br.leaf_height_mm-3,z:bath.geometry.ceiling.world_z_mm-bath.geometry.ceiling.height_mm+m.clearance_bottom,projection:m.handle_projection,match:a=>a.id.startsWith('bath-door-photo-leaf-')});
 }
 const office=r.rooms.find(q=>q.id===4),ol=office?.working?.door?.leaf,os=r.plan_features.find(f=>f.entity_id==='office-detail-door'&&f.kind==='door_swing');
 if(ol?.mesh_plan_ring?.length===4&&os){const ring=ol.mesh_plan_ring,opened=ol.position==='open_calculated_reference',a=opened?mid(ring[0],ring[1]):os.points[0],b=opened?mid(ring[2],ring[3]):os.points[1],u=unit(a,b),n=[u[1],-u[0]],t=ol.thickness_mm;
 const off=Math.min(...ring.map(p=>(p[0]-a[0])*n[0]+(p[1]-a[1])*n[1]));
 targets.push({id:'office-detail-door',room:4,prefix:'office-detail-door-shared-',origin:a.map((v,i)=>v+n[i]*off),u,n,w:os.radius_mm,t,h:ol.height_mm,z:ol.bottom_z_mm,projection:ol.swing?.working_handle_estimate?.projection_from_leaf_face_mm??sourceProjection,match:a=>/^office-detail-door-|^office-photo-finish-door-/.test(a.id)});}
 // Shower: the archive includes three explicit jamb/head faces, not a guessed wall gap.
 const shower=r.rooms.find(q=>q.id===6),archPts=id=>r.architecture.find(a=>a.id===id)?.triangles.flat()||[];
 const shLeft=archPts('face-3437297'),shRight=archPts('face-3437286'),shHead=archPts('face-3437107');
 if(shower&&[shLeft,shRight,shHead].every(p=>p.length)){
  const all=[...shLeft,...shRight,...shHead],x0=Math.min(...all.map(p=>p[0])),x1=Math.max(...all.map(p=>p[0])),y0=Math.min(...all.map(p=>p[1])),y1=Math.max(...all.map(p=>p[1])),z0=Math.min(...all.map(p=>p[2])),z1=Math.max(...all.map(p=>p[2]));
  const m=commonDimensions,j=m.jamb_width,t=ol?.thickness_mm??T,w=y1-y0-2*j-2*m.side_clearance;
  // Use the finished dry-room floor before deriving the leaf height, never translate the leaf into the fixed head later.
  const finishedFloor=r.architecture.find(q=>q.id==='working-face-0')?.triangles?.[0]?.[0]?.[2]??z0;
  const hy=y0+j+m.side_clearance,hy0=y1-j-m.side_clearance,x=x0,z=finishedFloor+m.clearance_bottom,h=z1-j-m.clearance_top-z,id='shower-entry',prefix='shower-entry-detail-';
  const kitchenSideHinge=r.interior_door_standard?.archive_openings?.shower?.swing==='outward_right',hingeY=kitchenSideHinge?hy0:hy,freeY=kitchenSideHinge?hy:hy0;
  const detail={id,kind:'door',source_status:'archive_opening_owner_confirmed_common_door_type_working_leaf_not_measured',source_refs:['face-3437297','face-3437286','face-3437107'],working_opening_bounds_mm:[x0,y0,z0,x1,y1,z1],working_leaf_dimensions_mm:[w,t,h],actual_leaf_dimensions_mm:null,working_glazing_count:2,working_rendered_state:'closed',actual_opening_direction:'outward',actual_hinge_side:kitchenSideHinge?'right_from_inside_shower':'left_from_inside_shower',opening_direction_status:kitchenSideHinge?'owner_confirmed_toward_kitchen_photo_supported':'owner_confirmed_2026_12_15_viewpoint_interpreted',swing_toward_room_id:kitchenSideHinge?7:null,field_verified:false,element_ids:[]};
  shower.geometry.openings=[...(shower.geometry.openings||[]).filter(q=>q.id!==id),detail];
  r.architecture=r.architecture.filter(a=>!a.id.startsWith(prefix));
  const frameSource=r.architecture.filter(a=>a.id.startsWith('bedroom-entry-detail-')&&!a.id.startsWith(sourcePrefix)),bb=bed.working_opening_bounds_mm;
  const transform=p=>[x0+(p[1]-bb[1])/(bb[4]-bb[1])*(x1-x0),y0+(p[0]-bb[0])/(bb[3]-bb[0])*(y1-y0),z0+(p[2]-bb[2])/(bb[5]-bb[2])*(z1-z0)];
  for(const a of frameSource){const key=prefix+a.id.slice('bedroom-entry-detail-'.length);r.architecture.push({...a,id:key,room_id:6,parent_opening_id:id,material_id:profile.id,source_status:detail.source_status,triangles:a.triangles.map(tri=>tri.map(transform))});detail.element_ids.push(key);}
  targets.push({id,room:6,prefix:prefix+'leaf-',origin:[x,hingeY],u:[0,kitchenSideHinge?-1:1],n:[1,0],mirror:kitchenSideHinge,w,t,h,z,projection:sourceProjection,match:a=>a.id.startsWith(prefix+'leaf-'),detail});
  r.plan_features=r.plan_features.filter(f=>f.entity_id!==id);
  r.plan_features.push({kind:'door_leaf',entity_id:id,room_id:6,points:[[x,hingeY],[x,freeY],[x+t,freeY],[x+t,hingeY]],status:'archive_opening_working_leaf_owner_confirmed_swing'},{kind:'door_swing',entity_id:id,room_id:6,points:[[x,hingeY],[x,freeY],[x-w,hingeY]],radius_mm:w,sweep:kitchenSideHinge?0:1,status:kitchenSideHinge?'owner_confirmed_outward_right_toward_kitchen_schematic_angle':'owner_confirmed_outward_left_schematic_angle',rendered_state:'closed'});
 }
 // Kitchen door existence is owner-confirmed; archive passage supplies location and width, not head height.
 const kitchen=r.rooms.find(q=>q.id===7),kh=archPts('face-3436838'),kj=archPts('face-3439614');
 if(kitchen&&kh.length&&kj.length&&r.interior_door_standard?.archive_openings?.kitchen?.actual_door_presence===true){
  const all=[...kh,...kj],x0=Math.min(...all.map(p=>p[0])),x1=Math.max(...all.map(p=>p[0])),y0=Math.min(...all.map(p=>p[1])),y1=Math.max(...all.map(p=>p[1])),z0=Math.min(...kj.map(p=>p[2])),id='kitchen-entry',prefix='kitchen-entry-detail-',m=commonDimensions,j=m.jamb_width,t=ol?.thickness_mm??T,w=x1-x0-2*j-2*m.side_clearance,h=ol?.height_mm??H,z=z0+m.clearance_bottom,top=z+h+j+m.clearance_top;
  const hx=x1-j-m.side_clearance,fx=x0+j+m.side_clearance;
  const swingConfirmed=r.interior_door_standard.archive_openings.kitchen.swing==='inward_right';
  // Inward opening requires the stop behind the closed leaf. Keep the
  // existing working stop depth and gap; use the least shift that seats
  // the stop inside the frame. This is a feasible working assembly, not
  // a measured hinge axis or a reconstruction of concealed construction.
  const pose=swingConfirmed?positiveDepthLeafPose(1,y0,y1,hx,w,t):null;
  const y=pose?pose.origin[1]:y0,hy=pose?pose.points[0][1]:y;
  assert(y+t<=y1,'Kitchen working inward leaf fits frame depth');
  const detail={id,kind:'door',actual_door_presence:true,source_status:'owner_confirmed_door_archive_passage_working_dimensions',source_refs:['face-3436838','face-3439614'],working_opening_bounds_mm:[x0,y0,z0,x1,y1,top],archive_passage_top_mm:Math.max(...all.map(p=>p[2])),working_leaf_dimensions_mm:[w,t,h],actual_leaf_dimensions_mm:null,working_glazing_count:2,working_rendered_state:'closed',actual_opening_direction:swingConfirmed?'inward':null,actual_hinge_side:swingConfirmed?'right_from_corridor':null,working_hinge_side:swingConfirmed?'right_from_corridor':'right_from_corridor_provisional',working_kinematic_reference:{closed_leaf_plane_y_mm:y,hinge_y_mm:hy,stop_depth_mm:workingStopDepth,stop_gap_mm:workingStopGap,source_status:'minimum_feasible_inward_assembly_from_existing_working_profile',field_verified:false,actual_hinge_y_mm:null},field_verified:false,element_ids:[]};
  kitchen.geometry.openings=[...(kitchen.geometry.openings||[]).filter(q=>q.id!==id),detail];
  r.architecture=r.architecture.filter(a=>!a.id.startsWith(prefix));
  const frameSource=r.architecture.filter(a=>a.id.startsWith('bedroom-entry-detail-')&&!a.id.startsWith(sourcePrefix)),bb=bed.working_opening_bounds_mm;
  const transform=p=>[x0+(p[0]-bb[0])/(bb[3]-bb[0])*(x1-x0),y0+(p[1]-bb[1])/(bb[4]-bb[1])*(y1-y0),z0+(p[2]-bb[2])/(bb[5]-bb[2])*(top-z0)];
  for(const a of frameSource){const key=prefix+a.id.slice('bedroom-entry-detail-'.length);r.architecture.push({...a,id:key,room_id:7,parent_opening_id:id,material_id:profile.id,source_status:detail.source_status,triangles:a.triangles.map(tri=>tri.map(transform))});detail.element_ids.push(key);}
  targets.push({id,room:7,prefix:prefix+'leaf-',origin:[hx,y],u:[-1,0],n:[0,1],w,t,h,z,projection:sourceProjection,match:a=>a.id.startsWith(prefix+'leaf-'),detail});
  r.plan_features=r.plan_features.filter(f=>f.entity_id!==id);
  r.plan_features.push({kind:'door_leaf',entity_id:id,room_id:7,points:[[hx,y],[fx,y],[fx,y+t],[hx,y+t]],status:'owner_confirmed_presence_archive_width_working_hinge'});
  if(swingConfirmed){r.plan_features.push({kind:'door_swing',entity_id:id,room_id:7,points:pose.points,radius_mm:w,sweep:0,status:'owner_confirmed_inward_right_schematic_angle',rendered_state:'closed'});}
 }
 for(const d of targets){
  assert([d.w,d.t,d.h,d.z,...d.origin,...d.u,...d.n].every(Number.isFinite)&&d.w>0&&d.t>0&&d.h>0,'Interior door instance '+d.id);
  const old=r.architecture.filter(d.match),oldIds=new Set(old.map(a=>a.id));
  const map=p=>{const x=(hinge[0]-p[0])/W*d.w,sy=p[1]-hinge[1],ratio=d.projection/sourceProjection,y=sy<0?sy*ratio:sy>T?d.t+(sy-T)*ratio:sy/T*d.t,z=(p[2]-floor)/H*d.h+d.z;return [d.origin[0]+d.u[0]*x+d.n[0]*y,d.origin[1]+d.u[1]*x+d.n[1]*y,z];};
  const items=source.map(a=>({...a,id:d.prefix+a.id.slice(sourcePrefix.length),room_id:d.room,parent_opening_id:d.id,material_id:profile.id,source_status:profile.source_status,triangles:a.triangles.map(tri=>d.mirror?tri.map(map).reverse():tri.map(map))}));
  r.architecture=[...r.architecture.filter(a=>!oldIds.has(a.id)),...items];
  if(d.detail)d.detail.element_ids=[...d.detail.element_ids.filter(id=>!oldIds.has(id)),...items.map(a=>a.id)];
 }
 // Every door block, including its jamb and both sides of the architrave, uses the same source mesh.
 // Individual opening/trim measurements determine the placement, not a separate visual design.
 const frameSource=r.architecture.filter(a=>a.id.startsWith('bedroom-entry-detail-')&&!a.id.startsWith(sourcePrefix)),bb=bed.working_opening_bounds_mm,m=commonDimensions;
 const piece=(v,from,to)=>{let i=0;while(i<from.length-2&&v>from[i+1])i++;return to[i]+(v-from[i])*(to[i+1]-to[i])/(from[i+1]-from[i]);};
 const framePrefix='bedroom-entry-detail-';
 const frameSpecs=[];
 if(living&&ls){
  const b=living.working_leaf_closed_bounds_mm,j=living.working_frame_profile_mm,dep=living.working_frame_depth_mm,outer=living.working_opening_bounds_mm;
  frameSpecs.push({id:'living-entry',room:5,prefix:'living-entry-shared-frame-',axis:0,inner:[b[0]-m.side_clearance,b[3]+m.side_clearance],outer:[b[0]-m.side_clearance-casing,b[3]+m.side_clearance+casing],wall:[(b[1]+b[4]-dep)/2,(b[1]+b[4]+dep)/2],floor:outer[2],head:b[5]+m.clearance_top,top:b[5]+m.clearance_top+casing,match:a=>/^living-entry-detail-(jamb-|head$)|^living-entry-shared-frame-/.test(a.id),detail:living});
 }
 if(bo?.swing&&bp&&br){
  const h=bo.swing.hinge_world_xy_mm,w=br.leaf_width_mm,zz=bath.geometry.ceiling.world_z_mm-bath.geometry.ceiling.height_mm,t=bp.working_estimates_mm;
  const inner=bathMeasuredProfile?[bathMeasuredProfile.high-bathMeasuredProfile.span,bathMeasuredProfile.high]:[h[1]-w+5,h[1]-5];
  frameSpecs.push({id:'bathroom-door-63',room:2,prefix:'bath-door-shared-frame-',axis:1,inner,outer:[inner[0]-casing,inner[1]+casing],wall:[h[0],bathMeasuredProfile?h[0]+bathMeasuredProfile.depth:Math.max(...archPts('face-3436814').map(p=>p[0]),...archPts('face-3436594').map(p=>p[0]))],floor:zz,head:zz+bo.top_mm-2,top:zz+bo.top_mm-2+casing,match:a=>/^bath-door-photo-(frame|trim)-|^bath-door-shared-frame-/.test(a.id)});
 }
 if(office?.working?.door?.outer&&office.working.anchor){
  const w=office.working,od=w.door,[a,b]=od.outer,y=w.anchor[1],z=w.anchor[2];
  const far=officeCorridorReturnPlane(r).y;
  assert(far<y&&y-far<250,'Office corridor return outside working frame depth');
  // The old closed archive leaf was classified as architecture on both sides of the measured opening.
  // Retain its source records but never draw these two solid infill faces over the new door.
  for(const a0 of r.architecture)if(['face-3438897','face-3438929','face-3438851','face-3438905','face-3438913','face-3438863','face-3438935','face-3438885','face-3438839','face-3438869','face-3438877'].includes(a0.id))a0.render_suppressed_by='office-detail-door';
  // Preserve the measured planar trim records for drawings, suppress them only in the 3D scene.
  for(const a0 of r.architecture)if(a0.kind==='trim'&&a0.id.startsWith('working-face-')&&a0.triangles.flat().every(p=>Math.abs(p[1]-y)<.01&&p[0]>=a-.01&&p[0]<=b+.01))a0.render_suppressed_by='office-entry-shared-frame';
  frameSpecs.push({id:'office-detail-door',room:4,prefix:'office-entry-shared-frame-',axis:0,inner:od.inner,outer:od.outer,wall:[far,y],floor:z,head:z+od.height_mm,top:z+od.outer_trim_height_mm,match:a=>a.id.startsWith('office-entry-shared-frame-')});
 }
 for(const d of targets.filter(d=>d.room===6||d.room===7)){
  const b=d.detail.working_opening_bounds_mm,axis=d.room===6?1:0,c=1-axis;
  frameSpecs.push({id:d.id,room:d.room,prefix:(d.room===6?'shower':'kitchen')+'-entry-shared-frame-',axis,inner:[b[axis]+m.jamb_width,b[axis+3]-m.jamb_width],outer:[b[axis]-m.trim_width,b[axis+3]+m.trim_width],wall:[b[c],b[c+3]],floor:d.room===6?(d.z-m.clearance_bottom):b[2],head:b[5]-m.jamb_width,top:b[5]+m.trim_width,match:a=>a.id.startsWith((d.room===6?'shower':'kitchen')+'-entry-shared-frame-')||new RegExp('^'+(d.room===6?'shower':'kitchen')+'-entry-detail-(jamb|trim)-').test(a.id),detail:d.detail});
 }
 for(const f of frameSpecs){
  const [il,ir]=f.inner,[ol,or]=f.outer,[y0,y1]=f.wall,j=Math.min(m.jamb_width,(il-ol)/2,(or-ir)/2),headGap=Math.min(m.jamb_width,(f.top-f.head)/2);
  assert(j>0&&headGap>0&&y1>y0&&ir>il&&f.head>f.floor,'Shared frame fit '+f.id);
  const sx=[bb[0]-m.trim_width,bb[0],bb[0]+m.jamb_width,bb[3]-m.jamb_width,bb[3],bb[3]+m.trim_width],tx=[ol,il-j,il,ir,ir+j,or];
  const sy=[bb[1]-m.trim_projection,bb[1],bb[4],bb[4]+m.trim_projection],ty=[y0-m.trim_projection,y0,y1,y1+m.trim_projection];
  const sz=[bb[2],bb[5]-m.jamb_width,bb[5],bb[5]+m.trim_width],tz=[f.floor,f.head,f.head+headGap,f.top];
  const map=p=>{const u=piece(p[0],sx,tx),v=piece(p[1],sy,ty),z=piece(p[2],sz,tz);return f.axis===0?[u,v,z]:[v,u,z];};
  assert(Math.abs(il-ol-casing)<.01&&Math.abs(or-ir-casing)<.01&&Math.abs(f.top-f.head-casing)<.01,'Shared casing dimensions '+f.id);
  const removed=new Set(r.architecture.filter(f.match).map(a=>a.id));
  const parts=frameSource.map(a=>({...a,id:f.prefix+a.id.slice(framePrefix.length),room_id:f.room,parent_opening_id:f.id,material_id:profile.id,source_status:profile.source_status,triangles:a.triangles.map(tri=>tri.map(map))}));
  r.architecture=[...r.architecture.filter(a=>!removed.has(a.id)),...parts];
  if(f.detail)f.detail.element_ids=[...f.detail.element_ids.filter(id=>!removed.has(id)),...parts.map(a=>a.id)];
 }
 // Office only: measured leaf is 1956 mm high, but the measured external casing
 // and archived inner opening leave a 45 mm upper recess. Preserve both measurements.
 // Model the timber rebate on the corridor side of the closed leaf, not in its swing path.
 r.architecture=r.architecture.filter(a=>a.id!=='office-entry-rebate-header-edges');
 if(office?.working?.door?.leaf?.plan_ring?.length===4){
  const od=office.working.door,leaf=od.leaf,[x0,x1]=od.inner;
  const z1=office.working.anchor[2]+od.height_mm,z0=leaf.bottom_z_mm+leaf.height_mm-5;
  const y1=Math.min(...leaf.plan_ring.map(p=>p[1]))-.5,y0=y1-12;
  if(z1>z0&&x1>x0){
   const q=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
   const ts=[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]].flatMap(([a,b,c,d])=>[[q[a],q[b],q[c]],[q[a],q[c],q[d]]]);
   r.architecture.push({id:'office-entry-rebate-header-edges',room_id:4,parent_opening_id:'office-detail-door',kind:'door_stop',material_id:profile.id,color:[...profile.samples.stile.rgb,255],triangles:ts,source_status:'office_measured_leaf_and_casing_rebate_depth_working_estimate',field_verified:false,render_only:true});
  }
 }
 // Each opening gets its own fitted stop/rebate, from the actual closed leaf
 // and local jamb bounds, not from a standard door width or frame depth.
 // The office has a separate owner-measurement-based header above.
 const stopSpecs=[
  {id:'bedroom-entry',room:1,prefix:'bedroom-entry-detail-',axis:0,back:1,depth:8},
  {id:'bathroom-door-63',room:2,prefix:'bath-door-shared-frame-',axis:1,back:-1,depth:workingStopDepth},
  {id:'living-entry',room:5,prefix:'living-entry-shared-frame-',axis:0,back:-1,depth:8},
  {id:'shower-entry',room:6,prefix:'shower-entry-shared-frame-',axis:1,back:1,depth:8},
  {id:'kitchen-entry',room:7,prefix:'kitchen-entry-shared-frame-',axis:0,back:r.interior_door_standard?.archive_openings?.kitchen?.swing==='inward_right'?-1:1,depth:workingStopDepth,provisionalSwing:r.interior_door_standard?.archive_openings?.kitchen?.swing!=='inward_right'}
 ];
 r.architecture=r.architecture.filter(a=>!a.id.startsWith('local-door-rebate-'));
 const bounds=parts=>{const p=parts.flatMap(a=>a.triangles.flat());return [0,1,2].map(j=>[Math.min(...p.map(v=>v[j])),Math.max(...p.map(v=>v[j]))]);};
 const fitAudit=[];
 for(const q of stopSpecs){
  const axis=q.axis,dep=1-axis,part=name=>r.architecture.filter(a=>a.id.startsWith(q.prefix+'jamb-'+name+'-'));
  const left=part('left'),right=part('right'),head=part('head');
  if(!left.length||!right.length||!head.length)continue;
  const L=bounds(left),R=bounds(right),U=bounds(head),il=L[axis][1],ir=R[axis][0],top=U[2][0],floor=L[2][0];
  let leaf;
  if(q.room===5&&living){const x=living.working_leaf_closed_bounds_mm;leaf=[[x[0],x[3]],[x[1],x[4]],[x[2],x[5]]];}
  else {const pre=q.room===1?'bedroom-entry-detail-leaf-':targets.find(t=>t.id===q.id)?.prefix;const p=r.architecture.filter(a=>pre&&a.id.startsWith(pre)&&/^(hinge-stile|handle-stile)-/.test(a.id.slice(pre.length)));if(!p.length)continue;leaf=bounds(p);}
  const [lo,hi]=leaf[axis],zt=leaf[2][1],p=q.back>0?leaf[dep][1]+workingStopGap:leaf[dep][0]-workingStopGap;
  const d0=q.back>0?p:p-q.depth,d1=q.back>0?p+q.depth:p;
  const measuredClear=q.room===2?measuredBath?.minimum_clear_passage_mm:q.room===6?shower?.measurement?.contour_observations?.clear_door_mm:null;
  // The measured total intrusion constrains the sum, not its distribution.
  // Retain the previous symmetric working profile; individual projections
  // and stop depth remain unmeasured, not owner-confirmed.
  const intrusion=measuredClear==null?null:ir-il-measuredClear;
  assert(intrusion==null||intrusion>0&&measuredClear>0,'Measured minimum passage must be smaller than frame span');
  const leftEnd=intrusion==null?lo+4:il+intrusion/2,rightStart=intrusion==null?hi-4:ir-intrusion/2,headBottom=zt-4;
  if(!(il<leftEnd&&rightStart<ir&&leftEnd<rightStart&&headBottom<top&&headBottom>floor))continue;
  const color=[...profile.samples.stile.rgb,255],P=(u,v,z)=>axis===0?[u,v,z]:[v,u,z];
  const push=(name,a,b,l,h)=>{const v=[P(a,d0,l),P(b,d0,l),P(b,d1,l),P(a,d1,l),P(a,d0,h),P(b,d0,h),P(b,d1,h),P(a,d1,h)];
   // Only the visible boundary faces: adjacent stop sections meet without duplicate end caps.
   const faces=name==='head'?[[0,1,2,3],[0,4,5,1],[2,6,7,3],[4,7,6,5]]:[[0,1,2,3],[0,4,5,1],[2,6,7,3],[1,5,6,2],[3,7,4,0]];
   r.architecture.push({id:'local-door-rebate-'+q.id+'-jamb-'+name+'-edges',room_id:q.room,parent_opening_id:q.id,kind:'door_stop',material_id:profile.id,color,triangles:faces.flatMap(([i,j,k,l])=>[[v[i],v[j],v[k]],[v[i],v[k],v[l]]]),source_status:q.provisionalSwing?'local_opening_fitted_stop_working_swing_unconfirmed':'local_opening_fitted_stop_depth_unmeasured',field_verified:false,render_only:true});};
  push('left',il,leftEnd,floor,top);push('right',rightStart,ir,floor,top);push('head',leftEnd,rightStart,headBottom,top);
  fitAudit.push({id:q.id,opening_width_mm:ir-il,leaf_width_mm:hi-lo,head_gap_mm:top-zt,side_gaps_mm:[lo-il,ir-hi],stop_depth_mm:q.depth,stop_depth_status:'working_estimate',...(measuredClear==null?{}:{observed_minimum_passage_mm:measuredClear,stop_projection_sum_mm:intrusion,working_stop_projections_mm:[leftEnd-il,ir-rightStart],projection_distribution_status:'symmetric_working_estimate_not_measured'}),swing_status:q.provisionalSwing?'unconfirmed':'existing_direction_preserved'});
 }
 r.local_door_rebate_audit=fitAudit;
 // Archive components 81 and 86 are the shower and kitchen door assemblies.
 // Their baked-in frames and leaves overlap the replacements. Keep their source
 // records, but never render them or use their old outlines on the working plan.
 const replacementIds=[{id:63,door:'bathroom-door-63'},{id:81,door:'shower-entry'},{id:86,door:'kitchen-entry'}].filter(q=>targets.some(t=>t.id===q.door));
 for(const q of replacementIds){const a=r.objects.find(o=>o.id===q.id);if(a){a.current_model=false;a.render_suppressed_by=q.door;}}
 db.meta.skip_asset_ids=[...new Set([...db.meta.skip_asset_ids,...replacementIds.map(q=>q.id)])];
 // Plan symbols come from the individual installed leaf and frame, not
 // from archive object outlines or the unmatched/conflict layer.
 const planDoorSpecs=[
  {id:'bedroom-entry',room:1,prefix:'bedroom-entry-detail-',axis:0},
  {id:'bathroom-door-63',room:2,prefix:'bath-door-shared-frame-',axis:1},
  {id:'living-entry',room:5,prefix:'living-entry-shared-frame-',axis:0},
  {id:'office-detail-door',room:4,prefix:'office-entry-shared-frame-',axis:0},
  {id:'shower-entry',room:6,prefix:'shower-entry-shared-frame-',axis:1},
  {id:'kitchen-entry',room:7,prefix:'kitchen-entry-shared-frame-',axis:0}
 ];
 r.plan_features=r.plan_features.filter(f=>f.kind!=='door_opening_symbol');
 for(const q of planDoorSpecs){
  const part=n=>r.architecture.find(a=>a.id===q.prefix+'jamb-'+n+'-edges');
  const left=part('left'),right=part('right');if(!left||!right)continue;
  const L=bounds([left]),R=bounds([right]),a=L[q.axis][1],b=R[q.axis][0],dep=1-q.axis,y0=Math.min(L[dep][0],R[dep][0]),y1=Math.max(L[dep][1],R[dep][1]);
  const P=(u,v)=>q.axis===0?[u,v]:[v,u];
  const jambs=[L,R].map(B=>[P(B[q.axis][0],B[dep][0]),P(B[q.axis][1],B[dep][0]),P(B[q.axis][1],B[dep][1]),P(B[q.axis][0],B[dep][1])]);
  const arc=r.plan_features.find(f=>f.kind==='door_swing'&&f.entity_id===q.id);
  const oldLeaf=r.plan_features.find(f=>f.kind==='door_leaf'&&f.entity_id===q.id);
  const width=b-a;
  let closed;
  if(q.room===2){const t=targets.find(t=>t.id===q.id);closed=[t.origin,t.origin.map((v,i)=>v+t.u[i]*t.w),t.origin.map((v,i)=>v+t.u[i]*t.w+t.n[i]*t.t),t.origin.map((v,i)=>v+t.n[i]*t.t)];}
  else if(q.room===5&&living){const x=living.working_leaf_closed_bounds_mm;closed=[[x[0],x[1]],[x[3],x[1]],[x[3],x[4]],[x[0],x[4]]];}
  else closed=oldLeaf?.points;
  r.plan_features.push({kind:'door_opening_symbol',entity_id:q.id,room_id:q.room,points:[P(a,y0),P(b,y0),P(b,y1),P(a,y1)],jambs,closed_leaf:closed,swing:arc?{points:arc.points,radius_mm:arc.radius_mm,sweep:arc.sweep,status:arc.status,axis_status:arc.axis_status??'working_not_measured'}:null,width_mm:width,status:'individual_working_opening'});
 }
 const entryLeaf=r.plan_features.find(f=>f.entity_id==='entrance-main-door'&&f.kind==='door_leaf');
 if(entryLeaf){
  const entry=r.rooms.find(q=>q.id===3)?.measurement?.upper_entrance_recess?.entry_door;
  const p=entry.working_profile, survey=entry.owner_survey;
  const ys=entryLeaf.points.map(q=>q[1]),xs=entryLeaf.points.map(q=>q[0]);
  const low=Math.min(...ys),high=Math.max(...ys),outer=Math.max(...xs),width=high-low;
  const side=p.side_frame_width_mm,front=p.trim_face_world_x_mm;
  const points=[[front,low-side],[front,high+side],[outer,high+side],[outer,low-side]];
  const swing=survey.swing.direction==='outward'&&survey.swing.hinge_side_from_inside==='right'?
   {points:[[outer,low],[outer,high],[outer+width,low]],radius_mm:width,sweep:0,status:'owner_confirmed_outward_right_schematic_angle'}:null;
  r.plan_features.push({kind:'door_opening_symbol',entity_id:entryLeaf.entity_id,room_id:3,points,jambs:[[[front,low-side],[outer,low-side],[outer,low],[front,low]],[[front,high],[outer,high],[outer,high+side],[front,high+side]]],closed_leaf:entryLeaf.points,swing,width_mm:width,status:'owner_measured_entrance_leaf_and_recess'});
 }

 for(const a of r.architecture)if(a.id.startsWith('bedroom-entry-detail-'))a.material_id=profile.id;
 r.interior_door_template={...profile,instances:[{id:'bedroom-entry',room:1},...targets.map(d=>({id:d.id,room:d.room}))],pending_rooms:[6,7].filter(id=>!targets.some(d=>d.room===id)),scope:'interior room doors only; entrance excluded'};
}
// Photo 02/06/08: white enamel bathtub with rounded bowl, drain and overflow.
 // Use the archived envelope, not invented surveyed dimensions. Keep source object 1 for plans and inventory.
 function reconstructBathroomTub(db){
  const r=db.records,o=r.objects.find(q=>q.id===1);
  if(!o?.min||!o?.max||!o.tub_photo_profile)return;
  const [x,y,z]=o.min,[X,Y,Z]=o.max,W=X-x,D=Y-y,H=Z-z;
  if(!(W>600&&D>400&&H>250))return;
  const p=o.tub_photo_profile,prefix='bathroom-tub-photo-',N=96,M=N/4,triangles=[];
  // Explicit straight sides and independently rounded ends.
  function section(q){
   const [f,l,r,a,b,rl,rr,ry]=q;
   const L=x+l*W,R=X-r*W,A=y+a*D,B=Y-b*D,zz=z+f*H;
   const u=rl*W,v=rr*W,h=ry*D;
   assert(R>L&&B>A&&u+v<R-L&&2*h<B-A,'invalid tub photo section');
   const corners=[[R-v,B-h,v,0],[L+u,B-h,u,Math.PI/2],[L+u,A+h,u,Math.PI],[R-v,A+h,v,3*Math.PI/2]];
   return corners.flatMap(([cx,cy,rx,ang])=>Array.from({length:M},(_,i)=>{const a=ang+i*Math.PI/(2*(M-1));return [cx+rx*Math.cos(a),cy+h*Math.sin(a),zz];}));
  }
  const join=(A,B,arr=triangles)=>{for(let i=0;i<N;i++){const j=(i+1)%N;arr.push([A[i],A[j],B[j]],[A[i],B[j],B[i]]);}};
  const cap=(A,center,arr,reverse=false)=>{for(let i=0;i<N;i++){const B=A[(i+1)%N];arr.push(reverse?[center,B,A[i]]:[center,A[i],B]);}};
  const outer=p.outer_sections.map(section),inner=p.inner_sections.map(section),rings=[...outer,...inner];
  for(let i=0;i<rings.length-1;i++)join(rings[i],rings[i+1]);
  const bottom=inner.at(-1),bottomZ=bottom[0][2],cy=(bottom[0][1]+bottom[N/2][1])/2,drainX=x+W*p.drain_working_fraction_x;
  // Real hole in bowl floor, not a dark disc over enamel.
  const circle=(radius,zz)=>bottom.map(([a,b])=>{const t=Math.atan2(b-cy,a-drainX);return [drainX+radius*Math.cos(t),cy+radius*Math.sin(t),zz];});
  const outerDrain=circle(p.drain_working_outer_radius_mm,bottomZ),innerDrain=circle(p.drain_working_inner_radius_mm,bottomZ-1),drainWell=circle(p.drain_working_inner_radius_mm,bottomZ-5);
  assert(bottom.every(q=>Math.hypot(q[0]-drainX,q[1]-cy)>p.drain_working_outer_radius_mm),'drain does not fit bowl floor');
  join(bottom,outerDrain);
  cap(outer[0],[(x+X)/2,(y+Y)/2,outer[0][0][2]],triangles,true);
  const drain=[],dark=[];
  join(outerDrain,innerDrain,drain);join(innerDrain,drainWell,dark);cap(drainWell,[drainX,cy,bottomZ-5],dark);
  // Overflow cover follows the actual sloping faucet-end wall.
  const f=p.overflow_working_height_fraction,sections=p.inner_sections;
  const i=sections.findIndex((q,i)=>i+1<sections.length&&q[0]>=f&&sections[i+1][0]<=f);
  assert(i>=0,'overflow outside tub inner wall');
  const A=sections[i],B=sections[i+1],slope=W*(B[1]-A[1])/(H*(B[0]-A[0])),zz=z+f*H;
  const wallX=zz=>x+W*A[1]+slope*(zz-(z+H*A[0]));
  const radius=p.overflow_working_radius_mm,overflow=[],norm=Math.hypot(1,slope),cz=(y+Y)/2;
  const disc=Array.from({length:N},(_,i)=>{const a=i*2*Math.PI/N,h=zz+radius*Math.sin(a)/norm;return [wallX(h)+1,cz+radius*Math.cos(a),h];});
  cap(disc,[wallX(zz)+1,cz,zz],overflow);
  const shared={room_id:2,kind:'fixture',source_status:'photo_estimate_archive_envelope_not_measured',field_verified:false,render_only:true,source_refs:p.source_refs,source_object_id:1};
  r.architecture=r.architecture.filter(a=>!a.id.startsWith(prefix));
  r.architecture.push({id:prefix+'enamel',...shared,color:[240,238,230,255],triangles},{id:prefix+'drain-rim',...shared,color:[163,157,145,255],triangles:drain},{id:prefix+'drain-opening',...shared,color:[65,61,55,255],triangles:dark},{id:prefix+'overflow',...shared,color:[163,157,145,255],triangles:overflow});
  if(!o.archive_outline)o.archive_outline=o.outline.map(q=>q.map(v=>v.slice()));
  o.outline=[outer[2].map(q=>q.slice(0,2))];
  o.working_tub_geometry={source_status:p.source_status,outer_footprint_mm:o.outline[0],section_count:rings.length,drain_center_mm:[drainX,cy,bottomZ],overflow_center_mm:[wallX(zz)+1,cz,zz],actual_dimensions_mm:null};
  db.meta.skip_asset_ids=[...new Set([...db.meta.skip_asset_ids,1])];
 }
// Owner-confirmed interior floor junctions, 2026-12-15.
function completeDoorwayFloorTransitions(db){
 const r=db.records,room=id=>r.rooms.find(q=>q.id===id),floor=id=>r.floors.find(q=>q.id===room(id)?.geometry?.floor_id);
 const base=id=>r.architecture.find(q=>q.id===({2:'floor-room-2',4:'working-face-0',5:'floor-room-5',9:'floor-room-9'}[id]??('face-'+floor(id)?.id)));
 const zOf=a=>a?.triangles?.[0]?.[0]?.[2],z=zOf(base(4));
 if(!Number.isFinite(z))return;
 const policy=r.doorway_floor_policy??{source_status:'owner_confirmed_2026-12-15',continuous_wood_rooms:[1,4,5],flush_material_join_rooms:[6,7],bathroom_drop_mm:10};
 r.doorway_floor_policy=policy;
 r.architecture=r.architecture.filter(a=>!a.id.startsWith('shared-wood-floor-doorway-')&&!a.id.startsWith('doorway-floor-'));
 const shared=r.floor_finishes.find(f=>f.id==='apartment-shared-wood-floor'),tile=r.floor_finishes.find(f=>f.id==='entrance-wood-look-tile'),bath=r.floor_finishes.find(f=>f.room_id===2);
 if(!shared||!tile||!bath)return;
 const setZ=(a,h)=>{if(a)a.triangles=a.triangles.map(t=>t.map(p=>[p[0],p[1],h]));};
 const shift=(a,dz)=>{if(a)a.triangles=a.triangles.map(t=>t.map(p=>[p[0],p[1],p[2]+dz]));};
 const levels={};
 for(const id of [1,3,4,5,6,7,9]){
  const a=base(id);if(!a)continue;const old=zOf(a);levels[id]=old;setZ(a,z);
  for(const p of r.architecture.filter(q=>q.id.startsWith('shared-wood-floor-'+id+'-')))setZ(p,z);
  if(id===3)for(const p of r.architecture.filter(q=>q.id.startsWith('entrance-tile-floor-')))shift(p,z-old);
 }
 const bz=z-policy.bathroom_drop_mm;setZ(base(2),bz-.8);
 for(const a of r.architecture.filter(q=>q.id.startsWith('bathroom-photo-floor-')))setZ(a,bz);
 const obsolete=['face-3434118','face-3438278','face-3438305','living-entry-floor-level-junction','face-3440186'];
 for(const a of r.architecture)if(obsolete.includes(a.id))a.render_suppressed_by='owner-doorway-floor-policy';
 const living=room(5)?.geometry?.openings?.find(q=>q.kind==='door');
 if(living){living.level_difference_mm=0;living.floor_transition_status=policy.source_status;setZ(r.architecture.find(a=>a.id==='living-entry-floor-level-junction'),z);}
 const put=(id,roomId,p,h,wood,color,material)=>{const key=(wood?'shared-wood-floor-doorway-':'doorway-floor-')+id,q=p.map(v=>[...v,h]);r.architecture.push({id:key,room_id:roomId,kind:'finish',material_id:material,source_status:policy.source_status,field_verified:false,render_only:true,color,triangles:q.length===4?[[q[0],q[1],q[2]],[q[0],q[2],q[3]]]:triangulateFace([q],[0,0,1])});return key;};
 const wood=(id,roomId,p)=>put(id,roomId,p,z,true,shared.colors[0],shared.id);
 const other=(id,roomId,p,h,color,material)=>put(id,roomId,p,h,false,color,material);
 const transitions=[],note=(id,room_id,kind,delta,ids)=>transitions.push({id,room_id,kind,level_difference_mm:delta,surface_ids:ids,source_status:policy.source_status});
 const office=room(4)?.working,od=office?.door;
 if(od?.inner&&office.anchor){
  const [a,b]=od.inner,y=office.anchor[1],ring=floor(3).rings[0];
  const candidates=ring.filter(p=>p[0]>=od.outer[0]-.01&&p[0]<=od.outer[1]+.01&&p[1]<y&&y-p[1]<250).map(p=>p[1]);
  if(candidates.length){const near=Math.max(...candidates);note('office-detail-door',4,'continuous_wood',0,[wood('office',4,[[a,near],[b,near],[b,y],[a,y]])]);}
 }
 const bed=room(1)?.geometry?.openings?.find(q=>q.id==='bedroom-entry')?.working_opening_bounds_mm;
 if(bed){const [a,y,,b,Y]=bed,ring=floor(3).rings[0],edge=ring.filter(p=>Math.abs(p[0]-a)<.02||Math.abs(p[0]-b)<.02).filter(p=>Math.abs(p[1]-Y)<1),yA=edge.find(p=>Math.abs(p[0]-a)<.02)?.[1]??Y,yB=edge.find(p=>Math.abs(p[0]-b)<.02)?.[1]??Y;note('bedroom-entry',1,'continuous_wood',0,[wood('bedroom',1,[[a,y],[b,y],[b,yB],[a,yA]])]);}
 if(living)note('living-entry',5,'continuous_wood',0,[]);
 const bo=room(2)?.geometry?.openings?.find(q=>q.kind==='door'&&q.side==='entrance');
 if(bo?.swing){
  const [x,y1]=bo.swing.hinge_world_xy_mm,y0=bo.swing.free_edge_closed_world_xy_mm[1],ring=floor(3).rings[0],near0Point=ring.find(p=>Math.abs(p[1]-y0)<2&&p[0]>x&&p[0]-x<200),near1Point=ring.find(p=>Math.abs(p[1]-y1)<2&&p[0]>x&&p[0]-x<200),near0=near0Point?.[0],near1=near1Point?.[0];
  if(Number.isFinite(near0)&&Number.isFinite(near1)){
   // Clip the actual corridor edge chain, retaining its corner at the
   // jamb. Joining only the two approximate end points leaves a sliver.
   const i=ring.indexOf(near0Point),j=ring.indexOf(near1Point);
   assert(i>0&&j>=i&&j+1<ring.length,'Bathroom corridor floor chain missing');
   const chain=ring.slice(i-1,j+2),edge=[];
   for(let k=0;k+1<chain.length;k++){
    const [P,Q]=chain.slice(k,k+2),lo=Math.max(y0,P[1]),hi=Math.min(y1,Q[1]);
    if(hi<=lo)continue;
    const at=y=>[y===P[1]?P[0]:y===Q[1]?Q[0]:P[0]+(Q[0]-P[0])*(y-P[1])/(Q[1]-P[1]),y];
    const A=at(lo),B=at(hi);
    if(edge.length)assert(Math.hypot(edge.at(-1)[0]-A[0],edge.at(-1)[1]-A[1])<1e-8,'Bathroom floor chain discontinuity');
    else edge.push(A);
    edge.push(B);
   }
   assert(edge.length>=2&&edge[0][1]===y0&&edge.at(-1)[1]===y1,'Bathroom floor chain does not span doorway');
   const mid=x+(Math.min(near0,near1)-x)/2;
   assert(edge.every(p=>p[0]>mid),'Bathroom corridor floor edge crosses material joint');
   const ids=[wood('bathroom-hall',3,[[mid,y0],...edge,[mid,y1]]),other('bathroom-tile',2,[[x,y0],[mid,y0],[mid,y1],[x,y1]],bz,bath.colors[0],bath.id)];
   const a=[mid,y0,bz],b=[mid,y1,bz],c=[mid,y1,z],d=[mid,y0,z],id='doorway-floor-bathroom-step';
   r.architecture.push({id,room_id:2,kind:'finish',material_id:bath.id,source_status:policy.source_status,field_verified:false,render_only:true,color:bath.colors[0],triangles:[[a,b,c],[a,c,d]]});ids.push(id);
   note('bathroom-door-63',2,'bathroom_step',policy.bathroom_drop_mm,ids);bo.floor_transition_status=policy.source_status;bo.level_difference_mm=policy.bathroom_drop_mm;
  }
 }
 const kitchen=room(7)?.geometry?.openings?.find(q=>q.id==='kitchen-entry')?.working_opening_bounds_mm;
 if(kitchen){
  const [a,y,,b,Y]=kitchen,mid=(y+Y)/2,ring=floor(3).rings[0];
  // The actual corridor boundary is slightly oblique. Use the existing
  // floor edge, not the rectangular frame envelope, as the finish seam.
  const edges=ring.slice(0,-1).map((p,i)=>[p,ring[i+1]]).filter(([p,q])=>Math.min(p[0],q[0])<=a&&Math.max(p[0],q[0])>=b&&p[0]!==q[0]&&Math.max(Math.abs(p[1]-y),Math.abs(q[1]-y))<1);
  assert(edges.length===1,'Kitchen entry corridor floor edge not unique');
  const [P,Q]=edges[0],at=x=>P[1]+(Q[1]-P[1])*(x-P[0])/(Q[0]-P[0]),nearA=at(a),nearB=at(b);
  assert(nearA<mid&&nearB<mid,'Kitchen entry corridor edge crosses material joint');
  const ids=[other('kitchen-hall',3,[[a,nearA],[b,nearB],[b,mid],[a,mid]],z,tile.colors[0],tile.id),other('kitchen-room',7,[[a,mid],[b,mid],[b,Y],[a,Y]],z,base(7).color,'kitchen-floor')];
  note('kitchen-entry',7,'flush_material_joint',0,ids);
 }
 if(room(6)?.geometry?.openings?.some(q=>q.id==='shower-entry'))note('shower-entry',6,'flush_material_joint',0,[]);
 // The shower leaf and frame are already derived from the finished floor; do not shift either after fitting.
 r.doorway_floor_transitions=transitions;
}
// Shared exterior construction derived from the office reference assembly.
// The facade is generated before the bedroom ceiling mesh. Resolve its
// height from the same observation and physical floor, never a cached
// ceiling from a previous openDatabase pass.
function bedroomCeilingDatum(db){
 const r=db.records,g=db.survey.photo_surveys.find(q=>q.feature_id==='bedroom-photo-survey-2026-12-16')?.geometry_verification;
 const measured=g?.actual_finished_ceiling_mm,rule=g?.ceiling_resolution,uniform=db.survey.uniform_finished_ceiling;
 const h=rule&&uniform?.id===rule.source_ref?uniform.height_mm:measured;
 if(h==null)return null;
 const room=r.rooms.find(q=>q.id===1),floor=r.floors.find(q=>q.id===room.geometry.floor_id),mesh=r.architecture.find(q=>q.id==='face-'+floor.id);
 assert(Number.isFinite(h)&&h>0&&mesh?.triangles.length,'BR-03 measured ceiling and physical floor');
 const z=mesh.triangles[0][0][2],Z=z+h;
 assert(mesh.triangles.flat().every(p=>Math.abs(p[2]-z)<1e-6),'BR-03 level floor datum');
 return {room,floor,mesh,z,Z,h,measured,rule};
}
// BR-Q01c/d: resolve the measured opening from the existing common
// west finished plane, without relocating the unresolved opposite partition.
function solveBedroomEndWindowOpening(db){
 const r=db.records,s=r.exterior_wall_template?.windows.find(q=>q.id===3435245),g=db.survey.photo_surveys.find(q=>q.feature_id==='bedroom-photo-survey-2026-12-16')?.geometry_verification;
 const a=g?.window_corner_observation,b=g?.end_window_chain_observation;
 if(!s||a?.status!=='owner_measured'||b?.status!=='owner_measured_components')return;
 const west=r.architecture.find(q=>q.id===a.reference_ids[0]),x=west.triangles[0][0][0],old=[s.lo,s.hi],target=[x+a.distance_mm,x+a.distance_mm+b.opening_width_mm];
 assert(west.triangles.flat().every(p=>p[0]===x)&&target[0]>x&&target[1]>target[0]&&target[1]<r.rooms.find(q=>q.id===1).geometry.bounds[2],'Bedroom measured opening fits existing working shell');
 // Move existing reveal nodes and their attached faces; room boundaries,
 // adjacent window and frame depth stay fixed. Archive on disk is intact.
 const mapX=v=>Math.abs(v-old[0])<.01?target[0]:Math.abs(v-old[1])<.01?target[1]:v;
 const move=p=>[mapX(p[0]),...p.slice(1)];
 const ids=[3434432,3434445,3434473,3434774,3434794,3435245,3435259,3435265,3435273,3435313,3435332,3435339,3435345,3435453,3435460,3435468,3435474,3435480,3436005,3436013,3436021];
 for(const q of r.architecture.filter(q=>ids.includes(Number(q.id.slice(5)))))q.triangles=q.triangles.map(tr=>tr.map(move));
 for(const q of r.walls.filter(q=>['wall-section-4','wall-section-8'].includes(q.id)))q.rings=q.rings.map(ring=>ring.map(p=>p[1]<=s.inside+.01?move(p):p));
 for(const q of r.segments.filter(q=>ids.includes(q.id))){q.a=move(q.a);q.b=move(q.b);q.length=Math.hypot(q.b[0]-q.a[0],q.b[1]-q.a[1]);q.source_status='derived_from_measured_bedroom_opening';}
 for(const q of r.measurements.filter(q=>[3434106,3434111,3434115,3435487,3435488].includes(q.id)&&q.observed_mm==null)){q.a=move(q.a);q.b=move(q.b);q.source_status='calculated_working';}
 s.lo=target[0];s.hi=target[1];s.opening_source_refs=[a.id,b.id];s.opening_status='owner_relative_dimensions_working_common_west_datum';
 const w=r.windows.find(q=>q.id===s.id);w.width=target[1]-target[0];w.opening_source_refs=s.opening_source_refs.slice();
}
function syncBedroomEndWindowProjections(db){
 const r=db.records,s=r.exterior_wall_template?.windows.find(q=>q.id===3435245);
 if(!s?.opening_source_refs)return;
 const get=id=>r.architecture.find(q=>q.id==='face-'+id)?.triangles;
 for(const f of r.faces.filter(q=>[3434445,3435259,3435313,3435332,3436013,3436021].includes(q.id))){
  const ts=get(f.id),seg=r.segments.find(q=>q.id===f.id),rev=f.normal[1]>0,pts=ts.flat(),origin=seg?.a[0]??(rev?ext(pts,0)[1]:ext(pts,0)[0]),anchor=rev?ext(pts,0)[1]:ext(pts,0)[0];
  const p=projectedWallOutline(ts,0,rev);f.loops=p.rings.map(ring=>ring.slice(0,-1).map(([u,z])=>[u+(rev?origin-anchor:anchor-origin),z]));f.source_status='derived_from_canonical_3d_face';
 }
 const groups=['8','42','43','44','45','48','49','50','51','56','57','58','59','84','85','86','87'];
 for(const e of r.elevations.filter(q=>groups.includes(q.id))){
  const v=e.geometry,ts=v.faces.flatMap(id=>get(id)||[]),axis=['43','44','50','56','57','58'].includes(e.id)?1:0,rev=['45','48','84'].includes(e.id);
  const p=projectedWallOutline(ts,axis,rev);v.rings=[p.rings];v.width=p.width;v.height=p.height;v.plane_offset=Math.sign(v.plane_offset)*ts[0][0][1-axis];v.source_status='derived_from_canonical_3d_face_projection';
 }
}

function syncSharedExteriorWalls(db){
 const r=db.records,t=r.exterior_wall_template;if(!t)return;
 const reference=r.rooms.find(q=>q.id===t.reference_room_id)?.working?.exterior;
 const F=t.frame_depth_mm,E=t.external_reveal_mm,defaultT=reference?.left_thickness_mm??(t.default_internal_reveal_mm+F+E),defaultD=defaultT-F-E;
 t.common_wall_thickness_mm=defaultT;t.default_internal_reveal_mm=defaultD;t.thickness_status='derived_from_office_side_section_not_field_measured';
 const pre='shared-exterior-',status='owner_requested_office_reference_working_geometry';
 assert([defaultD,F,E,defaultT].every(v=>Number.isFinite(v)&&v>0),'common exterior section');
 r.architecture=r.architecture.filter(a=>!a.id.startsWith(pre));r.walls=r.walls.filter(a=>!a.id.startsWith(pre));
 const run=t.facade_runs?.find(q=>q.id==='west-bedroom-bath-office');
 const facade=run? r.rooms.find(q=>q.id===run.reference_room_id)?.working?.exterior?.[run.reference_plane]:null;
 if(run)assert(Number.isFinite(facade),'common west facade reference plane');
 const quad=(A,B,C,D)=>[[A,B,C],[A,C,D]],put=(id,kind,triangles,color,extra={})=>r.architecture.push({id,kind,triangles,color,source_status:status,field_verified:false,...extra});
 const wallColor=[235,235,229,255],frameColor=[247,246,242,255],glassColor=[178,209,221,95],sillColor=[241,241,234,255];
 const box=(P,a,b,d,e,l,h)=>{const A=P(a,d,l),B=P(b,d,l),C=P(b,e,l),D=P(a,e,l),Q=P(a,d,h),R=P(b,d,h),S=P(b,e,h),U=P(a,e,h);return [...quad(A,D,C,B),...quad(Q,R,S,U),...quad(A,B,R,Q),...quad(B,C,S,R),...quad(C,D,U,S),...quad(D,A,Q,U)];};
 const suppress=(ids,key)=>{for(const a of r.architecture)if(ids.some(id=>a.source_ref===id||a.id==='face-'+id))a.render_suppressed_by=key;};
 const pier=(id,ring,room,refs,z0,z1)=>r.walls.push({id:pre+id,rings:[ring],room_ids:room?[room]:[],source_status:status,field_verified:false,vertical_range_mm:[z0,z1],source_refs:refs});
 for(const s of t.windows){
  const w=r.windows.find(w=>w.id===s.id),room=r.rooms.find(o=>o.id===s.room);if(!w||!room)continue;
  const {axis,sign,inside,lo,hi,bottom,top}=s,onRun=run?.window_ids.includes(s.id),northReference=s.room===5&&axis===1&&sign===1?reference?.outer_end_y_mm:null,T=onRun?(facade-inside)*sign:Number.isFinite(northReference)?(northReference-inside)*sign:defaultT,D=T-F-E;
  assert(D>0,'positive internal reveal on common facade');
  const P=(a,d,z)=>axis===0?[inside+sign*d,a,z]:[a,inside+sign*d,z],at=d=>inside+sign*d;
  const oldDepth=Math.abs(s.old_outer-inside),z0=17.070033,z1=(s.room===1?bedroomCeilingDatum(db)?.Z:room.geometry?.ceiling?.world_z_mm)??2518.070033,base=s.prefix,common={room_id:s.room,parent_window_id:s.id,render_only:true};
  assert(hi>lo&&top>bottom&&oldDepth<T,'common exterior opening');
  suppress([...s.outer_faces,...s.reveal_faces],pre+s.id);
  r.architecture=r.architecture.filter(a=>!(a.id===base+'-glazing'||a.id.startsWith(base+'-frame-')||a.id===base+'-sill'));
  const [a,b]=s.span,rects=[[a,lo,z0,z1],[hi,b,z0,z1],[lo,hi,z0,bottom],[lo,hi,top,z1]];
  if(s.room===2)put(pre+s.id+'-inner','wall',rects.filter(q=>q[1]>q[0]&&q[3]>q[2]).flatMap(([a,b,l,h])=>quad(P(a,0,l),P(b,0,l),P(b,0,h),P(a,0,h))),wallColor,{room_id:s.room,parent_window_id:s.id});
   put(pre+s.id+'-outer','wall',rects.filter(q=>q[1]>q[0]&&q[3]>q[2]).flatMap(([a,b,l,h])=>quad(P(a,T,l),P(b,T,l),P(b,T,h),P(a,T,h))),wallColor,{room_id:s.room,parent_window_id:s.id});
  for(const [i,[l,h]] of [[a,lo],[hi,b]].entries()){
   if(h<=l)continue;const ring=[P(l,0,0),P(h,0,0),P(h,T,0),P(l,T,0)].map(p=>p.slice(0,2));ring.push(ring[0]);
   pier(s.id+'-pier-'+i,ring,s.room,[s.id],z0,z1);
  }
  // Continue the existing bedroom end return through the common exterior
  // pier extension. Derive the new surface from the same pier edge as plan.
  if(s.id===3435245){
   const end=r.architecture.find(q=>q.id==='face-3435997'),ring=r.walls.find(q=>q.id===pre+s.id+'-pier-1')?.rings[0];
   assert(end?.triangles?.length&&ring&&!end.render_suppressed_by,'bedroom exterior return source');
   const pts=end.triangles.flat(),u=axis===1?0:1,v=1-u,depths=pts.map(p=>(p[v]-inside)*sign);
   assert(pts.every(p=>Math.abs(p[u]-b)<1e-8)&&Math.abs(Math.min(...depths))<1e-8&&Math.abs(Math.max(...depths)-oldDepth)<1e-8,'bedroom return source must meet existing end pier');
   const low=Math.max(z0,Math.min(...pts.map(p=>p[2]))),high=Math.min(z1,Math.max(...pts.map(p=>p[2])));
   const edge=ring.filter(p=>Math.abs(p[u]-b)<1e-8),outerDepth=Math.max(...edge.map(p=>(p[v]-inside)*sign));
   assert(edge.length===2&&outerDepth>oldDepth&&high>low,'bedroom derived return bounds');
   put(pre+s.id+'-end-return','wall',quad(P(b,outerDepth,low),P(b,oldDepth,low),P(b,oldDepth,high),P(b,outerDepth,high)),wallColor,{room_id:s.room,parent_window_id:s.id,source_refs:[end.id,pre+s.id+'-pier-1'],source_status:'derived_from_existing_bedroom_end_return_and_common_exterior_pier'});
  }
  put(pre+s.id+'-wall-caps','wall',[...quad(P(a,oldDepth,z0),P(b,oldDepth,z0),P(b,T,z0),P(a,T,z0)),...quad(P(a,oldDepth,z1),P(b,oldDepth,z1),P(b,T,z1),P(a,T,z1))],wallColor,{room_id:s.room,parent_window_id:s.id});
  put(pre+s.id+'-reveals','reveal',[...quad(P(lo,0,bottom),P(lo,T,bottom),P(lo,T,top),P(lo,0,top)),...quad(P(hi,T,bottom),P(hi,0,bottom),P(hi,0,top),P(hi,T,top)),...quad(P(lo,0,top),P(lo,T,top),P(hi,T,top),P(hi,0,top)),...quad(P(lo,T,bottom),P(lo,D,bottom),P(hi,D,bottom),P(hi,T,bottom))],wallColor,common);
  const p=Math.min(t.frame_face_width_mm,(hi-lo)/8,(top-bottom)/8);
  for(const [id,l,h,zl,zh] of [['bottom',lo,hi,bottom,bottom+p],['top',lo,hi,top-p,top],['left',lo,lo+p,bottom+p,top-p],['right',hi-p,hi,bottom+p,top-p]])put(base+'-frame-'+id,'frame',box(P,l,h,D,D+F,zl,zh),frameColor,common);
  put(base+'-glazing','glass',quad(P(lo,D+F/2,bottom),P(hi,D+F/2,bottom),P(hi,D+F/2,top),P(lo,D+F/2,top)),glassColor,{...common,plane_status:'window_depth_visual_estimate_not_measured'});
  const proj=t.default_sill_projection_mm,th=s.sill_object_id?42:t.default_sill_thickness_mm,profile=db.survey.window_sill_profile;
  if(s.sill_object_id){
   const o=r.photo_objects.find(q=>q.id===s.sill_object_id),old=o.parts[0],sillLo=old[1],sillHi=old[1]+old[4];
   // One stepped wooden sill, from the frame to the front edge. The two
   // rectangles describe one solid; the renderer emits only its union boundary.
   assert(axis===0&&sign===-1&&sillLo<=lo&&sillHi>=hi,'bathroom sill footprint');
   o.parts=[[inside,sillLo,bottom-th,proj,sillHi-sillLo,th,old[6],...old.slice(7)],[at(D),lo,bottom-th,D,hi-lo,th,old[6],...old.slice(7)]];
   o.part_shapes=['box','box'];
   o.preview_bounds=[[at(D),sillLo,bottom-th],[inside+proj,sillHi,bottom]];o.plan_rings=rectangleOutline(o.parts.map(([x,y,z,w,d])=>[x,y,x+w,y+d]));
   o.window_sill={parent_window_id:s.id,source_status:status,working_projection_mm:proj,working_reveal_depth_mm:D,actual_dimensions_mm:null,continuous_wooden_solid:true};
   // No separate architecture sill: object 1022 owns the entire visible board.
  }else{
   if(profile){
    const ring=[[lo-22,-proj],[hi+22,-proj],[hi+22,0],[hi,0],[hi,D],[lo,D],[lo,0],[lo-22,0]].map(([u,v])=>P(u,v,0).slice(0,2));
    const inward=axis===0?[sign,0]:[0,sign],id=base+'-sill';
    put(id,'sill',continuousPvcSill(ring,inward,bottom,th,profile),profile.color,{...common,material_id:profile.id,plan_ring:ring,fascia_height_mm:profile.fascia_height_mm});
    r.plan_features=r.plan_features.filter(q=>q.entity_id!==id);r.plan_features.push({kind:'sill',entity_id:id,room_id:s.room,points:ring,status:'working_typical_pvc_profile'});
    w.sill_profile={entity_id:id,plan_ring:ring,fascia_height_mm:profile.fascia_height_mm,body_thickness_mm:th};
   }else{
    put(base+'-sill','sill',box(P,lo,hi,0,D,bottom-th,bottom),sillColor,common);
    put(pre+s.id+'-sill-projection','sill',box(P,lo-22,hi+22,-proj,0,bottom-th,bottom),sillColor,common);
   }
  }
  w.archive_section_rings??=w.rings;w.rings=[[[...P(lo,0,0).slice(0,2)],[...P(lo,T,0).slice(0,2)],[...P(hi,T,0).slice(0,2)],[...P(hi,0,0).slice(0,2)],[...P(lo,0,0).slice(0,2)]]];w.depth=T;
  w.section={...w.section,template_id:t.id,internal_reveal_mm:D,internal_reveal_status:status,frame_depth_mm:F,external_reveal_mm:E,wall_thickness_mm:T,wall_thickness_status:status};
  w.frame_line=[P(lo,D+F/2,0).slice(0,2),P(hi,D+F/2,0).slice(0,2)];
   w.frame_profile_polygon=[P(lo,D,0),P(hi,D,0),P(hi,D+F,0),P(lo,D+F,0)].map(p=>p.slice(0,2));
   w.exterior_geometry_status=status;w.working_section={inside_plane_mm:inside,frame_inside_plane_mm:at(D),frame_outside_plane_mm:at(D+F),outside_plane_mm:at(T),axis,sign,actual_wall_thickness_mm:null,source_status:status};
  if(s.room===5){const op=room.geometry.openings.find(q=>q.kind==='window');if(op){op.opening_bounds_world_mm=[lo,inside,bottom,hi,at(T),top];const q=op.working_detail;q.frame_plane_y_mm=at(D+F/2);q.frame_plane_status=status;q.source_status=status;q.sill={...q.sill,projection_into_room_mm:proj,thickness_mm:th,fascia_height_mm:profile?.fascia_height_mm??th,plan_ring:w.sill_profile?.plan_ring,depth_mm:D+proj,working_bounds_mm:[lo,inside-proj,bottom-th,hi,at(D),bottom]};}}
 }
 const bedSpec=t.windows.find(q=>q.id===3435302),bathSpec=t.windows.find(q=>q.id===3434296);
 const bridges=[{id:'west-bedroom-bath',a:5922.557127,b:6167.307638,x0:run?facade:195.462856-defaultT,x1:run?facade:218.462856-defaultT,old0:bedSpec.old_outer,old1:bathSpec.old_outer,refs:[3435401]},
 {id:'west-bath-office',a:8467.294947,b:8782.246255,x0:run?facade:218.462856-defaultT,x1:run?facade:-174.112206,old0:bathSpec.old_outer,old1:11.462856,refs:[3436331,3436504,3435567,3436303,3436312,3436497,3436699,3436706,3436715]}];
 for(const b of bridges){
  const core=run?run.inside_plane_mm:null;
  const A=[b.x0,b.a],B=[b.x1,b.b],C=[Number.isFinite(core)?core:b.old1,b.b],D=[Number.isFinite(core)?core:b.old0,b.a],ring=[A,B,C,D,A],z0=17.070033,z1=2518.070033;
  pier(b.id,ring,null,b.refs,z0,z1);suppress(b.refs,pre+b.id);
  put(pre+b.id+'-skin','wall',[...quad([...A,z0],[...B,z0],[...B,z1],[...A,z1]),...quad([...A,z1],[...B,z1],[...C,z1],[...D,z1]),...quad([...A,z0],[...D,z0],[...C,z0],[...B,z0])],wallColor);
 }
 const x=run?facade:195.462856-defaultT,y=136-defaultT,corner=[[x,y],[bedSpec.old_outer,y],[bedSpec.old_outer,0],[x,0],[x,y]];
 pier('bedroom-corner',corner,1,[],17.070033,2518.070033);
 put(pre+'bedroom-corner-skin','wall',box((u,d,z)=>[u,d,z],x,bedSpec.old_outer,y,0,17.070033,2518.070033),wallColor,{room_id:1});
 db.meta.skip_asset_ids=[...new Set([...db.meta.skip_asset_ids,50])];
}

// Derived architectural cut: union the canonical wall sections, not their individual outlines.
// Split every crossing before classifying each edge against the occupied material.

 // The kitchen east wall's archive section stops 90 mm short of the next
 // section, although its outer CAD face and the kitchen floor continue.
 // Rebuild this junction from those actual canonical coordinates.
function reconcileKitchenEastWall(db){
 const r=db.records,room=r.rooms.find(q=>q.id===7),floor=r.floors.find(q=>q.id===room.geometry.floor_id);
 const face=id=>r.architecture.find(q=>q.id===id),old=face('face-3439640'),outer=face('face-3439221'),cap=face('face-3439214'),next=face('face-3440211');
 const wall=r.walls.find(q=>q.id==='wall-section-2'),inferred=r.uncertain_walls.find(q=>q.source_face===3435731);
 if(!floor||!old||!outer||!cap||!next||!wall||!inferred)return;
 const pts=a=>a.triangles.flat(),min=(p,i)=>Math.min(...p.map(v=>v[i])),max=(p,i)=>Math.max(...p.map(v=>v[i]));
 const x=max(floor.rings.flat(),0),start=min(floor.rings.flat(),1),end=min(pts(next),1),outerX=max(pts(outer),0),oldEnd=max(pts(old),1);
 const z0=min(pts(old),2),z1=max(pts(old),2);
 assert(outerX>x&&end>start&&Math.abs(min(pts(next),0)-x)<.02&&Math.abs(max(pts(outer),1)-end)<.02,'kitchen east wall archival constraints');
 const quad=(A,B,C,D)=>[[A,B,C],[A,C,D]];
 old.triangles=quad([x,start,z0],[x,end,z0],[x,end,z1],[x,start,z1]);
 old.source_status='derived_from_kitchen_floor_and_adjacent_archive_face';old.field_verified=false;
 // The old end face is internal to the continuous wall, not an exposed wall end.
 cap.render_suppressed_by='kitchen-east-continuous-wall';
 // The return node lies on the former east plane but is a distinct
 // physical corner. Preserve it when its adjacent new corner exists.
 const southReturnFace=face('face-3440259'),southReturnX=southReturnFace?max(pts(southReturnFace),0):null;
 wall.rings=wall.rings.map(ring=>ring.map((p,i)=>{
  const next=ring[i+1];
  if(southReturnX!==null&&p[0]===southReturnX&&p[1]===start&&next?.[0]===x&&next[1]===start)return p;
  return Math.abs(p[1]-oldEnd)<.02?[p[0]>outerX-1?outerX:x,end]:p[1]>=start-.01&&Math.abs(p[0]-10864.357352)<.02?[x,p[1]]:p;
 }));
 wall.source_status='derived_from_kitchen_floor_and_adjacent_archive_face';
 // The inferred cap section was rounded to 0.01 mm in the archive.
 // Derive its existing footprint from the exact source planes instead of
 // letting a second rounded polygon penetrate the clear kitchen floor.
 // The gap between inner-face spans remains an unverified inference; this
 // precision repair neither adds a new mesh nor confirms that gap is solid.
 const upperCap=face('face-3435731'),farInner=face('face-3439559');
 if(upperCap&&farInner){
  const cp=pts(upperCap),fp=pts(farInner),np=pts(next);
  const a=min(cp,0),b=max(cp,0),lo=min(cp,1),hi=max(cp,1),gapLo=max(np,1),gapHi=min(fp,1);
  assert(Math.abs(a-x)<1e-6&&Math.abs(b-outerX)<1e-6&&Math.abs(lo-end)<1e-6&&Math.abs(min(fp,0)-a)<1e-6&&Math.abs(max(fp,0)-a)<1e-6&&Math.abs(max(fp,1)-hi)<1e-6&&lo<gapLo&&gapLo<gapHi&&gapHi<hi,'inferred kitchen cap and adjacent faces');
  inferred.rings=[[[a,gapLo],[a,lo],[b,lo],[b,hi],[a,hi],[a,gapHi],[a,gapLo]]];
  inferred.source_refs=['face-3435731','face-3440211','face-3439559'];
  inferred.source_status='cap_supported_section_inference_exact_source_planes';
  inferred.field_verified=false;
 }
 // Both lower kitchen-side masonry sections use the same exact finished
 // plane as the floor and the existing south wall faces. Do not shift the
 // opposite (corridor) face until its own physical chain is reconciled.
 const southFaces=['face-3440198','face-3440192','face-3440259'].map(face),southPier=r.walls.find(q=>q.id==='wall-section-15'),pierJamb=face('face-3439614');
 if(southFaces.every(Boolean)&&southPier&&pierJamb){
  const Y=min(pts(southFaces[0]),1),jamb=pts(pierJamb);
  assert(Y===start&&southFaces.every(q=>min(pts(q),1)===Y&&max(pts(q),1)===Y)&&max(jamb,1)===Y,'kitchen south finished plane sources');
  const align=(q,refs)=>{
   let count=0;
   q.rings=q.rings.map(ring=>ring.map(p=>{if(Math.abs(p[1]-Y)<.01){count++;return [p[0],Y];}return p;}));
   assert(count>=2,'missing kitchen south section vertices '+q.id);
   q.source_refs=[...new Set([...(q.source_refs||[]),...refs])];q.field_verified=false;
  };
  align(wall,['face-3439640','face-3439221','face-3440198','face-3440192','face-3440259']);
  align(southPier,['face-3439614','face-3437189']);
  southPier.source_status='calculated_from_existing_kitchen_south_finished_plane';
 }
 // Match the exact existing north end and the shared wall-0 contact.
 const northEnd=face('face-3435718'),northContact=face('face-3435710');
 if(northEnd&&northContact){
  const n=pts(northEnd),c=pts(northContact),ny=min(n,1),nx=min(n,0),nX=max(n,0);
  assert(max(n,1)===ny&&min(c,0)===nx&&max(c,0)===nx&&min(c,1)===ny&&nX===outerX,'shower east end source junction');
  const cy=max(c,1),ring=wall.rings[0];
  const i=ring.findIndex(p=>Math.abs(p[0]-nX)<.01&&p[1]>=ny-.01&&p[1]<=cy+.01);
  const j=ring.findIndex(p=>Math.abs(p[0]-nx)<.01&&p[1]>=ny-.01&&p[1]<=cy+.01);
  assert(i>=0&&j>=0&&j===i+1,'shower east end section endpoints');
  ring[i]=[nX,ny];ring[j]=[nx,ny];
  // Retain the intermediate source node on the common contact as well.
  if(cy>ny&&!(ring[j+1][0]===nx&&ring[j+1][1]===cy))ring.splice(j+1,0,[nx,cy]);
  wall.north_end={edge:[[nx,ny],[nX,ny]],source_refs:[northEnd.id,northContact.id,outer.id],field_verified:false};
 }
 // Derive the missing kitchen return skin from the existing section,
 // clear floor corner and adjacent vertical faces under the archive cap.
 const south=face('face-3440259'),roof=face('face-3440064'),floorMesh=face('face-'+floor.id),returnId='kitchen-south-east-return';
 if(south&&roof&&floorMesh){
  const sp=pts(south),rp=pts(roof),fp=pts(floorMesh),sx=max(sp,0),sy=min(sp,1),sz=max(sp,2);
  const A=[sx,sy],B=[x,start],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const inTriangle=(p,t)=>{const c=t.map((a,i)=>{const b=t[(i+1)%3];return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);});return c.every(v=>v>=-1e-6)||c.every(v=>v<=1e-6);};
  assert(sx<x&&sy===start&&max(sp,1)===sy&&sz===z1&&min(fp,2)===z0&&max(fp,2)===z0&&min(rp,2)===z1&&max(rp,2)===z1,'kitchen south return source planes');
  assert([A,B].every(p=>rp.some(q=>Math.abs(q[0]-p[0])<1e-8))&&[0,.25,.5,.75,1].every(t=>roof.triangles.some(tr=>inTriangle([mix(sx,x,t),sy],tr))),'kitchen south return archive cap support');
  assert(fp.some(p=>dist(p,B)<1e-8)&&old.triangles.flat().some(p=>dist(p,B)<1e-8),'kitchen south return floor and east wall junction');
  const ring=wall.rings[0],i=ring.findIndex((p,i)=>dist(p,B)<1e-8&&Math.abs(ring[(i+ring.length-1)%ring.length][1]-sy)<1e-8);
  assert(i>0,'kitchen south return section boundary');
  if(dist(ring[i-1],A)>1e-8){assert(ring[i-1][0]<sx,'kitchen south return source order');ring.splice(i,0,A);}
  const refs=[south.id,old.id,roof.id,floorMesh.id];
  wall.south_east_return={edge:[A,B],z_range_mm:[z0,z1],source_refs:refs,field_verified:false};
  r.architecture=r.architecture.filter(q=>q.id!==returnId);
  r.architecture.push({id:returnId,kind:'wall',room_id:7,triangles:quad([...A,z0],[...B,z0],[...B,z1],[...A,z1]),color:south.color,source_refs:refs,source_status:'calculated_from_existing_floor_and_wall_boundary_archive_cap',field_verified:false});
 }
 const skinId='kitchen-east-outer-skin';
 r.architecture=r.architecture.filter(q=>q.id!==skinId);
 const upper=max(floor.rings.flat(),1);
 // The missing outside surface is bounded by the existing roof-cap inference
 // and the interior kitchen face. Do not extend it into the balcony.
 r.architecture.push({id:skinId,kind:'wall',room_id:7,triangles:quad([outerX,end,z0],[outerX,upper,z0],[outerX,upper,z1],[outerX,end,z1]),color:outer.color,source_refs:[3435731,3439221,3440211],source_status:'calculated_from_archive_cap_and_room_floor',field_verified:false});
 // Owner photos establish a continuous visible end wall, not its outside
 // position. The existing cap-derived plan remains the working footprint.
 // Derive its previously missing outer skin from the SAME footprint and
 // archived terminal face, without inventing a measurement or hidden solid.
 const balconySkinId='balcony-east-outer-working-skin';
 r.architecture=r.architecture.filter(q=>q.id!==balconySkinId);
 const observation=db.survey.p0_junction_photo_observation;
 const terminal=face('face-3439537'),capSource=face('face-3435731');
 if(observation?.balcony?.end_wall_visible_continuity===true&&terminal&&capSource){
  const ring=inferred.rings[0],outside=ring.filter(p=>p[0]===outerX);
  const Y=max(outside,1),bottom=min(pts(terminal),2),top=max(pts(terminal),2);
  assert(outside.length===2&&max(pts(capSource),0)===outerX&&max(pts(capSource),1)===Y&&min(pts(terminal),1)===Y&&max(pts(terminal),1)===Y&&max(pts(terminal),0)===outerX&&min(pts(capSource),2)===top&&bottom===z0&&top>bottom&&Y>upper,'balcony working outer skin source contact');
  const refs=[inferred.id,capSource.id,terminal.id,skinId];
  const edge=[[outerX,upper],[outerX,Y]];
  r.architecture.push({id:balconySkinId,kind:'wall',room_id:8,triangles:quad([...edge[0],bottom],[...edge[1],bottom],[...edge[1],top],[...edge[0],top]),color:outer.color,source_refs:refs,source_status:'calculated_working_outer_skin_from_archive_not_field_measured',field_verified:false});
  inferred.balcony_outer_working_skin={id:balconySkinId,edge,z_range_mm:[bottom,top],source_refs:refs,photo_observation_id:observation.id,field_verified:false,hidden_solid_verified:false,actual_thickness_mm:null};
 }else delete inferred.balcony_outer_working_skin;
 r.kitchen_east_wall_audit={inside_plane_mm:x,outside_plane_mm:outerX,section_thickness_mm:outerX-x,junction_y_mm:end,source_refs:[3439640,3439221,3439214,3440211,3435731],field_verified:false};
}


function reconcileMeasuredWallCuts(db){
 const r=db.records,pre='derived-wall-cut-';
 r.walls=r.walls.filter(q=>!q.id.startsWith(pre));
 const points=id=>r.architecture.find(q=>q.id===id&&!q.render_suppressed_by)?.triangles.flat();
 const range=(p,j)=>[Math.min(...p.map(v=>v[j])),Math.max(...p.map(v=>v[j]))];
 const add=(id,ring,refs,rooms)=>r.walls.push({id:pre+id,rings:[[...ring,ring[0]]],source_refs:refs,room_ids:rooms,source_status:'calculated_from_existing_opposing_3d_faces',field_verified:false});
 const a=points('working-face-15'),b=points('face-3438717');
 if(a&&b){
  const office=r.rooms.find(q=>q.id===4).working,near=office.anchor[1],far=near+office.length_mm,right=range(b,0)[0],x0=office.anchor[0]+office.near_width_mm,x1=office.anchor[0]+office.far_width_mm;
  assert(right>x0&&right>x1&&range(b,1)[0]<=near+.02&&range(b,1)[1]>=far-.02,'office shared wall faces');
  add('office-living',[[x0,near],[right,near],[right,far],[x1,far]],['working-face-15','face-3438717'],[4,5]);
 }
 const c=points('face-3434609'),d=points('face-3434586'),e=points('face-3436129');
 if(c&&d&&e){
  const [x,X]=range(c,0),y=range(c,1)[0],Y=range(d,1)[0],back=range(d,0)[1],end=range(e,0)[0],endY=range(e,1)[1];
  assert(Y>y&&X>end&&endY>=Y&&back>=x,'bedroom jamb return');
  add('bedroom-entry-pier',[[x,y],[X,y],[end,endY],[back,Y],[x,Y]],['face-3434609','face-3434586','face-3436129'],[1,3]);
 }
}
// Join the two reconstructed facade piers across the office/living partition.
// Square the unmeasured bedroom partition using the existing entrance-end anchor.
// Align both finished planes of the unmeasured living-room facade to the
// office reference, retaining its common structural thickness and window width.
function reconcileLivingNorthPartition(db){
 const r=db.records,office=r.rooms.find(q=>q.id===4)?.working,room=r.rooms.find(q=>q.id===5);
 const floor=r.floors.find(q=>q.id===room?.geometry?.floor_id),spec=r.exterior_wall_template?.windows.find(q=>q.id===3437783);
 if(!office?.exterior||!floor)return;
 const target=office.exterior.outer_end_y_mm-office.exterior.end_thickness_mm;
 const old=Math.max(...floor.rings[0].map(p=>p[1])),delta=old-target;
 if(Math.abs(delta)<.01){
  if(spec)spec.inside=target;
  const prior=r.living_north_partition_audit,mesh=r.architecture.find(q=>q.id==='floor-room-5');
  // ensureCanonicalRoomFloors rebuilds the mesh from the floor record.
  // Keep the provenance of the already solved common facade, not the
  // stale archive-only status of the underlying legacy floor record.
  if(mesh&&prior?.reference_room_id===4&&Math.abs(prior.inside_plane_mm-target)<1e-6&&room.geometry.source_status==='calculated_from_common_north_facade'){
   mesh.source_status=room.geometry.source_status;mesh.field_verified=false;
  }
  return;
 }
 const x0=Math.min(...floor.rings[0].map(p=>p[0])),x1=spec?.span[1]??room.geometry.bounds[2]+9,oldOuter=spec?.old_outer??Math.max(...r.architecture.find(q=>q.id==='face-3434730').triangles.flat().map(p=>p[1]));
 assert(Math.abs(delta)<100&&oldOuter>old,'living north facade alignment');
 const move=p=>{
  const [x,y,...rest]=p;if(x<x0-.01||x>x1+.01||y<old-.01||y>oldOuter+.01)return p;
  const yy=Math.abs(y-old)<.01?target:mix(target,oldOuter,(y-old)/(oldOuter-old));
  return [x,yy,...rest];
 };
 floor.rings=floor.rings.map(q=>q.map(move));floor.area=area(floor.rings[0])/1e6;
 room.geometry={...room.geometry,bounds:bounds(floor.rings.flat()),area_m2:floor.area,source_status:'calculated_from_common_north_facade'};
 for(const q of [...r.walls,...r.uncertain_walls])q.rings=q.rings.map(ring=>ring.map(move));
 for(const q of r.architecture.filter(q=>['architecture','floor','ceiling'].includes(q.kind)&&q.triangles?.length)){
  const ts=q.triangles;if(ts.some(tr=>tr.some(p=>move(p)!==p))){q.triangles=ts.map(tr=>tr.map(move));q.source_status='calculated_from_common_north_facade';q.field_verified=false;}
 }
 for(const q of r.segments){const A=move(q.a),B=move(q.b);if(A!==q.a||B!==q.b){q.a=A;q.b=B;q.length=Math.hypot(B[0]-A[0],B[1]-A[1]);q.source_status='working';}}
 for(const q of r.measurements.filter(q=>q.source_status==='archive'&&q.a&&q.b)){const A=move(q.a),B=move(q.b);if(A!==q.a||B!==q.b){q.a=A;q.b=B;q.length_mm=Math.hypot(...A.map((v,j)=>B[j]-v));q.source_status='calculated_working';}}
 if(spec)spec.inside=target;
 r.living_north_partition_audit={archive_inside_plane_mm:old,inside_plane_mm:target,reference_room_id:4,field_verified:false};
 const audit=r.living_wardrobe_geometry_audit,door=r.segments.find(q=>q.id===3438536),ward=r.rooms.find(q=>q.id===9);
 if(audit&&door&&ward?.working?.anchor){
  const doorY=audit.wardrobe_length_reference?.corner_world_xy_mm[1]??Math.min(door.a[1],door.b[1]),wy=ward.working.anchor[1]+ward.measurement.length_mm;
  audit.working_outer_chain_mm={overall_depth_mm:target-doorY,main_zone_depth_mm:target-wy,wardrobe_length_mm:ward.measurement.length_mm,depth_residual_mm:target-doorY-(target-wy)-ward.measurement.length_mm,source_status:'calculated_from_common_facade_not_measured'};
  audit.area_checks={...audit.area_checks,living_plan_m2:floor.area,living_floor_3d_m2:floor.area,living_ceiling_3d_m2:floor.area};
  room.geometry.dimension_chain={...room.geometry.dimension_chain,...audit.working_outer_chain_mm};
  const L=r.lighting;
  if(L?.room_id===room.id){
   // Move the unmeasured north perimeter with the living-room ceiling.
   // Preserve the south edge and the estimated border widths.
   const shift=p=>p[1]>=old-200&&p[1]<=old+.01?[p[0],p[1]-delta,...p.slice(2)]:p;
   L.region=L.region.map(shift);
   L.ceiling=L.ceiling?.map(q=>({...q,pts:q.pts.map(shift)}));
   if(L.current_geometry_reference?.main_zone_bounds_mm)L.current_geometry_reference.main_zone_bounds_mm[3]=target;
  }
 }
}

// The bedroom's old engineering polygon was transcribed at lower precision
// than the actual shifted archive surfaces. Use the already common west face,
// including in the archive comparison mode where the window template is absent.
// Existing physical source planes replace rounded archive floor coordinates.
// Preserve the balcony's actual non-orthogonal outer edge and its openings.
// Reconcile the remaining paired archive edges before union, floor finishes
// and 3D derivation. Only near-identical source nodes of identified physical
// faces are substituted; measured clearances are not adjusted.
// Use the original common return vertices, not rounded plan transcriptions.
function reconcileExactReturnNodes(db){
 const r=db.records,face=id=>r.architecture.find(q=>q.id===id),wall=id=>r.walls.find(q=>q.id===id);
 const pier=wall('wall-section-3'),outer=face('face-3439785'),base=face('face-3439812');
 if(pier&&outer&&base){
  const x=ext(outer.triangles.flat(),0)[0],old=ext(pier.rings.flat(),0)[0];
  assert(outer.triangles.flat().every(p=>p[0]===x)&&ext(base.triangles.flat(),0)[0]===x&&Math.abs(old-x)<.01,'Cupboard pier shared exact outside plane');
  pier.rings=pier.rings.map(ring=>ring.map(p=>p[0]===old?[x,p[1]]:p));
  pier.source_refs=[...new Set([...(pier.source_refs||[]),outer.id,base.id])];
  pier.exact_return_plane={x_mm:x,source_refs:[outer.id,base.id],field_verified:false};
 }
 const shower=wall('wall-section-0'),returnFace=face('face-3437645'),north=face('face-3437638'),south=face('face-3437680');
 if(shower&&returnFace&&north&&south){
  const points=[...new Map(returnFace.triangles.flat().map(p=>[p.slice(0,2).join(','),p.slice(0,2)])).values()].sort((a,b)=>a[1]-b[1]);
  assert(points.length===2&&south.triangles.flat().some(p=>p[0]===points[0][0]&&p[1]===points[0][1])&&north.triangles.flat().some(p=>p[0]===points[1][0]&&p[1]===points[1][1]),'Shower return source contact');
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  for(const p of points)assert(shower.rings.flat().some(q=>dist(p,q)<.01),'Shower return source node not present');
  shower.rings=shower.rings.map(ring=>ring.map(p=>points.find(q=>dist(p,q)<.01)||p));
  shower.source_refs=[...new Set([...(shower.source_refs||[]),returnFace.id,north.id,south.id])];
  shower.exact_return_nodes={points,source_refs:[returnFace.id,north.id,south.id],field_verified:false};
 }
 // Bedroom east partition: use the common existing return/side skin nodes.
 // Do not move measured room datums or interpolate a new finished plane.
 const east=wall('wall-section-10');
 if(east){
  const refs=[['face-3436099','face-3436105','face-3436072'],['face-3436084','face-3438369','face-3436072']];
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const nodes=refs.map(ids=>{
   const ps=ids.map(id=>face(id)?.triangles.flat().map(p=>p.slice(0,2))||[]);
   const shared=ps[0].filter(p=>ps.slice(1).every(q=>q.some(v=>dist(p,v)<1e-8)));
   const unique=shared.filter((p,i)=>!shared.slice(0,i).some(q=>dist(p,q)<1e-8));
   assert(unique.length===1,'Bedroom east return source node not unique');
   return unique[0];
  });
  for(const p of nodes)assert(east.rings.flat().some(q=>dist(p,q)<.01),'Bedroom east exact source node not present');
  east.rings=east.rings.map(ring=>ring.map(p=>nodes.find(q=>dist(p,q)<.01)||p));
  east.source_refs=[...new Set([...(east.source_refs||[]),...refs.flat()])];
  east.exact_bedroom_return_nodes={points:nodes,source_refs:refs,field_verified:false};
 }

}

function reconcileArchiveSharedFloorNodes(db){
 const r=db.records,wall=id=>r.walls.find(q=>q.id===id),floor=id=>r.floors.find(q=>q.id===id),face=id=>r.architecture.find(q=>q.id===id);
 const points=ids=>ids.flatMap(id=>face(id).triangles.flat().map(p=>p.slice(0,2)));
 const snap=ps=>p=>{
  const dist=q=>Math.hypot(p[0]-q[0],p[1]-q[1]);
  const q=ps.reduce((a,b)=>dist(b)<dist(a)?b:a);
  return dist(q)<.01?q:p;
 };
 const map=(q,f)=>{q.rings=q.rings.map(ring=>ring.map(f));};
 const refs=['face-3437056','face-3437072','face-3438770','face-3437215'],p=points(refs);
 const B=bounds(face(refs[0]).triangles.flat()),R=bounds(face(refs[1]).triangles.flat()),L=bounds(face(refs[2]).triangles.flat()),U=bounds(face(refs[3]).triangles.flat());
 const [x,y,X]=B,Y=U[3],bottom=R[1],left=L[0],nearest=snap(p);
 const align=q=>{
  let m=nearest(q);
  if(Math.abs(q[0]-x)<.01&&q[1]>=bottom-.01&&q[1]<=y+.01)m=[x,m[1]];
  if(Math.abs(q[0]-X)<.01&&q[1]>=bottom-.01&&q[1]<=Y+.01)m=[X,m[1]];
  if(m[0]>=left-.01&&m[0]<=X+.01&&Math.abs(q[1]-Y)<.01)m=[m[0],Y];
  if(m[0]>=x-.01&&m[0]<=X+.01&&Math.abs(q[1]-y)<.01)m=[m[0],y];
  return m;
 };
 map(wall('wall-section-12'),align);map(floor(3439849),align);
 // The far end of the right corridor wall meets an existing transverse
 // skin and cap. Resolve only their unique common physical vertex.
 const rightRefs=['face-3438814','face-3438705','face-3436565'];
 const nearPoint=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-8;
 const rightSourcePoints=rightRefs.map(id=>points([id]));
 const rightHits=rightSourcePoints[0].filter(p=>rightSourcePoints.slice(1).every(q=>q.some(v=>nearPoint(p,v))));
 const rightNodes=rightHits.filter((p,i)=>!rightHits.slice(0,i).some(q=>nearPoint(p,q)));
 assert(rightNodes.length===1,'Corridor right shared physical node');
 const rightSnap=snap(rightNodes);
 map(wall('wall-section-12'),rightSnap);map(floor(3439849),rightSnap);
 wall('wall-section-12').exact_corridor_far_node={point:rightNodes[0],source_refs:rightRefs,field_verified:false};
 // Replace the identified legacy transcribed plane, not arbitrary nearby
 // points. Both door-side end faces and existing cap nodes support this
 // plane; do not tilt the full wall by moving only one end.
 const officePlane=officeCorridorReturnPlane(r),oy=officePlane.y;
 const ox=ext(officePlane.ends,0),capPoints=officePlane.capPoints;
 const officeSnap=snap([...officePlane.ends,...capPoints]);
 const officeAlign=p=>(Math.abs(p[1]-8695.81536352)<1e-8||Math.abs(p[1]-oy)<1e-8)&&p[0]>=ox[0]-.01&&p[0]<=Math.max(...capPoints.map(q=>q[0]))+.01?officeSnap([p[0],oy]):p;
 map(wall('wall-section-12'),officeAlign);map(floor(3439849),officeAlign);
 wall('wall-section-12').exact_office_corridor_plane={y_mm:oy,source_refs:officePlane.source_refs,field_verified:false};
 const showerRefs=['face-3439688','face-3437297','face-3437686','face-3435710','face-3435718','face-3435785','face-3437622','face-3437667','face-3437713','face-3439179'],shower=points(showerRefs),sh=snap(shower),east=Math.max(...points(['face-3439688']).map(q=>q[0]));
 map(floor(3439688),q=>{const m=sh(q);return m===q&&Math.abs(q[0]-east)<.01?[east,q[1]]:m;});
 for(const id of ['wall-section-0','wall-section-2'])map(wall(id),sh);
 // SH-Q03: use the common physical corridor face and exact door return
 // rather than the rounded archive polygon's nearly coincident vertices.
 const hallFace=face('face-3439933'),hallEnd=face('face-3437265'),wetReturn=face('face-3437286');
 const hallX=ext(hallFace.triangles.flat(),0)[0],hallY=ext(hallEnd.triangles.flat(),1)[0],returnY=ext(wetReturn.triangles.flat(),1)[0],endY=ext(hallFace.triangles.flat(),1)[1];
 assert(hallFace.triangles.flat().every(p=>p[0]===hallX)&&hallEnd.triangles.flat().every(p=>p[1]===hallY)&&wetReturn.triangles.flat().every(p=>p[1]===returnY),'SH-Q03 exact common planes');
 const hallContact=p=>{
  if(Math.abs(p[0]-hallX)>=.01||p[1]<returnY-.01||p[1]>endY+.01)return p;
  return [hallX,Math.abs(p[1]-returnY)<.01?returnY:Math.abs(p[1]-hallY)<.01?hallY:p[1]];
 };
 map(wall('wall-section-2'),hallContact);map(floor(3439849),hallContact);

 // Include the two actual entrance return skins and their common cap.
 // Rounded archive section nodes must follow the same physical junction as the floor.
 const entryRefs=['face-3435117','face-3435161','face-3435868','face-3435063','face-3435854','face-3435795'],entry=snap(points(entryRefs));
 map(wall('wall-section-10'),entry);map(floor(3439849),entry);
 for(const id of [3,6]){
  const room=r.rooms.find(q=>q.id===id),f=floor(room.geometry.floor_id),mesh=face('face-'+f.id),z=mesh.triangles[0][0][2];
  f.area=f.rings.reduce((n,ring,i)=>n+(i?-1:1)*area(ring)/1e6,0);
  mesh.triangles=triangulateFace(f.rings.map(ring=>ring.map(q=>[...q,z])),[0,0,1]);
  room.geometry.bounds=bounds(f.rings.flat());room.geometry.area_m2=f.area;
 }
 r.archive_shared_floor_node_audit={corridor_refs:[...refs,...rightRefs,...entryRefs],shower_refs:showerRefs,field_verified:false};
}

function deriveRemainingArchiveFloorPlanes(db){
 const r=db.records,room=id=>r.rooms.find(q=>q.id===id),floor=id=>r.floors.find(q=>q.id===room(id)?.geometry?.floor_id),face=id=>r.architecture.find(q=>q.id===id);
 const bed=floor(1),jamb=face('face-3434609'),east=face('face-3436091'),mesh=face('face-'+bed?.id);
 if(bed&&jamb&&east&&mesh){
  const y=jamb.triangles[0][0][1],old=Math.max(...bed.rings.flat().map(p=>p[1]));
  assert(jamb.triangles.flat().every(p=>p[1]===y)&&Math.abs(Math.max(...east.triangles.flat().map(p=>p[1]))-y)<1e-8&&Math.abs(old-y)<.01,'bedroom south physical plane');
  bed.rings=bed.rings.map(ring=>ring.map(p=>p[1]===old?[p[0],y]:p));
  const z=mesh.triangles[0][0][2];
  mesh.triangles=triangulateFace(bed.rings.map(ring=>ring.map(p=>[...p,z])),[0,0,1]);
  mesh.source_status='derived_from_common_bedroom_finished_floor_planes';
  bed.south_plane_source_refs=[jamb.id,east.id];
 }
 const balcony=floor(8),base=face('face-'+balcony?.id),south=face('face-3439348');
 if(balcony&&base&&south){
  const pts=base.triangles.flat(),z=pts[0][2],Y=Math.min(...pts.map(p=>p[1]));
  assert(pts.every(p=>p[2]===z)&&south.triangles.flat().every(p=>p[1]===Y),'balcony structural floor and south wall plane');
  const corners=[...pts,...['face-3434656','face-3439559'].flatMap(id=>face(id).triangles.flat())].map(p=>p.slice(0,2));
  const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
  balcony.rings=balcony.rings.map(ring=>ring.map(p=>{
   const match=corners.filter(q=>dist(p,q)<.01).sort((a,b)=>dist(p,a)-dist(p,b))[0];
   assert(match,'balcony floor transcription diverges from source '+p.join(','));
   return match;
  }));
  balcony.source_refs=[base.id,south.id,'face-3434656','face-3439559'];
  balcony.source_status='derived_from_existing_balcony_structural_floor_mesh';
  for(const id of ['wall-section-16','wall-section-18']){
   const q=r.walls.find(w=>w.id===id);if(!q)continue;
   let count=0;q.rings=q.rings.map(ring=>ring.map(p=>{if(Math.abs(p[1]-Y)<.01){count++;return [p[0],Y];}return p;}));
   assert(count>=2,'balcony south section edge '+id);
   // Resolve the east end of the kitchen/balcony partition from its
   // existing finished faces; rounded legacy nodes create false slit edges.
   if(id==='wall-section-18'){
    const near=face('face-3440219'),far=face('face-3439559'),eastX=Math.max(...south.triangles.flat().map(p=>p[0]));
    assert(near&&far&&Math.max(...near.triangles.flat().map(p=>p[0]))===eastX&&far.triangles.flat().every(p=>p[0]===eastX),'balcony east partition junction source planes');
    const nearY=near.triangles[0][0][1],oldX=Math.max(...q.rings.flat().map(p=>p[0])),oldY=Math.min(...q.rings.flat().map(p=>p[1]));
    assert(near.triangles.flat().every(p=>p[1]===nearY)&&Math.abs(oldX-eastX)<.01&&Math.abs(oldY-nearY)<.01,'balcony partition requires physical reconciliation');
    q.rings=q.rings.map(ring=>ring.map(p=>[p[0]===oldX?eastX:p[0],p[1]===oldY?nearY:p[1]]));
    q.source_refs=[...new Set([...(q.source_refs||[]),near.id,far.id])];
   }
   q.source_refs=[...new Set([...(q.source_refs||[]),south.id])];q.source_status='derived_from_existing_balcony_south_finished_face';q.field_verified=false;
  }
  // Reconcile unverified legacy section nodes against the actual source faces.
  const sourceIds=['face-3439242','face-3439253','face-3439283','face-3439348','face-3440219'];
  const sourcePoints=sourceIds.flatMap(id=>face(id).triangles.flat().map(p=>p.slice(0,2)));
  const exact=(p,points)=>{
   const match=points.filter(q=>dist(p,q)<.01).sort((a,b)=>dist(p,a)-dist(p,b))[0];
   assert(match,'Kitchen/balcony aperture node differs from physical source '+p.join(','));
   return match;
  };
  for(const id of [3439242,3439253]){
   const win=r.windows.find(q=>q.id===id),f=face('face-'+id);
   if(!win||!f||win.field_verified!==false)continue;
   const pts=f.triangles.flat(),xy=pts.map(p=>p.slice(0,2));
   assert(pts.every(p=>p[2]===pts[0][2]),'Kitchen/balcony sill not horizontal');
   win.rings=win.rings.map(ring=>ring.map(p=>exact(p,xy)));
   const [x,y,X,Y]=bounds(xy);
   win.width=X-x;win.depth=Y-y;win.z=pts[0][2];
   win.source_refs=[f.id];win.source_status='derived_from_existing_balcony_window_sill';
  }
  // Finished aperture evidence, not the concealed masonry cut or the
  // dimensions of the installed frame. Both plan and diagnostics consume it.
  const horizontal=id=>{
   const f=face(id),pts=f.triangles.flat(),z=pts[0][2];
   assert(pts.every(p=>p[2]===z),'Balcony aperture reference must be horizontal '+id);
   return {id,z,bounds:bounds(pts)};
  };
  const lower=[horizontal('face-3439242'),horizontal('face-3439253'),horizontal('face-3439283')],head=horizontal('face-3439332');
  const [A,B,C]=lower.map(f=>f.bounds),H=head.bounds;
  assert(A[0]===B[0]&&A[2]===B[2]&&A[3]===B[1]&&A[2]===C[0]&&A[1]===C[1]&&B[3]===C[3]&&H[0]===A[0]&&H[2]===C[2]&&H[1]===A[1]&&H[3]===B[3],'Balcony common finished aperture chain');
  r.balcony_aperture_evidence=lower.map((f,i)=>{
   const [x,y,X,Y]=f.bounds;
   assert(f.z<head.z,'Invalid balcony finished aperture height');
   return {id:[3439242,3439253,'balcony-door-2'][i],kind:i===2?'door':'window_section',ring:[[x,y],[X,y],[X,Y],[x,Y]],world_z_range_mm:[f.z,head.z],source_refs:[f.id,head.id,'face-3439348','face-3440219'],source_status:'derived_from_archive_finished_faces',field_verified:false,concealed_structural_aperture:null,actual_frame_profile:null};
  });
  // The kitchen audit is a runtime projection, not a second geometry source.
  // Preserve the imported report separately and regenerate its dependent data.
  const windowAudit=r.kitchen_geometry_audit?.archive_window;
  if(windowAudit){
   const sections=windowAudit.source_section_ids.map(id=>r.windows.find(w=>w.id===id));
   assert(sections.every(Boolean),'Kitchen window audit source section missing');
   const boxes=sections.map(w=>bounds(w.rings.flat())).sort((a,b)=>a[1]-b[1]);
   assert(boxes.length===2&&boxes[0][0]===boxes[1][0]&&boxes[0][2]===boxes[1][2],'Kitchen window sections must share horizontal span');
   if(!windowAudit.imported_transcription)windowAudit.imported_transcription={shared_span_mm:windowAudit.shared_span_mm,section_depths_mm:windowAudit.section_depths_mm.slice(),section_joint_residual_mm:windowAudit.section_joint_residual_mm};
   windowAudit.shared_span_mm=boxes[0][2]-boxes[0][0];
   windowAudit.section_depths_mm=sections.map(w=>w.depth);
   windowAudit.section_joint_residual_mm=boxes[1][1]-boxes[0][3];
   windowAudit.source_status='derived_from_runtime_window_sections_not_field_verified';
  }
  for(const id of ['wall-section-16','wall-section-18']){
   const q=r.walls.find(w=>w.id===id);if(!q||q.field_verified!==false)continue;
   q.rings=q.rings.map(ring=>ring.map(p=>exact(p,sourcePoints)).filter((p,i,arr)=>!i||dist(p,arr[i-1])>1e-8));
   q.source_refs=[...new Set([...(q.source_refs||[]),...sourceIds])];
  }
 }
 for(const id of [1,8]){
  const f=floor(id),g=room(id)?.geometry;if(!f||!g)continue;
  f.area=f.rings.reduce((n,ring,i)=>n+(i?-1:1)*area(ring)/1e6,0);
  g.bounds=bounds(f.rings.flat());g.area_m2=f.area;
 }
}

function deriveBedroomWestFloorPlane(db){
 const r=db.records,room=r.rooms.find(q=>q.id===1),floor=r.floors.find(q=>q.id===room?.geometry?.floor_id);
 const ids=['face-3434482','face-3434520','face-3434537'],faces=ids.map(id=>r.architecture.find(q=>q.id===id)),base=r.architecture.find(q=>q.id==='face-'+floor?.id);
 if(!floor||!base||faces.some(q=>!q?.triangles?.length))return;
 const pts=faces.flatMap(q=>q.triangles.flat()),x=pts[0][0],old=Math.min(...floor.rings.flat().map(p=>p[0]));
 assert(pts.every(p=>Math.abs(p[0]-x)<1e-8)&&Math.abs(Math.min(...base.triangles.flat().map(p=>p[0]))-x)<1e-8,'bedroom physical west face and floor mesh');
 assert(Math.abs(old-x)<.01,'bedroom west floor requires physical reconciliation, not precision substitution');
 // Other coordinates and all measured dimensions remain untouched.
 floor.rings=floor.rings.map(ring=>ring.map(p=>p[0]===old?[x,p[1],...p.slice(2)]:p));
 floor.area=floor.rings.reduce((n,ring,i)=>n+(i?-1:1)*area(ring)/1e6,0);
 room.geometry.bounds=bounds(floor.rings.flat());room.geometry.area_m2=floor.area;
 floor.west_plane_source_refs=[...ids,base.id];
 r.bedroom_west_floor_plane_audit={inside_plane_mm:x,source_refs:floor.west_plane_source_refs,field_verified:false};
}

function reconcileBedroomEastPartition(db){
 const r=db.records,room=r.rooms.find(q=>q.id===1),floor=r.floors.find(q=>q.id===room.geometry?.floor_id);
 const inner=r.segments.find(q=>q.id===3436091),outer=r.segments.find(q=>q.id===3438369),spec=r.exterior_wall_template?.windows.find(q=>q.id===3435245);
 if(!floor||!inner||!outer)return;
 const window=r.windows.find(q=>q.id===3435245);if(!window)return;
 const [far,near]=[inner.a,inner.b].sort((a,b)=>a[1]-b[1]),[farOuter,nearOuter]=[outer.a,outer.b].sort((a,b)=>a[1]-b[1]);
 const fixed=spec?.hi??Math.max(...window.rings.flat().map(p=>p[0])),delta=near[0]-far[0],Y=near[1],y=far[1],targetOuter=nearOuter[0],targetInner=near[0];
 if(Math.abs(delta)<.01&&Math.abs(nearOuter[0]-farOuter[0])<.01)return;
 assert(Y>y&&far[0]>fixed&&delta>0&&targetOuter>targetInner,'bedroom partition archive geometry');
 const oldAt=(A,B,v)=>mix(A[0],B[0],clamp((v-A[1])/(B[1]-A[1]),0,1));
 const move=p=>{
  const [x,t,...rest]=p;if(x<fixed-.01||x>targetOuter+25||t< -400||t>Y+.01)return p;
  const u=oldAt(far,near,t),v=oldAt(farOuter,nearOuter,t);
  const x1=Math.abs(x-fixed)<.01?x:Math.abs(x-u)<.01?targetInner:Math.abs(x-v)<.1?targetOuter:x<=u?mix(fixed,targetInner,(x-fixed)/(u-fixed)):x<=v?mix(targetInner,targetOuter,(x-u)/(v-u)):x+targetOuter-v;
  return [x1,t,...rest];
 };
 floor.rings=floor.rings.map(ring=>ring.map(move));floor.area=area(floor.rings[0])/1e6;
 room.geometry={...room.geometry,bounds:bounds(floor.rings.flat()),area_m2:floor.area,source_status:'calculated_from_orthogonal_partition_entrance_anchor'};
 for(const q of [...r.walls,...r.uncertain_walls])q.rings=q.rings.map(ring=>ring.map(move));
 for(const q of r.architecture.filter(q=>q.kind==='architecture'&&q.triangles?.length)){
  const ts=q.triangles;if(ts.some(tr=>tr.some(p=>move(p)!==p))){q.triangles=ts.map(tr=>tr.map(move));q.source_status='calculated_from_orthogonal_partition_entrance_anchor';q.field_verified=false;}
 }
 for(const q of r.segments){const A=move(q.a),B=move(q.b);if(A!==q.a||B!==q.b){q.a=A;q.b=B;q.length=Math.hypot(B[0]-A[0],B[1]-A[1]);q.source_status='working';}}
 for(const q of r.measurements.filter(q=>q.source_status==='archive'&&q.a&&q.b)){const A=move(q.a),B=move(q.b);if(A!==q.a||B!==q.b){q.a=A;q.b=B;q.length_mm=Math.hypot(...A.map((v,j)=>B[j]-v));q.source_status='calculated_working';}}
 if(spec)spec.span=[spec.span[0],targetOuter];
 for(const id of [inner.id,outer.id]){
  const seg=r.segments.find(q=>q.id===id),face=r.faces.find(q=>q.id===id);
  if(!face?.loops?.length)continue;const old=Math.max(...face.loops.flat().map(p=>p[0]));if(old>0)face.loops=face.loops.map(loop=>loop.map(p=>[p[0]*seg.length/old,p[1]]));
  face.normal=[Math.sign(face.normal[0])||1,0,0];
 }
 r.bedroom_east_partition_audit={source_refs:[inner.id,outer.id],archive_inner_skew_mm:delta,inside_plane_x_mm:targetInner,outside_plane_x_mm:targetOuter,field_verified:false,anchor:'existing entrance end; actual width not measured'};
}

function reconcileNorthFacadeJunction(db){
 const r=db.records,id='shared-north-office-living-junction';
 const left=r.walls.find(q=>q.id==='office-envelope-far-pier-1'),right=r.walls.find(q=>q.id==='shared-exterior-3437783-pier-0');
 const leftMesh=r.architecture.find(q=>q.id===left?.id),rightMesh=r.architecture.find(q=>q.id==='shared-exterior-3437783-outer');
 if(!left||!right||!leftMesh||!rightMesh)return;
 const a=left.rings[0],b=right.rings[0],x=Math.max(...a.map(p=>p[0])),X=Math.min(...b.map(p=>p[0]));
 const edge=(ring,u)=>ring.filter(p=>Math.abs(p[0]-u)<.001).map(p=>p[1]);
 const l=edge(a,x),rr=edge(b,X);
 if(!l.length||!rr.length||X<=x)return;
 const lo=Math.min(...l),hi=Math.max(...l),Lo=Math.min(...rr),Hi=Math.max(...rr);
 const p=[x,lo],q=[X,Lo],u=[X,Hi],v=[x,hi],ring=[p,q,u,v,p];
 const zs=[...leftMesh.triangles.flat(),...rightMesh.triangles.flat()].map(p=>p[2]);
 const z0=Math.min(...zs),z1=Math.min(Math.max(...leftMesh.triangles.flat().map(p=>p[2])),Math.max(...rightMesh.triangles.flat().map(p=>p[2])));
 const meta={source_refs:[left.id,right.id],source_status:'calculated_from_adjacent_facade_piers_owner_confirmed_no_gap',field_verified:false};
 r.walls=r.walls.filter(q=>q.id!==id);
 r.walls.push({id,rings:[ring],room_ids:[4,5],...meta});
 r.architecture=r.architecture.filter(q=>q.id!==id);
 const quad=(a,b,c,d)=>[[a,b,c],[a,c,d]],at=(p,z)=>[...p,z];
 // Only the exposed exterior and horizontal caps; do not duplicate shared jamb faces.
 r.architecture.push({id,kind:'wall',triangles:[...quad(at(v,z0),at(u,z0),at(u,z1),at(v,z1)),...quad(at(p,z1),at(q,z1),at(u,z1),at(v,z1)),...quad(at(v,z0),at(u,z0),at(q,z0),at(p,z0))],color:rightMesh.color,...meta});
 r.north_facade_junction_audit={id,width_mm:X-x,adjacent_outer_plane_delta_mm:Hi-hi,source_refs:meta.source_refs,field_verified:false};
}
// Reconcile cuts to already existing vertical faces and confirmed door bounds.
// Recover bathroom-facing section edges from the existing vertical faces.
// Restrict the precision repair to edges supported by those faces; preserve
// the opposite side and all independently observed dimensions.
function reconcileBathroomFinishedPlanes(db){
 const r=db.records,room=r.rooms.find(q=>q.id===2),floor=r.floors.find(q=>q.id===room?.geometry?.floor_id);
 if(!floor)return;
 const audit=[];
 for(const [id,ref,side] of [['wall-section-5','face-3436929','min'],['wall-section-6','face-3436869','max']]){
  const wall=r.walls.find(q=>q.id===id),face=r.architecture.find(q=>q.id===ref);
  if(!wall||!face?.triangles?.length)continue;
  const pts=face.triangles.flat(),Y=pts[0][1],lo=Math.min(...pts.map(p=>p[0])),hi=Math.max(...pts.map(p=>p[0]));
  const fy=Math[side](...floor.rings.flat().map(p=>p[1]));
  assert(pts.every(p=>p[1]===Y)&&Y===fy,'bathroom source finished plane '+id);
  let count=0;
  wall.rings=wall.rings.map(ring=>ring.map((p,i)=>{
   const a=ring[(i+ring.length-1)%ring.length],b=ring[(i+1)%ring.length];
   const edge=q=>Math.abs(q[1]-Y)<.01&&Math.min(p[0],q[0])<hi+.01&&Math.max(p[0],q[0])>lo-.01&&Math.abs(q[0]-p[0])>.01;
   if(Math.abs(p[1]-Y)<.01&&p[0]>=lo-.01&&p[0]<=hi+.01&&(edge(a)||edge(b))){
    count++;return [p[0],Y];
   }
   return p;
  }));
  assert(count>=2,'bathroom finished edge absent '+id);
  wall.source_refs=[...new Set([...(wall.source_refs||[]),ref])];
  wall.source_status='calculated_from_existing_bathroom_finished_plane';wall.field_verified=false;
  audit.push({id,source_ref:ref,plane_y_mm:Y,aligned_vertices:count});
 }
 // Derive the west component contact from existing finished faces and
 // archived cap; retain original mesh interfaces pending layer verification.
 const wall=r.walls.find(q=>q.id==='wall-section-6'),cap=r.architecture.find(q=>q.id==='face-3438001'),office=r.architecture.find(q=>q.id==='working-face-1'),bath=r.architecture.find(q=>q.id==='face-3436869');
 if(wall&&cap&&office&&bath){
  const [main,west]=wall.rings;
  const pts=office.triangles.flat(),a=pts.reduce((p,q)=>q[0]<p[0]?q:p).slice(0,2);
  const cpts=cap.triangles.flat(),dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
  const b=bath.triangles.flat().map(p=>p.slice(0,2)).find(p=>west.some(q=>dist(q,p)<1e-8)&&p[0]>a[0]+1&&main.some(q=>dist(q,p)<1e-8));
  assert(b&&cpts.some(p=>dist(p,a)<.01)&&cpts.some(p=>dist(p,b)<.01),'west bathroom cap contact');
  assert(west.some(p=>dist(p,a)<1e-8)&&main.some(p=>dist(p,a)<.01),'west bathroom contact source components');
  const fixed=main.filter(p=>p[1]<a[1]+.01).map(p=>dist(p,a)<.01?a:p);
  // Drop the closing vertex before rebuilding the same closed ring on reload.
  if(fixed.length>1&&dist(fixed[0],fixed.at(-1))<1e-8)fixed.pop();
  assert(fixed.length>=4&&fixed[0]===a&&dist(fixed.at(-1),b)<1e-8,'west bathroom contact ring topology');
  wall.rings[0]=[...fixed,a];
  wall.source_refs=[...new Set([...(wall.source_refs||[]),cap.id,office.id,bath.id])];
  wall.west_internal_contact={edge:[a,b],source_refs:[cap.id,office.id,bath.id],field_verified:false};
 }
 r.bathroom_finished_plane_audit=audit;
}

function reconcileJunctionCuts(db){
 const r=db.records,office=r.plan_features.find(q=>q.entity_id==='office-detail-door'&&q.kind==='door_opening_symbol'),w=r.walls.find(q=>q.id==='wall-section-12');
 if(office&&w){
  const x=Math.min(...office.points.map(p=>p[0])),X=Math.max(...office.points.map(p=>p[0])),y=Math.max(...office.points.map(p=>p[1]));
  w.rings=w.rings.map(ring=>ring.map(p=>p[0]>=x-.01&&p[0]<=X+.01&&p[1]>y&&p[1]-y<=5?[p[0],y]:p));
 }
 const bath=r.walls.find(q=>q.id==='wall-section-11'),south=r.walls.find(q=>q.id==='wall-section-5'),pier=r.walls.find(q=>q.id==='derived-wall-cut-bedroom-entry-pier');
 const face=id=>r.architecture.find(q=>q.id===id)?.triangles.flat();
 // Bedroom/corridor return: derive the real stepped boundary from the
 // existing physical faces rather than retaining the archive diagonal.
 const entry=r.walls.find(q=>q.id==='wall-section-10');
 if(entry){
  const chainIds=['face-3435186','face-3435225','face-3434647','face-3435921'];
  const chainFaces=chainIds.map(face),xy=p=>p.slice(0,2);
  const end=(p,j,sign)=>xy(p.reduce((a,b)=>sign*b[j]>sign*a[j]?b:a));
  const A=end(chainFaces[0],0,-1),B=end(chainFaces[1],1,-1),C=end(chainFaces[2],0,1),D=end(chainFaces[3],1,-1);
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),has=(p,q)=>p.some(v=>dist(v,q)<1e-8);
  assert(has(chainFaces[1],A)&&has(chainFaces[2],B)&&has(chainFaces[3],C),'Bedroom east stepped return source continuity');
  const ring=entry.rings[0],last=ring.length-1,existing=ring.findIndex(p=>dist(p,A)<1e-8);
  if(existing<0){
   const i=last-2;
   assert(Math.abs(ring[i][1]-A[1])<.01&&dist(ring[i+1],D)<.01&&ring[i][0]>A[0],'Bedroom east stepped return legacy endpoints');
   entry.rings[0]=[...ring.slice(0,i),A,B,C,D,...ring.slice(i+2)];
  }else assert([A,B,C,D].every((p,i)=>dist(p,ring[existing+i])<1e-8),'Bedroom east stepped return reload');
  entry.stepped_return={points:[A,B,C,D],source_refs:chainIds,field_verified:false};
 }
 const hall=face('face-3436594'),inside=face('face-3436921'),head=face('face-3436946');
 if(bath&&south&&pier&&hall&&inside&&head){
  const min=(p,j)=>Math.min(...p.map(v=>v[j])),max=(p,j)=>Math.max(...p.map(v=>v[j]));
  const x=min(inside,0),y=min(inside,1),Y=max(inside,1),X=min(hall,0),H=max(hall,1),h=min(hall,1),hh=max(hall,0);
  const a=south.rings[0].filter(p=>Math.abs(p[1]-y)<.02&&p[0]<x).sort((a,b)=>b[0]-a[0])[0],b=pier.rings[0].filter(p=>p[0]<hh&&p[1]<h).sort((a,b)=>b[1]-a[1])[0];
  if(a&&b&&X>x&&h<y&&H>=Y){
   // Preserve the complete finished face at the cut, not its bounding diagonal.
   const chain=[...new Map(hall.map(p=>[p.slice(0,2).map(v=>v.toFixed(5)).join(','),p.slice(0,2)])).values()].sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
   const cap=face('face-3436171'),lower=face('face-3434746'),back=face('face-3436224'),base=face('face-3436906'),bed=face('face-3434882'),returnFace=face('face-3434586');
   const A=[x,y],B=[max(bed,0),min(bed,1)],C=[min(returnFace,0),min(returnFace,1)];
   const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
   assert([cap,lower].every(q=>q.some(p=>dist(p,B)<1e-8)&&q.some(p=>dist(p,C)<1e-8))&&[back,base].every(q=>q.some(p=>dist(p,A)<1e-8)),'bedroom bathroom junction source contact');
   const southRing=south.rings[0],near=southRing.find(p=>dist(p,A)<1e-8)||southRing.find(p=>dist(p,a)<1e-8),far=southRing.find(p=>dist(p,B)<.01),D=[B[0],C[1]],end=pier.rings[0].find(p=>dist(p,D)<1e-8);
   assert(near&&far&&end,'bedroom bathroom junction contact endpoints');
   // D is an internal partition of the material, not a measured corner.
   // Both neighboring sections must use the same contact segments.
   const previous=southRing.findIndex(p=>dist(p,D)<1e-8);
   if(previous>=0){assert(previous===southRing.indexOf(near)+1&&previous+1===southRing.indexOf(far),'reloaded bedroom bathroom contact order');}
   else south.rings[0]=southRing.flatMap(p=>p===near?[A,D]:p===far?[B]:[p]);
   // Preserve the existing stepped contact at the plan height (above
   // the low return face-3434827), not a diagonal chord.
   const cornerFace=face('face-3434841'),sideFace=face('face-3434848'),endFace=face('face-3436119');
   const E=[max(cornerFace,0),min(cornerFace,1)],F=chain[0],G=[max(endFace,0),max(endFace,1)];
   assert([b,E].every(p=>cornerFace.some(q=>dist(p,q)<1e-8))&&[E,F].every(p=>sideFace.some(q=>dist(p,q)<1e-8))&&[F,G].every(p=>endFace.some(q=>dist(p,q)<1e-8)),'Bedroom/bathroom stepped contact faces');
   const pr=pier.rings[0],idx=pr.findIndex(p=>dist(p,G)<1e-8);
   assert(idx>=0,'Bedroom pier outer endpoint');
   if(dist(pr[idx+1],b)<1e-8)pr.splice(idx+1,0,F,E);
   else assert(dist(pr[idx+1],F)<1e-8&&dist(pr[idx+2],E)<1e-8&&dist(pr[idx+3],b)<1e-8,'Bedroom pier stepped contact reload');
   pier.stepped_bathroom_contact={points:[b,E,F,G],source_refs:['face-3434841','face-3434848','face-3436119','face-3436171','face-3436224'],field_verified:false};
   const ring=[A,D,b,E,...chain,[x,Y],A];
   south.junction_contacts={edges:[[A,D],[D,B]],neighbors:[bath.id,pier.id],source_refs:['face-3436171','face-3434746','face-3436224','face-3436906','face-3434882','face-3434586'],field_verified:false};
   bath.rings=[ring];bath.source_status='calculated_from_existing_bathroom_hall_and_bedroom_pier_faces';bath.source_refs=['face-3436594','face-3436921','face-3436946',pier.id,south.id];
  }
 }
}


// Plan section of the installed frame. The structural aperture includes the
// jambs, not just the clear opening. Casing is a separate section of the
// actual 3D mesh, never an arbitrary enlargement of the jamb rectangle.
// Fit the two unmeasured door blocks to their existing wall returns.
// Keep the leaf, hinge, clear width and casing width; do not extend masonry.
function fitExistingDoorReturns(r,observation=null){
 const mesh=id=>r.architecture.find(q=>q.id===id);
 const pts=id=>mesh(id).triangles.flat();
 const range=(p,j)=>[Math.min(...p.map(v=>v[j])),Math.max(...p.map(v=>v[j]))];
 const reshape=(a,fn)=>{a.triangles=a.triangles.map(tr=>tr.map(fn));a.source_status='calculated_from_existing_wall_returns_unmeasured_frame_section';a.field_verified=false;};
 const pref='living-entry-shared-frame-',left=mesh(pref+'jamb-left-edges'),right=mesh(pref+'jamb-right-edges'),head=mesh(pref+'jamb-head-edges');
 const L=range(left.triangles.flat(),0),R=range(right.triangles.flat(),0),Y=range(left.triangles.flat(),1),Z=range(head.triangles.flat(),2);
 const x=range(pts('face-3438536'),0)[0],X=range(pts('face-3439785'),0)[0],y=range(mesh('face-3439833').triangles.filter(t=>t.every(p=>p[0]<=X+.001)).flat(),1)[0],z=range(pts('face-3438159'),2)[0];
 const detail=r.rooms.find(q=>q.id===5).geometry.openings.find(q=>q.id==='living-entry').working_detail;
 const j=detail.working_frame_profile_mm;
 const x0=Math.max(x,L[1]-j),x1=Math.min(X,R[0]+j),top=Math.min(z,Z[0]+j);
 assert(x0<L[1]&&x1>R[0]&&top>Z[0]&&y>=Y[0]&&y<=Y[1],'Living frame fit to existing returns');
 const lift=p=>[p[0],p[1],p[2]>=Z[0]-.001?mix(Z[0],top,(p[2]-Z[0])/(Z[1]-Z[0])):p[2]];
 reshape(left,p=>lift([mix(x0,L[1],(p[0]-L[0])/(L[1]-L[0])),p[1],p[2]]));
 reshape(right,p=>lift([mix(R[0],x1,(p[0]-R[0])/(R[1]-R[0])),p[1],p[2]]));
 reshape(head,lift);
 // The near casing meets the real wall face, not the protruding frame edge.
 for(const a of r.architecture.filter(q=>q.id.startsWith(pref)&&q.id.includes('trim-'))){
  const b=range(a.triangles.flat(),1);
  if(b[1]<=Y[0]+.001)reshape(a,p=>[p[0],p[1]+y-Y[0],p[2]]);
 }
 // Measured overall casing depth is independent of the unresolved common world anchor.
 // Keep corridor casing, leaf and hinge fixed; extend only the room-side frame section along existing returns.
 let fittedY=Y.slice();
 if(observation?.measurement_observation?.source_status==='owner_measured'){
  const A=observation.casing_outer_to_outer_depth_mm,near=range(pts(pref+'trim-room-right-edges'),1)[0],far=range(pts(pref+'trim-hall-right-edges'),1)[1];
  const delta=near+A-far,leafEnd=detail.working_leaf_closed_bounds_mm[4],end=Y[1]+delta;
  assert(Number.isFinite(A)&&A>0&&end>leafEnd&&Y[1]>leafEnd,'Measured living casing depth leaves room for leaf');
  const returns=['face-3438536','face-3439785'].map(id=>range(pts(id),1));
  assert(returns.every(q=>near+A<=q[1]+.01),'Measured living casing exceeds existing return length');
  for(const a of r.architecture.filter(q=>q.id.startsWith(pref+'trim-hall-')))a.triangles=a.triangles.map(tr=>tr.map(p=>[p[0],p[1]+delta,p[2]]));
  for(const a of [left,right,head])a.triangles=a.triangles.map(tr=>tr.map(p=>[p[0],p[1]<=leafEnd?p[1]:mix(leafEnd,end,(p[1]-leafEnd)/(Y[1]-leafEnd)),p[2]]));
  fittedY=[Y[0],end];
  detail.installed_frame_depth_mm=end-Y[0];
 }
 const bpre='bedroom-entry-detail-',br=mesh(bpre+'jamb-right-edges'),B=range(br.triangles.flat(),0);
 const face=pts('face-3434623'),limit=range(face,0)[0];
 assert(limit>B[0]&&limit<=B[1]+.01,'Bedroom jamb intersects skew wall return');
 reshape(br,p=>[mix(B[0],limit,(p[0]-B[0])/(B[1]-B[0])),p[1],p[2]]);
 // Preserve the actual skewed masonry aperture rather than cutting a
 // rectangular hole through the return to accommodate the frame.
 const bedLeft=pts('face-3436129'),bedRight=face;
 const at=(p,y,side)=>{const a=p.filter(q=>Math.abs(q[1]-y)<.02);assert(a.length,'Bedroom return endpoint');return side==='left'?Math.max(...a.map(q=>q[0])):Math.min(...a.map(q=>q[0]));};
 const by=range(br.triangles.flat(),1),bedOpening=[[at(bedLeft,by[0],'left'),by[0]],[at(bedRight,by[0],'right'),by[0]],[at(bedRight,by[1],'right'),by[1]],[at(bedLeft,by[1],'left'),by[1]]];
 r.door_return_fit_audit={living:{wall_span_mm:[x,X],frame_span_mm:[x0,x1],side_installation_gaps_mm:[x0-x,X-x1],head_installation_gap_mm:z-top,hall_casing_plane_mm:y,source_refs:['face-3438536','face-3439785','face-3439833','face-3438159'],rough_opening:[[x,fittedY[0]],[X,fittedY[0]],[X,fittedY[1]],[x,fittedY[1]]],field_verified:false},bedroom:{right_wall_min_x_mm:limit,right_frame_outer_x_mm:limit,source_refs:['face-3436129','face-3434623'],rough_opening:bedOpening,field_verified:false}};
}


/* Owner survey is per opening, not a rescaling of the shared template.
   Keep the archive wall return pending reconciliation; expose its depth residual. */

/* Undo only the local derived geometry before legacy source reconciliation.
   This snapshot is of working archive nodes, never of owner measurements. */
function restoreBedroomEntryDepth(db){
 const r=db.records,old=r.bedroom_entry_depth_source;
 if(!old)return;
 for(const key of ['architecture','walls','uncertain_walls','floors']){
  const saved=new Map(old[key].map(q=>[q.id,q]));
  r[key]=r[key].filter(q=>!['bedroom-entry-flush-right-return','bedroom-entry-flush-bath-return'].includes(q.id)).map(q=>saved.has(q.id)?JSON.parse(JSON.stringify(saved.get(q.id))):q);
 }
 for(const v of old.rooms){const room=r.rooms.find(q=>q.id===v.id);room.geometry.bounds=v.bounds;room.geometry.area_m2=v.area;}
 delete r.bedroom_entry_depth_constraint;delete r.bedroom_entry_depth_source;
}

function reconcileBedroomEntryDepth(db){
 const r=db.records,p=db.survey.photo_surveys.find(q=>q.room_id===1)?.door_photo_profile?.owner_survey_2026_12_16;
 if(!p||!Number.isFinite(p.corridor_wall_step_mm))return;
 assert(p.corridor_wall_step_mm===0,'Bedroom flush solver requires confirmed zero step');
 const room=r.rooms.find(q=>q.id===1),d=room.geometry.openings.find(q=>q.id==='bedroom-entry');
 const [x,y,z,X,Y,Z]=d.working_opening_bounds_mm,face=id=>r.architecture.find(q=>q.id===id);
 const hall=ext(face('face-3435161').triangles.flat(),1)[0]+p.corridor_wall_step_mm,back=hall-p.frame_depth_mm;
 const left=face('face-3436129'),right=face('face-3434623'),head=face('face-3436164');
 const lx=ext(left.triangles.flat().filter(v=>Math.abs(v[1]-Y)<.01),0)[0],rx=ext(right.triangles.flat().filter(v=>Math.abs(v[1]-Y)<.01),0)[0];
 const corner=ext(face('face-3436594').triangles.flat(),0)[0];
 const near=(a,b)=>Math.abs(a-b)<.02;
 // The short east partition return shares a micron-scale archive seam
 // with the long face. Carry its actual source nodes with the moved plane,
 // including the rounded 2D copy, instead of folding the strip backwards.
 const short=face('face-3436058'),long=face('face-3438369');
 const partitionX=short.triangles[0][0][0];
 const seamYs=[...new Set(short.triangles.flat().map(v=>v[1]).filter(v=>!near(v,y)))];
 assert(seamYs.length===2&&short.triangles.flat().every(v=>Math.abs(v[0]-partitionX)<1e-7)&&seamYs.every(v=>v<y)&&long.triangles.flat().some(v=>v[1]===Math.min(...seamYs)),'Bedroom partition seam source');
 const moveBack=v=>{
  if(v[0]<100||v[0]>3520)return v;
  if(near(v[1],y))return [v[0],back,...v.slice(2)];
  if(Math.abs(v[0]-partitionX)<.005){
   const seam=seamYs.reduce((a,b)=>Math.abs(a-v[1])<=Math.abs(b-v[1])?a:b);
   if(Math.abs(seam-v[1])<(v.length===2?.005:1e-6))return [v[0],back+(seam-y),...v.slice(2)];
  }
  return v;
 };
 const copy=v=>JSON.parse(JSON.stringify(v));
 const explicit=new Set(['face-3436129','face-3434623','face-3436164','face-3436151','face-3436157','face-3436143','face-3435233','face-3434632','face-3436119','face-3435161','face-3436594']);
 const source={architecture:r.architecture.filter(a=>a.id.startsWith('face-')&&(explicit.has(a.id)||a.triangles?.some(t=>t.some(v=>moveBack(v)!==v)))),walls:r.walls.filter(a=>['wall-section-10','wall-section-11','derived-wall-cut-bedroom-entry-pier'].includes(a.id)||a.rings.some(t=>t.some(v=>moveBack(v)!==v))),uncertain_walls:r.uncertain_walls.filter(a=>a.rings.some(t=>t.some(v=>moveBack(v)!==v))),floors:r.floors.filter(a=>a.id===3439849||a.rings.some(t=>t.some(v=>moveBack(v)!==v))),rooms:r.rooms.filter(q=>[1,3].includes(q.id)).map(q=>({id:q.id,bounds:q.geometry.bounds,area:q.geometry.area_m2}))};
 r.bedroom_entry_depth_source=copy(source);
 // Move the shared archive-derived bedroom-side plane, not the measured
 // corridor plane. The room floor and adjacent wall use the same nodes.
 for(const a of r.architecture){
  if(!a.id.startsWith('face-')||!a.triangles?.length)continue;
  a.triangles=a.triangles.map(t=>t.map(moveBack));
 }
 for(const a of [...r.walls,...r.uncertain_walls,...r.floors]){
  a.rings=a.rings.map(ring=>ring.map(moveBack));
  if(a.stepped_return)a.stepped_return.points=a.stepped_return.points.map(moveBack);
  if(a.junction_contacts)a.junction_contacts.edges=a.junction_contacts.edges.map(e=>e.map(moveBack));
 }
 const stretch=v=>near(v[1],Y)?[v[0],hall,...v.slice(2)]:v;
 for(const a of [left,right,head,face('face-3436151'),face('face-3436157'),face('face-3436143')])a.triangles=a.triangles.map(t=>t.map(stretch));
 for(const id of ['face-3435233','face-3434632','face-3436119'])face(id).render_suppressed_by='bedroom-entry-flush-survey';
 const front=face('face-3435161'),frontOld=ext(front.triangles.flat(),0)[0];
 front.triangles=front.triangles.map(t=>t.map(v=>near(v[0],frontOld)?[rx,v[1],v[2]]:v));
 const side=face('face-3436594'),sideTop=ext(side.triangles.flat(),2)[1],sideEnd=ext(side.triangles.flat(),1)[1];
 const quad=(a,b,c,e)=>[[a,b,c],[a,c,e]];
 side.render_suppressed_by='bedroom-entry-flush-survey';
 const bathReturn='bedroom-entry-flush-bath-return';
 r.architecture=r.architecture.filter(a=>a.id!==bathReturn);
 const exposed={...side,id:bathReturn,source_status:'calculated_from_owner_confirmed_flush_plane_archive_corner_provisional',field_verified:false,triangles:quad([corner,hall,z],[corner,sideEnd,z],[corner,sideEnd,sideTop],[corner,hall,sideTop])};
 delete exposed.render_suppressed_by;r.architecture.push(exposed);
 const id='bedroom-entry-flush-right-return';
 r.architecture=r.architecture.filter(a=>a.id!==id);
 r.architecture.push({...exposed,id,triangles:quad([corner,hall,z],[lx,hall,z],[lx,hall,sideTop],[corner,hall,sideTop])});
 const rw=r.walls.find(q=>q.id==='wall-section-10');
 rw.rings=rw.rings.map(ring=>ring.filter(v=>!near(v[0],frontOld)).map(v=>near(v[0],rx)&&near(v[1],Y)?[rx,hall]:v));
 const pier=r.walls.find(q=>q.id==='derived-wall-cut-bedroom-entry-pier');
 const px=ext(pier.rings.flat(),0)[0];
 const [A,B,C,D]=pier.stepped_bathroom_contact.points,oldPier=pier.rings[0],oldSouth=r.corridor_face_chain_audit.south;
 const join=oldPier.findIndex(v=>Math.hypot(v[0]-C[0],v[1]-C[1])<.001);
 assert(join>=0,'Bedroom pier internal contact');
 const chain=oldSouth.filter(v=>v[1]<=hall).slice().reverse();
 pier.rings=[[[px,back],[x,back],[lx,hall],[corner,hall],...chain,...oldPier.slice(join+1)]];
 // The former short exposed end C-D and sloped bathroom chain are now
 // material contacts within the enlarged pier, not visible corridor walls.
 const bath=r.walls.find(q=>q.id==='wall-section-11');
 const bathRing=bath.rings[0],end=bathRing.findIndex(v=>near(v[0],corner)&&v[1]>hall+100);
 assert(end>0,'Bedroom bath contact end');
 bathRing.splice(end,0,[corner,hall]);
 pier.flush_corridor_contact={old_pier_end:[C,D],internal_chain:oldSouth.filter(v=>v[1]<=hall).concat([[corner,hall]]),outer_edge:[[corner,hall],[lx,hall]],field_verified:false};
 r.corridor_face_chain_audit.archive_south=oldSouth;r.corridor_face_chain_audit.south=[[corner,hall],[corner,sideEnd]];
 r.corridor_face_chain_audit.south_floor_chain=[[lx,hall],[corner,hall],[corner,sideEnd]];
 const cf=r.floors.find(q=>q.id===3439849),ring=cf.rings[0],i=ring.findIndex(v=>near(v[0],frontOld)&&near(v[1],hall)),j=ring.findIndex(v=>near(v[0],corner)&&v[1]>hall+100);
 assert(i>=0&&j>i,'Bedroom hall floor return nodes');
 cf.rings=[ring.slice(0,i).concat([[rx,hall],[lx,hall],[corner,hall]],ring.slice(j))];
 for(const rid of [1,3]){
  const rr=r.rooms.find(q=>q.id===rid),floor=r.floors.find(q=>q.id===rr.geometry.floor_id),mesh=face('face-'+floor.id),fz=mesh.triangles[0][0][2];
  mesh.triangles=triangulateFace(floor.rings.map(ring=>ring.map(v=>[...v,fz])),[0,0,1]);
  rr.geometry.bounds=bounds(floor.rings.flat());
  floor.area=rr.geometry.area_m2=floor.rings.reduce((n,ring,i)=>n+(i?-1:1)*area(ring)/1e6,0);
 }
 // CORE-P87: the archived cap is triangulated with intermediate nodes
 // on its outer long edge. Orthogonalizing the finished wall moved those
 // nodes by interpolation, leaving them outside the now planar wall.
 // Conform only this existing edge to the active wall's upper edge, not
 // the inner finished ceiling or the historical cap height.
 const cap=face('face-3436072'),sourceTop=long.triangles.flat();
 const topZ=Math.max(...sourceTop.map(v=>v[2]));
 const upper=sourceTop.filter(v=>v[2]>=topZ-.000002);
 const upperFar=upper.reduce((a,b)=>a[1]<b[1]?a:b),upperNear=upper.reduce((a,b)=>a[1]>b[1]?a:b);
 assert(upperFar[1]<upperNear[1]&&Math.abs(upperFar[0]-upperNear[0])<1e-8,'Bedroom cap source edge');
 // Recover the boundary chain topologically from the existing triangles
 // (interior edges cancel). The only path from far to near which stays
 // on the outer side of the cap is the physical exterior edge.
 const key=v=>v.join(','),nodes=new Map(),edges=new Map();
 for(const t of cap.triangles)for(let i=0;i<3;i++){
  const p=t[i],q=t[(i+1)%3],a=key(p),b=key(q),k=[a,b].sort().join('|');
  nodes.set(a,p);nodes.set(b,q);
  if(edges.has(k))edges.delete(k);else edges.set(k,[a,b]);
 }
 // The far corner occurs twice at machine precision; derive the outer
 // side from its physical X plane and Y interval instead of welding
 // unrelated nodes or changing the interior triangulation.
 const candidates=[...nodes.values()].filter(v=>v[1]>upperFar[1]+.000001&&v[1]<upperNear[1]-.000001&&v[0]>partitionX&&v[0]-partitionX<1);
 assert(candidates.length===2&&candidates.every(v=>[...edges.values()].some(e=>e.includes(key(v)))),'Bedroom cap intermediate outer boundary');
 const mapped=new Map(candidates.map(v=>[key(v),[partitionX,v[1],mix(upperFar[2],upperNear[2],(v[1]-upperFar[1])/(upperNear[1]-upperFar[1]))]]));
 cap.triangles=cap.triangles.map(t=>t.map(v=>mapped.get(key(v))||v));
 cap.outer_edge_source_ids=[long.id,short.id];
 // Two other archive cells collapse under the same orthogonalization:
 // the bottom's repeated vertex is a zero-area triangle; the upper
 // return has an oppositely wound cell entirely within the already
 // continuous outer strip. Remove those derived artifacts explicitly
 // rather than depending on the renderer's display-area threshold.
 const bottom=face('face-3436053'),returnFace=face('face-3436105');
 const zero=t=>new Set(t.map(key)).size<3;
 assert(bottom.triangles.filter(zero).length===1,'Bedroom collapsed base cell');
 bottom.triangles=bottom.triangles.filter(t=>!zero(t));
 const yzCross=t=>(t[1][1]-t[0][1])*(t[2][2]-t[0][2])-(t[1][2]-t[0][2])*(t[2][1]-t[0][1]);
 const strip=short.triangles.concat(long.triangles).filter(t=>t.every(v=>v[0]===partitionX&&v[1]>=upperNear[1]-.00001&&v[1]<=back));
 const stripLow=Math.min(...strip.flat().map(v=>v[1])),stripHigh=Math.max(...strip.flat().map(v=>v[1]));
 const stripZ=Math.min(...strip.flat().map(v=>v[2])),stripTop=Math.max(...strip.flat().map(v=>v[2]));
 assert(strip.length===5&&strip.every(t=>yzCross(t)>0)&&Math.abs(strip.reduce((n,t)=>n+yzCross(t)/2,0)-(stripHigh-stripLow)*(stripTop-stripZ))<1e-7,'Bedroom complete exterior seam partition');
 const collapsed=t=>t.every(v=>v[0]===partitionX&&v[1]>=stripLow&&v[1]<=stripHigh&&v[2]>=stripZ&&v[2]<=stripTop)&&yzCross(t)<0;
 assert(returnFace.triangles.filter(collapsed).length===1,'Bedroom collapsed opposing seam cell');
 returnFace.triangles=returnFace.triangles.filter(t=>!collapsed(t));

 d.working_opening_bounds_mm=[x,back,z,X,hall,Z];
 r.bedroom_entry_depth_constraint={field_verified:false,confirmed_wall_step_mm:p.corridor_wall_step_mm,corridor_y_mm:hall,bedroom_y_mm:back,archive_bedroom_y_mm:y,archive_return_y_mm:Y,corner_x_mm:corner,source_refs:['face-3435161','face-3436594',p.id]};
 completeSharedWoodFloor(db);completeDoorwayFloorTransitions(db);
 const bridge=face('shared-wood-floor-doorway-bedroom'),fz=bridge.triangles[0][0][2];
 bridge.triangles=quad([x,back,fz],[X,back,fz],[rx,hall,fz],[lx,hall,fz]);
}

function applyBedroomDoorSurvey(db){
 const r=db.records,p=db.survey.photo_surveys.find(q=>q.room_id===1)?.door_photo_profile?.owner_survey_2026_12_16;
 if(!p)return;
 const d=r.rooms.find(q=>q.id===1).geometry.openings.find(q=>q.id==='bedroom-entry'),f=r.plan_features.find(q=>q.entity_id===d.id&&q.kind==='door_opening_symbol'),pre='bedroom-entry-detail-';
 const [x,y,z,X,Y,Z]=d.working_opening_bounds_mm,span=(items,k)=>ext(items.flatMap(q=>q.triangles.flat()),k),part=n=>r.architecture.filter(q=>q.id.startsWith(pre+n+'-'));
 const map=(items,fn)=>{for(const q of items){q.triangles=q.triangles.map(tr=>tr.map(fn));q.field_verified=false;q.source_status='owner_measured_dimensions_archive_position_provisional';}};
 const fit=(items,k,a,b)=>{const [l,h]=span(items,k);assert(h>l,'bedroom survey part');map(items,v=>{const q=v.slice();q[k]=mix(a,b,(v[k]-l)/(h-l));return q;});};
 const anchor=r.bedroom_entry_depth_constraint,center=anchor?anchor.corner_x_mm+p.corridor_right_casing_to_corner_mm+p.corridor_casing_right_mm+(p.corridor_outer_width_mm-p.corridor_casing_left_mm-p.corridor_casing_right_mm)/2:(f.points[0][0]+f.points[1][0])/2,il=center-p.clear_width_mm/2,ir=center+p.clear_width_mm/2,head=z+p.clear_height_mm,top=head+p.top_casing_height_mm;
 const old=d.working_leaf_dimensions_mm.slice(),hinge=f.swing.points[0],leafLeft=center-p.leaf_width_mm/2,leafRight=center+p.leaf_width_mm/2,bottom=z+p.bottom_gap_mm;
 // Casing opening and clear passage are physically different sections.
 // Photos show a stepped profile; allocation of the 10 mm difference
 // between the two sides is unmeasured, so use a symmetric preview only.
 const frontOpening=p.corridor_outer_width_mm-p.corridor_casing_left_mm-p.corridor_casing_right_mm;
 const extra=frontOpening-p.clear_width_mm;
 assert(extra>=0,'Bedroom casing opening smaller than clear passage');
 const offset=extra/2,frontL=il-offset,frontR=ir+offset;
 // Interpret the measured depth as ending at the corridor-facing leaf face.
 const leafBack=y+p.frame_depth_mm+p.casing_thickness_mm-p.closed_leaf_depth_from_corridor_casing_face_mm,leafFront=leafBack-p.leaf_thickness_mm;
 map(r.architecture.filter(q=>q.id.startsWith(pre+'leaf-')),v=>[leafRight+(v[0]-hinge[0])*p.leaf_width_mm/old[0],leafFront+(v[1]-hinge[1])*p.leaf_thickness_mm/old[1],bottom+(v[2]-z-10)*p.leaf_height_mm/old[2]]);
 const left=part('jamb-left'),right=part('jamb-right'),header=part('jamb-head'),th=span(header,2)[1]-span(header,2)[0];
 fit(left,0,span(left,0)[0],il);fit(right,0,ir,span(right,0)[1]);fit(header,0,il,ir);
 for(const q of [left,right,header]){fit(q,1,y,Y);if(q!==header)fit(q,2,z,head+th);}fit(header,2,head,head+th);
 for(const [side,a,b,dep0,dep1] of [['room',p.bedroom_casing_left_mm,p.bedroom_casing_right_mm,y-p.casing_thickness_mm,y],['hall',p.corridor_casing_right_mm,p.corridor_casing_left_mm,Y,Y+p.casing_thickness_mm]]){
  const ll=part('trim-'+side+'-left'),rr=part('trim-'+side+'-right'),hh=part('trim-'+side+'-head');
  const l=side==='hall'?frontL:il,u=side==='hall'?frontR:ir;
  fit(ll,0,l-a,l);fit(rr,0,u,u+b);fit(hh,0,l,u);
  for(const q of [ll,rr,hh])fit(q,1,dep0,dep1);
  fit(ll,2,z,top);fit(rr,2,z,top);fit(hh,2,head,top);
 }
 // The old casing mesh covered the end of each lining. Expose only the
 // narrow wood return between the distinct clear and front inner edges.
 // These are finish faces, not new structural filler or hidden masonry.
 r.architecture=r.architecture.filter(q=>!q.id.startsWith('bedroom-entry-casing-reveal-step-'));
 const ids=[];
 for(const [name,l,u] of [['right-from-corridor',frontL,il],['left-from-corridor',ir,frontR]]){
  if(u-l<1e-8)continue;
  const id='bedroom-entry-casing-reveal-step-'+name,c=[[l,Y,z],[u,Y,z],[u,Y,head],[l,Y,head]];
  r.architecture.push({id,room_id:1,parent_opening_id:d.id,kind:'door_stop',material_id:'interior-door-common-v1',color:r.interior_door_template.samples.stile.rgb.concat(255),triangles:[[c[0],c[1],c[2]],[c[0],c[2],c[3]]],source_status:'photo_confirmed_step_equal_side_allocation_provisional',field_verified:false,render_only:true});ids.push(id);
 }
 d.element_ids=[...d.element_ids.filter(id=>!id.startsWith('bedroom-entry-casing-reveal-step-')),...ids];
 for(const [name,a,b,c,e] of [['left',il,leafLeft+4,z,head],['right',leafRight-4,ir,z,head],['head',leafLeft+4,leafRight-4,bottom+p.leaf_height_mm-4,head]]){
  const items=r.architecture.filter(q=>q.id.startsWith('local-door-rebate-bedroom-entry-jamb-'+name+'-'));
  if(items.length){fit(items,0,a,b);fit(items,2,c,e);const dep=span(items,1),t=dep[1]-dep[0];fit(items,1,leafBack+.5,leafBack+.5+t);}
 }
 const closed=[[leafRight,leafFront],[leafLeft,leafFront],[leafLeft,leafBack],[leafRight,leafBack]],swing={points:[[leafRight,leafFront],[leafLeft,leafFront],[leafRight,leafFront-p.leaf_width_mm]],radius_mm:p.leaf_width_mm,sweep:1,status:'owner_confirmed_inward_left_from_corridor_schematic_angle',axis_status:'working_not_measured'};
 Object.assign(r.plan_features.find(q=>q.kind==='door_swing'&&q.entity_id===d.id),swing);Object.assign(r.plan_features.find(q=>q.kind==='door_leaf'&&q.entity_id===d.id),{points:closed,status:'owner_measured_leaf_working_anchor'});
 Object.assign(f,{points:[[il,y],[ir,y],[ir,Y],[il,Y]],width_mm:p.clear_width_mm,closed_leaf:closed,swing,status:'owner_measured_clear_width_archive_placement_provisional'});
 Object.assign(d,{actual_leaf_dimensions_mm:[p.leaf_width_mm,p.leaf_thickness_mm,p.leaf_height_mm],working_leaf_dimensions_mm:[p.leaf_width_mm,p.leaf_thickness_mm,p.leaf_height_mm],actual_opening_direction:p.opening_direction,actual_hinge_side:p.hinge_side_from_corridor+'_from_corridor',owner_survey_id:p.id,actual_clear_width_mm:p.clear_width_mm,actual_clear_height_mm:p.clear_height_mm,actual_frame_depth_mm:p.frame_depth_mm});
 Object.assign(r.local_door_rebate_audit.find(q=>q.id===d.id),{opening_width_mm:p.clear_width_mm,leaf_width_mm:p.leaf_width_mm,side_gaps_mm:[leafLeft-il,ir-leafRight],head_gap_mm:head-bottom-p.leaf_height_mm});
 r.bedroom_door_survey_audit={id:d.id,survey_id:p.id,field_verified:false,anchor_status:anchor?'owner_measured_local_profile_archive_world_corner_provisional':'archive_clear_center_and_bedroom_wall_face_provisional',working_frame_depth_mm:Y-y,measured_frame_depth_mm:p.frame_depth_mm,frame_depth_residual_mm:p.frame_depth_mm-(Y-y),target_corridor_wall_y_mm:y+p.frame_depth_mm,archive_corridor_return_y_mm:anchor?.archive_return_y_mm??Y,confirmed_wall_step_mm:p.corridor_wall_step_mm??null,clear_width_mm:p.clear_width_mm,clear_height_mm:p.clear_height_mm,outer_trim_height_mm:p.clear_height_mm+p.top_casing_height_mm,measured_corridor_outer_width_mm:p.corridor_outer_width_mm,unallocated_casing_to_clear_width_mm:extra,corridor_casing_inner_width_mm:frontOpening,working_casing_to_clear_side_offsets_mm:[offset,offset],side_offset_status:'equal_preview_split_not_field_measured',leaf_face_reference_status:'corridor_facing_leaf_surface_interpreted_from_measurement',unresolved:[...(anchor?['absolute corner anchor']:['corridor wall return depth and absolute corner anchor']),'individual side offsets between 840 mm casing opening and 830 mm clear opening','concealed rough opening and rebate profile'],source_refs:['face-3436129','face-3434623','face-3436164','face-3434118']};
}

function syncDoorConstructionSections(r,observation=null){
 fitExistingDoorReturns(r,observation);
 const rect=(x,y,X,Y)=>[[x,y],[X,y],[X,Y],[x,Y]];
 const boundsOf=p=>[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))];
 const section=a=>{const p=a.triangles.flat();return rect(...boundsOf(p));};
 const boxPart=p=>rect(p[0],p[1],p[0]+p[3],p[1]+p[4]);
 const specs={
  'bedroom-entry':'bedroom-entry-detail-','bathroom-door-63':'bath-door-shared-frame-',
  'living-entry':'living-entry-shared-frame-','office-detail-door':'office-entry-shared-frame-',
  'shower-entry':'shower-entry-shared-frame-','kitchen-entry':'kitchen-entry-shared-frame-'
 };
 for(const f of r.plan_features.filter(q=>q.kind==='door_opening_symbol')){
  const prefix=specs[f.entity_id];
  if(prefix){
   const parts=['left','right'].map(side=>r.architecture.find(a=>a.id===prefix+'jamb-'+side+'-edges'));
   assert(parts.every(Boolean),'Missing installed jamb '+f.entity_id);
   f.jambs=parts.map(section);
   f.rough_opening=(f.entity_id==='living-entry'?r.door_return_fit_audit.living.rough_opening:f.entity_id==='bedroom-entry'?r.door_return_fit_audit.bedroom.rough_opening:null)||rect(...boundsOf(f.jambs.flat()));
   const trims=['room','hall'].flatMap(face=>['left','right'].map(side=>r.architecture.find(a=>a.id===prefix+'trim-'+face+'-'+side+'-edges')));
   assert(trims.every(Boolean),'Missing installed casing '+f.entity_id);
   f.casings=trims.map(a=>({entity_id:a.id,points:section(a)}));
   f.frame_section_source_ids=parts.map(a=>a.id);
   f.construction_section_status='derived_from_individual_3d_frame_and_casing';
  }else if(f.entity_id==='entrance-main-door'){
   const door=r.rooms.find(q=>q.id===3).measurement.upper_entrance_recess.entry_door;
   const obj=r.photo_objects.find(q=>q.id===door.object_id),p=door.working_profile;
   // The owner confirmed a recessed lining, not an extra rectangular box.
   const trim=obj.parts.filter(q=>q[7]?.door_section_role==='trim-side'||Math.abs(q[0]-p.trim_face_world_x_mm)<.01&&q[3]===p.trim_thickness_mm&&q[4]===p.trim_width_mm&&q[5]===p.external_height_mm);
   const lining=obj.parts.filter(q=>q[7]?.door_section_role==='reveal-side'||q[4]===p.recess_profile.lining_thickness_mm&&q[5]>1000);
   const stops=obj.parts.filter(q=>q[7]?.door_section_role==='rear-side'||q[3]===p.recess_profile.rear_stop_depth_mm&&q[4]>40&&q[4]<80&&q[5]>1000);
   assert(trim.length===2&&lining.length===2&&stops.length===2,'Entrance door section source parts');
   fitEntranceDoorSection(r,f,door,obj,trim,lining,stops);
  }
 }
}

// Surveyed clear space is a geometric constraint, not a drawing overlay.
// Clip the same convex room prism from imported masonry sections and meshes.
// Component rings represent material, not alternating exterior/void rings.
// Split crossing edges into slabs, union their intervals, then triangulate.
function triangulateWallComponentUnion(rings,excluded=[]){
 const count=rings.length;rings=[...rings,...excluded];
 const eps=1e-8,cross=(a,b)=>a[0]*b[1]-a[1]*b[0],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
 const xs=[],edges=[];
 for(const [index,ring] of rings.entries())for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length];xs.push(a[0]);
  if(Math.abs(b[0]-a[0])>eps)edges.push({a,b,index});
 }
 for(let i=0;i<edges.length;i++)for(let j=i+1;j<edges.length;j++){
  const {a,b}=edges[i],{a:c,b:d}=edges[j],u=sub(b,a),v=sub(d,c),w=sub(c,a),k=cross(u,v);
  if(Math.abs(k)<=eps)continue;
  const t=cross(w,v)/k,q=cross(w,u)/k;
  if(t>0&&t<1&&q>0&&q<1)xs.push(a[0]+t*u[0]);
 }
 xs.sort((a,b)=>a-b);const X=xs.filter((x,i)=>!i||x-xs[i-1]>eps);
 const at=(e,x)=>e.a[1]+(e.b[1]-e.a[1])*(x-e.a[0])/(e.b[0]-e.a[0]);
 const result=[],emit=(a,b,c)=>{if(Math.abs(cross(sub(b,a),sub(c,a)))>eps)result.push([a,b,c]);};
 for(let i=1;i<X.length;i++){
  const l=X[i-1],r=X[i],m=(l+r)/2,intervals=[];
  const crossing=edges.filter(e=>Math.min(e.a[0],e.b[0])<m&&Math.max(e.a[0],e.b[0])>m);
  for(let n=0;n<rings.length;n++){
   const hit=crossing.filter(e=>e.index===n).sort((a,b)=>at(a,m)-at(b,m));
   assert(hit.length%2===0,'odd component crossing in wall union');
   for(let j=0;j<hit.length;j+=2){
    const lo=hit[j],hi=hit[j+1],a=at(lo,m),b=at(hi,m);if(b-a>eps)intervals.push({lo,hi,a,b,n});
   }
  }
  if(excluded.length){
   // The edge intersections already split the x axis, so the order of
   // these endpoints cannot change inside this slab.
   const ends=intervals.flatMap(q=>[{e:q.lo,y:q.a},{e:q.hi,y:q.b}]).sort((a,b)=>a.y-b.y);
   for(let j=1;j<ends.length;j++){
    const low=ends[j-1],high=ends[j];if(high.y-low.y<=eps)continue;
    const mid=(low.y+high.y)/2,active=intervals.filter(q=>q.a<mid&&q.b>mid);
    if(!active.some(q=>q.n<count)||active.some(q=>q.n>=count))continue;
    const a=[l,at(low.e,l)],b=[r,at(low.e,r)],c=[r,at(high.e,r)],d=[l,at(high.e,l)];emit(a,b,c);emit(a,c,d);
   }
   continue;
  }
  intervals.sort((a,b)=>a.a-b.a||a.b-b.b);const merged=[];
  for(const q of intervals){const last=merged.at(-1);if(last&&q.a<=last.b+eps){if(q.b>last.b){last.b=q.b;last.hi=q.hi;}}else merged.push({...q});}
  for(const q of merged){const a=[l,at(q.lo,l)],b=[r,at(q.lo,r)],c=[r,at(q.hi,r)],d=[l,at(q.hi,l)];emit(a,b,c);emit(a,c,d);}
 }
 return result;
}
// Share the existing shaft/office wall contact before union triangulation
// and floor subtraction. The archived top cap supports both endpoints;
// this is working topology, not a new field measurement.
function reconcileOfficeShaftContact(db){
 const r=db.records,shaft=r.walls.find(q=>q.id==='wall-bathroom-corridor-shaft'),wall=r.walls.find(q=>q.id==='wall-section-12'),cap=r.architecture.find(q=>q.id==='face-3436553'),returnFace=r.architecture.find(q=>q.id==='face-3436640');
 if(!shaft||!wall||!cap||!returnFace)return;
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const supported=p=>cap.triangles.flat().some(q=>dist(p,q)<.01)&&returnFace.triangles.flat().some(q=>dist(p,q)<.01);
 const contacts=shaft.rings.flatMap(ring=>ring.slice(0,-1).map((a,i)=>[a,ring[i+1]])).filter(([a,b])=>supported(a)&&supported(b)&&b[1]>a[1]);
 assert(contacts.length===1,'Office/shaft common contact requires existing cap and return');
 const [A,B]=contacts[0],candidates=[];
 // A reopened runtime already contains triangulated wall components.
 // Validate the same source edge instead of inserting a duplicate.
 if(wall.office_shaft_internal_contact){
   const old=wall.office_shaft_internal_contact;
   assert(old.edge.every((p,i)=>dist(p,[A,B][i])<1e-8),'Office/shaft changed source contact requires rederivation');
   return;
 }
 for(const ring of wall.rings)for(let i=0;i<ring.length-1;i++){
  const a=ring[i],b=ring[i+1];if(dist(a,A)<.01&&b[1]>B[1]&&b[0]<B[0])candidates.push({ring,i});
 }
 assert(candidates.length===1,'Office/shaft legacy contact edge not unique');
 const {ring,i}=candidates[0],old=ring[i].slice(),tail=ring[i+1].slice();
 const crossing=old[0]+(tail[0]-old[0])*(B[1]-old[1])/(tail[1]-old[1]);
 assert(crossing>B[0]&&crossing-B[0]<5,'Office/shaft legacy seam no longer supported');
 // Retain the old aperture-plane vertex: replacing it tilts the full
 // door-facing edge and intrudes into the installed casing.
 ring.splice(i+1,0,...(dist(old,A)<1e-8?[]:[A.slice()]),B.slice());
 wall.office_shaft_internal_contact={edge:[A.slice(),B.slice()],old_edge:[old,tail],old_crossing_x_mm:crossing,source_refs:[shaft.id,cap.id,returnFace.id],field_verified:false};
}

function normalizeWallComponentSections(db){
 const r=db.records,audit=[];
 for(const w of [...r.walls,...r.uncertain_walls]){
  if(w.ring_composition!=='union_of_exterior_components')continue;
  const input=w.rings,triangles=triangulateWallComponentUnion(input);
  assert(triangles.length,'empty declared wall component union '+w.id);
  const unionArea=triangles.reduce((n,t)=>n+area(t),0);
  // Clipping and ownership subtraction emit disjoint convex cells. A
  // second union sweep would split these cells at artificial diagonals
  // despite preserving the physical area. Keep them if the independent
  // union calculation proves there is no material overlap.
  const convex=ring=>{
   const p=ring.slice(0,-1);
   if(p.length<3||ring[0][0]!==ring.at(-1)[0]||ring[0][1]!==ring.at(-1)[1]||area(p)<=1e-10)return false;
   const turns=p.map((a,i)=>{const b=p[(i+1)%p.length],c=p[(i+2)%p.length];return (b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);});
   return turns.every(v=>v>=-1e-8)||turns.every(v=>v<=1e-8);
  };
  const retain=input.every(convex)&&Math.abs(input.reduce((n,t)=>n+area(t),0)-unionArea)<=1e-7;
  if(!retain)w.rings=triangles.map(t=>[...t,t[0]]);
  audit.push({id:w.id,input_ring_count:input.length,union_triangle_count:triangles.length,union_area_mm2:unionArea,source:w.ring_composition_source,retained_disjoint_cells:retain});
 }
 r.wall_component_union_audit=audit;
}

function enforceSurveyedClearSpace(db){
 const r=db.records,room=r.rooms.find(q=>q.id===4),w=room?.working;
 if(!w?.contour||!w.anchor)return;
 const ring=w.contour,z0=w.anchor[2],z1=z0+w.height_mm;
 const planes=ring.map((a,i)=>{const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);return p=>(dx*(p[1]-a[1])-dy*(p[0]-a[0]))/l;});
 assert(ring.every(p=>planes.every(f=>f(p)>=-1e-6)),'surveyed clear space must be convex');
 const split=(poly,tests)=>{
  let inside=poly,parts=[];
  for(const f of tests){
   if(inside.length<3)break;
   const yes=[],no=[];
   for(let i=0;i<inside.length;i++){
    const p=inside[i],q=inside[(i+1)%inside.length],u=f(p),v=f(q),A=u>=0,B=v>=0;
    (A?yes:no).push(p);
    if(A!==B){const t=u/(u-v),x=p.map((n,j)=>n+(q[j]-n)*t);yes.push(x);no.push(x);}
   }
   if(no.length>=3)parts.push(no);inside=yes;
  }
  return {inside,parts};
 };
 const closed=p=>[...p,p[0]],xy=t=>t.map(p=>p.slice(0,2));
 const sectionTriangles=w=>triangulateFace(w.rings.map(q=>q.map(p=>[...p.slice(0,2),0])),[0,0,1]).map(xy);
 const area3=p=>p.slice(1,-1).reduce((n,b,i)=>{const a=p[0],c=p[i+2],u=b.map((v,j)=>v-a[j]),v=c.map((x,j)=>x-a[j]);return n+Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;},0);
 const audit={room_id:room.id,source:'surveyed_room_clear_prism',sections:[],surfaces:[]};
 for(const w of [...r.walls,...r.uncertain_walls]){
  const cuts=sectionTriangles(w).map(t=>split(t,planes)),removed=cuts.reduce((n,q)=>n+area(q.inside),0);
  if(removed<=.01)continue;
  const rings=cuts.flatMap(q=>q.parts).filter(p=>area(p)>1e-7).map(closed);
  audit.sections.push({id:w.id,removed_mm2:removed});
  w.rings=rings;
 }
 r.walls=r.walls.filter(w=>w.rings.length);r.uncertain_walls=r.uncertain_walls.filter(w=>w.rings.length);
 // Preserve the actual finished wall face and do not clip trim or fixtures.
 const volume=[...planes.map(f=>p=>f(p)-.001),p=>p[2]-z0-.001,p=>z1-p[2]-.001];
 for(const a of r.architecture){
  if(!['architecture','wall','reveal'].includes(a.kind)||a.render_suppressed_by)continue;
  let removed=0;const triangles=[],colors=[];
  for(const [i,t] of a.triangles.entries()){
   const q=split(t,volume),loss=area3(q.inside);
   const parts=loss>1e-6?q.parts:[t];if(loss>1e-6)removed+=loss;
   for(const p of parts)for(let k=1;k+1<p.length;k++){const tri=[p[0],p[k],p[k+1]];if(area3(tri)>1e-8){triangles.push(tri);if(a.triangle_colors)colors.push(a.triangle_colors[i]);}}
  }
  if(removed>1e-6){audit.surfaces.push({id:a.id,removed_mm2:removed});a.triangles=triangles;if(a.triangle_colors)a.triangle_colors=colors;}
 }
 r.architecture=r.architecture.filter(a=>a.triangles.length);
 for(const w of [...r.walls,...r.uncertain_walls]){
  const residual=sectionTriangles(w).reduce((n,t)=>n+area(split(t,planes).inside),0);
  assert(residual<=.011,'wall occupies surveyed room clear space: '+w.id);
 }
 r.surveyed_clear_space_audit=audit;
}

// Audit all rooms by exact polygon intersection, not bounding boxes or labels.
function auditWallFloorIntersections(r){
 const tri=w=>triangulateFace(w.rings.map(q=>q.map(p=>[...p.slice(0,2),0])),[0,0,1]).map(t=>t.map(p=>p.slice(0,2)));
 const cut=(p,t)=>{const [a,b,c]=t,cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),sign=Math.sign(cross(a,b,c));
  for(let i=0;i<3;i++){const a=t[i],b=t[(i+1)%3],out=[],f=p=>sign*cross(a,b,p);for(let j=0;j<p.length;j++){const v=p[j],w=p[(j+1)%p.length],u=f(v),s=f(w);if(u>=0)out.push(v);if((u>=0)!==(s>=0))out.push(v.map((x,k)=>x+(w[k]-x)*u/(u-s)));}p=out;if(p.length<3)return 0;}return area(p);};
 const sections=[...r.walls,...r.uncertain_walls].map(w=>({id:w.id,triangles:tri(w)}));
 return r.rooms.map(q=>{const f=r.floors.find(f=>f.id===q.geometry?.floor_id),ts=f?tri(f):[];const hits=sections.map(w=>({wall_id:w.id,overlap_mm2:w.triangles.reduce((s,t)=>s+ts.reduce((n,u)=>n+cut(t,u),0),0)})).filter(w=>w.overlap_mm2>1).sort((a,b)=>b.overlap_mm2-a.overlap_mm2);return {room_id:q.id,source_status:q.geometry?.source_status,section_overlaps:hits};});
}

// Entrance trim, reveal and rear frame are one connected installed assembly.
// Keep every owner-measured visible dimension and fit only unmeasured backing
// sections to the existing structural returns and the actual leaf hinge.
function fitEntranceDoorSection(r,f,door,obj,trim,lining,stops){
 const p=door.working_profile,range=(pts,k)=>[Math.min(...pts.map(v=>v[k])),Math.max(...pts.map(v=>v[k]))];
 const pts=id=>r.architecture.find(q=>q.id===id).triangles.flat();
 const A=pts('face-3435063'),B=pts('face-3437680'),lo=range(A,1)[0],hi=range(B,1)[0];
 const front=p.trim_face_world_x_mm,back=p.leaf_outer_face_world_x_mm;
 const low=range(f.closed_leaf,1)[0],high=range(f.closed_leaf,1)[1];
 const rect=q=>[[q[0],q[1]],[q[0]+q[3],q[1]],[q[0]+q[3],q[1]+q[4]],[q[0],q[1]+q[4]]];
 const mark=(q,role)=>{q[7]={...(q[7]||{}),door_section_role:role,source_status:'calculated_from_existing_wall_returns_unmeasured_backing'};};
 trim.sort((a,b)=>a[1]-b[1]);lining.sort((a,b)=>a[1]-b[1]);stops.sort((a,b)=>a[1]-b[1]);
 const faceLo=range(A,0)[0],faceHi=range(pts('face-3439958'),0)[0];
 const edges=[lo,hi],faces=[faceLo,faceHi],inner=[low-p.side_frame_width_mm,high+p.side_frame_width_mm];
 for(let i=0;i<2;i++){
  const t=trim[i],l=lining[i],s=stops[i],wall=faces[i];
  assert(wall>front&&s[0]>wall&&back>s[0]&&lo<inner[0]&&hi>inner[1],'Entrance reveal fit');
  // The trim face stays put: extend its unmeasured back to the wall.
  t[3]=wall-front;mark(t,'trim-side');
  // The existing reveal return is connected to its wall edge and rear stop.
  l[0]=wall;l[3]=s[0]-wall;l[1]=i===0?lo:inner[1];l[4]=i===0?inner[0]-lo:hi-inner[1];mark(l,'reveal-side');
  // A rear frame is not merely an isolated eight-millimetre stop. Its
  // working side section reaches the hinge on the outer face of the leaf.
  s[3]=back-s[0];mark(s,'rear-side');
 }
 f.jambs=stops.map(rect);f.casings=trim.map(q=>({entity_id:obj.id,points:rect(q)}));f.reveal_linings=lining.map(q=>({entity_id:obj.id,points:rect(q)}));
 f.rough_opening=[[front,lo],[back,lo],[back,hi],[front,hi]];
 f.construction_section_status='connected_recess_derived_from_existing_returns_and_measured_leaf';
 r.entrance_door_section_audit={source_refs:['face-3435063','face-3437680','face-3439958'],wall_edges_mm:edges,trim_back_planes_mm:faces,hinge_to_rear_frame_mm:back-(stops[0][0]+stops[0][3]),measured_leaf_width_mm:p.leaf_width_mm,measured_recess_depth_mm:p.actual_depth_from_trim_mm,field_verified:false};
}

// Work against the unioned structural wall sections, not against the nominal
// frame envelope. Where a wall turns along the opening, the visible casing
// must be cut to that return rather than penetrate the wall. Nominal measured
// trim widths in the source survey are retained; fitted widths are provisional.
// A frame envelope is not evidence of concealed masonry. Preserve the
// existing compatibility cut, but expose its provenance and the conflicting
// archive evidence separately; never change a measured leaf to fit the archive.
// Retain the portions of the original corridor-side wall skins outside the
// installed frame cut. The suppressed archive faces remain as provenance;
// the concealed masonry aperture and world placement remain unverified.
function retainOfficeCorridorWallSkins(r){
 const prefix='office-corridor-retained-skin-';
 r.architecture=r.architecture.filter(q=>!q.id.startsWith(prefix));
 const e=r.door_aperture_evidence.find(q=>q.entity_id==='office-detail-door');
 if(!e)return;
 const cut=ext(e.plan_cut.ring,0),wallY=ext(e.plan_cut.ring,1)[0];
 for(const [side,sourceId,limit,sign] of [['left','face-3438935',cut[0],-1],['right','face-3438863',cut[1],1]]){
  const source=r.architecture.find(q=>q.id===sourceId);
  assert(source?.render_suppressed_by==='office-detail-door','Office corridor archive skin '+sourceId);
  const pts=source.triangles.flat(),ys=ext(pts,1);
  // Only restore existing, coplanar surface material; never extrapolate.
  if(ys[1]-ys[0]>1e-8||Math.abs(ys[0]-wallY)>.01)continue;
  const triangles=[];
  for(const tri of source.triangles){
   const poly=[];
   for(let i=0;i<3;i++){
    const a=tri[i],b=tri[(i+1)%3],u=sign*(a[0]-limit),v=sign*(b[0]-limit);
    if(u>=0)poly.push(a.slice());
    if((u>=0)!==(v>=0)){const k=u/(u-v);poly.push(a.map((x,j)=>x+(b[j]-x)*k));}
   }
   for(let i=1;i+1<poly.length;i++){
    const [a,b,c]=[poly[0],poly[i],poly[i+1]];
    if(Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))>1e-8)triangles.push([a,b,c]);
   }
  }
  if(triangles.length)r.architecture.push({id:prefix+side,kind:source.kind,color:source.color,triangles,source_refs:[sourceId,...e.installed_frame.source_ids,'wall-section-12'],source_status:'clipped_archive_finished_skin_outside_working_frame_cut',field_verified:false});
 }
}

function resolveDoorApertureEvidence(r){
 const specs=[
  {id:'bathroom-door-63',axis:1,refs:['face-3436946','face-3438171'],candidate_wall_ids:['wall-section-11','wall-section-5'],archive_side:'bathroom_finished_returns',clear_status:'calculated_archive_not_measured'},
  {id:'office-detail-door',axis:0,refs:['face-3438935','face-3438863'],candidate_wall_ids:['wall-section-12'],archive_side:'suppressed_archive_frame_adjacent_faces',clear_status:'working_from_owner_confirmed_800_mm_width'}
 ];
 const evidence=[];
 for(const spec of specs){
  const f=r.plan_features.find(q=>q.kind==='door_opening_symbol'&&q.entity_id===spec.id);
  assert(f?.rough_opening&&f.frame_section_source_ids?.length===2,'Door aperture evidence missing '+spec.id);
  const faces=spec.refs.map(id=>r.architecture.find(q=>q.id===id));
  assert(faces.every(q=>q?.triangles.length),'Door archive evidence missing '+spec.id);
  const spans=faces.map(q=>ext(q.triangles.flat(),spec.axis));
  const archive=spec.axis===1?[spans[0][0],spans[1][1]]:[spans[0][1],spans[1][0]];
  const clear=ext(f.points,spec.axis),cut=ext(f.rough_opening,spec.axis);
  const row={entity_id:spec.id,axis:spec.axis,field_verified:false,physical_wall_id:null,
   candidate_wall_ids:spec.candidate_wall_ids,
   clear_passage:{span_mm:clear,width_mm:clear[1]-clear[0],source_status:spec.clear_status},
   installed_frame:{source_ids:f.frame_section_source_ids.slice(),envelope_span_mm:cut},
   archive_finished_evidence:{span_mm:archive,width_mm:archive[1]-archive[0],source_ids:spec.refs,source_status:spec.archive_side,field_verified:false},
   concealed_structural_aperture:{ring:null,field_verified:false,source_status:'unknown_not_measured'},
   plan_cut:{ring:f.rough_opening,source_status:'provisional_frame_envelope_not_verified_masonry'},
   differences_mm:{working_cut_minus_archive_span:(cut[1]-cut[0])-(archive[1]-archive[0]),working_clear_minus_archive_span:(clear[1]-clear[0])-(archive[1]-archive[0])}};
  f.aperture_evidence=row;evidence.push(row);
 }
 // Extend the same contract to every installed interior door. A fitted
 // return or a frame envelope is not a measurement of concealed masonry.
 const remaining=[
  {id:'bedroom-entry',axis:0,room:1,fit:'bedroom',candidates:['wall-section-10','derived-wall-cut-bedroom-entry-pier'],clear:'working_archive_not_measured'},
  {id:'living-entry',axis:0,fit:'living',candidates:['wall-section-1','wall-section-3'],clear:'working_archive_not_measured'},
  {id:'shower-entry',axis:1,room:6,candidates:['wall-section-0','wall-section-2'],clear:'working_archive_not_measured'},
  {id:'kitchen-entry',axis:0,room:7,candidates:['wall-section-2','wall-section-15'],clear:'working_archive_not_measured'}
 ];
 for(const s of remaining){
  const f=r.plan_features.find(q=>q.kind==='door_opening_symbol'&&q.entity_id===s.id);
  assert(f?.rough_opening&&f.frame_section_source_ids?.length===2,'Door aperture evidence missing '+s.id);
  const fit=s.fit?r.door_return_fit_audit[s.fit]:null;
  const opening=s.room?r.rooms.find(q=>q.id===s.room)?.geometry?.openings?.find(q=>q.id===s.id):null;
  const refs=fit?.source_refs||opening?.source_refs||[];
  assert(refs.length&&refs.every(id=>r.architecture.some(q=>q.id===id&&q.triangles.length)),'Missing door source faces '+s.id);
  const clear=ext(f.points,s.axis),frame=ext(f.jambs.flat(),s.axis),cut=ext(f.rough_opening,s.axis);
  const archive=fit?ext(fit.rough_opening,s.axis):null;
  const row={entity_id:s.id,axis:s.axis,field_verified:false,physical_wall_id:null,
   candidate_wall_ids:s.candidates,
   clear_passage:{span_mm:clear,width_mm:clear[1]-clear[0],source_status:opening?.owner_survey_id&&Number.isFinite(opening.actual_clear_width_mm)?'owner_measured_width_working_position':s.clear,...(opening?.owner_survey_id&&Number.isFinite(opening.actual_clear_width_mm)?{observed_width_mm:opening.actual_clear_width_mm,observation_id:opening.owner_survey_id,residual_mm:clear[1]-clear[0]-opening.actual_clear_width_mm}:{})},
   installed_frame:{source_ids:f.frame_section_source_ids.slice(),envelope_span_mm:frame},
   archive_finished_evidence:{span_mm:archive,width_mm:archive?archive[1]-archive[0]:null,source_ids:refs.slice(),source_status:fit?'fitted_existing_returns_not_measured':'archive_opening_faces_not_independently_reconstructed',field_verified:false},
   concealed_structural_aperture:{ring:null,field_verified:false,source_status:'unknown_not_measured'},
   plan_cut:{ring:f.rough_opening,source_status:fit?'provisional_existing_returns_not_verified_masonry':'provisional_frame_envelope_not_verified_masonry'},
   differences_mm:{working_cut_minus_archive_span:archive?(cut[1]-cut[0])-(archive[1]-archive[0]):null,working_clear_minus_archive_span:archive?(clear[1]-clear[0])-(archive[1]-archive[0]):null}};
  f.aperture_evidence=row;evidence.push(row);
 }
 r.door_aperture_evidence=evidence;
}

// Independent corridor-side observation; never resize the measured office leaf.
function auditOfficeCorridorCasingSpan(r,ownerJunction){
 const o=ownerJunction?.office;
 if(o?.corridor_side_inner_casing_span_mm==null)return;
 const f=r.plan_features.find(q=>q.kind==='door_opening_symbol'&&q.entity_id==='office-detail-door');
 const ids=['office-entry-shared-frame-trim-room-left-edges','office-entry-shared-frame-trim-room-right-edges'];
 const xs=ids.map(id=>ext(r.architecture.find(q=>q.id===id).triangles.flat(),0));
 const ys=ext(f.jambs.flat(),1),center=(xs[0][1]+xs[1][0])/2;
 const hall=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===3).geometry.floor_id);
 const spans=hall.rings.flatMap(ring=>ring.slice(0,-1).flatMap((a,i)=>{const b=ring[i+1];return Math.abs(a[1]-ys[0])<=.05&&Math.abs(b[1]-ys[0])<=.05&&Math.abs(a[0]-b[0])>1e-7?[[Math.min(a[0],b[0]),Math.max(a[0],b[0])]]:[];})).sort((a,b)=>a[0]-b[0]);
 const runs=[];
 for(const a of spans){const b=runs.at(-1);if(b&&a[0]<=b[1]+1e-7)b[1]=Math.max(b[1],a[1]);else runs.push(a.slice());}
 const matches=runs.filter(a=>a[0]<=center&&a[1]>=center);assert(matches.length===1,'Office corridor connected boundary');
 const corners=matches[0],A=o.corridor_side_left_corner_to_outer_casing_mm,L=o.corridor_side_left_casing_width_mm,S=o.corridor_side_inner_casing_span_mm,R=o.corridor_side_right_casing_width_mm,B=o.corridor_side_right_corner_to_outer_casing_mm;
 assert([A,L,S,R,B].every(v=>Number.isFinite(v)&&v>=0)&&L>0&&S>0&&R>0,'Owner casing chain');
 const local=[0,A,A+L,A+L+S,A+L+S+R,A+L+S+R+B];
 const actualSpan=xs[1][0]-xs[0][1],actualWidth=corners[1]-corners[0];
 r.office_corridor_casing_audit={observation_id:o.corridor_inner_casing_span_observation?.id??null,source_ids:ids,observed_span_mm:S,actual_span_mm:actualSpan,span_residual_mm:actualSpan-S,observed_corner_chain_mm:local.at(-1),actual_corner_chain_mm:actualWidth,chain_residual_mm:actualWidth-local.at(-1),target_local_profile_mm:local,actual_corner_world_x_mm:corners,actual_casing_world_x_mm:xs,world_anchor_mm:null,world_anchor_status:'unresolved_independent_lateral_datum',field_verified:false};
 if(o.corridor_side_left_leaf_to_casing_mm!=null){
  const leaf=ext(f.closed_leaf,0),left=leaf[0]-xs[0][1],right=xs[1][0]-leaf[1],L=o.corridor_side_left_leaf_to_casing_mm,R=S-(leaf[1]-leaf[0])-L,target=[xs[0][0]-A,xs[1][1]+B];
  Object.assign(r.office_corridor_casing_audit,{offset_observation_id:o.corridor_left_leaf_to_casing_observation?.id??null,leaf_width_mm:leaf[1]-leaf[0],left_offset_observed_mm:L,left_offset_actual_mm:left,left_offset_residual_mm:left-L,right_offset_calculated_mm:R,right_offset_actual_mm:right,right_offset_residual_mm:right-R,conditional_target_corner_world_x_mm:target,conditional_corner_displacement_mm:target.map((v,k)=>v-corners[k]),conditional_world_anchor_status:'relative_to_existing_working_leaf_not_verified_absolute'});
 }
}

function fitDoorCasingsAndLeafSections(r,ownerJunction=null){
 // Measured corridor casing placement relative to the unchanged closed leaf.
 const office=ownerJunction?.office;
 if(office?.corridor_side_left_leaf_to_casing_mm!=null){
  const f=r.plan_features.find(q=>q.entity_id==='office-detail-door'&&q.kind==='door_opening_symbol'),leaf=ext(f.closed_leaf,0);
  const L=office.corridor_side_left_leaf_to_casing_mm,R=office.corridor_side_inner_casing_span_mm-(leaf[1]-leaf[0])-L;
  assert(Number.isFinite(L)&&Number.isFinite(R)&&L>=0&&R>=0,'Office corridor casing chain incompatible with measured leaf');
  const ids=['office-entry-shared-frame-trim-room-left-edges','office-entry-shared-frame-trim-room-right-edges'],targets=[leaf[0]-L,leaf[1]+R];
  for(let k=0;k<2;k++){
   const id=ids[k],mesh=r.architecture.find(q=>q.id===id),dx=targets[k]-ext(mesh.triangles.flat(),0)[1-k];
   for(const a of r.architecture.filter(q=>q.id.startsWith(id.replace(/-edges$/,'-'))))a.triangles=a.triangles.map(tr=>tr.map(p=>[p[0]+dx,p[1],p[2]]));
   const part=f.casings.find(q=>q.entity_id===id);part.points=part.points.map(p=>[p[0]+dx,p[1]]);
  }
 }
 // SH-Q04: locate the two measured corridor casing edges relative to the
 // existing entrance casing. Retain the frame, leaf, aperture and wet-side casing.
 // Only apply while both new inner edges lie on the physical jamb front.
 const shower=r.rooms.find(q=>q.id===6),joint=shower?.measurement?.junction_observations,cw=shower?.measurement?.casing_observations,entrance=r.rooms.find(q=>q.id===3)?.measurement?.upper_entrance_recess?.entry_door?.owner_survey;
 let showerPlacement=null,showerWetPlacement=null;
 if(joint&&cw&&entrance?.entry_trim_to_shower_trim_mm!=null){
  const f=r.plan_features.find(q=>q.entity_id==='shower-entry'&&q.kind==='door_opening_symbol'),front=r.photo_objects.find(q=>q.id===13125).parts[1];
  const start=front[1]+front[4]+entrance.entry_trim_to_shower_trim_mm,targets=[start+cw.corridor_casing_width_mm,start+joint.corridor_outer_casing_span_mm-cw.corridor_casing_width_mm];
  const js=f.frame_section_source_ids.map(id=>r.architecture.find(q=>q.id===id)).sort((a,b)=>ext(a.triangles.flat(),1)[0]-ext(b.triangles.flat(),1)[0]),bounds=js.map(q=>ext(q.triangles.flat(),1));
  assert(joint.corridor_outer_casing_span_mm>2*cw.corridor_casing_width_mm,'SH-Q04 positive casing interval');
  if(targets.every((v,k)=>v>=bounds[k][0]-1e-7&&v<=bounds[k][1]+1e-7)){
   const ids=['shower-entry-shared-frame-trim-room-left-edges','shower-entry-shared-frame-trim-room-right-edges'];
   for(let k=0;k<2;k++){
    const id=ids[k],mesh=r.architecture.find(q=>q.id===id),dy=targets[k]-ext(mesh.triangles.flat(),1)[1-k];
    for(const a of r.architecture.filter(q=>q.id.startsWith(id.replace(/-edges$/,'-'))))a.triangles=a.triangles.map(tr=>tr.map(p=>[p[0],p[1]+dy,p[2]]));
    const part=f.casings.find(q=>q.entity_id===id);part.points=part.points.map(p=>[p[0],p[1]+dy]);
   }
   showerPlacement={f,js,ids,targets};
   // SH-Q05 constrains the wet casing independently of the unverified stop profile.
   const o=shower.measurement.casing_to_passage_observations;
   if(o&&[o.corridor_outer_to_clear_edge_mm,o.room_outer_to_clear_edge_mm,o.room_outer_casing_span_mm].every(Number.isFinite)){
    const wetHigh=start+joint.corridor_outer_casing_span_mm+o.room_outer_to_clear_edge_mm-o.corridor_outer_to_clear_edge_mm;
    const wetTargets=[wetHigh-o.room_outer_casing_span_mm+cw.room_casing_width_mm,wetHigh-cw.room_casing_width_mm];
    if(o.room_outer_casing_span_mm>2*cw.room_casing_width_mm&&wetTargets.every((v,k)=>v>=bounds[k][0]-1e-7&&v<=bounds[k][1]+1e-7)){
     const wetIds=['shower-entry-shared-frame-trim-hall-left-edges','shower-entry-shared-frame-trim-hall-right-edges'];
     for(let k=0;k<2;k++){
      const id=wetIds[k],mesh=r.architecture.find(q=>q.id===id),dy=wetTargets[k]-ext(mesh.triangles.flat(),1)[1-k];
      for(const a of r.architecture.filter(q=>q.id.startsWith(id.replace(/-edges$/,'-'))))a.triangles=a.triangles.map(tr=>tr.map(p=>[p[0],p[1]+dy,p[2]]));
      const part=f.casings.find(q=>q.entity_id===id);part.points=part.points.map(p=>[p[0],p[1]+dy]);
     }
     showerWetPlacement={f,js,ids:wetIds,targets:wetTargets};
    }
   }
  }
 }
 const plan=architecturalPlan(r),edges=plan.wall_boundary;
 const range=(p,j)=>[Math.min(...p.map(v=>v[j])),Math.max(...p.map(v=>v[j]))];
 const rect=(axis,u,U,v,V)=>axis===0?[[u,v],[U,v],[U,V],[u,V]]:[[v,u],[V,u],[V,U],[v,U]];
 const intervals=(axis,v)=>{
  const d=1-axis,h=[];
  for(const e of edges){const a=e.a,b=e.b;if((a[d]>v)===(b[d]>v))continue;h.push(a[axis]+(b[axis]-a[axis])*(v-a[d])/(b[d]-a[d]));}
  h.sort((a,b)=>a-b);
  assert(h.length%2===0,'Open structural section at door casing');
  return h.filter((_,i)=>i%2===0).map((lo,i)=>[lo,h[i*2+1]]);
 };
 const widthAt=(axis,inner,sign,width,lo,hi)=>{
  const d=1-axis,N=Math.max(2,Math.ceil((hi-lo)/.2)),samples=Array.from({length:N},(_,i)=>mix(lo,hi,(i+.5)/N));
  for(const e of edges)for(const p of [e.a,e.b])if(p[d]>lo&&p[d]<hi)for(const delta of [-.00001,.00001])if(p[d]+delta>lo&&p[d]+delta<hi)samples.push(p[d]+delta);
  samples.push(lo+.00001,hi-.00001);
  let allowed=width;
  for(const v of samples)for(const t of intervals(axis,v)){
   const a=Math.min((t[0]-inner)*sign,(t[1]-inner)*sign),b=Math.max((t[0]-inner)*sign,(t[1]-inner)*sign);
   if(b>.001&&a<allowed)allowed=Math.min(allowed,Math.max(0,a));
  }
  return allowed;
 };
 const audit=[];
 for(const f of r.plan_features.filter(q=>q.kind==='door_opening_symbol')){
  const axis=Math.abs(f.points[1][0]-f.points[0][0])>Math.abs(f.points[1][1]-f.points[0][1])?0:1,dep=1-axis;
  if(f.frame_section_source_ids){
   for(let i=0;i<f.casings.length;i+=2){
    const pair=f.casings.slice(i,i+2),ends=[],faceAudit=[];
    for(let k=0;k<2;k++){
     const c=pair[k],mesh=r.architecture.find(q=>q.id===c.entity_id),prefix=c.entity_id.replace(/-edges$/,'-'),p=mesh.triangles.flat(),a=range(p,axis),b=range(p,dep),sign=k===0?-1:1,inner=a[k===0?1:0],nominal=a[1]-a[0];
     const showerWidth=f.entity_id==='shower-entry'?r.rooms.find(q=>q.id===6)?.measurement?.casing_observations:null;
     const measuredWidth=showerWidth?(mesh.triangles.flat().every(p=>p[0]<=Math.min(...f.jambs.flat().map(p=>p[0]))+.001)?showerWidth.corridor_casing_width_mm:showerWidth.room_casing_width_mm):c.entity_id==='office-entry-shared-frame-trim-room-left-edges'?ownerJunction?.office?.corridor_side_left_casing_width_mm:c.entity_id==='office-entry-shared-frame-trim-room-right-edges'?ownerJunction?.office?.corridor_side_right_casing_width_mm:c.entity_id==='bath-door-shared-frame-trim-room-right-edges'?ownerJunction?.bathroom?.room_side_left_casing_width_mm:null;
     const requested=measuredWidth??nominal;
     let width=widthAt(axis,inner,sign,requested,...b);
     assert(width>1,'No usable casing section '+c.entity_id);
     if(nominal-width>.01||showerWidth&&Math.abs(nominal-width)>.01){
      width=Math.max(1,requested-width>.01?width-.005:width);
      for(const q of r.architecture.filter(q=>q.id.startsWith(prefix))){
       q.triangles=q.triangles.map(tr=>tr.map(v=>{const u=v.slice();u[axis]=inner+(u[axis]-inner)*width/nominal;return u;}));
       q.source_status='fitted_to_existing_wall_return_casing_width_not_field_verified';q.field_verified=false;
      }
     }else width=nominal;
     const outer=inner+sign*width;ends.push(outer);
     c.points=rect(axis,Math.min(inner,outer),Math.max(inner,outer),...b);
     faceAudit.push({id:c.entity_id,nominal_width_mm:nominal,fitted_width_mm:width,...(measuredWidth==null?{}:{observed_width_mm:measuredWidth,residual_mm:width-measuredWidth}),field_verified:false});
    }
    // The top casing terminates at the same two fitted side profiles.
    const headPrefix=pair[0].entity_id.replace(/left-edges$/,'head-');
    const header=r.architecture.filter(q=>q.id.startsWith(headPrefix));
    if(header.length&&faceAudit.some(q=>q.nominal_width_mm-q.fitted_width_mm>.01||f.entity_id==='shower-entry'&&Math.abs(q.nominal_width_mm-q.fitted_width_mm)>.01)){
     const a=range(header.flatMap(q=>q.triangles.flat()),axis);
     for(const q of header){q.triangles=q.triangles.map(tr=>tr.map(v=>{const u=v.slice();u[axis]=mix(ends[0],ends[1],(u[axis]-a[0])/(a[1]-a[0]));return u;}));q.source_status='fitted_to_existing_wall_return_casing_width_not_field_verified';q.field_verified=false;}
    }
    if(f.entity_id==='shower-entry'){
     const obs=r.rooms.find(q=>q.id===6)?.measurement?.casing_observations;
     if(obs&&header.length){
      const zz=range(header.flatMap(q=>q.triangles.flat()),2),target=pair[0].entity_id.includes('-room-')?obs.corridor_casing_width_mm:obs.room_casing_width_mm;
      for(const q of header)q.triangles=q.triangles.map(tr=>tr.map(p=>[p[0],p[1],zz[0]+(p[2]-zz[0])*target/(zz[1]-zz[0])]));
     }
    }
    audit.push(...faceAudit.map(q=>({...q,door_id:f.entity_id})));
   }
  }
  if(f.swing&&f.closed_leaf?.length===4){
   // The open polygon is the actual closed leaf rotated about the recorded
   // hinge, not a second invented rectangle starting at an arc endpoint.
   const [h,c,o]=f.swing.points,u=c.map((v,k)=>v-h[k]),v=o.map((x,k)=>x-h[k]),angle=Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1]);
   const rotate=p=>{const x=p[0]-h[0],y=p[1]-h[1];return [h[0]+x*Math.cos(angle)-y*Math.sin(angle),h[1]+x*Math.sin(angle)+y*Math.cos(angle)];};
   f.open_leaf=f.closed_leaf.map(rotate);
   // Use the nearest actual free-edge point for the plan arc, preserving
   // the physical pivot and the original angle.
   const closest=f.closed_leaf.map((a,i)=>{const b=f.closed_leaf[(i+1)%4],d=b.map((x,k)=>x-a[k]),t=clamp(d.reduce((n,x,k)=>n+x*(c[k]-a[k]),0)/(d[0]**2+d[1]**2),0,1);return a.map((x,k)=>x+t*d[k]);}).sort((a,b)=>Math.hypot(a[0]-c[0],a[1]-c[1])-Math.hypot(b[0]-c[0],b[1]-c[1]))[0];
   f.swing={...f.swing,points:[h,closest,rotate(closest)],radius_mm:Math.hypot(closest[0]-h[0],closest[1]-h[1])};
  }
 }
 r.door_casing_fit_audit=audit;
 // The bedroom photos show mitred architraves, not overlapping square
 // header and stile boxes. Use the actual fitted widths on each side.
 // Unequal fitted widths remain a geometric discrepancy, not a 45-degree claim.
 const miters=[];
 for(const f of r.plan_features.filter(q=>q.kind==='door_opening_symbol'&&q.frame_section_source_ids)){
  const axis=Math.abs(f.points[1][0]-f.points[0][0])>Math.abs(f.points[1][1]-f.points[0][1])?0:1;
  for(let i=0;i<f.casings.length;i+=2){
   const pair=f.casings.slice(i,i+2),parts=id=>r.architecture.filter(q=>q.id.startsWith(id.replace(/-edges$/,'-')));
   const left=parts(pair[0].entity_id),right=parts(pair[1].entity_id),header=parts(pair[0].entity_id.replace(/left-edges$/,'head-edges'));
   const ext=(a,j)=>range(a.flatMap(q=>q.triangles.flat()),j);
   const L=ext(left,axis),R=ext(right,axis),X=ext(header,axis),Z=ext(header,2);
   assert(L[1]>L[0]&&R[1]>R[0]&&X[1]>X[0]&&Z[1]>Z[0],'Invalid mitre '+f.entity_id);
   for(const [items,B,side] of [[left,L,0],[right,R,1]]){
    const H=ext(items,2);
    for(const q of items){
     q.triangles=q.triangles.filter(tr=>!tr.every(p=>Math.abs(p[2]-H[1])<1e-7)).map(tr=>tr.map(p=>{
      const v=p.slice(),u=(p[axis]-B[0])/(B[1]-B[0]),top=side?mix(Z[0],Z[1],u):mix(Z[1],Z[0],u);
      v[2]=mix(H[0],top,(p[2]-H[0])/(H[1]-H[0]));return v;
     }));
    }
   }
   for(const q of header){
    q.triangles=q.triangles.filter(tr=>![X[0],X[1]].some(x=>tr.every(p=>Math.abs(p[axis]-x)<1e-7))).map(tr=>tr.map(p=>{
     const v=p.slice(),u=(p[axis]-X[0])/(X[1]-X[0]),h=(p[2]-Z[0])/(Z[1]-Z[0]);
     v[axis]=mix(mix(L[1],L[0],h),mix(R[0],R[1],h),u);return v;
    }));
   }
   miters.push({door_id:f.entity_id,side:pair[0].entity_id.includes('-hall-')?'hall':'room',left_width_mm:L[1]-L[0],right_width_mm:R[1]-R[0],head_width_mm:Z[1]-Z[0],field_verified:false,angle_status:'derived_from_fitted_widths_not_measured'});
  }
 }
 // The old casings covered both jamb ends. Close only the
 // exposed portions of the existing jamb faces after relocating the casing.
 // These are boundary faces of the same jamb, not extra fillers or wall bodies.
 for(const [placement,wet] of [[showerPlacement,false],[showerWetPlacement,true]])if(placement){
  const {js,ids}=placement,head=r.architecture.find(q=>q.id===('shower-entry-shared-frame-trim-'+(wet?'hall':'room')+'-head-edges')),top=ext(head.triangles.flat(),2)[0];
  for(let k=0;k<2;k++){
   const jamb=js[k],pts=jamb.triangles.flat(),x=ext(pts,0)[wet?1:0],z=ext(pts,2)[0],j=ext(pts,1),c=ext(r.architecture.find(q=>q.id===ids[k]).triangles.flat(),1),lo=k===0?c[1]:j[0],hi=k===0?j[1]:c[0];
   assert(lo>=j[0]-1e-7&&hi<=j[1]+1e-7&&hi>=lo-1e-7,'SH-Q04 exposed jamb remains on original physical body');
   if(hi-lo>1e-7){
    const A=[x,lo,z],B=[x,lo,top],C=[x,hi,top],D=[x,hi,z];
    if(wet)jamb.triangles.push([A,C,B],[A,D,C]);else jamb.triangles.push([A,B,C],[A,C,D]);
   }
  }
 }

 // The owner-confirmed office corridor casing offsets expose the existing
 // jamb ends just as in the shower. The previous fully covered end faces
 // were omitted by the common frame generator. Restore only uncovered
 // boundary faces, without adding material or moving any body or casing.
 if(office?.corridor_side_left_leaf_to_casing_mm!=null){
  const f=r.plan_features.find(q=>q.entity_id==='office-detail-door'&&q.kind==='door_opening_symbol');
  const head=r.architecture.find(q=>q.id==='office-entry-shared-frame-trim-room-head-edges');
  const top=ext(head.triangles.flat(),2)[0];
  const js=f.frame_section_source_ids.map(id=>r.architecture.find(q=>q.id===id)).sort((a,b)=>ext(a.triangles.flat(),0)[0]-ext(b.triangles.flat(),0)[0]);
  for(const [k,jamb] of js.entries()){
   const side=k===0?'left':'right',pts=jamb.triangles.flat(),y=ext(pts,1)[0],z=ext(pts,2)[0],j=ext(pts,0);
   const casing=r.architecture.find(q=>q.id==='office-entry-shared-frame-trim-room-'+side+'-edges'),cp=casing.triangles.flat(),c=ext(cp,0);
   assert(Math.abs(ext(cp,1)[1]-y)<1e-7&&Math.abs(ext(head.triangles.flat(),1)[1]-y)<1e-7,'Office corridor casing contacts original jamb end');
   assert(top>=z&&top<=ext(pts,2)[1]+1e-7,'Office head lies within existing jamb height');
   const lo=k===0?Math.max(j[0],Math.min(j[1],c[1])):j[0],hi=k===0?j[1]:Math.max(j[0],Math.min(j[1],c[0]));
   if(hi-lo>1e-7){
    const A=[lo,y,z],B=[hi,y,z],C=[hi,y,top],D=[lo,y,top];
    jamb.triangles.push([A,B,C],[A,C,D]);
   }
  }
 }
 // CORE-P57: the measured narrow bathroom casing no longer covers
 // the full end of its existing jamb. Restore that part of the jamb's
 // own boundary below the header, never add a filler or extend the body.
 if(ownerJunction?.bathroom?.room_side_left_casing_width_mm!=null){
  const prefix='bath-door-shared-frame-',part=id=>r.architecture.find(q=>q.id===prefix+id+'-edges');
  const jamb=part('jamb-right'),casing=part('trim-room-right'),head=part('trim-room-head');
  const jp=jamb.triangles.flat(),cp=casing.triangles.flat(),hp=head.triangles.flat();
  const x=ext(jp,0)[0],z=ext(jp,2)[0],top=ext(hp,2)[0],j=ext(jp,1),c=ext(cp,1);
  assert(Math.abs(ext(cp,0)[1]-x)<1e-7&&Math.abs(ext(hp,0)[1]-x)<1e-7,'Bathroom narrow casing contacts existing jamb end');
  assert(top>=z&&top<=ext(jp,2)[1]+1e-7,'Bathroom head lies within existing jamb height');
  assert(c[0]<=j[0]+1e-7,'Bathroom narrow casing inner edge no longer covers jamb inner edge');
  const lo=Math.max(j[0],Math.min(j[1],c[1])),hi=j[1];
  if(hi-lo>1e-7){
   const A=[x,lo,z],B=[x,lo,top],C=[x,hi,top],D=[x,hi,z];
   jamb.triangles.push([A,B,C],[A,C,D]);
  }
 }
 r.door_casing_mitre_audit=miters;
 const bed=r.bedroom_door_survey_audit;
 if(bed){
  const f=r.plan_features.find(q=>q.entity_id==='bedroom-entry'&&q.kind==='door_opening_symbol'),d=r.rooms.find(q=>q.id===1).geometry.openings.find(q=>q.id==='bedroom-entry');
  const hall=f.casings.slice(2),L=ext(hall[0].points,0),R=ext(hall[1].points,0),Y=ext(hall.flatMap(q=>q.points),1);
  const F=ext(f.closed_leaf,1),J=ext(f.jambs.flat(),1);
  const wall=r.architecture.find(q=>q.id==='face-3435161'),side=r.architecture.find(q=>q.id==='face-3436594');
  const wallY=ext(wall.triangles.flat(),1)[0],cornerX=ext(side.triangles.flat(),0)[0];
  Object.assign(bed,{working_casing_inner_width_mm:R[0]-L[1],working_corridor_outer_width_mm:R[1]-L[0],working_corridor_casing_widths_right_left_mm:[L[1]-L[0],R[1]-R[0]],working_leaf_depth_from_casing_face_mm:Y[1]-F[1],working_frame_depth_mm:J[1]-J[0],frame_depth_residual_mm:bed.measured_frame_depth_mm-(J[1]-J[0]),working_corridor_wall_step_mm:Y[0]-wallY,working_right_casing_to_corner_mm:L[0]-cornerX,corridor_main_wall_reference_y_mm:wallY,corridor_main_wall_reference_source:'face-3435161',candidate_wall_depth_if_flush_mm:wallY-J[0],candidate_depth_residual_if_flush_mm:bed.measured_frame_depth_mm-(wallY-J[0]),candidate_right_corner_reference_x_mm:cornerX,candidate_corner_source:'face-3436594',candidate_corner_field_verified:false});
  // The target local envelope is fully constrained by measured outer,
  // clear and casing dimensions; the global pose is not yet resolved.
  const target=bed.measured_corridor_outer_width_mm;
  bed.target_local_profile_mm={corridor_outer:[0,target],corridor_casing_inner:[30,target-70],clear:[30+bed.working_casing_to_clear_side_offsets_mm[0],target-70-bed.working_casing_to_clear_side_offsets_mm[1]],frame_depth:[0,bed.measured_frame_depth_mm],reference:'world X increases from corridor right to left; equal step split provisional'};
 }
}


// Report the installed living leaf / jamb conflict from the actual final plan
// section. A nominal clearance or a successful draw does not prove a clear
// swing. The hinge axis is not measured; never shift it to hide a collision.
// Conservative continuous clearance certificate using analytic extrema of
// the rotating leaf vertices. Failure is inconclusive, not a collision.
function continuousLeafJambClearance(f){
 const [h,c,o]=f.swing.points,u=c.map((v,k)=>v-h[k]),v=o.map((x,k)=>x-h[k]);
 const angle=Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1]),lo=Math.min(0,angle),hi=Math.max(0,angle);
 const envelope=[0,1].map(k=>{
  const values=[];
  for(const p of f.closed_leaf){
   const dx=p[0]-h[0],dy=p[1]-h[1],A=k===0?dx:dy,B=k===0?-dy:dx;
   const at=t=>h[k]+A*Math.cos(t)+B*Math.sin(t);
   values.push(at(lo),at(hi));
   const phase=Math.atan2(B,A);
   for(let n=Math.ceil((lo-phase)/Math.PI);n<=Math.floor((hi-phase)/Math.PI);n++)values.push(at(phase+n*Math.PI));
  }
  return [Math.min(...values),Math.max(...values)];
 });
 const jambs=f.jambs.map(j=>{
  const gaps=[0,1].map(k=>{const [a,b]=ext(j,k),[l,u]=envelope[k];return Math.max(a-u,l-b);});
  const axis=gaps[1]>gaps[0]?1:0,clearance=gaps[axis];
  return {axis,minimum_separation_lower_bound_mm:clearance,certified:clearance>0.001};
 });
 return {method:'analytic_rotated_vertex_extrema_axis_separation',angle_interval_deg:[lo*180/Math.PI,hi*180/Math.PI],swept_bounds_xy_mm:envelope,jambs,certified:jambs.every(j=>j.certified),field_verified:false,scope:'working_leaf_body_vs_installed_jambs_only; excludes hardware and other obstacles'};
}

function auditDoorSwing(r,id,jambSourceIds=null){
 const f=r.plan_features.find(q=>q.entity_id===id&&q.kind==='door_opening_symbol');
 if(!f?.swing||f.closed_leaf?.length!==4||f.jambs?.length!==2)return;
 const [h,c,o]=f.swing.points,u=c.map((v,k)=>v-h[k]),v=o.map((x,k)=>x-h[k]);
 const angle=Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1]);
 const clip=(poly,k,b,sign)=>{
  const out=[];
  for(let i=0;i<poly.length;i++){
   const p=poly[i],q=poly[(i+1)%poly.length],a=sign*(p[k]-b),c=sign*(q[k]-b);
   if(a>=0)out.push(p);
   if((a>=0)!==(c>=0))out.push(p.map((x,j)=>x+(q[j]-x)*a/(a-c)));
  }
  return out;
 };
 const intersection=(ring,jamb)=>{
  let poly=ring;
  for(let k=0;k<2;k++){const [lo,hi]=ext(jamb,k);poly=clip(poly,k,lo,1);poly=clip(poly,k,hi,-1);}
  // Translate to local coordinates before the shoelace sum.
  return poly.length<3?0:area(poly.map(p=>p.map((x,k)=>x-poly[0][k])));
 };
 const sample=t=>{
  const a=angle*t,ring=f.closed_leaf.map(p=>{const x=p[0]-h[0],y=p[1]-h[1];return [h[0]+x*Math.cos(a)-y*Math.sin(a),h[1]+x*Math.sin(a)+y*Math.cos(a)];});
  return {angle_deg:Math.abs(a)*180/Math.PI,jamb_overlap_mm2:f.jambs.map(j=>intersection(ring,j))};
 };
 const n=Math.max(1,Math.ceil(Math.abs(angle)*180/Math.PI)),steps=Array.from({length:n+1},(_,i)=>sample(i/n));
 const max=Math.max(...steps.flatMap(q=>q.jamb_overlap_mm2)),blocked=max>.01;
 return {source:'final_installed_leaf_and_jamb_sections',entity_id:f.entity_id,hinge_world_xy_mm:h.slice(),jamb_source_ids:(jambSourceIds||f.frame_section_source_ids).slice(),closed:steps[0],opened:steps.at(-1),samples:steps,max_sampled_overlap_mm2:max,collision_detected:blocked,continuous_clearance:continuousLeafJambClearance(f),status:blocked?'unresolved_working_hinge_jamb_collision':'sampled_leaf_jamb_clear_not_field_verified',field_verified:false,scope:'leaf_body_vs_jambs_only; sampled_angles_not_full_hardware_or_swept_volume_certificate'};
}


function auditLivingDoorSwing(r){
 r.living_door_swing_audit=auditDoorSwing(r,'living-entry');
 // The steel entrance block is an owner-measured photo-object, not an
 // interior timber mesh. Its rear-side sections are fitted working returns.
 const entry=r.rooms.find(q=>q.id===3)?.measurement?.upper_entrance_recess?.entry_door;
 const obj=entry&&r.photo_objects.find(q=>q.id===entry.object_id);
 if(obj){
  const indices=obj.parts.map((q,i)=>q[7]?.door_section_role==='rear-side'?i:null).filter(i=>i!==null);
  assert(indices.length===2,'Entrance door rear-side section sources');
  const q=auditDoorSwing(r,'entrance-main-door',indices.map(i=>obj.id+':part:'+i));
  if(q)r.entrance_door_swing_audit={...q,source_object_id:obj.id,source_part_indices:indices,actual_hinge_xy_mm:null,actual_angle_deg:entry.owner_survey.swing.actual_open_angle_deg};
 }
 r.interior_door_swing_audit=['living-entry','bathroom-door-63','office-detail-door','bedroom-entry','shower-entry','kitchen-entry'].map(id=>auditDoorSwing(r,id));
}

// The bounded common interval of the two existing partition skins is a
// single analytical body. Hidden caps are not asserted or rendered.
function resolveOfficeLivingPartition(db){
 const r=db.records,id='derived-wall-cut-office-living',section=r.walls.find(q=>q.id===id);
 const office=r.architecture.find(q=>q.id==='working-face-15'),living=r.architecture.find(q=>q.id==='face-3438717'),legacy=r.walls.find(q=>q.id==='wall-section-12');
 if(!section||!office||!living||!legacy||!r.resolved_geometry)return;
 const footprint=section.rings[0].slice(0,-1).map(p=>p.slice()),[on,ln,lf,of]=footprint;
 const oz=ext(office.triangles.flat(),2),lz=ext(living.triangles.flat(),2),lo=Math.max(oz[0],lz[0]),hi=Math.min(oz[1],lz[1]);
 const [livingStart,livingEnd]=ext(living.triangles.flat(),1);
 assert(footprint.length===4&&hi>lo&&oz[0]===lz[0]&&oz[1]>=lz[1]&&livingStart<=ln[1]+1e-8&&livingEnd>=lf[1]-1e-8,'office/living common interval');
 const body={id,type:'vertical_prism',kind:'wall',room_ids:[4,5],footprint,vertical_range_mm:[lo,hi],source_refs:section.source_refs.slice(),source_status:'calculated_common_face_interval_not_field_measured',field_verified:false,render_boundary_policy:'existing_opposing_skins_only',unresolved_upper_interval_mm:[hi,oz[1]],unresolved_junctions:['near','far','top','bottom'],existing_living_skin_y_range_mm:[livingStart,livingEnd]};
 verticalPrismTriangles(body);
 r.resolved_geometry.partial_solids=[body];
 Object.assign(section,prismWallRecord(body,PLAN_CUT_WORLD_Z_MM),{source_refs:body.source_refs.slice()});
 const quad=(a,b,z0,z1)=>[[[...a,z0],[...b,z0],[...b,z1]],[[...a,z0],[...b,z1],[...a,z1]]];
 office.triangles=[...quad(on,of,lo,hi),...(oz[1]>hi?quad(on,of,hi,oz[1]):[])];
 // Preserve the small existing extension at the junction, as a skin only.
 living.triangles=[...quad(ln,lf,lo,hi),...(livingStart<ln[1]-1e-8?quad([ln[0],livingStart],ln,lo,hi):[]),...(livingEnd>lf[1]+1e-8?quad(lf,[lf[0],livingEnd],lo,hi):[])];
 for(const face of [office,living])face.resolved_partial_body_id=id;
 // Remove duplicate plan ownership, preserving the legacy returns.
 const subtractOwnership=footprint=>{
 const planes=footprint.map((a,i)=>{const b=footprint[(i+1)%footprint.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);return p=>(dx*(p[1]-a[1])-dy*(p[0]-a[0]))/l;});
 assert(footprint.every(p=>planes.every(f=>f(p)>=-1e-8)),'partition footprint must be convex');
 const polygonArea=p=>p.length<3?0:Math.abs(p.slice(1,-1).reduce((n,b,i)=>{const a=p[0],c=p[i+2];return n+(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);},0))/2;
 const clean=p=>{const out=[];for(const q of p)if(!out.length||Math.hypot(q[0]-out.at(-1)[0],q[1]-out.at(-1)[1])>1e-9)out.push(q);if(out.length>1&&Math.hypot(out[0][0]-out.at(-1)[0],out[0][1]-out.at(-1)[1])<=1e-9)out.pop();return out;};
 let removed=0;
 legacy.rings=legacy.rings.flatMap(raw=>{
  let inside=clean(raw),parts=[];
  const total=polygonArea(inside);
  for(const f of planes){
   if(inside.length<3)break;
   const yes=[],no=[];
   for(let i=0;i<inside.length;i++){
    const a=inside[i],b=inside[(i+1)%inside.length],u=f(a),v=f(b),A=u>=0,B=v>=0;
    (A?yes:no).push(a);
    if(A!==B){const t=u/(u-v),q=a.map((x,j)=>x+(b[j]-x)*t);yes.push(q);no.push(q);}
   }
   inside=clean(yes);const outside=clean(no);if(polygonArea(outside)>1e-10)parts.push(outside);
  }
  const loss=polygonArea(inside);
  if(loss<=1e-10)return [raw];
  assert(Math.abs(total-loss-parts.reduce((n,p)=>n+polygonArea(p),0))<1e-6,'partition legacy ownership area conservation');
  removed+=loss;
  return parts.map(p=>[...p,p[0]]);
 });
 return removed;
 };
 const removed=subtractOwnership(footprint);
 // The derived facade junction already owns its exact section; retain
 // only the archive's exterior remainder, not duplicate material.
 const north=r.walls.find(q=>q.id==='shared-north-office-living-junction');
 const northRemoved=north?subtractOwnership(north.rings[0].slice(0,-1)):0;
 // The already-built facade junction owns its top cap. Subtract only
 // coplanar overlap from the older continuous partition top, preserving
 // its uncovered remainder and the original source in apartment-db.json.
 const oldTop=r.architecture.find(q=>q.id==='face-3437857'),jointMesh=r.architecture.find(q=>q.id===north?.id);
 let topOverlap=null;
 if(oldTop&&jointMesh&&north){
  const ring=north.rings[0].slice(0,-1),[x,X]=ext(ring,0),[y,Y]=ext(ring,1),Z=ext(jointMesh.triangles.flat(),2)[1];
  assert(ring.length===4&&ring.every(p=>(p[0]===x||p[0]===X)&&(p[1]===y||p[1]===Y)),'north cap footprint must be rectangular');
  const area=p=>p.length<3?0:Math.abs(p.slice(1,-1).reduce((sum,b,i)=>{const a=p[0],c=p[i+2];return sum+(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);},0))/2;
  const isTop=t=>t.every(p=>Math.abs(p[2]-Z)<1e-8);
  const own=jointMesh.triangles.filter(isTop);
  assert(Math.abs(own.reduce((n,t)=>n+area(t),0)-(X-x)*(Y-y))<1e-6,'north cap coverage');
  const clean=p=>{const out=[];for(const q of p)if(!out.length||Math.hypot(q[0]-out.at(-1)[0],q[1]-out.at(-1)[1])>1e-9)out.push(q);if(out.length>1&&Math.hypot(out[0][0]-out.at(-1)[0],out[0][1]-out.at(-1)[1])<=1e-9)out.pop();return out;};
  const sourceArea=oldTop.triangles.filter(isTop).reduce((n,t)=>n+area(t),0);
  let removedArea=0;
  oldTop.triangles=oldTop.triangles.flatMap(t=>{
   if(!isTop(t))return [t];
   let inside=t,parts=[];
   for(const f of [p=>p[0]-x,p=>X-p[0],p=>p[1]-y,p=>Y-p[1]]){
    if(inside.length<3)break;
    const yes=[],no=[];
    for(let i=0;i<inside.length;i++){
     const a=inside[i],b=inside[(i+1)%inside.length],u=f(a),v=f(b),A=u>=0,B=v>=0;
     (A?yes:no).push(a);
     if(A!==B){const k=u/(u-v),q=a.map((w,j)=>w+(b[j]-w)*k);yes.push(q);no.push(q);}
    }
    inside=clean(yes);const outside=clean(no);if(area(outside)>1e-10)parts.push(outside);
   }
   const loss=area(inside);if(loss<=1e-10)return [t];
   assert(Math.abs(area(t)-loss-parts.reduce((n,p)=>n+area(p),0))<1e-6,'north top cap area conservation');
   removedArea+=loss;
   return parts.flatMap(p=>p.slice(1,-1).map((b,i)=>[p[0],b,p[i+2]]));
  });
  const retainedArea=oldTop.triangles.filter(isTop).reduce((n,t)=>n+area(t),0);
  assert(Math.abs(sourceArea-retainedArea-removedArea)<1e-6,'north top cap retained area');
  topOverlap={source_id:oldTop.id,owner_id:jointMesh.id,plane_z_mm:Z,source_area_mm2:sourceArea,retained_area_mm2:retainedArea,removed_duplicate_area_mm2:removedArea};
 }

 // A near-coincident archival return triangle is covered by the working
 // office-side return. Preserve the source and recompute suppression on load.
 const returnFace=r.architecture.find(q=>q.id==='working-face-2'),archiveReturn=r.architecture.find(q=>q.id==='face-3439142');
 let returnOverlap={source_id:'face-3439142',replacement_id:'working-face-2',suppressed:false};
 if(archiveReturn?.render_suppressed_by==='working-face-2')delete archiveReturn.render_suppressed_by;
 if(returnFace&&archiveReturn){
  const pts=returnFace.triangles.flat(),oldPts=archiveReturn.triangles.flat(),[a,A]=ext(pts,0),[z,Z]=ext(pts,2),y=pts[0][1];
  const tolerance=.01; // Coordinate equivalence, not a construction tolerance.
  const projectedArea=triangles=>triangles.reduce((sum,t)=>sum+Math.abs((t[1][0]-t[0][0])*(t[2][2]-t[0][2])-(t[2][0]-t[0][0])*(t[1][2]-t[0][2]))/2,0);
  const maxPlaneError=Math.max(...oldPts.map(p=>Math.abs(p[1]-y)));
  const rectangular=returnFace.triangles.length===2&&new Set(pts.map(p=>p[0]+','+p[2])).size===4&&pts.every(p=>(p[0]===a||p[0]===A)&&(p[2]===z||p[2]===Z)&&Math.abs(p[1]-y)<1e-8)&&Math.abs(projectedArea(returnFace.triangles)-(A-a)*(Z-z))<1e-6;
  if(rectangular&&oldPts.length&&maxPlaneError<=tolerance&&oldPts.every(p=>p[0]>=a&&p[0]<=A&&p[2]>=z&&p[2]<=Z)){
   returnOverlap={...returnOverlap,suppressed:true,max_plane_error_mm:maxPlaneError,covered_projected_area_mm2:projectedArea(archiveReturn.triangles)};
   archiveReturn.render_suppressed_by=returnFace.id;
  }
 }
 r.office_living_partition_audit={body_id:id,legacy_section_id:legacy.id,removed_duplicate_plan_area_mm2:removed,north_junction_duplicate_plan_area_mm2:northRemoved,north_junction_id:north?.id??null,source_living_near_y_mm:livingStart,common_near_y_mm:ln[1],upper_office_skin_height_mm:oz[1]-hi,office_return_overlap:returnOverlap,north_top_overlap:topOverlap,hidden_closure_verified:false};
}



// Zone 5: overlapping archive facets on the right edge of the large
// cupboard. Discard a facet only when a distinct complete rectangle
// already covers its entire area; the original archive stays in the DB.
function removeCupboardEdgeFacetDuplicates(db){
 const r=db.records,c=r.wardrobe_right_contact_audit,block=r.walls.find(q=>q.id==='wall-section-14');if(!c||!block)return;
 const x=c.x_mm,X=Math.max(...block.rings.flat().map(p=>p[0])),y=Math.min(...block.rings.flat().map(p=>p[1])),Y=Math.max(...block.rings.flat().map(p=>p[1]));
 const z=c.block_contacts[0].z_mm[0],Z=c.block_contacts.at(-1).z_mm[1],audit=[];
 for(const [id,axis,other,lo,hi,plane] of [['face-3437199',2,1,y,Y,Z],['face-3437215',1,2,z,Z,null]]){
  const f=r.architecture.find(q=>q.id===id);if(!f)continue;
  const area=t=>Math.abs((t[1][0]-t[0][0])*(t[2][other]-t[0][other])-(t[2][0]-t[0][0])*(t[1][other]-t[0][other]))/2;
  const near=(a,b)=>Math.abs(a-b)<1e-8;
  const narrow=f.triangles.map((t,i)=>({t,i})).filter(({t})=>t.every(p=>p[0]>=x-1e-8&&p[0]<=X+1e-8&&p[other]>=lo-1e-8&&p[other]<=hi+1e-8&&near(p[axis],t[0][axis]))&&(plane===null||near(t[0][axis],plane))&&area(t)>1e-9);
  if(!narrow.length)continue;
  const levels=[...new Set(narrow.map(q=>q.t[0][axis]))];if(levels.length!==1)continue;
  const P=levels[0],source=narrow.reduce((n,q)=>n+area(q.t),0);if(Math.abs(source-(X-x)*(hi-lo))>1e-6)continue;
  const others=f.triangles.map((t,i)=>({t,i})).filter(({t,i})=>!narrow.some(q=>q.i===i)&&t.every(p=>near(p[axis],P))&&area(t)>1e-9);
  let owner=null;
  for(let i=0;i<others.length&&!owner;i++)for(let j=i+1;j<others.length&&!owner;j++){
   const a=others[i],b=others[j],pts=[...a.t,...b.t],[u,U]=ext(pts,0),[v,V]=ext(pts,other);
   if(u>=x-1e-8||U<X-1e-8||v>lo+1e-8||V<hi-1e-8)continue;
   if(!pts.every(p=>(near(p[0],u)||near(p[0],U))&&(near(p[other],v)||near(p[other],V))))continue;
   const keys=t=>new Set(t.map(p=>p[0]+','+p[other])),ka=keys(a.t),kb=keys(b.t),common=[...ka].filter(k=>kb.has(k));
   if(new Set([...ka,...kb]).size!==4||common.length!==2)continue;
   const endpoints=common.map(k=>k.split(',').map(Number));
   if(near(endpoints[0][0],endpoints[1][0])||near(endpoints[0][1],endpoints[1][1]))continue;
   if(Math.abs(area(a.t)+area(b.t)-(U-u)*(V-v))>1e-6)continue;
   owner=[a.i,b.i];
  }
  if(!owner)continue; // Unknown coverage is not permission to hide a face.
  const removed=new Set(narrow.map(q=>q.i));
  if(f.triangle_colors)f.triangle_colors=f.triangle_colors.filter((_,i)=>!removed.has(i));
  f.triangles=f.triangles.filter((_,i)=>!removed.has(i));
  audit.push({id,axis,other_axis:other,plane_mm:P,x_mm:[x,X],other_mm:[lo,hi],removed_area_mm2:source,removed_triangles:removed.size,source_refs:[id,block.id,'wall-living-right-near']});
 }
 r.wardrobe_cupboard_edge_duplicate_audit=audit;
}

function normalizeLivingStraightCornerSkin(db){
 const r=db.records,c=r.living_straight_corner_audit;if(!c)return;
 const ids=['face-3438770','face-3438678','face-3438686','face-3438717'],x=c.new_inside_x_mm,start=c.range_y_mm[0];
 const faces=ids.map(id=>r.architecture.find(q=>q.id===id));
 assert(faces.every(q=>q?.triangles?.length),'living corner skin source faces');
 const color=faces[3].color,areaYZ=t=>Math.abs((t[1][1]-t[0][1])*(t[2][2]-t[0][2])-(t[2][1]-t[0][1])*(t[1][2]-t[0][2]))/2;
 const groups=faces.map(q=>{
  const selected=q.triangles.map((t,i)=>({t,i})).filter(({t})=>t.every(p=>Math.abs(p[0]-x)<1e-8&&p[1]>=start-1e-8));
  assert(selected.length,'living corner room-facing source '+q.id);
  const pts=selected.flatMap(v=>v.t),ys=ext(pts,1),zs=ext(pts,2),A=selected.reduce((sum,v)=>sum+areaYZ(v.t),0);
  assert(Math.abs(A-(ys[1]-ys[0])*(zs[1]-zs[0]))<1e-6,'living corner skin rectangle '+q.id);
  return {q,selected,ys,zs,A};
 });
 assert(Math.abs(groups[0].ys[0]-start)<1e-8&&groups.slice(1).every((g,i)=>Math.abs(g.ys[0]-groups[i].ys[1])<1e-8),'living corner continuous surface intervals');
 const levels=[...new Set(groups.flatMap(g=>g.zs))].sort((a,b)=>a-b);
 const quad=(y,Y,z,Z)=>[[[x,y,z],[x,Y,z],[x,Y,Z]],[[x,y,z],[x,Y,Z],[x,y,Z]]];
 for(const g of groups){
  const keep=g.q.triangles.map((t,i)=>({t,color:g.q.triangle_colors?.[i]||g.q.color})).filter((_,i)=>!g.selected.some(v=>v.i===i));
  const z=levels.filter(v=>v>=g.zs[0]&&v<=g.zs[1]),triangles=z.slice(0,-1).flatMap((v,i)=>quad(...g.ys,v,z[i+1]));
  assert(Math.abs(triangles.reduce((sum,t)=>sum+areaYZ(t),0)-g.A)<1e-6,'living corner skin area conservation '+g.q.id);
  g.q.triangles=[...keep.map(q=>q.t),...triangles];
  g.q.triangle_colors=[...keep.map(q=>q.color),...triangles.map(()=>color.slice())];
 }
 const room=r.rooms.find(q=>q.id===5),floor=r.floors.find(q=>q.id===room.geometry.floor_id),floorFace=r.architecture.find(q=>q.id==='floor-room-5');
 const y0=groups[0].ys[0],y1=groups.at(-1).ys[1],width=y1-y0,height=room.geometry.ceiling_plane_z_mm-floorFace.triangles[0][0][2];
 assert(Math.abs(Math.max(...floor.rings.flat().map(p=>p[1]))-y1)<1e-6&&height>0,'living corner elevation physical endpoints');
 const e=r.elevations.find(q=>q.id==='living-left-wall'),g=e.geometry;
 g.archive_width_mm??=g.width;g.width=width;g.height=height;g.faces=faces.map(q=>q.source_ref);g.rings=[[[[0,0],[width,0],[width,height],[0,height]]]];
 g.source_status='calculated_from_continuous_room_facing_wall_not_field_measured';
 const row=e.measurements.find(q=>q[0]==='Длина основной плоскости');assert(row,'living left elevation measurement');
 row[1]=Math.round(width*1000)/1000;row[2]='расчёт по итоговой геометрии, не обмер';
 r.living_straight_corner_skin_audit={source_refs:ids,finish_reference:faces[3].id,intervals_mm:groups.map(g=>g.ys),vertical_levels_mm:levels,projected_area_mm2:groups.reduce((sum,g)=>sum+g.A,0),elevation_width_mm:width,source_status:'calculated_from_existing_room_facing_planes',field_verified:false};
}


/* Adjacent perpendicular room skins share one vertical edge. Insert the
   existing endpoint heights into both triangulations, without moving any
   point or changing the visible wall areas. */
function conformLivingCornerEdge(db){
 const r=db.records,c=r.living_straight_corner_audit;if(!c)return;
 const x=c.new_inside_x_mm,y=c.range_y_mm[0],ids=['face-3437215','face-3438770'];
 const faces=ids.map(id=>r.architecture.find(q=>q.id===id));
 const on=p=>Math.abs(p[0]-x)<1e-8&&Math.abs(p[1]-y)<1e-8;
 const levels=[...new Set(faces.flatMap(f=>f.triangles.flat().filter(on).map(p=>p[2])))].sort((a,b)=>a-b);
 const area3=([a,b,c])=>{const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;};
 const counts=[];
 for(const f of faces){
  const n=f.triangles.length,oldArea=f.triangles.reduce((s,t)=>s+area3(t),0),triangles=[],colors=[];
  for(const [i,t] of f.triangles.entries()){
   const k=t.findIndex((a,k)=>on(a)&&on(t[(k+1)%3]));
   let parts=[t];
   if(k>=0){
    const a=t[k],b=t[(k+1)%3],c=t[(k+2)%3],lo=Math.min(a[2],b[2]),hi=Math.max(a[2],b[2]);
    const inner=levels.filter(z=>z>lo+1e-8&&z<hi-1e-8).map(z=>[x,y,z]);
    if(a[2]>b[2])inner.reverse();
    const pts=[a,...inner,b];parts=pts.slice(1).map((p,j)=>[pts[j],p,c]);
   }
   triangles.push(...parts);if(f.triangle_colors)colors.push(...parts.map(()=>f.triangle_colors[i]));
  }
  assert(Math.abs(oldArea-triangles.reduce((s,t)=>s+area3(t),0))<1e-6,'living corner edge area conservation '+f.id);
  f.triangles=triangles;if(f.triangle_colors)f.triangle_colors=colors;
  counts.push({id:f.id,before:n,after:triangles.length,area_mm2:oldArea});
 }
 r.living_corner_edge_audit={source_refs:ids,x_mm:x,y_mm:y,levels_mm:levels,faces:counts,field_verified:false};
}

/* Preserve archive contact facets as provenance, not exposed boundary.
   Only classify the known contacts when the common sections and adjacent
   skins still support their geometry; never shrink the physical wall. */
function classifyLivingCornerContacts(db){
 const r=db.records,skin=r.living_straight_corner_skin_audit;if(!skin)return;
 const face=id=>r.architecture.find(q=>q.id===id),x=r.living_straight_corner_audit.new_inside_x_mm;
 const wallIds=['wall-section-12','derived-wall-cut-office-living'];
 const plan=architecturalPlan(r),walls=plan.wall_sections.filter(w=>wallIds.includes(w.id));
 assert(walls.length===2,'living corner contact wall sections');
 const line=(ring,y)=>{
  const xs=[];for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];if((a[1]>y)!==(b[1]>y))xs.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));}
  xs.sort((a,b)=>a-b);return Array.from({length:xs.length/2},(_,i)=>xs.slice(i*2,i*2+2));
 };
 const area3=([a,b,c])=>{const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;};
 const specs=[
  {ids:['face-3438668'],left:1,right:2,opposite:['face-3438705','wall-bathroom-corridor-shaft']},
  {ids:['face-3439083','face-3439089','face-3439077'],left:2,right:3,opposite:['wall-bathroom-corridor-shaft','working-face-15']}
 ];
 const rows=[];
 for(const spec of specs){
  const before=face(skin.source_refs[spec.left]),after=face(skin.source_refs[spec.right]),seam=skin.intervals_mm[spec.left][1];
  const exterior=[before,after].map(q=>q.triangles.filter(t=>t.every(p=>Math.abs(p[0]-x)<1e-8)).flat());
  const low=Math.max(...exterior.map(p=>ext(p,2)[0])),high=Math.min(...exterior.map(p=>ext(p,2)[1]));
  const opposite=spec.opposite.map(id=>face(id));
  assert(opposite.every(q=>q?.triangles?.length),'living corner opposite skin missing');
  for(const id of spec.ids){
   const f=face(id);assert(f?.triangles.length,'living corner missing archive contact '+id);
   const p=f.triangles.flat(),[a,A]=ext(p,0),[y,Y]=ext(p,1),[z,Z]=ext(p,2);
   // .01 mm is coordinate equivalence, not a construction tolerance.
   assert(A===x&&a<A&&Math.abs(y-seam)<.01&&Math.abs(Y-seam)<.01&&z>=low-1e-8&&Z<=high+1e-8,'living corner contact outside adjacent skin '+id);
   for(const [i,Y0] of [y-.02,Y+.02].entries()){
    const spans=walls.flatMap(w=>w.rings.flatMap(ring=>line(ring,Y0))).sort((a,b)=>a[0]-b[0]);
    let end=a;for(const [lo,hi] of spans)if(lo<=end+1e-7&&hi>end)end=hi;
    assert(end>=A-1e-7,'living corner contact not backed by wall '+id);
    assert(!plan.openings.some(o=>o.rings.some(ring=>line(ring,Y0).some(([lo,hi])=>lo<A-1e-7&&hi>a+1e-7))),'living corner contact crosses opening '+id);
    const q=opposite[i],ps=q.triangles.flat(),[qz,qZ]=ext(ps,2);
    assert(qz<=z+1e-8&&qZ>=Z-1e-8,'living corner opposite skin does not cover contact height '+id);
   }
   f.boundary_role='internal_wall_contact';
   f.internal_contact={source_refs:[before.id,after.id,...spec.opposite,...wallIds],seam_y_mm:seam,area_mm2:f.triangles.reduce((n,t)=>n+area3(t),0),source_status:'calculated_from_existing_wall_sections_and_skins',field_verified:false};
   rows.push({id,...f.internal_contact,triangles:f.triangles.length});
  }
 }
 r.living_corner_contact_audit={contacts:rows,external_surface_area_mm2:skin.projected_area_mm2,hidden_closure_verified:false};
}

// Retain the old oblique 3 mm contact in the archive; it is not an
// exposed living-room skin once the confirmed ceiling extends above it.
function classifyLivingHeightCornerContact(db){
 const r=db.records,h=r.living_ceiling_owner_audit,c=r.living_straight_corner_audit;
 const f=r.architecture.find(q=>q.id==='face-3438770');
 delete f.living_height_internal_contact;
 if(!h||!c||h.finished_ceiling_z_mm<=h.archive_plane_z_mm+3)return;
 const x=c.new_inside_x_mm,y=c.range_y_mm[0],z=h.archive_plane_z_mm;
 const on=p=>Math.abs(p[0]-x)<1e-8&&Math.abs(p[1]-y)<1e-8;
 const indices=f.triangles.flatMap((t,i)=>t.some(on)&&t.some(p=>p[1]<y-1e-8)&&t.every(p=>p[2]>=z-1e-8&&p[2]<=z+3+1e-8)?[i]:[]);
 assert(indices.length===2,'Living height corner archive contact source');
 const pts=indices.flatMap(i=>f.triangles[i]),A=pts.find(on),B=pts.find(p=>!on(p)),dx=B[0]-A[0],dy=B[1]-A[1],L=Math.hypot(dx,dy);
 assert(L>0&&pts.every(p=>Math.abs((p[0]-A[0])*dy-(p[1]-A[1])*dx)<1e-7),'Living height contact coplanarity');
 const plan=architecturalPlan(r),walls=plan.wall_sections.filter(w=>w.id==='wall-section-12');
 const inside=(p,ring)=>{let b=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],c=ring[j];if((a[1]>p[1])!==(c[1]>p[1])&&p[0]<(c[0]-a[0])*(p[1]-a[1])/(c[1]-a[1])+a[0])b=!b;}return b;};
 for(let i=1;i<20;i++)for(const d of [-.02,.02]){
  const p=[A[0]+dx*i/20-d*dy/L,A[1]+dy*i/20+d*dx/L];
  assert(walls.some(w=>w.rings.some(ring=>inside(p,ring)))&&!plan.openings.some(w=>w.rings.some(ring=>inside(p,ring))),'Living height contact must be backed by wall, not opening');
 }
 f.living_height_internal_contact={triangle_indices:indices,source_refs:[f.id,'wall-section-12','face-3437215'],area_mm2:L*3,section_probes:38,source_status:'calculated_archive_contact_in_existing_wall_cells',field_verified:false};
}

// The archived top is now inside the extended opposing-skin interval.
// Split its exact overlap with the common body; retain every source
// triangle and the outside/facade remainder, without asserting masonry.
function classifyLivingHeightPartitionCap(db){
 const r=db.records,a=r.office_living_partition_audit,h=r.living_ceiling_owner_audit;
 const old=r.architecture.find(q=>q.id==='face-3437857');
 delete old.living_height_partition_cap;
 if(!a?.north_top_overlap||!h)return;
 const body=r.resolved_geometry.partial_solids.find(q=>q.id===a.body_id),z=a.north_top_overlap.plane_z_mm;
 if(!(z>body.vertical_range_mm[0]+1e-8&&z<body.vertical_range_mm[1]-1e-8))return;
 assert(!old.triangle_colors,'Partition cap source must retain uniform color');
 const ring=body.footprint,area=p=>p.length<3?0:Math.abs(p.slice(1,-1).reduce((n,b,i)=>{const a=p[0],c=p[i+2];return n+(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);},0))/2;
 const planes=ring.map((a,i)=>{const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);return p=>(dx*(p[1]-a[1])-dy*(p[0]-a[0]))/l;});
 assert(ring.every(p=>planes.every(f=>f(p)>=-1e-8)),'Common partition cap clip requires convex footprint');
 const clean=p=>{const out=[];for(const q of p)if(!out.length||Math.hypot(q[0]-out.at(-1)[0],q[1]-out.at(-1)[1])>1e-9)out.push(q);if(out.length>1&&Math.hypot(out[0][0]-out.at(-1)[0],out[0][1]-out.at(-1)[1])<=1e-9)out.pop();return out;};
 const triangulate=p=>p.slice(1,-1).map((b,i)=>[p[0],b,p[i+2]]).filter(t=>area(t)>1e-10);
 const active=[],buried=[];let sourceArea=0;
 for(const t of old.triangles){
  if(!t.every(p=>Math.abs(p[2]-z)<1e-8)){active.push(t);continue;}
  sourceArea+=area(t);let inside=t,parts=[];
  for(const f of planes){
   if(inside.length<3)break;
   const yes=[],no=[];
   for(let i=0;i<inside.length;i++){
    const a=inside[i],b=inside[(i+1)%inside.length],u=f(a),v=f(b),A=u>=0,B=v>=0;
    (A?yes:no).push(a);
    if(A!==B){const k=u/(u-v),q=a.map((w,j)=>w+(b[j]-w)*k);yes.push(q);no.push(q);}
   }
   inside=clean(yes);const outside=clean(no);if(area(outside)>1e-10)parts.push(outside);
  }
  if(area(inside)<=1e-10){active.push(t);continue;}
  assert(Math.abs(area(t)-area(inside)-parts.reduce((n,p)=>n+area(p),0))<1e-6,'Common partition cap split area conservation');
  buried.push(...triangulate(inside));active.push(...parts.flatMap(triangulate));
 }
 const insideArea=buried.reduce((n,t)=>n+area(t),0),outsideArea=active.filter(t=>t.every(p=>Math.abs(p[2]-z)<1e-8)).reduce((n,t)=>n+area(t),0);
 assert(insideArea>0&&Math.abs(sourceArea-insideArea-outsideArea)<1e-6,'Common partition cap total area conservation');
 assert(buried.flat().every(p=>planes.every(f=>f(p)>=-1e-8)),'Buried cap lies outside opposing-skin footprint');
 old.living_height_partition_cap={active_triangles:active,internal_triangles:buried,source_refs:[old.id,...body.source_refs,body.id],plane_z_mm:z,source_area_mm2:sourceArea,internal_area_mm2:insideArea,retained_area_mm2:outsideArea,source_status:'calculated_contact_within_common_visible_skin_interval',field_verified:false};
}

// Section of the aperture band only, not a closed masonry solid. The
// supported vertical domain is the intersection of both archived wall faces.
// Outside that domain do not silently infer material or an opening.
// Final finished-face evidence, after floor and junction reconciliation.
function deriveBalconyPartitionEvidence(r){
 const e=r.balcony_aperture_evidence;if(!e?.length)return;
 const face=id=>r.architecture.find(q=>q.id===id),horizontal=id=>{const f=face(id),pts=f.triangles.flat(),z=pts[0][2];assert(pts.every(p=>p[2]===z),'Horizontal reference '+id);return {id,z,bounds:bounds(pts)};};
 const south=face('face-3439348'),westX=Math.min(...south.triangles.flat().map(p=>p[0])),eastX=Math.max(...south.triangles.flat().map(p=>p[0]));
 const [px,py]=e[0].ring[0],pX=e[2].ring[2][0],pY=e[2].ring[2][1],join=e[0].ring[2][1];
 assert(westX<px&&pX<eastX,'Balcony finished pier widths');
 const piers=[{id:'wall-section-16',ring:[[westX,pY],[px,pY],[px,join],[px,py],[westX,py],[westX,pY]]},{id:'wall-section-18',ring:[[eastX,py],[pX,py],[pX,pY],[eastX,pY],[eastX,py]]}];
 const cap=horizontal('face-3439578'),kFloor=horizontal('face-3440128'),bFloor=horizontal('face-3439549');
 assert(cap.bounds[0]===westX&&cap.bounds[2]===eastX&&cap.bounds[1]===py&&cap.bounds[3]===pY,'Balcony common partition cap');
 assert(kFloor.bounds[3]===py&&bFloor.bounds[1]===pY,'Balcony common floor contacts');
 r.balcony_partition_evidence={piers:piers.map(p=>({...p,field_verified:false,source_refs:['face-3439348','face-3440219','face-3439332','face-3439578']})),floor_contacts:[{room_id:7,face_id:kFloor.id,edge:[[westX,py],[eastX,py]],world_z_mm:kFloor.z},{room_id:8,face_id:bFloor.id,edge:[[westX,pY],[eastX,pY]],world_z_mm:bFloor.z}],cap:{face_id:cap.id,world_z_mm:cap.z,bounds:cap.bounds},field_verified:false,hidden_solid_verified:false};
}
function balconyApertureSlice(r,z){
 const evidence=r.balcony_aperture_evidence;
 if(!evidence?.length)return null;
 assert(Number.isFinite(z),'Finite balcony slice height required');
 const sideIds=evidence[0].source_refs.slice(2),sides=sideIds.map(id=>r.architecture.find(q=>q.id===id));
 assert(sides.length===2&&sides.every(q=>q?.triangles.length),'Both balcony finished faces required');
 const ranges=sides.map(f=>{const zs=f.triangles.flat().map(p=>p[2]);return [Math.min(...zs),Math.max(...zs)];});
 const range=[Math.max(...ranges.map(q=>q[0])),Math.min(...ranges.map(q=>q[1]))];
 assert(range[0]<range[1],'Balcony finished faces do not share a vertical range');
 const supported=z>=range[0]&&z<range[1],active_ids=[],wall_sections=[];
 if(supported)for(const q of evidence){
  if(z>=q.world_z_range_mm[0]&&z<q.world_z_range_mm[1])active_ids.push(q.id);
  else wall_sections.push({id:'balcony-aperture-band-'+q.id,rings:[q.ring],source_refs:q.source_refs,source_status:'working_section_from_both_archive_finished_faces_not_closed_solid',field_verified:false,room_ids:[7,8]});
 }
 const piers=supported?(r.balcony_partition_evidence?.piers||[]).map(p=>({id:p.id,rings:[p.ring],source_refs:p.source_refs,source_status:'derived_from_existing_balcony_south_finished_face',field_verified:false,room_ids:[7,8]})):[];
 return {z_mm:z,common_face_world_z_range_mm:range,supported,active_ids,wall_sections,piers,field_verified:false,hidden_solid_verified:false};
}

function architecturalPlan(r,survey=null){
 const bodies=[...(r.resolved_geometry?.solids||[]),...(r.resolved_geometry?.partial_solids||[])],bodyIds=new Set(bodies.map(b=>b.id));
 const sectionById=new Map(bodies.map(b=>[b.id,prismWallRecord(b,PLAN_CUT_WORLD_Z_MM)]));
 // The plan slices migrated bodies directly; legacy records are projections.
 const legacy=[...r.walls,...r.uncertain_walls],records=legacy.flatMap(w=>bodyIds.has(w.id)?(sectionById.get(w.id)?[sectionById.get(w.id)]:[]):[w]);
 for(const [id,section] of sectionById)if(section&&!legacy.some(w=>w.id===id))records.push(section);
 const inactiveWindowIds=new Set(bodies.filter(b=>b.window_id!=null&&(b.id.endsWith('-below')||b.id.endsWith('-above'))&&verticalPrismSection(b,PLAN_CUT_WORLD_Z_MM).length).map(b=>b.window_id));
 const balconySlice=balconyApertureSlice(r,PLAN_CUT_WORLD_Z_MM);
 if(balconySlice?.supported){
  for(const pier of balconySlice.piers){const i=records.findIndex(q=>q.id===pier.id);assert(i>=0,'Balcony pier source missing');records[i]=pier;}
  records.push(...balconySlice.wall_sections);
 }
 const apertureAtCut=id=>(r.balcony_aperture_evidence||[]).find(q=>q.id===id);
 const atCut=q=>balconySlice?.supported&&balconySlice.active_ids.includes(q.id);
 const openings=[...r.windows.filter(w=>!inactiveWindowIds.has(w.id)&&(!apertureAtCut(w.id)||atCut(apertureAtCut(w.id)))).map(w=>({id:w.id,rings:w.rings})),...r.plan_features.filter(f=>f.kind==='door_opening_symbol').map(f=>({id:f.entity_id,rings:[f.aperture_evidence?.plan_cut.ring||f.rough_opening||f.points],...(f.aperture_evidence?{source_status:f.aperture_evidence.plan_cut.source_status,field_verified:false}: {})}))];

 const balcony=r.objects.find(q=>q.id===2&&q.name==='Balkon Kapısı'),sill=r.architecture.find(q=>q.id==='face-3439283'),balconyDoors=[];
 if(balcony&&sill){
  const p=sill.triangles.flat(),min=j=>Math.min(...p.map(v=>v[j])),max=j=>Math.max(...p.map(v=>v[j]));
  const x=min(0),X=max(0),y=min(1),Y=max(1),ring=[[x,y],[X,y],[X,Y],[x,Y]];
  const [a,b]=balcony.min,[c,d]=balcony.max;
  balconyDoors.push({id:'balcony-door-2',entity_id:'balcony-door-2',room_id:7,points:ring,closed_leaf:[[a,b],[c,b],[c,d],[a,d]],width_mm:X-x,swing:null,source_object_id:balcony.id,source_status:'archived_door_actual_swing_unconfirmed'});
  const evidence=apertureAtCut('balcony-door-2');
  if(!evidence||atCut(evidence))openings.push({id:'balcony-door-2',rings:[ring]});
 }
 const balconyRailTop=r.architecture.find(q=>q.id==='face-3439531');
 const overheadEdges=[];
 if(balconyRailTop?.triangles.length){
  const vertices=balconyRailTop.triangles.flat();
  const [x0,y0,x1,y1]=bounds(vertices);
  // Project the existing handrail above the plan cut. Its thin outline
  // represents the rail itself, leaving the open balcony separate from walls.
  const centerY=(y0+y1)/2;
  overheadEdges.push({entity_id:balconyRailTop.id,room_id:8,kind:'balcony_handrail',a:[x0,centerY],b:[x1,centerY]});
 }
 const polygons=records.map(w=>w.rings),holes=openings.map(w=>w.rings);
 const insideRing=(p,ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
 const inside=(p,rings)=>rings.reduce((v,ring)=>v!==insideRing(p,ring),false);
 const occupied=p=>polygons.some(q=>inside(p,q))&&!holes.some(q=>inside(p,q));
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>a[0]*b[1]-a[1]*b[0],dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
 const edges=[...polygons,...holes].flatMap(rings=>rings.flatMap(ring=>ring.map((a,i)=>[a,ring[(i+1)%ring.length]]))).filter(([a,b])=>Math.hypot(...sub(a,b))>.0001);
 const result=[],keys=new Set();
 for(const [a,b] of edges){
  const u=sub(b,a),len=Math.hypot(...u),ts=[0,1];
  for(const [c,d] of edges){
   const v=sub(d,c),z=sub(c,a),k=cross(u,v);
   if(Math.abs(k)>1e-8){const t=cross(z,v)/k,q=cross(z,u)/k;if(t>0&&t<1&&q>=-1e-8&&q<=1+1e-8)ts.push(t);}
   else if(Math.abs(cross(z,u))/len<1e-6)for(const p of [c,d]){const t=dot(sub(p,a),u)/(len*len);if(t>0&&t<1)ts.push(t);}
  }
  ts.sort((a,b)=>a-b);
  for(let i=1;i<ts.length;i++){
   const t0=ts[i-1],t1=ts[i];if((t1-t0)*len<.0001)continue;
   const point=t=>a.map((x,j)=>x+t*u[j]),m=point((t0+t1)/2),eps=Math.min(.0002,(t1-t0)*len/10),n=[-u[1]/len*eps,u[0]/len*eps];
   const A=occupied(m.map((x,j)=>x+n[j])),B=occupied(m.map((x,j)=>x-n[j]));if(A===B)continue;
   const p=point(t0),q=point(t1),key=[p,q].map(v=>v.map(x=>Math.round(x*10000)).join(',')).sort().join(';');
   if(keys.has(key))continue;keys.add(key);result.push({a:p,b:q});
  }
 }
 const dims=r.rooms.flatMap(room=>{
  const f=r.floors.find(q=>q.id===room.geometry?.floor_id),ring=f?.rings[0];if(!ring?.length)return [];
  const min=j=>Math.min(...ring.map(p=>p[j])),max=j=>Math.max(...ring.map(p=>p[j]));
  const x=min(0),X=max(0),y=min(1),Y=max(1);
  const rec=room.measurement;
  // An L-shaped corridor has no meaningful single bounding-box width or length.
  // Show the owner's measured local cross-section instead.
  if(room.id===3){
   const e=rec?.entrance_zone;
   if(e?.working_transition_x_mm!=null&&Number.isFinite(e.entry_width_mm)){
    const cut=e.working_transition_x_mm,near=e.working_world_anchor_mm?.[1];
    if(Number.isFinite(near))return [{id:'corridor-measured-cross-section',room_id:3,a:[cut,near],b:[cut,near+e.entry_width_mm],length_mm:e.entry_width_mm,source_status:'calculated_working',axis:1},...r.measurements.filter(d=>d.dimension_kind==='cupboard_clear_depth').map(d=>({...d,axis:1,overview_eligible:false}))];
   }
  }
  if(room.id===4||room.id===9){const labels=room.id===4?['Ширина у входа','Ширина у окна','Длина']:['Ширина','Длина'];const known=r.measurements.filter(d=>d.room_id===room.id&&labels.includes(d.label)&&d.a&&d.b);if(known.length===labels.length)return known.map(d=>({...d,overview_eligible:room.id!==9||d.label==='Ширина',axis:Math.abs(d.b[0]-d.a[0])>=Math.abs(d.b[1]-d.a[1])?0:1}));}
  // A clear dimension is a physical floor cross-section, including rectangular
  // rooms. Never put its dimension line on a bounding-box edge or shift it
  // into a wall. The independently measured office/wardrobe chains above remain.
  const span=(axis,at)=>{
   const j=1-axis,hits=[];
   for(const ring of f.rings)for(let k=0;k<ring.length;k++){
    const p=ring[k],q=ring[(k+1)%ring.length];
    if((p[j]>at)===(q[j]>at))continue;
    hits.push(p[axis]+(q[axis]-p[axis])*(at-p[j])/(q[j]-p[j]));
   }
   hits.sort((a,b)=>a-b);const ranges=[];
   for(let k=0;k+1<hits.length;k+=2)if(hits[k+1]-hits[k]>100)ranges.push([hits[k],hits[k+1]]);
   return ranges.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]))[0];
  };
  return [0,1].flatMap(axis=>{
   const j=1-axis,lo=j===0?x:y,hi=j===0?X:Y,margin=Math.min(300,(hi-lo)/4);
   const prefer=axis===0||room.id===5?hi-margin:lo+margin;
   let at=prefer,ab=span(axis,at);
   if(!ab){at=(lo+hi)/2;ab=span(axis,at);}
   if(!ab)return [];
   const A=axis===0?[ab[0],at]:[at,ab[0]],B=axis===0?[ab[1],at]:[at,ab[1]];
   const dimension={id:'room-clear-section-'+room.id+'-'+axis,room_id:room.id,a:A,b:B,length_mm:ab[1]-ab[0],source_status:'calculated_working',axis,overview_eligible:true,dimension_kind:'actual_floor_cross_section',display_offset_mm:0};
   // Explicit semantic linkage: these two sections span the same finished
   // reference planes. Never infer measured provenance from equal lengths.
   if(room.id===6&&rec?.contour_observations){
    const o=rec.contour_observations,refs=axis===0?o.length_reference:o.width_reference,target=axis===0?o.length_mm:o.width_mm;
    const planes=refs.map(id=>{const pts=r.architecture.find(q=>q.id===id)?.triangles.flat()??[];return pts.length&&pts.every(v=>Math.abs(v[axis]-pts[0][axis])<.001)?pts[0][axis]:null;});
    const samePlanes=planes.every(Number.isFinite)&&Math.abs(ab[0]-Math.min(...planes))<.02&&Math.abs(ab[1]-Math.max(...planes))<.02;
    const residual=dimension.length_mm-target,confirmed=samePlanes&&Math.abs(residual)<.5;
    Object.assign(dimension,{source_measurement_id:o.id,source_refs:refs.slice(),observed_mm:target,calculated_mm:dimension.length_mm,residual_mm:residual,reference_planes_match:samePlanes,source_status:confirmed?'measured':'calculated_working',measurement_agreement:confirmed?'confirmed':'unresolved_constraint_conflict'});
   }
   // BR-Q01a: owner observations are targets, not replacement geometry.
   if(room.id===1){
    const g=survey?.photo_surveys?.find(q=>q.feature_id==='bedroom-photo-survey-2026-12-16')?.geometry_verification;
    const target=axis===0?g?.actual_clear_span_x_mm:g?.actual_clear_span_y_mm;
    if(g?.followup_status==='answered'&&Number.isFinite(target)){
     const residual=dimension.length_mm-target,agreement=Math.abs(residual)<.5;
     Object.assign(dimension,{source_measurement_id:g.request_id,source_refs:[g.followup_id],observed_mm:target,calculated_mm:dimension.length_mm,residual_mm:residual,reference_planes_match:null,measurement_agreement:agreement?'numerical_agreement_reference_planes_unverified':'unresolved_constraint_conflict',source_status:'calculated_working',observation_source_status:axis===0?g.width_source_status:g.length_source_status});
    }
   }
   const observationId=({'room-clear-section-5-1':-9609})[dimension.id];
   if(observationId!=null){
    const measured=r.measurements.find(d=>d.id===observationId&&d.room_id===room.id);
    if(measured?.a&&measured?.b&&Number.isFinite(measured.observed_mm)){
     const endpoints=[measured.a[axis],measured.b[axis]].sort((a,b)=>a-b);
     const residual=dimension.length_mm-measured.observed_mm;
     const samePlanes=Math.abs(ab[0]-endpoints[0])<.02&&Math.abs(ab[1]-endpoints[1])<.02;
     const confirmed=samePlanes&&measured.source_status==='measured'&&Math.abs(residual)<.5;
     Object.assign(dimension,{source_measurement_id:measured.id,observed_mm:measured.observed_mm,calculated_mm:dimension.length_mm,residual_mm:residual,reference_planes_match:samePlanes,source_status:confirmed?'measured':'calculated_working',measurement_agreement:confirmed?'confirmed':'unresolved_constraint_conflict'});
    }
   }
   return [dimension];
  });
 });
 return {cut_height_mm:PLAN_CUT_WORLD_Z_MM,overhead_edges:overheadEdges,balcony_doors:balconyDoors,wall_sections:records.map(q=>({id:q.id,rings:q.rings,source_status:q.source_status})),openings,wall_boundary:result,room_dimensions:dims,source:'canonical_runtime_geometry'};
}


function alignLivingEntranceFront(db){
 const r=db.records,a=r.living_wardrobe_geometry_audit.entry_cupboard;
 const target=a.working_closed_frame_plane_y_mm,left=r.architecture.find(q=>q.id==='face-3438814');
 const door=r.rooms.find(q=>q.id===5).geometry.openings.find(q=>q.id==='living-entry'),d=door.working_detail;
 const old=Math.min(...left.triangles.flat().map(p=>p[1])),delta=target-old,near=(v,y)=>Math.abs(v-y)<.02;
 if(Math.abs(delta)<.02)return;
 const map=p=>near(p[1],old)?[p[0],target,...p.slice(2)]:p.slice();
 const shift=(p,dy)=>[p[0],p[1]+dy,...p.slice(2)];
 const faceIds=['face-3439833','face-3437199','face-3435203','face-3436565','face-3437072','face-3438159','face-3438536','face-3438612','face-3438619','face-3438647','face-3438705','face-3438770','face-3438814','face-3438828','face-3438922','face-3438941'];
 for(const q of r.architecture.filter(q=>faceIds.includes(q.id))){
  // This below-floor band has an archived triangular end whose tip is
  // 1.535 mm before the moved plane. Carry its source offset with the
  // same datum; leaving the tip behind inverts the cell into the band.
  if(q.id==='face-3438922'){
   const tip=q.triangles.flat().reduce((a,b)=>a[1]<b[1]?a:b);
   assert(tip[1]<old&&old-tip[1]<2&&q.triangles.some(t=>t.includes(tip)&&t.filter(p=>near(p[1],old)).length===2),'Living below-floor end source');
   q.triangles=q.triangles.map(tr=>tr.map(p=>p[1]===tip[1]?shift(p,delta):map(p)));
  }else q.triangles=q.triangles.map(tr=>tr.map(map));
 }
 for(const q of r.walls.filter(q=>['wall-section-1','wall-section-12'].includes(q.id)))q.rings=q.rings.map(ring=>ring.map(map));
 for(const q of r.segments.filter(q=>faceIds.includes('face-'+q.id))){q.a=map(q.a);q.b=map(q.b);q.length=Math.hypot(...q.a.map((v,i)=>v-q.b[i]));}
 for(const q of r.objects.filter(q=>[58,62].includes(q.id))){
  const dy=target-(q.id===58?7732:7728);
  q.min=shift(q.min,dy);q.max=shift(q.max,dy);q.outline=q.outline.map(ring=>ring.map(p=>shift(p,dy)));
  q.asset_translation_mm=(q.asset_translation_mm||[0,0,0]).map((v,i)=>i===1?v+dy:v);
 }
 const dy=target-d.working_leaf_closed_bounds_mm[1];
 for(const q of r.architecture.filter(q=>q.id.startsWith('living-entry-detail-')||q.id.startsWith('living-entry-shared-frame-')||q.id.startsWith('local-door-rebate-living-entry-')))q.triangles=q.triangles.map(tr=>tr.map(p=>shift(p,dy)));
 for(const q of r.plan_features.filter(q=>q.entity_id==='living-entry')){
  if(q.points)q.points=q.points.map(p=>shift(p,dy));
  if(q.closed_leaf)q.closed_leaf=q.closed_leaf.map(p=>shift(p,dy));
  if(q.jambs)q.jambs=q.jambs.map(ring=>ring.map(p=>shift(p,dy)));
  if(q.swing?.points)q.swing.points=q.swing.points.map(p=>shift(p,dy));
 }
 d.working_hinge_world_xy_mm=shift(d.working_hinge_world_xy_mm,dy);
 d.working_leaf_closed_bounds_mm=d.working_leaf_closed_bounds_mm.map((v,i)=>i===1||i===4?v+dy:v);
 d.working_opening_bounds_mm[1]=target;
 if(door.swing?.hinge_world_xy_mm)door.swing.hinge_world_xy_mm=shift(door.swing.hinge_world_xy_mm,dy);
 const hall=r.rooms.find(q=>q.id===3),f=r.floors.find(q=>q.id===hall.geometry.floor_id),mesh=r.architecture.find(q=>q.id==='face-'+f.id);
 // A 20 x 1.54 mm archive sliver at the old cupboard face is not a floor opening.
 f.rings=f.rings.filter((ring,i)=>i===0||area(ring)>100).map(ring=>ring.map(p=>p[0]>=3246-.1&&p[0]<=4196?map(p):p));
 f.area=f.rings.reduce((n,ring,i)=>n+(i?-1:1)*area(ring)/1e6,0);
 hall.geometry.area_m2=f.area;
 if(mesh){const z=mesh.triangles[0][0][2];mesh.triangles=triangulateFace(f.rings.map(ring=>ring.map(p=>[...p,z])),[0,0,1]);}
 r.living_wardrobe_geometry_audit.areas_m2.corridor=f.area;
 // The owner measured the exposed casing against the fixed cupboard frame,
 // not the supporting masonry. Keep the two physical datums separate.
 const obs=db.survey.additional_surveys.find(q=>q.id==='wardrobe')?.length_reference?.corridor_photo_observation;
 const projection=db.survey.photo_surveys.find(q=>q.room_id===1)?.door_photo_profile?.working_dimensions_mm?.trim_projection??0;
 const offset=obs?.measurement_observation?.source_status==='owner_measured'?projection-obs.corridor_casing_to_cupboard_frame_signed_offset_mm:0;
 const doorY=target+offset,wall=r.walls.find(q=>q.id==='wall-section-1'),[lx,,lX]=bounds(wall.rings.flat()),bx=ext(r.architecture.find(q=>q.id==='face-3439785').triangles.flat(),0)[0];
 const doorMap=p=>near(p[1],target)&&p[0]>=lx-.001&&p[0]<=bx+.001?[p[0],doorY,...p.slice(2)]:p.slice();
 if(Math.abs(offset)>.001){
  for(const q of r.architecture.filter(q=>['face-3439833','face-3437199','face-3438159','face-3438536','face-3438647'].includes(q.id)))q.triangles=q.triangles.map(tr=>q.id==='face-3439833'&&!tr.every(p=>p[0]<=bx+.001)?tr:tr.map(doorMap));
  wall.rings=wall.rings.map(ring=>ring.map(doorMap));
  // The door pier has its own supporting plane. End its existing side skin
  // on the same section edge; the cupboard separator retains its own front.
  const side=r.architecture.find(q=>q.id==='face-3437072'),sepBottom=r.architecture.find(q=>q.id==='face-3438619'),sepTop=r.architecture.find(q=>q.id==='face-3438612');
  const endX=side.triangles.flat().find(p=>near(p[1],target)&&Math.abs(p[0]-lx)<.01)[0],lo=ext(sepBottom.triangles.flat(),2)[0],hi=ext(sepTop.triangles.flat(),2)[0];
  assert(offset>0&&hi>lo,'Living pier and cupboard separator source');
  side.triangles=side.triangles.map(tr=>tr.map(p=>Math.abs(p[0]-endX)<.01&&near(p[1],target)?[p[0],doorY,p[2]]:p));
  const eid='small-cupboard-separator-exposed-end';
  r.architecture=r.architecture.filter(q=>q.id!==eid);
  assert([sepBottom,sepTop].every(q=>q.triangles.flat().some(p=>Math.abs(p[0]-endX)<.01&&near(p[1],target))),'Separator edge sources');
  const A=[endX,target,lo],B=[endX,doorY,lo],C=[endX,doorY,hi],D=[endX,target,hi];
  r.architecture.splice(r.architecture.indexOf(side)+1,0,{id:eid,kind:'wall',feature_id:'entry-cupboard-left',source_refs:[sepBottom.id,sepTop.id,'face-3438814',wall.id],source_status:'calculated_existing_separator_end_at_door_pier',field_verified:false,color:sepTop.color,triangles:[[A,B,C],[A,C,D]]});

  for(const q of r.segments.filter(q=>[3439833,3437199,3438159,3438536,3438647].includes(q.id)&&[q.a,q.b].every(p=>p[0]<=bx+.001))){q.a=doorMap(q.a);q.b=doorMap(q.b);q.length=Math.hypot(...q.a.map((v,i)=>v-q.b[i]));}
  for(const q of r.architecture.filter(q=>q.id.startsWith('living-entry-detail-')||q.id.startsWith('living-entry-shared-frame-')||q.id.startsWith('local-door-rebate-living-entry-')))q.triangles=q.triangles.map(tr=>tr.map(p=>shift(p,offset)));
  for(const q of r.plan_features.filter(q=>q.entity_id==='living-entry')){for(const k of ['points','closed_leaf'])if(q[k])q[k]=q[k].map(p=>shift(p,offset));if(q.jambs)q.jambs=q.jambs.map(ring=>ring.map(p=>shift(p,offset)));if(q.swing?.points)q.swing.points=q.swing.points.map(p=>shift(p,offset));}
  d.working_hinge_world_xy_mm=shift(d.working_hinge_world_xy_mm,offset);d.working_leaf_closed_bounds_mm=d.working_leaf_closed_bounds_mm.map((v,i)=>i===1||i===4?v+offset:v);d.working_opening_bounds_mm[1]=doorY;if(door.swing?.hinge_world_xy_mm)door.swing.hinge_world_xy_mm=shift(door.swing.hinge_world_xy_mm,offset);
  f.rings=f.rings.map(ring=>ring.map(p=>p[0]>=lx-.01&&p[0]<=lX+.01?doorMap(p):p));f.area=f.rings.reduce((n,ring,i)=>n+(i?-1:1)*area(ring)/1e6,0);hall.geometry.area_m2=f.area;if(mesh){const z=mesh.triangles[0][0][2];mesh.triangles=triangulateFace(f.rings.map(ring=>ring.map(p=>[...p,z])),[0,0,1]);}r.living_wardrobe_geometry_audit.areas_m2.corridor=f.area;
 }
 r.living_entrance_front_audit={door_front_y_mm:doorY,working_casing_projection_mm:projection,owner_casing_offset_mm:obs?.corridor_casing_to_cupboard_frame_signed_offset_mm??null,source_status:'owner_confirmed_coplanarity_archive_absolute_anchor_provisional',front_y_mm:target,old_left_front_y_mm:old,old_step_mm:-delta,door_translation_mm:dy,wardrobe_reference_plane_y_mm:r.rooms.find(q=>q.id===9).working.anchor[1],wardrobe_reference_status:r.living_wardrobe_geometry_audit.wardrobe_length_reference?'owner_confirmed_inner_corner_working_coordinates':'archive_reference_provisional',field_verified:false};
}

// Final area registry: derive from the final room polygons and independently
// measure their structural floor meshes. Preserve all survey/archival values.
// CORE-P61b / K04: owner-directed common working height on the actual
// kitchen floor datum. The footprint is a calculated preview, not a
// measured ceiling contour or a claim that the wall contacts are closed.
function syncKitchenWorkingCeiling(db){
 const r=db.records,obs=db.survey.uniform_finished_ceiling;
 if(!obs)return;
 const room=r.rooms.find(q=>q.id===7),floor=r.floors.find(q=>q.id===room.geometry.floor_id),base=r.architecture.find(q=>q.id==='face-'+floor.id);
 assert(base?.triangles.length&&Number.isFinite(obs.height_mm)&&obs.height_mm>0,'Kitchen ceiling source datum');
 const z=base.triangles[0][0][2],Z=z+obs.height_mm;
 assert(base.triangles.flat().every(p=>Math.abs(p[2]-z)<1e-6),'Kitchen ceiling requires level floor datum');
 const id='ceiling-room-7',triangles=triangulateFace(floor.rings.map(ring=>ring.map(p=>[p[0],p[1],Z])),[0,0,-1]);
 const A=triangles.reduce((n,t)=>n+area(t)/1e6,0);
 assert(Math.abs(A-floor.area)<1e-6,'Kitchen ceiling shares clear floor contour');
 r.architecture=r.architecture.filter(q=>q.id!==id);
 r.architecture.push({id,room_id:7,kind:'ceiling',source_status:'owner_directed_uniform_working_height_floor_extent_not_field_verified',field_verified:false,source_refs:[obs.id,base.id],color:[241,240,236,255],triangles});
 room.geometry.ceiling={height_mm:obs.height_mm,actual_height_mm:room.ceiling_actual_mm??null,world_z_mm:Z,area_m2:A,source_status:'owner_directed_uniform_working_height_floor_extent_not_field_verified',source_refs:[obs.id,base.id],layout_verified:false,construction_type:null,wall_contacts_verified:false};
}

// CORE-P61c: restore the pre-height runtime source before any archive
// reconciliation. The persisted survey and database are never rewritten.
function restoreKitchenCeilingWallFaces(db){
 const r=db.records;
 for(const [id,triangles] of Object.entries(r.kitchen_ceiling_wall_source||{})){
  const q=r.architecture.find(q=>q.id===id);
  if(q){q.triangles=triangles;delete q.kitchen_finished_height;}
 }
 delete r.kitchen_ceiling_wall_source;
 delete r.kitchen_ceiling_wall_contact_audit;
 for(const w of r.walls)delete w.kitchen_finished_upper_skin;
}
// Extend existing kitchen-facing upper edges, not opening heads or walls
// outside the floor boundary. Hidden construction remains unverified.
function reconcileKitchenCeilingWallFaces(db){
 const r=db.records,room=r.rooms.find(q=>q.id===7),c=room.geometry.ceiling;
 if(!c)return;
 const [x,y,X,Y]=room.geometry.bounds,Z=c.world_z_mm;
 const specs=[
  ['face-3440163',1,y,x,X],['face-3435013',1,y,x,X],
  ['face-3440198',1,y,x,X],['face-3440192',1,y,x,X],
  ['face-3440259',1,y,x,X],['kitchen-south-east-return',1,y,x,X],
  ['face-3439640',0,X,y,Y],['face-3440211',0,X,y,Y],
  ['face-3440219',1,Y,x,X]
 ];
 const contacts=[],source=r.kitchen_ceiling_wall_source={};
 for(const [id,axis,plane,lo,hi] of specs){
  const q=r.architecture.find(q=>q.id===id);
  assert(q?.triangles.length&&!q.render_suppressed_by,'Kitchen ceiling existing face '+id);
  const local=t=>t.every(p=>Math.abs(p[axis]-plane)<1e-6&&p[1-axis]>=lo-1e-6&&p[1-axis]<=hi+1e-6);
  const selected=q.triangles.filter(local),top=Math.max(...selected.flat().map(p=>p[2]));
  assert(selected.length&&top>Z-100&&top<=Z+1e-6,'Kitchen ceiling source upper edge '+id);
  source[id]=q.triangles;
  q.triangles=q.triangles.map(t=>local(t)?t.map(p=>Math.abs(p[2]-top)<1e-6?[p[0],p[1],Z]:p):t);
  q.kitchen_finished_height={source_ref:db.survey.uniform_finished_ceiling.id,archive_top_world_z_mm:top,working_top_world_z_mm:Z,hidden_construction_verified:false};
  contacts.push({id,archive_top_world_z_mm:top,working_top_world_z_mm:Z,extension_mm:Z-top});
 }
 const w=r.walls.find(q=>q.id==='wall-living-right-core'),ring=w.rings[0],top=w.vertical_range_mm[1];
 const sides=ring.slice(0,-1).map((a,i)=>[a,ring[i+1]]).filter(([a,b])=>a[0]===x&&b[0]===x&&Math.min(a[1],b[1])===y&&Math.max(a[1],b[1])===Y);
 assert(sides.length===1&&top>Z-100&&top<=Z+1e-6,'Kitchen shared west wall source edge');
 const [A,B]=sides[0];
 w.kitchen_finished_upper_skin={source_id:db.survey.uniform_finished_ceiling.id,room_id:7,faces:Z>top?[[[...A,top],[...B,top],[...B,Z],[...A,Z]]]:[],hidden_topology_verified:false};
 contacts.push({id:w.id,archive_top_world_z_mm:top,working_top_world_z_mm:Z,extension_mm:Z-top});
 r.kitchen_ceiling_wall_contact_audit={ceiling_id:'ceiling-room-7',contacts,hidden_construction_verified:false,field_verified:false};
}

// CORE-P61d: primary corridor ceiling uses the current structural floor
// datum and the existing upper recess wall outline, not the stale furniture
// anchor or an independent rectangular ceiling estimate.
function syncCorridorWorkingCeiling(db){
 const r=db.records,obs=db.survey.uniform_finished_ceiling;
 if(!obs)return;
 const room=r.rooms.find(q=>q.id===3),floor=r.floors.find(q=>q.id===room.geometry.floor_id),base=r.architecture.find(q=>q.id==='face-'+floor.id);
 const entry=room.measurement.upper_entrance_recess,rec=entry.upper_recess_geometry,outline=rec.upper_outline_xy_mm;
 assert(base?.triangles.length&&Number.isFinite(obs.height_mm)&&obs.height_mm>0&&outline?.length===4,'Corridor ceiling source datum');
 const z=base.triangles[0][0][2],Z=z+obs.height_mm;
 assert(base.triangles.flat().every(p=>Math.abs(p[2]-z)<1e-6),'Corridor structural floor datum not level');
 const [D,C,B,A]=outline,eq=(a,b)=>a[0]===b[0]&&a[1]===b[1];
 const outer=floor.rings[0],i=outer.findIndex((q,i)=>eq(q,A)&&outer[i+1]&&eq(outer[i+1],D));
 assert(i>=0,'Corridor ceiling recess does not share floor boundary');
 // The room-facing rear wall is split at an existing corner; retain its
 // exact node rather than extrapolating or independently rounding it.
 const rear=r.architecture.find(q=>q.id==='face-3435117'),returnFace=r.architecture.find(q=>q.id==='face-3435868');
 assert(rear?.triangles.length&&returnFace?.triangles.length,'Corridor recess back-wall sources');
 const rp=rear.triangles.flat(),top=Math.max(...rp.map(p=>p[2])),ends=rp.filter(p=>Math.abs(p[2]-top)<1e-6).map(p=>p.slice(0,2));
 const mid=ends.reduce((a,b)=>b[0]>a[0]?b:a);
 assert(ends.some(q=>eq(q,C))&&mid[0]>C[0]&&mid[0]<B[0]&&returnFace.triangles.flat().some(p=>eq(p,mid))&&returnFace.triangles.flat().some(p=>eq(p,B)),'Corridor exact recess back-wall contact');
 const perimeter=outer.slice();perimeter.splice(i+1,0,B,mid,C);
 // Upper perimeter follows the existing lintel, not the diagonal floor edge.
 const header=r.architecture.find(q=>q.id==='face-3439950'),jamb=r.architecture.find(q=>q.id==='face-3435854');
 assert(header?.triangles.length&&jamb?.triangles.length,'Entrance upper physical source');
 const hp=header.triangles.flat(),hz=Math.max(...hp.map(p=>p[2])),he=hp.filter(p=>p[2]===hz).map(p=>p.slice(0,2));
 const low=he.reduce((a,b)=>a[1]<b[1]?a:b),high=he.reduce((a,b)=>a[1]>b[1]?a:b);
 const end=jamb.triangles.flat().reduce((a,b)=>a[1]>b[1]?a:b).slice(0,2);
 const j=perimeter.findIndex((p,k)=>eq(p,high)&&perimeter[k+1]&&perimeter[k+1][0]===end[0]&&perimeter[k+1][1]<end[1]);
 assert(j>=0&&low[0]===high[0]&&low[1]<end[1]&&end[1]<high[1],'Entrance upper boundary source order');
 const headerReturn=r.architecture.find(q=>q.id==='face-3438948'),ret=headerReturn?.triangles.flat().filter(p=>p[2]===hz)??[];
 const jp=jamb.triangles.flat(),jz=Math.max(...jp.map(p=>p[2])),jt=jp.filter(p=>p[2]===jz);
 const corner=[end[0],low[1]],span=(ps,axis,v)=>ps.length&&v>=Math.min(...ps.map(p=>p[axis]))&&v<=Math.max(...ps.map(p=>p[axis]));
 assert(ret.length>=2&&ret.every(p=>p[1]===low[1])&&span(ret,0,low[0])&&span(ret,0,corner[0])&&jt.every(p=>p[0]===end[0])&&span(jt,1,corner[1]),'Entrance upper return intersection requires existing faces');
 const before=area(perimeter);perimeter.splice(j+1,0,low,corner);
 const headerDelta=(area(perimeter)-before)/1e6;
 const headerJunction={source_ids:['face-3439950','face-3435854','face-3438948'],header_edge_xy_mm:[high,low],adjacent_edge_xy_mm:corner,archived_adjacent_edge_xy_mm:end,connection_edge_xy_mm:[low,corner],unresolved_join_mm:0,ceiling_area_delta_m2:headerDelta,field_verified:false};
 // The bathroom-side header also has a different upper edge from the
 // diagonal floor transition. Retain the unresolved return offset, but
 // derive the long ceiling contact from the existing above-door face.
 const bathHeader=r.architecture.find(q=>q.id==='face-3436650'),bathReturnFace=r.architecture.find(q=>q.id==='bedroom-entry-flush-bath-return');
 assert(bathHeader?.triangles.length&&bathReturnFace?.triangles.length,'Corridor bathroom header sources');
 const bathUpper=bathHeader.triangles.filter(t=>t.every(p=>p[2]>z)).flat();
 assert(bathUpper.length,'Corridor bathroom above-door face');
 const bathTop=Math.max(...bathUpper.map(p=>p[2])),bathEnds=bathUpper.filter(p=>p[2]===bathTop).map(p=>p.slice(0,2));
 const bathLow=bathEnds.reduce((a,b)=>a[1]<b[1]?a:b),bathHigh=bathEnds.reduce((a,b)=>a[1]>b[1]?a:b);
 const k=perimeter.findIndex((p,i)=>p[1]===bathLow[1]&&perimeter[i+1]&&eq(perimeter[i+1],bathHigh));
 assert(k>=0&&bathLow[0]===bathHigh[0]&&bathLow[1]<bathHigh[1],'Corridor bathroom header boundary source order');
 const bathReturn=perimeter[k],bathBefore=area(perimeter);
 assert(bathReturnFace.triangles.flat().some(p=>eq(p,bathReturn)),'Corridor bathroom adjoining physical return');
 if(!eq(bathReturn,bathLow))perimeter.splice(k+1,0,bathLow);
 const bathDelta=(area(perimeter)-bathBefore)/1e6;
 const bathJunction={source_ids:[bathHeader.id,bathReturnFace.id],header_edge_xy_mm:[bathLow,bathHigh],adjacent_edge_xy_mm:bathReturn,unresolved_join_mm:Math.hypot(bathReturn[0]-bathLow[0],bathReturn[1]-bathLow[1]),ceiling_area_delta_m2:bathDelta,field_verified:false};
 // The lower doorway floor enters the reveal; the upper ceiling ends at
 // the actual header and cupboard return, not at the door-leaf footprint.
 const livingHeader=r.architecture.find(q=>q.id==='face-3439833'),livingReturn=r.architecture.find(q=>q.id==='face-3439785');
 const lwall=r.walls.find(q=>q.id==='wall-section-1'),rwall=r.walls.find(q=>q.id==='wall-section-3');
 const [lx,ly,lX]=bounds(lwall.rings.flat()),[bx,ry,rX]=bounds(rwall.rings.flat());
 const start=[lx,ly],stepA=[bx,ly],stepB=[bx,ry],finish=[rX,ry],from=perimeter.findIndex(p=>eq(p,start)),to=perimeter.findIndex((p,i)=>i>from&&p[0]>lX&&p[0]<=bx&&p[1]===ry&&perimeter[i+1]?.[1]===ry&&perimeter[i+1][0]>=rX);
 assert(from>=0&&to>from&&livingHeader?.triangles.length&&livingReturn?.triangles.length,'Living corridor upper boundary sources');
 const ht=Math.max(...livingHeader.triangles.flat().map(p=>p[2])),topEdges=livingHeader.triangles.flat().filter(p=>Math.abs(p[2]-ht)<1e-6);
 assert([start,stepA,stepB,finish].every(p=>topEdges.some(v=>eq(v,p)))&&livingReturn.triangles.flat().some(p=>eq(p,stepB)),'Living header and side return physical edge');
 const livingBefore=area(perimeter);perimeter.splice(from+1,to-from,stepA,...(eq(stepA,stepB)?[]:[stepB]),finish);
 const livingDelta=(area(perimeter)-livingBefore)/1e6,livingJunction={source_ids:[livingHeader.id,livingReturn.id,lwall.id,rwall.id],header_edge_xy_mm:[start,stepA],cupboard_edge_xy_mm:[stepB,finish],ceiling_area_delta_m2:livingDelta,field_verified:false};
 const rings=[perimeter,...floor.rings.slice(1)],id='ceiling-room-3',triangles=triangulateFace(rings.map(ring=>ring.map(p=>[...p,Z])),[0,0,-1]);
 const A2=triangles.reduce((n,t)=>n+area(t)/1e6,0),extra=area([A,B,mid,C,D])/1e6;
 assert(Math.abs(A2-floor.area-extra-headerDelta-bathDelta-livingDelta)<1e-6,'Corridor ceiling footprint adds only existing upper recess');
 const refs=[obs.id,base.id,'face-3435117','face-3435868','face-3435178','face-3435854','face-3439950','face-3438948','face-3436650','bedroom-entry-flush-bath-return',...livingJunction.source_ids],status='owner_directed_uniform_working_height_existing_upper_recess_extent_not_field_verified';
 r.architecture=r.architecture.filter(q=>q.id!==id);
 r.architecture.push({id,room_id:3,kind:'ceiling',source_status:status,field_verified:false,source_refs:refs,color:[241,240,236,255],triangles});
 room.geometry.ceiling={height_mm:obs.height_mm,actual_height_mm:null,world_z_mm:Z,area_m2:A2,source_status:status,source_refs:refs,layout_verified:false,construction_type:null,wall_contacts_verified:false};
 const old=room.measurement.entrance_zone.working_world_anchor_mm[2],chain=entry.temporary_board.top_z_mm+entry.temporary_board.top_to_ceiling_mm;
 r.corridor_ceiling_datum_audit={ceiling_id:id,source_floor_id:base.id,working_floor_world_z_mm:z,working_ceiling_world_z_mm:Z,legacy_entry_anchor_world_z_mm:old,legacy_anchor_minus_current_floor_mm:old-z,prior_entry_height_chain_mm:chain,prior_chain_minus_working_height_mm:chain-obs.height_mm,prior_chain_world_z_on_legacy_anchor_mm:old+chain,prior_chain_world_minus_working_ceiling_mm:old+chain-Z,upper_recess_added_area_m2:extra,entrance_header_boundary:headerJunction,bathroom_header_boundary:bathJunction,living_header_boundary:livingJunction,perimeter_xy_mm:perimeter,field_verified:false,physical_floor_level_difference_mm:db.survey.photo_surveys.find(q=>q.feature_id==='apartment-entrance-zone')?.floor?.transition?.level_observation?.tile_minus_parquet_mm??null};
}


// CORE-P61f: the existing entry wall and recess faces have an archived
// upper edge below the owner-directed working ceiling. Restore source
// before reconstruction, then extend only the known existing upper strips.
function restoreCorridorCeilingWallFaces(db){
 const r=db.records;
 for(const [id,triangles] of Object.entries(r.corridor_ceiling_wall_source||{})){
  const q=r.architecture.find(q=>q.id===id);
  if(q){q.triangles=triangles;delete q.corridor_finished_height;}
 }
 delete r.corridor_ceiling_wall_source;
 delete r.corridor_ceiling_wall_contact_audit;
}
function reconcileCorridorEntryCeilingWallFaces(db){
 const r=db.records,c=r.corridor_ceiling_datum_audit;
 if(!c)return;
 const Z=c.working_ceiling_world_z_mm,ids=["face-3435117","face-3435868","face-3435178","face-3435161","face-3435854","face-3439933","face-3439958","face-3436650","face-3438705","face-3438733","face-3436151","bedroom-entry-flush-right-return","bedroom-entry-flush-bath-return","face-3437265"],source=r.corridor_ceiling_wall_source={},contacts=[];
 for(const id of ids){
  const q=r.architecture.find(q=>q.id===id);
  assert(q?.triangles.length&&!q.render_suppressed_by,'Corridor entry existing face '+id);
  const oldLevels=[...new Set(q.triangles.flat().map(p=>p[2]).filter(z=>z>Z-100&&z<=Z))].sort((a,b)=>a-b);
  assert(oldLevels.length&&oldLevels.every(z=>z>Z-100&&z<=Z),'Corridor entry upper edge '+id);
  source[id]=q.triangles;
  // The end passage has a distinct aperture head only 1 mm below the
  // archive wall top. Preserve that existing lower edge; it is not a ceiling edge.
  const levels=new Set(id==='face-3437265'?[oldLevels.at(-1)]:oldLevels);
  q.triangles=q.triangles.map(t=>t.map(p=>levels.has(p[2])?[p[0],p[1],Z]:p));
  q.corridor_finished_height={source_ref:db.survey.uniform_finished_ceiling.id,archive_top_levels_mm:oldLevels,working_top_world_z_mm:Z,hidden_construction_verified:false};
  contacts.push({id,archive_top_levels_mm:oldLevels,working_top_world_z_mm:Z,extension_mm:[...levels].map(z=>Z-z),extended_source_levels_mm:[...levels]});
 }
 // Preserve aperture head, original XY and the lower adjoining cap edge.
 const headerIds=['face-3439950','face-3438948','face-3439969','face-3439977'];
 const header=r.architecture.find(q=>q.id===headerIds[0]);
 const hTop=Math.max(...header.triangles.flat().map(p=>p[2]));
 assert(hTop>Z-100&&hTop<=Z,'Entrance lintel source top');
 for(const id of headerIds){
  const q=r.architecture.find(q=>q.id===id);
  assert(q?.triangles.length&&!q.render_suppressed_by&&q.triangles.flat().some(p=>p[2]===hTop),'Entrance lintel shared edge '+id);
  source[id]=q.triangles;
  q.triangles=q.triangles.map(t=>t.map(p=>p[2]===hTop?[p[0],p[1],Z]:p));
  q.corridor_finished_height={source_ref:db.survey.uniform_finished_ceiling.id,archive_top_levels_mm:[hTop],working_top_world_z_mm:Z,hidden_construction_verified:false};
  const n=Number(id.slice(5)),face=r.faces.find(f=>f.id===n);
  if(face&&id!=='face-3439977'){
   const axis=id==='face-3439950'?1:0,projection=projectedWallOutline(q.triangles,axis,true),legacy=projectedWallOutline(q.triangles,axis);
   face.loops=legacy.rings.map(ring=>ring.slice(0,-1).map(p=>[p[0]-legacy.width,p[1]]));
   face.source_status='derived_from_canonical_3d_face';
   for(const e of r.elevations.filter(e=>e.geometry?.faces?.length===1&&e.geometry.faces[0]===n)){
    Object.assign(e.geometry,{rings:[projection.rings],width:projection.width,height:projection.height,plane_offset:q.triangles[0][0][axis===1?0:1],source_status:'derived_from_canonical_3d_face_projection',active_source_ids:[id]});
   }
  }
 }
 c.entrance_header_boundary.archive_top_world_z_mm=hTop;
 c.entrance_header_boundary.working_top_world_z_mm=Z;
 c.entrance_header_boundary.adjusted_ids=headerIds;
 // Existing entry elevations already derive from these same faces.
 // Rebuild their projections after changing the physical vertices.
 syncEntryProjections(db);
 // CORE-P61g: East-side legacy elevations contain several physical source
 // faces, including short below-floor bands. Reproject the complete source
 // group rather than adjusting an archived outline or its door opening.
 for(const id of ['205','206','292','300','294','115','116','229']){
  const e=r.elevations.find(q=>q.id===id),g=e?.geometry;
  assert(g?.faces?.length,'Corridor side elevation sources '+id);
  const tris=g.faces.flatMap(n=>{
   const q=r.architecture.find(q=>q.id==='face-'+n);
   assert(q?.triangles.length&&!q.render_suppressed_by,'Corridor side elevation source face '+n);
   return q.triangles;
  });
  // Preserve the established west-facing elevation direction. The
  // projected width is not the unfolded length of a bent wall chain.
  const west=id==='115'||id==='116',p=projectedWallOutline(tris,1,west);
  Object.assign(g,{rings:[p.rings],width:p.width,height:p.height,plane_offset:(west?-1:1)*tris[0][0][0],source_status:'derived_from_canonical_3d_face_projection'});
 }
 r.corridor_ceiling_wall_contact_audit={ceiling_id:c.ceiling_id,contacts,field_verified:false,hidden_construction_verified:false};
}

// CORE-P61i: rebuild the office-side door elevation from the active wall
// skins and the installed frame, never from the three suppressed archive faces.
function reconcileOfficeHeaderElevation(db){
 const r=db.records,header=r.architecture.find(q=>q.id==='face-3438733');
 const wallIds=['face-3438733','office-corridor-retained-skin-left','office-corridor-retained-skin-right'];
 const walls=wallIds.map(id=>r.architecture.find(q=>q.id===id));
 assert(walls.every(q=>q?.triangles.length&&!q.render_suppressed_by),'Office header active wall skins');
 const plane=header.triangles[0][0][1],wallTris=walls.flatMap(q=>q.triangles);
 assert(wallTris.flat().every(p=>Math.abs(p[1]-plane)<1e-7),'Office header common finished plane');
 const groups=[{kind:'wall',ids:wallIds,tris:wallTris}];
 const prefix='office-entry-shared-frame-';
 for(const part of ['jamb-left','jamb-right','jamb-head','trim-room-left','trim-room-right','trim-room-head']){
  const meshes=r.architecture.filter(q=>!q.render_suppressed_by&&(q.id===prefix+part+'-edges'||q.id.startsWith(prefix+part+'-texture-')));
  assert(meshes.length,'Office elevation installed component '+part);
  const y=Math.min(...meshes.flatMap(q=>q.triangles.flat().map(p=>p[1])));
  const visible=meshes.map(q=>({id:q.id,tris:q.triangles.filter(t=>t.every(p=>Math.abs(p[1]-y)<1e-7)&&area(t.map(p=>[p[0],p[2]]))>1e-8)})).filter(q=>q.tris.length);
  if(!visible.length){assert(part==='jamb-head','Office elevation missing front face '+part);continue;}
  groups.push({kind:part,ids:visible.map(q=>q.id),tris:visible.flatMap(q=>q.tris)});
 }
 const pts=groups.flatMap(q=>q.tris.flat()),lo=Math.min(...pts.map(p=>p[0])),hi=Math.max(...pts.map(p=>p[0]));
 const rings=groups.map(q=>{
  const localLo=Math.min(...q.tris.flat().map(p=>p[0])),p=projectedWallOutline(q.tris,0);
  return p.rings.map(ring=>ring.map(p=>[p[0]+localLo-lo,p[1]]));
 });
 const height=Math.max(...pts.map(p=>p[2]))-Math.min(...pts.map(p=>p[2]));
 for(const id of ['232','238','245','246']){
  const g=r.elevations.find(q=>q.id===id)?.geometry;
  assert(g,'Office header elevation '+id);
  Object.assign(g,{rings,width:hi-lo,height,plane_offset:plane,source_status:'derived_from_active_wall_and_installed_frame_projection',active_source_groups:groups.map(q=>({kind:q.kind,ids:q.ids})),field_verified:false});
 }
}

// CORE-P61j: reproject the active flush entry returns after the upper
// contact is reconciled. Preserve each distinct source plane as a layer;
// the remaining archived low bands are not a measured finished wall.
function reconcileBedroomHallReturnElevations(db){
 const r=db.records;
 const specs=[
  {ids:['22','93','96'],axis:0,groups:[['face-3436151','bedroom-entry-flush-right-return'],['face-3434834']]},
  {ids:['113','210','211'],axis:1,groups:[['bedroom-entry-flush-bath-return'],['face-3438292','face-3438299']]}
 ];
 for(const s of specs){
  const groups=s.groups.map(ids=>ids.flatMap(id=>{
   const q=r.architecture.find(q=>q.id===id);
   assert(q?.triangles.length&&!q.render_suppressed_by,'Bedroom hall active elevation source '+id);
   return q.triangles;
  }));
  const pts=groups.flat(2),hi=Math.max(...pts.map(p=>p[s.axis])),lo=Math.min(...pts.map(p=>p[s.axis]));
  const rings=groups.map(ts=>{
   const localHi=Math.max(...ts.flat().map(p=>p[s.axis])),p=projectedWallOutline(ts,s.axis,true);
   return p.rings.map(ring=>ring.map(p=>[p[0]+hi-localHi,p[1]]));
  });
  const height=Math.max(...pts.map(p=>p[2]))-Math.min(...pts.map(p=>p[2]));
  const sourcePlanes=groups.map(ts=>ext(ts.flat(),1-s.axis));
  for(const id of s.ids){
   const g=r.elevations.find(q=>q.id===id)?.geometry;
   assert(g,'Bedroom hall elevation '+id);
   Object.assign(g,{rings,width:hi-lo,height,plane_offset:-sourcePlanes[0][0],active_source_groups:s.groups.map((ids,i)=>({ids,world_plane_range_mm:sourcePlanes[i]})),source_status:'derived_from_active_flush_return_and_archive_low_band_projection',field_verified:false});
  }
 }
}

// CORE-P61k: the far corridor wall and its below-floor band are one
// projected source group. Preserve the existing high passage aperture.
function reconcileCorridorFarElevation(db){
 const r=db.records,ids=['face-3437265','face-3438210'];
 const tris=ids.flatMap(id=>{
  const q=r.architecture.find(q=>q.id===id);
  assert(q?.triangles.length&&!q.render_suppressed_by,'Corridor far elevation source '+id);
  return q.triangles;
 });
 const plane=tris[0][0][1];
 assert(tris.flat().every(p=>Math.abs(p[1]-plane)<1e-7),'Corridor far common plane');
 const p=projectedWallOutline(tris,0,true);
 for(const id of ['150','202']){
  const g=r.elevations.find(q=>q.id===id)?.geometry;
  assert(g,'Corridor far elevation '+id);
  Object.assign(g,{rings:[p.rings],width:p.width,height:p.height,plane_offset:plane,source_status:'derived_from_canonical_3d_face_projection',active_source_ids:ids,field_verified:false});
 }
}

// Final single-face elevations must use physical triangles, never stale
// archive bounds. Preserve the existing local orientation and attached details.
function reconcileSingleFaceElevations(db){
 const r=db.records;
 for(const [id,n,axis,offsetSign,legacyOffset,ringCount,reverse=false] of [
  ["12",3434520,1,-1,false,1],
  ["14",3434569,0,-1,false,1],
  ["20",3434647,0,-1,false,1],
  ["88",3436058,1,-1,false,1,true],
  ["90",3436091,1,1,false,1],
  ["216",3438369,1,-1,false,1,true],
  ["141",3437072,1,1,true,1],
  ["221",3438536,1,-1,false,1],
  ["222",3438566,1,-1,false,1],
  ["224",3438596,1,1,false,1],
  ["230",3438717,1,1,false,1],
  ["285",3439785,1,1,true,1],
  ["286",3439793,1,1,true,1],
  ["288",3439820,1,-1,true,1],
  ["291",3439901,1,-1,false,1],
  ["304",3440219,0,1,true,2],
  // Existing thin/below-floor wall bands: retain the legacy local
  // origin, but project actual final geometry (not the archived width).
  ["39",3435203,0,-1,true,1],
  ["76",3435874,1,-1,true,1,true],
  ["77",3435888,1,1,false,1],
  ["181",3437777,1,1,false,1],
  ["244",3438922,1,-1,false,1,true],
  ["249",3438983,1,-1,10,1,true],
  ["223",3438572,1,-1,true,1,true],
  ["284",3439776,1,1,true,1]
 ]){
  const g=r.elevations.find(e=>e.id===id)?.geometry,q=r.architecture.find(q=>q.id==='face-'+n),f=r.faces.find(f=>f.id===n);
  assert(g?.faces.length===1&&g.faces[0]===n&&q?.triangles.length&&!q.render_suppressed_by&&f,'Single-face elevation sources '+id);
  const pts=q.triangles.flat(),plane=pts[0][1-axis];
  assert(pts.every(p=>Math.abs(p[1-axis]-plane)<1e-7),'Single-face elevation nonplanar '+id);
  const p=projectedWallOutline(q.triangles,axis,reverse);
  const rings=p.rings.sort((a,b)=>area(b)-area(a));
  assert(rings.length>0,'Single-face elevation boundary absent '+id);
  Object.assign(g,{rings:[rings],width:p.width,height:p.height,plane_offset:offsetSign*plane,active_source_ids:[q.id],projection_source_status:'derived_from_canonical_3d_face_projection',field_verified:false});
  g.source_status??=g.projection_source_status;
  const legacyOrigin=legacyOffset===true?p.width:typeof legacyOffset==='number'?p.width-legacyOffset:0;
  f.loops=rings.map(ring=>ring.slice(0,-1).map(([u,z])=>[u-legacyOrigin,z]));
  f.source_status='derived_from_canonical_3d_face';
  if(n===3436058||n===3438369){
   f.normal=[-1,0,0];
   const seg=r.segments.find(q=>q.id===n);
   if(seg){
    const floor=pts.filter(p=>Math.abs(p[2]-Math.min(...pts.map(v=>v[2])))<1e-7);
    const lo=floor.reduce((a,b)=>a[axis]<b[axis]?a:b),hi=floor.reduce((a,b)=>a[axis]>b[axis]?a:b);
    const descending=seg.a[axis]>seg.b[axis];seg.a=(descending?hi:lo).slice(0,2);seg.b=(descending?lo:hi).slice(0,2);
    seg.length=Math.hypot(seg.b[0]-seg.a[0],seg.b[1]-seg.a[1]);seg.source_status='derived_from_canonical_3d_face';
   }
  }
 }
}

function reconcileFinalRoomAreas(db){
 const r=db.records,records=[];
 const net=f=>f.rings.reduce((n,ring,i)=>n+(i?-1:1)*area(ring)/1e6,0);
 const meshArea=a=>a?.triangles?.reduce((n,t)=>n+area(t)/1e6,0)??null;
 for(const room of r.rooms){
  const g=room.geometry,f=r.floors.find(q=>q.id===g?.floor_id);
  if(!f?.rings?.length)continue;
  const clear=net(f),structural=r.architecture.find(q=>q.id==='floor-room-'+room.id)||r.architecture.find(q=>q.id==='face-'+f.id)||(room.id===4?r.architecture.find(q=>q.id==='working-face-0'&&q.kind==='floor'):null);
  const ceilings=r.architecture.filter(q=>q.kind==='ceiling'&&q.room_id===room.id&&!q.render_suppressed_by);
  assert(ceilings.length<=1,'Ambiguous primary room ceiling '+room.id);
  const ceiling=ceilings[0];
  f.area=clear;
  if(g.area_type==='external_envelope'){
   g.clear_floor_area_m2=clear;
   if(room.working)room.working.clear_floor_area_m2=clear;
  }else g.area_m2=clear;
  const mesh=meshArea(structural),ceilingArea=meshArea(ceiling);
  // Final ceiling mesh excludes physical openings; gross projected coverage is distinct.
  const aperture=ceilingArea==null?null:(ceiling.openings||[]).reduce((n,o)=>n+o.area_mm2/1e6,0),gross=ceilingArea==null?null:ceilingArea+aperture;
  records.push({room_id:room.id,floor_id:f.id,plan_m2:clear,floor_mesh_m2:mesh,ceiling_mesh_m2:ceilingArea,ceiling_openings_m2:aperture,ceiling_gross_projected_m2:gross,ceiling_gross_minus_plan_m2:gross==null?null:gross-clear,mesh_minus_plan_m2:mesh==null?null:mesh-clear,ceiling_minus_plan_m2:ceilingArea==null?null:ceilingArea-clear,source_status:'calculated_from_final_geometry_not_field_verified'});
 }
 r.final_room_area_audit=records;
 const audit=r.living_wardrobe_geometry_audit;
 if(audit){
  for(const [id,key] of [[3,'corridor'],[5,'living'],[9,'wardrobe']]){
   const q=records.find(q=>q.room_id===id);
   if(!q)continue;
   audit.areas_m2[id===9?'wardrobe_clear':key]=q.plan_m2;
   audit.area_checks[key+'_plan_m2']=q.plan_m2;
   audit.area_checks[key+'_floor_3d_m2']=q.floor_mesh_m2;
   if(q.ceiling_mesh_m2!=null)audit.area_checks[key+'_ceiling_3d_m2']=q.ceiling_mesh_m2;
  }
 }
}


// The owner-reported cabinet depth drives both furniture bodies and their
// derived clearances. Keep the existing back anchors and estimated board,
// handle and rod thicknesses; do not promote those estimates to measurements.
function syncWardrobeCabinetDepth(db){
 const r=db.records,w=r.rooms.find(q=>q.id===9),m=w.measurement,c=w.geometry.cabinet_reconstruction;
 const depth=m.cabinet_depth_mm,near=r.photo_objects.find(q=>q.id===15003),far=r.photo_objects.find(q=>q.id===15002);
 assert(Number.isFinite(depth)&&depth>36&&near&&far,'wardrobe cabinet measured body depth');
 const span=o=>ext(o.plan_rings.flat(),1),proj=o=>[Math.min(...o.parts.map(p=>p[1])),Math.max(...o.parts.map(p=>p[1]+p[4]))];
 for(const [o,sign] of [[near,1],[far,-1]]){
  const [lo,hi]=span(o),back=sign===1?lo:hi,old=hi-lo;
  assert(old>36,'wardrobe source cabinet depth');
  // Local distance from back: 18 mm end bands preserve estimated boards.
  // Hardware retains its actual modeled thickness, including projections.
  const band=18,delta=depth-old,map=t=>t<=band?t:t>=old-band?t+delta:band+(t-band)*(depth-2*band)/(old-2*band);
  const local=y=>sign*(y-back),world=t=>back+sign*t;
  if(Math.abs(delta)>1e-8){
   o.parts=o.parts.map(p=>{
    const a=local(p[1]),b=local(p[1]+p[4]),l=Math.min(a,b),h=Math.max(a,b);
    let L,H;
    if(h-l<=2*band&&!(l<=band&&h>=old-band)){
     // Preserve hardware and panel thickness, moving its center.
     // At either end this is exactly a rigid translation.
     const center=map((l+h)/2);L=center-(h-l)/2;H=center+(h-l)/2;
    }else{L=map(l);H=map(h);}
    const q=p.slice();q[1]=Math.min(world(L),world(H));q[4]=H-L;return q;
   });
   o.plan_rings=o.plan_rings.map(ring=>ring.map(p=>[p[0],world(map(local(p[1]))),...p.slice(2)]));
  }
  const p=o.parts;
  o.preview_bounds=[ [Math.min(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.min(...p.map(q=>q[2]))], [Math.max(...p.map(q=>q[0]+q[3])),Math.max(...p.map(q=>q[1]+q[4])),Math.max(...p.map(q=>q[2]+q[5]))] ];
  o.actual_depth_mm=depth;
  assert(Math.abs(span(o)[1]-span(o)[0]-depth)<1e-6,'wardrobe cabinet footprint depth');
 }
 const [n,N]=span(near),[f,F]=span(far),[np,NP]=proj(near),[fp,FP]=proj(far);
 const piers=['unverified-section-1','unverified-section-2'].map(id=>r.uncertain_walls.find(q=>q.id===id));
 const j=ext(piers[0].rings.flat(),1)[1],J=ext(piers[1].rings.flat(),1)[0],opening=J-j;
 const clear=(a,b)=>Math.max(0,Math.min(J,b)-Math.max(j,a)),recess=[j-N,f-J];
 const x=ext(piers[0].rings.flat(),0)[1];
 // The throat at the jamb plane is distinct from the projected aisle interval
 // further inside the room; a handle behind the jamb cannot narrow the opening.
 const crossing=[...near.parts,...far.parts].filter(p=>p[0]<=x+1e-7&&p[0]+p[3]>x+1e-7&&p[1]<J&&p[1]+p[4]>j);
 const cuts=crossing.map(p=>[Math.max(j,p[1]),Math.min(J,p[1]+p[4])]).sort((a,b)=>a[0]-b[0]);let covered=0,end=j;
 for(const [a,b] of cuts){if(b>end){covered+=b-Math.max(a,end);end=b;}}
 Object.assign(c,{working_depth_mm:depth,actual_depth_mm:depth,clearance_between_units_mm:f-N,clearance_between_cabinet_projections_mm:fp-NP,opening_clear_mm:opening,working_recess_mm:recess,entry_clear_between_cabinet_bodies_mm:clear(N,f),entry_clear_including_estimated_handles_mm:clear(NP,fp),structural_throat_clear_mm:opening-covered,structural_throat_status:'calculated_at_jamb_plane_not_field_verified',cabinet_front_entry_overlap_mm:{south:Math.max(0,-recess[0]),north:Math.max(0,-recess[1])},internal_length_model_mm:F-n});
 c.internal_length_shortfall_to_strict_lower_bound_mm=Math.max(0,c.owner_entry_constraint.minimum_internal_length_exclusive_mm-c.internal_length_model_mm);
 c.geometry_constraint_status=recess.every(v=>v>0)&&f-N>opening&&c.internal_length_model_mm>c.owner_entry_constraint.minimum_internal_length_exclusive_mm?'agrees':'unresolved_constraint_conflict';
 r.living_wardrobe_geometry_audit.wardrobe_cabinets=JSON.parse(JSON.stringify(c));
}

// Final elevation schedules must not retain stale archival measurements.
// The continuous sill is finalized by the common exterior-window solver.
 // Project that final solid onto the same finished-floor dimension datum as
 // the window elevation; do not retain the pre-solver archive part projection.
function syncFinalBathroomSillElevation(db){
 const r=db.records,o=r.photo_objects.find(q=>q.id===1022&&q.room===2);
 if(!o?.window_sill?.continuous_wooden_solid)return;
 const e=r.elevations.find(q=>q.id==='bathroom-elevation-window'),m=r.measurements.find(q=>q.room_id===2&&q.label==='Стена с окном');
 assert(e?.geometry&&m?.a&&m?.b,'Bathroom sill final elevation source');
 const g=e.geometry,[a,b]=[m.a,m.b],len=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/len,(b[1]-a[1])/len];
 assert(Math.abs(len-g.width)<1e-6&&Math.abs(a[2]-b[2])<1e-6,'Bathroom window elevation physical datum');
 const parts=o.parts.map(([x,y,z,dx,dy,dz])=>{
  const span=[[x,y],[x+dx,y],[x+dx,y+dy],[x,y+dy]].map(p=>(p[0]-a[0])*u[0]+(p[1]-a[1])*u[1]);
  return [Math.max(0,Math.min(...span)),Math.min(len,Math.max(...span)),z-a[2],z+dz-a[2]];
 }).sort((a,b)=>a[0]-b[0]);
 assert(parts.length&&parts.every(p=>p.every(Number.isFinite)&&p[1]>p[0]&&p[3]>p[2]),'Bathroom sill projected parts');
 const [lo,,bottom,top]=parts[0];let hi=parts[0][1];
 for(const p of parts){assert(p[0]<=hi+1e-6&&Math.abs(p[2]-bottom)<1e-6&&Math.abs(p[3]-top)<1e-6,'Bathroom sill contiguous projected solid');hi=Math.max(hi,p[1]);}
 assert(Math.abs(top-g.opening.bottom_mm)<1e-6,'Bathroom sill top and window bottom must coincide');
 const detail={rings:[[[lo,bottom],[hi,bottom],[hi,top],[lo,top]]],kind:'furniture',id:o.id,name:o.name,status:o.geometry_status||'calculated_unverified',projection_source:'final_continuous_window_sill_solid',field_verified:false};
 g.object_details=g.object_details.flatMap((q,i,all)=>q.id!==o.id?[q]:all.findIndex(v=>v.id===o.id)===i?[detail]:[]);
 assert(g.object_details.filter(q=>q.id===o.id).length===1,'Bathroom sill elevation single owner');
}
function syncFinalElevationSchedules(db){
 const r=db.records;
 const set=(id,label,value,status)=>{
  const e=r.elevations.find(q=>q.id===id),row=e?.measurements.find(q=>q[0]===label);
  assert(row&&Number.isFinite(value),'Missing final elevation value: '+id+' / '+label);
  row[1]=Math.round(value*1000)/1000;
  if(status)row[2]=status;
 };
 const w=r.rooms.find(q=>q.id===9),m=w.measurement,c=w.geometry.cabinet_reconstruction;
 const computed='расчёт по итоговой геометрии, не обмер';
 for(const id of ['wardrobe-left','wardrobe-right'])set(id,'Длина',m.length_mm,db.survey.additional_surveys.find(q=>q.id==='wardrobe').wall_segment_observation?computed:'обмер владельца');
 for(const id of ['wardrobe-near','wardrobe-far'])set(id,'Ширина',m.width_mm,'обмер владельца');
 set('wardrobe-left','От противоположной наружной стены до прохода',m.external_wall_to_opening_mm,'обмер владельца');
 set('wardrobe-left','Ширина прохода',m.opening_width_mm,'обмер владельца');
 set('wardrobe-left','От стены с дверью до прохода',m.door_wall_to_opening_mm,'обмер владельца');
 set('wardrobe-left','Чистая площадь',w.geometry.clear_floor_area_m2,computed);
 set('wardrobe-left','Расстояние между секциями',c.clearance_between_units_mm,computed);
 for(const id of ['wall-living-right-near','wall-living-right-far']){
  const e=r.elevations.find(q=>q.id===id);
  set(id,'Длина участка',e.geometry.width,computed);
 }
 const door=r.rooms.find(q=>q.id===5).geometry.openings.find(q=>q.id==='living-entry');
 set('living-entrance-wall','Глубина входа',door.depth_mm,computed);
 set('living-entrance-wall','Перепад пола',door.level_difference_mm,'подтверждено владельцем');
}

/* Owner's common finished height, relative to each local floor.
 * The living-room visible envelope is implemented in this physical zone.
 * Archive caps and adjacent hidden construction remain independent evidence. */
const livingHeightFaceIds=['face-3438770','face-3438678','face-3438686','face-3438717','face-3437215','face-3437137','face-3437159'];
const livingHeightElevationIds=['living-window-wall','living-entrance-wall','living-left-wall','305','wall-living-right-far'];
function restoreOwnerLivingCeiling(db){
 const r=db.records,old=r.living_ceiling_owner_source;
 // These three records are generated by the ceiling finish/opening solvers
 // below. Rebuild them at their canonical stage, not at their old array
 // positions, so triangle identities/order do not drift on reopening.
 r.architecture=r.architecture.filter(q=>!['living-ceiling-cornice','living-ceiling-power-opening-reveal','living-ceiling-power-opening-recess'].includes(q.id));
 if(!old)return;
 const copy=v=>JSON.parse(JSON.stringify(v));
 const saved=new Map(old.faces.map(q=>[q.id,q]));r.architecture=r.architecture.map(q=>saved.has(q.id)?copy(saved.get(q.id)):q);
 const ev=new Map(old.elevations.map(q=>[q.id,q]));r.elevations=r.elevations.map(q=>ev.has(q.id)?copy(ev.get(q.id)):q);
 const g=r.rooms.find(q=>q.id===5).geometry;
 for(const k of ['ceiling_plane_z_mm','actual_ceiling_height_mm','ceiling_status','ceiling_observation_id']){delete g[k];if(Object.hasOwn(old.ceiling,k))g[k]=old.ceiling[k];}
 if(old.lighting)r.lighting=copy(old.lighting);
 for(const w of [...r.walls,...r.uncertain_walls])delete w.living_finished_upper_skin;
 delete r.living_ceiling_owner_source;delete r.living_ceiling_owner_audit;
}
function syncOwnerLivingCeiling(db){
 const s=db.survey.uniform_finished_ceiling;if(!s)return;
 const r=db.records,room=r.rooms.find(q=>q.id===5),face=id=>r.architecture.find(q=>q.id===id),floor=face('floor-room-5'),ceiling=face('ceiling-room-5'),g=room.geometry;
 const z=floor.triangles[0][0][2],old=g.ceiling_plane_z_mm,Z=z+s.height_mm,delta=Z-old;
 assert(Number.isFinite(s.height_mm)&&s.height_mm>0&&floor.triangles.flat().every(p=>Math.abs(p[2]-z)<1e-8)&&ceiling.triangles.flat().every(p=>Math.abs(p[2]-old)<1e-8),'Living ceiling source planes');
 const copy=v=>JSON.parse(JSON.stringify(v));
 // Restore the pre-height working source before running the existing
 // archive reconciliation again, including when a survey is edited live.
 r.living_ceiling_owner_source=copy({faces:r.architecture.filter(q=>livingHeightFaceIds.includes(q.id)||q.id===ceiling.id),elevations:r.elevations.filter(q=>livingHeightElevationIds.includes(q.id)),ceiling:Object.fromEntries(['ceiling_plane_z_mm','actual_ceiling_height_mm','ceiling_status','ceiling_observation_id'].filter(k=>Object.hasOwn(g,k)).map(k=>[k,g[k]])),lighting:r.lighting});
 const ring=r.floors.find(q=>q.id===g.floor_id).rings[0],x=Math.min(...ring.map(p=>p[0])),X=Math.max(...ring.map(p=>p[0])),y=Math.min(...ring.map(p=>p[1])),Y=Math.max(...ring.map(p=>p[1]));
 const area3=([a,b,c])=>{const u=b.map((v,i)=>v-a[i]),v=c.map((q,i)=>q-a[i]);return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;};
 const roomSide=(t,axis,value)=>t.every(p=>Math.abs(p[axis]-value)<.001),changed=[];
 for(const id of livingHeightFaceIds){
  const q=face(id),select=t=>id==='face-3437215'?roomSide(t,1,y):id==='face-3437137'||id==='face-3437159'?roomSide(t,1,Y):roomSide(t,0,x)&&t.every(p=>p[1]>=y-.001);
  const ts=[],cs=[],before=q.triangles.filter(select),high=Math.max(...before.flat().map(p=>p[2]));
  assert(before.length&&high>=old-.01&&high<=old+5,'Living ceiling wall top source '+id);
  for(const [i,t] of q.triangles.entries()){
   const u=select(t)?t.map(p=>p[2]>=old-1.2&&p[2]<=old+5?[p[0],p[1],Z]:p.slice()):t;
   if(area3(u)>1e-8){ts.push(u);if(q.triangle_colors)cs.push(q.triangle_colors[i]);}
  }
  q.triangles=ts;if(q.triangle_colors)q.triangle_colors=cs;
  changed.push({id,old_top_z_mm:high,working_top_z_mm:Z});
 }
 ceiling.triangles=ceiling.triangles.map(t=>t.map(p=>[p[0],p[1],Z]));
 ceiling.source_status='owner_confirmed_uniform_height_calculated_existing_floor_extent';
 g.actual_ceiling_height_mm=s.height_mm;g.ceiling_plane_z_mm=Z;g.ceiling_status='owner_confirmed_uniform_height';g.ceiling_observation_id=s.id;
 const L=r.lighting;
 if(L){
  assert(Math.abs(L.z-old)<.001,'Living lighting ceiling reference');
  const moveSurfaces=qs=>qs?.forEach(q=>{if(q.pts)q.pts=q.pts.map(p=>[p[0],p[1],p[2]+delta]);});
  moveSurfaces(L.ceiling);
  for(const v of Object.values(L.designs||{})){moveSurfaces(v.surfaces);for(const q of v.fixtures||[])if(Number.isFinite(q.z))q.z+=delta;}
  L.z=Z;L.ceiling_height_mm=s.height_mm;L.ceiling_height_status='owner_confirmed_uniform_height';
 }
 const heightRow=e=>{let row=e.measurements.find(q=>q[0]==='Высота потолка');if(!row){row=['Высота потолка',s.height_mm,'обмер владельца'];e.measurements.push(row);}row[1]=s.height_mm;row[2]='подтверждено владельцем';};
 for(const id of livingHeightElevationIds.slice(0,3)){
  const e=r.elevations.find(q=>q.id===id),v=e.geometry,H=v.height;
  v.archive_height_mm??=H;v.height=s.height_mm;
  v.rings=v.rings.map(a=>a.map(b=>b.map(p=>Math.abs(p[1]-H)<.001?[p[0],s.height_mm]:p)));
  heightRow(e);
 }
 // Assign the upper finish interval to the existing wall sections.
 const farStart=ring.filter(p=>Math.abs(p[0]-X)<.001).reduce((a,p)=>Math.min(a,p[1]),Infinity),extensions=[];
 for(const w of [...r.walls,...r.uncertain_walls].filter(q=>q.id.startsWith('wall-living-right-'))){
  const q=w.rings[0],segments=[];
  for(let i=1;i<q.length;i++){
   const u=q[i-1],v=q[i];if(Math.abs(u[0]-X)>.001||Math.abs(v[0]-X)>.001)continue;
   const lo=Math.max(farStart,Math.min(u[1],v[1])),hi=Math.min(Y,Math.max(u[1],v[1]));if(hi-lo<.001)continue;
   const A=u[1]<v[1]?lo:hi,B=u[1]<v[1]?hi:lo;
   segments.push([[X,A,old],[X,B,old],[X,B,Z],[X,A,Z]]);
  }
  if(segments.length){w.living_finished_upper_skin={source_id:s.id,room_id:5,faces:segments,hidden_topology_verified:false};extensions.push({id:w.id,faces:segments});}
 }
 const core=r.elevations.find(q=>q.id==='305'),cg=core.geometry,seg=r.segments.find(q=>q.id===3440234);
 const span=seg.a[1]-farStart,baseRing=cg.rings[0][0],base=Math.min(...baseRing.map(p=>p[1])),maxX=cg.width;
 assert(span>0&&span<maxX&&Math.abs(seg.a[1]-seg.b[1]-maxX)<.001,'Living core elevation reference');
 cg.archive_height_mm??=cg.height;cg.rings=[[[[maxX,base],[0,base],[0,Z],[span,Z],[span,old],[maxX,old],[maxX,base]]]];cg.height=Z-base;
 const far=r.elevations.find(q=>q.id==='wall-living-right-far'),fg=far.geometry,H=fg.height;
 fg.archive_height_mm??=H;fg.height=H+delta;fg.rings=fg.rings.map(a=>a.map(b=>b.map(p=>Math.abs(p[1]-H)<.001?[p[0],fg.height]:p)));
 for(const e of [core,far]){const row=e.measurements.find(q=>q[0]==='Высота');if(row){row[1]=Math.round(e.geometry.height*1000)/1000;row[2]='расчёт по физическим граням, включая нижнюю отметку';}heightRow(e);}
 r.living_ceiling_owner_audit={observation_id:s.id,source_ids:[floor.id,ceiling.id,...livingHeightFaceIds],floor_z_mm:z,archive_plane_z_mm:old,finished_ceiling_z_mm:Z,observed_height_mm:s.height_mm,actual_height_mm:Z-z,delta_mm:delta,visible_wall_updates:changed,right_wall_skin:{x_mm:X,y_mm:[farStart,Y],z_mm:[old,Z],section_ids:extensions.map(q=>q.id)},hidden_topology_verified:false,other_rooms_applied:false};
}

// Derive existing ceiling finish from the canonical survey and current room geometry.
function syncLivingCeilingCornice(db){
 const l=db.records.lighting,s=db.survey.living_lighting,w=s?.border_width_mm;
 if(!l||!Number.isFinite(w)||w<=0||!l.region?.length)return;
 const xs=l.region.map(p=>p[0]),ys=l.region.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),z=l.z;
 assert(w*2<Math.min(x1-x0,y1-y0),'living ceiling cornice width');
 const plane=l.ceiling.filter(f=>f.role==='ceiling_plane'||(!f.role&&f.color?.[0]===235));
 const trim=l.ceiling.filter(f=>f.role==='ceiling_cornice'||(!f.role&&f.color?.[0]===31));
 const depth=trim.length?z-Math.min(...trim.flatMap(f=>f.pts.map(p=>p[2]))):18;
 assert(Number.isFinite(depth)&&depth>0,'living ceiling cornice depth');
 const color=trim[0]?.color||[31,58,47,255],faces=plane.map(f=>({...f,role:'ceiling_plane'}));
 // The four original strips meet along four internal contact faces. Emit
 // the actual perimeter and underside only, with no duplicated join caps.
 const lo=z-depth,outer=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],inner=[[x0+w,y0+w],[x1-w,y0+w],[x1-w,y1-w],[x0+w,y1-w]];
 const face=pts=>faces.push({pts,color,role:'ceiling_cornice'});
 for(let i=0;i<4;i++){
  const j=(i+1)%4,a=outer[i],b=outer[j],c=inner[j],d=inner[i];
  face([[...a,lo],[...b,lo],[...b,z],[...a,z]]);
  face([[...d,z],[...c,z],[...c,lo],[...d,lo]]);
  face([[...d,lo],[...c,lo],[...b,lo],[...a,lo]]);
 }
 // Upper surface contacts the existing ceiling and is not an exposed face.
 // In the event of a different ceiling level, preserve an exposed top.
 const ceiling=db.records.architecture.find(q=>q.id==='ceiling-room-5');
 if(!ceiling?.triangles.length||!ceiling.triangles.every(t=>t.every(p=>Math.abs(p[2]-z)<1e-8)))for(let i=0;i<4;i++){const j=(i+1)%4;face([outer[i],outer[j],inner[j],inner[i]].map(p=>[...p,z]));}
 l.ceiling=faces;l.border_width_mm=w;l.border_width_status=s.border_width_status;
 // Existing finish is a canonical architectural body, never a lighting option.
 const id='living-ceiling-cornice';const triangles=faces.filter(f=>f.role==='ceiling_cornice').flatMap(f=>f.pts.slice(1,-1).map((_,i)=>[f.pts[0],f.pts[i+1],f.pts[i+2]]));
 const arch=db.records.architecture;const item={id,kind:'ceiling_cornice',room_id:5,source_status:'owner_confirmed_approximate_width_profile_depth_unmeasured',color,triangles,material_id:'living-ceiling-cornice-green'};
 const idx=arch.findIndex(q=>q.id===id);if(idx<0)arch.push(item);else arch[idx]=item;
}

// Existing ceiling aperture: owner's approximate marked position, not a new fixture.
function syncLivingCeilingPowerOpening(db){
 const r=db.records,l=r.lighting,s=db.survey.living_lighting?.existing_power_opening;
 if(!l||!s)return;
 const room=r.rooms.find(q=>q.id===5),floor=r.floors.find(q=>q.id===room.geometry.floor_id),ceiling=r.architecture.find(q=>q.id==='ceiling-room-5');
 if(!floor?.rings?.length||!ceiling?.triangles?.length)return;
 const b=bounds(l.region),x=b[0]+(b[2]-b[0])*s.fraction_across_width,y=b[1]+s.offset_into_main_zone_mm,z=room.geometry.ceiling_plane_z_mm??l.z,R=s.diameter_mm/2,N=48;
 assert(R>0&&x-R>b[0]&&x+R<b[2]&&y-R>b[1]&&y+R<b[3],'living ceiling opening bounds');
 const circle=Array.from({length:N},(_,i)=>[x+R*Math.cos(2*Math.PI*i/N),y+R*Math.sin(2*Math.PI*i/N)]);
 const ringAt=h=>circle.map(p=>[...p,h]);
 const hole=ringAt(z),back=ringAt(z+s.recess_depth_mm),surface=triangulateFace([...floor.rings.map(q=>q.map(p=>[p[0],p[1],z])),hole],[0,0,-1]);
 ceiling.triangles=surface;
 const apertureArea=area(circle);
 ceiling.openings=[{id:'living-ceiling-power-opening',kind:'electrical_opening',center_mm:[x,y,z],diameter_mm:s.diameter_mm,ring_mm:hole.map(p=>p.slice()),area_mm2:apertureArea,source_status:s.position_status,field_verified:false}];
 const walls=[];for(let i=0;i<N;i++){const j=(i+1)%N;walls.push([hole[i],hole[j],back[j]],[hole[i],back[j],back[i]]);}
 const recess=back.slice(1,-1).map((_,i)=>[back[0],back[i+1],back[i+2]]);
 const upsert=item=>{const i=r.architecture.findIndex(q=>q.id===item.id);if(i<0)r.architecture.push(item);else r.architecture[i]=item;};
 upsert({id:'living-ceiling-power-opening-reveal',kind:'ceiling_opening_reveal',room_id:5,source_status:s.recess_depth_status,field_verified:false,color:[111,106,94,255],triangles:walls});
 upsert({id:'living-ceiling-power-opening-recess',kind:'ceiling_opening_recess',room_id:5,source_status:s.recess_depth_status,field_verified:false,color:[39,36,31,255],triangles:recess});
 l.existing_power_opening={...ceiling.openings[0],recess_depth_mm:s.recess_depth_mm,position_reference:s.anchor_reference};
 l.existing_power_anchor_status='approximate_owner_markup_exact_xy_not_measured';
 // The historical lighting layouts are not re-approved as an installation plan.
 l.design_feed_status='legacy_concepts_feed_anchor_not_aligned_to_owner_markup';
 // The isolated reflected-ceiling view uses the same opening, including its reveal.
 const plane=l.ceiling.filter(f=>f.role==='ceiling_plane'),trim=l.ceiling.filter(f=>f.role==='ceiling_cornice');
 const sides=plane.filter(f=>Math.max(...f.pts.map(p=>p[2]))-Math.min(...f.pts.map(p=>p[2]))>1e-6);
 const levels=[...new Set(plane.flatMap(f=>f.pts.map(p=>p[2])))];
 const panels=levels.flatMap(h=>triangulateFace([l.region.map(p=>[...p,h]),ringAt(h)],[0,0,-1]).map(pts=>({pts,color:plane[0]?.color||[235,232,223,255],role:'ceiling_plane'})));
 l.ceiling=[...sides,...panels,...trim,...walls.map(pts=>({pts,color:[111,106,94,255],role:'ceiling_plane'})),...recess.map(pts=>({pts,color:[39,36,31,255],role:'ceiling_plane'}))];
}

// Archived multi-room groups can contain removed furniture even when the photo objects are gone.
// Preserve the original archive record in Git; derive its remaining plan footprint from the same spatial exclusion used by the mesh.
function applyArchiveExclusions(db){
 const rules=db.meta.archive_triangle_exclusions||[];
 for(const q of rules){
  const o=db.records.objects.find(o=>o.id===q.asset_id);if(!o)continue;
  const j=q.axis,limit=q.min_world_mm;
  const clip=ring=>{const out=[];for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],inside=a[j]<limit,next=b[j]<limit;if(inside)out.push(a);if(inside!==next){const t=(limit-a[j])/(b[j]-a[j]);out.push(a.map((v,k)=>v+(b[k]-v)*t));}}return out;};
  o.outline=(o.outline||[]).map(clip).filter(r=>r.length>=3);
  o.max[j]=Math.min(o.max[j],limit);o.source_status='archive_partial_owner_exclusion';
 }
}
// Derive the visible boundary at PVC sill contacts from the canonical solids.
 // The buried coplanar wall/reveal cap is not a second visible finish.
 // Preserve closed structural bodies and all measured coordinates.
function visiblePvcSillContacts(surfaces,r){
 const eps=1e-6,cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
 const size=p=>p.length<3?0:Math.abs(p.slice(1,-1).reduce((s,q,i)=>s+cross(p[0],q,p[i+2]),0))/2;
 const clip=(poly,a,b,sign)=>{
  const out=[];
  for(let i=0;i<poly.length;i++){
   const p=poly[i],q=poly[(i+1)%poly.length],u=sign*cross(a,b,p),v=sign*cross(a,b,q);
   if(u>=-eps)out.push(p);
   if((u>eps&&v< -eps)||(u< -eps&&v>eps)){const t=u/(u-v);out.push(p.map((x,j)=>x+(q[j]-x)*t));}
  }
  return size(out)>eps?out:[];
 };
 const subtract=(poly,tri)=>{
  let inside=poly;const parts=[],sign=cross(tri[0],tri[1],tri[2])>=0?1:-1;
  for(let i=0;i<3&&inside.length;i++){const a=tri[i],b=tri[(i+1)%3],out=clip(inside,a,b,-sign);if(out.length)parts.push(out);inside=clip(inside,a,b,sign);}
  return size(inside)>eps?parts:[poly];
 };
 const audit=[];
 for(const sill of r.architecture.filter(a=>a.material_id==='white-pvc-window-sill'&&!a.render_suppressed_by)){
  const z=Math.max(...sill.triangles.flat().map(p=>p[2])),top=sill.triangles.filter(t=>t.every(p=>Math.abs(p[2]-z)<eps)&&size(t)>eps);
  const pts=top.flat(),lo=[0,1].map(j=>Math.min(...pts.map(p=>p[j]))),hi=[0,1].map(j=>Math.max(...pts.map(p=>p[j])));
  surfaces=surfaces.flatMap(a=>{
   const t=a.pts;
   if(!['wall','reveal','architecture','trim'].includes(a.kind)||!t.every(p=>Math.abs(p[2]-z)<eps)||[0,1].some(j=>Math.max(...t.map(p=>p[j]))<=lo[j]+eps||Math.min(...t.map(p=>p[j]))>=hi[j]-eps))return [a];
   let pieces=[t];for(const q of top)pieces=pieces.flatMap(p=>subtract(p,q));
   const loss=size(t)-pieces.reduce((s,p)=>s+size(p),0);
   if(loss<=eps)return [a];
   audit.push({sill_id:sill.id,surface_id:a.entity_id,removed_coplanar_mm2:loss});
   return pieces.flatMap(p=>p.slice(1,-1).map((q,i)=>[p[0],q,p[i+2]]).filter(f=>size(f)>eps).map(pts=>({...a,pts})));
  });
 }
 r.pvc_sill_contact_audit=audit;
 return surfaces;
}

// Diagnostic seated adult, not a physical fixture or owner measurement.
// Median male seated height and shoulder height: US civilian anthropometry
// (NCBI Bookshelf NBK216490 table 6.2); shoulder breadth 465 and
// buttock-knee length 595: Pheasant British adults, median.
// The rounded segment depths and relaxed joint pose are working estimates.
function bathroomSeatedAdultDiagnostic(r){
 const toilet=r.photo_objects.find(q=>q.id===1018&&Number(q.room)===2),extension=r.photo_objects.find(q=>q.id===1020&&Number(q.room)===2),vanity=r.photo_objects.find(q=>q.id===1015&&Number(q.room)===2);
 if(!toilet||!extension||!vanity)return null;
 const seat=toilet.parts[2],lid=toilet.parts[4],cx=seat[0]+seat[3]/2,sz=seat[2]+seat[5],back=lid[1]-15;
 const z0=r.rooms.find(q=>q.id===2).geometry.ceiling.world_z_mm-r.rooms.find(q=>q.id===2).geometry.ceiling.height_mm;
 const profile={stature_mm:1736,sitting_height_mm:906,sitting_shoulder_height_mm:594,shoulder_breadth_mm:465,buttock_knee_length_mm:595,knee_height_mm:543,source_status:'representative_adult_male_median_not_owner_measurement',sources:['https://www.ncbi.nlm.nih.gov/books/NBK216490/','Pheasant British adult anthropometry median']};
 const parts=[],roles=[],ell=(role,x,y,z,w,d,h,color='#527c9c')=>{roles.push(role);parts.push([x-w/2,y-d/2,z-h/2,w,d,h,color,{shape:'ellipsoid'}]);};
 ell('pelvis',cx,back-120,sz+85,360,240,170);
 ell('abdomen',cx,back-135,sz+255,350,260,340);
 ell('chest',cx,back-145,sz+445,410,270,330);
 ell('shoulders',cx,back-150,sz+profile.sitting_shoulder_height_mm,profile.shoulder_breadth_mm,245,145);
 ell('neck',cx,back-155,sz+690,110,110,135);
 ell('head',cx,back-155,sz+791,158,200,230,'#86a6b8');
 for(const sign of [-1,1]){
  const side=sign<0?'left':'right',kx=cx+sign*118,ky=back-profile.buttock_knee_length_mm+65;
  ell(side+'_thigh',kx,(back-115+ky)/2,sz+55,155,back-ky-60,155);
  ell(side+'_knee',kx,ky,z0+profile.knee_height_mm-55,145,145,110);
  ell(side+'_shin',kx,ky-18,z0+245,110,115,390);
  ell(side+'_foot',kx,ky-65,z0+43,110,255,86);
  ell(side+'_upper_arm',cx+sign*192,back-155,sz+420,95,115,310);
  ell(side+'_forearm',cx+sign*182,back-310,sz+240,92,265,90);
  ell(side+'_hand',cx+sign*172,back-455,sz+225,88,120,72);
 }
 // Test the actual ellipsoids against measured countertop slab and local
 // shaft/vanity geometry, not only overlaps between furniture envelopes.
 const shaft=r.walls.find(q=>q.id==='bathroom-window-toilet-shaft'),ring=shaft?.rings?.[0],shaftBox=ring?[Math.min(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),z0,Math.max(...ring.map(p=>p[0]))-Math.min(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[1]))-Math.min(...ring.map(p=>p[1])),r.rooms.find(q=>q.id===2).geometry.ceiling.height_mm]:null;
 const targets=[['countertop_over_toilet',extension.parts[0]],['vanity_body',vanity.parts[0]],['vanity_countertop',vanity.parts[1]],['vanity_countertop',vanity.parts[2]],['vanity_countertop',vanity.parts[3]],['vanity_countertop',vanity.parts[4]],['toilet_tank',toilet.parts[3]],['toilet_upright_lid',toilet.parts[4]],...((r.photo_objects.find(q=>q.id===1031)?.parts||[]).map(p=>['lower_communication_box',p])),...(shaftBox?[['shaft_outer_envelope',shaftBox]]:[])];
 const contacts=[];for(let i=0;i<parts.length;i++){const p=parts[i],c=p.slice(0,3).map((v,j)=>v+p[j+3]/2),h=p.slice(3,6).map(v=>v/2);for(const [target,b] of targets){const dist=c.reduce((sum,v,j)=>{const near=Math.max(b[j],Math.min(v,b[j]+b[j+3]));return sum+((near-v)/h[j])**2},0);if(dist<1-1e-8){contacts.push({body_part:roles[i],target,ellipsoid_intersection:true});p[6]='#d24b32';}}}
 const slab=extension.parts[0],slabFront=slab[1];let needed=0;
 for(let i=0;i<parts.length;i++){const p=parts[i],c=p.slice(0,3).map((v,j)=>v+p[j+3]/2),h=p.slice(3,6).map(v=>v/2),z=Math.max(slab[2],Math.min(c[2],slab[2]+slab[5])),x=Math.max(slab[0],Math.min(c[0],slab[0]+slab[3])),f=1-((z-c[2])/h[2])**2-((x-c[0])/h[0])**2;if(f>0)needed=Math.max(needed,c[1]+h[1]*Math.sqrt(f)-slabFront);}
 const id=190018,preview_bounds=[0,1].map(side=>[0,1,2].map(j=>(side?Math.max:Math.min)(...parts.map(p=>p[j]+(side?p[j+3]:0)))));
 return {id,room:2,name:'Диагностика посадки — взрослый 1736 мм (красное: контакт)',category:'diagnostic',plan_role:'visual_only',visibility_role:'furniture',status:'diagnostic_not_physical_inventory',field_verified:false,parts,part_roles:roles,preview_bounds,profile,diagnostic:{seat_top_world_z_mm:sz,seat_center_x_mm:cx,back_reference_y_mm:back,contacts,estimated_forward_clearance_needed_mm:Math.max(0,Math.ceil(needed)),shaft_check_status:'outer_envelope_conservative',pose_status:'representative_upright_seated_pose_not_owner_body_measurement'}};
}

// Rebuild the existing entry furniture from the owner survey; never certify an inferred internal dimension.
function syncMeasuredEntryCoatRack(db){
 const r=db.records,s=db.survey.photo_surveys.find(q=>q.feature_id==='apartment-entrance-zone')?.existing_furniture_and_lighting?.coat_rack_owner_measurements,o=r.photo_objects.find(q=>q.id===13128);
 if(!s||!o)return;
 const m=s.values,{rear_world_x:x,floor_world_z:z}=s.placement,t=m.divider_thickness,W=m.width,H=m.height,S=m.seat_height,D=m.seat_depth;
 const rightWall=r.walls.find(q=>q.id===s.placement.right_wall_id),wallY=Math.min(...(rightWall?.rings||[]).flat().map(p=>p[1]));
 assert(Number.isFinite(wallY)&&Number.isFinite(m.right_gap_mm),'entry rack measured gap reference');
 const y=wallY-m.right_gap_mm-W,right=m.clear_right_reported,observed=[m.clear_left,m.clear_center,right],observedChain=observed.reduce((a,b)=>a+b,0)+4*t,residual=W-observedChain;
 assert(s.width_reconciliation?.policy==='existing_equal_residual_on_left_and_center','entry rack reconciliation policy');
 const ws=[m.clear_left+residual/2,m.clear_center+residual/2,right],depthOffset=m.divider_depth_from_wall_reported-m.divider_clear_depth_reported,topBottom=H-m.top_thickness,seatBottom=S-m.seat_thickness,boardBottom=topBottom-m.hook_board_height;
 assert(ws.every(v=>Number.isFinite(v)&&v>0)&&depthOffset>=m.back_thickness&&m.seat_side_overhang_mm.every(v=>v===0)&&m.top_shelf_side_overhang_mm.every(v=>v===0),'entry rack working measurement chain');
 const parts=[],roles=[],add=(role,X,Y,Z,d,w,h,c,meta)=>{parts.push([x+X,y+Y,z+Z,d,w,h,c,...(meta?[meta]:[])]);roles.push(role);};
 const white='#eeeae2',back='#995421',board='#a65d25',seat='#a45b25',rib='#a05028';
 const plinth=75,frontThickness=17,ribDepth=9,frontX=D-frontThickness-ribDepth,drawerTop=seatBottom-5;
 add('plinth',0,0,0,D,W,plinth,white);
 add('seat',0,0,seatBottom,D,W,m.seat_thickness,seat);
 add('top_shelf',depthOffset,0,topBottom,m.top_depth,W,m.top_thickness,white);
 let pos=0;
 for(let i=0;i<4;i++){
  add(i===0||i===3?'side':'divider',depthOffset,pos,S,m.divider_clear_depth_reported,t,topBottom-S,white);
  add('lower_carcass_partition',0,pos,plinth,frontX,t,seatBottom-plinth,white);
  if(i===3)break;
  const a=pos+t,w=ws[i];
  add('vertical_grain_back',0,a,S,m.back_thickness,w,topBottom-S,back);
  add('horizontal_grain_hook_board',m.back_thickness,a,boardBottom,m.hook_board_thickness,w,m.hook_board_height,board);
  // Only closed drawer fronts are surveyed visually; internal drawer hardware is not invented.
  add('drawer_front',frontX,a+2,plinth+3,frontThickness,w-4,drawerTop-plinth-3,'#78391f');
  const n=Math.max(1,Math.round((w-10)/21)),pitch=(w-10)/n;
  for(let j=0;j<n;j++)add('rounded_door_rib',frontX+frontThickness-1,a+5+j*pitch,plinth+3,ribDepth+1,Math.min(10,pitch*.68),drawerTop-plinth-3,rib,{shape:'cylinder',axis:'z'});
  const hz=boardBottom+45,f=m.back_thickness+m.hook_board_thickness;
  for(let j=1;j<=3;j++){
   const cy=a+w*j/4;
   add('hook_mount',f,cy-7,hz-9,3,14,54,'#a5a29d');
   add('upper_hook',f,cy-6,hz+25,64,12,126,'#a09a94',{shape:'tube_path',radius_mm:4.5,points:[[.08,.5,.05],[.23,.5,.27],[.44,.5,.53],[.68,.5,.77],[.90,.5,.94]]});
   add('lower_hook',f,cy-6,hz-24,43,12,58,'#a09a94',{shape:'tube_path',radius_mm:4.5,points:[[.09,.5,.82],[.29,.5,.38],[.49,.5,.12],[.73,.5,.12],[.89,.5,.43]]});
  }
  pos+=t+w;
 }
 o.parts=parts;o.part_roles=roles;o.preview_bounds=[[x,y,z],[x+D,y+W,z+H]];
 o.plan_rings=[[[x,y],[x+D,y],[x+D,y+W],[x,y+W],[x,y]]];
 o.actual_dimensions_mm=[D,W,H];o.working_dimensions_mm=[W,D,H];
 o.owner_measurements_mm={width:W,depth:D,overall_height:H,seat_height:S,top_thickness:m.top_thickness,seat_thickness:m.seat_thickness,divider_thickness:t,hook_board_height:m.hook_board_height,hook_board_thickness:m.hook_board_thickness,back_thickness:m.back_thickness,left_section_clear_width:m.clear_left,center_section_clear_width:m.clear_center,right_section_clear_width:right,top_shelf_depth:m.top_depth,divider_depth_from_back:m.divider_depth_from_wall_reported,right_wall_gap:m.right_gap_mm,seat_side_overhang_left:m.seat_side_overhang_mm[0],seat_side_overhang_right:m.seat_side_overhang_mm[1],top_shelf_side_overhang_left:m.top_shelf_side_overhang_mm[0],top_shelf_side_overhang_right:m.top_shelf_side_overhang_mm[1]};
 o.working_dimensions_status='owner_confirmed_envelope_partition_thickness_working_section_chain_closed';
 o.geometry_status='owner_measured_envelope_partition_thickness_no_overhang_working_sections_reconciled';
 o.actual_coordinates_mm=null;o.placement_status='owner_measured_relative_gap_applied_to_working_wall_anchor';
 o.placement_reference={source_status:'owner_measured_relative_gap_2026-12-16',right_wall_id:s.placement.right_wall_id,right_wall_working_y_mm:wallY,right_gap_mm:m.right_gap_mm,absolute_anchor_status:'provisional_archive_geometry'};
 o.anchor='Rear contact retained; relative right gap derived from owner observation and working finished wall; absolute datum provisional.';
 o.photo_detail_profile={...o.photo_detail_profile,status:'owner_measured_envelope_detail_partial',hook_counts_by_local_y:[3,3,3],left_section_count_status:'owner_confirmed',working_upper_board_height_mm:m.hook_board_height,working_upper_board_projection_mm:m.hook_board_thickness};
 o.section_layout={clear_widths_mm:ws,right_width_reported_mm:right,right_width_status:'owner_measured_2026-12-16',assumption:'Existing equal allocation of observation residual to left and center, not remeasured; preserve right section and envelope.',depth_rear_offset_mm:depthOffset,depth_offset_status:'working_interpretation_not_confirmed',prior_right_width_reported_mm:s.superseded_observation_2026_12_16.values.clear_right_reported,prior_right_width_working_mm:s.superseded_observation_2026_12_16.values.width-4*s.superseded_observation_2026_12_16.values.divider_thickness-s.superseded_observation_2026_12_16.values.clear_left-s.superseded_observation_2026_12_16.values.clear_center,width_chain_mm:ws.reduce((a,b)=>a+b,0)+4*t,width_chain_residual_mm:W-ws.reduce((a,b)=>a+b,0)-4*t,width_chain_status:'working_geometry_closed_owner_observation_residual_retained',working_overhang_mm:[0,0],working_overhang_status:'owner_confirmed_2026-12-16',owner_seat_overhang_mm:m.seat_side_overhang_mm.slice(),owner_top_shelf_overhang_mm:m.top_shelf_side_overhang_mm.slice(),working_partition_thickness_mm:[t,t,t,t],working_partition_thickness_status:'owner_confirmed_2026-12-16',working_chain_mm:ws.reduce((a,b)=>a+b,0)+4*t,owner_measured_clear_widths_mm:observed,working_clear_widths_mm:ws.slice(),working_clear_widths_status:'calculated_reconciliation_not_remeasured',owner_observation_chain_mm:observedChain,owner_observation_residual_mm:residual,working_minus_observed_clear_widths_mm:ws.map((v,i)=>v-observed[i])};
 o.drawer_type=m.drawer_type;o.drawer_geometry_status='closed_fronts_only_internal_hardware_unmeasured';
}


// Room 6: confirmed module and finished height; material preview only.
// Subdivide the actual render triangles, never add a coplanar finish mesh
// or modify structural wall/floor faces. Grid origin and color are provisional.
function syncShowerMeasuredFinish(db){
 const r=db.records,room=r.rooms.find(q=>q.id===6),m=room?.measurement;
 if(m?.finished_ceiling_mm==null)return;
 const floor=r.architecture.find(q=>q.id==='face-'+room.geometry.floor_id);
 const west=r.architecture.find(q=>q.id==='face-3437686');
 assert(floor?.triangles.length&&west?.triangles.length,'shower floor and inner west face');
 const z=floor.triangles[0][0][2],h=m.finished_ceiling_mm,Z=z+h;
 assert(h>0&&floor.triangles.flat().every(p=>Math.abs(p[2]-z)<1e-6),'shower finished floor datum');
 const x=west.triangles[0][0][0],id='ceiling-room-6';
 const clip=(poly,axis,val,sign)=>{
  const out=[];for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length],da=sign*(a[axis]-val),db=sign*(b[axis]-val);
   if(da>=0)out.push(a);
   if((da>=0)!==(db>=0)){const t=da/(da-db);out.push(a.map((v,j)=>v+(b[j]-v)*t));}
  }return out;
 };
 const fan=(poly,axes)=>{const out=[];for(let i=1;i+1<poly.length;i++){const [a,b,c]=[poly[0],poly[i],poly[i+1]], [u,v]=axes;
  if(Math.abs((b[u]-a[u])*(c[v]-a[v])-(b[v]-a[v])*(c[u]-a[u]))>1e-7)out.push([a,b,c]);}return out;};
 // The doorway recess belongs to the floor, not the ceiling above the door.
 const ceiling=floor.triangles.flatMap(t=>fan(clip(t,0,x,1),[0,1]).map(t=>t.map(p=>[p[0],p[1],Z])));
 r.architecture=r.architecture.filter(q=>q.id!==id);
 r.architecture.push({id,room_id:6,kind:'ceiling',source_status:'owner_measured_height_archive_plan_extent',material:'gypsum_board',color:room.ceiling_construction.preview_color_rgba??[241,240,236,255],triangles:ceiling,field_verified:false,source_refs:[floor.id,west.id,...(room.ceiling_construction.source_refs??[])]});
 room.ceiling_actual_mm=h;room.ceiling_construction.actual_finished_height_mm=h;
 room.geometry.ceiling={height_mm:h,actual_height_mm:h,world_z_mm:Z,area_m2:ceiling.reduce((n,t)=>n+area(t)/1e6,0),source_status:'owner_measured_height_archive_plan_extent',construction_type:'lowered_gypsum_board',layout_verified:false};
 room.geometry.ceiling_plane_z_mm=Z;
 // Photo 01 shows two circular recessed spots, not the suspended archive
 // rail. Keep the source asset, suppress its outdated active representation.
 const profile=room.ceiling_construction.photo_preview_luminaires;
 if(profile){
  const archive=r.objects.find(q=>q.id===profile.superseded_archive_id);
  assert(archive?.category==='lighting','Shower archive lighting identity');
  archive.current_model=false;archive.source_status='superseded_photo_representation';archive.render_suppressed_by=profile.id;
  db.meta.skip_asset_ids=[...new Set([...db.meta.skip_asset_ids,archive.id])];
  r.architecture=r.architecture.filter(q=>!q.id.startsWith('shower-recessed-light-'));
  const R=profile.working_outer_diameter_mm/2,L=profile.working_lens_diameter_mm/2,T=profile.working_trim_projection_mm,D=profile.working_lens_recess_mm,N=48;
  assert(R>L&&L>0&&T>0&&D>=0&&profile.fixtures.length===(profile.actual_count??profile.observed_count_minimum),'Shower visible recessed fixture profile');
  const limits=[ext(ceiling.flat(),0),ext(ceiling.flat(),1)];
  // Recover the exact boundary of the clipped floor mesh. Do not use rounded
  // drawing rings or a bounding rectangle: either would change coverage.
  // Shared triangle edges cancel; the remaining edges must form closed loops.
  const boundaryLoops=triangles=>{
   const edges=new Map(),vertices=new Map(),adj=new Map(),key=p=>JSON.stringify(p),edge=(a,b)=>JSON.stringify([a,b].sort());
   for(const t of triangles)for(let i=0;i<3;i++){
    const p=t[i],q=t[(i+1)%3],a=key(p),b=key(q),k=edge(a,b);
    assert(a!==b,'Zero-length shower ceiling boundary edge');
    vertices.set(a,p);vertices.set(b,q);
    const e=edges.get(k)||{a,b,count:0};e.count++;
    assert(e.count<=2,'Nonmanifold shower ceiling mesh edge');edges.set(k,e);
   }
   const unused=new Set();
   for(const [k,e] of edges){if(e.count!==1)continue;unused.add(k);
    for(const [a,b] of [[e.a,e.b],[e.b,e.a]]){if(!adj.has(a))adj.set(a,[]);adj.get(a).push(b);}
   }
   assert(unused.size>0&&[...adj.values()].every(q=>q.length===2),'Open shower ceiling boundary');
   const rings=[];
   while(unused.size){
    const e=edges.get(unused.values().next().value),start=e.a,ring=[vertices.get(start)];
    let a=start,b=e.b;
    while(true){
     assert(unused.delete(edge(a,b)),'Repeated shower ceiling boundary edge');
     if(b===start)break;
     ring.push(vertices.get(b));const next=adj.get(b).find(q=>q!==a);a=b;b=next;
    }
    assert(ring.length>=3,'Invalid shower ceiling boundary loop');rings.push(ring);
   }
   return rings;
  };
  const perimeter=boundaryLoops(ceiling);
  const circle=(cx,cy,r,z)=>Array.from({length:N},(_,i)=>[cx+r*Math.cos(i*2*Math.PI/N),cy+r*Math.sin(i*2*Math.PI/N),z]);
  const ringArea=radius=>N*radius*radius*Math.sin(2*Math.PI/N)/2;
  const fixtures=[],holes=[];
  for(const f of profile.fixtures){
   const [cx,cy]=f.working_fraction_xy.map((v,k)=>mix(limits[k][0],limits[k][1],v));
   assert([cx,cy].every((v,k)=>v-R>limits[k][0]&&v+R<limits[k][1]),'Shower spot must remain in ceiling');
   assert(fixtures.every(q=>Math.hypot(cx-q.working_center_xy_mm[0],cy-q.working_center_xy_mm[1])>2*R),'Shower spots must not overlap');
   const hole=circle(cx,cy,R,Z);
   holes.push(hole);
   const outer=circle(cx,cy,R,Z-T),inner=circle(cx,cy,L,Z-T),lens=circle(cx,cy,L,Z+D),trim=[],glass=[];
   for(let i=0;i<N;i++){const j=(i+1)%N;
    trim.push([outer[i],inner[i],inner[j]],[outer[i],inner[j],outer[j]],[outer[i],outer[j],hole[j]],[outer[i],hole[j],hole[i]],[inner[i],lens[i],lens[j]],[inner[i],lens[j],inner[j]]);
    glass.push([[cx,cy,Z+D],lens[j],lens[i]]);
   }
   const add=(suffix,triangles,color,material_id)=>r.architecture.push({id:f.id+'-'+suffix,room_id:6,kind:'lighting',source_status:profile.source_status,source_refs:f.source_refs,material_id,color,triangles,field_verified:false,render_only:true});
   add('trim',trim,[210,208,200,255],'shower-recessed-metal-preview');add('lens',glass,[250,244,226,255],'shower-recessed-lens-preview');
   fixtures.push({id:f.id,source_refs:f.source_refs,source_status:profile.source_status,actual_center_mm:f.actual_center_mm,actual_outer_diameter_mm:profile.outer_diameter_mm,working_center_xy_mm:[cx,cy],working_outer_diameter_mm:2*R,working_lens_diameter_mm:2*L,ceiling_z_mm:Z,visible_bounds_z_mm:[Z-T,Z+D],aperture_ring:hole.map(v=>v.slice(0,2)),surface_ids:[f.id+'-trim',f.id+'-lens'],field_verified:false});
  }
  // Triangulate the outer boundary and all apertures together. Repeated
  // half-plane subtraction of already triangulated fragments made tiny
  // positive-area cells which the common render filter removed.
  const visible=triangulateFace([...perimeter,...holes],[0,0,-1]);
  const net=visible.reduce((n,t)=>n+area(t),0),gross=ceiling.reduce((n,t)=>n+area(t),0);
  assert(Math.abs(gross-net-fixtures.length*ringArea(R))<.01,'Shower ceiling aperture area must be exact');
  const ceilingSurface=r.architecture.find(q=>q.id===id);
  ceilingSurface.triangles=visible;
  // Register each physical cutout on the same surface consumed by the shared
  // final-room area audit. Derive from the exact polygon already subtracted;
  // this is working geometry, not an owner-measured cutout diameter.
  ceilingSurface.openings=fixtures.map((f,i)=>({id:f.id+'-aperture',kind:'recessed_luminaire_aperture',center_mm:[...f.working_center_xy_mm,Z],diameter_mm:2*R,ring_mm:holes[i].map(p=>p.slice()),area_mm2:ringArea(R),source_refs:f.source_refs,source_status:profile.source_status,field_verified:false}));
  Object.assign(room.geometry.ceiling,{gross_area_m2:gross/1e6,visible_gypsum_area_m2:net/1e6,preview_apertures_area_mm2:gross-net,luminaire_layout:{source_id:profile.id,actual_count:profile.actual_count,observed_count_minimum:profile.observed_count_minimum,fixtures,owner_observation:room.ceiling_construction.owner_lighting_observation??null,field_verified:false,lighting_simulated:false}});
 }

 const wall=r.wall_finishes.find(f=>f.id==='shower-wall-tile'),ff=r.floor_finishes.find(f=>f.id==='shower-floor-tile');
 for(const [f,s] of [[wall,m.wall_tile],[ff,m.floor_tile]]){
  Object.assign(f,{tile_width_mm:s.width_mm,tile_height_mm:s.height_mm,grout_mm:s.grout_mm,actual_tile_width_mm:s.width_mm,actual_tile_height_mm:s.height_mm,actual_grout_mm:s.grout_mm,pitch_mm:[s.width_mm+s.grout_mm,s.height_mm+s.grout_mm]});
  assert(s.width_mm>0&&s.height_mm>0&&s.grout_mm>0,'shower tile module');
 }
 const origin=room.geometry.bounds.slice(0,2);
 // Exact partition into ceramic and grout bands on the source plane.
 const partition=(tri,axes,offset,f)=>{
  const [u,v]=axes,step=[f.tile_width_mm+f.grout_mm,f.tile_height_mm+f.grout_mm],size=[f.tile_width_mm,f.tile_height_mm],out=[];
  const bands=(axis,k)=>{const lo=Math.min(...tri.map(p=>p[axis])),hi=Math.max(...tri.map(p=>p[axis])),p=step[k],o=offset[k],b=[];
   for(let i=Math.floor((lo-o)/p);o+i*p<hi;i++){const a=o+i*p,mid=a+size[k];b.push([a,mid,false,i],[mid,a+p,true,i]);}return b;};
  for(const a of bands(u,0))for(const b of bands(v,1)){
   let poly=clip(tri,u,a[0],1);poly=clip(poly,u,a[1],-1);poly=clip(poly,v,b[0],1);poly=clip(poly,v,b[1],-1);
   for(const t of fan(poly,axes))out.push({pts:t,grout:a[2]||b[2],tile_index:[a[3],b[3]]});
  }return out;
 };

 // SH-04/05: derive room-facing elevations from the physical wall mesh,
 // not from the height or extent of unrelated archive wall groups.
 const qbounds=bounds(ceiling.flat()),specs=[
  {face:3437686,side:'entry',name:'Стена с дверью',axis:1,direction:1,span:[qbounds[1],qbounds[3]]},
  {face:3437713,side:'vanity',name:'Стена с раковинами',axis:0,direction:-1,span:[qbounds[0],qbounds[2]]},
  {face:3439179,side:'shower_toilet',name:'Стена душевой кабины и унитаза',axis:1,direction:-1,span:[qbounds[1],qbounds[3]]},
  {face:3439704,side:'laundry',name:'Стена стиральной машины',axis:0,direction:1,span:[qbounds[0],qbounds[2]]}
 ];
 const elevationPrefix='shower-elevation-',emap=db.meta.engineering.face_to_wall;
 const status='derived_from_clipped_archived_room_faces_not_field_verified';
 r.elevations=r.elevations.filter(e=>!String(e.id).startsWith(elevationPrefix));
 const rect=(u,U,v,V)=>[[u,v],[U,v],[U,V],[u,V],[u,v]];
 const a2=t=>Math.abs((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]))/2;
 const unique=arr=>arr.sort((a,b)=>a-b).filter((v,i)=>!i||v-arr[i-1]>1e-7);
 const elevationAudit=[];
 for(const s of specs){
  const face=r.architecture.find(a=>a.id==='face-'+s.face),[lo,hi]=s.span,W=hi-lo;
  assert(face?.triangles.length&&W>0,'shower elevation source '+s.face);
  const u=p=>s.direction===1?p[s.axis]-lo:hi-p[s.axis], projected=[];
  for(const t of face.triangles){
   let p=clip(clip(t,2,z,1),2,Z,-1);
   p=clip(clip(p,s.axis,lo,1),s.axis,hi,-1);
   for(const v of fan(p,[s.axis,2]))projected.push(v.map(p=>[u(p),p[2]-z]));
  }
  // Orthogonal source faces: partition by source vertices. Never cover
  // a missing region or accept overlapping/partially filled cells silently.
  const sourcePoints=face.triangles.flat();
  const us=unique([0,W,...sourcePoints.map(u).filter(v=>v>0&&v<W)]);
  const vs=unique([0,h,...sourcePoints.map(p=>p[2]-z).filter(v=>v>0&&v<h)]);
  const rows=[],uncovered=[];
  for(let j=0;j+1<vs.length;j++){
   const v=vs[j],V=vs[j+1];let active=null;
   for(let i=0;i+1<us.length;i++){
    const u0=us[i],U=us[i+1],A=(U-u0)*(V-v);let sum=0;
    for(const t of projected){
     let p=clip(clip(clip(clip(t,0,u0,1),0,U,-1),1,v,1),1,V,-1);
     for(const tri of fan(p,[0,1]))sum+=a2(tri);
    }
    const filled=Math.abs(sum-A)<.02,empty=sum<.02;
    assert(filled||empty,'nonrectangular or overlapping shower elevation cell '+s.face+' '+sum+'/'+A);
    if(filled){if(active)active[1]=U;else active=[u0,U,v,V];}
    else {if(active){rows.push(active);active=null;}uncovered.push([u0,U,v,V]);}
   }
   if(active)rows.push(active);
  }
  const merged=[];
  for(const row of rows){const prev=merged.find(q=>q[0]===row[0]&&q[1]===row[1]&&q[3]===row[2]);if(prev)prev[3]=row[3];else merged.push(row.slice());}
  const wallArea=projected.reduce((n,t)=>n+a2(t),0),drawnArea=merged.reduce((n,[u,U,v,V])=>n+(U-u)*(V-v),0);
  assert(Math.abs(wallArea-drawnArea)<.1,'shower elevation projected source area '+s.face);
  const details=merged.map(([u,U,v,V])=>({kind:'wall',ring:rect(u,U,v,V),status,source_refs:[face.id]})),eid=elevationPrefix+s.side;
  const opening=s.side==='entry'?room.geometry.openings?.find(q=>q.id==='shower-entry'):null,b=opening?.working_opening_bounds_mm;
  const op=b?{kind:'door',entity_id:opening.id,start_mm:b[1]-lo,end_mm:b[4]-lo,bottom_mm:0,top_mm:b[5]-z,source_status:'working_archive_not_measured',field_verified:false}:null;
  if(op)details.push({kind:'door',ring:rect(op.start_mm,op.end_mm,op.bottom_mm,op.top_mm),status:op.source_status,source_refs:opening.source_refs});
  r.elevations.push({id:eid,geometry:{room_id:6,side:s.side,name:s.name,faces:[s.face],rings:details.map(d=>[d.ring]),details,object_details:[],width:W,height:h,opening:op,source_status:status,field_verified:false,projection:{world_axis:s.axis,direction:s.direction,span_mm:s.span,floor_z_mm:z,ceiling_z_mm:Z,source_refs:[face.id]},tile_grid:{pitch_mm:[m.wall_tile.width_mm+m.wall_tile.grout_mm,m.wall_tile.height_mm+m.wall_tile.grout_mm],layout_verified:false},uncovered_regions:uncovered.map(([u,U,v,V])=>({ring:rect(u,U,v,V),source_status:'source_face_absent_physical_reason_not_verified'}))},measurements:[['Длина стены',Math.round(W*1000)/1000,'расчёт по рабочим граням, не обмер'],['Чистовая высота',h,'обмер владельца'],...(op?[['Ширина архивного выреза',op.end_mm-op.start_mm,'расчёт, не чистый проход'],['Высота архивного выреза',op.top_mm,'расчёт, не обмер']]:[])]});
  emap[String(s.face)]=eid;
  elevationAudit.push({id:eid,source_id:face.id,width_mm:W,height_mm:h,source_wall_area_mm2:wallArea,drawn_wall_area_mm2:drawnArea,uncovered_area_mm2:W*h-wallArea,opening:op,field_verified:false});
 }
 room.geometry.shower_elevation_audit=elevationAudit;
 room.geometry.ceiling.plan_extent_status='working_room_inner_faces_exclude_archived_door_recess';
 room.geometry.ceiling.door_recess_excluded_area_m2=room.geometry.area_m2-room.geometry.ceiling.area_m2;
 // SH-Q01: measurements are independent of working wall placement.
 // Compare the actual room-facing planes, excluding the entrance recess.
 const observations=m.contour_observations;
 if(observations){
  const plane=(id,axis)=>{
   const pts=r.architecture.find(q=>q.id===id)?.triangles.flat()??[];
   assert(pts.length>0&&pts.every(p=>Math.abs(p[axis]-pts[0][axis])<.001),'SH-Q01 planar reference '+id);
   return pts[0][axis];
  };
  const make=(key,refs,axis,target)=>{
   const planes=refs.map(id=>plane(id,axis)),actual=Math.abs(planes[1]-planes[0]);
   assert(Number.isFinite(target)&&target>0,'SH-Q01 positive measured '+key);
   return {id:'shower-clear-'+key,source_refs:refs,planes_mm:planes,actual_mm:actual,observed_mm:target,residual_mm:actual-target,field_verified:Math.abs(actual-target)<=db.meta.consistency_policy.linear_tolerance_mm};
  };
  const length=make('length',observations.length_reference,0,observations.length_mm),width=make('width',observations.width_reference,1,observations.width_mm);
  room.geometry.shower_contour_audit={source_id:observations.id,length,width,rectangular_target_area_m2:observations.length_mm*observations.width_mm/1e6,working_inner_area_m2:room.geometry.ceiling.area_m2,door:{observed_mm:observations.clear_door_mm,raw_input:observations.raw_door_input,status:observations.door_input_status,physical_passage:room.geometry.openings?.find(q=>q.id==='shower-entry')?.clear_passage??null},absolute_plane_placement_status:observations.absolute_plane_placement_status,field_verified:false};
 }

 // SH-Q02: D is wall-plane to wall-plane; E/F end at OUTER casing edges.
 // Determine physical side by world X, not inherited room/hall labels.
 const entry=m.entry_observations;
 if(entry){
  const facePlane=(id,axis)=>{
   const pts=r.architecture.find(q=>q.id===id)?.triangles.flat()??[];
   assert(pts.length>0&&pts.every(p=>Math.abs(p[axis]-pts[0][axis])<.001),'SH-Q02 planar reference '+id);
   return pts[0][axis];
  };
  const planes=entry.depth_reference.map(id=>facePlane(id,0));
  const parts=r.architecture.filter(q=>q.id.startsWith('shower-entry-shared-frame-trim-')&&q.id.endsWith('-right-edges')).map(q=>({id:q.id,pts:q.triangles.flat()})).sort((a,b)=>Math.max(...a.pts.map(p=>p[0]))-Math.max(...b.pts.map(p=>p[0])));
  assert(parts.length===2&&Math.max(...parts[0].pts.map(p=>p[0]))<=planes[0]+.001&&Math.min(...parts[1].pts.map(p=>p[0]))>=planes[1]-.001,'SH-Q02 physical casing sides');
  const casing=parts.map(q=>Math.max(...q.pts.map(p=>p[1])));
  const corners=[facePlane(entry.corridor_corner_reference,1),facePlane(entry.room_corner_reference,1)];
  const row=(id,actual,observed,refs,points)=>({id,actual_mm:actual,observed_mm:observed,residual_mm:actual-observed,source_refs:refs,points_xy_mm:points,field_verified:Math.abs(actual-observed)<=db.meta.consistency_policy.linear_tolerance_mm});
  room.geometry.shower_entry_observation_audit={
   source_id:entry.id,placement_status:entry.placement_status,
   depth:row('shower-entry-depth',planes[1]-planes[0],entry.depth_mm,entry.depth_reference,planes.map(x=>[x,(casing[0]+casing[1])/2])),
   room_offset:row('shower-room-corner-to-casing',corners[1]-casing[1],entry.room_corner_to_outer_casing_mm,[entry.room_corner_reference,parts[1].id],[[planes[1],corners[1]],[planes[1],casing[1]]]),
   corridor_offset:row('shower-corridor-corner-to-casing',corners[0]-casing[0],entry.corridor_corner_to_outer_casing_mm,[entry.corridor_corner_reference,parts[0].id],[[planes[0],corners[0]],[planes[0],casing[0]]]),
   field_verified:false
  };
  // SH-Q04: actual entrance-to-shower casing gap, using the existing owner measurement.
  const entrance=r.rooms.find(q=>q.id===3)?.measurement?.upper_entrance_recess?.entry_door?.owner_survey;
  if(entrance?.entry_trim_to_shower_trim_mm!=null){
   const object=r.photo_objects.find(q=>q.id===13125),front=object?.parts?.[1];
   assert(front?.length>=6&&object.door_profile_part_groups.fixed_indices.includes(1),'SH-Q04 entrance casing source');
   const left=r.architecture.filter(q=>q.id.startsWith('shower-entry-shared-frame-trim-')&&q.id.endsWith('-left-edges')).map(q=>({id:q.id,pts:q.triangles.flat()})).sort((a,b)=>Math.max(...a.pts.map(p=>p[0]))-Math.max(...b.pts.map(p=>p[0])));
   assert(left.length===2&&Math.max(...left[0].pts.map(p=>p[0]))<=planes[0]+.001,'SH-Q04 corridor casing source');
   const from=front[1]+front[4],to=Math.min(...left[0].pts.map(p=>p[1])),span=casing[0]-to,target=entrance.entry_trim_to_shower_trim_mm;
   const j=m.junction_observations,conditionalLow=from+target,conditionalHigh=conditionalLow+(j?.corridor_outer_casing_span_mm??span);
   room.geometry.shower_entry_observation_audit.entrance_gap={id:'shower-entrance-casing-gap',source_refs:['photo-object-13125:part:1',left[0].id],actual_mm:to-from,observed_mm:target,residual_mm:to-from-target,working_outer_casing_span_mm:span,working_casing_span_status:j?'compared_with_owner_measurement':'not_owner_measured',conditional_outer_casing_y_mm:[conditionalLow,conditionalHigh],conditional_corridor_corner_y_mm:conditionalHigh+entry.corridor_corner_to_outer_casing_mm,conditional_room_corner_y_mm:null,conditional_status:j?'relative_to_working_entrance_casing; wet_side_alignment_unmeasured':'relative_to_working_entrance_casing_and_unmeasured_shower_outer_span_assumes_aligned_casings',field_verified:Math.abs(to-from-target)<=db.meta.consistency_policy.linear_tolerance_mm};
  }
  const junction=m.junction_observations;
  if(junction){
   const gap=room.geometry.shower_entry_observation_audit.entrance_gap,west=facePlane(junction.corridor_width_reference[0],0),east=facePlane(junction.corridor_width_reference[1],0),y=gap.conditional_outer_casing_y_mm[0]-10;
   const low=casing[0]-gap.working_outer_casing_span_mm,high=casing[0];
   room.geometry.shower_entry_observation_audit.junction={source_id:junction.id,corridor_width:row('shower-corridor-clear-width',east-west,junction.corridor_clear_width_mm,junction.corridor_width_reference,[[west,y],[east,y]]),outer_casing_span:row('shower-corridor-outer-casing-span',high-low,junction.corridor_outer_casing_span_mm,[gap.source_refs[1],parts[0].id],[[east,low],[east,high]]),target_inner_casing_span_mm:junction.corridor_outer_casing_span_mm-2*m.casing_observations.corridor_casing_width_mm,conditional_corridor_wall_x_mm:west+junction.corridor_clear_width_mm,conditional_wet_wall_x_mm:west+junction.corridor_clear_width_mm+entry.depth_mm,conditional_opposite_wall_x_mm:west+junction.corridor_clear_width_mm+entry.depth_mm+m.contour_observations.length_mm,field_verified:false};
  }
  const cw=m.casing_observations;
  if(cw){
   const spans=parts.map(q=>[Math.min(...q.pts.map(p=>p[1])),Math.max(...q.pts.map(p=>p[1]))]);
   const wanted=[cw.corridor_casing_width_mm,cw.room_casing_width_mm];
   const offsets=[entry.corridor_corner_to_outer_casing_mm,entry.room_corner_to_outer_casing_mm];
   room.geometry.shower_entry_observation_audit.casing_widths=parts.map((q,i)=>row(i?'shower-room-casing-width':'shower-corridor-casing-width',spans[i][1]-spans[i][0],wanted[i],[q.id],spans[i].map(y=>[planes[i],y])));
   // SH-Q05: measure from both outer casing edges to the same physical stop.
   const stopId='local-door-rebate-shower-entry-jamb-right-edges',stop=r.architecture.find(q=>q.id===stopId);
   if(stop?.triangles.length){
    const edge=Math.min(...stop.triangles.flat().map(p=>p[1]));
    const wetLeft=r.architecture.filter(q=>q.id.startsWith('shower-entry-shared-frame-trim-')&&q.id.endsWith('-left-edges')).map(q=>({id:q.id,pts:q.triangles.flat()})).sort((a,b)=>Math.max(...a.pts.map(p=>p[0]))-Math.max(...b.pts.map(p=>p[0])))[1];
    assert(wetLeft?.pts.length&&Math.min(...wetLeft.pts.map(p=>p[0]))>=planes[1]-.001,'SH-Q05 wet-side left casing');
    const low=Math.min(...wetLeft.pts.map(p=>p[1])),obs=m.casing_to_passage_observations;
    const measure=(id,actual,target,refs,points)=>({id,actual_mm:actual,observed_mm:target??null,residual_mm:target==null?null:actual-target,source_refs:refs,points_xy_mm:points,field_verified:target!=null&&Math.abs(actual-target)<=db.meta.consistency_policy.linear_tolerance_mm});
    const K=measure('shower-corridor-casing-to-passage',casing[0]-edge,obs?.corridor_outer_to_clear_edge_mm,[parts[0].id,stopId],[[planes[0],edge],[planes[0],casing[0]]]);
    const L=measure('shower-room-casing-to-passage',casing[1]-edge,obs?.room_outer_to_clear_edge_mm,[parts[1].id,stopId],[[planes[1],edge],[planes[1],casing[1]]]);
    const M=measure('shower-room-outer-casing-span',casing[1]-low,obs?.room_outer_casing_span_mm,[wetLeft.id,parts[1].id],[[planes[1],low],[planes[1],casing[1]]]);
    const gap=room.geometry.shower_entry_observation_audit.entrance_gap;
    const targetShift=K.observed_mm!=null&&L.observed_mm!=null?L.observed_mm-K.observed_mm:null;
    if(gap&&targetShift!=null){
     gap.conditional_room_corner_y_mm=gap.conditional_outer_casing_y_mm[1]+targetShift+entry.room_corner_to_outer_casing_mm;
     gap.conditional_status='relative_to_working_entrance_casing; wet_side_alignment_from_SH-Q05';
    }
    // Independent dimension chain anchored to the outer corridor casing, not to an archive stop.
    const C=m.contour_observations?.clear_door_mm,J=m.junction_observations?.corridor_outer_casing_span_mm;
    let targetProfile=null;
    if(gap&&[C,J,K.observed_mm,L.observed_mm,M.observed_mm].every(Number.isFinite)){
     const high=gap.conditional_outer_casing_y_mm[1],clearHigh=high-K.observed_mm,clearLow=clearHigh-C,wetHigh=high+targetShift;
     const jamb=r.architecture.find(q=>q.id==='shower-entry-shared-frame-jamb-right-edges'),jambInner=Math.min(...jamb.triangles.flat().map(p=>p[1]));
     targetProfile={reference:'relative_to_working_entrance_casing_not_absolute',corridor_outer_mm:[high-J,high],wet_outer_mm:[wetHigh-M.observed_mm,wetHigh],clear_mm:[clearLow,clearHigh],corridor_other_side_outer_to_clear_mm:J-K.observed_mm-C,wet_other_side_outer_to_clear_mm:M.observed_mm-L.observed_mm-C,required_clear_edge_shift_mm:clearHigh-edge,working_high_jamb_inner_mm:jambInner,target_edge_beyond_working_jamb_inner_mm:clearHigh-jambInner,field_verified:false};
    }
    // SH-Q06 describes different depth sections of the same high-Y jamb.
    // Do not add the two projections or force them into the symmetric archive stop.
    const fp=m.frame_profile_observations;
    if(fp){
     const f=r.plan_features.find(q=>q.entity_id==='shower-entry'&&q.kind==='door_opening_symbol'),jambs=f.frame_section_source_ids.map(id=>r.architecture.find(q=>q.id===id)).sort((a,b)=>ext(a.triangles.flat(),1)[0]-ext(b.triangles.flat(),1)[0]);
     const span=ext(jambs[1].triangles.flat(),1)[0]-ext(jambs[0].triangles.flat(),1)[1];
     const projection=ext(jambs[1].triangles.flat(),1)[0]-edge;
     room.geometry.shower_entry_observation_audit.frame_depth_profile={source_id:fp.id,wet_main_span:{observed_mm:fp.wet_main_jamb_clear_span_mm,working_mm:span,residual_mm:span-fp.wet_main_jamb_clear_span_mm},corridor_main_span_observed_mm:fp.corridor_main_jamb_clear_span_mm,high_y_projection_observed_mm:{wet:fp.high_y_wet_rebate_projection_mm,corridor:fp.high_y_corridor_rebate_projection_mm},working_single_stop_projection_mm:projection,opposite_projection_observed_mm:fp.opposite_jamb_rebate_projection_mm,opposite_depth_projections_observed_mm:{wet:fp.opposite_wet_rebate_projection_mm??null,corridor:fp.opposite_corridor_rebate_projection_mm??null},owner_depth_reference_audit:fp.depth_observations?{source_id:fp.depth_observations.id,depth_from_casing_plane_mm:{...fp.depth_observations.depth_from_casing_plane_mm},reference_side:fp.depth_observations.reference_side,rebate_width_including_seal_mm:fp.depth_observations.rebate_width_including_seal_mm??null,rebate_contact_side:fp.depth_observations.rebate_contact_side??null,seal_thickness_mm:fp.depth_observations.seal_thickness_mm??null,field_verified:false}:null,owner_section_clearance_audit:(()=>{
      const sections=[['wet',fp.wet_main_jamb_clear_span_mm,fp.high_y_wet_rebate_projection_mm,fp.opposite_wet_rebate_projection_mm],['corridor',fp.corridor_main_jamb_clear_span_mm,fp.high_y_corridor_rebate_projection_mm,fp.opposite_corridor_rebate_projection_mm]].map(([side,main,right,left])=>({side,main_span_mm:main,right_projection_mm:right,left_projection_mm:left,calculated_clear_mm:[main,right,left].every(Number.isFinite)?main-right-left:null}));
      const known=sections.every(q=>Number.isFinite(q.calculated_clear_mm)),minimum=known?Math.min(...sections.map(q=>q.calculated_clear_mm)):null,target=m.contour_observations.clear_door_mm;
      return {sections,calculated_two_section_minimum_mm:minimum,owner_minimum_passage_mm:target,residual_mm:minimum===null?null:minimum-target,source_status:'calculated_from_owner_observations_not_physical_mesh',field_verified:false};
     })(),owner_seal_clearance_audit:fp.clearance_observations?(()=>{const o=fp.clearance_observations,base=fp.corridor_main_jamb_clear_span_mm-fp.high_y_corridor_rebate_projection_mm-fp.opposite_corridor_rebate_projection_mm,target=m.contour_observations.clear_door_mm;return {source_id:o.id,limiting_section:o.limiting_section,limiting_edges:o.limiting_edges,seal_contact_side:o.seal_contact_side,seal_on_wet_side:o.seal_on_wet_side,corridor_calculated_clear_mm:base,owner_seal_clear_mm:target,unexplained_clearance_residual_mm:base-target,seal_mount_face:o.owner_profile_correction?.seal_mount_face??null,seal_primary_compression_axis:o.owner_profile_correction?.seal_primary_compression_axis??null,individual_seal_projection_mm:o.individual_seal_projection_mm,conditional_symmetric_projection_mm:null,additional_total_intrusion_mm:null,swing_toward_room_id:o.swing_toward_room_id,field_verified:false};})():null,minimum_passage_depth_section:fp.clearance_observations?.limiting_section??null,source_refs:[...f.frame_section_source_ids,stopId],status:'distinct_depth_sections_not_yet_reconstructed',field_verified:false};
    }
    // The owner corrected the sketch: the gasket contacts the leaf on the
    // rebate face. Its compression depth is not a measured lateral intrusion.
    // Keep the 580 mm observation and the section residual independent.
    const fpAudit=room.geometry.shower_entry_observation_audit.frame_depth_profile;
    if(targetProfile&&fp?.clearance_observations&&fpAudit){
     fpAudit.corridor_main_target={source_ids:['SH-Q05',fp.id,fp.clearance_observations.id,'SH-Q06c'],reference:targetProfile.reference,clear_edges_y_mm:targetProfile.clear_mm.slice(),total_seal_projection_mm:null,low_y_main_edge_range_mm:null,high_y_main_edge_range_mm:null,minimum_extension_beyond_working_high_jamb_mm:null,status:'blocked_contact_face_corrected_lateral_endpoint_mapping_unknown',field_verified:false};
    }
    room.geometry.shower_entry_observation_audit.casing_to_passage={source_id:'SH-Q05',status:[K,L,M].every(q=>q.observed_mm!=null)?'owner_measurements_present':'awaiting_owner',K,L,M,actual_wet_minus_corridor_outer_edge_mm:L.actual_mm-K.actual_mm,target_wet_minus_corridor_outer_edge_mm:targetShift,target_profile:targetProfile,field_verified:[K,L,M].every(q=>q.field_verified)};
   }
   room.geometry.shower_entry_observation_audit.local_chain={target_corner_to_inner_casing_mm:offsets.map((v,i)=>v+wanted[i]),working_corner_to_inner_casing_mm:corners.map((v,i)=>v-spans[i][0]),target_corner_delta_if_inner_edges_aligned_mm:offsets[0]+wanted[0]-offsets[1]-wanted[1],actual_corner_delta_mm:corners[0]-corners[1],actual_inner_casing_delta_mm:spans[0][0]-spans[1][0],field_verified:false};
  }
 }

 const previews={};
 const materialize=(a,axes,offset,f,isFloor,span=null)=>{
  const list=[];for(const tri of a.triangles){
   let inside=tri;
   if(!isFloor){
    // Share the visible span with the elevation; keep every original face.
    const raw=poly=>{for(const pts of fan(poly,axes))list.push({pts,color:a.color,material_id:null});};
    raw(clip(tri,2,z,-1));raw(clip(tri,2,Z,1));
    inside=clip(clip(tri,2,z,1),2,Z,-1);
    const [lo,hi]=span,axis=axes[0];
    raw(clip(inside,axis,lo,-1));raw(clip(inside,axis,hi,1));
    inside=clip(clip(inside,axis,lo,1),axis,hi,-1);
   }
   for(const t of fan(inside,axes))for(const part of partition(t,axes,offset,f)){
    const palette=f.preview_tile_variation_rgba??[f.preview_tile_rgba??a.color], [i,j]=part.tile_index, k=((i*31+j*17)%palette.length+palette.length)%palette.length;
    const color=part.grout?(f.preview_grout_rgba??a.color.map((v,i)=>i===3?v:Math.max(0,v-32))):palette[k];
    list.push({pts:part.pts,color,material_id:f.id,finish_role:part.grout?'grout':'tile'});
   }
  }previews[a.id]=list;
 };
 materialize(floor,[0,1],origin,ff,true);
 for(const spec of specs){
  const a=r.architecture.find(q=>q.id==='face-'+spec.face);
  if(a)materialize(a,[spec.axis,2],[origin[spec.axis],z],wall,false,spec.span);
 }
 r.shower_finish_preview={source_status:wall.preview_tile_rgba?'owner_measured_module_photo_observed_provisional_palette':'owner_measured_module_provisional_origin_and_archive_colors',layout_verified:false,wall_pitch_mm:wall.pitch_mm,floor_pitch_mm:ff.pitch_mm,base_floor_z_mm:z,ceiling_z_mm:Z,texture_grids:{10:[...origin,...ff.pitch_mm],11:[origin[0],z,...wall.pitch_mm],12:[origin[1],z,...wall.pitch_mm]},texture_joints:{10:[0,0,0,ff.grout_mm],11:[0,0,0,wall.grout_mm],12:[0,0,0,wall.grout_mm]},source_surface_ids:Object.keys(previews),surfaces:previews};
}

// BR-03: measured longitudinal depth; absolute anchor remains provisional.
// BR-03: measured clear height; the horizontal extent follows the shared physical floor.
// BR-Q01c: smooth side is -X when viewed from entrance toward end window.
function auditBedroomEndWindowDatum(db){
 const r=db.records,g=db.survey.photo_surveys.find(q=>q.feature_id==='bedroom-photo-survey-2026-12-16')?.geometry_verification,o=g?.window_corner_observation;
 if(!o){delete r.bedroom_window_datum_audit;return;}
 // The generated reveal depends on the shared facade template. A deliberately
 // template-free comparison model has no physical datum for this observation.
 if(!r.exterior_wall_template){r.bedroom_window_datum_audit={id:o.id,source_refs:o.reference_ids.slice(),observed_mm:o.distance_mm,actual_mm:null,residual_mm:null,datum_status:'unavailable_without_exterior_wall_template',field_verified:false};return;}
 const [west,y]=r.rooms.find(q=>q.id===1).geometry.bounds;
 const wall=r.architecture.find(q=>q.id===o.reference_ids[0]),reveal=r.architecture.find(q=>q.id===o.reference_ids[1]);
 const wp=wall.triangles.flat(),x=wp[0][0],edge=Math.min(...reveal.triangles.flat().filter(p=>Math.abs(p[1]-y)<.001).map(p=>p[0]));
 assert(wp.every(p=>Math.abs(p[0]-x)<.001)&&Math.abs(x-west)<.001&&Number.isFinite(edge)&&edge>x,'BR-Q01c physical corner and reveal');
 const W=g.actual_clear_span_x_mm,targetWest=edge-o.distance_mm,targetEast=targetWest+W,offset=g.corner_observation.right_outer_casing_to_corner_mm;
 const trim=r.architecture.find(q=>q.id===g.corner_observation.reference_ids[0]),trimEdge=Math.max(...trim.triangles.flat().map(p=>p[0]));
 r.bedroom_window_datum_audit={id:o.id,source_refs:o.reference_ids.slice(),actual_mm:edge-x,observed_mm:o.distance_mm,residual_mm:edge-x-o.distance_mm,working_west_x_mm:x,working_reveal_x_mm:edge,conditional_west_if_window_fixed_mm:targetWest,conditional_east_if_window_fixed_mm:targetEast,conditional_trim_edge_if_window_fixed_mm:targetEast-offset,working_trim_edge_x_mm:trimEdge,conditional_reveal_if_west_fixed_mm:x+o.distance_mm,conditional_east_if_west_fixed_mm:x+W,conditional_trim_if_west_fixed_mm:x+W-offset,datum_status:'relative_owner_observation_absolute_world_anchors_unverified',field_verified:false};
 // BR-Q01d: room-side end-window chain, not frame/sill width.
 const eastWall=r.architecture.find(q=>q.id===g.corner_observation.reference_ids[1]);
 const eastPts=eastWall.triangles.flat(),east=eastPts[0][0];
 const far=Math.max(...reveal.triangles.flat().filter(p=>Math.abs(p[1]-y)<.001).map(p=>p[0]));
 assert(eastPts.every(p=>Math.abs(p[0]-east)<.001)&&edge<far&&far<east,'BR-Q01d room-side reveal chain');
 const chain=[edge-x,far-edge,east-far],span=east-x;
 assert(Math.abs(chain.reduce((sum,n)=>sum+n,0)-span)<.001,'BR-Q01d chain closure');
 r.bedroom_window_datum_audit.end_wall_chain={
  request_id:'BR-Q01d',source_ids:[wall.id,reveal.id,eastWall.id],axis:'world_x',
  working_endpoints_x_mm:[x,edge,far,east],working_segments_mm:chain,working_span_mm:span,
  observed_segments_mm:[o.distance_mm,g.end_window_chain_observation?.opening_width_mm??null,g.end_window_chain_observation?.brick_corner_mm??null],
  entrance_smooth_span_mm:W,entrance_span_is_not_end_wall_observation:true,
  closure_residual_mm:chain.reduce((sum,n)=>sum+n,0)-span,
  observed_span_mm:g.end_window_chain_observation?.opening_width_mm!=null&&g.end_window_chain_observation?.brick_corner_mm!=null?o.distance_mm+g.end_window_chain_observation.opening_width_mm+g.end_window_chain_observation.brick_corner_mm:null,
  source_status:g.end_window_chain_observation?'physical_room_side_reveals_working_geometry_owner_chain_observed':'physical_room_side_reveals_working_geometry_owner_chain_incomplete',field_verified:false
 };

 // BR-Q01f: independent entrance-side section above the skirting.
 // The end-window west face is not the entrance-side west face.
 const entryObs=g.entry_smooth_span_observation;
 if(entryObs){
  const room=r.rooms.find(q=>q.id===1),floor=r.architecture.find(q=>q.id==='face-'+room.geometry.floor_id);
  const sectionY=room.geometry.bounds[3]-entryObs.working_section_from_entry_wall_mm;
  const sectionZ=floor.triangles[0][0][2]+entryObs.working_section_above_floor_mm;
  const sectionFaces=entryObs.reference_ids.map(id=>r.architecture.find(q=>q.id===id));
  const sectionPoints=sectionFaces.map(f=>{
   assert(f?.triangles.length&&!f.render_suppressed_by,'BR-Q01f active finished wall '+f?.id);
   const p=f.triangles[0][0][0];
   assert(f.triangles.flat().every(v=>Math.abs(v[0]-p)<.001),'BR-Q01f wall plane '+f.id);
   const covers=f.triangles.some(t=>{
    const v=t.map(q=>q.slice(1)),cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const signs=v.map((a,i)=>cross(a,v[(i+1)%3],[sectionY,sectionZ]));
    return Math.abs(cross(...v))>1e-6&&(signs.every(n=>n>=-1e-6)||signs.every(n=>n<=1e-6));
   });
   assert(covers,'BR-Q01f section must intersect physical wall '+f.id);
   return p;
  });
  const physicalSpan=sectionPoints[1]-sectionPoints[0],direct=entryObs.actual_direct_span_mm;
  assert(physicalSpan>0&&(direct==null||Number.isFinite(direct)&&direct>0),'BR-Q01f width');
  r.bedroom_window_datum_audit.entry_smooth_span={
   request_id:entryObs.id,source_ids:entryObs.reference_ids.slice(),section_y_mm:sectionY,section_z_mm:sectionZ,
   physical_endpoints_x_mm:sectionPoints,physical_span_mm:physicalSpan,derived_from_skirting_mm:W,
   direct_observed_mm:direct,physical_minus_direct_mm:direct==null?null:physicalSpan-direct,
   derived_minus_direct_mm:direct==null?null:W-direct,physical_minus_derived_mm:physicalSpan-W,
   observation_status:entryObs.status,field_verified:false
  };
 }
 const endChain=r.bedroom_window_datum_audit.end_wall_chain;
 const mat=db.survey.photo_surveys.find(q=>q.feature_id==='bedroom-photo-survey-2026-12-16')?.layout_review?.owner_feedback_2026_12_16?.brick_cladding?.material_observation;
 if(endChain.observed_span_mm!=null){
  endChain.segment_residuals_mm=chain.map((v,i)=>v-endChain.observed_segments_mm[i]);
  endChain.span_residual_mm=span-endChain.observed_span_mm;
  endChain.entrance_minus_end_finished_span_mm=W-endChain.observed_span_mm;
  const max=mat?.maximum_installed_projection_mm;
  if(max!=null){
   assert(Number.isFinite(max)&&max>=0,'BR-Q01e installed cladding bound');
   const delta=endChain.entrance_minus_end_finished_span_mm;
   endChain.cladding_reconciliation={maximum_installed_projection_mm:max,working_installed_projection_mm:mat.working_installed_projection_mm,measured_installed_projection_mm:mat.installed_projection_mm,minimum_unexplained_width_difference_mm:Math.max(0,delta-max),cladding_alone_can_explain:delta>=0&&delta<=max,source_status:'owner_authorized_upper_bound_not_measured_geometry'};
  }
 }

}

function syncBedroomMeasuredCeiling(db){
 const r=db.records,datum=bedroomCeilingDatum(db);
 if(!datum)return;
 const {room,floor,mesh,z,Z,h,measured,rule}=datum;
 const id='ceiling-room-1',triangles=mesh.triangles.map(t=>t.map(p=>[p[0],p[1],Z]));
 const A=triangles.reduce((n,t)=>n+area(t.map(p=>p.slice(0,2))),0)/1e6;
 assert(Math.abs(A-floor.area)<1e-6,'BR-03 ceiling/floor shared contour');
 const status=rule?'owner_directed_uniform_working_height_prior_measurement_preserved':'owner_measured_height_working_floor_extent';
 r.architecture=r.architecture.filter(q=>q.id!==id);
 r.architecture.push({id,room_id:1,kind:'ceiling',source_status:status,field_verified:false,source_refs:[mesh.id,'BR-Q01','BR-photo-07','BR-photo-11',...(rule?[rule.source_ref]:[])],color:[241,240,236,255],triangles});
 room.ceiling_actual_mm=measured;
 room.geometry.ceiling={height_mm:h,actual_height_mm:measured,world_z_mm:Z,area_m2:A,source_status:status,layout_verified:false,construction_type:null};
 const wallIds=rule?.visible_perimeter_source_ids??['face-3434520','face-3434537','face-3434445','face-3436021','face-3436091','face-3434609'];
 const [x,y,X,Y]=room.geometry.bounds,edges=[[0,x,y,Y],[0,X,y,Y],[1,y,x,X],[1,Y,x,X]];
 const onEdge=(t,[axis,v,lo,hi])=>t.every(p=>Math.abs(p[axis]-v)<.001&&p[1-axis]>=lo-.001&&p[1-axis]<=hi+.001);
 const contacts=[];
 for(const id of wallIds){
  const q=r.architecture.find(q=>q.id===id);assert(q?.triangles.length&&!q.render_suppressed_by,'BR-03 active ceiling contact '+id);
  const selected=q.triangles.filter(t=>edges.some(e=>onEdge(t,e)));
  assert(selected.length,'BR-03 bedroom-side wall triangles '+id);
  const high=Math.max(...selected.flat().map(p=>p[2])),low=Math.min(...selected.map(t=>Math.max(...t.map(p=>p[2]))));
  assert(high-low<5&&low>z+2400,'BR-03 source upper vertices '+id);
  const prior=q.bedroom_finished_height;
  const sourceHigh=rule&&prior?.source_ref===rule.source_ref&&Math.abs(prior.working_top_z_mm-high)<1e-6?prior.previous_top_z_mm:high;
  if(rule){
   // Move existing room-facing top vertices; opening heads and triangles outside the room stay untouched.
   q.triangles=q.triangles.map(t=>selected.includes(t)?t.map(p=>p[2]>=high-5&&p[2]<=high+.001?[p[0],p[1],Z]:p):t);
   q.bedroom_finished_height={source_ref:rule.source_ref,previous_top_z_mm:sourceHigh,working_top_z_mm:Z,hidden_construction_verified:false};
  }
  const active=q.triangles.filter(t=>edges.some(e=>onEdge(t,e))),top=Math.max(...active.flat().map(p=>p[2]));
  contacts.push({wall_id:id,archive_top_world_z_mm:sourceHigh,wall_top_world_z_mm:top,ceiling_world_z_mm:Z,residual_mm:Z-top});
 }
 const perimeter=edges.map(e=>{
  const [axis,v,lo,hi]=e,spans=[];
  for(const id of wallIds){
   const q=r.architecture.find(q=>q.id===id);
   for(const t of q.triangles.filter(t=>onEdge(t,e))){
    const top=t.filter(p=>Math.abs(p[2]-Z)<.001);
    if(top.length>=2){const a=Math.min(...top.map(p=>p[1-axis])),b=Math.max(...top.map(p=>p[1-axis]));if(b-a>.001)spans.push([a,b]);}
   }
  }
  spans.sort((a,b)=>a[0]-b[0]);let end=lo,gap=0,overlap=0;
  for(const [a,b] of spans){gap+=Math.max(0,a-end);overlap+=Math.max(0,Math.min(end,b)-a);end=Math.max(end,b);}
  gap+=Math.max(0,hi-end);
  if(rule)assert(gap<.001&&overlap<.001,'BR-03 finished perimeter coverage '+axis+' '+v);
  return {axis,plane_mm:v,span_mm:[lo,hi],gap_mm:gap,overlap_mm:overlap};
 });
 if(rule)for(const e of r.elevations.filter(e=>e.geometry?.faces?.some(f=>wallIds.includes('face-'+f)))){
  let row=e.measurements.find(q=>q[0]==='Высота потолка спальни');if(!row){row=['Высота потолка спальни',h,'рабочая высота по указанию владельца'];e.measurements.push(row);}
  row[1]=h;row[2]='рабочая высота по указанию владельца';
 }
 r.bedroom_ceiling_contact_audit={ceiling_id:id,source_floor_id:mesh.id,field_verified:false,measured_height_mm:measured,working_height_mm:h,wall_contacts:contacts,perimeter,hidden_construction_verified:false};
}

function syncBedroomShelfChain(db){
 const r=db.records,g=db.survey.photo_surveys.find(q=>q.feature_id==='bedroom-photo-survey-2026-12-16')?.geometry_verification;
 if(g?.longitudinal_chain?.endpoint_surface_status!=='finished_wall_confirmed_both_ends')return;
 const shelf=r.photo_objects.find(q=>q.room===1&&q.id===1002),room=r.rooms.find(q=>q.id===1);
 const [,y]=room.geometry.bounds,[entry,depth,window]=g.longitudinal_chain.segments.map(q=>q.length_mm);
 const lo=Math.min(...shelf.parts.map(p=>p[1])),hi=Math.max(...shelf.parts.map(p=>p[1]+p[4])),target=y+window,scale=depth/(hi-lo);
 assert(hi>lo&&depth>0,'BR-03 shelf envelope');
 shelf.parts=shelf.parts.map(p=>{const q=p.slice();q[1]=target+(p[1]-lo)*scale;q[4]=p[4]*scale;return q;});
 shelf.preview_bounds=shelf.preview_bounds.map((p,i)=>[p[0],i?target+depth:target,p[2]]);
 shelf.layout_review.longitudinal_anchor_status='owner_measured_window_wall_to_shelf_relative_to_working_window_plane_entry_residual_open';
 shelf.layout_review.measured_depth_mm=depth;
 shelf.geometry_status='owner_measured_depth_working_window_wall_relative_position_legacy_construction';
 shelf.anchor='Поперёк комнаты, +X; глубина по BR-Q01, положение относительно рабочей торцевой оконной стены; BR-10 конструкция не принята.';
 const obs=g.corner_observation;
 if(obs){
  const wall=r.architecture.find(q=>q.id===obs.reference_ids[1]),trim=r.architecture.find(q=>q.id===obs.reference_ids[0]),pts=wall.triangles.flat(),plane=pts[0][0];
  assert(pts.every(p=>Math.abs(p[0]-plane)<.001),'BR-Q01b planar wall');
  const edge=Math.max(...trim.triangles.flat().map(p=>p[0])),west=room.geometry.bounds[0],targetEast=edge+obs.right_outer_casing_to_corner_mm;
  r.bedroom_corner_observation_audit={id:obs.id,source_refs:obs.reference_ids.slice(),actual_mm:plane-edge,observed_mm:obs.right_outer_casing_to_corner_mm,residual_mm:plane-edge-obs.right_outer_casing_to_corner_mm,conditional_east_x_mm:targetEast,conditional_west_x_mm:targetEast-g.actual_clear_span_x_mm,conditional_east_if_west_fixed_x_mm:west+g.actual_clear_span_x_mm,datum_status:'working_door_absolute_anchor_unverified',field_verified:false};
 }
}

/* HT-Z6-C06-PHOTO-01: preserve archive records and physical depth; replace
 * the two inaccurate archive meshes with photo-based leaves in the working envelope. */
function auditSmallCupboardGreenWallSpan(db){
 const s=db.survey.small_corridor_cupboard_photo,o=s?.green_wall_corner_to_casing_observation;if(!o)return;
 const r=db.records,observed=s.actual_dimensions_mm.green_wall_corner_to_casing,greenId='face-3437215',trimId='living-entry-shared-frame-trim-hall-left-edges';
 const floor=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===5).geometry.floor_id),face=id=>r.architecture.find(q=>q.id===id).triangles.flat();
 const [x0]=ext(floor.rings.flat(),0),[y0]=ext(floor.rings.flat(),1),green=face(greenId),trim=face(trimId),[x1]=ext(trim,0),[,y1]=ext(trim,1);
 assert(Number.isFinite(observed)&&observed>0&&green.some(p=>Math.abs(p[0]-x0)<.001&&Math.abs(p[1]-y0)<.001)&&floor.rings.flat().some(p=>Math.abs(p[0]-x0)<.001&&Math.abs(p[1]-y0)<.001),'Small cupboard green wall physical corner');
 const symbol=r.plan_features.find(q=>q.kind==='door_opening_symbol'&&q.entity_id==='living-entry'),casing=symbol.casings.find(q=>q.entity_id===trimId).points;
 const [planX]=ext(casing,0),[,planY]=ext(casing,1);
 const projected=x1-x0,normalGap=y0-y1;
 r.small_cupboard_green_wall_span_audit={observation_id:o.id,source_ids:[floor.id,greenId,trimId],observed_mm:observed,projected_candidate_mm:projected,projected_residual_mm:projected-observed,normal_separation_mm:normalGap,corner_xy_mm:[x0,y0],casing_candidate_xy_mm:[x1,y1],target_casing_x_if_corner_fixed_mm:x0+observed,plan_matches_mesh:Math.abs(planX-x1)<.001&&Math.abs(planY-y1)<.001,physical_endpoint_verified:false,concealed_assembly_verified:false,status:'projected_candidate_not_same_wall_endpoint'};
}

function reconstructSmallCupboardPhoto(db){
 const s=db.survey.small_corridor_cupboard_photo;if(!s)return;
 const r=db.records,a=r.corridor_cupboard_depth_audit.small,face=id=>r.architecture.find(q=>q.id===id);
 const rp=face('face-3437056').triangles.flat(),[wallX,wallX1]=ext(rp,0),[floor,ceiling]=ext(rp,2);
 const front=a.front_y_mm,inner=a.inner_y_mm,thickness=inner-front;
 const lower=r.objects.find(q=>q.id===58),upper=r.objects.find(q=>q.id===62);
 const [x,X]=ext(upper.outline.flat(),0),stile=Math.min(...lower.outline.flat().filter(p=>p[0]>x&&p[1]>front+.5).map(p=>p[0]-x));
 const big=r.photo_objects.find(q=>q.id===s.profile.shared_working_blade_profile_object_id),slat=big.parts.find(p=>p[7]?.shape==='louver_slat'),refHandle=big.parts.find(p=>p[7]?.shape==='cylinder'&&p[7].axis==='z');
 const angle=slat[7].angle_deg,bladeT=slat[7].blade_thickness_mm,theta=Math.abs(angle)*Math.PI/180,C=Math.cos(theta),S=Math.sin(theta),white=slat[6],silver=refHandle[6];
 const lowerTop=lower.max[2],upperBottom=upper.min[2],splitLow=ext(face('face-3438619').triangles.flat(),2)[0],splitHigh=ext(face('face-3438612').triangles.flat(),2)[0];
 assert(wallX<=x&&X<=wallX1&&thickness>bladeT&&stile>0&&X-x>2*stile&&floor<lowerTop&&lowerTop<splitLow&&splitLow<splitHigh&&splitHigh<upperBottom&&upperBottom<ceiling,'small cupboard photo source envelope');
 const created=[],layouts=[];
 function leaf(id,archive,z0,z1,profile,isUpper){
  const count=isUpper?[profile.field_count]:profile.field_counts_top_to_bottom.slice();
  const pitchPx=isUpper?(profile.dark_boundary_rows_px[1]-profile.dark_boundary_rows_px[0])/count[0]:(profile.dark_boundary_rows_px[0][1]-profile.dark_boundary_rows_px[0][0])/count[0];
  const railPx=isUpper?[profile.top_rail_px,profile.bottom_rail_px]:[profile.top_rail_px,profile.middle_rail_px,profile.bottom_rail_equivalent_px];
  const scale=(z1-z0)/(railPx.reduce((n,v)=>n+v,0)+pitchPx*count.reduce((n,v)=>n+v,0)),pitch=pitchPx*scale,rails=railPx.map(v=>v*scale);
  const parts=[],roles=[],put=(p,role)=>{parts.push(p);roles.push(role);};
  put([x,front,z0,stile,thickness,z1-z0,white],'left_stile');
  put([X-stile,front,z0,stile,thickness,z1-z0,white],'right_stile');
  const boxRail=(z,h,i)=>put([x+stile,front,z,X-x-2*stile,thickness,h,white],'rail_'+i);
  let top=z1;
  const width=Math.min((.9*pitch-bladeT*S)/C,(thickness-bladeT*C)/S);
  const dy=width*S+bladeT*C,dz=width*C+bladeT*S;
  assert(width>0&&dy<=thickness+.000001&&dz<pitch,'small cupboard louver physical clearance');
  const fields=[],railPositions=[];
  for(let i=0;i<rails.length;i++){
   top-=rails[i];boxRail(top,rails[i],i);railPositions.push([top,top+rails[i]]);
   if(i<count.length){
    const high=top,low=high-count[i]*pitch;fields.push({z_mm:[low,high],slats:count[i],pitch_mm:pitch});
    for(let j=0;j<count[i];j++){const cz=high-(j+.5)*pitch;put([x+stile,front+(thickness-dy)/2,cz-dz/2,X-x-2*stile,dy,dz,white,{shape:'louver_slat',blade_width_mm:width,blade_thickness_mm:bladeT,angle_deg:angle}],'slat_'+i+'_'+j);}
    top=low;
   }
  }
  assert(Math.abs(top-z0)<.000001,'small cupboard rail and slat chain');
  const handleH=Math.min(refHandle[5],(z1-z0)/3),handleW=refHandle[3],projection=refHandle[4]+6,cz=isUpper?(z0+z1)/2:(railPositions[1][0]+railPositions[1][1])/2-pitch;
  put([x+(stile-handleW)/2,front-projection,cz-handleH/2,handleW,projection,handleH,silver,{shape:'tube_path',radius_mm:handleW/2,points:[[.5,.72,.05],[.5,.32,.25],[.5,.28,.5],[.5,.32,.75],[.5,.72,.95]]}],'curved_left_handle');
  const o={id,room:3,name:isUpper?'Малый встроенный шкаф — верхняя жалюзийная створка':'Малый встроенный шкаф — нижняя жалюзийная створка',category:'door',feature_id:s.feature_id,source_refs:[s.id,archive.id,'face-3437056','face-3438619','face-3438612'],supersedes_archive_ids:[archive.id],status:'photo_reference_reconstruction',geometry_status:'photo_pixel_proportions_existing_working_envelope_not_measured',dimension_status:'visual_estimate_not_measured',actual_dimensions_mm:null,actual_coordinates_mm:null,field_verified:false,visibility_role:'furniture',plan_role:isUpper?'visual_only':'furniture',photos:[0,1,2,3],parts,part_roles:roles,hinge_side:'right',handle_side:'left',louver_fields:fields,preview_bounds:[[x,front-projection,z0],[X,inner,z1]]};
  if(!isUpper){o.plan_rings=archive.outline.map(ring=>ring.map(p=>p.slice()));o.plan_source_ids=[archive.id,upper.id];o.plan_represents_ids=[id,s.profile.replacement_ids[1]];o.plan_shape_status='existing_canonical_archive_outline_retained';}
  created.push(o);layouts.push({id,archive_id:archive.id,z_mm:[z0,z1],fields,rail_positions_mm:railPositions,blade_extent_mm:[dy,dz],angle_deg:angle});
  archive.current_model=false;archive.source_status='superseded_photo_representation';archive.render_suppressed_by=id;
 }
 leaf(s.profile.replacement_ids[0],lower,floor,lowerTop,s.profile.lower,false);
 leaf(s.profile.replacement_ids[1],upper,upperBottom,ceiling,s.profile.upper,true);
 r.photo_objects=[...r.photo_objects.filter(q=>!s.profile.replacement_ids.includes(q.id)),...created];
 db.meta.skip_asset_ids=[...new Set([...db.meta.skip_asset_ids,...s.profile.archive_ids])];
 db.meta.photo.archive_hidden_in_preview=[...new Set([...db.meta.photo.archive_hidden_in_preview,...s.profile.archive_ids])];
 const dark=face('entry-cupboard-lining-rear').color.slice(),finished=[];
 for(const id of ['face-3437056','face-3437072','face-3438770']){
  const q=face(id),old=q.triangle_colors||q.triangles.map(()=>q.color);let count=0;
  q.triangle_colors=q.triangles.map((tri,i)=>{
   const inside=tri.every(p=>p[0]>=wallX-.001&&p[0]<=wallX1+.001&&p[1]>=front-.001&&p[1]<=a.rear_y_mm+.001);
   if(inside)count++;return inside?dark.slice():old[i];
  });finished.push({id,interior_triangles:count});
 }
 r.small_cupboard_photo_audit={source_id:s.id,source_status:'photo_observed_provisional_working_geometry',archive_ids:s.profile.archive_ids.slice(),replacement_ids:s.profile.replacement_ids.slice(),closed_frame_plane_y_mm:front,closed_inner_plane_y_mm:inner,working_leaf_thickness_mm:thickness,clear_depth_mm:a.depth_mm,working_ceiling_z_mm:ceiling,working_archive_upper_max_z_mm:upper.max[2],separator_z_mm:[splitLow,splitHigh],...(s.separator_height_observation?{separator_height:{observation_id:s.separator_height_observation.id,source_ids:['face-3438619','face-3438612'],observed_mm:s.actual_dimensions_mm.separator_height,actual_mm:splitHigh-splitLow,residual_mm:(splitHigh-splitLow)-s.actual_dimensions_mm.separator_height,source_status:'owner_measured_height_only'}}:{}),layouts,finished,observed_interior:s.observations,concealed_assembly_verified:false,field_verified:false};
}

/* K06 photo-observed exterior, using canonical wall planes and archive width chain.
 * All hardware and material values are working estimates, never owner measurements. */

/* K09: overhead storage follows finished wall faces; dimensions are photo estimates, not surveys. */

/* K08: photographed appliances from the same worktop, wall and ceiling datums.
 * Archive and photographic estimates are not owner measurements. */
function reconstructKitchenMajorAppliances(db){
 const r=db.records,a=r.kitchen_geometry_audit,p=a?.major_appliances_reconstruction,s=a?.cabinet_reconstruction,w=s?.runtime_audit?.worktop_datums;
 if(!p||!w?.appliance_outer_placement)return;
 const face=id=>r.architecture.find(q=>q.id===id),g=face(s.wall_face_ids.sink).triangles.flat(),c=face(s.wall_face_ids.cooking).triangles.flat();
 const floor=s.runtime_audit.floor_z_mm,ceiling=Math.max(...g.map(v=>v[2])),X=c[0][0],Y=g[0][1],entrance=Math.min(...g.map(v=>v[0])),end=w.working_arm_end_world_mm.cooking,top=w.top_world_z_mm;
 const hob=w.appliance_outer_placement.cooking.bounds_xy_mm,cy=(hob[1]+hob[3])/2,req=p.owner_request??{},ids=new Set([p.oven.id,p.microwave.id,p.hood.id,p.duct.id]),made=[];
 function box(x,y,z,dx,dy,dz,color){assert([x,y,z,dx,dy,dz].every(Number.isFinite)&&dx>0&&dy>0&&dz>0,'K08 positive part');return [x,y,z,dx,dy,dz,color];}
 function boundsParts(parts){return [[0,1,2].map(i=>Math.min(...parts.map(q=>q[i]))),[0,1,2].map(i=>Math.max(...parts.map(q=>q[i]+q[i+3])))];}
 function boundsFaces(fs){let v=fs.flatMap(f=>f.vertices);return [[0,1,2].map(i=>Math.min(...v.map(q=>q[i]))),[0,1,2].map(i=>Math.max(...v.map(q=>q[i])))];}
 function ring(min,max){return [[min[0],min[1]],[max[0],min[1]],[max[0],max[1]],[min[0],max[1]],[min[0],min[1]]];}
 function add(cfg,name,parts,roles,faces,arms,extra={}){
  const [min,max]=faces?boundsFaces(faces):boundsParts(parts);if(faces)parts=[box(...min,...max.map((v,i)=>v-min[i]),'#777777')];
  const obj={id:cfg.id,room:7,name,category:'furniture',feature_id:p.id,source_refs:p.source_refs.slice(),photos:[0,1,3],status:'photo_reference_reconstruction',geometry_status:p.status,dimension_status:'calculated_unverified',actual_dimensions_mm:null,actual_coordinates_mm:null,field_verified:false,visibility_role:'furniture',plan_role:extra.plan_role||'overhead',plan_rings:[ring(min,max)],preview_bounds:[min,max],parts,part_roles:faces?['continuous_shell']:roles,...extra};
  if(faces)obj.kitchen_appliance_faces=faces;
  made.push(obj);
  for(const arm of arms){const axis=arm==='cooking'?1:0;for(const e of r.elevations){if(!e.geometry?.faces?.includes(Number(s.wall_face_ids[arm].slice(5))))continue;const pts=(e.geometry.faces||[]).flatMap(id=>face('face-'+id)?.triangles.flat()||[]);if(!pts.length)continue;const origin=Math.min(...pts.map(v=>v[axis])),rect=(lo,hi,z,Z)=>[[lo-origin,z],[hi-origin,z],[hi-origin,Z],[lo-origin,Z],[lo-origin,z]],parts2=parts.map(q=>rect(q[axis],q[axis]+q[axis+3],q[2],q[2]+q[5]));e.geometry.object_details=[...(e.geometry.object_details||[]).filter(q=>q.id!==cfg.id),{id:cfg.id,name,kind:'furniture',rings:[rect(min[axis],max[axis],min[2],max[2])],facade_parts:parts2.map((ring,i)=>({role:obj.part_roles[i],ring})),status:p.status}];}}
  return obj;
 }
 // Extract the oven facade from the existing cabinet; the same module retains only
 // the drawer, plinth and its lower support. No second oven facade or solid body.
 const k=p.oven,cab=r.photo_objects.find(o=>o.id===17000+k.archive_module_id),u=s.runtime_audit.modules.find(o=>o.archive_id===k.archive_module_id);
 assert(cab&&u&&Math.abs((u.visible_span_mm[0]+u.visible_span_mm[1])/2-cy)<1e-6,'K08 oven/hob shared center');
 const ovenParts=[],ovenRoles=[],remaining=[],remainingRoles=[];
 for(let i=0;i<cab.parts.length;i++){const q=cab.parts[i],role=cab.part_roles[i];if(role.startsWith('oven_')){ovenParts.push(q);ovenRoles.push(role);}else if(role!=='carcass'){remaining.push(q);remainingRoles.push(role);}}
 const facade=ovenParts.find((_,i)=>ovenRoles[i]==='oven_metal_bottom'),band=ovenParts.find((_,i)=>ovenRoles[i]==='oven_metal_control_band'),low=facade[2],hi=band[2]+band[5],front=u.front_plane_mm,t=s.working_profile.front_thickness_mm;
 for(let i=0;i<cab.parts.length;i++)if(cab.part_roles[i]==='carcass'){const q=cab.parts[i],H=Math.min(q[2]+q[5],low)-q[2];if(H>1e-6){remaining.push([...q.slice(0,5),H,q[6]]);remainingRoles.push('carcass');}}
 const bodyHi=Math.min(hi,top-k.top_clearance_mm);assert(bodyHi>low&&k.body_depth_mm>t&&k.body_depth_mm<u.depth_mm,'K08 oven body clear of hob');
 ovenParts.push(box(front+t,facade[1],low,k.body_depth_mm-t,facade[4],bodyHi-low,'#333437'));ovenRoles.push('oven_body');
 // Readable control strip: inset glass window and two small knobs, independent from cabinet.
 const ctl=ovenParts.find((_,i)=>ovenRoles[i]==='oven_control'),zz=ctl[2]+ctl[5]/2;
 for(const yy of [facade[1]+facade[4]*.16,facade[1]+facade[4]*.84]){ovenParts.push([...box(front-12,yy-11,zz-11,12,22,22,'#202124'),{shape:'cylinder',axis:'x'}]);ovenRoles.push('oven_knob');}
 cab.parts=remaining;cab.part_roles=remainingRoles;cab.preview_bounds=boundsParts(remaining);
 for(const e of r.elevations)for(const d of e.geometry?.object_details||[])if(d.id===cab.id){d.facade_parts=d.facade_parts.filter(q=>!q.role.startsWith('oven_')&&q.role!=='carcass');const origin=Math.min(...(e.geometry.faces||[]).flatMap(id=>face('face-'+id)?.triangles.flat()||[]).map(v=>v[1]));for(let i=0;i<remaining.length;i++)if(remainingRoles[i]==='carcass'){const q=remaining[i],l=q[1]-origin,h=l+q[4];d.facade_parts.push({role:'carcass',ring:[[l,q[2]],[h,q[2]],[h,q[2]+q[5]],[l,q[2]+q[5]],[l,q[2]]]});}}
 add(k,'Духовой шкаф',ovenParts,ovenRoles,null,['cooking'],{plan_role:'inset',parent_cabinet_id:cab.id,source_refs:[...p.source_refs,91,'K07-Q01']});
 // Microwave on the measured worktop, left of the hob in the cooking photograph.
 const m=p.microwave,mw=req.microwave_width_mm??m.width_mm,my=end-m.from_free_end_mm-mw,mx=X-m.back_gap_mm-m.depth_mm,mz=top+m.feet_height_mm,MH=m.height_mm,md=m.depth_mm,mp=[],mr=[];
 function put(q,role){mp.push(q);mr.push(role);}
 assert(my>hob[3]&&mx>=w.front_planes_mm.cooking&&my+mw<end,'K08 microwave fits free worktop');
 put(box(mx+12,my,mz,md-12,mw,MH,'#38383a'),'body');
 put(box(mx,my,mz,12,mw,MH,'#242426'),'front');
 put(box(mx-1,my+77,mz+26,1,mw-96,MH-52,'#101114'),'glass');
 put(box(mx-1,my+9,mz+MH-61,1,57,32,'#111a15'),'display');
 put(box(mx-2,my+15,mz+MH-49,1,40,9,'#85bc73'),'display_green');
 for(let i=0;i<4;i++)put(box(mx-2,my+15+(i%2)*25,mz+40+Math.floor(i/2)*27,1,17,14,'#555659'),'button');
 put(box(mx-9,my+80,mz+55,8,7,MH-110,'#78787a'),'door_handle');
 for(const yy of [my+24,my+mw-44])for(const xx of [mx+30,mx+md-50])put(box(xx,yy,top,20,20,m.feet_height_mm,'#252526'),'foot');
 add(m,'Микроволновая печь',mp,mr,null,['cooking'],{plan_role:'furniture'});
 // Continuous tapered black hood. Three horizontal rings form a single exterior;
 // the transitions are not overlapping solid pyramids or capped internal faces.
 const h=p.hood,hw=req.hood_width_mm??h.width_mm,hz=req.hood_bottom_above_worktop_mm==null?floor+h.bottom_above_floor_mm:top+req.hood_bottom_above_worktop_mm,HZ=ceiling-h.ceiling_gap_mm,lip=hz+h.lip_height_mm,taper=lip+h.transition_height_mm,hc=h.chimney_width_mm,hd=h.chimney_depth_mm;
 assert(hz>top&&taper<HZ&&hw>hc&&h.depth_mm>hd,'K08 hood profile');
 const hf=[],black='#202124',tri=(fs,A,B,C,color)=>fs.push({vertices:[A,B,C],color}),quad=(fs,A,B,C,D,color)=>{tri(fs,A,B,C,color);tri(fs,A,C,D,color);};
 const hr=(width,depth,Z)=>[[X-depth,cy-width/2,Z],[X,cy-width/2,Z],[X,cy+width/2,Z],[X-depth,cy+width/2,Z]];
 const rings=[hr(hw,h.depth_mm,hz),hr(hw,h.depth_mm,lip),hr(hc,hd,taper),hr(hc,hd,HZ)];
 quad(hf,rings[0][3],rings[0][2],rings[0][1],rings[0][0],'#555453');
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<4;j++){const n=(j+1)%4;quad(hf,rings[i][j],rings[i][n],rings[i+1][n],rings[i+1][j],black);}
 quad(hf,...rings.at(-1),black);
 const hood=add(h,'Чёрная вытяжка с пирамидальным кожухом',[],[],hf,['cooking']);
 // One continuous swept circular silver pipe: from the chimney side, along the
 // tiled wall, around the corner, then into the graphite wall. Open contact ends.
 const d=p.duct,R=(req.duct_outer_diameter_mm??d.diameter_mm)/2,dz=ceiling-d.center_below_ceiling_mm,dx=X-d.wall_standoff_mm,dy=Y+d.wall_standoff_mm,A=d.corner_radius_mm,B=d.end_radius_mm,exit=entrance+d.wall_entry_from_entrance_end_mm,start=cy-hc/2;
 assert(R>0&&R<A&&R<B&&d.wall_standoff_mm>=R&&dz+R<ceiling&&dz-R>taper&&start>dy+A&&dx-A>exit+B&&dy-B>=Y,'K08 duct clearance and bends');
 const path=[],push=(x,y,tx,ty)=>path.push({c:[x,y,dz],t:[tx,ty]});
 push(dx,start,0,-1);push(dx,dy+A,0,-1);
 for(let i=1;i<=16;i++){const a=-Math.PI/2*i/16;push(dx-A+A*Math.cos(a),dy+A+A*Math.sin(a),Math.sin(a),-Math.cos(a));}
 push(exit+B,dy,-1,0);
 for(let i=1;i<=16;i++){const a=Math.PI/2+Math.PI/2*i/16;push(exit+B+B*Math.cos(a),dy-B+B*Math.sin(a),-Math.sin(a),Math.cos(a));}
 if(dy-B>Y+1e-8)push(exit,Y,0,-1);
 const dr=path.map(({c,t})=>Array.from({length:32},(_,i)=>{const a=i*Math.PI/16;return [c[0]-t[1]*R*Math.cos(a),c[1]+t[0]*R*Math.cos(a),c[2]+R*Math.sin(a)];})),df=[];
 for(let i=0;i<dr.length-1;i++)for(let j=0;j<32;j++){const n=(j+1)%32;quad(df,dr[i][j],dr[i][n],dr[i+1][n],dr[i+1][j],'#aeb1b0');}
 const duct=add(d,'Серебристый воздуховод с двумя поворотами',[],[],df,['cooking','sink'],{duct_path:{centers:path.map(q=>q.c),diameter_mm:2*R,wall_entry:[exit,Y,dz],hood_contact:[dx,start,dz],field_verified:false}});
 // Independent bounds ensure the pipe clears the upper cabinet, and the hood
 // does not occupy the upper cabinet's space.
 const upper=r.photo_objects.find(q=>q.id===a.upper_storage_reconstruction?.cabinet?.id);
 if(upper){const [lo,hi]=upper.preview_bounds,[hlo,hhi]=hood.preview_bounds;assert(hlo[1]>=hi[1]||hhi[1]<=lo[1],'K08 hood vs upper cabinet');assert(dz-R>hi[2],'K08 duct above upper cabinet');}
 assert(ids.size===made.length&&r.photo_objects.every(o=>!ids.has(o.id)||o.feature_id===p.id),'K08 identities');
 r.photo_objects=[...r.photo_objects.filter(o=>!ids.has(o.id)),...made];
 if(req.status==='owner_confirmed'){
  const measured=[[p.oven.id,{visible_width_mm:req.oven_visible_width_mm}],[p.microwave.id,{width_mm:req.microwave_width_mm}],[p.hood.id,{width_mm:req.hood_width_mm,bottom_above_worktop_mm:req.hood_bottom_above_worktop_mm}],[p.duct.id,{outer_diameter_mm:req.duct_outer_diameter_mm}]];
  for(const [id,dims] of measured){const obj=made.find(q=>q.id===id);obj.actual_dimensions_mm=dims;obj.dimension_status='owner_confirmed_partial_dimensions';obj.source_refs.push(req.id);}
  assert(Math.abs(ovenParts.find((_,i)=>ovenRoles[i]==='oven_metal_bottom')[4]-req.oven_visible_width_mm)<1e-6&&Math.abs(mw-req.microwave_width_mm)<1e-6&&Math.abs(hw-req.hood_width_mm)<1e-6&&Math.abs(hz-top-req.hood_bottom_above_worktop_mm)<1e-6&&Math.abs(2*R-req.duct_outer_diameter_mm)<1e-6,'K08 measured dimensions drive physical geometry');
 }
 p.runtime_audit={ids:made.map(o=>o.id),oven_hob_center_residual_mm:0,hood_hob_center_residual_mm:0,duct_centerline:duct.duct_path,owner_dimensions_preserved:true,owner_partial_dimensions:req.status==='owner_confirmed'?req.raw_mm:null,field_verified:false};
}


function reconstructKitchenEntryAccessories(db){
 const r=db.records,a=r.kitchen_geometry_audit,p=a?.entry_accessories_reconstruction,s=a?.cabinet_reconstruction;if(!p)return;
 const face=id=>r.architecture.find(q=>q.id===id),fp=face('face-3440128').triangles.flat(),g=face(s.wall_face_ids.sink).triangles.flat(),c=face(s.wall_face_ids.cooking).triangles.flat(),ret=face('face-3440091').triangles.flat(),floor=fp[0][2],top=floor+s.owner_request.actual_worktop_height_mm,X=c[0][0],Y=g[0][1],RX=ret[0][0],RY=Math.min(...ret.map(v=>v[1])),west=Math.min(...fp.map(v=>v[0])),south=Math.max(...fp.map(v=>v[1])),req=p.owner_request??{};
 const made=[],ids=new Set();
 function parts(){let ps=[],rs=[];return {ps,rs,box(x,y,z,dx,dy,dz,color,role,meta){assert([x,y,z,dx,dy,dz].every(Number.isFinite)&&dx>0&&dy>0&&dz>0,'K10 positive part '+role);ps.push([x,y,z,dx,dy,dz,color,...(meta?[meta]:[])]);rs.push(role);}};}
 function add(k,name,b,wall,axis,plan_role='overhead',extra={}){
  const min=[0,1,2].map(i=>Math.min(...b.ps.map(q=>q[i]))),max=[0,1,2].map(i=>Math.max(...b.ps.map(q=>q[i]+q[i+3]))),ring=[[min[0],min[1]],[max[0],min[1]],[max[0],max[1]],[min[0],max[1]],[min[0],min[1]]];
  assert(!ids.has(k.id)&&r.photo_objects.every(o=>o.id!==k.id||o.feature_id===p.id),'K10 stable ID');ids.add(k.id);
  const obj={id:k.id,room:7,name,category:'furniture',feature_id:p.id,source_refs:[...p.source_refs,wall],photos:[0,1,2,3,4],status:'photo_reference_reconstruction',geometry_status:p.status,dimension_status:'calculated_unverified',actual_dimensions_mm:null,actual_coordinates_mm:null,field_verified:false,visibility_role:'furniture',plan_role,plan_rings:[ring],preview_bounds:[min,max],parts:b.ps,part_roles:b.rs,...extra};made.push(obj);
  for(const e of r.elevations){if(!e.geometry?.faces?.includes(Number(wall.slice(5))))continue;const pts=(e.geometry.faces||[]).flatMap(id=>face('face-'+id)?.triangles.flat()||[]);if(!pts.length)continue;const origin=Math.min(...pts.map(v=>v[axis])),rect=(lo,hi,z,Z)=>[[lo-origin,z],[hi-origin,z],[hi-origin,Z],[lo-origin,Z],[lo-origin,z]];e.geometry.object_details=[...(e.geometry.object_details||[]).filter(q=>q.id!==k.id&&!(extra.supersedes_archive_ids||[]).includes(q.id)),{id:k.id,name,kind:'furniture',rings:[rect(min[axis],max[axis],min[2],max[2])],facade_parts:b.ps.map((q,i)=>({role:b.rs[i],ring:rect(q[axis],q[axis]+q[axis+3],q[2],q[2]+q[5])})),status:p.status}];}return obj;
 }
 {const k=p.fridge,b=parts(),width=req.fridge_width_mm??k.width_mm,depth=req.fridge_depth_mm??k.depth_mm,H=req.fridge_height_mm??k.height_mm,x=west+k.side_gap_mm,y=RY+k.back_gap_mm,f=y+depth-(req.fridge_depth_mm!=null?28:0),z=floor,door=k.door_depth_mm,split=z+k.freezer_height_mm,clear=3,steel='#a7a9a8',side='#777b7c',jamb=Math.min(...face('face-3439614').triangles.flat().map(v=>v[0]));
  assert(x+width<jamb&&f-y>door+36&&H>k.freezer_height_mm+80,'K10 refrigerator clears entry jamb');
  b.box(x,y,z+22,width,f-y-door,H-22,side,'body');b.box(x+2,f-door,z+22,width-4,door,split-z-22-clear,steel,'freezer_door');b.box(x+2,f-door,split+clear,width-4,door,z+H-split-clear,steel,'upper_door');b.box(x+15,f,split+40,15,28,420,'#717676','upper_handle');b.box(x+15,f,split-350,15,28,300,'#717676','lower_handle');b.box(x+18,y+18,z,width-36,f-y-door-36,22,'#363838','plinth');
  const obj=add(k,'Серебристый двухкамерный холодильник',b,'face-3440163',0,'furniture',{supersedes_archive_ids:[k.archive_id],source_refs:['K-photo-03','K-photo-05',k.archive_id,'face-3440128']});const old=r.objects.find(q=>q.id===k.archive_id);assert(old,'K10 archive fridge');old.current_model=false;old.source_status='superseded_photo_representation';old.render_suppressed_by=obj.id;db.meta.skip_asset_ids=[...new Set([...db.meta.skip_asset_ids,old.id])];
 }
 const bp=p.basket_profile;
 for(const [i,k] of p.baskets.entries()){
  const b=parts(),width=req.basket_width_mm??bp.width_mm,depth=req.basket_depth_mm??bp.depth_mm,H=req.basket_height_mm??bp.height_mm,lo=RY+bp.from_door_end_mm,hi=lo+width,z=floor+k.bottom_mm,t=bp.side_thickness_mm,front=RX-depth;
  assert(hi<Y&&lo>RY&&depth>3*t&&width>3*t&&H>2*bp.rail_height_mm+bp.rail_gap_mm,'K10 basket fits 552 mm return');
  b.box(front,lo,z,depth,t,H,bp.wood_css,'side_left');b.box(front,hi-t,z,depth,t,H,bp.wood_css,'side_right');b.box(front,lo+t,z,depth-t,width-2*t,t,bp.wood_css,'bottom');b.box(RX-t,lo+t,z,t,width-2*t,H,'#302e2c','wall_back');for(const z0 of [z+t,z+t+bp.rail_height_mm+bp.rail_gap_mm])b.box(front,lo+t,z0,t,width-2*t,bp.rail_height_mm,bp.rail_css,'front_slat');b.box(RX-2*t,lo+t,z+H-28,t,width-2*t,26,'#252526','mounting_rail');add(k,'Деревянная настенная корзина '+(i+1),b,'face-3440091',1);
 }
 for(const arm of ['sink','cooking']){
  const k=p.rails[arm],b=parts(),z=top+k.above_worktop_mm,L=k.length_mm,G=k.wall_gap_mm,metal='#bab9b4',rad=7;
  if(arm==='sink'){const x=X-k.from_corner_mm-L;b.box(x,Y+G-rad,z-rad,L,2*rad,2*rad,metal,'rail',{shape:'cylinder',axis:'x'});for(const xx of [x+30,x+L/2,x+L-30]){b.box(xx-12,Y,z-12,24,5,24,metal,'mount_plate');b.box(xx-5,Y+5,z-5,10,G-5,10,metal,'mount');}}
  else{const y=Y+k.from_corner_mm;b.box(X-G-rad,y,z-rad,2*rad,L,2*rad,metal,'rail',{shape:'cylinder',axis:'y'});for(const yy of [y+30,y+L-30]){b.box(X-5,yy-12,z-12,5,24,24,metal,'mount_plate');b.box(X-G,yy-5,z-5,G-5,10,10,metal,'mount');}}add(k,'Металлический рейлинг '+(arm==='sink'?'мойки':'плиты'),b,s.wall_face_ids[arm],arm==='sink'?0:1);
 }
 {const k=p.rails.magnetic,b=parts(),y=Y+k.from_corner_mm,z=top+k.above_worktop_mm;b.box(X-12,y,z,12,k.length_mm,42,'#424442','magnetic_strip');for(const off of [8,k.length_mm-18])b.box(X-14,y+off,z+16,2,10,10,'#b1b1aa','mount');add(k,'Магнитная планка на плиточной стене',b,s.wall_face_ids.cooking,1);}
 {const k=p.electrical.sink,b=parts(),x=X-k.from_corner_mm,z=top+k.above_worktop_mm;b.box(x-40,Y,z-40,80,10,80,'#deddd6','socket_plate');b.box(x-19,Y+10,z-19,38,3,38,'#303130','socket_recess');add(k,'Розетка на графитовой стене',b,s.wall_face_ids.sink,0);}
 {const k=p.electrical.side,b=parts(),x=X-k.from_cooking_wall_mm,z=top+k.above_worktop_mm; const candidates=r.architecture.filter(q=>q.id.startsWith('face-')&&q.triangles?.length&&q.triangles.flat().every(v=>Math.abs(v[1]-south)<.01)&&Math.min(...q.triangles.flat().map(v=>v[0]))<=x&&Math.max(...q.triangles.flat().map(v=>v[0]))>=x&&Math.max(...q.triangles.flat().map(v=>v[2]))>=z);const wall=candidates[0]?.id??'face-3440234';b.box(x-75,south-10,z-40,150,10,80,'#e5e3d9','double_socket_plate');for(const xx of [x-38,x+38])b.box(xx-17,south-13,z-17,34,3,34,'#454642','socket_recess');add(k,'Двойная розетка на боковой стене',b,wall,0);}
 assert(ids.size===9,'K10 nine physical IDs');r.photo_objects=[...r.photo_objects.filter(q=>!ids.has(q.id)),...made];p.runtime_audit={ids:[...ids],return_span_mm:Y-RY,archive_fridge_id:p.fridge.archive_id,field_verified:false,photo_match_verified:false};
}

function reconstructKitchenDining(db){
 const r=db.records,p=r.kitchen_geometry_audit?.dining_reconstruction;if(!p)return;
 const pts=r.architecture.find(q=>q.id==='face-3440128').triangles.flat(),z=pts[0][2],west=Math.min(...pts.map(v=>v[0])),south=Math.max(...pts.map(v=>v[1])),req=p.owner_request||{},c=p.colors,T=p.table,C=p.chairs,S=p.stool,old=r.objects.find(q=>q.id===p.archive_id);
 const W=req.table_width_mm??T.width_x_mm,D=req.table_depth_mm??T.depth_y_mm,H=req.table_height_mm??T.height_mm,x=west+T.west_offset_mm,y=south-T.y_from_window_mm-D,top=z+H,th=T.top_thickness_mm,leg=T.leg_mm,made=[],ids=new Set();
 const diningIds=new Set([T.id,...C.ids,S.id,p.archive_id]);
 for(const e of r.elevations)if(e.geometry?.faces?.includes(3440219)&&e.geometry.object_details)e.geometry.object_details=e.geometry.object_details.filter(q=>!diningIds.has(q.id));
 function parts(){const ps=[],rs=[];return {ps,rs,box(x,y,z,dx,dy,dz,color,role,meta){assert([x,y,z,dx,dy,dz].every(Number.isFinite)&&dx>0&&dy>0&&dz>0,'K11 positive '+role);ps.push([x,y,z,dx,dy,dz,color,...(meta?[meta]:[])]);rs.push(role);}}}
 function add(id,name,b,refs,extra={}){
  const min=[0,1,2].map(i=>Math.min(...b.ps.map(q=>q[i]))),max=[0,1,2].map(i=>Math.max(...b.ps.map(q=>q[i]+q[i+3]))),ring=[[min[0],min[1]],[max[0],min[1]],[max[0],max[1]],[min[0],max[1]],[min[0],min[1]]];
  assert(!ids.has(id)&&r.photo_objects.every(o=>o.id!==id||o.feature_id===p.id),'K11 stable ID '+id);ids.add(id);
  const obj={id,room:7,name,category:'furniture',feature_id:p.id,source_refs:refs,photos:[2,5],status:'photo_reference_reconstruction',geometry_status:p.status,dimension_status:'calculated_unverified',actual_dimensions_mm:null,actual_coordinates_mm:null,field_verified:false,visibility_role:'furniture',plan_role:'furniture',plan_rings:[ring],preview_bounds:[min,max],parts:b.ps,part_roles:b.rs,...extra};made.push(obj);
  for(const e of r.elevations){if(!e.geometry?.faces?.includes(3440219))continue;const ep=r.architecture.find(q=>q.id==='face-3440219').triangles.flat(),origin=Math.min(...ep.map(v=>v[0])),rect=(a,b,c,d)=>[[a-origin,c],[b-origin,c],[b-origin,d],[a-origin,d],[a-origin,c]];e.geometry.object_details=[...(e.geometry.object_details||[]).filter(q=>q.id!==id&&q.id!==p.archive_id),{id,name,kind:'furniture',rings:[rect(min[0],max[0],min[2],max[2])],facade_parts:b.ps.map((q,i)=>({role:b.rs[i],ring:rect(q[0],q[0]+q[3],q[2],q[2]+q[5])})),status:p.status}];}
  return obj;
 }
 {const b=parts(),inset=38;b.box(x,y,top-th,W,D,th,c.wood,'tabletop');for(const xx of [x+inset,x+W-inset-leg])for(const yy of [y+inset,y+D-inset-leg])b.box(xx,yy,z,leg,leg,H-th,c.wood_end,'table_leg');const L=T.apron_height_mm,bottom=top-th-L;b.box(x+inset+leg,y+inset,bottom,W-2*(inset+leg),22,L,c.wood,'long_apron');b.box(x+inset+leg,y+D-inset-22,bottom,W-2*(inset+leg),22,L,c.wood,'long_apron');for(const xx of [x+inset,x+W-inset-22])b.box(xx,y+inset+leg,bottom,22,D-2*(inset+leg),L,c.wood,'end_apron');add(T.id,'Деревянный обеденный стол',b,p.source_refs,{supersedes_archive_ids:[p.archive_id],dining_top_material:T.material??null,...([req.table_width_mm,req.table_depth_mm,req.table_height_mm].every(Number.isFinite)?{actual_dimensions_mm:[W,D,H],dimension_status:'owner_measured_envelope_position_unverified'}:{})});}
 const chairCount=req.chair_count??C.ids.length;assert(Number.isInteger(chairCount)&&chairCount>=3&&chairCount<=4,'K11 chair inventory supported');
 for(let i=0;i<C.ids.length;i++){if(chairCount===3&&C.ids[i]===C.archive_only_candidate_id)continue;
  const id=C.ids[i],b=parts(),north=i<2,xx=x+C.center_offsets_x_mm[i%2]-C.width_mm/2,yy=north?y+C.tuck_mm-C.depth_mm:y+D-C.tuck_mm,cw=C.width_mm,cd=C.depth_mm,seat=z+C.seat_height_mm,post=30,backY=north?yy:yy+cd-post,frontY=north?yy+cd-post:yy;
  for(const X of [xx,xx+cw-post]){b.box(X,frontY,z,post,post,C.seat_height_mm-C.seat_thickness_mm,c.wood_end,'front_leg');b.box(X,backY,z,post,post,C.height_mm,c.wood_end,'back_post');}
  b.box(xx+post,yy+post,seat-C.seat_thickness_mm,cw-2*post,cd-2*post,C.seat_thickness_mm,c.seat,'seat');
  for(const h of [540,675,820])b.box(xx+post,backY,z+h,cw-2*post,post,45,c.wood,'back_slat');
  for(const Y of [frontY,backY])b.box(xx+post,Y,z+175,cw-2*post,post,22,c.wood_end,'chair_stretcher');
  b.box(xx+post+8,yy+post+8,seat,cw-2*post-16,cd-2*post-16,32,c.cushion,'green_seat_cushion',{rounding_mm:12});
  add(id,'Деревянный стул '+(i+1),b,['K-photo-03','K-photo-06',88],{inventory_status:req.chair_count!=null?'owner_confirmed_count_individual_placement_unverified':id===C.archive_only_candidate_id?'archive_candidate_not_individually_visible':'photo_observed_chair_type'});
 }
 {const b=parts(),cx=x+W+S.from_table_end_mm,cy=y+S.offset_y_mm,rad=S.diameter_mm/2;b.box(cx-rad,cy-rad,z+S.height_mm-25,2*rad,2*rad,25,c.stool_seat,'round_stool_seat',{shape:'cylinder',axis:'z'});for(let i=0;i<3;i++){const a=i*2*Math.PI/3-Math.PI/2,X=cx+Math.cos(a)*108,Y=cy+Math.sin(a)*108;b.box(X-15,Y-15,z,30,30,S.height_mm-25,c.wood_end,'stool_leg',{shape:'cylinder',axis:'z'});}add(S.id,'Круглый деревянный табурет',b,['K-photo-03','K-photo-06']);}
 const overlap=(a,b)=>[0,1,2].every(i=>Math.min(a[i]+a[i+3],b[i]+b[i+3])-Math.max(a[i],b[i])>1e-6);
 for(let i=0;i<made.length;i++){const o=made[i];assert(o.preview_bounds[0][0]>=west&&o.preview_bounds[1][1]<=south&&o.preview_bounds[0][2]===z,'K11 floor and wall '+o.id);for(let j=i+1;j<made.length;j++)for(const a of o.parts)for(const b of made[j].parts)assert(!overlap(a,b),'K11 furniture solid collision '+o.id+'/'+made[j].id);}
 assert(old,'K11 archive group');old.current_model=false;old.source_status='superseded_photo_representation';old.render_suppressed_by=T.id;db.meta.skip_asset_ids=[...new Set([...db.meta.skip_asset_ids,old.id])];r.photo_objects=[...r.photo_objects.filter(q=>q.feature_id!==p.id),...made];p.runtime_audit={ids:[...ids],floor_z_mm:z,archive_id:old.id,wall_clearance_mm:x-west,field_verified:false,photo_match_verified:false};
}

// K12: visible wood board and heating fixtures, derived from existing
// aperture and photo; never substitute these estimates for owner dimensions.
function reconstructKitchenWindowZone(db){
 const r=db.records,p=r.kitchen_geometry_audit?.window_zone_reconstruction;if(!p)return;
 const s=p.sill,old=r.objects.find(q=>q.id===s.archive_id),frame=r.objects.find(q=>q.id===s.frame_archive_id);
 const support=r.architecture.find(q=>q.id===s.support_face_id),wall=r.architecture.find(q=>q.id==='face-3440219');
 const room=r.rooms.find(q=>q.id===7),floor=r.architecture.find(q=>q.id==='face-'+room.geometry.floor_id);
 assert(old&&frame&&support&&wall&&floor,'K12 canonical window sources');
 const pts=support.triangles.flat(),[lo,hi]=ext(pts,0),[wallY,supportEnd]=ext(pts,1),base=pts[0][2],floorZ=floor.triangles[0][0][2];
 const west=room.geometry.bounds[0],ceiling=room.geometry.ceiling.world_z_mm;
 assert(pts.every(q=>q[2]===base)&&wall.triangles.flat().every(q=>q[1]===wallY),'K12 shared sill and wall planes');
 const ids=new Set([s.id,p.radiator.id,p.pipes.id]),made=[];
 function add(id,name,parts,roles,extra={}){
  assert(parts.every(q=>q.slice(0,6).every(Number.isFinite)&&q.slice(3,6).every(v=>v>0)),'K12 positive geometry '+id);
  assert(r.photo_objects.every(q=>q.id!==id||q.feature_id===p.id),'K12 stable id '+id);
  const min=[0,1,2].map(i=>Math.min(...parts.map(q=>q[i]))),max=[0,1,2].map(i=>Math.max(...parts.map(q=>q[i]+q[i+3]))),ring=[[min[0],min[1]],[max[0],min[1]],[max[0],max[1]],[min[0],max[1]]];
  const obj={id,room:7,name,category:'fixture',feature_id:p.id,source_refs:p.source_refs.slice(),status:'photo_reference_reconstruction',source_status:p.status,geometry_status:p.status,dimension_status:'calculated_unverified',actual_dimensions_mm:null,actual_coordinates_mm:null,field_verified:false,visibility_role:'fixed_equipment',plan_role:'fixed_equipment',plan_rings:[[...ring,ring[0]]],preview_bounds:[min,max],parts,part_roles:roles,...extra};
  made.push(obj);
  for(const e of r.elevations.filter(q=>q.geometry?.faces?.includes(3440219))){
   const origin=ext(wall.triangles.flat(),0)[0],rect=(a,b,c,d)=>[[a-origin,c],[b-origin,c],[b-origin,d],[a-origin,d],[a-origin,c]];
   e.geometry={...e.geometry,object_details:[...(e.geometry.object_details||[]).filter(q=>q.id!==id&&q.id!==s.archive_id),{id,name,kind:'fixture',rings:[rect(min[0],max[0],min[2],max[2])],facade_parts:parts.map((q,i)=>({role:roles[i],ring:rect(q[0],q[0]+q[3],q[2],q[2]+q[5])})),status:p.status}]};
  }
  return obj;
 }
 const front=old.min[1],rear=frame.min[1],th=old.max[2]-old.min[2],top=base+th;
 assert(front<wallY&&rear>wallY&&rear<=supportEnd&&th>0,'K12 board meets original frame and reveal');
 const ring=[[lo,front],[hi,front],[hi,rear],[lo,rear]];
 add(s.id,'Деревянный подоконник кухни',[[lo,front,base,hi-lo,rear-front,th,s.material.fallback_css]],['wood_sill_board'],{supersedes_archive_ids:[s.archive_id],window_sill_shell:{rects:[[lo,front,hi,rear,'long_x']],boundary:ring,hole_boundaries:[],z0:base,z1:top,material:s.material},window_sill:{parent_window_id:3439242,working_projection_mm:wallY-front,working_reveal_depth_mm:rear-wallY,actual_dimensions_mm:null}});
 old.current_model=false;old.source_status='superseded_photo_representation';old.render_suppressed_by=s.id;db.meta.skip_asset_ids=[...new Set([...db.meta.skip_asset_ids,s.archive_id])];
 const R=p.radiator,x=lo+R.from_window_left_mm,z=floorZ+R.above_floor_mm,W=R.width_mm,H=R.height_mm,D=R.depth_mm,back=wallY-R.wall_gap_mm,y=back-D;
 assert(x>lo&&x+W<hi&&z+H<base&&R.ribs>0,'K12 radiator fits below existing aperture');
 const parts=[],roles=[],put=(a,b,c,w,d,h,col,role,meta)=>{parts.push([a,b,c,w,d,h,col,...(meta?[meta]:[])]);roles.push(role);};
 put(x,y+12,z,W,D-12,H-18,'#d7d4ca','panel');
 for(let i=0;i<R.ribs;i++){const pitch=W/R.ribs;put(x+i*pitch+pitch*.13,y,z+22,pitch*.68,12,H-44,'#e5e1d8','pressed_vertical_rib');}
 put(x,y+4,z+H-18,W,D-8,18,'#d2d0c7','top_grille');
 for(let i=0;i<2;i++)put(x+65+i*(W-130),back,z+140,24,R.wall_gap_mm,32,'#c7c4bc','wall_mount');
 add(R.id,'Белый панельный радиатор кухни',parts,roles,{source_refs:['K-photo-06','face-3440219'],radiator_actual_profile:null});
 const P=p.pipes,dp=P.diameter_mm,pipeParts=[],pipeRoles=[],pipeY=wallY-P.wall_offset_mm-dp/2;
 for(let i=0;i<P.west_offsets_mm.length;i++){
  const px=west+P.west_offsets_mm[i],low=floorZ+P.lower_visible_above_floor_mm[i];
  pipeParts.push([px-dp/2,pipeY,low,dp,dp,ceiling-low,'#dedbd0',{shape:'cylinder',axis:'z'}]);pipeRoles.push('visible_vertical_pipe');
 }
 add(P.id,'Две видимые отопительные трубы кухни',pipeParts,pipeRoles,{source_refs:['K-photo-06','face-3440219'],hidden_routing:null,plan_rings:pipeParts.map(q=>[[q[0],q[1]],[q[0]+q[3],q[1]],[q[0]+q[3],q[1]+q[4]],[q[0],q[1]+q[4]],[q[0],q[1]]])});
 const intersects=(a,b)=>[0,1,2].every(i=>Math.min(a[i]+a[i+3],b[i]+b[i+3])-Math.max(a[i],b[i])>1e-6);
 for(const a of made)for(const b of r.photo_objects.filter(q=>q.room===7&&!ids.has(q.id)))for(const A of a.parts)for(const B of b.parts)assert(!intersects(A,B),'K12 fixture intersects existing object '+a.id+'/'+b.id);
 r.photo_objects=[...r.photo_objects.filter(q=>q.feature_id!==p.id),...made];
 p.runtime_audit={ids:[...ids],sill_width_mm:hi-lo,sill_depth_mm:rear-front,sill_thickness_mm:th,sill_front_projection_mm:wallY-front,frame_contact_residual_mm:rear-frame.min[1],floor_to_sill_mm:base-floorZ,field_verified:false,photo_match_verified:false};
}

function reconstructKitchenUpperStorage(db){
 const r=db.records,a=r.kitchen_geometry_audit,p=a?.upper_storage_reconstruction,s=a?.cabinet_reconstruction;if(!p)return;
 const face=id=>r.architecture.find(q=>q.id===id),g=face(s.wall_face_ids.sink).triangles.flat(),c=face(s.wall_face_ids.cooking).triangles.flat();
 const floor=face('face-3440128').triangles[0][0][2],X=c[0][0],Y=g[0][1],entrance=Math.min(...g.map(v=>v[0])),cookEnd=Math.max(...c.map(v=>v[1]));
 const made=[],ids=new Set([p.cabinet.id,...p.shelves.map(v=>v.id)]);
 function build(cfg,arm,name,parts,partRoles){
  assert(parts.every(q=>q.slice(0,6).every(Number.isFinite)&&q.slice(3,6).every(v=>v>0)),'K09 upper positive parts');
  const min=[0,1,2].map(i=>Math.min(...parts.map(q=>q[i]))),max=[0,1,2].map(i=>Math.max(...parts.map(q=>q[i]+q[i+3])));
  const ring=[[min[0],min[1]],[max[0],min[1]],[max[0],max[1]],[min[0],max[1]],[min[0],min[1]]];
  made.push({id:cfg.id,room:7,name,category:'furniture',feature_id:p.id,source_refs:arm==='cooking'?['K-photo-01','K-photo-02',s.wall_face_ids.cooking]:['K-photo-03','K-photo-04',s.wall_face_ids.sink],photos:arm==='cooking'?[0,1]:[2,3],status:'photo_reference_reconstruction',geometry_status:p.status,dimension_status:'calculated_unverified',actual_dimensions_mm:null,actual_coordinates_mm:null,field_verified:false,visibility_role:'furniture',plan_role:'overhead',plan_rings:[ring],preview_bounds:[min,max],parts,part_roles:partRoles});
  const axis=arm==='cooking'?1:0;
  for(const e of r.elevations){if(!e.geometry?.faces?.includes(Number(s.wall_face_ids[arm].slice(5))))continue;const pts=(e.geometry.faces||[]).flatMap(id=>face('face-'+id)?.triangles.flat()||[]);if(!pts.length)continue;const origin=Math.min(...pts.map(v=>v[axis])),rect=(lo,hi,z,Z)=>[[lo-origin,z],[hi-origin,z],[hi-origin,Z],[lo-origin,Z],[lo-origin,z]];
   const b=parts.map(q=>rect(q[axis],q[axis]+q[axis+3],q[2],q[2]+q[5]));
   e.geometry.object_details=[...(e.geometry.object_details||[]).filter(q=>q.id!==cfg.id),{id:cfg.id,name,kind:'furniture',rings:[rect(min[axis],max[axis],min[2],max[2])],facade_parts:b.map((ring,i)=>({role:partRoles[i],ring})),status:p.status}];
  }
 }
 {const k=p.cabinet,t=k.panel_mm,gap=k.reveal_mm,L=Y+k.from_corner_mm,R=L+k.width_mm,z=floor+k.bottom_mm,Z=z+k.height_mm,F=X-k.depth_mm,mid=(L+R)/2,parts=[],partRoles=[];
 const add=(x,y,b,dx,dy,dz,color,role)=>{parts.push([x,y,b,dx,dy,dz,color]);partRoles.push(role);};
 assert(R<cookEnd&&L>Y&&k.depth_mm>2*t&&k.width_mm>4*t&&k.height_mm>2*t,'K09 cabinet fits cooking wall');
 const body='#adb8be',front='#bbc6cc',metal='#9a9b97';
 add(F+t,L,z,k.depth_mm-t,t,k.height_mm,body,'side_left');add(F+t,R-t,z,k.depth_mm-t,t,k.height_mm,body,'side_right');
 add(F+t,L+t,z,k.depth_mm-t,k.width_mm-2*t,t,body,'bottom');add(F+t,L+t,Z-t,k.depth_mm-t,k.width_mm-2*t,t,body,'top');
 add(X-t,L+t,z+t,t,k.width_mm-2*t,k.height_mm-2*t,body,'back');
 for(const [lo,hi,i] of [[L+gap/2,mid-gap/2,0],[mid+gap/2,R-gap/2,1]]){
  add(F,lo,z+gap/2,t,hi-lo,k.height_mm-gap,front,'door_'+i);
  const h=(lo+hi)/2-k.handle_span_mm/2,zz=z+32;
  add(F-k.handle_projection_mm,h,zz,5,k.handle_span_mm,5,metal,'handle_'+i);
  for(const yy of [h,h+k.handle_span_mm-5])add(F-k.handle_projection_mm+5,yy,zz,k.handle_projection_mm-5,5,5,metal,'handle_mount_'+i);
 }
 build(k,'cooking','Верхний кухонный шкаф, две створки',parts,partRoles);}
 const sh=p.shelf_profile;
 for(const [i,k] of p.shelves.entries()){
  const L=entrance+k.from_entrance_end_mm,R=L+k.width_mm,z=floor+k.top_mm-sh.thickness_mm,parts=[[L,Y,z,k.width_mm,k.depth_mm,sh.thickness_mm,sh.wood_css]],partRoles=['wood_shelf'];
  assert(R<X&&L>entrance&&k.width_mm>2*sh.bracket_margin_mm+sh.bracket_width_mm&&k.depth_mm>sh.bracket_plate_mm,'K09 shelf fits graphite wall');
  for(const xx of [L+sh.bracket_margin_mm,R-sh.bracket_margin_mm-sh.bracket_width_mm]){
   parts.push([xx,Y,z-sh.bracket_height_mm,sh.bracket_width_mm,sh.bracket_plate_mm,sh.bracket_height_mm,sh.bracket_css],[xx,Y+sh.bracket_plate_mm,z-sh.bracket_plate_mm,sh.bracket_width_mm,k.depth_mm-sh.bracket_plate_mm,sh.bracket_plate_mm,sh.bracket_css]);partRoles.push('bracket_wall','bracket_horizontal');
  }
  build(k,'sink','Деревянная полка '+(i+1),parts,partRoles);
 }
 assert(ids.size===made.length&&r.photo_objects.every(o=>!ids.has(o.id)||o.feature_id===p.id),'K09 upper stable IDs');
 r.photo_objects=[...r.photo_objects.filter(o=>!ids.has(o.id)),...made];
 p.runtime_audit={source_face_ids:[s.wall_face_ids.cooking,s.wall_face_ids.sink],object_ids:made.map(o=>o.id),field_verified:false,photo_match_verified:false};
}

function reconstructKitchenCabinetry(db){
 const r=db.records,s=r.kitchen_geometry_audit?.cabinet_reconstruction;if(!s?.modules?.length)return;
 const p=s.working_profile,old=id=>r.objects.find(o=>o.id===id),face=id=>r.architecture.find(q=>q.id===id);
 const floor=face('face-3440128').triangles[0][0][2],arms={sink:{axis:0,d:1,sign:-1},cooking:{axis:1,d:0,sign:1}};
 const all=[...s.modules.map(m=>m.archive_id),...s.retained_archive_ids].map(old);
 assert(all.every(Boolean),'K06 archive identity');
 const obs=s.owner_request??{},archiveTop=all.map(o=>o.max[2]).sort((a,b)=>a-b)[Math.floor(all.length/2)];
 const thickness=obs.actual_worktop_thickness_mm??p.worktop_thickness_mm??null,worktopTop=obs.actual_worktop_height_mm==null?null:floor+obs.actual_worktop_height_mm;
 const top=worktopTop!=null&&thickness!=null?worktopTop-thickness:archiveTop,height=top-floor,base=floor+(obs.actual_plinth_height_mm??height*p.plinth_height_fraction);
 if(worktopTop!=null&&thickness!=null)assert(thickness>0&&top>base,'K06 worktop vertical chain');
 assert(height>0&&base>floor&&base<top&&p.reveal_mm>0&&p.front_thickness_mm>0&&p.plinth_setback_mm>p.front_thickness_mm,'K06 profile');
 const made=[],audit=[];
 const layout=s.working_cooking_front_photo,sinkLayout=s.working_sink_front_photo,wallPlane=arm=>face(s.wall_face_ids[arm]).triangles[0][0][arms[arm].d];
 const worktopDepth=arm=>obs.actual_depths_mm?.[arm==='cooking'?0:1]??null;
 const armDepth=arm=>{const a=arms[arm],ds=s.modules.filter(v=>v.arm===arm&&!v.special).map(v=>{const o=old(v.archive_id);return o.max[a.d]-o.min[a.d];}).sort((u,v)=>u-v);const measured=worktopDepth(arm);return measured==null?ds[Math.floor(ds.length/2)]:measured-(p.worktop_front_overhang_mm??0);};
 const sinkFront=wallPlane('sink')+armDepth('sink'),cookingFront=wallPlane('cooking')-armDepth('cooking');
 const armIndex=arm=>arm==='cooking'?0:1;
 const frontLength=arm=>obs.actual_front_arm_lengths_mm?.[armIndex(arm)]??null;
 const opposite=arm=>arm==='cooking'?'sink':'cooking';
 const derivedArmLength=arm=>frontLength(arm)==null||worktopDepth(opposite(arm))==null?null:frontLength(arm)+worktopDepth(opposite(arm));
 const wallSpan=obs.sink_wall_span_observation?.actual_finished_wall_span_mm,overhang=obs.sink_worktop_overhang_observation?.estimated_end_overhang_mm;
 const sinkRearEstimate=Number.isFinite(wallSpan)&&Number.isFinite(overhang)?wallSpan+overhang:null;
 if(sinkRearEstimate!=null)assert(wallSpan>0&&sinkRearEstimate>0,'K04 owner approximate rear length');
 const contact=obs.cooking_wall_contact_observation;
 const contactFace=contact?face(contact.end_wall_face_id):null,contactY=contactFace?.triangles?.[0]?.[0]?.[1];
 if(contact)assert(Number.isFinite(contactY)&&contactFace.triangles.flat().every(q=>Math.abs(q[1]-contactY)<1e-6)&&Number.isFinite(contact.working_gap_mm)&&contact.working_gap_mm>=0,'K04-Q09 planar end wall');
 const cookingRearEstimate=contact?contactY-wallPlane('sink')-contact.working_gap_mm:null;
 const armLength=arm=>obs.actual_arm_lengths_mm?.[armIndex(arm)]??(arm==='sink'?sinkRearEstimate:cookingRearEstimate)??derivedArmLength(arm);
 const cookingEnd=armLength('cooking')==null?old(93).max[1]:wallPlane('sink')+armLength('cooking'),sinkEnd=armLength('sink')==null?Math.min(...s.modules.filter(m=>m.arm==='sink').map(m=>old(m.archive_id).min[0])):wallPlane('cooking')-armLength('sink');
 assert(cookingEnd>sinkFront&&sinkEnd<cookingFront,'K06 valid arm length');
 const cookingBreakpoints=layout?.normalized_breakpoints.slice();
 if(cookingBreakpoints&&obs.actual_cooking_narrow_front_width_mm!=null){
  const first=(obs.actual_cooking_narrow_front_width_mm+p.reveal_mm)/(cookingEnd-sinkFront),archiveFirst=cookingBreakpoints[1];
  assert(obs.actual_cooking_narrow_front_width_mm>0&&first>0&&first<1&&archiveFirst>0&&archiveFirst<1,'K06 valid measured narrow front');
  for(let i=1;i<cookingBreakpoints.length;i++)cookingBreakpoints[i]=first+(1-first)*(cookingBreakpoints[i]-archiveFirst)/(1-archiveFirst);
 }
 const ovenCfg=r.kitchen_geometry_audit?.major_appliances_reconstruction;
 if(cookingBreakpoints&&ovenCfg&&obs.actual_appliance_outer_offsets_mm?.cooking&&obs.actual_appliance_outer_dimensions_mm?.cooking_hob){
  const idx=layout.left_to_right_archive_ids.indexOf(ovenCfg.oven.archive_module_id),span=cookingEnd-sinkFront,offset=obs.actual_appliance_outer_offsets_mm.cooking.from_free_end_mm+obs.actual_appliance_outer_dimensions_mm.cooking_hob[0]/2,width=ovenCfg.owner_request?.oven_visible_width_mm==null?ovenCfg.oven.working_module_width_mm:ovenCfg.owner_request.oven_visible_width_mm+p.reveal_mm;
  assert(idx>0&&idx<cookingBreakpoints.length-2,'K08 oven cabinet index');cookingBreakpoints[idx]=(offset-width/2)/span;cookingBreakpoints[idx+1]=(offset+width/2)/span;
  assert(cookingBreakpoints.every((v,i,a)=>i===0||v>a[i-1]),'K08 aligned oven fits cabinet chain');
 }
 if(layout)assert(cookingEnd>sinkFront&&layout.normalized_breakpoints.length===layout.left_to_right_archive_ids.length+1&&layout.normalized_breakpoints[0]===0&&layout.normalized_breakpoints.at(-1)===1&&layout.normalized_breakpoints.every((v,i,a)=>i===0||v>a[i-1]),'K06 photo chain');
 for(const [arm,a] of Object.entries(arms)){
  const wall=face(s.wall_face_ids[arm]).triangles.flat(),plane=wall[0][a.d];
  assert(wall.every(v=>Math.abs(v[a.d]-plane)<.01),'K06 physical wall');
  const units=s.modules.filter(m=>m.arm===arm).map(m=>{const o=old(m.archive_id);return {m,o,lo:o.min[a.axis],hi:o.max[a.axis]};}).sort((u,v)=>u.lo-v.lo);
  const depth=armDepth(arm),front=plane-a.sign*depth;
  if(layout&&arm==='cooking'){for(const u of units){const i=layout.left_to_right_archive_ids.indexOf(u.m.archive_id);assert(i>=0,'K06 photo ID');const b=cookingBreakpoints;u.lo=cookingEnd-(cookingEnd-sinkFront)*b[i+1];u.hi=cookingEnd-(cookingEnd-sinkFront)*b[i];}units.sort((u,v)=>u.lo-v.lo);}
  if(sinkLayout&&arm==='sink'){
   const b=sinkLayout.normalized_breakpoints,end=sinkEnd,span=cookingFront-end;
   assert(span>0&&b.length===sinkLayout.left_to_right_archive_ids.length+1&&b[0]===0&&b.at(-1)===1&&b.every((v,i)=>i===0||v>b[i-1])&&sinkLayout.corner_fixed_strip_fraction>0&&sinkLayout.corner_fixed_strip_fraction<b[1],'K06 sink photo chain');
   for(const u of units){const i=sinkLayout.left_to_right_archive_ids.indexOf(u.m.archive_id);assert(i>=0,'K06 sink photo ID');u.lo=cookingFront-span*b[i+1];u.hi=cookingFront-span*b[i];u.corner_strip_mm=u.m.archive_id===sinkLayout.corner_fixed_strip_archive_id?span*sinkLayout.corner_fixed_strip_fraction:0;}
   units.sort((u,v)=>u.lo-v.lo);
  }
  assert(depth>p.plinth_setback_mm,'K06 depth');
  for(let i=1;i<units.length;i++){const u=units[i-1],v=units[i];if(u.hi>v.lo){const seam=(u.hi+v.lo)/2;u.hi=seam;v.lo=seam;}}
  if(arm==='sink'){const u=units.at(-1);u.hi=layout?cookingFront:Math.min(u.hi,old(96).min[0]);}
  for(const {m,o,lo,hi,corner_strip_mm=0} of units){
   const W=hi-lo,id=17000+o.id,parts=[],roles=[];
   const world=(t,d,z)=>arm==='sink'?[lo+t,front-d,z]:[front+d,lo+t,z];
   function add(t0,t1,d0,d1,z0,z1,color,role,meta){
    const A=world(t0,d0,z0),B=world(t1,d1,z1),q=A.map((v,i)=>Math.min(v,B[i])),extents=A.map((v,i)=>Math.abs(v-B[i]));
    assert(extents.every(v=>v>0),'K06 positive '+role);
    assert(Array.isArray(color)&&color.length===4&&color.every(v=>Number.isInteger(v)&&v>=0&&v<=255)&&color[3]===255,'K06 opaque RGBA '+role);
    const hex='#'+color.slice(0,3).map(v=>v.toString(16).padStart(2,'0')).join('');
    const part=[...q,...extents,hex];if(meta)part.push(meta);parts.push(part);roles.push(role);return part;
   }
   const g=p.reveal_mm,t=p.front_thickness_mm,activeW=W-corner_strip_mm;
   assert(activeW>g&&(!corner_strip_mm||corner_strip_mm>g),'K06 active front width');
   const hidden=m.special==='corner'?wallPlane('sink')-lo:0;
   assert(hidden<=0,'K06 corner envelope');
   add(hidden,W,t,depth,base,top,p.body_rgba,'carcass');
   add(hidden,W,p.plinth_setback_mm,depth,floor,base,p.plinth_rgba,'recessed_plinth');
   if(hidden<0)add(hidden,0,0,t,base,top,p.body_rgba,'corner_hidden_return');
   if(corner_strip_mm)add(activeW+g/2,W-g/2,0,t,base+g/2,top-g/2,p.front_rgba,'front_fixed_corner_strip');
   const n=m.panels.length,span=(top-base)/n,rows=[],drawerTop=base+(top-base)*(p.oven_drawer_fraction??.16);
   for(let i=0;i<n;i++){
    const high=(m.special==='oven_drawer'?drawerTop:top-i*span)-g/2,low=(m.special==='oven_drawer'?base:top-(i+1)*span)+g/2,kind=m.panels[i];
    add(g/2,activeW-g/2,0,t,low,high,p.front_rgba,'front_'+i);
    rows.push({index:i,kind,span_z_mm:[low,high],opening_status:'unknown'});
    if(kind==='knob'){
     const z=(low+high)/2,c=activeW/2,rad=p.knob_diameter_mm/2,projection=p.knob_projection_mm,stem=projection*.55,axis=arm==='sink'?'y':'x';
     add(c-5,c+5,-stem,0,z-5,z+5,p.handle_rgba,'knob_stem_'+i,{shape:'cylinder',axis});
     add(c-rad,c+rad,-projection,-stem,z-rad,z+rad,p.handle_rgba,'knob_head_'+i,{shape:'cylinder',axis});
    }else if(kind==='pull'){
     const c=activeW/2,z=high-Math.min(32,(high-low)/4),radius=p.pull_radius_mm,half=Math.min(p.pull_span_mm/2,activeW/3),projection=p.pull_projection_mm;
     const q=add(c-half-radius,c+half+radius,-projection,0,z-radius,z+radius,p.handle_rgba,'pull_'+i);
     const pts=[[c-half,-radius,z],[c-half,-projection+radius+4,z],[c-half+4,-projection+radius,z],[c+half-4,-projection+radius,z],[c+half,-projection+radius+4,z],[c+half,-radius,z]];
     q.push({shape:'tube_path',radius_mm:radius,points:pts.map(v=>world(...v).map((w,j)=>(w-q[j])/q[j+3]))});
    }
   }
   if(m.special==='oven_drawer'){
    const low=drawerTop+g/2,high=top-g/2,L=g/2,R=W-g/2,band=high-(high-low)*p.oven_control_fraction,border=Math.min(W*.07,(band-low)*.1),glassLow=low+border,glassHigh=band-border;
    assert(glassHigh>glassLow&&R-L>2*border,'K06 oven photo facade');
    const metal=p.oven_metal_rgba,glass=p.oven_glass_rgba,control=p.oven_control_rgba;
    add(L,R,0,t,band,high,metal,'oven_metal_control_band');
    add(L,R,0,t,low,glassLow,metal,'oven_metal_bottom');
    add(L,R,0,t,glassHigh,band,metal,'oven_metal_top');
    add(L,L+border,0,t,glassLow,glassHigh,metal,'oven_metal_left');
    add(R-border,R,0,t,glassLow,glassHigh,metal,'oven_metal_right');
    add(L+border,R-border,2,t,glassLow,glassHigh,glass,'oven_glass');
    const c=W/2,half=W*.22,cz=(high+band)/2,ch=(high-band)*.25;
    add(c-half,c+half,-1,0,cz-ch,cz+ch,control,'oven_control');
    add(L+border,R-border,-p.pull_projection_mm,-2,band-border*.8,band-border*.35,metal,'oven_metal_handle');
   }
   const corners=[world(hidden,0,floor),world(W,0,floor),world(W,depth,floor),world(hidden,depth,floor)].map(v=>v.slice(0,2));
   made.push({id,room:7,name:'Нижний кухонный корпус '+o.id,category:'furniture',feature_id:s.id,source_refs:[m.photo,o.id,s.wall_face_ids[arm]],supersedes_archive_ids:[o.id],photos:[Number(m.photo.slice(-2))-1],status:'photo_reference_reconstruction',geometry_status:'photo_facade_archived_working_envelope_not_measured',dimension_status:'calculated_unverified',actual_dimensions_mm:null,actual_coordinates_mm:null,field_verified:false,visibility_role:'furniture',plan_role:'furniture',plan_rings:[[...corners,corners[0]]],plan_shape_status:'derived_body_footprint_excludes_handle_projection',parts,part_roles:roles,facade_panels:rows});
   o.current_model=false;o.source_status='superseded_photo_representation';o.render_suppressed_by=id;
   audit.push({id,archive_id:o.id,arm,width_mm:W,depth_mm:depth,front_plane_mm:front,wall_plane_mm:plane,height_mm:height,plinth_height_mm:base-floor,body_bounds_xy_mm:bounds(corners),panels_top_to_bottom:m.panels.slice(),visible_span_mm:[lo,hi],hidden_corner_span_mm:hidden<0?[lo+hidden,lo]:null,fixed_corner_strip_mm:corner_strip_mm,working_source:(layout&&arm==='cooking'||sinkLayout&&arm==='sink')?'photo_ratio_on_archive_working_span':'archive_width_chain',field_verified:false});
  }
 }
 const wallSpanAudit=Object.fromEntries(Object.entries(arms).map(([arm,a])=>{
  const w=face(s.wall_face_ids[arm]).triangles.flat().map(v=>v[a.axis]),min=Math.min(...w),max=Math.max(...w),end=arm==='cooking'?cookingEnd:sinkEnd,corner=wallPlane(opposite(arm));
  const lo=Math.min(corner,end),hi=Math.max(corner,end),contact=Math.max(0,Math.min(hi,max)-Math.max(lo,min));
  return [arm,{source_face_id:s.wall_face_ids[arm],span_mm:max-min,working_arm_length_mm:hi-lo,span_outside_source_face_mm:Math.max(0,hi-lo-contact),field_verified:false}];
 }));
 const ids=new Set(made.map(o=>o.id)),oldIds=s.modules.map(m=>m.archive_id);
 assert(ids.size===made.length&&r.photo_objects.every(o=>!ids.has(o.id)||o.feature_id===s.id),'K06 identity');
 r.photo_objects=[...r.photo_objects.filter(o=>!ids.has(o.id)),...made];
 db.meta.skip_asset_ids=[...new Set([...db.meta.skip_asset_ids,...oldIds])];
 db.meta.photo.archive_hidden_in_preview=[...new Set([...db.meta.photo.archive_hidden_in_preview,...oldIds])];
 s.runtime_audit={floor_z_mm:floor,top_z_mm:top,modules:audit,retained_archive_ids:s.retained_archive_ids.slice(),field_verified:false,photo_match_verified:false,worktop_datums:{top_world_z_mm:worktopTop,underside_world_z_mm:worktopTop==null?null:top,actual_height_mm:obs.actual_worktop_height_mm??null,actual_arm_lengths_mm:obs.actual_arm_lengths_mm??[null,null],actual_front_arm_lengths_mm:obs.actual_front_arm_lengths_mm??[null,null],derived_arm_lengths_mm:['cooking','sink'].map(derivedArmLength),sink_rear_estimate_mm:sinkRearEstimate,sink_rear_estimate_status:sinkRearEstimate==null?null:'owner_approximate_wall_plus_overhang',wall_span_audit:wallSpanAudit,actual_narrow_front_width_mm:obs.actual_cooking_narrow_front_width_mm??null,working_arm_lengths_mm:[cookingEnd-wallPlane('sink'),wallPlane('cooking')-sinkEnd],working_arm_end_world_mm:{cooking:cookingEnd,sink:sinkEnd},actual_depths_mm:obs.actual_depths_mm??[null,null],actual_plinth_height_mm:obs.actual_plinth_height_mm??null,actual_thickness_mm:obs.actual_worktop_thickness_mm??null,working_thickness_mm:thickness,working_front_overhang_mm:p.worktop_front_overhang_mm??null,front_planes_mm:Object.fromEntries(Object.entries(arms).map(([k,a])=>[k,worktopDepth(k)==null?null:wallPlane(k)-a.sign*worktopDepth(k)])),geometry_status:'datums_only_worktop_solid_and_cutouts_pending'}};
 if(contact)s.runtime_audit.worktop_datums.cooking_end_contact_audit={observation_id:contact.id,source_face_id:contact.end_wall_face_id,wall_y_mm:contactY,working_end_y_mm:cookingEnd,working_gap_mm:contactY-cookingEnd,target_working_gap_mm:contact.working_gap_mm,actual_gap_mm:contact.actual_gap_mm,historical_front_derived_rear_mm:derivedArmLength('cooking'),working_rear_mm:cookingEnd-wallPlane('sink'),historical_mapping_residual_mm:cookingEnd-wallPlane('sink')-derivedArmLength('cooking'),source_status:contact.status,field_verified:false};
 for(const e of r.elevations){
  const arm=Object.keys(arms).find(k=>e.geometry?.faces?.includes(Number(s.wall_face_ids[k].slice(5))));if(!arm)continue;
  const a=arms[arm],pts=(e.geometry.faces||[]).flatMap(id=>face('face-'+id)?.triangles.flat()||[]);if(!pts.length)continue;
  const origin=Math.min(...pts.map(v=>v[a.axis]));
  const details=made.filter(o=>audit.find(v=>v.id===o.id).arm===arm).map(o=>{const b=o.parts.map(q=>[q[a.axis]-origin,q[2],q[a.axis]-origin+q[a.axis+3],q[2]+q[5]]);return {id:o.id,name:o.name,kind:'furniture',rings:rectangleOutline(b),facade_parts:b.map(([x,z,X,Z],i)=>({role:o.part_roles[i],ring:[[x,z],[X,z],[X,Z],[x,Z],[x,z]]})),status:'working_photo_estimate'};});
  e.geometry.object_details=[...(e.geometry.object_details||[]).filter(q=>!ids.has(q.id)),...details];
 }
}

/* K07: one measured L-shaped envelope; cutouts and real joint deliberately unresolved.
 * Rectangular parts are bookkeeping footprints only; renderer consumes the exterior shell. */
function kitchenArmDatumCandidates(front,depth,wall,offsets,sizes){
 if(!front?.every(v=>Number.isFinite(v)&&v>0)||front.length!==2||!depth?.every(v=>Number.isFinite(v)&&v>0)||depth.length!==2||!offsets||!sizes)return [];
 const arms=['cooking','sink'],need=arms.map(a=>offsets[a].from_free_end_mm+sizes[a==='cooking'?'cooking_hob':'sink'][0]);
 return [false,true].flatMap(swapped=>[false,true].map(full=>{
  const labelOrder=swapped?[front[1],front[0]]:front.slice(),perpendicularDepth=[depth[1],depth[0]];
  const straight=full?labelOrder.map((v,i)=>v-perpendicularDepth[i]):labelOrder.slice();
  const back=full?labelOrder.slice():labelOrder.map((v,i)=>v+perpendicularDepth[i]);
  const clear=straight.map((v,i)=>v-need[i]),wallExcess=back[1]-wall;
  return {id:(swapped?'swapped':'recorded')+(full?'_full':'_front'),straight_front_mm:straight,back_edge_mm:back,appliance_inner_corner_clearance_mm:clear,sink_back_minus_wall_mm:wallExcess,appliance_fits_straight_arms:clear.every(v=>v>=-1e-8),sink_back_fits_measured_wall_span:wallExcess<=1e-8,field_verified:false};
 }));
}

function reconstructKitchenWorktop(db){
 const r=db.records,s=r.kitchen_geometry_audit?.cabinet_reconstruction,c=s?.worktop_reconstruction,w=s?.runtime_audit?.worktop_datums;
 if(!c||!w)return;
 const x1=w.working_arm_end_world_mm.sink,x3=s.runtime_audit.modules.find(u=>u.arm==='cooking').wall_plane_mm,
 y1=s.runtime_audit.modules.find(u=>u.arm==='sink').wall_plane_mm,y3=w.working_arm_end_world_mm.cooking,
 x2=w.front_planes_mm.cooking,y2=w.front_planes_mm.sink,z0=w.underside_world_z_mm,z1=w.top_world_z_mm;
 assert([x1,x2,x3,y1,y2,y3,z0,z1].every(Number.isFinite)&&x1<x2&&x2<x3&&y1<y2&&y2<y3&&z0<z1,'K07 valid measured contour');
 assert(c.cutouts.cooking===null&&c.cutouts.sink===null,'K07 cutouts not yet implemented');
 const mat=c.material,rects=[[x1,y1,x2,y2,'sink'],[x2,y1,x3,y2,'cooking'],[x2,y2,x3,y3,'cooking']],
 boundary=[[x1,y1],[x2,y1],[x3,y1],[x3,y2],[x3,y3],[x2,y3],[x2,y2],[x1,y2]],ring=[...boundary,boundary[0]];
 const parts=rects.map(([x,y,X,Y])=>[x,y,z0,X-x,Y-y,z1-z0,mat.fallback_css]);
 const area=rects.reduce((sum,[x,y,X,Y])=>sum+(X-x)*(Y-y),0);
 const o={id:c.id,room:7,name:'Столешница кухни (контур без вырезов)',category:'furniture',feature_id:'K07-worktop',source_refs:c.source_refs.slice(),photos:[0,1,2,3],status:'photo_reference_reconstruction',geometry_status:c.status,dimension_status:'owner_measured_front_lengths_depth_height_thickness',actual_dimensions_mm:null,actual_coordinates_mm:null,field_verified:false,visibility_role:'furniture',plan_role:'furniture',plan_rings:[ring],preview_bounds:[[x1,y1,z0],[x3,y3,z1]],parts,part_roles:['sink_envelope','corner_envelope','cooking_envelope'],worktop_shell:{rects,boundary,z0,z1,material:mat,area_mm2:area,cutouts_pending:true}};
 assert(r.photo_objects.every(p=>p.id!==c.id||p.feature_id===o.feature_id),'K07 stable identity');
 r.photo_objects=[...r.photo_objects.filter(p=>p.id!==c.id),o];
 for(const e of r.elevations){
  const arm=['sink','cooking'].find(a=>e.geometry?.faces?.includes(Number(s.wall_face_ids[a].slice(5))));if(!arm)continue;
  const axis=arm==='sink'?0:1,pts=(e.geometry.faces||[]).flatMap(id=>r.architecture.find(q=>q.id==='face-'+id)?.triangles.flat()||[]);if(!pts.length)continue;
  const origin=Math.min(...pts.map(v=>v[axis])),lo=(axis===0?x1:y1)-origin,hi=(axis===0?x3:y3)-origin,poly=[[lo,z0],[hi,z0],[hi,z1],[lo,z1],[lo,z0]];
  e.geometry.object_details=[...(e.geometry.object_details||[]).filter(p=>p.id!==c.id),{id:c.id,name:o.name,kind:'furniture',rings:[poly],facade_parts:[{role:'worktop_edge',ring:poly}],status:c.status}];
 }
 w.geometry_status='working_uncut_outer_envelope_cutouts_pending';
 w.worktop_object_id=c.id;w.worktop_area_mm2=area;
 if(mat.texture_asset){const repeat=mat.physical_repeat_mm??mat.working_repeat_mm;assert(repeat?.length===2&&repeat.every(v=>Number.isFinite(v)&&v>0),'K07 valid material repeat');w.worktop_texture_grid={id:mat.texture_id,grid_mm:[x2,y2,...repeat],z_range_mm:[z0,z1],grain_axis:mat.grain_axis,physical_scale_verified:mat.physical_repeat_mm!=null,status:mat.texture_scale_status};}
 const contact=s.owner_request.sink_wall_contact_observation;
 if(contact){
  const archiveResidual=Math.max(0,w.working_arm_lengths_mm[1]-(r.kitchen_graphite_return_audit?.archive_span_mm??w.wall_span_audit.sink.span_mm));
  w.sink_wall_contact_audit={observation_id:contact.id,owner_expected_gap_mm:contact.gap_mm,observation_status:contact.measurement_status,archive_span_residual_mm:archiveResidual,source_face_id:w.wall_span_audit.sink.source_face_id,working_span_residual_mm:w.wall_span_audit.sink.span_outside_source_face_mm,geometry_status:r.kitchen_graphite_return_audit?'working_measured_wall_with_approximate_end_overhang_not_field_verified':archiveResidual>1e-8?'owner_contact_confirmed_archive_span_conflict_open':'archive_span_covers_arm_contact_not_field_verified',field_verified:false};
 }

 const wallObs=s.owner_request.sink_wall_span_observation;
 if(wallObs){
  const measured=wallObs.actual_finished_wall_span_mm,archive=r.kitchen_graphite_return_audit?.archive_span_mm??w.wall_span_audit.sink.span_mm,working=w.working_arm_lengths_mm[1],front=w.actual_front_arm_lengths_mm,depth=w.actual_depths_mm;
  assert(Number.isFinite(measured)&&measured>0,'K04 owner wall span');
  const alternate=front[0]==null||depth[0]==null?null:front[0]+depth[0];
  w.sink_wall_measurement_audit={observation_id:wallObs.id,source_face_id:wallObs.source_face_id,actual_finished_wall_span_mm:measured,archive_wall_span_mm:archive,owner_minus_archive_mm:measured-archive,working_wall_span_mm:w.wall_span_audit.sink.span_mm,working_wall_residual_mm:w.wall_span_audit.sink.span_mm-measured,working_derived_back_edge_mm:working,working_minus_measured_mm:working-measured,historical_front_derived_back_edge_mm:w.derived_arm_lengths_mm[1],historical_front_minus_working_mm:w.derived_arm_lengths_mm[1]-working,owner_approximate_overhang_mm:s.owner_request.sink_worktop_overhang_observation?.estimated_end_overhang_mm??null,alternate_arm_mapping_back_edge_mm:alternate,alternate_minus_measured_mm:alternate==null?null:alternate-measured,geometry_status:'owner_wall_span_applied_archive_depth_and_historical_front_datum_unresolved',field_verified:false};
 }

 const offsets=s.owner_request.actual_appliance_outer_offsets_mm,sizes=s.owner_request.actual_appliance_outer_dimensions_mm;
 if(w.sink_wall_measurement_audit){
  const audit=w.sink_wall_measurement_audit;
  audit.datum_candidates=kitchenArmDatumCandidates(w.actual_front_arm_lengths_mm,w.actual_depths_mm,audit.actual_finished_wall_span_mm,offsets,sizes);
  audit.datum_candidate_scope='conditional straight orthogonal L; rear edge and wall share starting corner; neither wall endpoint alignment nor label mapping inferred';
  audit.datum_resolution_status=audit.datum_candidates.some(v=>v.appliance_fits_straight_arms&&v.sink_back_fits_measured_wall_span)?'candidate_not_field_verified':'no_candidate_satisfies_both_constraints';
 }
 if(offsets){
  const p=offsets.cooking,m=offsets.sink,[pw,pd]=sizes.cooking_hob,[mw,md]=sizes.sink;
  assert([p.from_free_end_mm,p.from_front_edge_mm,m.from_free_end_mm,m.from_front_edge_mm,pw,pd,mw,md].every(v=>Number.isFinite(v)&&v>=0)&&[pw,pd,mw,md].every(v=>v>0),'K07 valid outer measurements');
  const P=[x2+p.from_front_edge_mm,y3-p.from_free_end_mm-pw,x2+p.from_front_edge_mm+pd,y3-p.from_free_end_mm];
  const M=[x1+m.from_free_end_mm,y2-m.from_front_edge_mm-md,x1+m.from_free_end_mm+mw,y2-m.from_front_edge_mm];
  assert(P[0]>=x2&&P[2]<=x3+1e-8&&P[1]>=y2-1e-8&&P[3]<=y3&&M[0]>=x1&&M[2]<=x2+1e-8&&M[1]>=y1-1e-8&&M[3]<=y2,'K07 appliance exterior must fit respective straight arm');
  w.appliance_outer_placement={cooking:{bounds_xy_mm:P,back_clearance_mm:x3-P[2],inner_corner_clearance_mm:P[1]-y2},sink:{bounds_xy_mm:M,back_clearance_mm:M[1]-y1,inner_corner_clearance_mm:x2-M[2]},status:'owner_measured_outer_rim_bounds_only_cutouts_unverified'};
  if(c.working_appliance_profile)reconstructKitchenInsetAppliances(r,s,c,w,o);

 }

}


/* K07: measured outer rim datums; provisional visual mounting geometry. */
function reconstructKitchenInsetAppliances(r,s,c,w,o){
 const cfg=c.working_appliance_profile,sh=o.worktop_shell,z=sh.z1,loZ=sh.z0;
 const sub=(a,b)=>{const [x,y,X,Y,...rest]=a,[u,v,U,V]=b,p=Math.max(x,u),q=Math.max(y,v),P=Math.min(X,U),Q=Math.min(Y,V);if(P<=p||Q<=q)return [a];return [[x,y,p,Y],[P,y,X,Y],[p,y,P,q],[p,Q,P,Y]].filter(k=>k[2]>k[0]+1e-8&&k[3]>k[1]+1e-8).map(k=>[...k,...rest]);};
 const ring=b=>[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]],area=b=>(b[2]-b[0])*(b[3]-b[1]),inset=(b,n)=>[b[0]+n,b[1]+n,b[2]-n,b[3]-n];
 const applianceIds=new Set([cfg.cooking.id,cfg.sink.id,...(cfg.sink.faucets||[]).map(f=>f.id)]),holes=[],made=[],voids=[];
 const roundRing=(b,rad,n)=>{const [x,y,X,Y]=b;assert(rad>0&&2*rad<Math.min(X-x,Y-y),'K09 rounded profile');return [[X-rad,y+rad],[X-rad,Y-rad],[x+rad,Y-rad],[x+rad,y+rad]].flatMap(([a,c],i)=>Array.from({length:n+1},(_,j)=>{const t=(-.5+i*.5+j*.5/n)*Math.PI;return [a+rad*Math.cos(t),c+rad*Math.sin(t)];}));};
 for(const arm of ['cooking','sink']){
  const p=cfg[arm],b=w.appliance_outer_placement[arm].bounds_xy_mm,hole=inset(b,p.cutout_inset_mm);
  assert(hole[2]>hole[0]&&hole[3]>hole[1]&&p.cutout_inset_mm>0,'K07 valid provisional cutout');
  holes.push({arm,bounds_xy_mm:hole,status:'working_estimate_not_measured'});sh.rects=sh.rects.flatMap(q=>sub(q,hole));
  const depth=arm==='sink'?p.bowl_depth_mm:p.clearance_depth_mm,top=z+p.rim_height_mm,bottom=z-depth,faces=[];
  const point=(x,y,Z)=>[x,y,Z],tri=(A,B,C,color)=>faces.push({vertices:[A,B,C],color}),quad=(A,B,C,D,color)=>{tri(A,B,C,color);tri(A,C,D,color);};
  const flat=(q,Z,color)=>quad(point(q[0],q[1],Z),point(q[2],q[1],Z),point(q[2],q[3],Z),point(q[0],q[3],Z),color);
  const edge=(q,Z0,Z1,color)=>{const rr=ring(q);for(let i=0;i<4;i++){const A=rr[i],B=rr[(i+1)%4];quad([...A,Z0],[...B,Z0],[...B,Z1],[...A,Z1],color);}};
  if(arm==='cooking'){
   flat(b,top,p.plate_css);edge(b,z,top,p.plate_css);
   const cx=b[2]-b[0],cy=b[3]-b[1];
   for(const g of p.burner_layout){const x=b[0]+g.u*cx,y=b[1]+g.v*cy,outer=g.r,inner=outer-p.ring_width_mm;assert(inner>0&&x-outer>b[0]&&x+outer<b[2]&&y-outer>b[1]&&y+outer<b[3],'K08 working ring fit');
    for(let i=0;i<48;i++){const a=i*Math.PI/24,A=(i+1)*Math.PI/24,at=(r,t)=>[x+r*Math.cos(t),y+r*Math.sin(t),top+.15];quad(at(inner,a),at(outer,a),at(outer,A),at(inner,A),p.ring_css);}
   }
  }else{
   // Looking at the graphite wall: photo left = +X, near the inner corner.
   const q=[b[0]+p.bowl_border_mm,b[1]+p.bowl_border_mm,b[0]+(b[2]-b[0])*p.bowl_width_fraction,b[3]-p.bowl_border_mm],f=inset(q,p.bowl_taper_mm);
   assert(q[0]>hole[0]&&q[1]>hole[1]&&q[2]<hole[2]&&q[3]<hole[3]&&f[2]>f[0]&&f[3]>f[1],'K09 working bowl fit');
   const n=p.round_corner_segments,O=roundRing(b,p.outer_corner_radius_mm,n),Q=roundRing(q,p.bowl_corner_radius_mm,n),F=roundRing(f,p.bottom_corner_radius_mm,n),center=[(f[0]+f[2])/2,(f[1]+f[3])/2,bottom];
   for(let i=0;i<Q.length;i++){const j=(i+1)%Q.length;
    quad([...O[i],top],[...O[j],top],[...Q[j],top],[...Q[i],top],p.steel_css);
    quad([...O[i],z],[...O[j],z],[...O[j],top],[...O[i],top],p.steel_css);
    quad([...Q[i],top],[...Q[j],top],[...F[j],bottom],[...F[i],bottom],p.steel_css);
    tri(center,[...F[i],bottom],[...F[j],bottom],p.steel_css);
   }
   for(const tap of p.faucets||[]){
    const fx=b[2]-tap.offset_from_outer_corner_end_mm,fy=b[1]+tap.rear_inset_mm,R=tap.base_radius_mm,h=tap.working_height_mm,reach=tap.reach_mm,color=tap.css;
    assert(fx-R>q[2]&&fx+R<b[2]&&fy-R>b[1]&&fy+R<b[3],'K09 faucet mounts on wing');
    const tf=[],tq=(A,B,C,D)=>{tf.push({vertices:[A,B,C],color},{vertices:[A,C,D],color});};
    const circle=(cx,cy,Z,rad)=>Array.from({length:32},(_,i)=>[cx+rad*Math.cos(i*Math.PI/16),cy+rad*Math.sin(i*Math.PI/16),Z]);
    const L=circle(fx,fy,top,R),U=circle(fx,fy,top+tap.base_height_mm,R);
    for(let i=0;i<L.length;i++){const j=(i+1)%L.length;tq(L[i],L[j],U[j],U[i]);tf.push({vertices:[[fx,fy,top+tap.base_height_mm],U[i],U[j]],color});}
    // Both observed curved spouts point into the bowl, with different heights.
    const dx=(q[0]+q[2])/2-fx,dy=(q[1]+q[3])/2-fy,len=Math.hypot(dx,dy),u=[dx/len,dy/len,0],v=[-u[1],u[0],0],rad=reach/2,peak=top+h-tap.pipe_radius_mm,arcBase=peak-rad;
    const path=[[fx,fy,top+tap.base_height_mm],...Array.from({length:25},(_,i)=>{const a=Math.PI-i*Math.PI/24;return [fx+u[0]*rad*(1+Math.cos(a)),fy+u[1]*rad*(1+Math.cos(a)),arcBase+rad*Math.sin(a)];}),[fx+u[0]*reach,fy+u[1]*reach,arcBase-18]];
    const sections=path.map((C,i)=>{const A=path[Math.max(0,i-1)],B=path[Math.min(path.length-1,i+1)],T=B.map((x,j)=>x-A[j]),n=Math.hypot(...T),t=T.map(x=>x/n),N=[v[1]*t[2],-v[0]*t[2],v[0]*t[1]-v[1]*t[0]];return Array.from({length:20},(_,j)=>{const a=j*Math.PI/10;return C.map((x,k)=>x+tap.pipe_radius_mm*(v[k]*Math.cos(a)+N[k]*Math.sin(a)));});});
    for(let i=0;i<sections.length-1;i++)for(let j=0;j<20;j++){const k=(j+1)%20;tq(sections[i][j],sections[i+1][j],sections[i+1][k],sections[i][k]);}
    const last=sections.at(-1),tip=path.at(-1);for(let j=0;j<20;j++)tf.push({vertices:[tip,last[(j+1)%20],last[j]],color});
    // The local (v,N) frame winds opposite the path tangent. Emit the outer shell.
    // Two side controls are visible in K-photo-04, on opposite sides in world X.
    const lev=tap.working_side_lever;
    if(lev){
     const dir=lev.side_world_x, rr=lev.radius_mm, baseZ=top+lev.axis_height_mm;
     assert(Math.abs(dir)===1&&rr>0&&lev.projection_mm>rr&&lev.rise_mm>rr&&lev.axis_height_mm>rr&&lev.axis_height_mm<tap.base_height_mm,'K09 valid working lever');
     const centers=[[fx+dir*(R-rr),fy,baseZ],[fx+dir*(R+lev.projection_mm-rr),fy,baseZ],[fx+dir*(R+lev.projection_mm),fy,baseZ+rr],[fx+dir*(R+lev.projection_mm),fy,baseZ+lev.rise_mm]];
     const rings=centers.map((C,i)=>{const A=centers[Math.max(0,i-1)],B=centers[Math.min(centers.length-1,i+1)],dx=B[0]-A[0],dz=B[2]-A[2],len=Math.hypot(dx,dz);return Array.from({length:16},(_,j)=>{const a=j*Math.PI/8;return [C[0]-rr*dz/len*Math.sin(a),C[1]+rr*Math.cos(a),C[2]+rr*dx/len*Math.sin(a)];});});
     for(let i=0;i<rings.length-1;i++)for(let j=0;j<16;j++){const h=(j+1)%16;tq(rings[i][j],rings[i][h],rings[i+1][h],rings[i+1][j]);}
     const end=rings.at(-1),C=centers.at(-1);for(let j=0;j<16;j++)tf.push({vertices:[C,end[j],end[(j+1)%16]],color});
    }
    const verts=tf.flatMap(f=>f.vertices),bounds=[0,1,2].map(j=>[Math.min(...verts.map(x=>x[j])),Math.max(...verts.map(x=>x[j]))]),min=bounds.map(x=>x[0]),max=bounds.map(x=>x[1]),foot=ring([min[0],min[1],max[0],max[1]]),name=tap.kind==='main_gooseneck'?'Основной смеситель':'Дополнительный кран';
    made.push({id:tap.id,room:7,name,category:'furniture',feature_id:'K07-inset-appliance',source_refs:['K-photo-04'],photos:[3],status:'photo_reference_reconstruction',geometry_status:'working_photo_shape_not_measured',dimension_status:'calculated_unverified',actual_dimensions_mm:null,actual_coordinates_mm:null,field_verified:false,visibility_role:'furniture',plan_role:'furniture',plan_rings:[[...foot,foot[0]]],preview_bounds:[min,max],parts:[[...min,...max.map((x,i)=>x-min[i]),color]],part_roles:['curved_spout'],kitchen_appliance_faces:tf});
    for(const e of r.elevations){if(!e.geometry?.faces?.includes(Number(s.wall_face_ids.sink.slice(5))))continue;const pts=(e.geometry.faces||[]).flatMap(id=>r.architecture.find(q=>q.id==='face-'+id)?.triangles.flat()||[]);if(!pts.length)continue;const origin=Math.min(...pts.map(v=>v[0])),poly=[[min[0]-origin,min[2]],[max[0]-origin,min[2]],[max[0]-origin,max[2]],[min[0]-origin,max[2]],[min[0]-origin,min[2]]];e.geometry.object_details=[...(e.geometry.object_details||[]).filter(q=>q.id!==tap.id),{id:tap.id,name,kind:'furniture',rings:[poly],facade_parts:[{role:'working_spout_envelope',ring:poly}],status:'working_photo_shape_not_measured'}];}
   }
   // K-photo-04: pressed ridges across the wing toward the bowl, not detached strips.
   const rib=p.working_drainboard_ribs;
   if(rib){
    const L=q[2]+rib.edge_margin_mm,R=b[2]-rib.edge_margin_mm,lo=b[1]+rib.rear_clearance_mm,hi=b[3]-rib.edge_margin_mm;
    assert(R>L&&hi>lo&&rib.count>0&&rib.width_mm<(hi-lo)/(rib.count+1),'K09 working drainboard relief');
    for(let i=1;i<=rib.count;i++){
     const y=lo+(hi-lo)*i/(rib.count+1),Y=[y-rib.width_mm/2,y-rib.width_mm/6,y+rib.width_mm/6,y+rib.width_mm/2],Z=[top,top+p.rib_height_mm,top+p.rib_height_mm,top];
     for(let j=0;j<3;j++)quad([L,Y[j],Z[j]],[R,Y[j],Z[j]],[R,Y[j+1],Z[j+1]],[L,Y[j+1],Z[j+1]],p.rib_css);
     for(const X of [L,R])for(let j=0;j<3;j++)if(Z[j]>top||Z[j+1]>top){
      const A=[X,Y[j],top],B=[X,Y[j+1],top],C=[X,Y[j+1],Z[j+1]],D=[X,Y[j],Z[j]];
      if(X===R){if(Z[j+1]>top)tri(A,B,C,p.rib_css);if(Z[j]>top)tri(A,C,D,p.rib_css);}
      else{if(Z[j+1]>top)tri(A,C,B,p.rib_css);if(Z[j]>top)tri(A,D,C,p.rib_css);}
     }
    }
   }
  }
  voids.push({bounds_xy_mm:hole,z_min_mm:bottom,z_max_mm:loZ});
  const name=arm==='sink'?'Мойка (нержавеющая сталь, крыло слева)':'Варочная панель (чёрное стекло)';
  const hi=arm==='sink'?top+p.rib_height_mm:top+.15,bot=arm==='sink'?bottom:z,foot=ring(b),color=arm==='sink'?p.steel_css:p.plate_css;
  const obj={id:p.id,room:7,name,category:'furniture',feature_id:'K07-inset-appliance',source_refs:cfg.source_refs.slice(),photos:arm==='sink'?[3]:[0,1],status:'photo_reference_reconstruction',geometry_status:cfg.status,dimension_status:'owner_measured_outer_rim_estimated_hidden_geometry',actual_dimensions_mm:null,actual_outer_dimensions_mm:s.owner_request.actual_appliance_outer_dimensions_mm[arm==='sink'?'sink':'cooking_hob'].slice(),actual_coordinates_mm:null,field_verified:false,visibility_role:'furniture',plan_role:'furniture',plan_rings:[[...foot,foot[0]]],preview_bounds:[[b[0],b[1],bot],[b[2],b[3],hi]],parts:[[b[0],b[1],bot,b[2]-b[0],b[3]-b[1],hi-bot,color]],part_roles:['appliance_shell'],kitchen_appliance_faces:faces};
  made.push(obj);
  const axis=arm==='sink'?0:1;for(const e of r.elevations){if(!e.geometry?.faces?.includes(Number(s.wall_face_ids[arm].slice(5))))continue;const pts=(e.geometry.faces||[]).flatMap(id=>r.architecture.find(q=>q.id==='face-'+id)?.triangles.flat()||[]);if(!pts.length)continue;const origin=Math.min(...pts.map(v=>v[axis])),L=b[axis]-origin,R=b[axis+2]-origin,poly=[[L,z],[R,z],[R,hi],[L,hi],[L,z]];e.geometry.object_details=[...(e.geometry.object_details||[]).filter(q=>q.id!==p.id),{id:p.id,name,kind:'furniture',rings:[poly],facade_parts:[{role:'visible_rim',ring:poly}],status:cfg.status}];}
 }
 sh.hole_boundaries=holes.map(h=>ring(h.bounds_xy_mm).reverse());
 sh.area_mm2=sh.rects.reduce((n,q)=>n+area(q),0);sh.working_cutouts=holes;sh.cutouts_pending=true;
 o.name='Столешница кухни (рабочие вырезы)';o.geometry_status='working_measured_outer_envelope_estimated_cutouts';
 o.plan_rings=[o.plan_rings[0],...sh.hole_boundaries.map(q=>[...q,q[0]])];o.parts=sh.rects.map(([x,y,X,Y])=>[x,y,loZ,X-x,Y-y,z-loZ,sh.material.fallback_css]);o.part_roles=o.parts.map(()=> 'worktop_partition');
 w.geometry_status=o.geometry_status;w.worktop_area_mm2=sh.area_mm2;w.working_appliance_cutouts=holes;
 // Clear only the provisional solid envelope, never a measured cabinet panel.
 for(const u of r.photo_objects.filter(q=>s.runtime_audit.modules.some(m=>m.id===q.id))){
  const parts=[],roles=[];
  for(let i=0;i<u.parts.length;i++){
   let pp=[u.parts[i]];const role=u.part_roles[i];
   if(role==='carcass')for(const v of voids)pp=pp.flatMap(p=>{const [x,y,Z,W,D,H,color]=p,h=v.bounds_xy_mm,upper=Z+H,cut=Math.max(Z,v.z_min_mm);if(upper<=cut||v.z_max_mm<=Z||!((x<h[2]&&x+W>h[0])&&(y<h[3]&&y+D>h[1])))return [p];const bottom= cut>Z?[[x,y,Z,W,D,cut-Z,color]]:[];return [...bottom,...sub([x,y,x+W,y+D],h).map(([a,b,A,B])=>[a,b,cut,A-a,B-b,upper-cut,color])];});
   for(const p of pp){parts.push(p);roles.push(role);}
  }
  u.parts=parts;u.part_roles=roles;
 }
 assert(r.photo_objects.every(p=>!applianceIds.has(p.id)||p.feature_id==='K07-inset-appliance'),'K07 appliance stable identity');
 r.photo_objects=[...r.photo_objects.filter(p=>!applianceIds.has(p.id)),...made];
}

// SH-12: replace the old stacked-drawer representation by the two actual
// handleless vertical fronts. The dimensions are explicitly archive-envelope
// working values, not owner measurements or a photogrammetric survey.
function reconstructShowerVanityCabinet(db){
 const r=db.records,survey=db.survey.photo_surveys.find(q=>q.feature_id==='shower-photo-survey-2026-12-16');
 const group=survey?.observed_features?.find(q=>q.id==='shower-vanity-observed')?.archive_surface_groups?.[0],s=group?.working_front_reconstruction;
 if(!s)return;
 const face=id=>{const q=r.architecture.find(q=>q.id===id);assert(q?.triangles.length,'SH-12 missing archive cabinet source '+id);return q;};
 const surfaces=group.surface_ids.map(face),body=s.body_source_ids.flatMap(id=>face(id).triangles.flat());
 const [x,X]=ext(body,0),[y,Y]=ext(body,1),[z,Z]=ext(body,2);
 const panels=s.drawer_source_front_ids.flatMap(id=>face(id).triangles.flat());
 const [a,A]=ext(panels,0),[h,H]=ext(panels,2);
 const depthPts=s.working_panel_depth_source_ids.flatMap(id=>face(id).triangles.flat()),depth=ext(depthPts,1)[1]-ext(depthPts,1)[0];
 const l=a-x,rr=X-A,bottom=h-z,top=Z-H,span=A-a;
 const gap=span*s.working_seam_width_fraction,center=a+span*s.working_seam_center_fraction;
 assert(x<a&&a<center-gap/2&&center+gap/2<A&&A<X&&z<h&&h<H&&H<Z&&Y>y&&depth>0&&s.working_panel_count===2,'SH-12 working archive envelope and photo proportions');
 const parts=[],roles=[],put=(p,role)=>{parts.push(p);roles.push(role);};
 const white='#e5e6e0';
 // Retain the archive body's exact overall extent. Apparent side/top/bottom
 // margins are derived from the old openings, not claimed board thicknesses.
 put([x,y,z,l,Y-y,Z-z,white],'left_carcass');
 put([A,y,z,rr,Y-y,Z-z,white],'right_carcass');
 put([a,y,z,span,Y-y,bottom,white],'bottom_carcass');
 put([a,y,H,span,Y-y,top,white],'top_carcass');
 put([a,Y,h,center-gap/2-a,depth,H-h,white],'left_vertical_front');
 put([center+gap/2,Y,h,A-center-gap/2,depth,H-h,white],'right_vertical_front');
 const id=s.replacement_id,ring=[[x,y],[X,y],[X,Y+depth],[x,Y+depth],[x,y]];
 assert(!r.photo_objects.some(q=>q.id===id&&q.source_group_id!==group.id),'SH-12 replacement ID conflict');
 for(const q of surfaces)q.render_suppressed_by=id;
 const item={id,room:6,name:'Подвесная тумба под раковинами — два вертикальных фасада',category:'furniture',feature_id:'shower-vanity-observed',source_group_id:group.id,source_refs:s.source_refs.slice(),persistent_photo_refs:s.source_refs.slice(),supersedes_archive_surface_ids:group.surface_ids.slice(),photos:[],status:'photo_reference_reconstruction',source_status:s.status,geometry_status:'photo_front_layout_existing_archive_envelope_unmeasured',dimension_status:'calculated_archive_envelope_not_owner_measured',actual_dimensions_mm:null,actual_coordinates_mm:null,field_verified:false,visibility_role:'furniture',plan_role:'furniture',parts,part_roles:roles,part_shapes:parts.map(()=> 'box'),plan_rings:[ring],plan_source_ids:[group.id,...group.surface_ids],plan_shape_status:'derived_from_same_preview_parts_archive_envelope_unmeasured',front_profile:{panel_count:2,orientation:'vertical_side_by_side',visible_applied_handles:false,working_seam_mm:gap,working_panel_depth_mm:depth,working_margin_mm:[l,rr,bottom,top],source_status:s.status,actual_seam_mm:null,actual_panel_thickness_mm:null,back_and_interior_status:'unmodelled_not_observed'}};
 r.photo_objects=[...r.photo_objects.filter(q=>q.id!==id),item];
}

 // K04: retain the photographed existing two-face return, using the
 // measured graphite span relative to the retained cooking wall.
 // Depth and hidden construction remain archive-derived, not measured.

/* SH-Q08: one measured vanity slab and its explicitly provisional interfaces.
 * Photo 02/03: slab against the entry-side end wall, cabinet below, two vessel
 * bowls; photo 01: adjacent curved cabin on the same longitudinal wall.
 * Retain original archive records on reopen; geometry estimates are not facts.
 */
function restoreShowerVanityWorktop(db){
 const r=db.records,a=r.shower_vanity_worktop_source;
 r.architecture=r.architecture.filter(q=>!q.id.startsWith('shower-cabin-photo-'));
 delete r.shower_cabin_photo_audit;
 if(!a)return;
 const copy=v=>JSON.parse(JSON.stringify(v));
 const saved=new Map(a.objects.map(q=>[q.id,q]));r.objects=r.objects.map(q=>saved.has(q.id)?copy(saved.get(q.id)):q);
 if(!a.old_skip)db.meta.skip_asset_ids=db.meta.skip_asset_ids.filter(id=>id!==a.archive_id);
 r.photo_objects=r.photo_objects.filter(q=>q.id!==a.replacement_id);
 r.elevations=r.elevations.map(e=>e.geometry?.object_details?.some(q=>q.feature_id==='SH-Q08-worktop')?{...e,geometry:{...e.geometry,object_details:e.geometry.object_details.filter(q=>q.feature_id!=='SH-Q08-worktop')}}:e);
 delete r.shower_vanity_worktop_source;delete r.shower_vanity_worktop_audit;
}
function reconstructShowerVanityWorktop(db){
 const r=db.records,room=r.rooms.find(q=>q.id===6),o=room?.measurement?.furniture_observations?.countertop,c=o?.working_reconstruction;
 if(!c||o.object_reference!==82)return;
 const copy=v=>JSON.parse(JSON.stringify(v)),obj=id=>r.objects.find(q=>q.id===id),face=id=>r.architecture.find(q=>q.id===id);
 const old=obj(o.object_reference),cabin=obj(c.cabin_id),cabinet=r.photo_objects.find(q=>q.id===c.cabinet_id);
 const floor=face('face-'+room.geometry.floor_id),end=face(c.end_wall_face_id),back=face(c.back_wall_face_id);
 assert(old&&cabin&&cabinet&&floor?.triangles.length&&end?.triangles.length&&back?.triangles.length,'SH-Q08 source identities');
 const x=end.triangles[0][0][0],y=back.triangles[0][0][1],z=floor.triangles[0][0][2],W=o.width_mm,D=o.depth_mm,T=o.thickness_mm,H=o.top_height_mm,X=x+W,Y=y+D,Z=z+H,z0=Z-T;
 const east=ext(floor.triangles.flat(),0)[1],length=room.measurement.contour_observations.length_mm;
 assert([W,D,T,H,length].every(v=>Number.isFinite(v)&&v>0)&&H>T&&X<east&&W<length,'SH-Q08 valid owner dimensions and wall span');
 assert(end.triangles.flat().every(p=>Math.abs(p[0]-x)<1e-6)&&back.triangles.flat().every(p=>Math.abs(p[1]-y)<1e-6),'SH-Q08 wall plane identity');
 const ids=[old.id,cabin.id,...c.dependent_fixture_ids];
 assert(new Set(ids).size===ids.length&&ids.every(id=>obj(id)),'SH-Q08 unique archive source IDs');
 r.shower_vanity_worktop_source={objects:ids.map(id=>copy(obj(id))),archive_id:old.id,replacement_id:c.replacement_id,old_skip:db.meta.skip_asset_ids.includes(old.id)};
 const transform=(q,targetMin,targetMax)=>{
  const sourceMin=q.min.slice(),sourceMax=q.max.slice(),scale=sourceMin.map((v,k)=>(targetMax[k]-targetMin[k])/(sourceMax[k]-v));
  assert(scale.every(v=>Number.isFinite(v)&&v>0),'SH-Q08 positive archive transform');
  const map=p=>p.map((v,k)=>targetMin[k]+(v-sourceMin[k])*scale[k]);
  q.archive_working_transform={source_min_mm:sourceMin,target_min_mm:targetMin.slice(),scale,source_status:'SH-Q08_photo_supported_working_fit_not_field_verified'};
  q.min=targetMin.slice();q.max=targetMax.slice();q.outline=q.outline.map(ring=>ring.map(p=>map(p).map((v,k)=>Math.max(targetMin[k],Math.min(targetMax[k],v)))));
  q.asset_translation_mm=[0,0,0];q.field_verified=false;q.source_status='archive_shape_working_placement_not_measured';
 };
 // Room length is the owner constraint; the current floor span still has a
 // separate residual. No measured cabin width exists: use only its maximum
 // feasible longitudinal envelope, with the original far-wall anchor.
 const available=Math.min(length-W,east-X),oldWidth=cabin.max[0]-cabin.min[0],oldDepth=cabin.max[1]-cabin.min[1];
 const cabinWidth=Math.min(oldWidth,available),lift=cabin.cabin_photo_profile?z+cabin.cabin_photo_profile.working_plinth_height_mm-cabin.min[2]:0,cabinMin=[east-cabinWidth,y,cabin.min[2]+lift],cabinMax=[east,y+oldDepth,cabin.max[2]+lift];
 assert(cabinWidth>0&&cabinMin[0]>=X-1e-7,'SH-Q08 adjacent cabin clearance');
 transform(cabin,cabinMin,cabinMax);
 // Preserve both bowl silhouettes, original relative arrangement in X and Y,
 // and their archive dimensions. Translate only as needed to fit the slab;
 // the true drain seating geometry and individual offsets remain unmeasured.
 const bowls=[5,83].map(obj),taps=[6,84].map(obj),commonDy=Math.min(0,Y-Math.max(...bowls.map(q=>q.max[1])));
 const placements=[];
 for(const q of [...bowls,...taps]){
  const bowl=bowls.includes(q),dy=bowl?commonDy:Math.max(0,y-q.min[1]),dz=Z-q.min[2];
  const a=[q.min[0],q.min[1]+dy,q.min[2]+dz],b=[q.max[0],q.max[1]+dy,q.max[2]+dz];
  assert(a[0]>=x-1e-6&&b[0]<=X+1e-6&&a[1]>=y-1e-6&&b[1]<=Y+1e-6,'SH-Q08 fixture working envelope on slab');
  transform(q,a,b);placements.push({id:q.id,translation_mm:[0,dy,dz],bounds_mm:[a,b],status:'working_archive_outer_envelope_seating_and_offsets_unverified'});
 }
 // The photo shows the white cabinet directly under the slab. Retain its
 // unmeasured archive body and two-front proportions; only align its top.
 const cbTop=Math.max(...cabinet.parts.map(p=>p[2]+p[5])),cbShift=z0-cbTop;
 cabinet.parts=cabinet.parts.map(p=>[p[0],p[1],p[2]+cbShift,...p.slice(3)]);
 cabinet.geometry_status='photo_front_layout_archive_envelope_aligned_to_measured_worktop_underside_unmeasured';
 // Photo 03: provisional cabinet span relative to the measured slab.
 // Retain archive depth, height, end-panel thicknesses; never claim an obmer.
 const frontSource=db.survey.photo_surveys.find(q=>q.feature_id==='shower-photo-survey-2026-12-16')?.observed_features?.find(q=>q.id==='shower-vanity-observed')?.archive_surface_groups?.[0]?.working_front_reconstruction;
 const ratio=frontSource?.worktop_relative_envelope;
 if(ratio){
  const [f,F]=ratio.working_span_fraction_from_entry;
  assert(f>=0&&F<=1&&F>f&&ratio.actual_dimensions_mm===null&&!ratio.field_verified,'SH-12 provisional photo span');
  const lo=Math.min(...cabinet.parts.map(p=>p[0])),hi=Math.max(...cabinet.parts.map(p=>p[0]+p[3])),[l,rr]=cabinet.front_profile.working_margin_mm;
  const L=x+f*W,U=x+F*W;
  assert(U-L>l+rr,'SH-12 new cabinet span');
  const a=lo+l,A=hi-rr,b=L+l,B=U-rr;
  const map=v=>v<=a?L+v-lo:v>=A?U+v-hi:b+(v-a)*(B-b)/(A-a);
  cabinet.parts=cabinet.parts.map(p=>{const start=map(p[0]),end=map(p[0]+p[3]);return [start,p[1],p[2],end-start,...p.slice(4)];});
  // Use the actual compiled solid bounds, not a second arithmetic path.
  const x0=Math.min(...cabinet.parts.map(p=>p[0])),x1=Math.max(...cabinet.parts.map(p=>p[0]+p[3]));
  const y0=Math.min(...cabinet.parts.map(p=>p[1])),y1=Math.max(...cabinet.parts.map(p=>p[1]+p[4]));
  cabinet.plan_rings=[[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]]];
  cabinet.front_profile.working_seam_mm=cabinet.parts[5][0]-cabinet.parts[4][0]-cabinet.parts[4][3];
  cabinet.geometry_status='photo_relative_worktop_span_working_estimate_not_measured';
  cabinet.plan_shape_status='derived_from_same_photo_relative_preview_parts_not_measured';
  cabinet.worktop_relative_envelope={...ratio,archive_width_mm:hi-lo,working_width_mm:U-L,working_bounds_x_mm:[L,U]};
 }
 cabinet.worktop_interface={id:c.replacement_id,working_top_z_mm:z0,working_vertical_shift_mm:cbShift,status:'photo_observed_contact_archive_cabinet_height_unmeasured'};
 assert(cabinet.parts.every(p=>p[0]>=x-1e-6&&p[0]+p[3]<=X+1e-6&&p[1]>=y-1e-6&&p[1]+p[4]<=Y+1e-6&&p[2]>=z-1e-6&&p[2]+p[5]<=z0+1e-6),'SH-Q08 cabinet fits below slab');
 const ring=[[x,y],[X,y],[X,Y],[x,Y],[x,y]],id=c.replacement_id;
 const item={id,room:6,name:'Деревянная столешница под двумя раковинами',category:'furniture',feature_id:'SH-Q08-worktop',source_refs:c.source_refs.slice(),persistent_photo_refs:c.source_refs.slice(),supersedes_archive_ids:[old.id],photos:[],status:'photo_reference_reconstruction',source_status:'owner_measured_dimensions_photo_observed_placement',geometry_status:c.working_placement_status,dimension_status:'owner_measured_width_depth_thickness_top_height',actual_dimensions_mm:[W,D,T],actual_coordinates_mm:null,field_verified:false,visibility_role:'furniture',plan_role:'furniture',parts:[[x,y,z0,W,D,T,c.working_color_css]],part_roles:['wood_worktop'],part_shapes:['box'],plan_rings:[ring],preview_bounds:[[x,y,z0],[X,Y,Z]],material_status:c.working_color_status,source_observation_id:'SH-Q08'};
 assert(!r.photo_objects.some(q=>q.id===id&&q.feature_id!==item.feature_id),'SH-Q08 replacement ID conflict');
 old.current_model=false;old.render_suppressed_by=id;db.meta.skip_asset_ids=[...new Set([...db.meta.skip_asset_ids,old.id])];
 if(c.material){const mat=c.material,repeat=mat.working_repeat_mm;assert(repeat?.length===2&&repeat.every(v=>Number.isFinite(v)&&v>0),'SH-Q08 material repeat');item.tabletop_material=mat;item.material_status=mat.source_status;item.texture_grid={id:mat.texture_id,grid_mm:[x,y,...repeat],z_range_mm:[z0,Z],extent_mm:[W,D],grain_axis:mat.grain_axis,physical_scale_verified:mat.physical_repeat_mm!=null,status:mat.texture_scale_status};}
 r.photo_objects=[...r.photo_objects.filter(q=>q.id!==id),item];
 // The wall elevations share the same world datum and project the same slab
 // and cabinet parts; do not edit the architectural wall rings.
 for(const e of r.elevations){
  if(!e.geometry?.faces?.includes(Number(c.back_wall_face_id.slice(5))))continue;
  const pts=e.geometry.faces.flatMap(i=>face('face-'+i)?.triangles.flat()||[]);if(!pts.length)continue;
  const origin=Math.min(...pts.map(v=>v[0]));
  const datum=e.geometry.projection,localX=v=>datum?(datum.direction===1?v-datum.span_mm[0]:datum.span_mm[1]-v):v-origin,localZ=v=>datum?v-datum.floor_z_mm:v;
  const projection=q=>{const a=localX(q[0]),b=localX(q[0]+q[3]),l=Math.min(a,b),h=Math.max(a,b),v=localZ(q[2]),V=localZ(q[2]+q[5]);return [[l,v],[h,v],[h,V],[l,V],[l,v]];};
  const details=[item,cabinet].map(q=>({id:q.id,name:q.name,kind:'furniture',feature_id:'SH-Q08-worktop',rings:q.parts.map((a,i)=>projection(a,q.part_roles[i])),facade_parts:q.parts.map((a,i)=>({role:q.part_roles[i],ring:projection(a,q.part_roles[i])})),status:q.geometry_status}));
  e.geometry.object_details=[...(e.geometry.object_details||[]).filter(q=>q.feature_id!=='SH-Q08-worktop'),...details];
 }
 r.shower_vanity_worktop_audit={observation_id:'SH-Q08',worktop_id:id,archive_id:old.id,wall_face_ids:[c.end_wall_face_id,c.back_wall_face_id],floor_z_mm:z,actual_dimensions_mm:[W,D,T],actual_top_height_mm:H,working_bounds_mm:item.preview_bounds,working_cabinet_top_mm:z0,texture_grid:item.texture_grid??null,fixture_placements:placements,cabin_fit:{id:cabin.id,archive_width_mm:oldWidth,owner_room_length_mm:length,available_owner_span_mm:length-W,working_width_mm:cabinWidth,working_depth_mm:oldDepth,working_gap_mm:cabinMin[0]-X,archive_width_excess_over_owner_span_mm:oldWidth-(length-W),actual_width_mm:null,actual_depth_mm:null,status:c.cabin_fit_policy},field_verified:false};
}

// SH-10: fill the missing visible tray, support the retained archive glazing
// on the photographed mosaic plinth and add its upper metal guide.
// The archive curved outline, glazing, hardware and source ID are retained.
// All dimensional estimates are provisional, not surveyed dimensions.
function reconstructShowerCabinPhoto(db){
 const r=db.records,c=r.objects.find(q=>q.id===3),p=c?.cabin_photo_profile,a=r.shower_vanity_worktop_audit;
 if(!p||!a)return;
 const [x,y,z]=c.min,[X,Y,Z]=c.max,floor=a.floor_z_mm,ring=c.outline[0],prefix='shower-cabin-photo-';
 assert(ring.length>5&&Math.abs(z-floor-p.working_plinth_height_mm)<1e-6,'SH-10 source footprint and floor');
 const near=(a,b)=>Math.abs(a-b)<1e-6,corner=[X,y],shrink=(v,s,anchor=corner)=>v.map((q,k)=>anchor[k]+(q-anchor[k])*s);
 const plinth=ring.map(q=>shrink(q,p.working_plinth_scale));
 const center=[(x+X)/2,(y+Y)/2],inside=ring.map(q=>shrink(q,p.working_tray_inset_fraction,center));
 const trayZ=z+p.working_tray_floor_above_archive_base_mm,drain=[X-p.working_drain_from_far_wall_mm,y+p.working_drain_from_back_wall_mm],R=p.working_drain_radius_mm;
 const circle=(radius,zz)=>Array.from({length:48},(_,i)=>[drain[0]+radius*Math.cos(i*2*Math.PI/48),drain[1]+radius*Math.sin(i*2*Math.PI/48),zz]);
 const lift=(q,h)=>[...q,h],loop=(q,h)=>q.map(v=>lift(v,h));
 const quad=(arr,a,b,c,d)=>arr.push([a,b,c],[a,c,d]);
 const sides=(A,B,closed=true)=>{const ts=[];for(let i=0;i<A.length-(closed?0:1);i++){const j=(i+1)%A.length;quad(ts,A[i],A[j],B[j],B[i]);}return ts;};
 const ids=[],put=(name,color,triangles,role)=>{const id=prefix+name;if(!triangles.length)return;ids.push(id);r.architecture.push({id,room_id:6,source_object_id:3,kind:'fixture',source_status:p.source_status,source_refs:p.source_refs,field_verified:false,render_only:true,material_id:prefix+role,color,triangles});};
 const palette=[[53,54,46,255],[67,66,55,255],[77,74,60,255],[46,49,43,255],[87,82,65,255],[61,64,55,255],[92,89,76,255]],grout=[105,102,91,255];
 const groups=Array.from({length:palette.length+1},()=>[]),tile=p.working_mosaic_tile_mm,pitch=tile+p.working_mosaic_grout_mm,breaks=(lo,hi)=>{let b=[lo,hi];for(let j=Math.floor(lo/pitch);j*pitch<hi;j++)for(const v of [j*pitch,j*pitch+tile])if(v>lo+1e-7&&v<hi-1e-7)b.push(v);return b.sort((a,b)=>a-b);};
 let dist=0;
 // Same continuous perimeter and tessellation for all mosaic bands. No
 // overlapping tile faces or hidden duplicate grout plane.
 for(let i=0;i<plinth.length;i++){
  const A=plinth[i],B=plinth[(i+1)%plinth.length],L=Math.hypot(B[0]-A[0],B[1]-A[1]);if(L<1e-7)continue;
  const u=breaks(dist,dist+L),v=breaks(0,z-floor),point=(s,h)=>[A[0]+(B[0]-A[0])*(s-dist)/L,A[1]+(B[1]-A[1])*(s-dist)/L,floor+h];
  for(let j=0;j+1<u.length;j++)for(let k=0;k+1<v.length;k++){
   const s=(u[j]+u[j+1])/2,h=(v[k]+v[k+1])/2,ui=Math.floor(s/pitch),vi=Math.floor(h/pitch),seam=s-ui*pitch>=tile||h-vi*pitch>=tile;
   const ix=seam?palette.length:(ui*17+vi*31)%palette.length;
   quad(groups[ix],point(u[j],v[k]),point(u[j+1],v[k]),point(u[j+1],v[k+1]),point(u[j],v[k+1]));
  }dist+=L;
 }
 groups.forEach((ts,i)=>put('plinth-'+i,i===palette.length?grout:palette[i],ts,'mosaic'));
 // Top of plinth is a supported contact, not a second floor. Its only
 // visible upper lip lies below the existing ceramic rim.
 const tray=triangulateFace([loop(inside,trayZ),circle(R,trayZ)],[0,0,1]);
 assert(Math.abs(tray.reduce((n,t)=>n+area(t)/1,0)-(area(inside)-area(circle(R,trayZ))))<.1,'SH-10 tray floor area/drain opening');
 put('tray-floor',[245,243,235,255],tray,'white-tray');
 const drainOuter=circle(R,trayZ),drainInner=circle(R-6,trayZ-2),drainBottom=circle(R-6,trayZ-6);
 put('drain-rim',[156,158,153,255],sides(drainOuter,drainInner),'metal');
 put('drain-well',[62,64,61,255],[...sides(drainInner,drainBottom),...triangulateFace([drainBottom],[0,0,1])],'drain');
 // Exposed front arc only, from west jamb to opposite jamb. The retained
 // archive glass meets the guide; a narrow vertical overlap is intentional.
 const front=ring.slice(0,-1),inner=front.map(q=>shrink(q,p.working_rail_inset_fraction)),low=Z-p.working_rail_overlap_mm,top=Z+p.working_rail_height_mm;
 const ol=loop(front,low),oh=loop(front,top),il=loop(inner,low),ih=loop(inner,top),rail=[...sides(ol,oh,false),...sides(ih,il,false),...sides(oh,ih,false),...sides(il,ol,false)];
 quad(rail,ol[0],il[0],ih[0],oh[0]);quad(rail,il.at(-1),ol.at(-1),oh.at(-1),ih.at(-1));
 put('upper-guide',[183,189,193,255],rail,'silver-guide');
 // SH-10 photo 07: an opaque silver lower guide and five vertical
 // uprights, on the same curved glazing footprint as the upper guide.
 // Arc positions and section sizes are a visual estimate, never an obmer.
 const frame=p.frame_photo_profile,frameParts=[],enclosure=p.enclosure_photo_profile,panelParts=[];let enclosureState=null;
 if(frame){
  assert(frame.actual_dimensions_mm===null&&!frame.field_verified,'SH-10 provisional frame profile');
  const fractions=frame.working_post_arc_fractions,w=frame.working_post_width_mm,base=z+frame.working_bottom_guide_above_archive_base_mm,cap=base+frame.working_bottom_guide_height_mm;
  assert(base>=trayZ&&cap<low&&w>0&&fractions.length===5&&fractions[0]===0&&fractions.at(-1)===1&&fractions.every((f,i)=>i===0||f>fractions[i-1]),'SH-10 frame section and ordered arc');
  const lengths=[0];for(let i=1;i<front.length;i++)lengths.push(lengths.at(-1)+Math.hypot(front[i][0]-front[i-1][0],front[i][1]-front[i-1][1]));
  const total=lengths.at(-1);assert(total>0&&w<total/10,'SH-10 arc length');
  const point=s=>{let i=1;while(i<lengths.length-1&&lengths[i]<s)i++;const t=(s-lengths[i-1])/(lengths[i]-lengths[i-1]);return front[i-1].map((v,k)=>mix(v,front[i][k],t));};
  const strip=(name,path,lo,hi,withCaps,outerScale=1,innerScale=p.working_rail_inset_fraction)=>{
   const outer=path.map(q=>shrink(q,outerScale)),inset=path.map(q=>shrink(q,innerScale)),A=loop(outer,lo),B=loop(outer,hi),C=loop(inset,lo),D=loop(inset,hi);
   const ts=[...sides(A,B,false),...sides(D,C,false)];
   if(withCaps){ts.push(...sides(B,D,false));if(!enclosure)ts.push(...sides(C,A,false));}
   quad(ts,A[0],C[0],D[0],B[0]);quad(ts,C.at(-1),A.at(-1),B.at(-1),D.at(-1));
   put(name,[183,189,193,255],ts,'silver-guide');
   frameParts.push({surface_id:prefix+name,footprint_mm:[...outer,...inset.slice().reverse()],bounds_z_mm:[lo,hi]});
  };
  strip('lower-guide',front,base,cap,true);

  const segment=(a,b)=>[point(a),...front.filter((q,j)=>lengths[j]>a+1e-7&&lengths[j]<b-1e-7),point(b)];
  const post=(name,f,outer=1,inner=p.working_rail_inset_fraction)=>{
   const s=f*total,a=Math.max(0,Math.min(total-w,s-w/2));
   strip(name,segment(a,a+w),cap,low,false,outer,inner);
  };
  if(!enclosure)fractions.forEach((f,i)=>post('upright-'+i,f));
  else{
   assert(enclosure.actual_dimensions_mm===null&&enclosure.actual_opening_mechanism===null&&!enclosure.field_verified,'SH-10 candidate enclosure provenance');
   const [f,F]=enclosure.working_leaf_interval,u=enclosure.working_open_fraction,travel=enclosure.working_max_travel_fraction,fs=enclosure.working_fixed_track_scale,ms=enclosure.working_moving_track_scale;
   assert(u>=0&&u<=1&&f>0&&F<1&&F>f&&travel>0&&travel<f&&travel<F-f&&fs<ms&&fs>p.working_rail_inset_fraction&&ms<1,'SH-10 two separated tracks and candidate travel');
   const shift=u*travel,sliding=[f-shift,F-shift],fixedOuter=(fs+ms)/2-.002,movingInner=(fs+ms)/2+.002;
   // Fixed tracks and movable profiles have distinct radial sections.
   fractions.forEach((q,i)=>post('upright-'+i,q,fixedOuter,p.working_rail_inset_fraction));
   post('sliding-edge-leading',sliding[1],1,movingInner);
   post('sliding-edge-trailing',sliding[0],1,movingInner);
   const glass=(name,range,scale,role)=>{
    const path=segment(range[0]*total,range[1]*total).map(q=>shrink(q,scale)),id=prefix+name;
    put(name,enclosure.working_glass_rgba,sides(loop(path,cap),loop(path,low),false),role);
    panelParts.push({surface_id:id,arc_interval:range,track_scale:scale,footprint_mm:path,bounds_z_mm:[cap,low]});
   };
   glass('glass-fixed-vanity',[0,f],fs,'clear-glazing');
   glass('glass-fixed-toilet',[F,1],fs,'clear-glazing');
   glass('glass-sliding',sliding,ms,'clear-glazing');
   const hp=point(sliding[1]*total),handlePoint=shrink(hp,ms),normal=hp.map((v,k)=>v-corner[k]),norm=Math.hypot(...normal);
   enclosureState={source_status:enclosure.source_status,actual_opening_mechanism:null,working_open_fraction:u,working_arc_length_mm:total,working_slide_distance_mm:shift*total,working_clear_arc_mm:shift*total,working_leaf_arc_interval:sliding,track_scale_fixed:fs,track_scale_moving:ms,handle_point_mm:handlePoint,handle_outward_xy:normal.map(v=>v/norm),working_max_travel_mm:travel*total,field_verified:false};
   // White apron and inner rim replace the old archive body. The existing
   // tray floor is its lower inside surface, not a second overlapping floor.
   const lipInner=inside.map(q=>shrink(q,1.015,center));
   put('tray-apron',[238,235,229,255],sides(loop(front,z),loop(front,base),false),'white-tray');
   put('tray-inner-rim',[245,243,235,255],[...sides(loop(inside,trayZ),loop(lipInner,base)),...triangulateFace([loop(ring,base),loop(lipInner,base)],[0,0,1])],'white-tray');
  }
 }


 // SH-10 photo 01/07: the real handheld shower, its wall holder and
 // hanging hose are visible; the retained archive mixer outlet is not
 // separately surveyed. Build a provisional assembly in the cabin's
 // local datum, without moving or substituting the archive mixer.
 const hand=p.hand_shower_photo_profile,hardwareParts=[];
 if(hand){
  assert(hand.actual_dimensions_mm===null&&!hand.field_verified,'SH-10 hand shower estimate status');
  const center=[X-hand.working_head_from_far_wall_mm,y+hand.working_head_from_back_wall_mm,floor+hand.working_head_height_mm],rad=hand.working_head_radius_mm,depth=hand.working_head_depth_mm;
  const stemTop=[center[0],center[1]-depth/2,center[2]-rad+3],stemEnd=center.map((v,k)=>v+hand.working_handle_end_offset_mm[k]);
  const mixer=[X-hand.working_mixer_outlet_from_far_wall_mm,y+hand.working_mixer_outlet_from_back_wall_mm,floor+hand.working_mixer_outlet_height_mm];
  const lowZ=floor+hand.working_hose_low_height_mm;
  assert(lowZ>trayZ+hand.working_hose_radius_mm&&lowZ<Math.min(stemEnd[2],mixer[2]),'SH-10 hanging hose clearance');
  const subtract=(a,b)=>a.map((v,k)=>v-b[k]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const n=Math.hypot(...a);assert(n>1e-8,'SH-10 nonzero tube direction');return a.map(v=>v/n);};
  const tube=(path,radius,N=20)=>{
   assert(path.length>=2&&radius>0,'SH-10 positive tube section');
   const rings=path.map((q,i)=>{
    const t=unit(subtract(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)])),ref=Math.abs(t[1])<.9?[0,1,0]:[1,0,0],u=unit(cross(t,ref)),v=cross(t,u);
    return Array.from({length:N},(_,j)=>q.map((a,k)=>a+radius*(u[k]*Math.cos(j*2*Math.PI/N)+v[k]*Math.sin(j*2*Math.PI/N))));
   });
   const ts=[];for(let i=0;i<rings.length-1;i++)ts.push(...sides(rings[i],rings[i+1]));
   for(let j=0;j<N;j++){const k=(j+1)%N;ts.push([path[0],rings[0][k],rings[0][j]],[path.at(-1),rings.at(-1)[j],rings.at(-1)[k]]);}return ts;
  };
  const emit=(name,color,triangles,role)=>{
   const pts=triangles.flat(),min=[0,1,2].map(k=>Math.min(...pts.map(q=>q[k]))),max=[0,1,2].map(k=>Math.max(...pts.map(q=>q[k])));
   assert(min[0]>=x-1e-6&&max[0]<=X+1e-6&&min[1]>=y-1e-6&&max[1]<=Y+1e-6&&min[2]>=trayZ-1e-6&&max[2]<=low+1e-6,'SH-10 hardware inside working cabin');
   put(name,color,triangles,role);hardwareParts.push({surface_id:prefix+name,bounds_mm:[min,max]});
  };
  const silver=[187,193,196,255],ringY=(yy,rr)=>Array.from({length:48},(_,i)=>[center[0]+rr*Math.cos(i*2*Math.PI/48),yy,center[2]+rr*Math.sin(i*2*Math.PI/48)]);
  const back=ringY(center[1]-depth,rad*.92),rimBack=ringY(center[1]-depth*.65,rad),rimFront=ringY(center[1],rad),inner=ringY(center[1],rad*.83),recess=ringY(center[1]-1.5,rad*.83);
  // Recessed spray plate: the metallic annulus and dark plate do not
  // occupy a coincident surface.
  emit('hand-shower-head-rim',silver,[...sides(back,rimBack),...sides(rimBack,rimFront),...sides(rimFront,inner),...sides(inner,recess),...triangulateFace([back],[0,-1,0])],'metal');
  emit('hand-shower-spray-plate',[85,89,90,255],triangulateFace([recess],[0,1,0]),'spray-plate');
  emit('hand-shower-handle',silver,tube([stemTop,stemEnd],hand.working_handle_radius_mm),'metal');
  const holder=stemTop.map((v,k)=>mix(v,stemEnd[k],.52)),plate=[holder[0],y+3,holder[2]];
  if(enclosure){
   const riser=[X-enclosure.working_riser_from_far_wall_mm,y+enclosure.working_riser_from_back_wall_mm,holder[2]];
   emit('hand-shower-holder',silver,tube([riser,holder],hand.working_handle_radius_mm),'metal');
  }else emit('hand-shower-holder',silver,[...tube([[plate[0],y,plate[2]],plate],hand.working_holder_radius_mm),...tube([plate,holder],hand.working_handle_radius_mm)],'metal');
  const middle=[(stemEnd[0]+mixer[0])/2,y+hand.working_head_from_back_wall_mm,lowZ];
  const cubic=(a,b,c,d,n=36)=>Array.from({length:n+1},(_,i)=>{const t=i/n,s=1-t;return a.map((v,k)=>s*s*s*v+3*s*s*t*b[k]+3*s*t*t*c[k]+t*t*t*d[k]);});
  const first=cubic(stemEnd,[stemEnd[0]+35,stemEnd[1],stemEnd[2]-240],[middle[0]+85,middle[1],lowZ],middle);
  const second=cubic(middle,[middle[0]-85,middle[1],lowZ],[mixer[0]-35,mixer[1],mixer[2]-190],mixer);
  emit('hand-shower-hose',[164,169,170,255],tube([...first,...second.slice(1)],hand.working_hose_radius_mm,14),'flexible-metal-hose');
  if(enclosure){
   const p2=enclosure,rz=floor+p2.working_riser_top_height_mm,rx=X-p2.working_riser_from_far_wall_mm,ry=y+p2.working_riser_from_back_wall_mm;
   const hx=X-p2.working_rain_head_from_far_wall_mm,hy=y+p2.working_rain_head_from_back_wall_mm,hz=floor+p2.working_rain_head_height_mm,rr=p2.working_rain_head_radius_mm,th=p2.working_rain_head_thickness_mm;
   const bend=cubic([rx,ry,rz-55],[rx,ry,rz],[rx,ry+45,rz],[rx,ry+75,rz],12);
   const arm=cubic([rx,ry+75,rz],[rx,hy-45,rz],[hx,hy,rz],[hx,hy,rz-60],24);
   const riserPath=[[rx,ry,mixer[2]],...bend,...arm.slice(1),[hx,hy,hz+th]];
   emit('rain-riser-and-arm',silver,tube(riserPath,10,20),'metal');
   const disc=(r,zz)=>Array.from({length:64},(_,i)=>[hx+r*Math.cos(i*2*Math.PI/64),hy+r*Math.sin(i*2*Math.PI/64),zz]);
   const outerBottom=disc(rr,hz),outerTop=disc(rr,hz+th),innerBottom=disc(rr-7,hz),recessed=disc(rr-7,hz+1);
   emit('rain-head-rim',silver,[...sides(outerBottom,outerTop),...sides(innerBottom,outerBottom),...sides(recessed,innerBottom),...triangulateFace([outerTop],[0,0,1])],'metal');
   emit('rain-head-spray-plate',[44,45,43,255],triangulateFace([recessed],[0,0,-1]),'spray-plate');
   const jets=[];
   for(let i=0;i<5;i++){const radius=(i+1)*(rr-16)/5,N=8+i*6;for(let j=0;j<N;j++){const a=j*2*Math.PI/N,cx=hx+radius*Math.cos(a),cy=hy+radius*Math.sin(a),Z=hz-.8;
    for(let k=0;k<8;k++){const a=k*Math.PI/4,b=(k+1)*Math.PI/4;jets.push([[cx,cy,Z],[cx+1.6*Math.cos(b),cy+1.6*Math.sin(b),Z],[cx+1.6*Math.cos(a),cy+1.6*Math.sin(a),Z]]);}
   }}
   emit('rain-head-jets',[93,95,91,255],jets,'spray-nozzles');
   const mw=p2.working_mixer_half_width_mm,mr=p2.working_mixer_radius_mm,my=mixer[1],mz=mixer[2],mx=mixer[0];
   emit('mixer-bar',silver,tube([[mx-mw,my,mz],[mx+mw,my,mz]],mr,24),'metal');
   for(const sign of [-1,1]){
    const xx=mx+sign*mw;
    emit('mixer-control-'+(sign<0?'left':'right'),silver,tube([[xx,my,mz],[xx+sign*24,my,mz]],mr+4,32),'metal');
    const anchor=mx+sign*(mw-35);
    emit('mixer-wall-union-'+(sign<0?'left':'right'),silver,[...tube([[anchor,y,mz],[anchor,y+5,mz]],28,32),...tube([[anchor,y+5,mz],[anchor,my,mz]],12,20)],'metal');
   }
   const hp=enclosureState.handle_point_mm,normal=enclosureState.handle_outward_xy,hr=p2.working_handle_half_height_mm,hc=floor+p2.working_handle_center_height_mm;
   const path=Array.from({length:25},(_,i)=>{const t=i/24,off=6+p2.working_handle_projection_mm*Math.sin(Math.PI*t);return [hp[0]+off*normal[0],hp[1]+off*normal[1],hc-hr+2*hr*t];});
   const anchors=[0,path.length-1].map(i=>[hp[0],hp[1],path[i][2]]);
   emit('curved-sliding-handle',silver,[...tube(path,p2.working_handle_radius_mm,20),...tube([anchors[0],path[0]],p2.working_handle_radius_mm,20),...tube([anchors[1],path.at(-1)],p2.working_handle_radius_mm,20)],'metal');
   const sw=p2.working_shelf_width_mm,sd=p2.working_shelf_depth_mm,sx=X-p2.working_shelf_from_far_wall_mm;
   for(const [i,height] of p2.working_shelf_levels_mm.entries()){
    const zz=floor+height,lo=sx-sw/2,hi=sx+sw/2,edge=[[lo,y+3],[hi,y+3],[hi,y+sd],[lo,y+sd]];
    const slab=[...sides(loop(edge,zz-8),loop(edge,zz)),...triangulateFace([loop(edge,zz)],[0,0,1]),...triangulateFace([loop(edge,zz-8)],[0,0,-1])];
    emit('shelf-board-'+i,[128,103,63,255],slab,'shelf');
    emit('shelf-rail-'+i,[171,147,98,255],tube([[lo,y+5,zz+24],[lo,y+sd,zz+24],[hi,y+sd,zz+24],[hi,y+5,zz+24]],4,12),'shelf-metal');
   }
  }

 }
 const bounds=[[x,y,floor],[X,Y,top]];
 assert(top<r.rooms.find(q=>q.id===6).geometry.ceiling.world_z_mm,'SH-10 rail below ceiling');
 c.working_cabin_geometry={source_status:p.source_status,source_refs:p.source_refs,actual_dimensions_mm:null,assembly_bounds_mm:bounds,archive_geometry_bounds_mm:[c.min.slice(),c.max.slice()],footprint_mm:ring,plinth_footprint_mm:plinth,plinth_height_mm:z-floor,tray_floor_z_mm:trayZ,tray_opening_area_mm2:area(drainOuter),drain_center_mm:[...drain,trayZ],upper_guide_bounds_z_mm:[low,top],frame_parts:frameParts,panel_parts:panelParts,hardware_parts:hardwareParts,enclosure_state:enclosureState,archive_render_replaced:!!enclosure,surface_ids:ids,field_verified:false};
 r.shower_cabin_photo_audit={...c.working_cabin_geometry,source_id:3};
 // Derive elevation extents from the same assembly and component Z levels.
 for(const e of r.elevations.filter(q=>q.geometry?.room_id===6&&['vanity','shower_toilet'].includes(q.geometry.side))){
  const g=e.geometry,pr=g.projection,u=v=>pr.direction===1?v-pr.span_mm[0]:pr.span_mm[1]-v,rect=(l,h,z0,z1)=>[[l,z0],[h,z0],[h,z1],[l,z1],[l,z0]],ux=[u(bounds[0][pr.world_axis]),u(bounds[1][pr.world_axis])].sort((a,b)=>a-b);
  const local=(lo,hi)=>rect(ux[0],ux[1],lo-floor,hi-floor);
  const detail={id:3,name:'Душевая кабина',kind:'fixture',feature_id:'SH-10-cabin',rings:[local(floor,z),local(z,trayZ),local(low,top),...frameParts.map(q=>{const a=q.footprint_mm.map(v=>u(v[pr.world_axis]));return rect(Math.min(...a),Math.max(...a),q.bounds_z_mm[0]-floor,q.bounds_z_mm[1]-floor);}),...panelParts.map(q=>{const a=q.footprint_mm.map(v=>u(v[pr.world_axis]));return rect(Math.min(...a),Math.max(...a),q.bounds_z_mm[0]-floor,q.bounds_z_mm[1]-floor);}),...hardwareParts.map(q=>{const a=q.bounds_mm.map(v=>u(v[pr.world_axis]));return rect(Math.min(...a),Math.max(...a),q.bounds_mm[0][2]-floor,q.bounds_mm[1][2]-floor);})],status:p.source_status,source_refs:p.source_refs,field_verified:false};
  e.geometry.object_details=[...(g.object_details||[]).filter(q=>q.feature_id!=='SH-10-cabin'),detail];
 }
}


/* SH-11: reconstructed visible ceramics and faucets use the already fitted
 * measured worktop, not independent fixture placement in the renderer.
 * Retain archive data for provenance; all new shapes are working photo estimates.
 */

/* SH-12: observed laundry surround and visible wooden box behind the toilet.
 * Both are working photo-based geometry; do not assign SH-Q08 E/F/G to a
 * particular board without identifying its endpoints. No hidden cistern model.
 */

/* SH-13: reconstruct only visible wooden access-panel geometry.
 * Concealed apertures and services remain unknown. */


function restoreShowerToiletriesPhoto(db){
 const r=db.records,a=r.shower_toiletries_photo_audit;if(!a)return;
 const ids=new Set(a.items.map(t=>t.id));r.photo_objects=r.photo_objects.filter(q=>!ids.has(q.id));delete r.shower_toiletries_photo_audit;
}
function reconstructShowerToiletriesPhoto(db){
 const r=db.records,s=db.survey.photo_surveys.find(q=>q.feature_id==='shower-photo-survey-2026-12-16'),p=s?.observed_features.find(q=>q.id==='shower-accessories-observed')?.working_toiletries_profile;if(!p)return;
 const room=r.rooms.find(q=>q.id===6),floor=r.shower_vanity_worktop_audit.floor_z_mm,vanity=r.photo_objects.find(q=>q.id===16002),laundry=r.photo_objects.find(q=>q.id===16003),toilet=r.objects.find(q=>q.id===4),box=r.photo_objects.find(q=>q.id===16004),out=[];
 const supports={vanity:vanity.preview_bounds,laundry:[laundry.parts[0].slice(0,3),laundry.parts[0].slice(0,3).map((v,j)=>v+laundry.parts[0][j+3])]};
 for(const i of [0,1])supports['shelf'+i]=r.shower_cabin_photo_audit.hardware_parts.find(q=>q.surface_id==='shower-cabin-photo-shelf-board-'+i).bounds_mm;
 assert(!p.field_verified&&p.actual_dimensions_mm===null&&p.actual_coordinates_mm===null,'SH-13 toiletries provenance');
 for(const t of p.items){
  assert(!r.photo_objects.some(q=>q.id===t.id)&&!r.objects.some(q=>q.id===t.id),'SH-13 toiletries duplicate ID');
  const W=t.working_width_mm,D=t.working_depth_mm,H=t.working_height_mm,base=supports[t.support];
  const cx=base?base[0][0]+t.u_mm:box.preview_bounds[0][0]-W/2-25,cy=base?base[0][1]+t.v_mm:(toilet.max[1]+room.geometry.bounds[3])/2,z=base?base[1][2]:floor;
  const x=cx-W/2,y=cy-D/2,parts=[],roles=[];
  const put=(q,role)=>{parts.push(q);roles.push(role);};
  const cyl=(w,d,b,h,c,role)=>put([cx-w/2,cy-d/2,z+b,w,d,h,c,{shape:'cylinder',axis:'z'}],role);
  const soft=(w,d,b,h,c,role,rad)=>put([cx-w/2,cy-d/2,z+b,w,d,h,c,{shape:'smooth_upholstery',radius_mm:rad}],role);
  if(t.form==='brush'){
   cyl(W,D,0,125,t.color,'holder');cyl(W*.88,D*.88,125,13,'#242424','holder_rim');cyl(14,14,138,H-148,t.accent,'handle');cyl(20,20,H-10,10,t.accent,'handle_tip');
  }else if(t.form==='pump'){
   soft(W,D,0,H-30,t.color,'bottle_body',Math.min(W,D)*.17);cyl(W*.40,D*.40,H-30,17,t.accent,'neck');
   put([cx-W*.17,cy-D*.20,z+H-13,W*.50,D*.40,13,t.accent,{shape:'smooth_upholstery',radius_mm:3}],'pump_spout');
  }else if(t.form==='bottle'){
   soft(W,D,0,H-21,t.color,'bottle_body',Math.min(W,D)*.18);cyl(W*.57,D*.57,H-21,21,t.accent,'cap');
  }else if(t.form==='bulb'){
   soft(W,D,0,H*.68,t.color,'rubber_bulb',Math.min(W,D)*.46);cyl(W*.22,D*.22,H*.68,H*.32,t.accent,'nozzle');
  }else if(t.form==='toothbrush'){
   cyl(W,D,0,H-55,t.color,'handle');cyl(W*.45,D*.45,H-55,39,t.accent,'neck');soft(W*.55,D*.55,H-16,16,t.accent,'brush_head',4);
  }else if(t.form==='cup'){
   cyl(W,D,0,78,t.color,'cup');cyl(W*.88,D*.88,78,3,'#454746','dark_opening');
   for(let j=0;j<3;j++)put([cx-W*.26+j*W*.18,cy-D*.16,z+81,W*.10,D*.11,H-81-j*8,j===1?t.accent:'#d5d5cd',{shape:'cylinder',axis:'z'}],'grooming_handle_'+j);
  }else if(t.form==='sponge')soft(W,D,0,H,t.color,'soft_sponge',Math.min(W,D,H)*.32);
  else throw Error('unknown accessory form '+t.form);
  const min=[0,1,2].map(j=>Math.min(...parts.map(q=>q[j]))),max=[0,1,2].map(j=>Math.max(...parts.map(q=>q[j]+q[j+3]))),bounds=[min,max];
  assert(min[2]===z&&min[0]>=room.geometry.bounds[0]&&max[0]<=room.geometry.bounds[2]&&min[1]>=room.geometry.bounds[1]&&max[1]<=room.geometry.bounds[3]&&max[2]<room.geometry.ceiling.world_z_mm,'SH-13 accessory in room '+t.id);
  if(base)assert(min[0]>=base[0][0]-1e-6&&max[0]<=base[1][0]+1e-6&&min[1]>=base[0][1]-1e-6&&max[1]<=base[1][1]+1e-6,'SH-13 accessory supported '+t.id);
  r.photo_objects.push({id:t.id,room:6,name:t.name,category:'accessory',feature_id:p.id,source_refs:p.source_refs.slice(),persistent_photo_refs:p.source_refs.slice(),photos:[],status:'photo_reference_reconstruction',source_status:p.source_status,geometry_status:p.source_status,dimension_status:'visual_estimate_not_measured',actual_dimensions_mm:null,actual_coordinates_mm:null,field_verified:false,visibility_role:'furniture',plan_role:'visual_only',parts,part_roles:roles,part_shapes:parts.map(q=>q[7]?.shape||'box'),preview_bounds:bounds,material_status:'photo_observed_color_fallback_not_raster_verified'});
  out.push({id:t.id,support:t.support,form:t.form,bounds_mm:bounds,support_z_mm:z});
 }
 r.shower_toiletries_photo_audit={source_id:p.id,items:out,source_refs:p.source_refs,field_verified:false};
}

function restoreShowerTowelsPhoto(db){
 const r=db.records,a=r.shower_towels_photo_audit;if(!a)return;
 const ids=new Set(a.towels.map(t=>t.id));r.photo_objects=r.photo_objects.filter(q=>!ids.has(q.id));delete r.shower_towels_photo_audit;
}
function reconstructShowerTowelsPhoto(db){
 const r=db.records,s=db.survey.photo_surveys.find(q=>q.feature_id==='shower-photo-survey-2026-12-16'),p=s?.observed_features.find(q=>q.id==='shower-accessories-observed')?.working_towel_profile;if(!p)return;
 const room=r.rooms.find(q=>q.id===6),floor=r.shower_vanity_worktop_audit.floor_z_mm,towels=[];
 assert(!p.field_verified&&p.actual_dimensions_mm===null&&p.actual_coordinates_mm===null&&p.towels.length===2,'SH-13 towel provenance');
 for(const t of p.towels){
  const h=r.shower_hooks_photo_audit.hooks.find(q=>q.id===t.hook_id),hook=r.photo_objects.find(q=>q.id===t.hook_id);
  assert(h&&hook&&!r.photo_objects.some(q=>q.id===t.id)&&!r.objects.some(q=>q.id===t.id),'SH-13 towel unique anchor and ID');
  const [wall,cy,cz]=h.working_center_mm,dir=wall>room.geometry.bounds[2]-1?-1:1,tip=dir<0?hook.preview_bounds[0][0]:hook.preview_bounds[1][0],D=t.working_depth_mm,W=t.working_width_mm,H=t.working_drop_mm;
  const x=dir<0?tip-D+4:tip-4,y=cy-W/2,z=cz-H,box=[[x,y,z],[x+D,y+W,z+H]];
  assert(box[0][0]>=room.geometry.bounds[0]&&box[1][0]<=room.geometry.bounds[2]&&box[0][1]>=room.geometry.bounds[1]&&box[1][1]<=room.geometry.bounds[3]&&z>floor,'SH-13 towel inside room');
  const name='Жёлто-белое полотенце — '+(t.hook_id===16009?'у кабины':'у входа'),q=[x,y,z,D,W,H,'#efba24',{shape:'smooth_upholstery',shower_towel:{normal_direction:dir,band_direction:t.band_direction}}];
  r.photo_objects.push({id:t.id,room:6,name,category:'accessory',feature_id:p.id,source_refs:p.source_refs.slice(),persistent_photo_refs:p.source_refs.slice(),photos:[],status:'photo_reference_reconstruction',source_status:p.source_status,geometry_status:p.source_status,dimension_status:'visual_estimate_not_measured',actual_dimensions_mm:null,actual_coordinates_mm:null,field_verified:false,visibility_role:'furniture',plan_role:'visual_only',parts:[q],part_roles:['draped_striped_cloth'],part_shapes:['smooth_upholstery'],preview_bounds:box,material_status:'photo_observed_yellow_white_stripes_procedural_fold_not_raster_verified'});
  towels.push({id:t.id,hook_id:t.hook_id,working_dimensions_mm:[D,W,H],bounds_mm:box});
 }
 r.shower_towels_photo_audit={source_id:p.id,towels,source_refs:p.source_refs,field_verified:false};
}

function restoreShowerMatPhoto(db){
 const r=db.records,a=r.shower_mat_photo_audit;if(!a)return;
 r.photo_objects=r.photo_objects.filter(q=>q.id!==a.object_id);delete r.shower_mat_photo_audit;
}
function reconstructShowerMatPhoto(db){
 const r=db.records,s=db.survey.photo_surveys.find(q=>q.feature_id==='shower-photo-survey-2026-12-16'),p=s?.observed_features.find(q=>q.id==='shower-accessories-observed')?.working_mat_profile;if(!p)return;
 const cabin=r.objects.find(q=>q.id===p.cabin_id),vanity=r.photo_objects.find(q=>q.id===p.vanity_top_id),room=r.rooms.find(q=>q.id===6),floor=r.shower_vanity_worktop_audit.floor_z_mm,parts=[],roles=[];
 assert(cabin&&vanity&&!r.photo_objects.some(q=>q.id===p.object_id)&&p.actual_dimensions_mm===null&&p.actual_coordinates_mm===null&&!p.field_verified,'SH-13 mat provenance');
 const L=p.working_tile_size_mm,nx=p.working_columns,ny=p.working_rows,g=p.working_gap_mm,N=p.working_slats_per_tile,h=p.working_board_height_mm,k=p.working_support_height_mm,w=p.working_support_width_mm,span=L-g,b=(span-(N-1)*g)/N;
 const X=cabin.min[0]-p.working_cabin_clearance_mm,x=X-nx*L,y=vanity.preview_bounds[1][1]+p.working_vanity_clearance_mm,Y=y+ny*L;
 assert(x>=room.geometry.bounds[0]&&X<cabin.min[0]&&y>vanity.preview_bounds[1][1]&&Y<=room.geometry.bounds[3]&&b>0&&w>0&&2*w<span,'SH-13 mat floor clearance');
 const put=(q,role)=>{parts.push(q);roles.push(role);};
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
  const a=x+i*L+g/2,c=y+j*L+g/2,turn=(i+j)%2===1;
  for(let m=0;m<N;m++){const v=m*(b+g),color=p.working_colors[(m+i+j)%p.working_colors.length];put(turn?[a+v,c,floor+k,b,span,h,color]:[a,c+v,floor+k,span,b,h,color],'tile_'+i+'_'+j+'_slat_'+m);}
  for(const [m,v] of [0,span-w].entries())put(turn?[a,c+v,floor,span,w,k,'#6b4a30']:[a+v,c,floor,w,span,k,'#6b4a30'],'tile_'+i+'_'+j+'_support_'+m);
 }
 const min=[0,1,2].map(j=>Math.min(...parts.map(q=>q[j]))),max=[0,1,2].map(j=>Math.max(...parts.map(q=>q[j]+q[j+3])));
 const item={id:p.object_id,room:6,name:'Деревянный решётчатый коврик',category:'accessory',feature_id:p.id,source_refs:p.source_refs.slice(),persistent_photo_refs:p.source_refs.slice(),photos:[],status:'photo_reference_reconstruction',source_status:p.source_status,geometry_status:p.source_status,dimension_status:'visual_estimate_not_measured',actual_dimensions_mm:null,actual_coordinates_mm:null,field_verified:false,visibility_role:'furniture',plan_role:'visual_only',parts,part_roles:roles,part_shapes:parts.map(()=> 'box'),preview_bounds:[min,max],material_status:'photo_observed_wood_color_fallback_not_raster_verified'};
 r.photo_objects.push(item);r.shower_mat_photo_audit={source_id:p.id,object_id:item.id,source_refs:p.source_refs,working_nominal_dimensions_mm:[nx*L,ny*L,h+k],bounds_mm:item.preview_bounds,slat_count:nx*ny*N,support_count:nx*ny*2,field_verified:false};
}

function restoreShowerHooksPhoto(db){
 const r=db.records,a=r.shower_hooks_photo_audit;if(!a)return;
 const ids=new Set(a.hooks.map(q=>q.id));r.photo_objects=r.photo_objects.filter(q=>!ids.has(q.id));
 r.elevations=r.elevations.map(e=>e.geometry?.object_details?.some(q=>ids.has(q.id))?{...e,geometry:{...e.geometry,object_details:e.geometry.object_details.filter(q=>!ids.has(q.id))}}:e);
 delete r.shower_hooks_photo_audit;
}
function reconstructShowerHooksPhoto(db){
 const r=db.records,s=db.survey.photo_surveys.find(q=>q.feature_id==='shower-photo-survey-2026-12-16'),p=s?.observed_features.find(q=>q.id==='shower-accessories-observed')?.working_hook_profile;if(!p)return;
 const floor=r.shower_vanity_worktop_audit.floor_z_mm,room=r.rooms.find(q=>q.id===6),holder=r.objects.find(q=>q.id===p.existing_paper_holder_archive_id),hooks=[];
 const plane=(id,axis)=>{const a=r.architecture.find(q=>q.id===id),v=a&&ext(a.triangles.flat(),axis);assert(v&&Math.abs(v[1]-v[0])<1e-5,'SH-13 hook planar reference '+id);return v[0];};
 assert(holder&&p.actual_dimensions_mm===null&&p.actual_coordinates_mm===null&&!p.field_verified,'SH-13 hook provenance and retained paper holder');
 for(const h of p.hooks){
  assert(!r.photo_objects.some(q=>q.id===h.id)&&!r.objects.some(q=>q.id===h.id),'SH-13 duplicate hook');
  const w=plane(h.wall_face_id,0),y=plane(h.side_face_id,1)+h.side_offset_mm,z=floor+h.height_above_floor_mm,dir=h.normal_direction,parts=[],roles=[];
  const cylinder=(offset,d,diam,role,color)=>{const x=w+dir*offset,X=x+dir*d;parts.push([Math.min(x,X),y-diam/2,z-diam/2,d,diam,diam,color,{shape:'cylinder',axis:'x'}]);roles.push(role);};
  cylinder(0,p.working_rosette_depth_mm,p.working_rosette_diameter_mm,'wall_rosette','#aeb6ba');
  cylinder(p.working_rosette_depth_mm,p.working_stem_depth_mm,p.working_stem_diameter_mm,'stem','#d6dcdf');
  cylinder(p.working_rosette_depth_mm+p.working_stem_depth_mm,p.working_tip_depth_mm,p.working_tip_diameter_mm,'rounded_hook_tip','#b9c3c8');
  const min=[0,1,2].map(j=>Math.min(...parts.map(q=>q[j]))),max=[0,1,2].map(j=>Math.max(...parts.map(q=>q[j]+q[j+3]))),[x,Y0]=min,[X,Y1]=max;
  assert(min[0]>=room.geometry.bounds[0]-1e-6&&max[0]<=room.geometry.bounds[2]+1e-6&&min[1]>=room.geometry.bounds[1]&&max[1]<=room.geometry.bounds[3]&&min[2]>=floor&&max[2]<room.geometry.ceiling.world_z_mm,'SH-13 hook inside room');
  const name='Металлический крючок для полотенца '+h.id;
  const item={id:h.id,room:6,name,category:'fixture',feature_id:p.id,source_refs:p.source_refs.slice(),persistent_photo_refs:p.source_refs.slice(),photos:[],status:'photo_reference_reconstruction',source_status:p.source_status,geometry_status:p.source_status,dimension_status:'visual_estimate_not_measured',actual_dimensions_mm:null,actual_coordinates_mm:null,field_verified:false,visibility_role:'fixed_equipment',plan_role:'overhead',parts,part_roles:roles,part_shapes:parts.map(()=> 'cylinder'),preview_bounds:[min,max],plan_rings:[[[x,Y0],[X,Y0],[X,Y1],[x,Y1],[x,Y0]]],material_status:'photo_observed_chrome_color_fallback_not_reflection_verified'};
  r.photo_objects.push(item);
  for(const e of r.elevations){const g=e.geometry,pr=g?.projection;if(g?.room_id!==6||!pr||!g.faces?.includes(Number(h.wall_face_id.slice(5))))continue;
   const coord=v=>pr.direction===1?v-pr.span_mm[0]:pr.span_mm[1]-v;
   const rings=parts.map(q=>Array.from({length:25},(_,i)=>{const a=2*Math.PI*i/24;return [coord(q[1]+q[4]*(1+Math.cos(a))/2),q[2]+q[5]*(1+Math.sin(a))/2-pr.floor_z_mm];}));
   g.object_details=[...(g.object_details||[]),{id:h.id,name,kind:'fixture',feature_id:p.id,rings,facade_parts:rings.map((ring,i)=>({role:roles[i],ring})),status:p.source_status}];
  }
  hooks.push({id:h.id,wall_face_id:h.wall_face_id,working_center_mm:[w,y,z],bounds_mm:item.preview_bounds});
 }
 r.shower_hooks_photo_audit={source_id:p.id,hooks,source_refs:p.source_refs,existing_paper_holder_archive_id:holder.id,field_verified:false};
}

function restoreShowerAccessPhoto(db){
 const r=db.records,id='SH-13-access-hatches-photo-r1',ids=new Set([16005,16006]);
 r.photo_objects=r.photo_objects.filter(q=>!(q.feature_id===id&&ids.has(q.id)));
 r.elevations=r.elevations.map(e=>e.geometry?.object_details?.some(q=>q.feature_id===id&&ids.has(q.id))?{...e,geometry:{...e.geometry,object_details:e.geometry.object_details.filter(q=>!(q.feature_id===id&&ids.has(q.id)))}}:e);
 delete r.shower_access_photo_audit;
}
function reconstructShowerAccessPhoto(db){
 const r=db.records,s=db.survey.photo_surveys.find(q=>q.feature_id==='shower-photo-survey-2026-12-16'),p=s?.observed_features.find(q=>q.id==='shower-access-observed')?.working_access_profile;
 if(!p)return;
 const room=r.rooms.find(q=>q.id===6),floor=r.shower_vanity_worktop_audit.floor_z_mm,ceiling=room.geometry.ceiling.world_z_mm,box=r.photo_objects.find(q=>q.id===p.box_id);
 const plane=(id,axis)=>{const a=r.architecture.find(q=>q.id===id),v=a&&ext(a.triangles.flat(),axis);assert(v&&Math.abs(v[1]-v[0])<1e-5,'SH-13 planar reference '+id);return v[0];};
 const wall=plane(p.wall_face_id,1),rear=plane(p.rear_wall_face_id,0),depth=p.working_frame_depth_mm,stile=p.working_stile_width_mm,rail=p.working_rail_height_mm,th=p.working_blade_thickness_mm,angle=p.working_blade_angle_deg;
 assert(p.actual_dimensions_mm===null&&p.actual_coordinates_mm===null&&p.concealed_opening_geometry_mm===null&&p.concealed_communications_mm===null&&!p.field_verified&&box,'SH-13 source provenance');
 const theta=Math.abs(angle)*Math.PI/180,C=Math.cos(theta),S=Math.sin(theta),panels=[];
 for(const a of p.panels){
  assert(!r.photo_objects.some(q=>q.id===a.id)&&!r.objects.some(q=>q.id===a.id),'SH-13 duplicate canonical ID');
  const X=rear-a.working_rear_offset_mm,x=X-a.working_width_mm,y=wall-depth;
  const z=a.role==='upper'?floor+a.working_bottom_above_floor_mm:box.preview_bounds[1][2]+a.working_clearance_above_box_mm;
  const Z=a.role==='upper'?ceiling-a.working_top_clearance_mm:z+a.working_height_mm;
  const H=Z-z,W=X-x,N=a.working_slat_count,pitch=(H-2*rail)/N;
  const bw=Math.min((.9*pitch-th*S)/C,(depth-th*C)/S),dy=bw*S+th*C,dz=bw*C+th*S;
  assert(x>=room.geometry.bounds[0]&&X<=rear&&z>=floor&&Z<ceiling&&H>2*rail&&W>2*stile&&bw>0&&dy<=depth+1e-6&&dz<pitch,'SH-13 positive non-overlapping panel and blade dimensions');
  const parts=[],roles=[],put=(q,role)=>{parts.push(q);roles.push(role);};
  const color=p.working_frame_color;
  put([x,y,z,stile,depth,H,color],'left_stile');put([X-stile,y,z,stile,depth,H,color],'right_stile');
  put([x+stile,y,z,W-2*stile,depth,rail,color],'bottom_rail');put([x+stile,y,Z-rail,W-2*stile,depth,rail,color],'top_rail');
  for(let i=0;i<N;i++){const cz=z+rail+(i+.5)*pitch;put([x+stile,y+(depth-dy)/2,cz-dz/2,W-2*stile,dy,dz,p.working_blade_colors[i%p.working_blade_colors.length],{shape:'louver_slat',blade_width_mm:bw,blade_thickness_mm:th,angle_deg:angle}],'louver_'+(i+1));}
  const name=a.role==='upper'?'Верхняя деревянная жалюзийная ревизия':'Нижняя деревянная жалюзийная ревизия';
  const o={id:a.id,room:6,name,category:'fixture',feature_id:p.id,source_refs:p.source_refs.slice(),persistent_photo_refs:p.source_refs.slice(),photos:[],status:'photo_reference_reconstruction',source_status:p.source_status,geometry_status:p.source_status,dimension_status:'visual_estimate_not_measured',actual_dimensions_mm:null,actual_coordinates_mm:null,field_verified:false,visibility_role:'fixed_equipment',plan_role:'overhead',parts,part_roles:roles,part_shapes:parts.map(q=>q[7]?.shape||'box'),plan_rings:[[[x,y],[X,y],[X,wall],[x,wall],[x,y]]],preview_bounds:[[x,y,z],[X,wall,Z]],material_status:'photo_observed_wood_color_fallback_not_raster_verified',concealed_geometry_mm:null};
  r.photo_objects.push(o);
  for(const e of r.elevations){
   const g=e.geometry,pr=g?.projection;if(g?.room_id!==6||!pr||!g.faces?.includes(Number(p.wall_face_id.slice(5))))continue;
   const axis=pr.world_axis,coord=v=>pr.direction===1?v-pr.span_mm[0]:pr.span_mm[1]-v;
   const ring=q=>{const u=coord(q[axis]),v=coord(q[axis]+q[axis+3]),lo=Math.min(u,v),hi=Math.max(u,v),z0=q[2]-pr.floor_z_mm,z1=z0+q[5];return [[lo,z0],[hi,z0],[hi,z1],[lo,z1],[lo,z0]];};
   g.object_details=[...(g.object_details||[]),{id:o.id,name,kind:'service_hatch',feature_id:p.id,rings:parts.map(ring),facade_parts:parts.map((q,i)=>({role:roles[i],ring:ring(q)})),status:p.source_status}];
  }
  panels.push({id:o.id,role:a.role,bounds_mm:o.preview_bounds,slat_count:N,blade_pitch_mm:pitch,working_dimensions_mm:[W,depth,H],field_verified:false});
 }
 assert(panels.length===2&&panels[1].bounds_mm[1][2]<panels[0].bounds_mm[0][2],'SH-13 two vertically separate access panels');
 r.shower_access_photo_audit={source_id:p.id,source_refs:p.source_refs,wall_face_id:p.wall_face_id,panels,concealed_opening_geometry_mm:null,concealed_communications_mm:null,field_verified:false};
}

function restoreShowerLaundryFurniture(db){
 const r=db.records,a=r.shower_laundry_furniture_source;
 if(!a)return;
 const ids=new Set(a.replacement_ids),saved=new Map(a.objects.map(q=>[q.id,q]));
 r.objects=r.objects.map(q=>saved.get(q.id)||q);
 r.photo_objects=r.photo_objects.filter(q=>!ids.has(q.id));
 db.meta.skip_asset_ids=db.meta.skip_asset_ids.filter(id=>!a.added_skip_ids.includes(id));
 r.elevations=r.elevations.map(e=>e.geometry?.object_details?.some(q=>ids.has(q.id))?{...e,geometry:{...e.geometry,object_details:e.geometry.object_details.filter(q=>!ids.has(q.id))}}:e);
 delete r.shower_laundry_furniture_source;delete r.shower_laundry_furniture_audit;
}
function reconstructShowerLaundryFurniture(db){
 const r=db.records,s=db.survey.photo_surveys.find(q=>q.feature_id==='shower-photo-survey-2026-12-16'),p=s?.observed_features.find(q=>q.id==='shower-laundry-observed')?.working_furniture_profile,t=s?.observed_features.find(q=>q.id==='shower-toilet-observed')?.working_storage_profile,a=r.shower_vanity_worktop_audit;
 if(!p||!t||!a)return;
 const obj=id=>{const q=r.objects.find(q=>q.id===id);assert(q?.min&&q?.max,'SH-12 missing archive object '+id);return q;};
 const plane=(id,axis)=>{const q=r.architecture.find(q=>q.id===id),v=q&&ext(q.triangles.flat(),axis);assert(v&&Math.abs(v[1]-v[0])<1e-5,'SH-12 missing planar anchor '+id);return v[0];};
 const top=obj(p.archive_top_id),end=obj(p.archive_end_id),machine=obj(p.archive_machine_id),holder=obj(p.archive_holder_id),toilet=obj(t.toilet_id),cabin=obj(t.adjacent_cabin_id);
 const floor=a.floor_z_mm,back=plane(p.wall_face_id,1),entry=plane(p.entry_face_id,0),rear=plane(t.rear_wall_face_id,0);
 const replaced=[top,end],replacement_ids=[p.replacement_id,t.replacement_id],skip=db.meta.skip_asset_ids;
 assert(p.actual_dimensions_mm===null&&t.actual_dimensions_mm===null&&!p.field_verified&&!t.field_verified&&t.concealed_geometry_mm===null,'SH-12 unmeasured furniture provenance');
 assert(r.photo_objects.every(q=>!replacement_ids.includes(q.id)),'SH-12 duplicate replacement ID');
 r.shower_laundry_furniture_source={replacement_ids,objects:replaced.map(q=>JSON.parse(JSON.stringify(q))),added_skip_ids:replaced.map(q=>q.id).filter(id=>!skip.includes(id))};
 const make=(cfg,name,parts,roles,archiveIds,wallFaces)=>{
  const min=[0,1,2].map(j=>Math.min(...parts.map(q=>q[j]))),max=[0,1,2].map(j=>Math.max(...parts.map(q=>q[j]+q[j+3]))),[x,y]=min,[X,Y]=max;
  assert(parts.every(q=>q.slice(0,6).every(Number.isFinite)&&q.slice(3,6).every(v=>v>0))&&x>=entry-1e-6&&X<=rear+1e-6&&Y<=back+1e-6&&min[2]>=floor-1e-6,'SH-12 physical working bounds '+cfg.id);
  const item={id:cfg.replacement_id,room:6,name,category:'furniture',feature_id:cfg.id,source_refs:cfg.source_refs.slice(),persistent_photo_refs:cfg.source_refs.slice(),supersedes_archive_ids:archiveIds,photos:[],status:'photo_reference_reconstruction',source_status:cfg.source_status,geometry_status:cfg.source_status,dimension_status:'calculated_working_geometry_not_owner_measured',actual_dimensions_mm:null,actual_coordinates_mm:null,field_verified:false,visibility_role:'furniture',plan_role:'furniture',parts,part_roles:roles,part_shapes:parts.map(()=> 'box'),plan_rings:[[[x,y],[X,y],[X,Y],[x,Y],[x,y]]],preview_bounds:[min,max],material_status:'photo_observed_color_fallback_raster_not_verified'};
  r.photo_objects.push(item);
  for(const e of r.elevations){
   const g=e.geometry,pr=g?.projection;if(g?.room_id!==6||!pr||!g.faces?.some(id=>wallFaces.includes('face-'+id)))continue;
   const axis=pr.world_axis,coord=v=>pr.direction===1?v-pr.span_mm[0]:pr.span_mm[1]-v;
   const ring=q=>{const u=coord(q[axis]),v=coord(q[axis]+q[axis+3]),l=Math.min(u,v),h=Math.max(u,v),z=q[2]-pr.floor_z_mm,Z=z+q[5];return [[l,z],[h,z],[h,Z],[l,Z],[l,z]];};
   g.object_details=[...(g.object_details||[]).filter(q=>!archiveIds.includes(q.id)),{id:item.id,name,kind:'furniture',feature_id:cfg.id,rings:parts.map(ring),facade_parts:parts.map((q,i)=>({role:roles[i],ring:ring(q)})),status:cfg.source_status}];
  }
  return item;
 };
 // In both photos the top ends over the outer vertical face of the single
 // end panel. The imported top extended 275.5 mm past it, and both boards
 // extended through the finished wall. Keep the existing machine/holder.
 const x=Math.max(entry,Math.min(top.min[0],machine.min[0])),X=end.max[0],front=Math.min(top.min[1],end.min[1]),bottom=Math.max(machine.max[2],top.min[2]),th=top.max[2]-top.min[2],side=end.max[0]-end.min[0];
 assert(X-side>=machine.max[0]&&X>machine.max[0]&&back>=machine.max[1]&&Math.abs(holder.min[0]-X)<1,'SH-12 existing machine/holder fit');
 const laundry=make(p,'Деревянная столешница и торец стиральной машины',[[x,front,bottom,X-x,back-front,th,p.working_top_color],[X-side,front,floor,side,back-front,bottom-floor,p.working_end_color]],['wood_top','wood_end_panel'],replaced.map(q=>q.id),[p.wall_face_id,p.entry_face_id]);
 if(p.working_material){
  const m=r.rooms.find(q=>q.id===6).measurement.furniture_observations.countertop.working_reconstruction.material,repeat=m.physical_repeat_mm??m.working_repeat_mm;
  assert(p.working_material.texture_id===m.texture_id&&repeat?.length===2&&repeat.every(q=>Number.isFinite(q)&&q>0),'SH-14 laundry wood shared raster');
  laundry.wood_texture_grid={id:m.texture_id,grid_mm:[x,front,...repeat],joint_mm:[floor,bottom+th,X-x,bottom],top_grain_axis:p.working_material.top_grain_axis,end_grain_axis:p.working_material.end_grain_axis,physical_scale_verified:false,field_verified:false};
  laundry.material_status=p.working_material.source_status;
 }
 for(const old of replaced){old.current_model=false;old.render_suppressed_by=laundry.id;}
 db.meta.skip_asset_ids=[...new Set([...skip,...replaced.map(q=>q.id)])];
 // Photo 01: the rear box has a wood cap at approximately the open-lid
 // height and horizontal planks. Fit only the visible envelope in the
 // remaining strip, with a front face at the rear limit of the toilet.
 const sy=cabin.max[1],ey=plane(t.side_wall_face_id,1),fx=toilet.max[0],tx=rear,zTop=toilet.max[2],cap=t.working_top_thickness_mm,board=t.working_board_thickness_mm,gap=t.working_seam_mm,N=t.working_visible_rows,step=(zTop-cap-floor)/N;
 assert(tx-fx>board&&ey>sy&&N===4&&step>gap&&zTop>floor,'SH-12 rear box available working envelope');
 const parts=[],roles=[];
 for(let i=0;i<N;i++){const z=floor+i*step,lower=i===0?0:gap/2,upper=i===N-1?0:gap/2;parts.push([fx,sy,z+lower,board,ey-sy,step-lower-upper,t.working_front_colors[i]]);roles.push('horizontal_wood_front_'+(i+1));}
 parts.push([fx,sy,zTop-cap,tx-fx,ey-sy,cap,t.working_top_color]);roles.push('wood_top_cap');
 const box=make(t,'Деревянный короб за унитазом — видимая облицовка',parts,roles,[],[t.rear_wall_face_id,t.side_wall_face_id]);
 r.shower_laundry_furniture_audit={laundry_id:laundry.id,box_id:box.id,source_refs:[...new Set([...p.source_refs,...t.source_refs])],archive_ids:replaced.map(q=>q.id),archive_top_overhang_mm:top.max[0]-X,archive_wall_penetration_mm:[top.max[1]-back,end.max[1]-back],working_bounds_mm:[laundry.preview_bounds,box.preview_bounds],owner_laundry_dimensions_ref:p.unassigned_owner_dimensions_ref,actual_dimensions_mm:null,concealed_geometry_mm:null,field_verified:false};
}

function restoreShowerFixturesPhoto(db){
 const r=db.records,a=r.shower_fixture_photo_source;
 r.architecture=r.architecture.filter(q=>!q.id.startsWith('shower-fixture-photo-'));
 r.elevations=r.elevations.map(e=>e.geometry?.object_details?.some(q=>q.feature_id==='SH-11-fixtures')?{...e,geometry:{...e.geometry,object_details:e.geometry.object_details.filter(q=>q.feature_id!=='SH-11-fixtures')}}:e);
 if(a){const saved=new Map(a.map(q=>[q.id,q]));r.objects=r.objects.map(q=>saved.get(q.id)||q);}
 delete r.shower_fixture_photo_source;delete r.shower_fixture_photo_audit;
}
function reconstructShowerFixturesPhoto(db){
 const r=db.records,s=db.survey.photo_surveys.find(q=>q.feature_id==='shower-photo-survey-2026-12-16'),v=s?.observed_features.find(q=>q.id==='shower-vanity-observed')?.working_fixture_profile,t=s?.observed_features.find(q=>q.id==='shower-toilet-observed')?.working_fixture_profile,a=r.shower_vanity_worktop_audit;
 if(!a||!v||!t)return;
 assert(v.actual_dimensions_mm===null&&t.actual_dimensions_mm===null&&!v.field_verified&&!t.field_verified&&t.concealed_cistern_geometry_mm===null,'SH-11 provenance');
 const ids=[4,5,6,83,84],obj=id=>r.objects.find(q=>q.id===id),copy=q=>JSON.parse(JSON.stringify(q));
 r.shower_fixture_photo_source=ids.map(id=>copy(obj(id)));
 const fixtures=[],surfaces=[],[lo,hi]=a.working_bounds_mm,z=hi[2],floor=a.floor_z_mm,room=r.rooms.find(q=>q.id===6),roomBounds=room.geometry.bounds;
 const ceramic=[245,246,242,255],white=[248,248,245,255],chrome=[187,193,196,255],dark=[69,72,70,255],N=80;
 const circle=(cx,cy,rx,ry,zz,n=N)=>Array.from({length:n},(_,i)=>[cx+rx*Math.cos(i*2*Math.PI/n),cy+ry*Math.sin(i*2*Math.PI/n),zz]);
 const quad=(arr,a,b,c,d)=>arr.push([a,b,c],[a,c,d]),sides=(A,B)=>{const arr=[];for(let i=0;i<A.length;i++){const j=(i+1)%A.length;quad(arr,A[i],A[j],B[j],B[i]);}return arr;};
 const stack=rings=>rings.slice(1).flatMap((q,i)=>sides(rings[i],q));
 const put=(id,name,color,triangles,profile,role)=>{
  assert(triangles.length&&triangles.every(tr=>tr.length===3&&tr.every(p=>p.length===3&&p.every(Number.isFinite))),'SH-11 finite triangle '+id+'/'+name);
  const surface_id='shower-fixture-photo-'+id+'-'+name;
  r.architecture.push({id:surface_id,room_id:6,source_object_id:id,kind:'fixture',source_status:profile.source_status,source_refs:profile.source_refs,field_verified:false,render_only:true,material_id:'shower-fixture-'+role,color,triangles});
  const pts=triangles.flat(),b=[0,1,2].map(j=>ext(pts,j));
  const result={surface_id,role,bounds_mm:[b.map(q=>q[0]),b.map(q=>q[1])]};
  surfaces.push(result);return result;
 };
 const unit=a=>{const n=Math.hypot(...a);assert(n>1e-8,'SH-11 tube tangent');return a.map(v=>v/n);},sub=(a,b)=>a.map((v,k)=>v-b[k]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const tube=(path,rad,n=40)=>{
  const rings=path.map((q,i)=>{const t=unit(sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)])),ref=Math.abs(t[2])<.9?[0,0,1]:[0,1,0],u=unit(cross(t,ref)),v=cross(t,u);return Array.from({length:n},(_,j)=>q.map((a,k)=>a+rad*(u[k]*Math.cos(j*2*Math.PI/n)+v[k]*Math.sin(j*2*Math.PI/n))))});
  const ts=stack(rings);for(let i=0;i<n;i++){const j=(i+1)%n;ts.push([path[0],rings[0][j],rings[0][i]],[path.at(-1),rings.at(-1)[i],rings.at(-1)[j]]);}return ts;
 };
 const flat=(ring,up=true)=>triangulateFace([ring],[0,0,up?1:-1]),ring2=q=>q.map(v=>v.slice(0,2));
 const hull=pts=>{
  const p=[...new Map(pts.map(q=>[q.slice(0,2).join(','),q.slice(0,2)])).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const chain=seq=>{const h=[];for(const q of seq){while(h.length>1&&turn(h[h.length-2],h.at(-1),q)<=1e-9)h.pop();h.push(q);}return h;};
  return [...chain(p).slice(0,-1),...chain(p.slice().reverse()).slice(0,-1)];
 };
 const finish=(id,start,profile,outline=null)=>{
  const o=obj(id),parts=surfaces.slice(start),points=parts.flatMap(q=>r.architecture.find(s=>s.id===q.surface_id).triangles.flat()),b=[0,1,2].map(j=>ext(points,j)),min=b.map(q=>q[0]),max=b.map(q=>q[1]);
  assert(min[0]>=roomBounds[0]-1e-5&&max[0]<=roomBounds[2]+1e-5&&min[1]>=roomBounds[1]-1e-5&&max[1]<=roomBounds[3]+1e-5&&min[2]>=floor-1e-6&&max[2]<room.geometry.ceiling.world_z_mm,'SH-11 fixture inside room '+id);
  o.archive_fitted_bounds_mm=[o.min.slice(),o.max.slice()];o.min=min;o.max=max;o.outline=outline||[hull(points)];o.source_status=profile.source_status;o.field_verified=false;o.actual_dimensions_mm=null;
  o.working_fixture_geometry={id,source_refs:profile.source_refs,actual_dimensions_mm:null,geometry_bounds_mm:[min,max],surface_ids:parts.map(q=>q.surface_id),outline_mm:o.outline,field_verified:false};
  fixtures.push(o.working_fixture_geometry);return o.working_fixture_geometry;
 };
 const bowlCenters=[];
 for(const id of [5,83]){
  const o=obj(id),cx=(o.min[0]+o.max[0])/2,cy=lo[1]+(hi[1]-lo[1])*v.working_bowl_center_depth_fraction,R=v.working_bowl_diameter_mm/2,H=v.working_bowl_height_mm,T=v.working_bowl_rim_thickness_mm,D=v.working_bowl_drain_radius_mm,start=surfaces.length;
  assert(cx-R>=lo[0]&&cx+R<=hi[0]&&cy-R>lo[1]&&cy+R<hi[1]&&H>70&&R>T+D,'SH-11 bowl fits measured slab');
  const q=(radius,height)=>circle(cx,cy,radius,radius,z+height);
  const outside=[[.36,0],[.40,5],[.50,13],[.62,25],[.75,43],[.86,64],[.94,85],[.985,105],[1,115],[.998,H]].map(([f,h])=>q(R*f,h*H/120));
  // Continuous rounded outer wall, rounded lip, and inner glazed bowl.
  const inside=[q(R-T,H),q(R-T-2,H-6),q(R*.92,H-20),q(R*.83,H-36),q(R*.70,H-54),q(R*.54,H-72),q(R*.36,H-88),q(D+7,17),q(D,15)];
  put(id,'ceramic',ceramic,[...flat(outside[0],false),...stack(outside),...sides(outside.at(-1),inside[0]),...stack(inside)],v,'ceramic');
  const drainRim=q(D,15),drainInner=q(D-4,14);
  put(id,'drain-rim',chrome,sides(drainRim,drainInner),v,'metal');
  put(id,'drain-screen',[153,155,148,255],flat(drainInner),v,'drain');
  const holes=[];for(let k=0;k<8;k++){const a=k*Math.PI/4,hole=circle(cx+9*Math.cos(a),cy+9*Math.sin(a),2.1,2.1,z+14.2,16);holes.push(...flat(hole));}holes.push(...flat(circle(cx,cy,2.7,2.7,z+14.2,16)));
  put(id,'drain-perforations',dark,holes,v,'drain-holes');
  const f=finish(id,start,v,[ring2(outside.at(-1)),ring2(inside[0])]);
  assert(Math.abs(f.geometry_bounds_mm[0][2]-z)<1e-6&&f.geometry_bounds_mm[1][2]>z+H-1e-6,'SH-11 bowl seated');
  bowlCenters.push({id,cx,cy,R,H});
 }
 for(const [i,id] of [6,84].entries()){
  const b=bowlCenters[i],o=obj(id),cx=(o.min[0]+o.max[0])/2,cy=lo[1]+v.working_tap_base_from_back_mm,R=v.working_tap_base_radius_mm,dir=unit([b.cx-cx,b.cy-cy,0]),start=surfaces.length,H=v.working_tap_body_height_mm,reach=v.working_tap_reach_mm,sp=v.working_tap_spout_height_mm;
  assert(cx-R>=lo[0]&&cx+R<=hi[0]&&cy-R>=lo[1]&&cy+R<=hi[1]&&Math.hypot(b.cx-cx,b.cy-cy)>b.R+R,'SH-11 non-overlapping faucet foot and bowl');
  const cc=(radius,zz)=>circle(cx,cy,radius,radius,z+zz,48);
  put(id,'base',chrome,[...stack([cc(R,0),cc(R,4),cc(R-3,7)]),...flat(cc(R,0),false)],v,'metal');
  const body=[cc(R-5,7),cc(R-6,14),cc(R-8,H-24),cc(R-9,H-8),cc(R-10,H)];
  put(id,'vertical-body',chrome,[...stack(body),...flat(body.at(-1))],v,'metal');
  const at=(d,h)=>[cx+d*dir[0],cy+d*dir[1],z+h];
  const tip=at(reach,sp+2);
  put(id,'short-horizontal-spout',chrome,tube([at(5,sp-12),at(22,sp+4),at(52,sp+8),at(reach-12,sp+5),tip],11,40),v,'metal');
  put(id,'aerator',chrome,tube([tip,[tip[0],tip[1],tip[2]-13]],10,40),v,'metal');
  put(id,'aerator-screen',dark,flat(circle(tip[0],tip[1],7,7,tip[2]-13.2,32),false),v,'drain');
  const leverZ=H+6,L=v.working_tap_lever_length_mm,normal=[-dir[1],dir[0]],leverRing=(zz)=>Array.from({length:48},(_,k)=>{const a=k*2*Math.PI/48,c=Math.cos(a),s=Math.sin(a),u=L/2*(Math.sign(c)*Math.pow(Math.abs(c),.5)),w=12*(Math.sign(s)*Math.pow(Math.abs(s),.5));return [cx+(L*.28+u)*dir[0]+w*normal[0],cy+(L*.28+u)*dir[1]+w*normal[1],z+zz];});
  const A=leverRing(leverZ-5),B=leverRing(leverZ+2);
  put(id,'single-lever',chrome,[...sides(A,B),...flat(B),...flat(A,false)],v,'metal');
  put(id,'lever-pivot',chrome,tube([at(0,H-1),at(0,leverZ-5)],10,32),v,'metal');
  const f=finish(id,start,v);
  assert(f.geometry_bounds_mm[0][2]>=z-1e-6&&Math.hypot(tip[0]-b.cx,tip[1]-b.cy)<b.R-v.working_bowl_rim_thickness_mm&&tip[2]-13>z+b.H,'SH-11 spout reaches inside bowl and clears rim');
 }
 // The real photo shows a white floor-standing toilet with its lid up and
 // no exposed ceramic tank. Concealed plumbing remains explicitly unknown.
 {
  const id=4,o=obj(id),start=surfaces.length,L=t.working_length_mm,W=t.working_width_mm,H=t.working_seat_height_mm,front=o.min[0],rear=front+L,cx=(front+rear)/2,cy=(o.min[1]+o.max[1])/2;
  const e=(X,rx,ry,zz)=>circle(X,cy,rx,ry,floor+zz);
  const outer=[e(rear-165,125,105,0),e(rear-167,130,110,8),e(rear-180,125,108,75),e(rear-205,163,125,175),e(rear-235,218,156,275),e(cx,L/2*.98,W/2*.98,H-23),e(cx,L/2,W/2,H-12)];
  const inner=[e(cx-12,L*.41,W*.38,H-12),e(cx-12,L*.39,W*.36,H-24),e(cx-5,L*.33,W*.30,H-67),e(cx+15,L*.24,W*.21,H-115),e(cx+43,52,36,H-170),e(cx+43,29,25,H-200)];
  put(id,'pedestal-and-ceramic-bowl',ceramic,[...flat(outer[0],false),...stack(outer),...sides(outer.at(-1),inner[0]),...stack(inner)],t,'ceramic');
  put(id,'visible-bowl-bottom',[144,161,158,255],flat(inner.at(-1)),t,'ceramic-water-preview');
  const seatA=e(cx,L*.482,W*.482,H-12),seatB=e(cx,L*.48,W*.48,H),seatI=e(cx-12,L*.415,W*.375,H),seatJ=e(cx-12,L*.41,W*.37,H-12);
  put(id,'white-seat-ring',white,[...sides(seatA,seatB),...sides(seatB,seatI),...sides(seatI,seatJ),...sides(seatJ,seatA)],t,'white-seat');
  const lidH=t.working_open_lid_height_mm,lidW=W*.91,hingeX=rear-68,zc=floor+H+lidH/2;
  const lid=(th)=>Array.from({length:80},(_,i)=>{const a=i*2*Math.PI/80,c=Math.cos(a),s=Math.sin(a),Y=cy+lidW/2*Math.sign(c)*Math.pow(Math.abs(c),.67),Z=zc+lidH/2*Math.sign(s)*Math.pow(Math.abs(s),.72),X=hingeX+(Z-floor-H)*.115+th;return [X,Y,Z];});
  const A=lid(0),B=lid(14);
  put(id,'upright-white-lid',white,[...sides(A,B),...triangulateFace([A],[-1,0,.115]),...triangulateFace([B],[1,0,-.115])],t,'white-seat');
  for(const sign of [-1,1]){const yy=cy+sign*W*.27;put(id,'lid-hinge-'+(sign<0?'left':'right'),white,tube([[hingeX,yy-14,floor+H-4],[hingeX,yy+14,floor+H-4]],13,24),t,'white-seat');}
  const f=finish(id,start,t,[ring2(outer.at(-1)),ring2(seatI)]);
  assert(Math.abs(f.geometry_bounds_mm[0][2]-floor)<1e-6&&f.geometry_bounds_mm[1][0]<roomBounds[2],'SH-11 floor toilet and hidden tank space');
  const cabin=r.shower_cabin_photo_audit?.assembly_bounds_mm;
  assert(!cabin||f.geometry_bounds_mm[0][1]>cabin[1][1],'SH-11 toilet clear of cabin');
 }
 // Four small metal fixings on the same reflective plane; do not make a
 // duplicate mirror or give the clips the mirror shader's object ID.
 const mirror=obj(8),mr=v.working_mirror_clip_radius_mm,mi=v.working_mirror_clip_inset_mm,mirrorClips=[];
 for(const [i,X] of [mirror.min[0]+mi,mirror.max[0]-mi].entries())for(const [j,Z] of [mirror.min[2]+mi,mirror.max[2]-mi].entries()){
  const Y=mirror.max[1];const p=put(8,'mirror-clip-'+i+'-'+j,chrome,tube([[X,Y,Z],[X,Y+5,Z]],mr,32),v,'mirror-fastener');mirrorClips.push(p);
 }
 // Drawing and elevations share active outline and component vertices;
 // preserve the archive transform only as provenance.
 for(const e of r.elevations.filter(q=>q.geometry?.room_id===6&&['vanity','shower_toilet'].includes(q.geometry.side))){
  const pr=e.geometry.projection,axis=pr.world_axis,u=x=>pr.direction===1?x-pr.span_mm[0]:pr.span_mm[1]-x,rect=(l,h,z,Z)=>[[l,z],[h,z],[h,Z],[l,Z],[l,z]];
  const selected=e.geometry.side==='vanity'?fixtures.filter(q=>q.id!==4):fixtures.filter(q=>q.id===4);
  const details=selected.map(q=>({id:q.id,name:obj(q.id).name,kind:'fixture',feature_id:'SH-11-fixtures',rings:q.surface_ids.map(id=>{const pts=r.architecture.find(s=>s.id===id).triangles.flat(),U=ext(pts.map(p=>[u(p[axis]),p[2]-floor]),0),V=ext(pts.map(p=>[u(p[axis]),p[2]-floor]),1);return rect(U[0],U[1],V[0],V[1]);}),status:obj(q.id).source_status,source_refs:q.source_refs,field_verified:false}));
  if(e.geometry.side==='vanity')details.push({id:8,name:'Крепления зеркала',kind:'fixture',feature_id:'SH-11-fixtures',rings:mirrorClips.map(q=>{const P=q.bounds_mm,A=[u(P[0][axis]),u(P[1][axis])].sort((a,b)=>a-b);return rect(A[0],A[1],P[0][2]-floor,P[1][2]-floor);}),status:v.source_status,source_refs:v.source_refs,field_verified:false});
  e.geometry.object_details=[...(e.geometry.object_details||[]).filter(q=>q.feature_id!=='SH-11-fixtures'),...details];
 }
 r.shower_fixture_photo_audit={replaced_archive_ids:ids,fixtures,mirror_clips:mirrorClips,source_refs:[...new Set([...v.source_refs,...t.source_refs])],field_verified:false};
}

function restoreKitchenGraphiteReturn(db){
 const r=db.records,a=r.kitchen_graphite_return_source;if(!a)return;
 for(const [key,items] of Object.entries(a.records))r[key]=r[key].map(q=>items[q.id]??q);
 Object.assign(r.rooms.find(q=>q.id===7).geometry,a.room_geometry);
 delete r.kitchen_graphite_return_source;delete r.kitchen_graphite_return_audit;
}
function reconcileKitchenGraphiteReturn(db){
 const r=db.records,obs=r.kitchen_geometry_audit?.cabinet_reconstruction?.owner_request?.sink_wall_span_observation;
 if(!obs)return;
 const room=r.rooms.find(q=>q.id===7),floor=r.floors.find(q=>q.id===room.geometry.floor_id),face=id=>r.architecture.find(q=>q.id===id),base=face('face-'+floor.id),
 graphite=face(obs.source_face_id),ret=face('face-3440091'),cooking=face('face-3440211'),wall=r.walls.find(q=>q.id==='wall-section-2');
 const [x,y,X,Y]=bounds(floor.rings.flat()),g=graphite.triangles.flat(),rv=ret.triangles.flat(),archiveGy=g[0][1],depthObs=r.kitchen_geometry_audit.cabinet_reconstruction.owner_request.graphite_return_depth_observation,depth=depthObs?.actual_finished_return_depth_mm??archiveGy-y,gy=y+depth,oldX=Math.min(...g.map(q=>q[0])),B=X-obs.actual_finished_wall_span_mm,
 z=base.triangles[0][0][2],Z=room.geometry.ceiling.world_z_mm;
 const eps=1e-6,near=(a,b)=>Math.abs(a-b)<eps;
 assert(obs.actual_finished_wall_span_mm>0&&B>x&&B<X&&gy>y&&gy<Y&&g.every(q=>near(q[1],archiveGy))&&rv.every(q=>near(q[0],oldX))&&near(Math.max(...rv.map(q=>q[1])),archiveGy)&&cooking.triangles.flat().every(q=>near(q[0],X)),'K04 return source topology');
 const entry=room.geometry.openings.find(q=>q.id==='kitchen-entry'),jamb=entry.working_opening_bounds_mm[3];
 assert(B>jamb,'K04 measured return would cross kitchen doorway');
 const southIds=['face-3440163','face-3435013','face-3440198','face-3440192','face-3440259','kitchen-south-east-return'],hiddenIds=['face-3439640','face-3439214'];
 const affectedIds=[base.id,graphite.id,ret.id,cooking.id,...southIds,...hiddenIds];
 const evs=r.elevations.filter(q=>q.geometry?.faces?.some(id=>[3440051,3440091,3440211,3440163,3435013,3440198,3440192,3440259,3439640,3439214].includes(id)));
 const copy=q=>JSON.parse(JSON.stringify(q)),save=(items)=>Object.fromEntries(items.map(q=>[q.id,copy(q)]));
 r.kitchen_graphite_return_source={records:{architecture:save(affectedIds.map(face)),walls:save([wall]),floors:save([floor]),elevations:save(evs),faces:save(r.faces.filter(q=>[3440051,3440091,3440211].includes(q.id))),segments:save(r.segments.filter(q=>[3440051,3440091,3440211].includes(q.id)))},room_geometry:copy({area_m2:room.geometry.area_m2,source_status:room.geometry.source_status,status:room.geometry.status})};
 const ring=wall.rings[0],i=ring.findIndex((q,i)=>near(q[1],y)&&q[0]<B&&ring[i+1]?.[0]>B&&near(ring[i+1][1],y));
 const j=ring.findIndex((q,k)=>k>i&&near(q[0],X)&&near(q[1],archiveGy));
 assert(i>=0&&j>i,'K04 return not on existing section chain');
 wall.rings=[[...ring.slice(0,i+1),[B,y],[B,gy],[X,gy],...(near(gy,archiveGy)?[]:[[X,archiveGy]]),...ring.slice(j+1)],...wall.rings.slice(1)];
 wall.source_refs=[...new Set([...(wall.source_refs||[]),graphite.id,ret.id,obs.id,...(depthObs?[depthObs.id]:[])])];wall.field_verified=false;
 if(wall.south_east_return)wall.south_east_return={...wall.south_east_return,boundary_role:'internal_contact_after_graphite_return'};
 wall.kitchen_graphite_return={observation_id:obs.id,source_status:depthObs?'owner_measured_finished_span_and_return_depth_working_anchor_not_field_verified':'measured_finished_span_existing_archive_return_depth_working_not_field_verified',hidden_construction_verified:false};
 const clear=[[x,y],[B,y],[B,gy],[X,gy],[X,Y],[x,Y],[x,y]];
 floor.rings=[clear];floor.area=area(clear)/1e6;floor.source_status=depthObs?'owner_measured_graphite_span_and_return_depth_working_clear_floor':'owner_measured_graphite_span_archive_return_depth_working_clear_floor';
 base.triangles=triangulateFace([clear.map(q=>[...q,z])],[0,0,1]);base.source_status=floor.source_status;
 room.geometry.area_m2=floor.area;room.geometry.source_status=floor.source_status;
 const quad=(A,B,C,D)=>[[A,B,C],[A,C,D]];
 const cuts=[B,...[...new Set(g.map(q=>q[0]))].filter(q=>q>B&&q<X&&q!==oldX).sort((a,b)=>a-b),X];
 graphite.triangles=cuts.slice(0,-1).flatMap((a,i)=>quad([a,gy,z],[cuts[i+1],gy,z],[cuts[i+1],gy,Z],[a,gy,Z]));
 ret.triangles=quad([B,y,z],[B,gy,z],[B,gy,Z],[B,y,Z]);
 cooking.triangles=cooking.triangles.map(t=>t.map(p=>near(p[1],archiveGy)?[p[0],gy,p[2]]:p));
 for(const q of [graphite,ret,cooking]){q.source_status=depthObs?'derived_owner_measured_visible_chain_working_anchor_not_field_verified':'derived_owner_span_existing_archive_return_not_field_verified';q.field_verified=false;}
 // Preserve buried archive skins for source provenance; suppress internal contact.
 const clip=(tri)=>{const a=[];for(let i=0;i<tri.length;i++){const u=tri[i],v=tri[(i+1)%tri.length],U=u[0]<=B,V=v[0]<=B;if(U)a.push(u);if(U!==V){const t=(B-u[0])/(v[0]-u[0]);a.push([B,u[1]+t*(v[1]-u[1]),u[2]+t*(v[2]-u[2])]);}}return a.slice(1,-1).map((q,i)=>[a[0],q,a[i+2]]).filter(t=>Math.abs((t[1][0]-t[0][0])*(t[2][2]-t[0][2])-(t[1][2]-t[0][2])*(t[2][0]-t[0][0]))>1e-8);};
 for(const id of southIds){const q=face(id),ts=q.triangles.flatMap(clip);if(ts.length)q.triangles=ts;else q.render_suppressed_by='kitchen-graphite-return-internal-contact';}
 for(const id of hiddenIds)face(id).render_suppressed_by='kitchen-graphite-return-internal-contact';
 syncKitchenWorkingCeiling(db);
 const ceilingAudit=r.kitchen_ceiling_wall_contact_audit;if(ceilingAudit){ceilingAudit.contacts=ceilingAudit.contacts.filter(c=>!face(c.id)?.render_suppressed_by);for(const q of [graphite,ret]){const original=r.kitchen_graphite_return_source.records.architecture[q.id],top=Math.max(...original.triangles.flat().map(p=>p[2]));ceilingAudit.contacts.push({id:q.id,archive_top_world_z_mm:top,working_top_world_z_mm:Z,extension_mm:Z-top});}}
 const projected=(q,axis,reverse=false)=>projectedWallOutline(q.triangles,axis,reverse);
 for(const [q,axis,reverse] of [[graphite,0,false],[ret,1,false],[cooking,1,false]]){
  const n=Number(q.id.slice(5)),f=r.faces.find(v=>v.id===n),s=r.segments.find(v=>v.id===n),pts=q.triangles.flat();
  if(f){f.loops=projected(q,axis,reverse).rings.map(p=>p.slice(0,-1));f.source_status='derived_from_canonical_3d_face';}
  if(s){s.a=pts.reduce((a,b)=>b[axis]<a[axis]?b:a).slice(0,2);s.b=pts.reduce((a,b)=>b[axis]>a[axis]?b:a).slice(0,2);s.length=Math.hypot(s.a[0]-s.b[0],s.a[1]-s.b[1]);s.source_status='derived_from_canonical_3d_face';}
 }
 for(const e of evs){
  let ids=e.geometry.faces.map(n=>'face-'+n).filter(id=>!face(id)?.render_suppressed_by&&face(id)?.triangles?.length);
  if(ids.includes(graphite.id))ids=[graphite.id];
  if(ids.includes(ret.id))ids=[ret.id];
  const ts=ids.flatMap(id=>face(id).triangles),axis=ts.length&&ts.flat().every(q=>near(q[1],ts[0][0][1]))?0:1;
  if(!ts.length||!ts.flat().every(q=>near(q[1-axis],ts[0][0][1-axis])))continue;
  const pp=projectedWallOutline(ts,axis);e.geometry.rings=[pp.rings];e.geometry.width=pp.width;e.geometry.height=pp.height;
  e.geometry.plane_offset=Math.sign(e.geometry.plane_offset||1)*Math.abs(ts[0][0][1-axis]);e.geometry.source_status='derived_from_canonical_3d_face_projection';e.geometry.active_source_face_ids=ids;
 }
 r.kitchen_graphite_return_audit={observation_id:obs.id,source_face_ids:[graphite.id,ret.id,cooking.id],wall_id:wall.id,archive_span_mm:X-oldX,working_span_mm:X-B,return_x_mm:B,return_depth_mm:gy-y,return_depth_status:depthObs?'owner_measured_visible_span_working_anchor_not_field_verified':'archive_derived_not_measured',return_depth_observation_id:depthObs?.id??null,archive_return_depth_mm:archiveGy-y,return_depth_residual_mm:depthObs?gy-y-depthObs.actual_finished_return_depth_mm:null,entry_wall_anchor_y_mm:y,graphite_wall_y_mm:gy,door_jamb_clearance_mm:B-jamb,removed_clear_area_mm2:(X-B)*(gy-y),floor_area_m2:floor.area,field_verified:false,hidden_construction_verified:false};
}

function openDatabase(D,db){
 assert(db?.schema==='home-twin-apartment'&&db.version===1&&db.unit==='mm','схема базы квартиры');
 restoreShowerToiletriesPhoto(db);
 restoreShowerTowelsPhoto(db);
 restoreShowerMatPhoto(db);
 restoreShowerHooksPhoto(db);
 restoreShowerAccessPhoto(db);
 restoreShowerLaundryFurniture(db);
 restoreShowerFixturesPhoto(db);
 restoreShowerVanityWorktop(db);
 restoreOwnerLivingCeiling(db);
 restoreKitchenGraphiteReturn(db);
 restoreKitchenCeilingWallFaces(db);
 restoreCorridorCeilingWallFaces(db);
 restoreBedroomEntryDepth(db);
 // Runtime derived bodies must be rebuilt from source on every load.
 delete db.records.resolved_geometry;
 restoreBathroomFloor(db);
 solveMeasuredOfficeCorridorDepth(db);
 restoreBathroomPartition(db);
 applyBathroomShaftSurvey(db);
 alignBathroomFixtures(db);
 completeOfficeDetails(db);
 removeUnsupportedWardrobeLining(db);
 ensureCanonicalRoomFloors(db);
 reconcileEntryCupboard(db);
 anchorWardrobeToLivingCorner(db);
 reconcileEntryFloor(db);
 completeCupboardJunction(db);
 syncEntryMeasurements(db);
 syncEntryProjections(db);
 mountBathroomRobes(db);
 completeBathroomDetails(db);
 reconstructBathroomTub(db);
 reconstructBathroomDoor(db);
 reconstructLivingDoor(db);
 reconstructBedroomDoor(db);
 // Resolve the common front plane before generating shared leaf coordinates.
 alignLivingEntranceFront(db);
 instantiateSharedInteriorDoors(db);
 reconcileBedroomEastPartition(db);
 deriveBedroomWestFloorPlane(db);
 deriveRemainingArchiveFloorPlanes(db);
 reconcileLivingNorthPartition(db);
 reconcileLivingStraightCorner(db);
 reconcileSmallCupboardDepth(db);
 reconcileCorridorFaceChains(db);
 reconcileArchiveSharedFloorNodes(db);
 completeSharedWoodFloor(db);
 completeDoorwayFloorTransitions(db);
 completeEntryBaseboards(db);
 solveBedroomEndWindowOpening(db);
 syncSharedExteriorWalls(db);
 reconcileKitchenEastWall(db);
 reconcileMeasuredWallCuts(db);
 reconcileNorthFacadeJunction(db);
 reconcileBathroomFinishedPlanes(db);
 reconcileJunctionCuts(db);
 reconcileLivingRightWallSection(db);
 reconcileOfficeShaftContact(db);
 normalizeWallComponentSections(db);
 enforceSurveyedClearSpace(db);
 reconcileLivingCornerJunctions(db);
 reconcileWardrobeFarJunction(db);
 reconcileWardrobeRightContact(db);
 reconcileWardrobeNearPierContact(db);
 syncCupboardFrontReturns(db);
 reconcileExactReturnNodes(db);
 reconcileBedroomEntryDepth(db);
 applyBedroomDoorSurvey(db);
 syncDoorConstructionSections(db.records,db.survey.additional_surveys.find(q=>q.id==='wardrobe')?.length_reference?.corridor_photo_observation);
 resolveDoorApertureEvidence(db.records);
 const ownerJunction=db.survey.p0_junction_owner_measurements;
 if(ownerJunction){
  const row=db.records.door_aperture_evidence.find(q=>q.entity_id==='bathroom-door-63');
  if(row){
   const obs=ownerJunction.bathroom,symbol=db.records.plan_features.find(q=>q.entity_id===row.entity_id&&q.kind==='door_opening_symbol');
   const jambs=row.installed_frame.source_ids.map(id=>db.records.architecture.find(q=>q.id===id));
   const ranges=jambs.map(q=>ext(q.triangles.flat(),row.axis)).sort((a,b)=>a[0]-b[0]);
   const span=[ranges[0][1],ranges[1][0]],width=span[1]-span[0];
   assert(width>0,'Bathroom frame body span must be positive');
   row.frame_body_span={span_mm:span,observed_mm:obs.maximum_inner_frame_body_span_mm,calculated_mm:width,residual_mm:width-obs.maximum_inner_frame_body_span_mm,source_status:'owner_measured_maximum_body_span_working_anchor',observation_id:ownerJunction.id,source_ids:row.installed_frame.source_ids.slice()};
   row.clear_passage={span_mm:null,width_mm:null,actual_minimum_width_mm:obs.minimum_clear_passage_mm??null,source_status:obs.minimum_clear_passage_mm==null?'unknown_stop_profile_not_measured':'owner_measured_minimum_passage_geometry_unresolved',central_stop_present:obs.central_stop_present,field_verified:false};
   if(obs.minimum_clear_passage_mm!=null){
    const ids=['left','right'].map(side=>'local-door-rebate-'+row.entity_id+'-jamb-'+side+'-edges');
    const stops=ids.map(id=>db.records.architecture.find(q=>q.id===id));
    assert(stops.every(q=>q?.triangles.length),'Measured bathroom passage needs two actual stop surfaces');
    const limits=stops.map(q=>ext(q.triangles.flat(),row.axis));
    const clear=[limits[0][1],limits[1][0]],minWidth=clear[1]-clear[0];
    row.clear_passage={...row.clear_passage,span_mm:clear,width_mm:minWidth,residual_mm:minWidth-obs.minimum_clear_passage_mm,source_status:'owner_measured_minimum_width_working_stop_distribution',source_ids:ids,projection_distribution_status:'symmetric_working_estimate_not_measured'};
    symbol.minimum_clear_passage_mm=minWidth;
    symbol.stop_section=stops.map((q,i)=>({entity_id:q.id,points:[[ext(q.triangles.flat(),0)[0],limits[i][0]],[ext(q.triangles.flat(),0)[1],limits[i][0]],[ext(q.triangles.flat(),0)[1],limits[i][1]],[ext(q.triangles.flat(),0)[0],limits[i][1]]]}));
   }
   row.differences_mm.working_clear_minus_archive_span=row.clear_passage.width_mm==null?null:row.clear_passage.width_mm-row.archive_finished_evidence.width_mm;
   row.differences_mm.working_frame_body_minus_archive_span=width-row.archive_finished_evidence.width_mm;
   symbol.width_measurement_role='maximum_inner_frame_body_span_not_minimum_clear_passage';
  }
 }
 // SH-Q01: derive the minimum passage from the actual fitted rebate surfaces.
 {
  const r=db.records,room=r.rooms.find(q=>q.id===6),obs=room.measurement?.contour_observations;
  if(obs?.clear_door_mm!=null){
   const row=r.door_aperture_evidence.find(q=>q.entity_id==='shower-entry'),symbol=r.plan_features.find(q=>q.entity_id===row.entity_id&&q.kind==='door_opening_symbol'),opening=room.geometry.openings.find(q=>q.id===row.entity_id);
   const ids=['left','right'].map(side=>'local-door-rebate-shower-entry-jamb-'+side+'-edges');
   const stops=ids.map(id=>r.architecture.find(q=>q.id===id));
   assert(stops.every(q=>q?.triangles.length),'SH-Q01 physical stop surfaces');
   const limits=stops.map(q=>ext(q.triangles.flat(),1)),clear=[limits[0][1],limits[1][0]],width=clear[1]-clear[0];
   row.frame_body_span={span_mm:row.clear_passage.span_mm,calculated_mm:row.clear_passage.width_mm,source_status:'working_archive_frame_body_not_measured'};
   row.clear_passage={span_mm:clear,width_mm:width,observed_width_mm:obs.clear_door_mm,residual_mm:width-obs.clear_door_mm,observation_id:obs.id,source_status:'owner_measured_minimum_width_working_stop_distribution',source_ids:ids,projection_distribution_status:'symmetric_working_estimate_not_measured',field_verified:false};
   symbol.minimum_clear_passage_mm=width;symbol.observed_minimum_clear_passage_mm=obs.clear_door_mm;
   symbol.stop_section=stops.map((q,i)=>({entity_id:q.id,points:[[ext(q.triangles.flat(),0)[0],limits[i][0]],[ext(q.triangles.flat(),0)[1],limits[i][0]],[ext(q.triangles.flat(),0)[1],limits[i][1]],[ext(q.triangles.flat(),0)[0],limits[i][1]]]}));
   opening.actual_clear_width_mm=obs.clear_door_mm;opening.owner_survey_id=obs.id;opening.clear_passage=row.clear_passage;
  }
 }
 fitDoorCasingsAndLeafSections(db.records,db.survey.p0_junction_owner_measurements);
 auditOfficeCorridorCasingSpan(db.records,db.survey.p0_junction_owner_measurements);
 auditLivingDoorSwing(db.records);
 completeCommonBaseboards(db);
 syncFinalLivingDimensions(db);
 syncOwnerLivingCeiling(db);
 syncWardrobeCabinetDepth(db);
 syncLivingCeilingCornice(db);
 syncLivingCeilingPowerOpening(db);
 syncShowerMeasuredFinish(db);
 applyArchiveExclusions(db);
 syncMeasuredEntryCoatRack(db);
 syncBedroomShelfChain(db);
 syncBedroomMeasuredCeiling(db);
 syncKitchenWorkingCeiling(db);
 reconcileKitchenCeilingWallFaces(db);
 reconcileKitchenGraphiteReturn(db);
 syncCorridorWorkingCeiling(db);
 reconcileCorridorEntryCeilingWallFaces(db);
 reconcileFinalRoomAreas(db);
 auditBedroomEndWindowDatum(db);
 reconstructSmallCupboardPhoto(db);
 reconstructKitchenCabinetry(db);
 reconstructKitchenWorktop(db);
 reconstructKitchenUpperStorage(db);
 reconstructKitchenMajorAppliances(db);
 reconstructKitchenEntryAccessories(db);
 reconstructKitchenDining(db);
 reconstructKitchenWindowZone(db);
 reconstructShowerVanityCabinet(db);
 reconstructShowerVanityWorktop(db);
 reconstructShowerCabinPhoto(db);
 reconstructShowerFixturesPhoto(db);
 reconstructShowerLaundryFurniture(db);
 reconstructShowerAccessPhoto(db);
 reconstructShowerHooksPhoto(db);
 reconstructShowerTowelsPhoto(db);
 reconstructShowerToiletriesPhoto(db);
 reconstructShowerMatPhoto(db);
 inventoryApartment(db);
 auditLivingMeasuredDepth(db);
 auditWardrobePhotoDatum(db);
 auditLivingMeasuredCasingPlanes(db);
 auditLivingDirectWindowToCasing(db);
 auditSmallCupboardGreenWallSpan(db);
 resolveOfficeLivingPartition(db);
 normalizeLivingStraightCornerSkin(db);
 conformLivingCornerEdge(db);
 classifyLivingCornerContacts(db);
 classifyLivingHeightCornerContact(db);
 classifyLivingHeightPartitionCap(db);
 removeCupboardEdgeFacetDuplicates(db);
 auditWardrobeRightCapOwnership(db);
 retainOfficeCorridorWallSkins(db.records);
 reconcileOfficeHeaderElevation(db);
 reconcileBedroomHallReturnElevations(db);
 reconcileCorridorFarElevation(db);
 deriveBalconyPartitionEvidence(db.records);
 completeKitchenCheckerboard(db);
 completeKitchenBaseboard(db);
 // Elevation schedules consume the final room geometry, not intermediate areas.
 completeLargeCupboardOuterHeight(db);
 auditLargeCupboardFoamBlockTopology(db);
 syncLargeCupboardRearLining(db);
 auditLargeCupboardAssembly(db);
 syncFinalBathroomSillElevation(db);
 syncFinalElevationSchedules(db);
 syncBedroomEndWindowProjections(db);
 reconcileSingleFaceElevations(db);
 const r=db.records,m=db.meta;db.derived_dimensions=calculateDatabase(db);
 const room_geometry=Object.fromEntries(r.rooms.filter(x=>x.geometry).map(x=>[String(x.id),x.geometry]));
 const room_measurements=Object.fromEntries(r.rooms.filter(x=>x.measurement).map(x=>[String(x.id),x.measurement]));
 const roomWork=Object.fromEntries(r.rooms.filter(x=>x.working).map(x=>[String(x.id),x.working]));
 const model={...m.model,segments:r.segments,faces:r.faces,dims:r.measurements,context:r.context,name:'Единая модель квартиры'};
 Object.assign(D,m.base);D.models=[model,model];
 D.user_confirmations={...m.user,rooms:r.rooms.map(({geometry,measurement,working,...x})=>x),known_objects:r.engineering_observations};
 D.engineering={...m.engineering,walls:r.walls.map(w=>w.rings),inferred_walls:r.uncertain_walls,wallgroups:Object.fromEntries(r.elevations.map(e=>[e.id,e.geometry])),windows:r.windows,floors:r.floors,objects:r.objects,room_geometry};
 // The owner explicitly wants the ordered Bali sofa shown before delivery.
 // Keep its physical status in the planning inventory, while using the same
 // canonical object in the shared drawing, overview and first-person view.
 const planned=o=>o.status==='planned_not_delivered'||o.status==='design_option'||o.current_model===false||o.physical_delivery_status==='future';
 const ownerVisiblePlanned=o=>o.id===15006&&Number(o.room)===5&&o.status==='planned_not_delivered'&&o.current_model!==false;
 D.photo_layer={...m.photo,objects:r.photo_objects.filter(o=>!planned(o)||ownerVisiblePlanned(o)),planned_objects:r.photo_objects.filter(planned)};
 const seatedDiagnostic=bathroomSeatedAdultDiagnostic(r);
 if(seatedDiagnostic)D.photo_layer.objects.push(seatedDiagnostic);
 D.room_measurements=room_measurements;
 D.working={...m.working,rooms:roomWork,plan_features:r.plan_features,face_measurements:Object.fromEntries(r.elevations.filter(e=>e.measurements.length).map(e=>[e.id,e.measurements])),surfaces:[...r.architecture.filter(a=>!a.render_suppressed_by&&a.boundary_role!=='internal_wall_contact'&&!a.id.startsWith('wall-living-right-')&&!['face-3440234','face-3439594'].includes(a.id)).flatMap(a=>(a.living_height_partition_cap?.active_triangles||a.triangles).flatMap((pts,i)=>a.living_height_internal_contact?.triangle_indices.includes(i)?[]:[{pts,color:a.triangle_colors?.[i]||a.color,kind:a.kind,status:a.source_status,entity_id:a.id,material_id:a.material_id}])),...rightWallSurfaces(db)],living_lighting:r.lighting,pending_surveys:(db.survey.additional_surveys||[]).filter(rec=>!r.rooms.some(x=>x.measurement?.id===rec.id))};
 // A migrated body may not be independently changed by a legacy transform.
 for(const body of r.resolved_geometry?.solids||[]){
  const mesh=r.architecture.find(q=>q.id===body.id),section=r.walls.find(q=>q.id===body.id),expected=prismWallRecord(body,PLAN_CUT_WORLD_Z_MM);
  assert(mesh&&JSON.stringify(mesh.triangles)===JSON.stringify(verticalPrismTriangles(body)),'legacy transform diverged from resolved body '+body.id);
  assert(JSON.stringify(section?.rings??null)===JSON.stringify(expected?.rings??null),'legacy section diverged from resolved body '+body.id);
 }
 // Material-only exact triangle subdivisions preserve the physical source IDs.
 if(r.shower_finish_preview){
  const p=r.shower_finish_preview.surfaces,seen=new Set();
  D.working.surfaces=D.working.surfaces.flatMap(s=>{
   if(!p[s.entity_id])return [s];if(seen.has(s.entity_id))return [];seen.add(s.entity_id);
   return p[s.entity_id].map(q=>({...s,pts:q.pts,color:q.color,material_id:q.material_id,finish_role:q.finish_role??null}));
  });
 }
 D.working.surfaces=uniqueRenderTriangles(visiblePvcSillContacts(D.working.surfaces,r));
 D.working.surfaces=applyKitchenWallFinishes(db,D.working.surfaces);
 D.working.architectural_plan=architecturalPlan(r,db.survey);
 D.working.bathroom_seated_adult_diagnostic=seatedDiagnostic?.diagnostic??null;
 r.wall_floor_intersection_audit=auditWallFloorIntersections(r);
 D.source_records=m.source_records;D.canonical=db;D.root_faces_2018=[];
 const translations=new Map(r.objects.map(o=>[o.id,o.asset_translation_mm||[0,0,0]]));
 const archiveTransforms=new Map(r.objects.filter(o=>o.archive_working_transform).map(o=>[o.id,o.archive_working_transform]));
 const skipObjects=new Set([0,...m.skip_asset_ids,...(r.shower_cabin_photo_audit?.archive_render_replaced?[3]:[]),...(r.shower_fixture_photo_audit?.replaced_archive_ids||[])]);const point=(p,id)=>{const a=archiveTransforms.get(id);if(a)return p.map((v,j)=>a.target_min_mm[j]+(v-a.source_min_mm[j])*a.scale[j]);const t=translations.get(id)||[0,0,0];return p.map((v,j)=>v+(t[j]||0));};
 const dropTriangle=(points,id)=> (m.archive_triangle_exclusions||[]).some(q=>Number(id)===q.asset_id&&points.some(p=>point(p,id)[q.axis]>=q.min_world_mm));
 const archiveColorRules=new Map(r.objects.filter(o=>o.archive_material_color_overrides?.length).map(o=>[o.id,o.archive_material_color_overrides]));
 const archiveTriangleColor=(id,rgba)=>{const rule=archiveColorRules.get(Number(id))?.find(q=>q.archive_rgb.every((v,k)=>rgba[k]===v)&&(q.alpha_max==null||rgba[3]<=q.alpha_max));return rule?[...rule.working_rgb,rgba[3]]:rgba;};
 return {data:D,database:db,revision:D.working,skipObjects,point,dropTriangle,archiveTriangleColor};
}

// Exterior wall section: a reusable survey-derived record. The unmeasured
// façade perimeter remains imported; the section is a local working detail.
function compileExteriorSections(D,g){
 const t=g.exterior_wall_defaults;if(!t)return;
 assert([t.frame_depth_mm,t.external_reveal_mm,t.internal_reveal_mm].every(v=>Number.isFinite(v)&&v>0),'типовой оконный узел');
 const E=D.engineering,W=D.working;
 const outside=new Set([3434296,3434905,3435245,3435302,3437764,3437783]);
 const sections=[];
 for(const w of E.windows){
  if(!outside.has(w.id))continue;
  const individual=w.frame_depth_mm!=null;
  const inside=individual?w.frame_depth_mm:t.internal_reveal_mm;
  const section={template_id:t.id,window_id:w.id,internal_reveal_mm:inside,internal_reveal_status:individual?'individual_survey':'owner_approximate_apartment_default',frame_depth_mm:t.frame_depth_mm,external_reveal_mm:t.external_reveal_mm,external_parameters_status:t.source_status,wall_thickness_mm:inside+t.frame_depth_mm+t.external_reveal_mm,wall_thickness_status:'calculated_mixed_sources',reference_assumption:t.reference_assumption};
  w.section=section;w.exterior_status='exterior_archive_classification';
  sections.push(section);
 }
 W.exterior_wall_defaults=t;W.exterior_sections=sections;
}
function compile(D,g){
 const E=D.engineering,R=D.measurement_revision,refs=R.raw_refs,M=D.models[1],p=g.plan,w=g.end_window,s=g.side_window,e=g.entrance,pi=g.pipes;
 const A=p.near_width_mm,B=p.far_width_mm,L=p.length_mm,H=p.finished_ceiling_mm??p.nominal_ceiling_mm;
 assert(g.schema===1&&g.unit==='mm'&&[A,B,L,H].every(v=>Number.isFinite(v)&&v>0),'обмеры');
 const rg=E.room_geometry[String(g.room_id)],floor=E.floors.find(f=>f.id===rg?.floor_id);
 assert(floor,'помещение в общей базе');
 const [fx0,fy0,fx1,fy1]=rg.bounds,fs=D.root_faces_2018.find(f=>f.id===rg.floor_id),z=fs?ext(fs.loops.flat(),2)[0]:0;
 const candidates=D.root_faces_2018.map(f=>{let q=f.loops.flat();return {f,x:ext(q,0),y:ext(q,1),z:ext(q,2)}}).filter(a=>Math.abs(a.f.normal[0])>.98&&a.x[1]-a.x[0]<2&&a.y[1]-a.y[0]>L*.45&&a.z[1]-a.z[0]>1800&&a.y[0]>fy0-500&&a.y[1]<fy1+500);
 const lf=candidates.filter(a=>eq(a.x[0],fx0,2)).sort((a,b)=>(b.y[1]-b.y[0])-(a.y[1]-a.y[0]))[0];
 const rf=candidates.filter(a=>a.x[0]>fx1+5&&a.x[0]<fx1+400&&a.y[1]-a.y[0]>L*.85).sort((a,b)=>a.x[0]-b.x[0])[0];
 assert(lf&&rf,'внутренние плоскости стен');
 const x0=lf.x[0],oldRight=rf.x[0],far=refs.wall_corner_y_mm,near=far-L,oldNear=fy0;
 assert(eq(far,fy1,1)&&Math.abs(near-oldNear)<200,'продольная привязка требует уточнения');
 const mapLongitudinal=(yy)=>interpolate(yy,[oldNear-250,oldNear,far],[oldNear-250,near,far]);
 const other=candidates.filter(a=>a.x[0]>oldRight+5&&a.x[0]<oldRight+400&&a.y[1]-a.y[0]>L*.85).sort((a,b)=>a.x[0]-b.x[0])[0];
 assert(other,'общая перегородка');const outerRight=other.x[0];
 const rightAt=y=>x0+mix(A,B,clamp((y-near)/L,0,1));
 assert(rightAt(near)<outerRight&&rightAt(far)<outerRight,'коллизия с соседним помещением');
 const W=E.windows.map(q=>({q,b:bounds(q.rings.flat())}));
 const end=W.find(a=>eq(a.b[1],far,2)&&a.b[0]>=x0-2&&a.b[2]<=oldRight+2),side=W.find(a=>eq(a.b[2],x0,2)&&a.b[1]>oldNear&&a.b[3]<far);
 assert(end&&side,'архивные привязки окон');
 const [oldN0,oldN1]=[end.b[0],end.b[2]],oldEndPlane=end.b[3],oldSidePlane=side.b[0],oldS0=side.b[1],oldS1=side.b[3];
 const frameY=far+w.inner_wall_to_frame_mm,frameX=x0-s.reveal_mm,n0=x0+w.display_only_niche_edges_mm[0],n1=x0+w.display_only_niche_edges_mm[1],f0=x0+w.display_only_frame_edges_mm[0],f1=x0+w.display_only_frame_edges_mm[1];
 const s0=near+s.provisional_edges_plan_y_mm[0],s1=near+s.provisional_edges_plan_y_mm[1],d0=x0+e.inner_door_edges_plan_x_mm[0],d1=x0+e.inner_door_edges_plan_x_mm[1],t0=x0+e.outer_trim_edges_plan_x_mm[0],t1=x0+e.outer_trim_edges_plan_x_mm[1];
 assert(eq(n1-n0,w.wall_plane_niche_width_mm)&&eq(f1-f0,w.frame_width_mm)&&eq(d1-d0,e.inner_span_mm)&&eq(s1-s0,s.width_mm),'размеры проёмов');
 const door=E.objects.filter(o=>o.category==='door'&&o.min[0]>=x0&&o.max[0]<=outerRight&&o.min[1]<oldNear&&o.max[1]>oldNear-250).sort((a,b)=>Math.abs(a.max[1]-oldNear)-Math.abs(b.max[1]-oldNear))[0];
 assert(door,'привязка двери');
 const xs=E.walls.flat(2).filter(q=>q[1]>=oldNear-100&&q[1]<=oldNear+45&&q[0]>=door.min[0]-150&&q[0]<=door.max[0]+150).map(q=>q[0]);
 const oldT0=Math.max(...xs.filter(x=>x<door.min[0])),oldT1=Math.min(...xs.filter(x=>x>door.max[0])),oldD0=Math.min(...xs.filter(x=>x>=door.min[0]&&x<door.min[0]+150)),oldD1=Math.max(...xs.filter(x=>x<=door.max[0]&&x>door.max[0]-150));
 assert([x0,oldT0,oldD0,oldD1,oldT1,oldRight,outerRight].every((v,i,a)=>Number.isFinite(v)&&(!i||v>a[i-1])),'архивная дверная цепочка');
 assert([x0,t0,d0,d1,t1,rightAt(near),outerRight].every((v,i,a)=>!i||v>a[i-1]),'дверная цепочка');
 const extension=Math.max(0,frameY-oldEndPlane),oldDepth=oldEndPlane-far;
 function mapPlan(q){
  let [x,y]=q;const ox=x,oy=y;
  if(oy>=oldNear-250&&oy<=oldEndPlane+150&&ox>=oldSidePlane-2&&ox<=outerRight+.1){
   y=mapLongitudinal(oy);
  }
  if(oy>=oldNear-100&&oy<=oldEndPlane+150&&x>=x0-.1&&x<=outerRight+.1){
   x=clamp(x,x0,outerRight);
   const basic=interpolate(x,[x0,oldRight,outerRight],[x0,rightAt(y),outerRight]);
   const dn=interpolate(x,[x0,oldT0,oldD0,oldD1,oldT1,oldRight,outerRight],[x0,t0,d0,d1,t1,rightAt(near),outerRight]);
   const depth=clamp((y-far)/oldDepth,0,1),en=interpolate(x,[x0,oldN0,oldN1,oldRight,outerRight],[x0,mix(n0,f0,depth),mix(n1,f1,depth),rightAt(far),outerRight]);
   x=mix(mix(basic,dn,clamp((near+350-y)/350,0,1)),en,clamp((y-far+500)/500,0,1));
  }
  if(ox>=oldSidePlane-2&&ox<=x0+100&&oy>=oldNear&&oy<=far)y=mix(y,interpolate(oy,[oldNear,oldS0,oldS1,far],[near,s0,s1,far]),clamp((x0+100-ox)/100,0,1));
  // The archived external facade is not moved to an unmeasured plane. Measured reveal/frame geometry is represented separately, with the exterior reference explicitly unverified.
  if(eq(ox,oldRight,.15)&&eq(oy,oldNear,30))y=near;
  if(eq(ox,oldRight,.15)&&eq(oy,far,30))y=far;
  return [x,y,...q.slice(2)];
 }
 const skipObjects=new Set(E.objects.filter(o=>o.id===door.id||o.category==='window'&&((o.min[1]>=far-100&&o.max[1]<=oldEndPlane+150&&o.min[0]>=x0-50&&o.max[0]<=oldRight+50)||(o.min[0]>=oldSidePlane-10&&o.max[0]<=x0+100&&o.min[1]>=oldS0-100&&o.max[1]<=oldS1+250))).map(o=>o.id));
 const shift=new Map();for(const o of E.objects){if(skipObjects.has(o.id))continue;const c=o.min.map((v,j)=>(v+o.max[j])/2);if(c[0]>=x0&&c[0]<=oldRight&&c[1]>=oldNear&&c[1]<=far){const q=mapPlan(c);shift.set(o.id,[q[0]-c[0],q[1]-c[1]])}}
 function point(q,id=0){q=[...q];if(id!==0){const t=shift.get(id);if(t){q[0]+=t[0];q[1]+=t[1]}return q}if(q[0]>=-1&&q[0]<=refs.wall_x_max_mm&&q[1]>=refs.jamb_lower_y_mm-.25&&q[1]<=refs.jamb_upper_y_mm+.25)q[1]-=R.current_mm-R.original_mm;return mapPlan(q)}
 const contour=[[x0,near],[rightAt(near),near],[rightAt(far),far],[x0,far]],closed=[...contour,contour[0]];
 const world={room_id:g.room_id,revision:g.revision,anchor:[x0,near,z],contour,area_m2:area(contour)/1e6,near_width_mm:A,far_width_mm:B,length_mm:L,height_mm:H,
  end:{niche:[n0,n1],frame:[f0,f1],frame_y:frameY,sill:[x0+w.sill_edges_mm[0],x0+w.sill_edges_mm[1]],sill_front_y:far-w.sill_projection_mm,...windowVertical(w,z,H)},
  side:{opening:[s0,s1],frame_x:frameX,...windowVertical(s,z,H),frame:Array.isArray(s.frame_edges_plan_y_mm)?s.frame_edges_plan_y_mm.map(v=>near+v):s.frame_width_mm!=null?[(s0+s1-s.frame_width_mm)/2,(s0+s1+s.frame_width_mm)/2]:[s0,s1],frame_width_status:s.frame_width_status??'archive'},door:{inner:[d0,d1],outer:[t0,t1],height_mm:e.actual_height_mm??(e.outer_trim_height_mm!=null?e.outer_trim_height_mm-(e.top_trim_width_mm??e.trim_width_mm):e.archived_inner_face_height_mm),outer_trim_height_mm:e.outer_trim_height_mm??((e.actual_height_mm??e.archived_inner_face_height_mm)+e.trim_width_mm)},
  pipe_axis_x:pi.axis_x_mm.map(x=>x+x0),status:'working_conditional_anchor',unresolved:{exterior_wall_thickness:true,frame_plane_niche_width:true,finished_ceiling:p.finished_ceiling_mm==null,door_structural_opening:true,pipe_axis_depth:pi.axis_y_mm==null,pipe_height:pi.z_extent_mm==null,facade_extension_from_archive_mm:extension,exterior_reference_status:'archive_not_field_verified'}};
 assert(eq(world.area_m2,p.area_m2,.00001),'площадь');
 const surfaces=[],features=[],segments=[],C={wall:[235,235,229,255],glass:[178,209,221,255],trim:[202,184,158,255],sill:[241,241,234,255],floor:[166,133,98,255],frame:[247,246,242,255],pipe:[218,218,214,255]};
 const add=(pts,kind,side='',status='working_conditional')=>{assert(pts.flat().every(Number.isFinite),'некорректная грань');surfaces.push({pts,color:C[kind]??C.wall,kind,side,status})};
 const sides={near:{width:A,xy:u=>[x0+u,near]},far:{width:B,xy:u=>[x0+u,far]},left:{width:L,xy:u=>[x0,near+u]},right:{width:Math.hypot(L,A-B),xy:u=>[mix(rightAt(near),rightAt(far),u/Math.hypot(L,A-B)),near+L*u/Math.hypot(L,A-B)]}};
 const panel=(name,a,b,h0,h1,kind='wall')=>{if(b<=a||h1<=h0)return;const xy=sides[name].xy;add([[...xy(a),h0],[...xy(b),h0],[...xy(b),h1],[...xy(a),h1]],kind,name)};
 const opening=(name,a,b,h0,h1)=>{panel(name,0,a,z,z+H);panel(name,b,sides[name].width,z,z+H);panel(name,a,b,z,h0);panel(name,a,b,h1,z+H)};
 const ns=world.end,ss=world.side,dh=z+world.door.height_mm,trimTop=z+world.door.outer_trim_height_mm;
 assert(ss.frame[0]>=s0&&ss.frame[1]<=s1&&ss.frame[1]>ss.frame[0],'боковой блок вне проёма');
 add(contour.map(q=>[...q,z]),'floor','',['owner_accepted_approximate_chain','owner_confirmed_component_chain'].includes(p.length_status)?'conditional_calculated_length':'conditional_archived_length');
 opening('near',t0-x0,t1-x0,z,trimTop);
 panel('near',t0-x0,d0-x0,z,trimTop,'trim');panel('near',d1-x0,t1-x0,z,trimTop,'trim');panel('near',d0-x0,d1-x0,dh,trimTop,'trim');
 opening('far',n0-x0,n1-x0,ns.sill_z,ns.head_z);opening('left',s0-near,s1-near,ss.sill_z,ss.head_z);panel('right',0,sides.right.width,z,z+H);
 for(const [a,b] of [[n0,f0],[n1,f1]])add([[a,far,ns.sill_z],[b,frameY,ns.sill_z],[b,frameY,ns.head_z],[a,far,ns.head_z]],'reveal','far');
 add([[n0,far,ns.head_z],[n1,far,ns.head_z],[f1,frameY,ns.head_z],[f0,frameY,ns.head_z]],'reveal','far');
 Object.assign(ns,windowFaces(f0,f1,ns.frame_bottom_z,ns.head_z,3,(u,h)=>[u,frameY,h],add,'far'));
 const sillFront=[[ns.sill[0],far],[ns.sill[1],far],[ns.sill[1],ns.sill_front_y],[ns.sill[0],ns.sill_front_y]];
 const sillRecess=[[n0,far],[n1,far],[f1,frameY],[f0,frameY]];
 add(sillFront.map(q=>[...q,ns.sill_z]),'sill','far',ns.sill_status==='measured'?'measured':'measured_plan_archive_height');
 add(sillRecess.map(q=>[...q,ns.sill_z]),'sill','far','conditional_recess');
 for(const y of [s0,s1])add([[x0,y,ss.sill_z],[frameX,y,ss.sill_z],[frameX,y,ss.head_z],[x0,y,ss.head_z]],'reveal','left');
 add([[x0,s0,ss.head_z],[x0,s1,ss.head_z],[frameX,s1,ss.head_z],[frameX,s0,ss.head_z]],'reveal','left');
 Object.assign(ss,windowFaces(ss.frame[0],ss.frame[1],ss.frame_bottom_z,ss.head_z,2,(u,h)=>[frameX,u,h],add,'left'));
 const sd=s.sill_dimensions_mm;
 if(sd){
  const [a,b]=sd.edge_positions_plan_y_mm.map(v=>near+v),p=sd.projection_mm;
  assert(b>a&&p>0&&a>=near&&b<=far&&Math.abs(b-a-sd.length_mm)<.01,'боковой подоконник');
  const front=[[x0,a],[x0+p,a],[x0+p,b],[x0,b]],recess=[[x0,s0],[frameX,s0],[frameX,s1],[x0,s1]];
  ss.sill={...sd,edges_world_y_mm:[a,b],front_world_x_mm:x0+p};
  for(const ring of [front,recess]){add(ring.map(q=>[...q,ss.sill_z]),'side_sill','left',sd.status);features.push({kind:'sill',entity_id:'office-side-sill',points:ring,status:sd.status});}
 }
 const pipeY=Number.isFinite(pi.axis_y_mm)?near+pi.axis_y_mm:null,pipeZ=Array.isArray(pi.z_extent_mm)&&pi.z_extent_mm.length===2&&pi.z_extent_mm.every(Number.isFinite)&&pi.z_extent_mm[1]>pi.z_extent_mm[0]?pi.z_extent_mm.map(v=>z+v):null;
 world.pipes={axis_x_mm:world.pipe_axis_x,axis_y_mm:pipeY,axis_y_status:pi.axis_y_status||null,wall_clearance_mm:pi.wall_clearance_mm??null,z_extent_mm:pipeZ,diameter_mm:pi.diameter_mm,clear_gap_mm:pi.clear_gap_mm,status:pipeY!==null&&pipeZ?'calculated_from_survey':'partial'};
 world.unresolved.pipe_axis_depth=pipeY===null;world.unresolved.pipe_height=!pipeZ;
 if(pipeY!==null)for(const px of world.pipe_axis_x){const r=pi.diameter_mm/2,ring=Array.from({length:24},(_,i)=>[px+r*Math.cos(i*Math.PI/12),pipeY+r*Math.sin(i*Math.PI/12)]);features.push({kind:'pipe',points:ring,status:pi.axis_y_status||'measured'});if(pipeZ)cylinderFaces(px,pipeY,pipeZ[0],pipeZ[1],r,add);}
 world.unresolved.window_profile=true;world.unresolved.window_vertical_dimensions=ns.frame_bottom_status!=='measured'||ss.frame_bottom_status!=='measured'||ns.sill_status!=='measured'||ss.sill_status!=='measured'||ns.frame_height_status!=='measured'||ss.frame_height_status!=='measured';world.unresolved.longitudinal_chain=p.length_candidate_mm!=null&&!['measured','owner_accepted_approximate_chain','owner_confirmed_component_chain'].includes(p.length_status);world.unresolved.longitudinal_anchor=near!==oldNear;world.unresolved.side_sill_dimensions=!s.sill_dimensions_mm;
 function wallFace(y){return D.root_faces_2018.filter(f=>Math.abs(f.normal[1])>.98&&f.loops.flat().every(v=>eq(v[1],y,1))&&f.loops.flat().some(v=>v[0]>=x0-.1&&v[0]<oldRight)&&E.face_to_wall[String(f.id)]!==undefined).sort((a,b)=>{const aa=ext(a.loops.flat(),0),bb=ext(b.loops.flat(),0);return bb[1]-bb[0]-(aa[1]-aa[0])})[0]}
 const nearFace=wallFace(oldNear),farFace=wallFace(far);assert(nearFace&&farFace,'развёртки стен');
 const ids={near:nearFace.id,far:farFace.id,left:lf.f.id,right:rf.f.id};
 const seg=(side,a,b)=>segments.push({id:ids[side],a,b,length:Math.hypot(a[0]-b[0],a[1]-b[1]),source_status:'working'});
 seg('near',[x0,near],[t0,near]);seg('near',[t1,near],[rightAt(near),near]);seg('far',[x0,far],[n0,far]);seg('far',[n1,far],[rightAt(far),far]);seg('far',[n0,far],[f0,frameY]);seg('far',[n1,far],[f1,frameY]);seg('left',[x0,near],[x0,s0]);seg('left',[x0,s1],[x0,far]);seg('left',[x0,s0],[frameX,s0]);seg('left',[x0,s1],[frameX,s1]);seg('right',[rightAt(near),near],[rightAt(far),far]);
 features.push({kind:'sill',points:sillFront,status:'measured'},{kind:'sill',points:sillRecess,status:'conditional_recess'},{kind:'trim',points:[[t0,near],[d0,near]],status:'measured'},{kind:'trim',points:[[d1,near],[t1,near]],status:'measured'});
 const mapRings=r=>r.map(l=>l.map(mapPlan));
 floor.rings=[closed];floor.area=world.area_m2;floor.source_status='working_conditional';
 Object.assign(rg,{bounds:bounds(contour),area_m2:world.area_m2,status:'working_conditional',source_status:['owner_accepted_approximate_chain','owner_confirmed_component_chain'].includes(p.length_status)?'measured_widths_calculated_length':'measured_widths_archive_length'});
 // Recalculate all connected floor rings if the shared geometry changes their vertices.
 for(const fl of E.floors){if(fl.id===floor.id)continue;const next=mapRings(fl.rings);if(JSON.stringify(next)!==JSON.stringify(fl.rings)){fl.rings=next;fl.area=(area(next[0])-next.slice(1).reduce((a,r)=>a+area(r),0))/1e6;fl.source_status='connected_conditional';for(const r of Object.values(E.room_geometry))if(r.floor_id===fl.id){r.bounds=bounds(next.flat());r.area_m2=fl.area;r.source_status='connected_conditional'}}}
 E.walls=E.walls.map(mapRings);E.inferred_walls=E.inferred_walls.map(q=>({...q,rings:mapRings(q.rings)}));
 E.windows=E.windows.map(q=>q.id===end.q.id?{...q,rings:[[[n0,far],[f0,frameY],[f1,frameY],[n1,far],[n0,far]]],width:w.wall_plane_niche_width_mm,frame_width_mm:w.frame_width_mm,frame_depth_mm:w.inner_wall_to_frame_mm,depth:null,frame_line:[[f0,frameY],[f1,frameY]],source_status:'measured_niche_and_frame_conditional_taper'}:q.id===side.q.id?{...q,rings:[[[x0,s0],[frameX,s0],[frameX,s1],[x0,s1],[x0,s0]]],width:s.width_mm,depth:null,frame_depth_mm:s.reveal_mm,frame_line:[[frameX,ss.frame[0]],[frameX,ss.frame[1]]],frame_width_mm:ss.frame[1]-ss.frame[0],frame_width_status:ss.frame_width_status,source_status:'archive_opening_frame_reference_conditional'}:{...q,rings:mapRings(q.rings)});
 E.window_dims=E.window_dims.filter(q=>q.id!==end.q.id&&q.id!==side.q.id).map(q=>({...q,a:mapPlan(q.a),b:mapPlan(q.b)}));
 E.window_dims.push({id:end.q.id,a:[n0,far],b:[n1,far],width:w.wall_plane_niche_width_mm,label:'ниша '+w.wall_plane_niche_width_mm,source_status:'measured'},{id:end.q.id,a:[f0,frameY],b:[f1,frameY],width:w.frame_width_mm,label:'рама '+w.frame_width_mm,source_status:'measured'},{id:side.q.id,a:[frameX,s0],b:[frameX,s1],width:s.width_mm,label:'≈ '+s.width_mm,source_status:'archive'});
 D.source_records={superseded_objects:E.objects.filter(o=>skipObjects.has(o.id)),original_room_area_m2:fs?area(fs.loops[0].map(q=>q.slice(0,2)))/1e6:null};
 E.objects=E.objects.filter(o=>!skipObjects.has(o.id)).map(o=>{const t=shift.get(o.id);if(!t)return o;const mv=q=>[q[0]+t[0],q[1]+t[1],...q.slice(2)];return {...o,min:mv(o.min),max:mv(o.max),outline:o.outline.map(r=>r.map(mv)),source_status:'archive_position_adjusted'}});
 if(D.photo_layer?.objects)D.photo_layer.objects=D.photo_layer.objects.map(o=>{if(o.room!==g.room_id)return o;const c=o.preview_bounds[0].map((v,j)=>(v+o.preview_bounds[1][j])/2),q=mapPlan(c),dx=q[0]-c[0],dy=q[1]-c[1];return {...o,preview_bounds:o.preview_bounds.map(a=>[a[0]+dx,a[1]+dy,a[2]]),parts:o.parts.map(a=>[a[0]+dx,a[1]+dy,...a.slice(2)]),source_status:'visual_estimate'}});
 const inside=q=>q[0]>=oldSidePlane-5&&q[0]<=oldRight+5&&q[1]>=oldNear-35&&q[1]<=oldEndPlane+35;
 const onEdge=q=>(eq(q[0],x0,1)&&q[1]>=oldNear-1&&q[1]<=far+1)||(eq(q[0],oldRight,1)&&q[1]>=oldNear-30&&q[1]<=far+30)||(eq(q[1],oldNear,1)&&q[0]>=x0-1&&q[0]<=oldRight+1)||(eq(q[1],far,1)&&q[0]>=x0-1&&q[0]<=oldRight+1);
 const openingEdge=(a,b)=>[a,b].every(q=>q[0]>=oldN0-2&&q[0]<=oldN1+2&&q[1]>=far-1&&q[1]<=oldEndPlane+2)||[a,b].every(q=>q[0]>=oldSidePlane-2&&q[0]<=x0+2&&q[1]>=refs.jamb_lower_y_mm-2&&q[1]<=refs.jamb_upper_y_mm+2);
 const oldSegments=M.segments.filter(q=>!(inside(q.a)&&inside(q.b)&&((onEdge(q.a)&&onEdge(q.b)&&(eq(q.a[0],q.b[0],1)||eq(q.a[1],q.b[1],1)))||openingEdge(q.a,q.b)))).map(q=>{const a=point(q.a),b=point(q.b);return {...q,a,b,length:Math.hypot(a[0]-b[0],a[1]-b[1])}});
 const dims=M.dims.filter(q=>!(q.a&&q.b&&inside(q.a)&&inside(q.b))).map(q=>{if(!q.a||!q.b)return q;const a=point(q.a),b=point(q.b);return {...q,a,b,length_mm:Math.hypot(...a.map((v,j)=>v-b[j])),source_length_mm:q.length_mm,source_status:'archive'}});
 let di=-1;const dim=(a,b,label,status='measured')=>{const off=label==='Ширина у входа'?-520:label==='Ширина у окна'?660:label==='Длина'?480:label==='Простенок с наличником'||label==='Между наличниками'?-280:label==='До подоконника'||label==='Подоконник'||label==='До угла'?360:label==='Торцевой откос'?240:label==='Боковой откос'?200:label==='До бокового окна'?290:170;dims.push({id:di--,a:[...a,z],b:[...b,z],length_mm:Math.hypot(a[0]-b[0],a[1]-b[1]),label,offset_mm:off,source_status:status,room_id:g.room_id})};
 dim([x0,near],[rightAt(near),near],'Ширина у входа');dim([x0,far],[rightAt(far),far],'Ширина у окна');dim([x0,near],[x0,far],'Длина',p.length_status==='owner_confirmed_component_chain'?'calculated':p.length_status==='owner_accepted_approximate_chain'?'owner_approximate':p.length_status==='measured'?'measured':'archive');dim([rightAt(near),near],[rightAt(far),far],'Правая стена','calculated');dim([x0,near],[d0,near],'Простенок с наличником');dim([d0,near],[d1,near],'Между наличниками');dim([d1,near],[rightAt(near),near],'Простенок с наличником');dim([x0,far],[ns.sill[0],far],'До подоконника');dim([ns.sill[0],far],[ns.sill[1],far],'Подоконник');dim([ns.sill[1],far],[rightAt(far),far],'До угла');dim([ns.sill[0],ns.sill_front_y],[ns.sill[0],far],'Выступ подоконника');dim([f0,far],[f0,frameY],'Торцевой откос');dim([frameX,s0],[x0,s0],'Боковой откос');if(sd){const [a,b]=ss.sill.edges_world_y_mm;dim([x0+sd.projection_mm,a],[x0+sd.projection_mm,b],'Боковой подоконник','owner_approximate');dim([x0,a],[x0+sd.projection_mm,a],'Выступ бокового подоконника','owner_approximate');}if(s.frame_edges_plan_y_mm){dim([x0,near],[x0,ss.frame[0]],'От двери до блока','measured');dim([x0,ss.frame[0]],[x0,ss.frame[1]],'Боковой оконный блок',s.frame_width_status==='owner_measured'?'measured':'owner_approximate');dim([x0,ss.frame[1]],[x0,far],'До бокового окна','measured');}else dim([x0,s1],[x0,far],'До бокового окна','owner_approximate');
 const faces=D.root_faces_2018.map(f=>{const loops=f.loops.map(l=>l.map(q=>point(q))),n=f.normal,t=[-n[1],n[0]],v=Math.hypot(...t);if(v<1e-8)return null;const p0=loops[0][0];return{id:f.id,normal:n,loops:loops.map(l=>l.map(q=>[((q[0]-p0[0])*t[0]+(q[1]-p0[1])*t[1])/v,q[2]]))}}).filter(Boolean);
 D.models[1]={...M,name:'Рабочая модель',segments:[...oldSegments,...segments],context:M.context.map(l=>l.map(q=>point(q))),dims,faces};
 const row=(name,value,status='обмер')=>[name,value,status];
 const rows={near:[row('Ширина стены',A),row('Между наличниками',e.inner_span_mm),row('Наличник',e.trim_width_mm),row('Высота двери',e.actual_height_mm,'не измерено')],far:[row('Ширина стены',B),row('Ниша у стены',w.wall_plane_niche_width_mm),row('Рама',w.frame_width_mm),row('До рамы',w.inner_wall_to_frame_mm),row('Подоконник',w.sill_length_mm),row('Выступ',w.sill_projection_mm),row('Выступ слева',w.side_overhang_mm[0]),row('Выступ справа',w.side_overhang_mm[1]),row('От подоконника до трубы',pi.sill_gap_mm),row('Диаметр трубы',pi.diameter_mm),row('Между трубами',pi.clear_gap_mm),row('Зазор от торцевой стены до трубы',pi.wall_clearance_mm??null,pi.wall_clearance_mm==null?'не измерено':'прибл. обмер'),row('Ось трубы от торцевой стены',pipeY===null?null:far-pipeY,pipeY===null?'не измерено':'расчёт по обмеру'),row('Высота труб',pipeZ?pipeZ[1]-pipeZ[0]:null,pipeZ?'обмер':'не измерено')],left:[row('Длина стены',L,['owner_accepted_approximate_chain','owner_confirmed_component_chain'].includes(p.length_status)?'расчёт по обмерам':'SKP'),row('До бокового окна',s.clearance_from_end_mm,s.clearance_status==='owner_measured_frame_edge'?'обмер до рамы':'прибл. обмер'),row('До рамы',s.reveal_mm),row('Ширина окна',s.width_mm,'SKP')],right:[row('Длина стены',L,'SKP'),row('Толщина перегородки',null,'не измерено')]};
 const faceInfo={};
 rows.far.push(['Секций окна',ns.pane_count,'по фото','шт.'],row('Высота от пола до подоконника',ns.sill_z-z,ns.sill_status==='measured'?'обмер':'SKP'),row('Высота оконного блока',ns.frame_height_mm,ns.frame_height_status==='measured'?'обмер':'SKP'),row('Низ рамы от пола',ns.frame_bottom_z-z,ns.frame_bottom_status==='measured'?'обмер':'условно'),row('Расстояние между осями труб',pi.diameter_mm+pi.clear_gap_mm,'расчёт'),row('Остаток до правого угла',Math.round((rightAt(far)-world.pipe_axis_x.at(-1)-pi.diameter_mm/2)*10)/10,'расчёт'));
 rows.left.push(['Секций окна',ss.pane_count,'по фото','шт.'],row('Высота от пола до подоконника',ss.sill_z-z,ss.sill_status==='measured'?'обмер':'SKP'),row('Высота оконного блока',ss.frame_height_mm,ss.frame_height_status==='measured'?'обмер':'SKP'),row('Низ рамы от пола',ss.frame_bottom_z-z,ss.frame_bottom_status==='measured'?'обмер':'условно'),row('Ширина оконного блока',ss.frame[1]-ss.frame[0],ss.frame_width_status==='owner_measured_approximate'?'прибл. обмер':ss.frame_width_status==='archive'?'SKP':'обмер'),row('Длина подоконника',sd?.length_mm??null,sd?'расчёт по аналогии':'не измерено'),row('Выступ подоконника',sd?.projection_mm??null,sd?'расчёт по аналогии':'не измерено'),row('Глубина от рамы до края',sd?.frame_to_front_mm??null,sd?'расчёт по аналогии':'не измерено'));
 rows.right[0]=row('Длина стены',Math.round(sides.right.width*10)/10,'расчёт по рабочему контуру');
 for(const [name,id] of Object.entries(ids)){
  const group=E.face_to_wall[String(id)],axis=name==='near'||name==='far'?0:1,base=axis===0?x0:near;assert(group!==undefined,'развёртка');
  const project=q=>[name==='right'?(q[1]-near)*sides.right.width/L:q[axis]-base,q[2]-z];
  const details=surfaces.filter(f=>f.side===name&&['wall','trim','frame','glass','pipe'].includes(f.kind)).map(f=>({ring:f.pts.map(project),kind:f.kind,status:f.status})).filter(f=>area(f.ring)>.01);
  const rings=details.map(f=>[f.ring]);E.wallgroups[group]={...E.wallgroups[group],rings,details,width:sides[name].width,height:H,source_status:'working',room_id:g.room_id,side:name};faceInfo[group]=rows[name];
 }
 const room=D.user_confirmations.rooms.find(r=>r.id===g.room_id);room.label_xy_mm=[x0+(A+B)/4,near+L/2];
 rg.display_bounds=bounds(surfaces.flatMap(f=>f.pts));
 D.room_measurements={[String(g.room_id)]:g};
 D.working={schema:2,revision:g.revision,rooms:{[String(g.room_id)]:world},surfaces,plan_features:features,face_measurements:faceInfo,source_status:'working; source status preserved'};
 function dropTriangle(pts){const all=fn=>pts.every(fn),inX=q=>q[0]>=x0-1&&q[0]<=oldRight+1,inY=q=>q[1]>=oldNear-30&&q[1]<=far+1;
  if(!all(q=>q[0]>=oldSidePlane-3&&q[0]<=oldRight+3&&q[1]>=oldNear-30&&q[1]<=oldEndPlane+3))return false;
  if(all(q=>inX(q)&&inY(q)&&q[2]>=z-2&&q[2]<=z+100))return true;
  if(all(q=>inY(q)&&eq(q[0],x0,1))||all(q=>inY(q)&&eq(q[0],oldRight,1))||all(q=>inX(q)&&eq(q[1],oldNear,1))||all(q=>inX(q)&&eq(q[1],far,1)))return true;
  return all(q=>q[0]>=oldN0-2&&q[0]<=oldN1+2&&q[1]>=far-1&&q[1]<=oldEndPlane+2&&q[2]>=z+w.archive_sill_z_mm-5&&q[2]<=z+w.archive_head_z_mm+5)||all(q=>q[0]>=oldSidePlane-2&&q[0]<=x0+2&&q[1]>=refs.jamb_lower_y_mm-2&&q[1]<=refs.jamb_upper_y_mm+2&&q[2]>=z+s.archive_sill_z_mm-5&&q[2]<=z+s.archive_head_z_mm+5);
 }
 compileAdditionalRooms(D,g);
 compileLivingLighting(D,g);
 restoreLivingRightWall(D);
 compileExteriorSections(D,g);
 return {data:D,revision:D.working,point,skipObjects,dropTriangle};
}

// Closed, smooth rounded upholstery with continuous analytic normals.
// Tessellation is a geometric detail, never a fabric grid or wireframe.
// Office sofa: a sewn, stuffed cushion is a pair of curved fabric panels
// joined at a thin continuous perimeter, not a chamfered cuboid.
function sewnBackCushionVertices(q,color){
 const [x,y,z,w,d,h]=q,m=q[7]||{},out=[],N=40,M=30;
 const clamp01=v=>Math.max(0,Math.min(1,v));
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const n=Math.hypot(...a)||1;return a.map(t=>t/n)};
 function point(u,v,side){
  const U=2*u-1,V=2*v-1,au=Math.abs(U),av=Math.abs(V);
  // Four lifted corners; the top and bottom hems sag toward the middle.
  const edgeTaper=Math.sign(U)===m.center_seam_side ? .002 : .022;
  const taper=1-edgeTaper*Math.pow(1-av,1.2);
  const yy=y+d*(.5+.5*U*taper);
  const topDip=(m.top_center_dip_mm??24)*(1-Math.pow(au,2.8));
  const bottomRise=5*(1-au*au);
  const zz=z+bottomRise+v*(h-topDip-bottomRise);
  // The lower sewn edge sits forward, while the top edge leans back against the folding support.
  const center=.055+.70*v+.012*Math.sin(Math.PI*U)*Math.sin(Math.PI*v);
  const fullness=Math.pow(Math.max(0,(1-Math.pow(au,4.2))*(1-Math.pow(av,3.8))),.56);
  // The sewn sides gather locally near the bottom corners.
  const tuck=(edge,level,spread)=>Math.exp(-Math.pow((U-edge+Math.sign(edge)*.23*v)/.19,2)-Math.pow((v-level)/spread,2));
  const folds=(.043*tuck(-.78,.18,.19)-.048*tuck(-.53,.10,.12)
             +.044*tuck(.72,.12,.17)-.037*tuck(.52,.08,.105))*fullness;
  const thickness=side<0?.93*Math.max(0,center-.012):.72*Math.max(0,.985-center);
  const xx=x+w*clamp01(center+side*(.006+thickness*fullness+folds));
  return [xx,yy,zz];
 }
 function vertex(u,v,side){const p=point(u,v,side),e=.0004;
  const du=sub(point(Math.min(1,u+e),v,side),point(Math.max(0,u-e),v,side)),dv=sub(point(u,Math.min(1,v+e),side),point(u,Math.max(0,v-e),side));
  let n=unit(cross(du,dv));if(n[0]*side<0)n=n.map(t=>-t);
  return [...p,...n,color];
 }
 function emit(a,b,c){const n=cross(sub(b.slice(0,3),a.slice(0,3)),sub(c.slice(0,3),a.slice(0,3)));if(Math.hypot(...n)<1e-8)return;if(n.reduce((v,t,i)=>v+t*(a[i+3]+b[i+3]+c[i+3]),0)<0)out.push(a,c,b);else out.push(a,b,c);}
 for(const side of [-1,1])for(let i=0;i<N;i++)for(let j=0;j<M;j++){
  const a=vertex(i/N,j/M,side),b=vertex((i+1)/N,j/M,side),c=vertex((i+1)/N,(j+1)/M,side),e=vertex(i/N,(j+1)/M,side);emit(a,b,c);emit(a,c,e);
 }
 const path=[];for(let i=0;i<N;i++)path.push([i/N,0]);for(let i=0;i<M;i++)path.push([1,i/M]);for(let i=0;i<N;i++)path.push([1-i/N,1]);for(let i=0;i<M;i++)path.push([0,1-i/M]);
 const seamR=m.edge_seams?.[0]?.radius_mm||2.6,seamTone=m.edge_seams?.[0]?.tone??.78,seamColor=color.map((v,i)=>i===3?v:Math.round(v*seamTone));
 const centers=path.map(([u,v])=>{const a=point(u,v,-1),b=point(u,v,1);return a.map((t,i)=>(t+b[i])/2)});
 const rings=centers.map((p,i)=>{const a=centers[(i+centers.length-1)%centers.length],b=centers[(i+1)%centers.length],t=unit(sub(b,a)),S=unit(cross(t,[1,0,0])),R=unit(cross(S,t));return Array.from({length:10},(_,k)=>{const a=k*Math.PI/5,n=unit(R.map((v,j)=>v*Math.cos(a)+S[j]*Math.sin(a)));return [...p.map((v,j)=>Math.max(q[j],Math.min(q[j]+q[j+3],v+seamR*n[j]))),...n,seamColor]})});
 for(let i=0;i<path.length;i++){
  const A=path[i],B=path[(i+1)%path.length],p=centers[i],P=centers[(i+1)%path.length],n=unit(cross(sub(P,p),[1,0,0]));
  const a=[...point(...A,-1),...n,color],b=[...point(...B,-1),...n,color],c=[...point(...B,1),...n,color],e=[...point(...A,1),...n,color];emit(a,b,c);emit(a,c,e);
  for(let j=0;j<10;j++){const a=rings[i][j],b=rings[(i+1)%path.length][j],c=rings[(i+1)%path.length][(j+1)%10],d=rings[i][(j+1)%10];emit(a,b,c);emit(a,c,d);}
 }
 return out;
}

function showerTowelVertices(q,color){
 const [x,y,z,D,W,H]=q,meta=q[7].shower_towel,dir=meta.normal_direction,N=24,M=40;
 const point=(i,j,side)=>{
  const u=i/N,t=j/M,v=2*u-1,width=.055+.885*Math.sin(Math.PI*t*.68);
  const yy=y+W*(.5+.5*v*width+.025*Math.sin(t*5)*t);
  const f=.07+(.60+.19*Math.sin(u*5*Math.PI+t*3)+.09*Math.sin(u*9*Math.PI-t*4))*Math.sin(Math.PI*t*.62);
  const xx=dir>0?x+D*f:x+D*(1-f);
  const zz=z+H*(1-t+.10*t*t*(1-Math.abs(v))+.045*t*t*(1+Math.sin(u*4*Math.PI))/2);
  return [xx+side*1.1,yy,zz];
 };
 const out=[],rgb=(i,j)=>{
  const u=(i+.5)/N,t=(j+.5)/M,stripe=meta.band_direction==='horizontal'?Math.floor(t*5.5)%2===1:Math.floor(u*3.1+t*.42)%2===1;
  return i===0||i===N-1||j===M-1||stripe?[244,239,216,255]:[239,183,35,255];
 };
 const emit=(a,b,c,tint)=>{
  const u=b.map((v,k)=>v-a[k]),v=c.map((w,k)=>w-a[k]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);
  if(l>1e-8)for(const p of [a,b,c])out.push([...p,...n.map(w=>w/l),tint]);
 };
 const quad=(a,b,c,d,tint,reverse=false)=>{if(reverse){emit(a,c,b,tint);emit(a,d,c,tint);}else{emit(a,b,c,tint);emit(a,c,d,tint);}};
 for(let i=0;i<N;i++)for(let j=0;j<M;j++)for(const side of [-1,1])quad(point(i,j,side),point(i+1,j,side),point(i+1,j+1,side),point(i,j+1,side),rgb(i,j),side===1);
 const hem=[244,239,216,255];
 for(let i=0;i<N;i++){
  quad(point(i,0,-1),point(i,0,1),point(i+1,0,1),point(i+1,0,-1),hem);
  quad(point(i,M,-1),point(i+1,M,-1),point(i+1,M,1),point(i,M,1),hem);
 }
 for(let j=0;j<M;j++){
  quad(point(0,j,-1),point(0,j+1,-1),point(0,j+1,1),point(0,j,1),hem);
  quad(point(N,j,-1),point(N,j,1),point(N,j+1,1),point(N,j+1,-1),hem);
 }
 return out;
}

function smoothUpholsteryVertices(q,color){
 if(q[7]?.shower_towel)return showerTowelVertices(q,color);
 if(q[7]?.sewn_back_cushion)return sewnBackCushionVertices(q,color);
 // For rectangular panels, reserve space inside the measured envelope for actual raised piping.
 const envelope=q.slice(0,6),edgeAllowance=q[7]?.raised_edge_seams_mm||0;
 if(edgeAllowance){q=q.slice();for(const axis of new Set((q[7].edge_seams||[]).map(s=>s.axis))){q[axis]+=edgeAllowance;q[axis+3]-=2*edgeAllowance;}}
 const h=q.slice(3,6).map(v=>v/2),c=q.slice(0,3).map((v,i)=>v+h[i]),meta=q[7]||{};
 const r=Math.max(.1,Math.min(meta.radius_mm||25,...h.map(v=>v*.96))),radii=h.map((v,i)=>Math.max(.1,Math.min(v*.96,meta.radius_xyz_mm?.[i]??r))),core=h.map((v,i)=>v-radii[i]);
 const samples=h.map((v,i)=>{const r=radii[i];return [-v,-v+r*.2,-v+r*.4,-v+r*.6,-v+r*.8,-v+r,...((meta.pillow_softness||meta.backrest_front_profile||meta.arm_panel_side||meta.seat_wrinkle_mm||meta.decorative_softness||meta.cloth_fold)?Array.from({length:meta.seat_wrinkle_mm?39:19},(_,i)=>-v+r+(2*v-2*r)*(i+1)/(meta.seat_wrinkle_mm?40:20)):[]),v-r,v-r*.8,v-r*.6,v-r*.4,v-r*.2,v]});
 const a=meta.bottom_inset_start||0,b=meta.bottom_inset_end||0,out=[];
 const make=(axis,sign,u,v)=>{const p=[0,0,0];p[axis]=sign*h[axis];p[(axis+1)%3]=u;p[(axis+2)%3]=v;
  const inner=p.map((t,i)=>clamp(t,-core[i],core[i])),delta=p.map((t,i)=>(t-inner[i])/radii[i]),len=Math.hypot(...delta)||1,dir=delta.map(t=>t/len),n=dir.map((t,i)=>t/radii[i]);
  const normalLength=Math.hypot(...n)||1;for(let i=0;i<3;i++)n[i]/=normalLength;
  const pos=inner.map((t,i)=>t+radii[i]*dir[i]+c[i]);
  // Stuffed cushion: softly bulged center, thinner sewn perimeter and lifted corners.
  if(meta.pillow_softness){
   const u=clamp((pos[1]-c[1])/h[1],-1,1),v=clamp((pos[2]-c[2])/h[2],-1,1);
   const softness=clamp(meta.pillow_softness,0,.9),A=1-softness*Math.pow(u,4),B=1-softness*Math.pow(v,4),k=A*B;
   const x=pos[0]-c[0],ky=-4*softness*Math.pow(u,3)*B/h[1],kz=-4*softness*Math.pow(v,3)*A/h[2];
   const edge=clamp((.88-Math.abs(u))/.88,0,1),t=clamp((v+1)/2,0,1),dip=meta.top_center_dip_mm||0;
   const dy=(edge>0&&u!==0)?-Math.sign(u)/(.88*h[1]):0;
   const zy=-2*dip*edge*dy*t*t*t,zz=1-3*dip*edge*edge*t*t/(2*h[2]);
   pos[0]=c[0]+x*k;pos[2]-=dip*edge*edge*t*t*t;
   const nx=n[0]/k,nz=(n[2]-x*kz*nx)/zz;
   n[1]-=x*ky*nx+zy*nz;n[0]=nx;n[2]=nz;
  }
  // Backrest front profile follows the upholstered transition behind the integrated seat.
  if(Array.isArray(meta.backrest_front_profile)&&meta.backrest_front_profile.length>1){
   const profile=meta.backrest_front_profile,t=clamp((pos[2]-q[2])/q[5],0,1);
   let i=0;while(i<profile.length-2&&t>profile[i+1][0])i++;
   const [t0,d0]=profile[i],[t1,d1]=profile[i+1],offset=mix(d0,d1,clamp((t-t0)/(t1-t0),0,1));
   const fraction=clamp((pos[0]-q[0])/q[3],0,1),k=1-offset/q[3],dz=(d1-d0)/(t1-t0)/q[5];
   pos[0]=q[0]+offset+fraction*(q[3]-offset);n[0]/=k;n[2]-=(1-fraction)*dz*n[0];
  }
  if(a||b){const t=clamp((pos[2]-q[2])/q[5],0,1),f=(pos[0]-q[0])/q[3],k=1-(a+b)*(1-t);pos[0]=q[0]+q[3]*(a*(1-t)+f*k);n[0]/=k;n[2]-=n[0]*q[3]*((a+b)*f-a)/q[5];}
  // Canonical photo-derived upholstery deformation. Each operation stays inside
  // its declared part envelope and transforms normals with the local Jacobian.
  let tint=color;
  if(meta.arm_panel_side||meta.pillow_lean||meta.seat_wrinkle_mm||meta.decorative_softness||meta.cloth_fold){
   const warp=p=>{
    const f=p.map((t,i)=>(t-q[i])/q[i+3]),[u,v,z]=f;
    if(meta.arm_panel_side){
     const t=1-z,side=meta.arm_panel_side,shift=(meta.arm_taper_mm||0)*t/q[4];
     const panelSpan=1-(meta.arm_taper_mm||0)/q[4];f[1]=side>0?shift+panelSpan*v:(1-panelSpan-shift)+panelSpan*v;
     const a=(meta.arm_front_inset_mm||0)*t/q[3],b=(meta.arm_rear_inset_mm||0)*t/q[3];
     f[0]=a+(1-a-b)*u;f[2]=z-(meta.arm_front_drop_mm||0)/q[5]*(1-u)*z*z;
     // A thin sewn side panel: retain a vertical centre plane, soften the broad face and form the fuller upper upholstered edge.
     if(meta.arm_sewn_profile){const lower=meta.arm_lower_thickness_ratio??.76,fullness=lower+(1-lower)*Math.pow(Math.max(0,z),3);const face=1-.07*Math.pow(Math.abs(2*u-1),4);f[1]=.5+(f[1]-.5)*fullness*face;}
    }
    if(meta.pillow_lean){const k=meta.pillow_lean;f[0]=k*z+(1-k)*u;}
    if(meta.seat_wrinkle_mm){
     const phase=meta.seat_wrinkle_phase||0;
     const env=Math.exp(-Math.pow((u-.35)/.28,2))*Math.exp(-Math.pow((v-.52)/.31,2));
     const w=Math.pow(.5+.5*Math.sin(40*u+3*Math.sin(v*8+phase)+phase),5);
     const d=meta.seat_wrinkle_mm*env*w*Math.pow(Math.max(0,z),3);
     f[2]-=d/q[5];
    }
    if(meta.decorative_softness){const bulge=.07*Math.sin(Math.PI*u)*Math.sin(Math.PI*v);f[2]=z*(1-bulge*(.5+.5*Math.sin(9*u+4*v)));}
    if(meta.cloth_fold){f[2]=z*(1-.12*Math.pow(Math.sin(v*8+u*3),2));}
    return f.map((t,i)=>q[i]+q[i+3]*t);
   };
   const p=warp(pos),step=.2,J=[0,1,2].map(j=>{const lo=pos.slice(),hi=pos.slice();lo[j]-=step;hi[j]+=step;const L=warp(lo),H=warp(hi);return H.map((v,k)=>(v-L[k])/(2*step));});
   const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
   const cof=[cross(J[1],J[2]),cross(J[2],J[0]),cross(J[0],J[1])];
   const nn=[0,1,2].map(j=>cof.reduce((sum,v,i)=>sum+v[j]*n[i],0));
   for(let j=0;j<3;j++){pos[j]=clamp(p[j],q[j],q[j]+q[j+3]);n[j]=nn[j];}
  }
  if(meta.piped_seam){const u=Math.abs((pos[1]-c[1])/h[1]),v=Math.abs((pos[2]-c[2])/h[2]);const edge=Math.max(u,v);const tone=1-.18*Math.exp(-Math.pow((edge-.975)/.024,2));tint=color.map((v,i)=>i===3?v:Math.round(v*tone));}
  const nl=Math.hypot(...n)||1;return [...pos,...n.map(t=>t/nl),tint];
 };
 for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
  const U=samples[(axis+1)%3],V=samples[(axis+2)%3];
  for(let i=0;i<U.length-1;i++)for(let j=0;j<V.length-1;j++){
   const A=make(axis,sign,U[i],V[j]),B=make(axis,sign,U[i+1],V[j]),C=make(axis,sign,U[i+1],V[j+1]),D=make(axis,sign,U[i],V[j+1]);
   out.push(...(sign>0?[A,B,C,A,C,D]:[A,C,B,A,D,C]));
  }
 }
 // Physical stitched piping follows the same deformed surface as the upholstery.
 // Each loop is defined in canonical part metadata, not in a second model.
 for(const seam of meta.edge_seams||[]){
  const axis=seam.axis,sign=seam.sign,U=(axis+1)%3,V=(axis+2)%3;
  const radius=seam.radius_mm||2.4, inset=seam.inset_fraction??.32;
  const u=h[U]-Math.max(radius*.5,radii[U]*inset),v=h[V]-Math.max(radius*.5,radii[V]*inset);
  if(u<=0||v<=0)continue;
  const corners=[[-u,-v],[u,-v],[u,v],[-u,v]],path=[];
  for(let k=0;k<4;k++){
   const A=corners[k],B=corners[(k+1)%4],N=Math.max(16,Math.ceil(Math.hypot(B[0]-A[0],B[1]-A[1])/12));
   for(let j=0;j<N;j++){const t=j/N;path.push(make(axis,sign,mix(A[0],B[0],t),mix(A[1],B[1],t)));}
  }
  const norm=a=>{const n=Math.hypot(...a)||1;return a.map(t=>t/n);};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const tint=seam.color_rgb?seam.color_rgb.concat(color[3]??255):color.map((x,i)=>i===3?x:Math.round(x*(seam.tone??.76)));
  const N=10,rings=path.map((p,i)=>{
   const A=path[(i+path.length-1)%path.length],B=path[(i+1)%path.length],t=norm(B.slice(0,3).map((x,j)=>x-A[j]));
   const surface=norm(p.slice(3,6)),side=norm(cross(t,surface)),normal=norm(cross(side,t));
   return Array.from({length:N},(_,k)=>{
    const a=2*Math.PI*k/N,n=norm(normal.map((x,j)=>x*Math.cos(a)+side[j]*Math.sin(a)));
    const pt=p.slice(0,3).map((x,j)=>clamp(x+(edgeAllowance?radius*.22:-radius*.18)*surface[j]+radius*n[j],envelope[j],envelope[j]+envelope[j+3]));
    return [...pt,...n,tint];
   });
  });
  for(let i=0;i<rings.length;i++)for(let j=0;j<N;j++){
   const A=rings[i][j],B=rings[(i+1)%rings.length][j],C=rings[(i+1)%rings.length][(j+1)%N],D=rings[i][(j+1)%N];
   // Orient each triangle using its outward interpolated normals.
   for(const tri of [[A,B,C],[A,C,D]]){
    const [a,b,c]=tri,ab=b.slice(0,3).map((x,k)=>x-a[k]),ac=c.slice(0,3).map((x,k)=>x-a[k]),n=cross(ab,ac);
    if(Math.hypot(...n)<1e-8)continue;
    if(n.reduce((sum,x,k)=>sum+x*(a[k+3]+b[k+3]+c[k+3]),0)<0)out.push(a,c,b);else out.push(a,b,c);
   }
  }
 }
 return out;
}
// Visibility is independent of drawing roles: engineering equipment must never
// be hidden just because its display name contains the name of a furniture item.
function isHideableFurniture(o){
 if(o.visibility_role!=null)return o.visibility_role==='furniture';
 return o.category==='furniture'||o.plan_role==='furniture';
}
// Drawing roles classify the same canonical geometry, not separate objects.
function drawingProjectionRole(o,view){
 const role=o?.plan_role;
 if(!['furniture','fixed_equipment','visual_only','overhead','inset'].includes(role))return null;
 if(view==='elevation')return role==='visual_only'?null:'outline';
 if(view==='plan')return role==='overhead'?'overhead':role==='furniture'||role==='fixed_equipment'?'outline':null;
 return null;
}
window.HomeTwinWorking={drawingProjectionRole,continuousLeafJambClearance,entryTileModule,completeEntryBaseboards,entryConstraints,syncEntryProjections,isHideableFurniture,smoothUpholsteryVertices,correctWardrobeOpening,compile,makeDatabase,openDatabase,triangulateFace,calculateDatabase,rightWallSurfaces,triangulateWallComponentUnion,verticalPrismSection,verticalPrismTriangles,balconyApertureSlice,windowFaces,cylinderFaces,windowVertical,compileExteriorSections,completeOfficeDetails,rectangleOutline,officeMeasurementAudit};
})();