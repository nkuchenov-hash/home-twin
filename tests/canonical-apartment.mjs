// Home Twin — canonical apartment geometry regression. All views use apartment-db.json.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const src = read('working-model.js');
const win = {};
new Function('window', src)(win);
const engine = win.HomeTwinWorking;
assert.ok(engine?.openDatabase, 'Missing canonical geometry engine');
const db = JSON.parse(read('apartment-db.json'));
assert.equal(db.schema, 'home-twin-apartment');
assert.equal(db.unit, 'mm');
assert.equal(db.version, 1);
const result = {};
engine.openDatabase(result, db);
const r = db.records;
assert.equal(r.rooms.length, 9);
assert.equal(new Set(r.rooms.map(room => room.id)).size, r.rooms.length);
assert.equal(new Set(r.photo_objects.map(item => item.id)).size, r.photo_objects.length);
assert.equal(r.inventory.items.length, r.objects.length + r.photo_objects.length);
const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const orient = (a,b,c) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function crossing(a,b,c,d) {
 const o=[orient(a,b,c),orient(a,b,d),orient(c,d,a),orient(c,d,b)];
 return ((o[0]>1e-4&&o[1]<-1e-4)||(o[0]<-1e-4&&o[1]>1e-4))&&((o[2]>1e-4&&o[3]<-1e-4)||(o[2]<-1e-4&&o[3]>1e-4));
}
function polygonArea(poly) {
 const points=poly.slice(0,-1);
 return Math.abs(points.reduce((sum,p,i)=>{
  const q=points[(i+1)%points.length];
  return sum+p[0]*q[1]-q[0]*p[1];
 },0))/2;
}
for(const room of r.rooms) {
 const floor=r.floors.find(q=>q.id===room.geometry?.floor_id);
 assert.ok(floor?.rings?.[0]?.length>=4,'Missing room floor: '+room.name);
 const poly=floor.rings[0];
 assert.ok(distance(poly[0],poly.at(-1))<.1,'Open floor perimeter: '+room.name);
 for(let i=0;i<poly.length-1;i++) {
  assert.ok(distance(poly[i],poly[i+1])>.1,'Zero-length floor edge: '+room.name);
  for(let j=i+2;j<poly.length-1;j++){
   if(i===0&&j===poly.length-2)continue;
   assert.ok(!crossing(poly[i],poly[i+1],poly[j],poly[j+1]),'Self-intersecting floor: '+room.name);
  }
 }
 const calculated=polygonArea(poly)/1e6;
 assert.ok(Math.abs(calculated-room.geometry.area_m2)<.001,'Room area inconsistent: '+room.name);
}
const bath=r.rooms.find(x=>x.id===2);
const audit=r.bathroom_geometry_audit;
assert.ok(bath&&audit,'Bathroom audit missing');
assert.equal(audit.elevation_count,6);
assert.equal(audit.opening_count,2);
assert.ok(audit.checked_object_ids.includes(1),'Historic bath mesh missing');
for(const id of [1015,1016,1017,1018])assert.ok(audit.checked_object_ids.includes(id),'Bathroom fixture missing '+id);
assert.equal(audit.collision_candidates.length,0,'Fixture volume collisions');
assert.equal(audit.outside_footprint_candidates.length,0,'Fixture outside bathroom footprint');
assert.equal(audit.invalid_parts.length,0,'Invalid fixture dimensions');
assert.ok(audit.observations.some(o=>o.type==='toilet_adjacent_space'&&o.dimensions_mm==null),'Unmeasured toilet space must remain unmeasured');
assert.ok(r.architecture.some(a=>a.id==='wall-bathroom-corridor-shaft'&&a.triangles?.some(t=>Math.max(...t.map(p=>p[2]))-Math.min(...t.map(p=>p[2]))>1)),'Bathroom partition missing vertical faces');
assert.ok(result.working.surfaces.length>100,'Incomplete shared 3D surfaces');
const seenTriangles=new Set();
for(const face of result.working.surfaces){
 assert.equal(face.pts.length,3,'Renderer surface must be triangular');
 assert.ok(face.pts.every(p=>p.length===3&&p.every(Number.isFinite)),'Non-finite 3D coordinates');
 const key=face.kind+'|'+(face.color||[]).join(',')+'|'+face.pts.map(p=>p.map(x=>Math.round(x*1e5)).join(':')).sort().join(';');
 assert.ok(!seenTriangles.has(key),'Duplicated 3D render triangle');
 seenTriangles.add(key);
}

assert.ok(db.derived_dimensions.length>500,'Incomplete dimension registry');
function signature() {
 return JSON.stringify({walls:r.walls.length,architecture:r.architecture.length,elevations:r.elevations.length,photoObjects:r.photo_objects.length,segments:r.segments.length,measurements:r.measurements.length,inventory:r.inventory.items.length,derived:db.derived_dimensions.length,surfaces:result.working.surfaces.length});
}
const once=signature();
engine.openDatabase(result,db);
assert.equal(signature(),once,'Duplicate geometry generated on reload');
const loader=read('office-update-loader.js');
assert.ok(loader.includes("new URL('apartment-db.json'"),'Site not using current canonical apartment database');
console.log('PASS: 9 closed room outlines, dimensions, bathroom fixtures, elevations, 3D and idempotent reload');
