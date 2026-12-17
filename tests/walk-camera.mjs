import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {navigation,entrance,axes}=require('../walk-camera.js');
const records=JSON.parse(fs.readFileSync(new URL('../apartment-db.json',import.meta.url),'utf8')).records;
const nav=navigation(records),preset=entrance(records,nav);
assert.ok(preset&&nav.valid(...preset.pos.slice(0,2)));
const anchor=records.rooms.find(r=>r.id===3).measurement.upper_entrance_recess.design_candidate.anchor;
assert.equal(preset.pos[2]-anchor.world_z_floor,1600);
assert.ok(Math.abs(axes(preset.yaw,0).f[1]+1)<1e-8);
const p=preset.pos.slice();nav.move(p,0,-3000);
assert.ok(p[1]>anchor.world_y_back+100,'Camera must stop before entrance wall');
for(const room of records.rooms)assert.ok(nav.spawn(room.id),'No free spawn: '+room.name);
const step=150,s=preset.pos.map(v=>Math.round(v/step)),queue=[[s[0],s[1]]],seen=new Set([s[0]+','+s[1]]),cache=new Map();
const valid=(x,y)=>{const k=x+','+y;if(!cache.has(k))cache.set(k,nav.valid(x*step,y*step));return cache.get(k)};
for(let i=0;i<queue.length;i++){const [x,y]=queue[i];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=x+dx,b=y+dy,k=a+','+b;if(a<0||b<0||a>80||b>100||seen.has(k)||!valid(a,b))continue;seen.add(k);queue.push([a,b])}}
for(const room of records.rooms){const p=nav.spawn(room.id);assert.ok(queue.some(([x,y])=>Math.hypot(x*step-p[0],y*step-p[1])<250),'No route to '+room.name)}
console.log('First-person navigation: entrance pose, wall stop, all rooms reachable');

const {pointer,layout,surfaceGroup,doorsFromRecords,doorEnd,pickDoor}=require('../walk-camera.js');
const buffer={},program={},gl={FLOAT:5126,UNSIGNED_BYTE:5121,ARRAY_BUFFER_BINDING:1,CURRENT_PROGRAM:2,ACTIVE_ATTRIBUTES:3,vertexAttribPointer(){},getParameter:k=>k===1?buffer:program,getProgramParameter:()=>3,getActiveAttrib:(_,i)=>({name:['aPosition','aColor','aNormal'][i]}),getAttribLocation:(_,n)=>['aPosition','aColor','aNormal'].indexOf(n)};
pointer(gl,0,3,gl.FLOAT,false,28,0);pointer(gl,1,4,gl.UNSIGNED_BYTE,true,28,12);pointer(gl,2,3,gl.FLOAT,false,28,16);
const attrs=layout(gl,{buf:buffer,n:3},84);
assert.equal(attrs.c.offset,12,'Must use actual RGBA offset rather than normal bytes');
assert.equal(attrs.c.type,gl.UNSIGNED_BYTE);
assert.equal(attrs.p.stride,28);
const floatBuffer={},floatGL={...gl,getParameter:k=>k===1?floatBuffer:program};
pointer(floatGL,0,3,gl.FLOAT,false,36,0);pointer(floatGL,1,3,gl.FLOAT,false,36,24);
assert.equal(layout(floatGL,{buf:floatBuffer,n:3},108).c.offset,24);
assert.equal(layout(floatGL,{buf:floatBuffer,n:3},108).c.type,gl.FLOAT);
assert.equal(surfaceGroup({entity_id:'living-entry-detail-jamb-left',kind:'frame'}),'main');
assert.equal(surfaceGroup({entity_id:'living-entry-detail-glazing',kind:'glass'}),'door:living-entry');
assert.equal(surfaceGroup({entity_id:'office-photo-finish-door-hardware',kind:'finish'}),'door:office-detail-door:finish');
const doors=doorsFromRecords(records);assert.equal(doors.length,2);
for(const d of doors){const close=d.closed,open=d.opened;assert.ok(Math.hypot(...doorEnd(d).map((v,i)=>v-open[i]))<.01);d.angle=0;assert.ok(Math.hypot(...doorEnd(d).map((v,i)=>v-close[i]))<.01);d.angle=d.delta;assert.ok(pickDoor([d],[d.hinge[0],d.hinge[1]],0))}
console.log('First-person vertex layout and canonical door rotations passed');

const {furnitureCollision}=require('../walk-camera.js');
const syntheticFurniture={objects:[],photo_objects:[{id:7,plan_role:'furniture',parts:[[100,100,0,500,500,700,'#fff'],[1000,1000,2100,500,500,50,'#fff']]}]};
let shown=true;const obstacle=furnitureCollision(syntheticFurniture,()=>shown);
assert.ok(obstacle(300,300));assert.ok(!obstacle(1200,1200),'High shelves must not block walking');shown=false;assert.ok(!obstacle(300,300),'Hidden furniture must not block walking');
const occupied=furnitureCollision(records);const bed=records.photo_objects.find(o=>o.id===1001);const part=bed.parts.find(p=>p[5]>100);assert.ok(occupied(part[0]+part[3]/2,part[1]+part[4]/2));
console.log('Furniture collision and visibility checks passed');

const {bathroomDoor,splitDoorMesh}=require('../walk-camera.js');
const bathDoor=bathroomDoor(records);assert.ok(bathDoor&&bathDoor.length>600);
function boxTriangles(x,y,z,X,Y,Z){const p=[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z],[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],out=[];for(const f of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]])for(const i of [f[0],f[1],f[2],f[0],f[2],f[3]])out.push(p[i]);return out}
const [hx,hy]=bathDoor.hinge,W=bathDoor.length,H=bathDoor.height;
const leaf=boxTriangles(hx+5,hy-W+7,20,hx+45,hy-7,H-25);
const frame=boxTriangles(hx-8,hy+1,0,hx+145,hy+35,H+30);
const fakeMesh=leaf.concat(frame),raw=new Uint8Array(fakeMesh.length*16),dv=new DataView(raw.buffer);
fakeMesh.forEach((p,i)=>{p.forEach((v,j)=>dv.setFloat32(i*16+j*4,v,true));raw.set([150,100,60,255],i*16+12)});
const descriptor={b:{id:63,n:fakeMesh.length},p:{size:3,type:5126,stride:16,offset:0},raw};
const split=splitDoorMesh([descriptor],bathDoor);assert.ok(split,'Identify a separate leaf without moving the jamb');
assert.equal(split.leafTriangles,leaf.length/3);assert.equal(split.frameTriangles,frame.length/3);
assert.equal(splitDoorMesh([{...descriptor,b:{id:63,n:frame.length},raw:raw.slice(leaf.length*16)}],bathDoor),null,'No guessed door leaf when only the frame is available');

console.log('Bathroom door leaf/frame separation verified on synthetic archive buffer');

// Actual canonical bedroom leaf is closed at rest, while its photo-inferred swing is explicitly marked.
const bedroomDb=JSON.parse(fs.readFileSync(new URL('../apartment-db.json',import.meta.url),'utf8')),bedroomWindow={};new Function('window',fs.readFileSync(new URL('../working-model.js',import.meta.url),'utf8'))(bedroomWindow);bedroomWindow.HomeTwinWorking.openDatabase({},bedroomDb);const bedroom=doorsFromRecords(bedroomDb.records).find(d=>d.id==='bedroom-entry');assert.ok(bedroom);assert.equal(bedroom.angle,0);assert.equal(bedroom.baseAngle,0);assert.ok(Math.hypot(...doorEnd(bedroom).map((v,i)=>v-bedroom.closed[i]))<.01);bedroom.angle=bedroom.delta;assert.ok(Math.hypot(...doorEnd(bedroom).map((v,i)=>v-bedroom.opened[i]))<.01);assert.equal(surfaceGroup({entity_id:'bedroom-entry-detail-leaf-upper-glazing',kind:'glass'}),'door:bedroom-entry');

const kitchen=doorsFromRecords(bedroomDb.records).find(d=>d.id==='kitchen-entry');
const kitchenPlan=bedroomDb.records.plan_features.find(f=>f.entity_id==='kitchen-entry'&&f.kind==='door_opening_symbol');
assert.ok(kitchen,'The kitchen door on the drawing must be movable in 3D');
assert.deepEqual([kitchen.hinge,kitchen.closed,kitchen.opened],kitchenPlan.swing.points);
assert.equal(kitchen.baseAngle,0,'The canonical kitchen leaf is closed at rest');
assert.ok(kitchen.closed[0]<kitchen.hinge[0]&&kitchen.opened[1]>kitchen.hinge[1],
 'From the corridor the kitchen door must hinge on the right and open into the kitchen');
assert.equal(surfaceGroup({entity_id:'kitchen-entry-detail-leaf-upper-glazing',kind:'glass'}),'door:kitchen-entry');
assert.equal(surfaceGroup({entity_id:'kitchen-entry-shared-frame-jamb-left-edges',kind:'frame'}),'main');
kitchen.angle=kitchen.delta;
assert.ok(Math.hypot(...doorEnd(kitchen).map((v,i)=>v-kitchenPlan.swing.points[2][i]))<.01);
console.log('Kitchen door follows the owner-confirmed plan swing; the frame stays fixed');

 
// Hold either Shift to sprint without changing diagonal speed or collision handling.
const {movementDelta}=require('../walk-camera.js');
const speedKeys=new Set(['KeyW']);
const magnitude=(k,yaw=0)=>Math.hypot(...movementDelta(k,yaw,.04));
assert.ok(Math.abs(magnitude(speedKeys)-50)<1e-8);
speedKeys.add('ShiftLeft');
assert.ok(Math.abs(magnitude(speedKeys)-120)<1e-8);
speedKeys.add('ShiftRight');speedKeys.delete('ShiftLeft');
assert.ok(Math.abs(magnitude(speedKeys)-120)<1e-8);
speedKeys.add('KeyD');assert.ok(Math.abs(magnitude(speedKeys,1.3)-120)<1e-8);
speedKeys.delete('ShiftRight');assert.ok(Math.abs(magnitude(speedKeys)-50)<1e-8);
assert.deepEqual(movementDelta(new Set(['ShiftLeft']),0,.04),[0,0]);
const sprintPose=preset.pos.slice();for(let i=0;i<60;i++)nav.move(sprintPose,...movementDelta(new Set(['KeyW','ShiftLeft']),preset.yaw,.05));
assert.ok(nav.valid(...sprintPose.slice(0,2))&&sprintPose[1]>anchor.world_y_back+100,'Sprint must not tunnel through entrance wall');
console.log('Hold Shift sprint: both modifiers, release, normalized diagonal and wall collision');

// Tape snaps to true geometric features, not the triangles used to tessellate a plane.
const {measurementIndex,measurementCamera,measurementPick}=require('../walk-camera.js');
const rect=(x0,y0,x1,y1,z)=>[x0,y0,z,x1,y0,z,x1,y1,z,x0,y0,z,x1,y1,z,x0,y1,z];
const mesh=(positions,id=1,transform=p=>p)=>({index:measurementIndex(Float32Array.from(positions)),transform,id});
const cam=measurementCamera({pos:[0,0,1000],yaw:0,pitch:-Math.PI/2,fov:90,orthoHeight:1000},1000,1000);
const plane=mesh(rect(-100,-100,100,100,0));
function aim(p,offset=[0,0],meshes=[plane],camera=cam){const [x,y]=camera.project(p);return measurementPick(meshes,camera,x+offset[0],y+offset[1]);}
assert.equal(aim([0,0,0]).kind,'face','Coplanar mesh diagonal must not snap');
const edge=aim([0,-100,0],[4,2]);assert.equal(edge.kind,'edge');assert.ok(Math.abs(edge.pointMm[1]+100)<1e-7);
const corner=aim([-100,-100,0],[6,-4]);assert.equal(corner.kind,'vertex');assert.deepEqual(corner.pointMm,[-100,-100,0]);
const other=aim([100,-100,0],[-4,3]);assert.equal(other.kind,'vertex');assert.equal(Math.hypot(...other.pointMm.map((v,i)=>v-corner.pointMm[i])),200);
const front=mesh(rect(-200,-200,200,200,100),2);assert.equal(aim([-100,-100,0],[0,0],[plane,front]).mesh.id,2,'Occluded corners may not attract the pointer');
const moved=mesh(rect(-100,-100,100,100,0),3,p=>[p[0]+300,p[1],p[2]]);assert.deepEqual(aim([200,-100,0],[2,2],[moved]).pointMm,[200,-100,0]);
const perspective=measurementCamera({pos:[0,0,1000],yaw:0,pitch:-Math.PI/2,fov:90},1000,1000);
const slope=mesh([-200,-100,0,200,-100,500,200,100,500,-200,-100,0,200,100,500,-200,100,0]);
const expected=[0,-100,250],perspectiveHit=aim(expected,[1,0],[slope],perspective);assert.equal(perspectiveHit.kind,'edge');assert.ok(Math.abs(perspectiveHit.pointMm[1]+100)<1e-6&&Math.abs(perspectiveHit.pointMm[2]-250)<4);
console.log('Tape: corner priority, real edges, no triangle diagonal, occlusion, moving geometry, perspective/orthographic mm');
