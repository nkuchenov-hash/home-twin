import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const win={};new Function('window',read('working-model.js'))(win);
const db=JSON.parse(read('apartment-db.json')),view={};win.HomeTwinWorking.openDatabase(view,db);
const p=view.working.architectural_plan,r=db.records;
assert.equal(p.source,'canonical_runtime_geometry');
assert.equal(p.wall_sections.length,r.walls.length+r.uncertain_walls.length);
assert.equal(p.openings.length,r.windows.length+7);
assert.equal(new Set(p.room_dimensions.map(d=>d.room_id)).size,r.rooms.length);
assert.ok(p.room_dimensions.length>=r.rooms.length*2);
assert.equal(p.room_dimensions.filter(d=>d.room_id===4).length,3);
const kitchen=r.kitchen_east_wall_audit;assert.ok(kitchen&&kitchen.section_thickness_mm>0);
const east=r.walls.find(w=>w.id==='wall-section-2').rings.flat();assert.ok(east.some(v=>Math.abs(v[1]-kitchen.junction_y_mm)<.01&&Math.abs(v[0]-kitchen.inside_plane_mm)<.01));
for(const d of p.room_dimensions)assert.ok(Math.abs(Math.hypot(d.a[0]-d.b[0],d.a[1]-d.b[1])-d.length_mm)<.02);
assert.ok(p.wall_boundary.length>0&&p.wall_boundary.every(e=>[...e.a,...e.b].every(Number.isFinite)));
for(const w of r.windows.filter(w=>w.working_section)){
 const q=w.working_section,axis=q.axis;
 assert.ok(w.frame_line.every(v=>Math.abs(v[axis]-(q.frame_inside_plane_mm+q.frame_outside_plane_mm)/2)<.01));
 assert.ok(w.frame_profile_polygon.every(v=>v[axis]>=Math.min(q.frame_inside_plane_mm,q.frame_outside_plane_mm)-.01&&v[axis]<=Math.max(q.frame_inside_plane_mm,q.frame_outside_plane_mm)+.01));
}
const loader=read('office-update-loader.js');
assert.ok(loader.includes('canonical-wall-boundary')&&loader.includes('architectural_plan?.room_dimensions'));
console.log('Canonical architectural plan: unioned wall boundaries, window frame locations, seven doors, all room dimensions passed');
