import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const win={};new Function('window',read('working-model.js'))(win);
const db=JSON.parse(read('apartment-db.json')),view={};win.HomeTwinWorking.openDatabase(view,db);
const r=db.records;
// K03 photo atlas: real source bytes, exact material scope and geometry-driven UV.
{
 const f=r.floor_finishes.find(q=>q.id==='kitchen-checkerboard-floor'),m=f.photo_texture;
 const {createHash}=await import('node:crypto');
 const uri=read(f.texture_asset).trim();assert.ok(uri.startsWith('data:image/jpeg;base64,'));
 assert.equal(createHash('sha256').update(Buffer.from(uri.split(',')[1],'base64')).digest('hex'),m.decoded_jpeg_sha256);
 assert.deepEqual(m.atlas_size_px,[128,256]);assert.deepEqual(m.source_refs,['K-material-05','K-material-06']);assert.equal(m.field_verified,false);
 const walkWin={};new Function('window',read('walk-camera.js'))(walkWin);const group=walkWin.HomeTwinWalk.surfaceGroup;
 const tiles=view.working.surfaces.filter(q=>q.material_id===f.id);assert.ok(tiles.length);
 assert.deepEqual(new Set(tiles.map(group)),new Set(['kitchen-tile-black','kitchen-tile-white','kitchen-tile-joints']));
 assert.ok(view.working.surfaces.filter(q=>q.material_id!==f.id).every(q=>!group(q).startsWith('kitchen-tile-')));
 console.log('Kitchen photo atlas: verified source bytes, canonical material grouping, measured UV grid and joint exclusion');
}
const f=r.floor_finishes.find(q=>q.id==='kitchen-checkerboard-floor');
assert.deepEqual(f.runtime_texture_grid.grid_mm.slice(2),[318,318]);assert.equal(f.runtime_texture_grid.joint_mm,3);
function windowJointOffset(d){
 const q=d.records.floor_finishes.find(x=>x.id===f.id),floor=d.records.floors.find(x=>x.id===3440128);
 const Y=Math.max(...floor.rings.flat().map(p=>p[1])),[,oy,,pitch]=q.runtime_texture_grid.grid_mm;
 return Y-d.records.baseboard_standard.kitchen.actual_projection_mm-(oy+Math.floor((Y-oy)/pitch)*pitch);
}
assert.equal(f.actual_origin_xy_mm,null);assert.equal(f.layout_verified,false);assert.equal(f.runtime_texture_grid.field_verified,false);
assert.equal(f.working_window_wall_joint.status,'photo_projective_estimate_not_owner_measurement');
assert.ok(Math.abs(windowJointOffset(db)-76)<1e-6,'Photo-estimated window joint anchor must affect the real grid');
const changed=JSON.parse(read('apartment-db.json')),v={};
changed.records.floor_finishes.find(q=>q.id===f.id).actual_dimensions_mm=[335,335];
changed.records.floor_finishes.find(q=>q.id===f.id).working_window_wall_joint.distance_from_baseboard_face_mm=90;
win.HomeTwinWorking.openDatabase(v,changed);
assert.deepEqual(changed.records.floor_finishes.find(q=>q.id===f.id).runtime_texture_grid.grid_mm.slice(2),[338,338]);
assert.ok(Math.abs(windowJointOffset(changed)-90)<1e-6,'Photo anchor and module mutation must independently propagate');
console.log('K03 provisional photo window-wall joint and module mutation PASS');
// Texture source must not modify the geometric mesh or the canonical drawing.
const fallback=JSON.parse(read('apartment-db.json')),v0={};
const f0=fallback.records.floor_finishes.find(q=>q.id===f.id);delete f0.texture_asset;delete f0.photo_texture;
win.HomeTwinWorking.openDatabase(v0,fallback);
assert.deepEqual(v0.working.surfaces,view.working.surfaces);
assert.deepEqual(v0.working.architectural_plan,view.working.architectural_plan);
assert.deepEqual(fallback.records.floors,r.floors);
console.log('K03 texture module mutation and unchanged physical geometry PASS');

 
// K07: the actual downsampled photo bytes are versioned separately from geometry.
{
 const s=db.records.kitchen_geometry_audit.cabinet_reconstruction,m=s.worktop_reconstruction.material;
 const {createHash}=await import('node:crypto'),uri=read(m.texture_asset).trim();
 assert.ok(uri.startsWith('data:image/jpeg;base64,'));
 const bytes=Buffer.from(uri.split(',')[1],'base64');
 assert.equal(createHash('sha256').update(bytes).digest('hex'),m.texture_decoded_jpeg_sha256);
 assert.deepEqual(m.texture_resolution_px,[128,410]);
 assert.equal(m.texture_parent_sha256,m.source_candidate_sha256);
 assert.equal(m.physical_repeat_mm,null);
 assert.equal(s.runtime_audit.worktop_datums.worktop_texture_grid.physical_scale_verified,false);
 console.log('K07 actual photo-albedo asset bytes, provenance and uncalibrated scale PASS');
}
