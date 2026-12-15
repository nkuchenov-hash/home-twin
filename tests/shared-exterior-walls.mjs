import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const win={};new Function('window',read('working-model.js'))(win);
const load=()=>JSON.parse(read('apartment-db.json'));
const d=load(),baseline=load();delete baseline.records.exterior_wall_template;win.HomeTwinWorking.openDatabase({},baseline);
const out={};win.HomeTwinWorking.openDatabase(out,d);
const r=d.records,t=r.exterior_wall_template,near=(a,b)=>assert.ok(Math.abs(a-b)<.01);
for(const s of t.windows){const w=r.windows.find(w=>w.id===s.id),q=w.working_section;
 const run=t.facade_runs?.find(f=>f.window_ids.includes(s.id));
 const expectedDepth=run?Math.abs(r.rooms.find(a=>a.id===run.reference_room_id).working.exterior[run.reference_plane]-s.inside):t.default_internal_reveal_mm+t.frame_depth_mm+t.external_reveal_mm;
 near(Math.abs(q.frame_inside_plane_mm-q.inside_plane_mm),expectedDepth-t.frame_depth_mm-t.external_reveal_mm);
 if(run){
  const office=r.rooms.find(a=>a.id===run.reference_room_id).working;
  near(q.outside_plane_mm,office.exterior[run.reference_plane]);
  near(q.inside_plane_mm,office.anchor[0]);
  near(w.depth,office.exterior.left_thickness_mm);
  const floor=r.floors.find(f=>f.id===r.rooms.find(a=>a.id===s.room).geometry.floor_id);
  near(Math.min(...floor.rings.flat().map(p=>p[0])),office.anchor[0]);
 }
 near(Math.abs(q.frame_outside_plane_mm-q.frame_inside_plane_mm),t.frame_depth_mm);
 near(Math.abs(q.outside_plane_mm-q.frame_outside_plane_mm),t.external_reveal_mm);
 near(w.depth,expectedDepth);
 const glass=r.architecture.find(a=>a.id===s.prefix+'-glazing');assert.ok(glass);
 assert.ok(glass.triangles.flat().every(p=>Math.abs(p[s.axis]-(q.frame_inside_plane_mm+q.frame_outside_plane_mm)/2)<.01));
 assert.ok(out.working.surfaces.some(a=>a.entity_id===s.prefix+'-sill'));
 assert.ok(r.walls.some(a=>a.id==='shared-exterior-'+s.id+'-pier-0'));
 assert.equal(q.actual_wall_thickness_mm,null);
}
assert.deepEqual(r.windows.filter(w=>[3439242,3439253].includes(w.id)),baseline.records.windows.filter(w=>[3439242,3439253].includes(w.id)));
assert.deepEqual(r.floors.map(f=>[f.id,f.rings]),baseline.records.floors.map(f=>[f.id,f.rings]));
 // The common source face and the floor must match at full precision, not
 // merely be within the 0.01 mm comparison threshold used by older tests.
 {
  const bed=r.rooms.find(q=>q.id===1),floor=r.floors.find(q=>q.id===bed.geometry.floor_id);
  const x=r.architecture.find(q=>q.id==='face-3434520').triangles[0][0][0];
  assert.equal(Math.min(...floor.rings.flat().map(p=>p[0])),x);
  assert.equal(r.windows.find(q=>q.id===3435302).working_section.inside_plane_mm,x);
  assert.ok(!r.wall_floor_intersection_audit.find(q=>q.room_id===1).section_overlaps.some(q=>q.wall_id.startsWith('shared-exterior-3435302-pier-')),'Bedroom west masonry enters clear floor');
 }

// All six external window sections share the same structural thickness.
const office=r.rooms.find(q=>q.id===4),T=office.working.exterior.left_thickness_mm;
near(office.working.exterior.end_thickness_mm,T);
near(t.common_wall_thickness_mm,T);
for(const id of [...t.reference_window_ids,...t.windows.map(q=>q.id)]){
 const w=r.windows.find(q=>q.id===id);
 near(w.wall_normal_thickness_mm??w.depth,T);
 near(w.section.internal_reveal_mm+w.section.frame_depth_mm+w.section.external_reveal_mm,T);
}
near(office.measurement.end_window.section.internal_reveal_mm,office.measurement.end_window.inner_wall_to_frame_mm);
near(office.measurement.side_window.section.internal_reveal_mm,office.measurement.side_window.reveal_mm);
const sill=r.photo_objects.find(o=>o.id===1022);assert.equal(sill.window_sill.actual_dimensions_mm,null);near(sill.parts[0][3]+.1,t.default_sill_projection_mm);
assert.deepEqual(r.bathroom_geometry_audit.collision_candidates,[]);assert.deepEqual(r.bathroom_geometry_audit.outside_footprint_candidates,[]);
const facade=r.rooms.find(a=>a.id===4).working.exterior.outer_left_x_mm;
for(const id of ['west-bedroom-bath','west-bath-office']){
 const wall=r.walls.find(a=>a.id==='shared-exterior-'+id);
 near(wall.rings[0][0][0],facade);near(wall.rings[0][1][0],facade);
 const skin=r.architecture.find(a=>a.id==='shared-exterior-'+id+'-skin');
 for(const p of skin.triangles.slice(0,2).flat())near(p[0],facade);
}
for(const id of [3435302,3434296]){
 const skin=r.architecture.find(a=>a.id==='shared-exterior-'+id+'-outer');
 for(const p of skin.triangles.flat())near(p[0],facade);
}
const snap=JSON.stringify(r.windows.filter(w=>w.working_section));win.HomeTwinWorking.openDatabase({},d);assert.equal(JSON.stringify(r.windows.filter(w=>w.working_section)),snap);
console.log('Shared exterior walls, 4 non-office windows, floor and balcony invariance passed');
