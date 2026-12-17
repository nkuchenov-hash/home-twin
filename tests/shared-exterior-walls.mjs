import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const win={};new Function('window',read('working-model.js'))(win);
const load=()=>JSON.parse(read('apartment-db.json'));
const d=load(),baseline=load();delete baseline.records.exterior_wall_template;win.HomeTwinWorking.openDatabase({},baseline);
const out={};win.HomeTwinWorking.openDatabase(out,d);
const baselineDatum=baseline.records.bedroom_window_datum_audit,liveDatum=d.records.bedroom_window_datum_audit;
assert.equal(baselineDatum.datum_status,'unavailable_without_exterior_wall_template');
assert.equal(baselineDatum.actual_mm,null);assert.equal(baselineDatum.residual_mm,null);
assert.equal(baselineDatum.field_verified,false);
assert.equal(liveDatum.datum_status,'relative_owner_observation_absolute_world_anchors_unverified');
assert.equal(liveDatum.observed_mm,baselineDatum.observed_mm);
assert.ok(Number.isFinite(liveDatum.actual_mm)&&Number.isFinite(liveDatum.residual_mm));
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
 if(s.sill_object_id){
  const sill=r.photo_objects.find(o=>o.id===s.sill_object_id&&o.room===s.room);
  assert.ok(sill&&sill.window_sill?.continuous_wooden_solid,'Missing canonical continuous wood sill');
  assert.equal(sill.window_sill.parent_window_id,s.id);
  assert.equal(sill.window_sill.actual_dimensions_mm,null);
  assert.ok(!r.architecture.some(a=>a.id===s.prefix+'-sill'&&!a.render_suppressed_by),'Independent duplicate architecture sill');
  assert.ok(!out.working.surfaces.some(a=>a.entity_id===s.prefix+'-sill'),'Duplicate rendered architecture sill');
  const rendered=out.photo_layer.objects.find(o=>o.id===s.sill_object_id&&o.room===s.room);
  assert.ok(rendered&&!rendered.render_suppressed_by,'Wood sill omitted from active 3D object layer');
  assert.deepEqual(rendered.parts,sill.parts);
  assert.equal(sill.parts.length,2);
  const [front,reveal]=sill.parts,lo=Math.min(...w.rings.flat().map(p=>p[1])),hi=Math.max(...w.rings.flat().map(p=>p[1]));
  near(front[0],q.inside_plane_mm);near(front[3],t.default_sill_projection_mm);
  near(reveal[0],q.frame_inside_plane_mm);near(reveal[0]+reveal[3],front[0]);
  near(reveal[1],lo);near(reveal[1]+reveal[4],hi);
  assert.ok(front[1]<=lo&&front[1]+front[4]>=hi);
  near(front[2],reveal[2]);near(front[5],reveal[5]);assert.equal(front[6],reveal[6]);
  const polyArea=sill.plan_rings.reduce((n,ring)=>n+Math.abs(ring.reduce((a,p,i)=>{const v=ring[(i+1)%ring.length];return a+p[0]*v[1]-p[1]*v[0];},0))/2,0);
  near(polyArea,front[3]*front[4]+reveal[3]*reveal[4]);
 }else assert.ok(out.working.surfaces.some(a=>a.entity_id===s.prefix+'-sill'),'Missing common architectural sill');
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
const sill=r.photo_objects.find(o=>o.id===1022);assert.equal(sill.window_sill.actual_dimensions_mm,null);near(sill.parts[0][3],t.default_sill_projection_mm);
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
// Bedroom facade must use the final physical ceiling on first open, not
// a cached derived ceiling on the second open. The end return is clipped
// to the actual existing end face rather than extended as hidden masonry.
const bedroomFacadeIds=[3435245,3435302].flatMap(id=>['outer','wall-caps'].map(k=>'shared-exterior-'+id+'-'+k)).concat('shared-exterior-3435245-end-return');
const facadeSnapshot=r=>({
 surfaces:r.architecture.filter(q=>bedroomFacadeIds.includes(q.id)).map(q=>[q.id,q.triangles]),
 piers:r.walls.filter(q=>/^shared-exterior-(3435245|3435302)-pier-/.test(q.id)).map(q=>[q.id,q.rings,q.vertical_range_mm])
});
const verifyBedroomFacade=r=>{
 const Z=r.rooms.find(q=>q.id===1).geometry.ceiling.world_z_mm;
 for(const id of bedroomFacadeIds){
  const q=r.architecture.find(q=>q.id===id);assert.ok(q?.triangles.length,id);
  const target=id.endsWith('end-return')?Math.min(Z,Math.max(...r.architecture.find(q=>q.id==='face-3435997').triangles.flat().map(p=>p[2]))):Z;
  near(Math.max(...q.triangles.flat().map(p=>p[2])),target);
 }
 for(const p of facadeSnapshot(r).piers)near(p[2][1],Z);
};
verifyBedroomFacade(r);
const initialFacade=JSON.stringify(facadeSnapshot(r));
const snap=JSON.stringify(r.windows.filter(w=>w.working_section));win.HomeTwinWorking.openDatabase({},d);assert.equal(JSON.stringify(r.windows.filter(w=>w.working_section)),snap);
verifyBedroomFacade(r);assert.equal(JSON.stringify(facadeSnapshot(r)),initialFacade,'Bedroom facade changes on reopen');
console.log('Shared exterior walls, 4 non-office windows, floor and balcony invariance passed');

// BR-Q01c/d: both measured distances drive the actual opening and all projections.
{
 const o=load(),v={};win.HomeTwinWorking.openDatabase(v,o);const r=o.records,g=o.survey.photo_surveys.find(q=>q.feature_id==='bedroom-photo-survey-2026-12-16').geometry_verification;
 const check=(r,g)=>{const a=r.bedroom_window_datum_audit.end_wall_chain,w=r.windows.find(q=>q.id===3435245),s=r.exterior_wall_template.windows.find(q=>q.id===3435245),p=r.architecture.find(q=>q.id==='shared-exterior-3435245-reveals').triangles.flat();
  const lo=Math.min(...p.map(v=>v[0])),hi=Math.max(...p.map(v=>v[0]));
  near(a.working_segments_mm[0],g.window_corner_observation.distance_mm);near(hi-lo,g.end_window_chain_observation.opening_width_mm);near(w.width,hi-lo);near(s.lo,lo);near(s.hi,hi);near(Math.min(...w.rings.flat().map(v=>v[0])),lo);near(Math.max(...w.rings.flat().map(v=>v[0])),hi);
  for(const id of ['8','42','51','59','85','86','87']){const e=r.elevations.find(q=>q.id===id);assert.equal(e.geometry.source_status,'derived_from_canonical_3d_face_projection');const h=e.geometry.rings[0].find(r=>r.length===5);assert.ok(h,'window hole '+id);near(Math.max(...h.map(v=>v[0]))-Math.min(...h.map(v=>v[0])),hi-lo);}
  assert.ok(r.wall_floor_intersection_audit.every(q=>q.section_overlaps.length===0));
 };
 check(r,g);const snap=JSON.stringify([r.windows,r.elevations,v.working.surfaces,v.working.architectural_plan]);win.HomeTwinWorking.openDatabase(v,o);assert.equal(JSON.stringify([r.windows,r.elevations,v.working.surfaces,v.working.architectural_plan]),snap);
 const m=load(),mg=m.survey.photo_surveys.find(q=>q.feature_id==='bedroom-photo-survey-2026-12-16').geometry_verification;mg.end_window_chain_observation.opening_width_mm+=10;win.HomeTwinWorking.openDatabase({},m);check(m.records,mg);
}
