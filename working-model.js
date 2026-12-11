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
  const u=y0+rec.external_wall_to_opening_mm,v=u+rec.opening_width_mm;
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
  if(sideY>y0)box(x1-t,y0,x1,Math.min(sideY,y1-t),z,z+H);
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
   [row('Длина',hw),row('От края до прохода',off),row('Ширина прохода',ow),row('Оставшийся простенок',hw-off-ow,'расчёт при выбранной ориентации'),row('Высота прохода',rec.opening_height_mm??null,rec.opening_height_mm==null?'не измерено':'обмер'),row('Высота потолка',rec.height_mm??null,rec.height_mm==null?'не измерено':'обмер'),row('Фанера',rec.wall_materials?.plywood_mm??null,rec.wall_materials?.plywood_mm!=null?'со слов владельца':'не измерено'),row('Толщина перегородки (гипсокартон + фанера)',rec.partition_thickness_mm??null,'не измерено')],[[[x0,y0],[x0,u]],[[x0,v],[x0,y1]]]);
  elevation('right',2,[x1,y0],[x1,y1],[flat(0,0,hw,H)],[row('Длина',hw)]);
  elevation('near',3,[x0,y0],[x1,y0],[flat(0,0,ww,H)],[row('Ширина',ww)]);
  elevation('far',4,[x0,y1],[x1,y1],[flat(0,0,ww,H)],[row('Ширина',ww)]);
  let di=-9200;const dim=(a,b,label,source_status='measured',offset_mm=350)=>M.dims.push({id:di--,a:[...a,z],b:[...b,z],length_mm:Math.hypot(b[0]-a[0],b[1]-a[1]),label,offset_mm,source_status,room_id:id});
  dim([x0,y1],[x1,y1],'Ширина', 'measured',-500);dim([x1,y0],[x1,y1],'Длина','measured',-550);
  dim([x0,y0],[x0,u],'До прохода');dim([x0,u],[x0,v],'Проход');dim([x0,v],[x0,y1],'Остаток простенка',rec.opening_wall_axis==='long'?'calculated':'owner_approximate');
  D.room_measurements[String(id)]=rec;
  W.rooms[String(id)]={room_id:id,revision:rec.revision,anchor:[x0,y0,z],contour,area_m2:gross,height_mm:H,status,unresolved:{anchor:true,opening_axis:rec.opening_wall_axis!=='long',partition_thickness:rec.partition_thickness_mm==null,opening_height:rec.opening_height_mm==null,finished_ceiling:rec.height_mm==null},assumptions:{opening_wall:'long_side_hall_corner',partition_thickness_mm:t,opening_height_mm:dh,area_type:rec.dimension_reference==='external'?'external_envelope':'rectangle_not_verified_clear_floor'}};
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
 const ceiling=[];make(ceiling,x0,y0,x1,y1,z,z+12,color.white);const border=125;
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
  side:{opening:[s0,s1],frame_x:frameX,...windowVertical(s,z,H),frame:Array.isArray(s.frame_edges_plan_y_mm)?s.frame_edges_plan_y_mm.map(v=>near+v):s.frame_width_mm!=null?[(s0+s1-s.frame_width_mm)/2,(s0+s1+s.frame_width_mm)/2]:[s0,s1],frame_width_status:s.frame_width_status??'archive'},door:{inner:[d0,d1],outer:[t0,t1],height_mm:e.actual_height_mm??e.archived_inner_face_height_mm},
  pipe_axis_x:pi.axis_x_mm.map(x=>x+x0),status:'working_conditional_anchor',unresolved:{exterior_wall_thickness:true,frame_plane_niche_width:true,finished_ceiling:p.finished_ceiling_mm==null,door_structural_opening:true,pipe_axis_depth:pi.axis_y_mm==null,pipe_height:pi.z_extent_mm==null,facade_extension_from_archive_mm:extension,exterior_reference_status:'archive_not_field_verified'}};
 assert(eq(world.area_m2,p.area_m2,.00001),'площадь');
 const surfaces=[],features=[],segments=[],C={wall:[235,235,229,255],glass:[178,209,221,255],trim:[202,184,158,255],sill:[241,241,234,255],floor:[166,133,98,255],frame:[247,246,242,255],pipe:[218,218,214,255]};
 const add=(pts,kind,side='',status='working_conditional')=>{assert(pts.flat().every(Number.isFinite),'некорректная грань');surfaces.push({pts,color:C[kind]??C.wall,kind,side,status})};
 const sides={near:{width:A,xy:u=>[x0+u,near]},far:{width:B,xy:u=>[x0+u,far]},left:{width:L,xy:u=>[x0,near+u]},right:{width:Math.hypot(L,A-B),xy:u=>[mix(rightAt(near),rightAt(far),u/Math.hypot(L,A-B)),near+L*u/Math.hypot(L,A-B)]}};
 const panel=(name,a,b,h0,h1,kind='wall')=>{if(b<=a||h1<=h0)return;const xy=sides[name].xy;add([[...xy(a),h0],[...xy(b),h0],[...xy(b),h1],[...xy(a),h1]],kind,name)};
 const opening=(name,a,b,h0,h1)=>{panel(name,0,a,z,z+H);panel(name,b,sides[name].width,z,z+H);panel(name,a,b,z,h0);panel(name,a,b,h1,z+H)};
 const ns=world.end,ss=world.side,dh=z+world.door.height_mm;
 assert(ss.frame[0]>=s0&&ss.frame[1]<=s1&&ss.frame[1]>ss.frame[0],'боковой блок вне проёма');
 add(contour.map(q=>[...q,z]),'floor','',p.length_status==='owner_accepted_approximate_chain'?'conditional_calculated_length':'conditional_archived_length');
 opening('near',t0-x0,t1-x0,z,dh+e.trim_width_mm);
 panel('near',t0-x0,d0-x0,z,dh+e.trim_width_mm,'trim');panel('near',d1-x0,t1-x0,z,dh+e.trim_width_mm,'trim');panel('near',d0-x0,d1-x0,dh,dh+e.trim_width_mm,'trim');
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
 const pipeY=Number.isFinite(pi.axis_y_mm)?near+pi.axis_y_mm:null,pipeZ=Array.isArray(pi.z_extent_mm)&&pi.z_extent_mm.length===2&&pi.z_extent_mm.every(Number.isFinite)&&pi.z_extent_mm[1]>pi.z_extent_mm[0]?pi.z_extent_mm.map(v=>z+v):null;
 world.pipes={axis_x_mm:world.pipe_axis_x,axis_y_mm:pipeY,z_extent_mm:pipeZ,diameter_mm:pi.diameter_mm,clear_gap_mm:pi.clear_gap_mm,status:pipeY!==null&&pipeZ?'measured':'partial'};
 world.unresolved.pipe_axis_depth=pipeY===null;world.unresolved.pipe_height=!pipeZ;
 if(pipeY!==null)for(const px of world.pipe_axis_x){const r=pi.diameter_mm/2,ring=Array.from({length:24},(_,i)=>[px+r*Math.cos(i*Math.PI/12),pipeY+r*Math.sin(i*Math.PI/12)]);features.push({kind:'pipe',points:ring,status:'measured'});if(pipeZ)cylinderFaces(px,pipeY,pipeZ[0],pipeZ[1],r,add);}
 world.unresolved.window_profile=true;world.unresolved.window_vertical_dimensions=ns.frame_bottom_status!=='measured'||ss.frame_bottom_status!=='measured'||ns.sill_status!=='measured'||ss.sill_status!=='measured'||ns.frame_height_status!=='measured'||ss.frame_height_status!=='measured';world.unresolved.longitudinal_chain=p.length_candidate_mm!=null&&!['measured','owner_accepted_approximate_chain'].includes(p.length_status);world.unresolved.longitudinal_anchor=near!==oldNear;world.unresolved.side_sill_dimensions=true;
 function wallFace(y){return D.root_faces_2018.filter(f=>Math.abs(f.normal[1])>.98&&f.loops.flat().every(v=>eq(v[1],y,1))&&f.loops.flat().some(v=>v[0]>=x0-.1&&v[0]<oldRight)&&E.face_to_wall[String(f.id)]!==undefined).sort((a,b)=>{const aa=ext(a.loops.flat(),0),bb=ext(b.loops.flat(),0);return bb[1]-bb[0]-(aa[1]-aa[0])})[0]}
 const nearFace=wallFace(oldNear),farFace=wallFace(far);assert(nearFace&&farFace,'развёртки стен');
 const ids={near:nearFace.id,far:farFace.id,left:lf.f.id,right:rf.f.id};
 const seg=(side,a,b)=>segments.push({id:ids[side],a,b,length:Math.hypot(a[0]-b[0],a[1]-b[1]),source_status:'working'});
 seg('near',[x0,near],[t0,near]);seg('near',[t1,near],[rightAt(near),near]);seg('far',[x0,far],[n0,far]);seg('far',[n1,far],[rightAt(far),far]);seg('far',[n0,far],[f0,frameY]);seg('far',[n1,far],[f1,frameY]);seg('left',[x0,near],[x0,s0]);seg('left',[x0,s1],[x0,far]);seg('left',[x0,s0],[frameX,s0]);seg('left',[x0,s1],[frameX,s1]);seg('right',[rightAt(near),near],[rightAt(far),far]);
 features.push({kind:'sill',points:sillFront,status:'measured'},{kind:'sill',points:sillRecess,status:'conditional_recess'},{kind:'trim',points:[[t0,near],[d0,near]],status:'measured'},{kind:'trim',points:[[d1,near],[t1,near]],status:'measured'});
 const mapRings=r=>r.map(l=>l.map(mapPlan));
 floor.rings=[closed];floor.area=world.area_m2;floor.source_status='working_conditional';
 Object.assign(rg,{bounds:bounds(contour),area_m2:world.area_m2,status:'working_conditional',source_status:p.length_status==='owner_accepted_approximate_chain'?'measured_widths_calculated_length':'measured_widths_archive_length'});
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
 dim([x0,near],[rightAt(near),near],'Ширина у входа');dim([x0,far],[rightAt(far),far],'Ширина у окна');dim([x0,near],[x0,far],'Длина',p.length_status==='owner_accepted_approximate_chain'?'owner_approximate':p.length_status==='measured'?'measured':'archive');dim([rightAt(near),near],[rightAt(far),far],'Правая стена','calculated');dim([x0,near],[d0,near],'Простенок с наличником');dim([d0,near],[d1,near],'Между наличниками');dim([d1,near],[rightAt(near),near],'Простенок с наличником');dim([x0,far],[ns.sill[0],far],'До подоконника');dim([ns.sill[0],far],[ns.sill[1],far],'Подоконник');dim([ns.sill[1],far],[rightAt(far),far],'До угла');dim([ns.sill[0],ns.sill_front_y],[ns.sill[0],far],'Выступ подоконника');dim([f0,far],[f0,frameY],'Торцевой откос');dim([frameX,s0],[x0,s0],'Боковой откос');if(s.frame_edges_plan_y_mm){dim([x0,near],[x0,ss.frame[0]],'От двери до блока','measured');dim([x0,ss.frame[0]],[x0,ss.frame[1]],'Боковой оконный блок','owner_approximate');dim([x0,ss.frame[1]],[x0,far],'До бокового окна','measured');}else dim([x0,s1],[x0,far],'До бокового окна','owner_approximate');
 const faces=D.root_faces_2018.map(f=>{const loops=f.loops.map(l=>l.map(q=>point(q))),n=f.normal,t=[-n[1],n[0]],v=Math.hypot(...t);if(v<1e-8)return null;const p0=loops[0][0];return{id:f.id,normal:n,loops:loops.map(l=>l.map(q=>[((q[0]-p0[0])*t[0]+(q[1]-p0[1])*t[1])/v,q[2]]))}}).filter(Boolean);
 D.models[1]={...M,name:'Рабочая модель',segments:[...oldSegments,...segments],context:M.context.map(l=>l.map(q=>point(q))),dims,faces};
 const row=(name,value,status='обмер')=>[name,value,status];
 const rows={near:[row('Ширина стены',A),row('Между наличниками',e.inner_span_mm),row('Наличник',e.trim_width_mm),row('Высота двери',e.actual_height_mm,'не измерено')],far:[row('Ширина стены',B),row('Ниша у стены',w.wall_plane_niche_width_mm),row('Рама',w.frame_width_mm),row('До рамы',w.inner_wall_to_frame_mm),row('Подоконник',w.sill_length_mm),row('Выступ',w.sill_projection_mm),row('Выступ слева',w.side_overhang_mm[0]),row('Выступ справа',w.side_overhang_mm[1]),row('От подоконника до трубы',pi.sill_gap_mm),row('Диаметр трубы',pi.diameter_mm),row('Между трубами',pi.clear_gap_mm),row('Положение осей по глубине',pipeY===null?null:pipeY-near,pipeY===null?'не измерено':'обмер'),row('Высота труб',pipeZ?pipeZ[1]-pipeZ[0]:null,pipeZ?'обмер':'не измерено')],left:[row('Длина стены',L,p.length_status==='owner_accepted_approximate_chain'?'расчёт по обмерам':'SKP'),row('До бокового окна',s.clearance_from_end_mm,s.clearance_status==='owner_measured_frame_edge'?'обмер до рамы':'прибл. обмер'),row('До рамы',s.reveal_mm),row('Ширина окна',s.width_mm,'SKP')],right:[row('Длина стены',L,'SKP'),row('Толщина перегородки',null,'не измерено')]};
 const faceInfo={};
 rows.far.push(['Секций окна',ns.pane_count,'по фото','шт.'],row('Высота от пола до подоконника',ns.sill_z-z,ns.sill_status==='measured'?'обмер':'SKP'),row('Высота оконного блока',ns.frame_height_mm,ns.frame_height_status==='measured'?'обмер':'SKP'),row('Низ рамы от пола',ns.frame_bottom_z-z,ns.frame_bottom_status==='measured'?'обмер':'условно'),row('Расстояние между осями труб',pi.diameter_mm+pi.clear_gap_mm,'расчёт'),row('Остаток до правого угла',Math.round((rightAt(far)-world.pipe_axis_x.at(-1)-pi.diameter_mm/2)*10)/10,'расчёт'));
 rows.left.push(['Секций окна',ss.pane_count,'по фото','шт.'],row('Высота от пола до подоконника',ss.sill_z-z,ss.sill_status==='measured'?'обмер':'SKP'),row('Высота оконного блока',ss.frame_height_mm,ss.frame_height_status==='measured'?'обмер':'SKP'),row('Низ рамы от пола',ss.frame_bottom_z-z,ss.frame_bottom_status==='measured'?'обмер':'условно'),row('Ширина оконного блока',ss.frame[1]-ss.frame[0],ss.frame_width_status==='owner_measured_approximate'?'прибл. обмер':ss.frame_width_status==='archive'?'SKP':'обмер'),row('Подоконник: длина и выступ',null,'не измерено'));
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
 return {data:D,revision:D.working,point,skipObjects,dropTriangle};
}
window.HomeTwinWorking={compile,windowFaces,cylinderFaces,windowVertical};
})();