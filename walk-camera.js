/* First-person camera on existing shared WebGL buffers; no new model. */
(function homeTwinWalkModule(global){
 "use strict";
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const pointIn=(x,y,r)=>{let inside=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside};
 const inRings=(x,y,rings)=>rings.reduce((v,r)=>v!==pointIn(x,y,r),false);
 function distSeg(x,y,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)}
 function furnitureCollision(records,visible=()=>true){
  const boxes=[],outlines=[];
  for(const o of records.objects||[]){
   if(!['furniture','fixture'].includes(o.category)||!o.min||!o.max||o.max[2]<110||o.min[2]>1750)continue;
   if(o.max[2]-o.min[2]<35&&o.min[2]<80)continue;
   const box=[o.min[0],o.min[1],o.max[0],o.max[1]],rings=o.outline;
   if(rings?.length&&rings.every(r=>Array.isArray(r)&&r.length>=3&&Array.isArray(r[0])))outlines.push({id:o.id,box,rings});
   else boxes.push({id:o.id,box});
  }
  for(const o of records.photo_objects||[]){
   if(!['furniture','fixed_equipment'].includes(o.plan_role)&&o.category!=='furniture')continue;
   for(const p of o.parts||[]){const [x,y,z,w,d,h]=p;if(![x,y,z,w,d,h].every(Number.isFinite)||z+h<110||z>1750||w<=0||d<=0||h<=0)continue;
    boxes.push({id:o.id,box:[x,y,x+w,y+d]});
   }
  }
  const contains=(x,y,b)=>x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3];
  // A small grid is a spatial index, not independent geometry.
  const cells=new Map(),cell=500;for(const e of [...boxes,...outlines]){
   const [x,y,X,Y]=e.box;for(let i=Math.floor(x/cell);i<=Math.floor(X/cell);i++)for(let j=Math.floor(y/cell);j<=Math.floor(Y/cell);j++){
    const k=i+','+j;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(e);
   }
  }
  return (x,y)=>(cells.get(Math.floor(x/cell)+','+Math.floor(y/cell))||[]).some(e=>visible(e.id)&&contains(x,y,e.box)&&(!e.rings||inRings(x,y,e.rings)));
 }
 function navigation(records,blocked=()=>false){
  const floors=records.floors||[],walls=[...(records.walls||[]),...(records.uncertain_walls||[])].filter(w=>w.rings?.length);
  // Thresholds are derived from the same measured/archive door and floor records.
  const passages=[],room=id=>records.rooms.find(r=>r.id===id),floor=id=>floors.find(f=>f.id===room(id)?.geometry?.floor_id);
  const office=room(4),door=office?.working?.door?.inner,officeY=office?.geometry?.bounds?.[1];
  if(door&&Number.isFinite(officeY)&&floor(3)){const points=floor(3).rings.flat().filter(p=>p[0]>=door[0]-20&&p[0]<=door[1]+20&&p[1]<officeY&&p[1]>officeY-350);if(points.length)passages.push([door[0],Math.max(...points.map(p=>p[1]))-15,door[1],officeY+20]);}
  const kitchen=room(7),balcony=room(8),ka=kitchen?.geometry?.bounds,ba=balcony?.geometry?.bounds;
  if(ka&&ba&&ba[1]>ka[3]&&ba[1]-ka[3]<600){const low=ka[3],high=ba[1],wins=(records.windows||[]).filter(w=>w.z>200&&w.rings?.some(r=>r.some(p=>p[1]>=low-5&&p[1]<=high+5)));if(wins.length){const left=Math.max(...wins.flatMap(w=>w.rings.flat().map(p=>p[0]))),rightEdges=walls.flatMap(w=>w.rings.flat().filter(p=>p[0]>left&&p[1]>=low-5&&p[1]<=high+5).map(p=>p[0])).sort((a,b)=>a-b),right=rightEdges[0];if(right-left>=500&&right-left<=1400&&!walls.some(w=>inRings((left+right)/2,(low+high)/2,w.rings)))passages.push([left,low-15,right,high+15]);}}
  function open(x,y){if(passages.some(([a,b,c,d])=>x>a&&x<c&&y>b&&y<d))return true;if(walls.some(w=>inRings(x,y,w.rings)))return false;if(floors.some(f=>inRings(x,y,f.rings)))return true;
   // Surveyed floor polygons can stop at the edge of a doorway. Permit short gaps only outside wall sections.
   return floors.some(f=>f.rings.some(r=>r.some((a,i)=>distSeg(x,y,a,r[(i+1)%r.length])<=110)))}
  function valid(x,y){return [[0,0],[105,0],[-105,0],[0,105],[0,-105],[74,74],[-74,74],[74,-74],[-74,-74]].every(([a,b])=>open(x+a,y+b)&&!blocked(x+a,y+b))}
  function move(p,dx,dy){const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/45));for(let i=0;i<steps;i++){let x=p[0]+dx/steps,y=p[1]+dy/steps;if(valid(x,p[1]))p[0]=x;if(valid(p[0],y))p[1]=y}return p}
  function spawn(id){const r=records.rooms.find(r=>String(r.id)===String(id))||records.rooms.find(r=>r.id===3)||records.rooms[0];const f=floors.find(f=>f.id===r.geometry?.floor_id),b=r.geometry?.bounds;if(!b)return null;const p=r.label_xy_mm||[(b[0]+b[2])/2,(b[1]+b[3])/2];let best=null,bd=Infinity;for(let x=b[0]+110;x<b[2]-100;x+=120)for(let y=b[1]+110;y<b[3]-100;y+=120){if(f&&!inRings(x,y,f.rings)||!valid(x,y))continue;const d=Math.hypot(x-p[0],y-p[1]);if(d<bd){best=[x,y];bd=d}}return best}
  return {valid,move,spawn}
 }
 // Movement stays in millimetres and uses the same collision-aware navigation at either speed.
 const WALK_SPEED_MM_S=1250,RUN_SPEED_MM_S=3000;
 function movementDelta(keys,yaw,dt){
  const f=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
  const r=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
  if(!f&&!r)return [0,0];
  const speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?RUN_SPEED_MM_S:WALK_SPEED_MM_S;
  const d=speed*dt/Math.hypot(f,r);
  return [(Math.cos(yaw)*f+Math.sin(yaw)*r)*d,(Math.sin(yaw)*f-Math.cos(yaw)*r)*d];
 }
 function entrance(records,nav){const r=records.rooms.find(r=>r.id===3),m=r?.measurement?.upper_entrance_recess,a=m?.design_candidate?.anchor;if(!a||!m.width_mm)return null;const x=a.world_x_left-m.width_mm/2;for(let d=1500;d>=800;d-=25){const y=a.world_y_back+d;if(nav.valid(x,y))return {pos:[x,y,a.world_z_floor+1600],yaw:-Math.PI/2,pitch:Math.atan2(m.ceiling_z_calculated_mm/2-1600,d),fov:Math.min(105,Math.max(76,2*Math.atan((1600+150)/d)*180/Math.PI))}}return null}
 function axes(yaw,pitch){return {f:[Math.cos(yaw)*Math.cos(pitch),Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch)],r:[Math.sin(yaw),-Math.cos(yaw),0],u:[-Math.cos(yaw)*Math.sin(pitch),-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch)]}}
 const captured=new WeakMap(),programAttrs=new WeakMap(),archivePending=new WeakMap(),archiveBytes=new WeakMap();
 function markArchiveUpload(gl,id){archivePending.set(gl,Number(id)===63);return true}
 function captureUpload(gl,...args){
  gl.bufferData(...args);const marked=archivePending.get(gl);archivePending.delete(gl);
  if(!marked||args[0]!==gl.ARRAY_BUFFER)return;
  const source=args[1],buffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  if(!buffer||(!ArrayBuffer.isView(source)&&!(source instanceof ArrayBuffer)))return;
  const bytes=ArrayBuffer.isView(source)?new Uint8Array(source.buffer,source.byteOffset,source.byteLength):new Uint8Array(source);
  archiveBytes.set(buffer,bytes.slice());
 }
 function pointer(gl,index,size,type,normalized,stride,offset){
  gl.vertexAttribPointer(index,size,type,normalized,stride,offset);
  const buffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING),program=gl.getParameter(gl.CURRENT_PROGRAM);
  if(!buffer||!program)return;
  let names=programAttrs.get(program);if(!names){names=new Map();for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_ATTRIBUTES);i++){const a=gl.getActiveAttrib(program,i);if(a)names.set(gl.getAttribLocation(program,a.name),a.name)}programAttrs.set(program,names)}
  const name=(names.get(index)||'').toLowerCase(),a={size,type,normalized,stride,offset,name};
  let m=captured.get(buffer);if(!m){m={};captured.set(buffer,m)}
  if(/color|colour|rgba|rgb|^c$|^ac$|^a_c$|^col$/.test(name)||(type===gl.UNSIGNED_BYTE&&size>=3))m.color=a;
  else if(/position|pos|^p$|^ap$|^a_p$/.test(name)||(type===gl.FLOAT&&size===3&&offset===0))m.position=a;
  else if(size===4&&!m.color)m.color=a;
 }
 function layout(gl,b,bytes){
  const m=captured.get(b.buf);
  if(m?.position&&m?.color)return {b,p:m.position,c:{...m.color,normalized:m.color.type===gl.UNSIGNED_BYTE||m.color.normalized}};
  // Canonical surface batches explicitly use float XYZ and packed RGBA.
  if(b.canonical||b.project||bytes===b.n*16)return {b,p:{size:3,type:gl.FLOAT,normalized:false,stride:16,offset:0},c:{size:4,type:gl.UNSIGNED_BYTE,normalized:true,stride:16,offset:12}};
  return null;
 }
 function surfaceGroup(face){
  const id=face.entity_id||'';
  if(id.startsWith('shower-cabin-photo-'))return 'shower-cabin';
  const showerFixture=id.match(/^shower-fixture-photo-(4|5|6|83|84)-/);if(showerFixture)return 'shower-fixture-'+showerFixture[1];
  if(face.material_id==='kitchen-cooking-wall-tile')return 'kitchen-wall-cooking-'+face.finish_role;
  if(/^kitchen-(sink-wall-graphite|dining-wall-gray|window-wall-light|entry-wall-gray)$/.test(face.material_id||''))return 'kitchen-wall-'+face.material_id.slice(8);
  if(face.material_id==='kitchen-checkerboard-floor'&&/^kitchen-checkerboard-(?:entry-|balcony-sill-)?(?:black|white|joints)$/.test(id))return 'kitchen-tile-'+id.split('-').pop();
  if(face.finish_role==='tile'){
   if(face.material_id==='shower-floor-tile')return 'shower-stone-floor';
   if(face.material_id==='shower-wall-tile'){
    if(['face-3437713','face-3439704'].includes(id))return 'shower-stone-wall-x';
    if(['face-3437686','face-3439179'].includes(id))return 'shower-stone-wall-y';
   }
  }
  if(/^office-detail-door-|^office-photo-finish-door-/.test(id))return 'door:office-detail-door'+(face.kind==='finish'?':finish':'');
  if(/^living-entry-detail-(leaf-|glazing)/.test(id))return 'door:living-entry';
  if(/^bath-door-photo-leaf-/.test(id))return 'door:bathroom-door-63';
  if(/^bedroom-entry-detail-leaf-/.test(id))return 'door:bedroom-entry';
  if(/^shower-entry-detail-leaf-/.test(id))return 'door:shower-entry';
  if(/^kitchen-entry-detail-leaf-/.test(id))return 'door:kitchen-entry';
  return face.kind==='finish'?'finish':'main';
 }
 function doorsFromRecords(records){
  return (records.plan_features||[]).filter(f=>f.kind==='door_swing'&&['living-entry','office-detail-door','bedroom-entry','shower-entry','kitchen-entry'].includes(f.entity_id)&&f.points?.length===3).map(f=>{
   const [hinge,closed,opened]=f.points,closedAngle=Math.atan2(closed[1]-hinge[1],closed[0]-hinge[0]),openAngle=Math.atan2(opened[1]-hinge[1],opened[0]-hinge[0]),delta=Math.atan2(Math.sin(openAngle-closedAngle),Math.cos(openAngle-closedAngle));
   const baseAngle=f.rendered_state==='closed'?0:delta;return {id:f.entity_id,hinge,closed,opened,delta,angle:baseAngle,target:baseAngle,baseAngle,length:Math.hypot(closed[0]-hinge[0],closed[1]-hinge[1])};
  });
 }
 function bathroomDoor(records){
  const room=records.rooms.find(r=>r.id===2),opening=room?.geometry?.openings?.find(o=>o.kind==='door'),s=opening?.swing;
  if(s?.source!=='owner_confirmed'||!s.hinge_world_xy_mm||!s.free_edge_closed_world_xy_mm||!s.schematic_open_end_world_xy_mm)return null;
  const hinge=s.hinge_world_xy_mm,closed=s.free_edge_closed_world_xy_mm,opened=s.schematic_open_end_world_xy_mm;
  const a=Math.atan2(closed[1]-hinge[1],closed[0]-hinge[0]),b=Math.atan2(opened[1]-hinge[1],opened[0]-hinge[0]),delta=Math.atan2(Math.sin(b-a),Math.cos(b-a));
  return {id:'bathroom-door-63',hinge,closed,opened,delta,angle:0,target:0,baseAngle:0,length:Math.hypot(closed[0]-hinge[0],closed[1]-hinge[1]),height:opening.top_mm-opening.bottom_mm,source:s.source};
 }
 // Split only an identifiable large closed leaf, never the surrounding frame.
 function splitDoorMesh(layouts,door){
  if(!door||!layouts.length)return null;
  const u=door.closed.map((v,i)=>(v-door.hinge[i])/door.length),v=[-u[1],u[0]],triangles=[],parent=[],vertices=new Map();
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};
  function join(a,b){a=root(a);b=root(b);if(a!==b)parent[b]=a}
  const bounds=()=>[[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]];
  const add=(box,p)=>{for(let i=0;i<3;i++){box[0][i]=Math.min(box[0][i],p[i]);box[1][i]=Math.max(box[1][i],p[i])}};
  for(let j=0;j<layouts.length;j++){const l=layouts[j],raw=l.raw,stride=l.p.stride||l.p.size*4,off=l.p.offset||0;
   if(!raw||l.p.size!==3||l.p.type!==5126||stride<12||off+12>stride||l.b.n%3||raw.byteLength<l.b.n*stride)return null;
   const data=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
   for(let i=0;i<l.b.n;i+=3){const id=triangles.length,box=bounds();parent.push(id);
    for(let k=0;k<3;k++){const o=(i+k)*stride+off,p=[data.getFloat32(o,true),data.getFloat32(o+4,true),data.getFloat32(o+8,true)];if(!p.every(Number.isFinite))return null;
     const key=p.map(q=>Math.round(q*10)).join(',');if(vertices.has(key))join(id,vertices.get(key));else vertices.set(key,id);
     const x=p[0]-door.hinge[0],y=p[1]-door.hinge[1];add(box,[x*u[0]+y*u[1],x*v[0]+y*v[1],p[2]]);
    }triangles.push({j,i,box});
   }
  }
  const components=new Map();for(let i=0;i<triangles.length;i++){const k=root(i),t=triangles[i];if(!components.has(k))components.set(k,{box:bounds(),ids:[]});const q=components.get(k);q.ids.push(i);add(q.box,t.box[0]);add(q.box,t.box[1])}
  const W=door.length,H=door.height,all=[...components.values()];
  const core=all.filter(q=>{const [a,b]=q.box;return a[0]>=-22&&b[0]<=W+22&&b[0]-a[0]>=W*.75&&b[2]-a[2]>=H*.7&&b[2]-a[2]<=H+35&&b[1]-a[1]<=105&&a[1]>=-35&&b[1]<=150});
  if(!core.length)return null;
  const coreBounds=bounds();for(const q of core){add(coreBounds,q.box[0]);add(coreBounds,q.box[1])}
  const [a,b]=coreBounds;if(b[1]-a[1]>105||a[0]>W*.18||b[0]<W*.82)return null;
  const moving=new Set(core.flatMap(q=>q.ids));
  for(const q of all){if(core.includes(q))continue;const [lo,hi]=q.box;
   if(lo[0]>Math.max(3,a[0]+3)&&hi[0]<Math.min(W-3,b[0]-3)&&lo[2]>=a[2]-3&&hi[2]<=b[2]+3&&lo[1]>=a[1]-85&&hi[1]<=b[1]+85)for(const id of q.ids)moving.add(id);
  }
  if(moving.size===triangles.length||moving.size===0)return null;
  const parts=layouts.map((l,j)=>{const stride=l.p.stride||l.p.size*4,ts=triangles.map((t,id)=>({t,id})).filter(q=>q.t.j===j),fixed=ts.filter(q=>!moving.has(q.id)),leaf=ts.filter(q=>moving.has(q.id));
   function bytes(list){const out=new Uint8Array(list.length*3*stride);list.forEach(({t},i)=>out.set(l.raw.subarray(t.i*stride,(t.i+3)*stride),i*3*stride));return out}
   return {layout:l,fixed:bytes(fixed),leaf:bytes(leaf),stride};
  });return {parts,leafTriangles:moving.size,frameTriangles:triangles.length-moving.size};
 }
 function doorEnd(d){const a=Math.atan2(d.closed[1]-d.hinge[1],d.closed[0]-d.hinge[0])+d.angle;return [d.hinge[0]+Math.cos(a)*d.length,d.hinge[1]+Math.sin(a)*d.length]}
 function pickDoor(doors,pos,yaw){const f=[Math.cos(yaw),Math.sin(yaw)];let best=null,score=Infinity;for(const d of doors){const end=doorEnd(d),distance=distSeg(pos[0],pos[1],d.hinge,end);if(distance>1700)continue;const mid=d.hinge.map((v,i)=>(v+end[i])/2),v=mid.map((v,i)=>v-pos[i]),dot=(v[0]*f[0]+v[1]*f[1])/(Math.hypot(...v)||1);if(dot<.2&&distance>350)continue;const s=distance+(1-dot)*450;if(s<score){best=d;score=s}}return best}
 // Read-only acceleration for the exact rendered triangles. Positions remain in model millimetres.
 const measureSub=(a,b)=>a.map((v,i)=>v-b[i]),measureDot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),measureCross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const measureMix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 function measurementIndex(positions){
  const n=Math.floor(positions.length/9),indices=Array.from({length:n},(_,i)=>i),centers=new Float32Array(n*3);
  for(let i=0;i<n;i++)for(let j=0;j<3;j++)centers[3*i+j]=(positions[9*i+j]+positions[9*i+3+j]+positions[9*i+6+j])/3;
  function build(lo,hi){
   const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
   for(let i=lo;i<hi;i++){const o=indices[i]*9;for(let j=0;j<9;j++){const k=j%3,p=positions[o+j];if(p<min[k])min[k]=p;if(p>max[k])max[k]=p}}
   const node={min,max,lo,hi};if(hi-lo<=32)return node;
   const j=[0,1,2].sort((a,b)=>(max[b]-min[b])-(max[a]-min[a]))[0],pivot=(min[j]+max[j])/2;let k=lo;
   for(let i=lo;i<hi;i++)if(centers[indices[i]*3+j]<pivot){const t=indices[k];indices[k++]=indices[i];indices[i]=t;}
   if(k===lo||k===hi)k=(lo+hi)>>1;
   node.left=build(lo,k);node.right=build(k,hi);return node;
  }
  return {positions,indices,root:n?build(0,n):null};
 }
 function measurementCamera(pose,width,height){
  const {f,r,u}=axes(pose.yaw,pose.pitch),ortho=!!pose.orthoHeight,near=ortho?0:100,scale=height/(2*(ortho?pose.orthoHeight/2:Math.tan(pose.fov*Math.PI/360)));
  const depth=p=>measureDot(measureSub(p,pose.pos),f);
  function project(p){const v=measureSub(p,pose.pos),z=measureDot(v,f),k=scale/(ortho?1:z);return [width/2+measureDot(v,r)*k,height/2-measureDot(v,u)*k,z]}
  function ray(x,y){const shift=r.map((v,i)=>(v*(x-width/2)-u[i]*(y-height/2))/scale);return {origin:pose.pos.map((v,i)=>v+(ortho?shift[i]:0)),dir:f.map((v,i)=>v+(ortho?0:shift[i]))};}
  return {near,ortho,depth,project,ray};
 }
 function measurementPick(meshes,camera,x,y,radius=12){
  const {near,ortho,depth,project,ray}=camera,far=20000,triangles=[],edges=new Map(),vertices=new Map();
  const key=p=>p.map(v=>Math.round(v*100)).join(','); // only topology matching; never round measured coordinates
  function nearBox(node,transform){
   let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;
   for(let i=0;i<8;i++){const p=transform([i&1?node.max[0]:node.min[0],i&2?node.max[1]:node.min[1],i&4?node.max[2]:node.min[2]]),z=depth(p);z0=Math.min(z,z0);z1=Math.max(z,z1);if(z>=near){const [a,b]=project(p);x0=Math.min(a,x0);x1=Math.max(a,x1);y0=Math.min(b,y0);y1=Math.max(b,y1)}}
   if(z1<near||z0>far)return false;if(z0<near)return true;
   return x>=x0-radius&&x<=x1+radius&&y>=y0-radius&&y<=y1+radius;
  }
  for(const mesh of meshes){const {index,transform}=mesh,{root,indices,positions}=index;
   function visit(node){if(!node||!nearBox(node,transform))return;if(node.left){visit(node.left);visit(node.right);return;}
    for(let i=node.lo;i<node.hi;i++){const o=indices[i]*9,pts=[0,3,6].map(k=>transform([positions[o+k],positions[o+k+1],positions[o+k+2]]));
     const z=pts.map(depth);if(Math.max(...z)<near||Math.min(...z)>far)continue;
     // A triangle touching the pick neighbourhood contributes its topology, even if its centre is far away.
     if(z.every(v=>v>=near)){const q=pts.map(project);if(x<Math.min(...q.map(p=>p[0]))-radius||x>Math.max(...q.map(p=>p[0]))+radius||y<Math.min(...q.map(p=>p[1]))-radius||y>Math.max(...q.map(p=>p[1]))+radius)continue;}
     const e1=measureSub(pts[1],pts[0]),e2=measureSub(pts[2],pts[0]),n=measureCross(e1,e2),l=Math.hypot(...n);if(l<1e-8)continue;const normal=n.map(v=>v/l),tri={mesh,pts,e1,e2};triangles.push(tri);
     for(let j=0;j<3;j++){const a=pts[j],b=pts[(j+1)%3],ka=key(a),kb=key(b);if(ka===kb)continue;const id=[ka,kb].sort().join(';');let e=edges.get(id);if(!e){e={a,b,ka,kb,mesh,normals:[]};edges.set(id,e)}e.normals.push(normal);}
    }
   }visit(root);
  }
  // Match coplanar shared edges so rendering diagonals never become measuring features.
  const featureEdges=[...edges.values()].filter(e=>e.normals.length===1||e.normals.some(n=>Math.abs(measureDot(n,e.normals[0]))<Math.cos(8*Math.PI/180)));
  for(const e of featureEdges)for(const [k,p,q] of [[e.ka,e.a,e.b],[e.kb,e.b,e.a]]){let v=vertices.get(k);if(!v){v={p,mesh:e.mesh,directions:[]};vertices.set(k,v)}const d=measureSub(q,p),l=Math.hypot(...d);if(l>0)v.directions.push(d.map(a=>a/l));}
  function intersect(sx,sy){const {origin,dir}=ray(sx,sy);let best=null;
   for(const tri of triangles){const {pts,e1,e2}=tri,h=measureCross(dir,e2),det=measureDot(e1,h);if(Math.abs(det)<1e-8)continue;const s=measureSub(origin,pts[0]),a=measureDot(s,h)/det;if(a< -1e-8||a>1+1e-8)continue;const q=measureCross(s,e1),b=measureDot(dir,q)/det;if(b< -1e-8||a+b>1+1e-8)continue;const t=measureDot(e2,q)/det;if(t<near-1e-6||t>far||best&&t>=best.depth)continue;best={mesh:tri.mesh,pointMm:origin.map((v,j)=>v+dir[j]*t),depth:t,kind:'face'};}
   return best;
  }
  const candidates=[];
  function offer(p,mesh,kind){const [sx,sy,z]=project(p);if(z<near||z>far)return;const distance=Math.hypot(sx-x,sy-y);if(distance>(kind==='vertex'?radius:radius*.75))return;candidates.push({mesh,pointMm:p,depth:z,kind,distance,sx,sy});}
  for(const v of vertices.values()){
   // The end of a boundary or a change in direction is a corner; collinear subdivisions are not.
   if(v.directions.length===1||v.directions.some(d=>Math.abs(measureDot(d,v.directions[0]))<.999))offer(v.p,v.mesh,'vertex');
  }
  for(const e of featureEdges){let a=e.a,b=e.b,za=depth(a),zb=depth(b);if(za<near&&zb<near||za>far&&zb>far)continue;
   if(za<near){a=measureMix(a,b,(near-za)/(zb-za));za=near}if(zb<near){b=measureMix(b,a,(near-zb)/(za-zb));zb=near}
   const A=project(a),B=project(b),dx=B[0]-A[0],dy=B[1]-A[1],s=clamp(((x-A[0])*dx+(y-A[1])*dy)/(dx*dx+dy*dy||1),0,1),t=ortho?s:s*za/((1-s)*zb+s*za);offer(measureMix(a,b,t),e.mesh,'edge');
  }
  candidates.sort((a,b)=>(a.kind==='vertex'?0:1)-(b.kind==='vertex'?0:1)||a.distance-b.distance||a.depth-b.depth);
  // Do not snap through another visible surface, including when aiming just outside a silhouette.
  for(const c of candidates){const hit=intersect(c.sx,c.sy);if(!hit||c.depth<=hit.depth+1.5)return c;}
  return intersect(x,y);
 }
 function mount({canvas,gl,batches,records,geometry,roomsel,tools,hidden,schedule,resetLighting,overviewButtons=[]}){
  const doc=canvas.ownerDocument,w=doc.defaultView,doors=doorsFromRecords(records),visibleIds=new Set(batches.filter(b=>b.n>0).map(b=>String(b.id))),furniture=furnitureCollision(records,id=>visibleIds.has(String(id))&&!hidden.has(String(id))),nav=navigation(records,(x,y)=>furniture(x,y)||doors.some(d=>distSeg(x,y,d.hinge,doorEnd(d))<25)),keys=new Set(),listeners=[],pose={pos:[0,0,1600],yaw:-Math.PI/2,pitch:0,fov:70};let active=false,frame=0,last=0,dirty=true,drag=null,program=null,vao=null,layouts=[],ownedBuffers=[],bathStatus='',disconnected=false;
  const btn=doc.createElement('button'),hint=doc.createElement('div');btn.type='button';btn.setAttribute('aria-pressed','false');btn.textContent='От первого лица';hint.hidden=true;hint.style.cssText='font-size:12px;line-height:1.4;color:#53616a;padding:3px 0';hint.textContent='WASD — идти · Shift + WASD — бежать · мышь — смотреть · E — дверь · Esc — курсор';tools.prepend(btn,hint);
  const is2=typeof gl.createVertexArray==='function',ext=is2?null:gl.getExtension('OES_vertex_array_object'),bindVAO=v=>is2?gl.bindVertexArray(v):ext.bindVertexArrayOES(v),vaoParam=is2?gl.VERTEX_ARRAY_BINDING:ext?.VERTEX_ARRAY_BINDING_OES;
  function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(msg)}return s}
  let measurementMode=false,measurementStart=null,measurementEnd=null,measurementHover=null,measurementPointer=null,measurementDirty=false;
  const meshCache=new WeakMap(),originalCursor=canvas.style.cursor,svgNS='http://www.w3.org/2000/svg';
  const orthoBtn=doc.createElement('button'),rulerBtn=doc.createElement('button'),rulerOutput=doc.createElement('output');orthoBtn.type=rulerBtn.type='button';orthoBtn.textContent='Ортографический вид';
  rulerBtn.innerHTML='<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="vertical-align:middle;margin-right:5px"><rect x="2.5" y="4" width="13" height="13" rx="4" fill="#eab949" stroke="currentColor" stroke-width="1.5"/><circle cx="9" cy="10.5" r="3" stroke="currentColor" stroke-width="1.5"/><path d="M15.5 13.5h6v5.5H8v-2" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M19 14v2M16 14v2M13 17v2" stroke="currentColor" stroke-width="1.2"/></svg>Рулетка';
  rulerBtn.title='Рулетка — измерение между углами, рёбрами и поверхностями';rulerBtn.setAttribute('aria-pressed','false');rulerOutput.hidden=true;rulerOutput.setAttribute('aria-live','polite');tools.append(orthoBtn,rulerBtn,rulerOutput);
  const overlay=doc.createElementNS(svgNS,'svg');overlay.setAttribute('aria-hidden','true');overlay.setAttribute('data-home-twin-tape','');overlay.style.cssText='position:fixed;pointer-events:none;z-index:20;overflow:hidden;display:none';doc.body.append(overlay);
  const svg=(tag,attrs)=>{const el=doc.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);overlay.append(el);return el;};
  const line=svg('line',{stroke:'#292d30','stroke-width':1.4,'stroke-dasharray':'5 3'}),startDot=svg('circle',{r:3,stroke:'#fff','stroke-width':1,fill:'#147c48'}),endDot=svg('circle',{r:3,stroke:'#fff','stroke-width':1,fill:'#147c48'}),hoverDot=svg('circle',{r:3,stroke:'#fff','stroke-width':1,fill:'#147c48'}),label=svg('text',{'font-size':13,'font-weight':600,'font-family':'system-ui,sans-serif','text-anchor':'middle',fill:'#20272a',stroke:'#fff','stroke-width':4,'paint-order':'stroke'});
  const dotColor=kind=>kind==='vertex'?'#17844c':kind==='edge'?'#187cc5':'#e18a28';
  function measurementMeshes(){const result=[],old=gl.getParameter(gl.ARRAY_BUFFER_BINDING);try{for(const l of layouts){const {b,p}=l;if(hidden.has(String(b.id))||b.project||p.type!==gl.FLOAT||p.size<3)continue;let index=meshCache.get(l);if(!index){gl.bindBuffer(gl.ARRAY_BUFFER,b.buf);const stride=p.stride||p.size*4,raw=new Uint8Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE));gl.getBufferSubData(gl.ARRAY_BUFFER,0,raw);const v=new DataView(raw.buffer),positions=new Float32Array(b.n*3);for(let i=0;i<b.n;i++)for(let j=0;j<3;j++)positions[i*3+j]=v.getFloat32(i*stride+p.offset+j*4,true);index=measurementIndex(positions);meshCache.set(l,index);}
   const d=doors.find(d=>b.walkGroup?.startsWith('door:'+d.id)),a=d?d.angle-(d.baseAngle??d.delta):0,c=Math.cos(a),s=Math.sin(a),transform=d?p=>{const x=p[0]-d.hinge[0],y=p[1]-d.hinge[1];return [d.hinge[0]+c*x-s*y,d.hinge[1]+s*x+c*y,p[2]]}:p=>p;
   result.push({index,transform,id:b.id,group:b.walkGroup||null});
  }}finally{gl.bindBuffer(gl.ARRAY_BUFFER,old)}return result;}
  function measureAt(clientX,clientY){if(!is2)throw Error('Для рулетки требуется WebGL 2');const box=canvas.getBoundingClientRect();const x=clientX-box.left,y=clientY-box.top;if(x<0||y<0||x>=box.width||y>=box.height)return null;return measurementPick(measurementMeshes(),measurementCamera(pose,box.width,box.height),x,y);}
  function resetMeasurement(){measurementStart=measurementEnd=measurementHover=measurementPointer=null;measurementDirty=false;overlay.style.display='none';canvas.style.cursor=measurementMode?'crosshair':originalCursor;rulerOutput.textContent='Выберите первую точку';}
  function updateMeasurement(repick=false){if(!measurementMode||!active)return;const box=canvas.getBoundingClientRect();if(!box.width||!box.height)return;
   let pickError=null;if(repick){measurementHover=null;if(measurementPointer)try{measurementHover=measureAt(...measurementPointer)}catch(err){pickError=err.message;}}
   overlay.style.display='block';overlay.style.left=box.left+'px';overlay.style.top=box.top+'px';overlay.setAttribute('width',box.width);overlay.setAttribute('height',box.height);overlay.setAttribute('viewBox',`0 0 ${box.width} ${box.height}`);
   const cam=measurementCamera(pose,box.width,box.height),projectHit=hit=>{if(!hit)return null;const p=cam.project(hit.pointMm);return p[2]>=cam.near&&p[2]<=20000?p:null;};
   const start=projectHit(measurementStart),end=projectHit(measurementEnd||measurementHover),hover=projectHit(measurementHover);
   function point(el,p,hit){el.style.display=p?'':'none';if(p){el.setAttribute('cx',p[0]);el.setAttribute('cy',p[1]);el.setAttribute('fill',dotColor(hit.kind));}}
   point(startDot,start,measurementStart);point(endDot,measurementEnd?end:null,measurementEnd);point(hoverDot,hover,measurementHover);
   const measuring=measurementStart&&(measurementEnd||measurementHover),distance=measuring?Math.hypot(...measureSub((measurementEnd||measurementHover).pointMm,measurementStart.pointMm)):null;
   const text=distance==null?null:Math.round(distance)+' мм',visible=!!(start&&end&&text);line.style.display=label.style.display=visible?'':'none';
   if(visible){line.setAttribute('x1',start[0]);line.setAttribute('y1',start[1]);line.setAttribute('x2',end[0]);line.setAttribute('y2',end[1]);label.setAttribute('x',(start[0]+end[0])/2);label.setAttribute('y',(start[1]+end[1])/2-9);label.textContent=text;}
   const kind=measurementHover?({vertex:'Угол',edge:'Ребро',face:'Поверхность'}[measurementHover.kind]):null;
   const status=text||(measurementStart?'Выберите вторую точку':'Выберите первую точку');const message=pickError||status+(kind?' · '+kind:'');if(rulerOutput.textContent!==message)rulerOutput.textContent=message;
   canvas.style.cursor=measurementHover?'none':'crosshair';measurementDirty=false;
  }
  orthoBtn.onclick=()=>{if(!active)start();if(active){pose.orthoHeight=pose.orthoHeight?0:2400;orthoBtn.textContent=pose.orthoHeight?'Перспективный вид':'Ортографический вид';request();}};
  rulerBtn.onclick=()=>{if(!active)start();if(!active)return;measurementMode=!measurementMode;resetMeasurement();rulerBtn.setAttribute('aria-pressed',String(measurementMode));rulerOutput.hidden=!measurementMode;if(measurementMode&&doc.pointerLockElement===canvas)doc.exitPointerLock();};
  function setup(){if(program)return;if(!is2&&!ext)throw Error('Браузер не поддерживает VAO');const old=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
   try{layouts=batches.filter(b=>b.buf&&b.n>0).map(b=>{gl.bindBuffer(gl.ARRAY_BUFFER,b.buf);const bytes=gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE);return layout(gl,b,bytes)}).filter(Boolean)}finally{gl.bindBuffer(gl.ARRAY_BUFFER,old)}
   if(layouts.length!==batches.filter(b=>b.buf&&b.n>0).length)throw Error('Не удалось определить формат всех объектов; вернитесь к обзору');
   const bath=bathroomDoor(records),bathLayouts=layouts.filter(l=>Number(l.b.id)===63);
   if(bath&&layouts.some(l=>l.b.walkGroup?.startsWith('door:'+bath.id))){doors.push(bath);bathStatus='ok';}
   else if(bath&&bathLayouts.length){
    const inputs=bathLayouts.map(l=>({...l,raw:archiveBytes.get(l.b.buf)}));
    try{
     if(is2)for(const l of inputs)if(!l.raw){gl.bindBuffer(gl.ARRAY_BUFFER,l.b.buf);l.raw=new Uint8Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE));gl.getBufferSubData(gl.ARRAY_BUFFER,0,l.raw)}
     const split=splitDoorMesh(inputs,bath);
     if(split){const replacements=[];for(const {layout:l,fixed,leaf,stride} of split.parts)for(const [data,moving] of [[fixed,false],[leaf,true]])if(data.length){
       const buf=gl.createBuffer();if(!buf)throw Error('Не удалось создать буфер двери');ownedBuffers.push(buf);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
       replacements.push({b:{...l.b,buf,n:data.length/stride,walkGroup:moving?'door:'+bath.id:undefined},p:l.p,c:l.c});
      }
      layouts=[...layouts.filter(l=>Number(l.b.id)!==63),...replacements].map(l=>Number(l.b.id)===1040?{...l,b:{...l.b,walkGroup:'door:'+bath.id}}:l);doors.push(bath);bathStatus='ok';
     }else bathStatus='Дверь ванной: архивное полотно не удалось отделить от коробки';
    }catch(e){bathStatus='Дверь ванной: '+e.message}finally{gl.bindBuffer(gl.ARRAY_BUFFER,old);for(const l of bathLayouts)archiveBytes.delete(l.b.buf)}
   }
   const vs=shader(gl.VERTEX_SHADER,(is2?'#version 300 es\n':'')+(is2?'in vec3 p;in vec4 c;out vec4 col;out vec3 world;out vec3 materialPoint;':'attribute vec3 p;attribute vec4 c;varying vec4 col;varying vec3 world;varying vec3 materialPoint;')+'uniform vec3 eye,f,r,u;uniform vec2 scale,hinge,turn;uniform float ortho;void main(){vec2 q=p.xy-hinge;vec2 xy=vec2(turn.x*q.x-turn.y*q.y,turn.y*q.x+turn.x*q.y)+hinge;vec3 wp=vec3(xy,p.z);vec3 v=wp-eye;float z=dot(v,f);gl_Position=ortho>0.0?vec4(dot(v,r)*scale.x,dot(v,u)*scale.y,z/10000.0-1.0,1.0):vec4(dot(v,r)*scale.x,dot(v,u)*scale.y,z*1.01005025-201.005025,z);col=c;world=wp;materialPoint=p;}');
   const deriv=is2||gl.getExtension('OES_standard_derivatives');
   const fs=shader(gl.FRAGMENT_SHADER,(is2?'#version 300 es\n':deriv?'#extension GL_OES_standard_derivatives : enable\n':'')+'precision highp float;'+(is2?'in vec4 col;in vec3 world;in vec3 materialPoint;out vec4 result;':'varying vec4 col;varying vec3 world;varying vec3 materialPoint;')+(w.htWoodFloor?.glsl(is2)||'')+(is2?(w.htSofaGLSL||''):'')+"uniform bool htMirrorPass,htMirrorReady;uniform float htMirrorPlane,htMirrorSide;uniform int htMirrorObject;uniform vec2 htMirrorViewport;uniform sampler2D htMirrorImage;\nvec3 htBathMetal(vec3 base,vec3 n,vec3 v,int id){\n bool kitchenSteel=id==17102;bool kitchenChrome=id==17103||id==17104;bool chrome=id==1021||kitchenChrome||((id==6||id==84)&&base.r>.45);bool brass=(id==1015||id==1027||id==1034)&&base.r>.49&&base.g>.35&&base.b<.40;\n if(!chrome&&!brass&&!kitchenSteel)return base;\n vec3 r=reflect(-normalize(v),normalize(n));float stripe=.25+.60*smoothstep(-.30,.25,r.z)+.15*pow(abs(r.x),5.);\n float glint=pow(max(0.,dot(r,normalize(vec3(-.25,-.4,.88)))),24.);\n vec3 tint=chrome?vec3(.82,.83,.82):vec3(.82,.65,.31);\n if(kitchenSteel)return mix(base,vec3(.76,.78,.79)*(.52+.48*smoothstep(-.5,.65,r.z)+.12*glint),.65);if(kitchenChrome)return mix(base,clamp(vec3(.83,.85,.86)*(stripe+.52*glint),0.,1.),.88);return clamp(tint*(stripe+.42*glint),0.,1.);\n}uniform int htBathObject;uniform vec3 eye;"+"uniform bool canonicalBathFloor;float bathGrain(vec2 p){float y=p.y+1.6*sin(p.x*.018+p.y*.037)+.8*sin(p.x*.041+p.y*.069);float f=sin(y*1.35+.45*sin(p.x*.017))+0.55*sin(y*.49+sin(p.x*.009))+0.25*sin(y*3.1+p.x*.03);return 1.+.055*f;}void main(){if(htMirrorPass&&(htBathObject==htMirrorObject||(world.y-htMirrorPlane)*htMirrorSide<-.6))discard;float light=1.0;"+(deriv?'vec3 n=normalize(cross(dFdx(world),dFdy(world)));light=0.76+0.24*abs(dot(n,normalize(vec3(.4,.6,1.0))));':'')+(is2?'result':'gl_FragColor')+'=vec4('+(w.htWoodFloor?'htFloorColor(htFloorMode>=5?materialPoint:world,col.rgb)':'col.rgb')+'*'+(w.htWoodFloor?'(htFloorMode>=5&&htFloorMode<10?clamp(light,0.94,1.04):light)':'light')+'*(canonicalBathFloor'+(w.htWoodFloor?'&&htFloorMode!=3':'')+'?bathGrain(world.xy):1.0),col.a);'+(deriv?(is2?'result':'gl_FragColor')+'.rgb=htBathMetal('+(is2?'result':'gl_FragColor')+'.rgb,n,eye-world,htBathObject);':'')+(is2&&w.htSofaGLSL?'result.rgb=htSofaFinish(result.rgb,col.rgb,world,n,htBathObject);':'')+(is2&&w.htWoodFloor?'if(htFloorMode==8)result.rgb=htPvcFinish(col.rgb,materialPoint,n,eye-world);':'')+'if(htBathObject==htMirrorObject&&htMirrorReady&&!htMirrorPass&&(world.y-htMirrorPlane)*htMirrorSide> -2.)'+(is2?'result':'gl_FragColor')+'=vec4('+(is2?'texture':'texture2D')+'(htMirrorImage,gl_FragCoord.xy/htMirrorViewport).rgb*.92+vec3(.018),1.);}');
   const p=gl.createProgram();gl.attachShader(p,vs);gl.attachShader(p,fs);gl.bindAttribLocation(p,0,'p');gl.bindAttribLocation(p,1,'c');gl.linkProgram(p);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(p,gl.LINK_STATUS)){const msg=gl.getProgramInfoLog(p);gl.deleteProgram(p);throw Error(msg)}program=p;vao=is2?gl.createVertexArray():ext.createVertexArrayOES();
  }
  function draw(){const width=Math.max(1,Math.round(canvas.clientWidth*Math.min(w.devicePixelRatio||1,2))),height=Math.max(1,Math.round(canvas.clientHeight*Math.min(w.devicePixelRatio||1,2)));if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;
   const old={framebuffer:gl.getParameter(gl.FRAMEBUFFER_BINDING),program:gl.getParameter(gl.CURRENT_PROGRAM),buffer:gl.getParameter(gl.ARRAY_BUFFER_BINDING),vao:gl.getParameter(vaoParam),viewport:gl.getParameter(gl.VIEWPORT),clear:gl.getParameter(gl.COLOR_CLEAR_VALUE),offsetFactor:gl.getParameter(gl.POLYGON_OFFSET_FACTOR),offsetUnits:gl.getParameter(gl.POLYGON_OFFSET_UNITS),depth:gl.getParameter(gl.DEPTH_WRITEMASK),df:gl.getParameter(gl.DEPTH_FUNC),mask:gl.getParameter(gl.COLOR_WRITEMASK),src:gl.getParameter(gl.BLEND_SRC_RGB),dst:gl.getParameter(gl.BLEND_DST_RGB),srcA:gl.getParameter(gl.BLEND_SRC_ALPHA),dstA:gl.getParameter(gl.BLEND_DST_ALPHA),caps:[gl.DEPTH_TEST,gl.CULL_FACE,gl.BLEND,gl.SCISSOR_TEST,gl.POLYGON_OFFSET_FILL].map(k=>[k,gl.isEnabled(k)])};
   try{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(program);bindVAO(vao);gl.viewport(0,0,width,height);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.BLEND);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.colorMask(true,true,true,true);gl.clearColor(.91,.91,.9,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);const a=axes(pose.yaw,pose.pitch),s=1/Math.tan(pose.fov*Math.PI/360);for(const [name,v] of Object.entries({eye:pose.pos,...a}))gl.uniform3fv(gl.getUniformLocation(program,name),v);const k=pose.orthoHeight?2/pose.orthoHeight:s;gl.uniform1f(gl.getUniformLocation(program,'ortho'),pose.orthoHeight||0);gl.uniform2f(gl.getUniformLocation(program,'scale'),k/(width/height),k);
   const drawScene=()=>{gl.disable(gl.BLEND);gl.depthMask(true);gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);for(const transparent of [false,true]){if(transparent){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)}for(const {b,p,c} of layouts){if(!!b.t!==transparent||hidden.has(String(b.id))||b.project)continue;const d=doors.find(d=>b.walkGroup?.startsWith('door:'+d.id));const a=d?d.angle-(d.baseAngle??d.delta):0;gl.uniform2fv(gl.getUniformLocation(program,'hinge'),d?.hinge||[0,0]);gl.uniform2f(gl.getUniformLocation(program,'turn'),Math.cos(a),Math.sin(a));gl.uniform1i(gl.getUniformLocation(program,'canonicalBathFloor'),b.walkGroup==='bathroom-floor'?1:0);gl.uniform1i(gl.getUniformLocation(program,'htBathObject'),Number(b.id)||0);if(b.walkGroup?.endsWith('finish')||b.walkGroup?.startsWith('frame:')){gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-1,-1)}else gl.disable(gl.POLYGON_OFFSET_FILL);gl.bindBuffer(gl.ARRAY_BUFFER,b.buf);gl.vertexAttribPointer(0,p.size,p.type,p.normalized,p.stride,p.offset);gl.vertexAttribPointer(1,c.size,c.type,c.normalized,c.stride,c.offset);const restoreWood=w.htWoodFloor?.bind(gl,program,Number(b.id)===16003?'shower-laundry-photo':Number(b.id)===16002?'shower-worktop-photo':Number(b.id)===17100?'kitchen-worktop-photo':Number(b.id)===14015?'office-desk-photo':b.walkGroup);const restoreSofa=Number(b.id)===1008?w.htBindSofaSwatches?.(gl,program):null;try{gl.drawArrays(gl.TRIANGLES,0,b.n)}finally{restoreSofa?.();restoreWood?.()}}}};
   const mirror=w.htBathMirror?.select(records,{position:pose.pos,hidden,view:'walk'});
   let restoreMirror=()=>{};
   if(mirror){
    const plane=mirror.plane,reflect=v=>[v[0],-v[1],v[2]];
    restoreMirror=w.htBathMirror.render(gl,program,mirror,width,height,()=>{gl.uniform3fv(gl.getUniformLocation(program,'eye'),[pose.pos[0],2*plane-pose.pos[1],pose.pos[2]]);for(const [name,v] of Object.entries(a))gl.uniform3fv(gl.getUniformLocation(program,name),reflect(v));drawScene();});
    for(const [name,v] of Object.entries({eye:pose.pos,...a}))gl.uniform3fv(gl.getUniformLocation(program,name),v);
   }
   try{drawScene()}finally{restoreMirror()}
   }finally{gl.bindFramebuffer(gl.FRAMEBUFFER,old.framebuffer);bindVAO(old.vao);gl.useProgram(old.program);gl.bindBuffer(gl.ARRAY_BUFFER,old.buffer);gl.viewport(...old.viewport);gl.clearColor(...old.clear);gl.polygonOffset(old.offsetFactor,old.offsetUnits);gl.depthMask(old.depth);gl.depthFunc(old.df);gl.colorMask(...old.mask);gl.blendFuncSeparate(old.src,old.dst,old.srcA,old.dstA);for(const [k,on] of old.caps)on?gl.enable(k):gl.disable(k)}
  }
  function tick(t){frame=0;if(!active||!canvas.isConnected)return;if(!canvas.getClientRects().length){stop();return}const dt=last?Math.min(.05,(t-last)/1000):0;last=t;const [dx,dy]=movementDelta(keys,pose.yaw,dt),moving=dx!==0||dy!==0;if(moving)nav.move(pose.pos,dx,dy);
   let animating=false;for(const d of doors){const gap=d.target-d.angle;if(Math.abs(gap)>.001){d.angle+=Math.sign(gap)*Math.min(Math.abs(gap),dt*2.7);animating=true;dirty=true}else d.angle=d.target}try{const redrawn=dirty||moving;if(redrawn){dirty=false;draw()}if(measurementMode&&(redrawn||measurementDirty))updateMeasurement(true)}catch(e){stop();hint.hidden=false;hint.textContent='Режим прогулки: '+e.message;return}if(keys.has('KeyW')||keys.has('KeyA')||keys.has('KeyS')||keys.has('KeyD')||keys.has('ArrowUp')||keys.has('ArrowDown')||keys.has('ArrowLeft')||keys.has('ArrowRight')||animating)frame=w.requestAnimationFrame(tick);else last=0}
  function request(){dirty=true;if(active&&!frame)frame=w.requestAnimationFrame(tick)}
  function setRoom(id){const p=nav.spawn(id);if(!p)return false;const room=records.rooms.find(r=>String(r.id)===String(id))||records.rooms.find(r=>r.id===3),g=geometry?.[String(room?.id)],floor=Number.isFinite(g?.ceiling_plane_z_mm)&&Number.isFinite(g?.archive_ceiling_height_mm)?g.ceiling_plane_z_mm-g.archive_ceiling_height_mm:-24.929967;Object.assign(pose,{pos:[...p,floor+1600],yaw:-Math.PI/2,pitch:0,fov:70,orthoHeight:0});return true}
  function start(){if(disconnected)return;try{setup();if(!active&&!setRoom(roomsel.value))throw Error('Не найдена свободная точка в комнате');resetLighting();active=true;last=0;btn.textContent='Обзор';btn.setAttribute('aria-pressed','true');hint.hidden=false;hint.textContent='WASD — идти · Shift + WASD — бежать · мышь — смотреть · E — дверь · Esc — курсор';canvas.tabIndex=0;canvas.focus();request()}catch(e){hint.hidden=false;hint.textContent='Режим прогулки: '+e.message}}
  function stop(){if(!active)return;active=false;measurementMode=false;resetMeasurement();rulerOutput.hidden=true;rulerBtn.setAttribute('aria-pressed','false');orthoBtn.textContent='Ортографический вид';keys.clear();drag=null;if(frame)w.cancelAnimationFrame(frame);frame=0;if(doc.pointerLockElement===canvas)doc.exitPointerLock();btn.textContent='От первого лица';btn.setAttribute('aria-pressed','false');hint.hidden=true;schedule()}
  function on(el,type,fn,opts=true){el.addEventListener(type,fn,opts);listeners.push(()=>el.removeEventListener(type,fn,opts))}
  const eat=e=>{e.preventDefault();e.stopImmediatePropagation()},look=(dx,dy)=>{pose.yaw-=dx*.003;pose.pitch=clamp(pose.pitch-dy*.003,-1.45,1.45);request()};
  btn.onclick=()=>active?stop():start();for(const b of overviewButtons)on(b,'click',()=>{if(active)stop()});on(roomsel,'change',()=>{if(active&&setRoom(roomsel.value))request()},false);
  on(w,'keydown',e=>{if(!active)return;if(e.code==='Escape'){keys.clear();if(measurementMode){eat(e);resetMeasurement();}return}if(e.code==='KeyE'&&!e.repeat&&!/INPUT|SELECT|TEXTAREA/.test(e.target?.tagName||'')){eat(e);const d=pickDoor(doors,pose.pos,pose.yaw);if(d){d.target=Math.abs(d.target)<.01?d.delta:0;request()}else if(bathStatus&&bathStatus!=='ok'){const b=bathroomDoor(records);if(b&&distSeg(pose.pos[0],pose.pos[1],b.hinge,b.closed)<1700){hint.textContent=bathStatus;hint.hidden=false}}return}if(!/^(Key[WASD]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/.test(e.code)||/INPUT|SELECT|TEXTAREA/.test(e.target?.tagName||''))return;eat(e);keys.add(e.code);request()});
  on(w,'keyup',e=>{if(active&&keys.has(e.code)){eat(e);keys.delete(e.code)}});on(w,'blur',()=>{keys.clear();drag=null});on(doc,'visibilitychange',()=>{keys.clear();drag=null});
  on(w,'pointerdown',e=>{if(!active||e.target!==canvas)return;eat(e);canvas.focus();if(measurementMode&&e.button===0){measurementPointer=[e.clientX,e.clientY];try{const hit=measureAt(...measurementPointer);if(!hit){rulerOutput.textContent='Поверхность не найдена';return;}measurementHover=hit;if(!measurementStart||measurementEnd){measurementStart=hit;measurementEnd=null;}else measurementEnd=hit;updateMeasurement();}catch(err){rulerOutput.textContent=err.message;}return;}if(e.button===0){drag=[e.clientX,e.clientY];try{const p=canvas.requestPointerLock?.();p?.catch?.(()=>{})}catch(_){}}else if(e.button===1)drag=[e.clientX,e.clientY]});
  on(w,'pointermove',e=>{if(!active)return;if(doc.pointerLockElement===canvas){eat(e);look(e.movementX,e.movementY)}else if(drag){eat(e);look(e.clientX-drag[0],e.clientY-drag[1]);drag=[e.clientX,e.clientY]}else if(measurementMode){measurementPointer=e.target===canvas?[e.clientX,e.clientY]:null;measurementDirty=true;if(!frame)frame=w.requestAnimationFrame(tick);}});
  for(const type of ['pointerup','pointercancel','click','dblclick','auxclick','contextmenu'])on(w,type,e=>{if(active&&(e.target===canvas||drag)){eat(e);if(type==='pointerup'||type==='pointercancel')drag=null}});
  on(canvas,'pointerleave',()=>{if(measurementMode&&!drag){measurementPointer=null;measurementDirty=true;if(!frame)frame=w.requestAnimationFrame(tick);}});
  on(w,'wheel',e=>{if(active&&e.target===canvas){eat(e);pose.fov=clamp(pose.fov+Math.sign(e.deltaY)*3,45,105);request()}},{capture:true,passive:false});
  on(doc,'pointerlockchange',()=>{keys.clear();drag=null},false);
  const resize=new ResizeObserver(()=>request());resize.observe(canvas);const observer=new MutationObserver(()=>{if(!canvas.isConnected){disconnected=true;stop();observer.disconnect();resize.disconnect();overlay.remove();listeners.forEach(f=>f());for(const b of ownedBuffers)gl.deleteBuffer(b);if(program)gl.deleteProgram(program);if(vao){if(is2)gl.deleteVertexArray(vao);else ext.deleteVertexArrayOES(vao)}}});observer.observe(doc.body,{childList:true,subtree:true});
  function inspect(next){
   if(!next||!Array.isArray(next.pos)||next.pos.length!==3||!next.pos.every(Number.isFinite)||![next.yaw,next.pitch,next.fov].every(Number.isFinite))throw Error('Invalid diagnostic camera pose');
   if(disconnected)throw Error('Viewer closed');
   if(next.orthoHeight!=null&&(!Number.isFinite(next.orthoHeight)||next.orthoHeight<100||next.orthoHeight>30000))throw Error('Invalid orthographic height');
   setup();resetLighting();Object.assign(pose,{pos:[...next.pos],yaw:next.yaw,pitch:clamp(next.pitch,-Math.PI/2,Math.PI/2),fov:clamp(next.fov,15,105),orthoHeight:next.orthoHeight||0});
   active=true;btn.textContent='Обзор';btn.setAttribute('aria-pressed','true');dirty=false;draw();if(measurementMode)updateMeasurement(true);
   return {pose:{...pose,pos:[...pose.pos]},viewport:[canvas.width,canvas.height],batches:layouts.length,glError:gl.getError()};
  }
  function inspectDoor(id,open){setup();const d=doors.find(x=>x.id===id);if(!d)throw Error('Missing movable door: '+id);d.angle=d.target=open?d.delta:0;draw();return {id,angle:d.angle,endpoint:doorEnd(d),glError:gl.getError(),batches:layouts.filter(l=>l.b.walkGroup?.startsWith('door:'+id)).length};}
  // Diagnostic readback from the same GPU buffers that the production walk view draws.
  function inspectMeshes(id){
   setup();if(!is2)throw Error('Mesh inspection requires WebGL2');
   const old=gl.getParameter(gl.ARRAY_BUFFER_BINDING),result=[];
   try{for(const {b,p,c} of layouts){
    if(id!=null&&String(b.id)!==String(id))continue;
    if(p.type!==gl.FLOAT||p.size<3)throw Error('Unsupported position format for '+b.id);
    gl.bindBuffer(gl.ARRAY_BUFFER,b.buf);const raw=new Uint8Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE));gl.getBufferSubData(gl.ARRAY_BUFFER,0,raw);
    const v=new DataView(raw.buffer),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],colors=new Set();
    const stride=p.stride||p.size*4,cs=c.stride||c.size*(c.type===gl.FLOAT?4:1);
    const d=doors.find(d=>b.walkGroup?.startsWith('door:'+d.id)),a=d?d.angle-(d.baseAngle??d.delta):0;
    for(let i=0;i<b.n;i++){const o=i*stride+p.offset,xyz=[0,1,2].map(j=>v.getFloat32(o+4*j,true));if(d){const x=xyz[0]-d.hinge[0],y=xyz[1]-d.hinge[1];xyz[0]=d.hinge[0]+Math.cos(a)*x-Math.sin(a)*y;xyz[1]=d.hinge[1]+Math.sin(a)*x+Math.cos(a)*y;}
     xyz.forEach((q,j)=>{if(!Number.isFinite(q))throw Error('Nonfinite GPU vertex');min[j]=Math.min(min[j],q);max[j]=Math.max(max[j],q);});
     if(colors.size<64&&(c.type===gl.FLOAT||c.type===gl.UNSIGNED_BYTE)){const co=i*cs+c.offset;colors.add([0,1,2].map(j=>c.type===gl.FLOAT?Math.round(v.getFloat32(co+4*j,true)*255):v.getUint8(co+j)).join(','));}
    }
    result.push({id:b.id,group:b.walkGroup||null,vertices:b.n,visible:!hidden.has(String(b.id))&&!b.project,min,max,dimensionsMm:max.map((q,j)=>q-min[j]),sampleVertexColors:[...colors],materialMode:(Number(b.id)===16002&&w.htWoodFloor?.showerWorktopSource||Number(b.id)===17100&&w.htWoodFloor?.worktopSource)?'photo-albedo texture (working scale)':b.walkGroup==='pvc-sill'?'procedural PVC micrograin / satin':'vertex-color (walk renderer)'});
   }}finally{gl.bindBuffer(gl.ARRAY_BUFFER,old);}
   return result;
  }
  // Ray intersection against actual rendered triangles (not canonical metadata or an AABB).
  function pickPixel(x,y){
   if(!active||!is2)throw Error('Activate the WebGL2 inspection camera first');
   if(![x,y].every(Number.isFinite)||x<0||y<0||x>=canvas.width||y>=canvas.height)throw Error('Pixel outside canvas');
   const {f,r,u}=axes(pose.yaw,pose.pitch),aspect=canvas.width/canvas.height,px=2*(x+.5)/canvas.width-1,py=1-2*(y+.5)/canvas.height;
   const k=pose.orthoHeight?pose.orthoHeight/2:Math.tan(pose.fov*Math.PI/360);
   const shift=r.map((v,j)=>v*px*k*aspect+u[j]*py*k);
   const origin=pose.pos.map((v,j)=>v+(pose.orthoHeight?shift[j]:0)),dir=f.map((v,j)=>v+(pose.orthoHeight?0:shift[j]));
   const len=Math.hypot(...dir);for(let j=0;j<3;j++)dir[j]/=len;
   const sub=(a,b)=>a.map((v,j)=>v-b[j]),dot=(a,b)=>a.reduce((s,v,j)=>s+v*b[j],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
   const old=gl.getParameter(gl.ARRAY_BUFFER_BINDING);let best=null;
   try{for(const {b,p} of layouts){if(hidden.has(String(b.id))||b.project||p.type!==gl.FLOAT||p.size<3)continue;
    gl.bindBuffer(gl.ARRAY_BUFFER,b.buf);const raw=new Uint8Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE));gl.getBufferSubData(gl.ARRAY_BUFFER,0,raw);
    const v=new DataView(raw.buffer),stride=p.stride||p.size*4,d=doors.find(d=>b.walkGroup?.startsWith('door:'+d.id)),a=d?d.angle-(d.baseAngle??d.delta):0;
    function pt(i){const q=[0,1,2].map(j=>v.getFloat32(i*stride+p.offset+j*4,true));if(d){const x=q[0]-d.hinge[0],y=q[1]-d.hinge[1];q[0]=d.hinge[0]+Math.cos(a)*x-Math.sin(a)*y;q[1]=d.hinge[1]+Math.sin(a)*x+Math.cos(a)*y;}return q;}
    for(let i=0;i+2<b.n;i+=3){const A=pt(i),B=pt(i+1),C=pt(i+2),e1=sub(B,A),e2=sub(C,A),h=cross(dir,e2),det=dot(e1,h);if(Math.abs(det)<1e-8)continue;const s=sub(origin,A),u=dot(s,h)/det;if(u<0||u>1)continue;const q=cross(s,e1),v=dot(dir,q)/det;if(v<0||u+v>1)continue;const t=dot(e2,q)/det;if(t<=0||best&&t>=best.distanceMm)continue;const point=origin.map((v,j)=>v+t*dir[j]);const depth=dot(sub(point,pose.pos),f);if(depth<(pose.orthoHeight?0:100)||depth>(pose.orthoHeight?20000:20000))continue;best={id:b.id,group:b.walkGroup||null,pointMm:point,distanceMm:t,triangle:i/3};}
   }}finally{gl.bindBuffer(gl.ARRAY_BUFFER,old);}
   return best;
  }
  function inspectPixels(){if(!active)throw Error('Inspection camera is not active');draw();const data=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,data);if(gl.getError()!==0)throw Error('Pixel readback failed');const scan=(axis,fixed)=>{let ranges=[],start=-1,N=axis==='x'?canvas.width:canvas.height;for(let i=0;i<N;i++){const x=axis==='x'?i:fixed,y=axis==='x'?fixed:i,j=4*(y*canvas.width+x),dark=Math.max(data[j],data[j+1],data[j+2])<110;if(dark&&start<0)start=i;if(!dark&&start>=0){ranges.push([start,i-1]);start=-1;}}return ranges.filter(q=>q[1]-q[0]<10).map(q=>(q[0]+q[1])/2);};return {width:canvas.width,height:canvas.height,lines:{hs:scan('x',Math.round(canvas.height*.52)),vs:scan('y',Math.round(canvas.width*.52))}};}
  function captureFrame({reuseRenderedFrame=false}={}){if(!active)throw Error('Inspection camera is not active');if(!reuseRenderedFrame)draw();const W=canvas.width,H=canvas.height,raw=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,raw);if(gl.getError()!==0)throw Error('Frame readback failed');const image=doc.createElement('canvas');image.width=W;image.height=H;const ctx=image.getContext('2d'),data=ctx.createImageData(W,H);for(let y=0;y<H;y++)data.data.set(raw.subarray((H-1-y)*W*4,(H-y)*W*4),y*W*4);ctx.putImageData(data,0,0);return {png:image.toDataURL('image/png'),width:W,height:H,pose:{...pose,pos:[...pose.pos]}};}
  return {get active(){return active},request,stop,inspect,inspectDoor,inspectMeshes,inspectPixels,pickPixel,captureFrame};
 }
 const api={mount,navigation,movementDelta,entrance,axes,pointer,layout,surfaceGroup,doorsFromRecords,doorEnd,pickDoor,furnitureCollision,markArchiveUpload,captureUpload,bathroomDoor,splitDoorMesh,measurementIndex,measurementCamera,measurementPick};if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.HomeTwinWalk=api;
})(typeof window!=='undefined'?window:globalThis);
