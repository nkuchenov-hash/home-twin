// Home Twin — canonical apartment geometry regression. All views use apartment-db.json.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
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
assert.equal(new Set(db.records.architecture.map(a=>a.id)).size,db.records.architecture.length,'Canonical architecture contains duplicate surface IDs');
const result = {};
const geometry=engine.openDatabase(result, db);
const r = db.records;
// SH-14: use the existing photo-derived wood raster on the two laundry parts, not a second model.
{
 const o=r.photo_objects.find(q=>q.id===16003),g=o.wood_texture_grid,m=r.rooms.find(q=>q.id===6).measurement.furniture_observations.countertop.working_reconstruction.material;
 const [top,panel]=o.parts;
 assert.equal(g.id,m.texture_id);
 assert.deepEqual(g.grid_mm,[top[0],top[1],...m.working_repeat_mm]);
 assert.deepEqual(g.joint_mm,[panel[2],top[2]+top[5],top[3],top[2]]);
 assert.equal(g.top_grain_axis,'world_x');assert.equal(g.end_grain_axis,'world_z');
 assert.equal(g.physical_scale_verified,false);assert.equal(g.field_verified,false);
 const again=JSON.parse(JSON.stringify(db));engine.openDatabase({},again);
 assert.deepEqual(again.records.photo_objects.find(q=>q.id===16003).wood_texture_grid,g);
 assert.ok(read('office-update-loader.js').includes("Number(b.id)===16003?'shower-laundry-photo'"));
 assert.ok(read('walk-camera.js').includes("Number(b.id)===16003?'shower-laundry-photo'"));
}

// SH-Q08: preserve the owner's corrected height and separate the laundry cabinet from the white vanity.
{
 const o=r.rooms.find(q=>q.id===6).measurement.furniture_observations;
 assert.equal(o.id,'SH-Q08');
 assert.deepEqual(o.raw_mm_as_entered,{A:1370,B:460,C:27,D:80,E:460,F:870,G:365});
 assert.equal(o.owner_corrected_mm.D,800);
 assert.deepEqual([o.countertop.width_mm,o.countertop.depth_mm,o.countertop.thickness_mm,o.countertop.top_height_mm],[1370,460,27,800]);
 assert.equal(o.countertop.top_height_mm-o.countertop.thickness_mm,773);
 assert.equal(o.countertop.object_reference,82,'Owner confirmed the countertop under both vessel sinks');
 assert.deepEqual([o.laundry_cabinet.width_mm,o.laundry_cabinet.body_height_mm,o.laundry_cabinet.depth_mm],[460,870,365]);
 assert.equal(o.laundry_cabinet.observed_feature_ref,'shower-laundry-observed');
 assert.equal(o.white_vanity.working_id,16001);
 assert.equal(o.white_vanity.actual_dimensions_mm,null,'Laundry measurements must not resize white vanity');
 assert.equal(o.door_followup_status,'owner_no_additional_information_do_not_request');
}



 // SH-13: independent access panels and their shared rendering geometry.
 {
  const a=r.shower_access_photo_audit,items=a.panels.map(p=>r.photo_objects.find(q=>q.id===p.id));
  assert.deepEqual(items.map(q=>q.id),[16005,16006]);
  assert.equal(a.concealed_opening_geometry_mm,null);assert.equal(a.concealed_communications_mm,null);
  assert.ok(items.every(q=>q.room===6&&q.field_verified===false&&q.actual_dimensions_mm===null&&q.actual_coordinates_mm===null&&q.plan_role==='overhead'&&!engine.isHideableFurniture(q)));
  const wall=r.architecture.find(q=>q.id===a.wall_face_id).triangles[0][0][1];
  for(const [i,o] of items.entries()){
   assert.equal(o.preview_bounds[1][1],wall);
   const slats=o.parts.filter(q=>q[7]?.shape==='louver_slat');
   assert.equal(slats.length,a.panels[i].slat_count);
   assert.ok(slats.every(q=>q[5]<a.panels[i].blade_pitch_mm&&q[1]+q[4]<=wall+1e-6&&q[7].angle_deg<0));
   assert.ok(result.photo_layer.objects.some(q=>q.id===o.id));
   assert.equal(r.inventory.items.filter(q=>q.source==='photo'&&q.source_id===o.id).length,1);
   const e=r.elevations.find(q=>q.id==='shower-elevation-laundry'),d=e.geometry.object_details.find(q=>q.id===o.id);
   assert.equal(d.rings.length,o.parts.length);assert.equal(d.facade_parts.length,o.parts.length);
  }
  assert.ok(items[1].preview_bounds[1][2]<items[0].preview_bounds[0][2]);
  const again=JSON.parse(JSON.stringify(db));engine.openDatabase({},again);
  assert.deepEqual(again.records.photo_objects.filter(q=>[16005,16006].includes(q.id)),items);
  const changed=JSON.parse(read('apartment-db.json')),p=changed.survey.photo_surveys.find(q=>q.feature_id==='shower-photo-survey-2026-12-16').observed_features.find(q=>q.id==='shower-access-observed').working_access_profile;
  p.panels[0].working_width_mm+=10;engine.openDatabase({},changed);
  const modified=changed.records.photo_objects.find(q=>q.id===16005);
  assert.ok(Math.abs(modified.preview_bounds[0][0]-items[0].preview_bounds[0][0]+10)<1e-6);
  assert.deepEqual(changed.records.photo_objects.find(q=>q.id===16006),items[1]);
  const source=read('office-update-loader.js'),start=source.indexOf('const partVertices=(q,o)=>'),end=source.indexOf(';for(const o of ph.objects)',start);
  assert.ok(start>=0&&end>start);
  const render=new Function('rgb','rounded',source.slice(start,end)+';return partVertices;')(()=>[255,255,255,255],()=>[]);
  for(const o of items)for(const q of o.parts.filter(q=>q[7]?.shape==='louver_slat')){
   const vertices=render(q,o);assert.equal(vertices.length,36);
   assert.ok(vertices.every(v=>v.slice(0,3).every((a,j)=>a>=q[j]-1e-6&&a<=q[j]+q[j+3]+1e-6)));
  }
 }


// SH-13: four distinct photo-observed hooks, no reflected duplicates.
{
 const ids=[16007,16008,16009,16010],a=r.shower_hooks_photo_audit,items=ids.map(id=>r.photo_objects.find(q=>q.id===id));
 assert.equal(a.hooks.length,4);assert.equal(a.existing_paper_holder_archive_id,80);
 assert.ok(items.every(q=>q.room===6&&!q.field_verified&&q.actual_dimensions_mm===null&&q.actual_coordinates_mm===null&&q.parts.length===3&&q.parts.every(p=>p[7].shape==='cylinder')&&!engine.isHideableFurniture(q)));
 for(const o of items){assert.ok(result.photo_layer.objects.some(q=>q.id===o.id));assert.equal(r.inventory.items.filter(q=>q.source==='photo'&&q.source_id===o.id).length,1);assert.ok(r.elevations.some(e=>e.geometry?.object_details?.some(q=>q.id===o.id&&q.rings.length===3)));}
 const again=JSON.parse(JSON.stringify(db));engine.openDatabase({},again);assert.deepEqual(again.records.photo_objects.filter(q=>ids.includes(q.id)),items);
 const source=read('office-update-loader.js'),start=source.indexOf('const partVertices=(q,o)=>'),end=source.indexOf(';for(const o of ph.objects)',start);
 const render=new Function('rgb','rounded',source.slice(start,end)+';return partVertices;')(()=>[255,255,255,255],()=>[]);
 for(const o of items)for(const q of o.parts){const v=render(q,o);assert.ok(v.length>0&&v.every(p=>p.slice(0,3).every((a,j)=>a>=q[j]-1e-6&&a<=q[j]+q[j+3]+1e-6)));}
}



 // SH-13: two observed striped towels, attached to distinct existing hooks; no mirror duplicates.
 {
  const a=r.shower_towels_photo_audit,ids=[16012,16013];
  assert.deepEqual(a.towels.map(t=>[t.id,t.hook_id]),[[16012,16009],[16013,16010]]);
  for(const t of a.towels){
   const o=r.photo_objects.find(q=>q.id===t.id),v=engine.smoothUpholsteryVertices(o.parts[0],[239,183,35,255]);
   assert.ok(!o.field_verified&&o.actual_dimensions_mm===null&&o.actual_coordinates_mm===null);
   assert.ok(v.length>10000&&v.length%3===0);
   assert.ok(v.every(p=>p.slice(0,6).every(Number.isFinite)&&p.slice(0,3).every((x,j)=>x>=o.preview_bounds[0][j]-1e-6&&x<=o.preview_bounds[1][j]+1e-6)));
   assert.equal(new Set(v.map(p=>p[6].join(','))).size,2);
   assert.equal(engine.drawingProjectionRole(o,'plan'),null);assert.equal(engine.drawingProjectionRole(o,'elevation'),null);
   assert.ok(result.photo_layer.objects.some(q=>q.id===t.id));assert.equal(r.inventory.items.filter(q=>q.source==='photo'&&q.source_id===t.id).length,1);
   const edges=new Map();
   for(let i=0;i<v.length;i+=3)for(let j=0;j<3;j++){
    const p=v[i+j].slice(0,3).join(','),q=v[i+(j+1)%3].slice(0,3).join(','),k=p<q?p+'|'+q:q+'|'+p,e=edges.get(k)||[0,0];
    e[0]++;e[1]+=p<q?1:-1;edges.set(k,e);
   }
   assert.ok([...edges.values()].every(e=>e[0]===2&&e[1]===0),'SH-13 towel closed oriented surface');
  }
  const again=JSON.parse(JSON.stringify(db));engine.openDatabase({},again);
  assert.deepEqual(again.records.shower_towels_photo_audit,a);
  assert.deepEqual(again.records.photo_objects.filter(q=>ids.includes(q.id)),r.photo_objects.filter(q=>ids.includes(q.id)));
 }


 // SH-13: movable photo-observed toiletries are support-derived, not architectural dimensions.
 {
  const a=r.shower_toiletries_photo_audit,ids=Array.from({length:20},(_,i)=>16014+i);
  assert.deepEqual(a.items.map(t=>t.id),ids);
  const overlap=(a,b)=>[0,1,2].every(j=>Math.min(a[1][j],b[1][j])-Math.max(a[0][j],b[0][j])>1e-6);
  for(const t of a.items){
   const o=r.photo_objects.find(q=>q.id===t.id);
   assert.ok(!o.field_verified&&o.actual_dimensions_mm===null&&o.actual_coordinates_mm===null);
   assert.equal(o.preview_bounds[0][2],t.support_z_mm);
   assert.equal(engine.drawingProjectionRole(o,'plan'),null);assert.equal(engine.drawingProjectionRole(o,'elevation'),null);
   assert.ok(result.photo_layer.objects.some(q=>q.id===t.id));assert.equal(r.inventory.items.filter(q=>q.source==='photo'&&q.source_id===t.id).length,1);
   assert.ok(a.items.every(q=>q.id===t.id||!overlap(q.bounds_mm,t.bounds_mm)));
   assert.ok(r.photo_objects.filter(q=>q.room===6&&!ids.includes(q.id)).every(q=>!overlap(q.preview_bounds,t.bounds_mm)));
   assert.ok(r.objects.filter(q=>[4,5,6,77,83,84].includes(q.id)).every(q=>!overlap([q.min,q.max],t.bounds_mm)));
  }
  const again=JSON.parse(JSON.stringify(db));engine.openDatabase({},again);assert.deepEqual(again.records.shower_toiletries_photo_audit,a);
 }

// SH-13: movable wood mat remains visual-only and floor-supported.
{
 const a=r.shower_mat_photo_audit,o=r.photo_objects.find(q=>q.id===a?.object_id),c=r.objects.find(q=>q.id===3),v=r.photo_objects.find(q=>q.id===16002);
 assert.ok(o&&o.id===16011&&!o.field_verified&&o.actual_dimensions_mm===null&&o.actual_coordinates_mm===null);
 assert.equal(a.slat_count,18);assert.equal(a.support_count,12);assert.equal(o.parts.length,30);
 assert.ok(o.preview_bounds[1][0]<c.min[0]&&o.preview_bounds[0][1]>v.preview_bounds[1][1]);
 assert.equal(o.preview_bounds[0][2],r.shower_vanity_worktop_audit.floor_z_mm);
 assert.equal(engine.drawingProjectionRole(o,'plan'),null);assert.equal(engine.drawingProjectionRole(o,'elevation'),null);
 assert.ok(result.photo_layer.objects.some(q=>q.id===o.id));assert.equal(r.inventory.items.filter(q=>q.source==='photo'&&q.source_id===o.id).length,1);
 const intersect=(p,q)=>[0,1,2].every(j=>Math.min(p[j]+p[j+3],q[j]+q[j+3])-Math.max(p[j],q[j])>1e-6);
 assert.ok(o.parts.every((p,i)=>o.parts.every((q,j)=>i===j||!intersect(p,q))));
 const again=JSON.parse(JSON.stringify(db));engine.openDatabase({},again);assert.deepEqual(again.records.photo_objects.find(q=>q.id===o.id),o);
}

// SH-12: new physical furniture replaces two archive meshes without changing
// owner dimensions or the washing machine, paper holder, or door.
{
 const a=r.shower_laundry_furniture_audit,l=r.photo_objects.find(q=>q.id===a?.laundry_id),b=r.photo_objects.find(q=>q.id===a?.box_id),m=r.objects.find(q=>q.id===77),h=r.objects.find(q=>q.id===80),toilet=r.objects.find(q=>q.id===4),cabin=r.objects.find(q=>q.id===3);
 const near=(x,y)=>Math.abs(x-y)<1e-6,intersect=(p,q)=>[0,1,2].every(j=>Math.min(p[j]+p[j+3],q[j]+q[j+3])-Math.max(p[j],q[j])>1e-6);
 assert.ok(l&&b&&l.id===16003&&b.id===16004);
 assert.deepEqual(l.part_roles,['wood_top','wood_end_panel']);
 assert.deepEqual(b.part_roles,['horizontal_wood_front_1','horizontal_wood_front_2','horizontal_wood_front_3','horizontal_wood_front_4','wood_top_cap']);
 assert.ok(near(l.parts[0][0]+l.parts[0][3],l.parts[1][0]+l.parts[1][3]),'Laundry top flush with visible end face');
 assert.ok(near(l.parts[0][2],l.parts[1][2]+l.parts[1][5])&&l.parts[0][2]>=m.max[2]&&l.parts[1][0]>=m.max[0]);
 assert.ok(near(l.parts[1][0]+l.parts[1][3],h.min[0]+.1),'Holder remains against end panel');
 assert.ok(near(l.preview_bounds[1][1],r.rooms.find(q=>q.id===6).geometry.bounds[3]));
 assert.ok(near(b.preview_bounds[0][0],toilet.max[0])&&near(b.preview_bounds[0][1],cabin.max[1]));
 assert.ok(near(b.preview_bounds[1][0],r.rooms.find(q=>q.id===6).geometry.bounds[2]));
 for(const q of [l,b]){
  assert.equal(q.actual_dimensions_mm,null);assert.equal(q.field_verified,false);
  assert.ok(result.photo_layer.objects.some(p=>p.id===q.id));
  assert.ok(q.parts.every((p,i)=>q.parts.every((v,j)=>i===j||!intersect(p,v))));
  assert.ok(q.plan_rings[0].every(p=>p[0]>=q.preview_bounds[0][0]-1e-6&&p[0]<=q.preview_bounds[1][0]+1e-6&&p[1]>=q.preview_bounds[0][1]-1e-6&&p[1]<=q.preview_bounds[1][1]+1e-6));
 }
 assert.ok([78,79].every(id=>db.meta.skip_asset_ids.includes(id)&&r.objects.find(q=>q.id===id).render_suppressed_by===16003&&r.inventory.items.find(q=>q.id==='archive-'+id).physical_status==='superseded'));
 assert.ok([77,80].every(id=>!db.meta.skip_asset_ids.includes(id)));
 assert.equal(a.concealed_geometry_mm,null);
 for(const [side,id] of [['laundry',16003],['entry',16003],['laundry',16004],['shower_toilet',16004]]){
  const e=r.elevations.find(q=>q.id==='shower-elevation-'+side);
  assert.ok(e.geometry.object_details.some(q=>q.id===id&&q.facade_parts.length===r.photo_objects.find(p=>p.id===id).parts.length));
 }
}

// SH-11: exact source-palette override, scoped to the existing room-6 archive mesh.
{const o=r.objects.find(q=>q.id===4),rule=o.archive_material_color_overrides?.[0];if(rule){assert.equal(rule.room_id,6);assert.deepEqual(rule.source_refs,['shower-photo-01','shower-photo-07']);assert.equal(rule.field_verified,false);const brown=[...rule.archive_rgb,255];assert.deepEqual(geometry.archiveTriangleColor(4,brown),[...rule.working_rgb,255]);assert.deepEqual(geometry.archiveTriangleColor(4,[...rule.archive_rgb,180]),[...rule.working_rgb,180]);assert.deepEqual(geometry.archiveTriangleColor(4,[205,207,200,255]),[205,207,200,255]);for(const id of [3,5,77,78,79,82,83])assert.deepEqual(geometry.archiveTriangleColor(id,brown),brown,'Unrelated source palette altered');}}

// SH-11: retain the existing archive mirror, reflecting on its room-facing surface.
{
 const o=r.objects.find(q=>q.id===8),m=o.reflection_surface;
 assert.equal(m.room_id,6);assert.equal(m.axis,'y');assert.equal(m.room_side,1);assert.equal(m.plane_from,'max');
 assert.deepEqual(m.source_refs,['shower-photo-02','shower-photo-03']);
 assert.equal(m.actual_plane_mm,null);assert.equal(m.field_verified,false);
 assert.equal(geometry.skipObjects.has(8),false);
 assert.equal(r.photo_objects.some(q=>q.supersedes_archive_ids?.includes(8)),false);
 const wall=r.architecture.find(q=>q.id==='face-3437713').triangles[0][0][1];
 assert.ok(o.max[1]>wall,'Room-facing archive mirror surface must be in front of wall');
 const saved=JSON.stringify(o),fresh=JSON.parse(read('apartment-db.json'));engine.openDatabase({},fresh);
 assert.equal(JSON.stringify(fresh.records.objects.find(q=>q.id===8)),saved);
}

// SH-10: all visible additions use the retained cabin ID and one real mesh.
{
 const a=r.shower_cabin_photo_audit,o=r.objects.find(q=>q.id===3),p=o.cabin_photo_profile;
 assert.equal(a.source_id,3);assert.equal(a.field_verified,false);assert.equal(a.actual_dimensions_mm,null);
 assert.equal(a.plinth_height_mm,p.working_plinth_height_mm);
 assert.equal(a.assembly_bounds_mm[0][2],r.shower_vanity_worktop_audit.floor_z_mm);
 assert.ok(a.upper_guide_bounds_z_mm[1]<r.rooms.find(q=>q.id===6).geometry.ceiling.world_z_mm);
 assert.equal(geometry.skipObjects.has(3),!!p.enclosure_photo_profile,'Supersede only the archive render after complete photo reconstruction');
 assert.ok(a.surface_ids.every(id=>r.architecture.some(q=>q.id===id&&q.source_object_id===3)&&result.working.surfaces.some(q=>q.entity_id===id)));
 assert.ok(r.inventory.items.some(q=>q.id==='archive-3'&&JSON.stringify(q.geometry_bounds_mm)===JSON.stringify(a.assembly_bounds_mm)));
 assert.ok(r.elevations.filter(e=>e.geometry?.room_id===6&&['vanity','shower_toilet'].includes(e.geometry.side)).every(e=>e.geometry.object_details.some(q=>q.feature_id==='SH-10-cabin')));
}
// SH-10: photographed silver uprights and lower guide share the cabin outline.
{
 const a=r.shower_cabin_photo_audit,p=r.objects.find(q=>q.id===3).cabin_photo_profile.frame_photo_profile;
 assert.equal(p.field_verified,false);assert.equal(p.actual_dimensions_mm,null);
 assert.equal(a.frame_parts.length,a.enclosure_state?8:6);
 const [guide,...posts]=a.frame_parts;
 assert.ok(Math.abs(guide.bounds_z_mm[1]-guide.bounds_z_mm[0]-p.working_bottom_guide_height_mm)<1e-6);
 assert.ok(posts.every(q=>q.bounds_z_mm[0]===guide.bounds_z_mm[1]&&q.bounds_z_mm[1]===a.upper_guide_bounds_z_mm[0]));
 assert.equal(new Set(a.frame_parts.map(q=>q.surface_id)).size,a.frame_parts.length);
 for(const q of a.frame_parts){
  assert.ok(a.surface_ids.includes(q.surface_id));
  const s=r.architecture.find(v=>v.id===q.surface_id);
  assert.equal(s.source_object_id,3);assert.ok(s.triangles.length>0);
  assert.ok(result.working.surfaces.some(v=>v.entity_id===q.surface_id));
  assert.ok(s.triangles.flat().every(v=>v[0]>=a.assembly_bounds_mm[0][0]-1e-6&&v[0]<=a.assembly_bounds_mm[1][0]+1e-6&&v[1]>=a.assembly_bounds_mm[0][1]-1e-6&&v[1]<=a.assembly_bounds_mm[1][1]+1e-6));
 }
 for(const e of r.elevations.filter(q=>q.geometry?.room_id===6&&['vanity','shower_toilet'].includes(q.geometry.side)))assert.equal(e.geometry.object_details.find(q=>q.feature_id==='SH-10-cabin').rings.length,3+a.frame_parts.length+a.hardware_parts.length+(a.panel_parts?.length||0));
}
// SH-10: photo-observed hand shower, holder and flexible hose.
{
 const a=r.shower_cabin_photo_audit,p=r.objects.find(q=>q.id===3).cabin_photo_profile.hand_shower_photo_profile;
 assert.equal(p.field_verified,false);assert.equal(p.actual_dimensions_mm,null);
 assert.equal(a.hardware_parts.length,a.enclosure_state?19:5);
 for(const q of a.hardware_parts){
  assert.ok(a.surface_ids.includes(q.surface_id));
  const s=r.architecture.find(v=>v.id===q.surface_id);
  assert.equal(s.source_object_id,3);assert.ok(s.triangles.length>0);
  assert.ok(result.working.surfaces.some(v=>v.entity_id===q.surface_id));
  assert.ok(q.bounds_mm[0][2]>=a.tray_floor_z_mm&&q.bounds_mm[1][2]<=a.upper_guide_bounds_z_mm[0]);
 }
 const hose=a.hardware_parts.find(q=>q.surface_id.endsWith('-hose'));
 assert.ok(Math.abs(hose.bounds_mm[0][2]-(a.assembly_bounds_mm[0][2]+p.working_hose_low_height_mm-p.working_hose_radius_mm))<.2);
}
// SH-10: single cabin identity, real components, separate glass tracks, candidate opening.
{
 const a=r.shower_cabin_photo_audit,p=r.objects.find(q=>q.id===3).cabin_photo_profile.enclosure_photo_profile;
 assert.equal(a.archive_render_replaced,true);assert.equal(p.actual_opening_mechanism,null);assert.equal(a.enclosure_state.working_clear_arc_mm,0);
 assert.equal(a.panel_parts.length,3);assert.equal(a.panel_parts[2].track_scale,p.working_moving_track_scale);
 assert.ok(a.panel_parts.slice(0,2).every(q=>q.track_scale===p.working_fixed_track_scale));
 for(const q of a.panel_parts){const s=r.architecture.find(v=>v.id===q.surface_id);assert.deepEqual(s.color,p.working_glass_rgba);assert.ok(result.working.surfaces.some(v=>v.entity_id===q.surface_id));}
 for(const suffix of ['tray-apron','tray-inner-rim','rain-riser-and-arm','rain-head-rim','rain-head-spray-plate','rain-head-jets','mixer-bar','curved-sliding-handle','shelf-board-0','shelf-board-1'])assert.ok(a.surface_ids.includes('shower-cabin-photo-'+suffix),suffix);
 const mut=JSON.parse(read('apartment-db.json'));mut.records.objects.find(q=>q.id===3).cabin_photo_profile.enclosure_photo_profile.working_open_fraction=1;
 const v={};engine.openDatabase(v,mut);const b=mut.records.shower_cabin_photo_audit;
 assert.ok(b.enclosure_state.working_clear_arc_mm>0);
 assert.deepEqual(b.panel_parts.slice(0,2),a.panel_parts.slice(0,2),'Fixed glazing moves');
 assert.notDeepEqual(b.panel_parts[2].footprint_mm,a.panel_parts[2].footprint_mm);
 assert.deepEqual(b.footprint_mm,a.footprint_mm);
 assert.notDeepEqual(b.hardware_parts.find(q=>q.surface_id.endsWith('curved-sliding-handle')),a.hardware_parts.find(q=>q.surface_id.endsWith('curved-sliding-handle')));
 assert.equal(new Set(b.surface_ids).size,b.surface_ids.length);
}
// SH-10: neutralize only the transparent cyan archive color of shower cabin 3.
{const o=r.objects.find(q=>q.id===3),rule=o.archive_material_color_overrides?.[0];if(rule){assert.equal(rule.room_id,6);assert.deepEqual(rule.source_refs,['shower-photo-01','shower-photo-07']);assert.equal(rule.field_verified,false);const cyan=[...rule.archive_rgb,100];assert.deepEqual(geometry.archiveTriangleColor(3,cyan),[...rule.working_rgb,100]);assert.deepEqual(geometry.archiveTriangleColor(3,[...rule.archive_rgb,255]),[...rule.archive_rgb,255]);assert.deepEqual(geometry.archiveTriangleColor(3,[207,198,237,100]),[207,198,237,100]);for(const id of [4,5,77,78,79,82,83])assert.deepEqual(geometry.archiveTriangleColor(id,cyan),cyan,'Unrelated source palette altered');}}

// The owner reaffirmed the existing side-window chain on 2026-12-16.
// Its middle component is approximate; this is not a direct clear-span survey.
{
 const s=db.survey,plan=s.plan,side=s.side_window;
 assert.equal(plan.length_status,'owner_confirmed_component_chain');
 assert.equal(plan.length_directly_measured,false);
 assert.equal(side.frame_width_status,'owner_measured');
 assert.equal(side.frame_width_observation.id,'HT-Z2-B01-06');
 assert.equal(side.frame_width_observation.value_mm,side.frame_width_mm);
 const components=[side.end_corner_to_window_mm,side.frame_width_mm,side.window_to_entrance_wall_mm];
 assert.ok(components.every(v=>Number.isFinite(v)&&v>0));
 assert.deepEqual(plan.length_candidate_components_mm,components);
 const total=components.reduce((sum,v)=>sum+v,0);
 assert.equal(plan.length_mm,total);
 assert.equal(plan.length_candidate_mm,total);
 const room=r.rooms.find(q=>q.id===4);
 assert.deepEqual(room.measurement.plan.length_candidate_components_mm,components);
 const floor=r.floors.find(q=>q.id===room.geometry.floor_id);
 const ys=floor.rings.flat().map(q=>q[1]),near=Math.min(...ys),far=Math.max(...ys);
 const frame=result.working.surfaces.filter(q=>/^office-detail-left-frame-/.test(q.entity_id)).flatMap(q=>q.pts).map(q=>q[1]);
 assert.ok(frame.length>0,'Missing active side window frame');
 const low=Math.min(...frame),high=Math.max(...frame);
 [far-high,high-low,low-near].forEach((v,i)=>assert.ok(Math.abs(v-components[i])<.001,'Office physical side window chain component '+i));
 assert.ok(Math.abs(far-near-total)<.001,'Office physical floor length');
 const dim=result.working.architectural_plan.room_dimensions.find(q=>q.room_id===4&&q.axis===1);
 assert.ok(dim&&Math.abs(dim.length_mm-total)<.001);
 assert.equal(dim.source_status,'calculated','Calculated chain must not be presented as a precise direct measurement');
 const width=r.measurements.find(q=>q.id===-15);
 assert.equal(width.source_status,'measured');assert.equal(width.observed_mm,side.frame_width_mm);
 console.log('PASS: owner-reaffirmed office longitudinal chain, physical floor, active frame and plan agree');
}

{
 const room=r.rooms.find(q=>q.id===6),p=r.shower_finish_preview,m=room.measurement;
 assert.equal(m.finished_ceiling_mm,2480);
 assert.deepEqual(p.wall_pitch_mm,[601,601]);assert.deepEqual(p.floor_pitch_mm,[601,601]);
 const ceiling=r.architecture.find(q=>q.id==='ceiling-room-6');
 assert.ok(ceiling.triangles.length&&ceiling.triangles.flat().every(v=>Math.abs(v[2]-p.base_floor_z_mm-2480)<1e-7));
 assert.equal(room.geometry.ceiling.height_mm,2480);
 assert.ok(result.working.surfaces.some(s=>s.entity_id===ceiling.id));
 const profile=room.ceiling_construction.photo_preview_luminaires;
 if(profile){
  const g=room.geometry.ceiling,layout=g.luminaire_layout;
  assert.equal(layout.actual_count,profile.actual_count);assert.equal(layout.fixtures.length,profile.actual_count??profile.observed_count_minimum);assert.equal(layout.field_verified,false);
  const obs=room.ceiling_construction.owner_lighting_observation;
  if(obs){assert.equal(layout.fixtures.length,obs.recessed_count);assert.equal(obs.recessed_lamp_type,'GU10');assert.equal(room.ceiling_construction.installed_luminaire_count,obs.recessed_count+obs.vanity_fixture_count);assert.equal(layout.owner_observation.vanity_spot_count,2);assert.equal(layout.owner_observation.vanity_globe_diameter_approx_mm,150);assert.equal(layout.owner_observation.fixture_center_positions_mm,null);}
  assert.ok(geometry.skipObjects.has(7));assert.equal(r.objects.find(q=>q.id===7).current_model,false);
  const a2=t=>Math.abs((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]))/2;
  const sum=ceiling.triangles.reduce((n,t)=>n+a2(t),0);
  const polygonArea=p=>p.reduce((n,a,i)=>{const b=p[(i+1)%p.length];return n+a[0]*b[1]-a[1]*b[0];},0)/2;
  assert.ok(Math.abs(g.gross_area_m2*1e6-sum-layout.fixtures.reduce((n,f)=>n+polygonArea(f.aperture_ring),0))<.01);
  for(const f of layout.fixtures){
   assert.equal(f.actual_center_mm,null);assert.equal(f.actual_outer_diameter_mm,null);
   const [cx,cy]=f.working_center_xy_mm;
   assert.ok(f.aperture_ring.every(q=>Math.abs(Math.hypot(q[0]-cx,q[1]-cy)-f.working_outer_diameter_mm/2)<1e-7));
   assert.ok(f.surface_ids.every(id=>r.architecture.some(q=>q.id===id)&&result.working.surfaces.some(q=>q.entity_id===id)));
   const trim=r.architecture.find(q=>q.id===f.surface_ids[0]),lens=r.architecture.find(q=>q.id===f.surface_ids[1]);
   const normal=t=>{const [a,b,c]=t,u=b.map((v,i)=>v-a[i]),v=c.map((q,i)=>q-a[i]);return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];};
   for(let i=0;i<trim.triangles.length;i++){
    const t=trim.triangles[i],n=normal(t),dx=t.reduce((s,p)=>s+p[0]-cx,0)/3,dy=t.reduce((s,p)=>s+p[1]-cy,0)/3;
    assert.ok(i%6<2?n[2]<0:i%6<4?n[0]*dx+n[1]*dy>0:n[0]*dx+n[1]*dy<0,'Shower recessed ring normal '+i);
   }
   assert.ok(lens.triangles.every(t=>normal(t)[2]<0));
   // Actual finished ceiling triangles cannot cover the lens centre.
   const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
   assert.ok(ceiling.triangles.every(t=>{const s=t.map((a,i)=>cross(a,t[(i+1)%3],[cx,cy]));return !(s.every(v=>v>=-1e-7)||s.every(v=>v<=1e-7));}));
  }
 }

 const triArea=t=>{const [a,b,c]=t,u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;};
 for(const id of p.source_surface_ids){
  const source=r.architecture.find(a=>a.id===id),out=result.working.surfaces.filter(s=>s.entity_id===id);
  assert.ok(out.length>0&&out.some(s=>s.material_id==='shower-floor-tile'||s.material_id==='shower-wall-tile'));
  assert.ok(Math.abs(source.triangles.reduce((n,t)=>n+triArea(t),0)-out.reduce((n,s)=>n+triArea(s.pts),0))<.1,'shower material partition must conserve physical area '+id);
 }
 // The tile finish and elevation use identical physical wall spans.
 for(const e of room.geometry.shower_elevation_audit){
  const face=e.source_id,ev=r.elevations.find(q=>q.id===e.id).geometry,proj=ev.projection;
  const tiles=result.working.surfaces.filter(s=>s.entity_id===face&&s.material_id==='shower-wall-tile');
  assert.ok(tiles.length>0,'Missing finished wall '+face);
  const [lo,hi]=proj.span_mm;
  assert.ok(tiles.every(s=>s.pts.every(v=>v[proj.world_axis]>=lo-1e-7&&v[proj.world_axis]<=hi+1e-7&&v[2]>=proj.floor_z_mm-1e-7&&v[2]<=proj.ceiling_z_mm+1e-7)),'Shower finish extends beyond elevation '+face);
  assert.ok(Math.abs(tiles.reduce((n,s)=>n+triArea(s.pts),0)-e.source_wall_area_mm2)<.1,'Shower finish area differs from source elevation '+face);
 }
 assert.equal(p.layout_verified,false);
 const a=room.geometry.shower_contour_audit,o=m.contour_observations;
 assert.equal(a.length.observed_mm,o.length_mm);assert.equal(a.width.observed_mm,o.width_mm);
 assert.equal(a.rectangular_target_area_m2,o.length_mm*o.width_mm/1e6);
 for(const q of [a.length,a.width])assert.ok(Math.abs(q.actual_mm-q.observed_mm-q.residual_mm)<1e-8);
 assert.equal(a.door.observed_mm,o.clear_door_mm);
 if(o.clear_door_mm!=null){
  const d=a.door.physical_passage,s=r.plan_features.find(q=>q.entity_id==='shower-entry'&&q.kind==='door_opening_symbol');
  const limits=d.source_ids.map(id=>r.architecture.find(q=>q.id===id).triangles.flat().map(p=>p[1]));
  assert.ok(Math.abs(Math.min(...limits[1])-Math.max(...limits[0])-o.clear_door_mm)<1e-7);
  assert.ok(Math.abs(s.minimum_clear_passage_mm-o.clear_door_mm)<1e-7);
  assert.ok(s.stop_section.every(q=>d.source_ids.includes(q.entity_id)&&result.working.surfaces.some(v=>v.entity_id===q.entity_id)));
 }

 const entry=m.entry_observations,ea=room.geometry.shower_entry_observation_audit;
 if(entry){
  assert.equal(ea.source_id,entry.id);
  if(m.frame_profile_observations){
   const f=m.frame_profile_observations,g=ea.frame_depth_profile,parts=g.source_refs.map(id=>r.architecture.find(q=>q.id===id).triangles.flat());
   assert.equal(g.wet_main_span.observed_mm,f.wet_main_jamb_clear_span_mm);
   assert.ok(Math.abs(g.wet_main_span.working_mm-(Math.min(...parts[1].map(p=>p[1]))-Math.max(...parts[0].map(p=>p[1]))))<1e-7);
   assert.deepEqual(g.high_y_projection_observed_mm,{wet:f.high_y_wet_rebate_projection_mm,corridor:f.high_y_corridor_rebate_projection_mm});
   assert.equal(g.corridor_main_span_observed_mm,f.corridor_main_jamb_clear_span_mm);
   assert.deepEqual(g.opposite_depth_projections_observed_mm,{wet:f.opposite_wet_rebate_projection_mm??null,corridor:f.opposite_corridor_rebate_projection_mm??null});
   const profile=r.interior_door_standard.common_rebate_profile_observation;
   if(profile){
    assert.equal(profile.source_ref,f.id);assert.equal(profile.left_right_symmetric,true);
    assert.deepEqual(profile.projection_mm_by_side_of_depth,{wide_main_section:f.high_y_wet_rebate_projection_mm,narrow_main_section:f.high_y_corridor_rebate_projection_mm});
    assert.equal(f.high_y_wet_rebate_projection_mm,f.opposite_wet_rebate_projection_mm);
    assert.equal(f.high_y_corridor_rebate_projection_mm,f.opposite_corridor_rebate_projection_mm);
   }
   if(f.depth_observations){
    const o=f.depth_observations,a=g.owner_depth_reference_audit;
    assert.equal(a.source_id,o.id);assert.deepEqual(a.depth_from_casing_plane_mm,o.depth_from_casing_plane_mm);
    assert.deepEqual(a.reference_side,o.reference_side);assert.equal(a.rebate_width_including_seal_mm,o.rebate_width_including_seal_mm??null);
    assert.equal(a.rebate_contact_side,o.rebate_contact_side??null);assert.equal(a.seal_thickness_mm,o.seal_thickness_mm??null);assert.equal(a.field_verified,false);
    if(o.status==='owner_confirmed_dimension_roles'){assert.ok(!Object.hasOwn(o.depth_from_casing_plane_mm,'B'));assert.ok(Number.isFinite(o.rebate_width_including_seal_mm)&&o.rebate_width_including_seal_mm>0);assert.equal(o.rebate_contact_side,'corridor');}
   }
   const target=g.corridor_main_target,qp=ea.casing_to_passage?.target_profile;
   if(qp&&f.clearance_observations){
    assert.ok(target,'SH-Q06c preserve conditional measured passage');
    assert.deepEqual(target.clear_edges_y_mm,qp.clear_mm);
    for(const k of ['total_seal_projection_mm','low_y_main_edge_range_mm','high_y_main_edge_range_mm','minimum_extension_beyond_working_high_jamb_mm'])assert.equal(target[k],null,'Do not infer '+k+' from unrelated depth profile');
    assert.equal(target.status,'blocked_contact_face_corrected_lateral_endpoint_mapping_unknown');assert.equal(target.field_verified,false);
   }
   const audit=g.owner_section_clearance_audit;
   const clear=(main,right,left)=>[main,right,left].every(Number.isFinite)?main-right-left:null;
   const expected=[clear(f.wet_main_jamb_clear_span_mm,f.high_y_wet_rebate_projection_mm,f.opposite_wet_rebate_projection_mm),clear(f.corridor_main_jamb_clear_span_mm,f.high_y_corridor_rebate_projection_mm,f.opposite_corridor_rebate_projection_mm)];
   assert.deepEqual(audit.sections.map(q=>q.calculated_clear_mm),expected);
   const minimum=expected.every(Number.isFinite)?Math.min(...expected):null;
   assert.equal(audit.calculated_two_section_minimum_mm,minimum);
   assert.equal(audit.owner_minimum_passage_mm,m.contour_observations.clear_door_mm);
   assert.equal(audit.residual_mm,minimum===null?null:minimum-audit.owner_minimum_passage_mm);
   assert.equal(audit.field_verified,false);
   assert.equal(g.minimum_passage_depth_section,f.clearance_observations?.limiting_section??null);assert.equal(g.field_verified,false);
   if(f.clearance_observations){const o=f.clearance_observations,s=g.owner_seal_clearance_audit;assert.equal(s.source_id,o.id);assert.equal(s.limiting_section,o.limiting_section);assert.equal(s.limiting_edges,o.limiting_edges);assert.equal(s.seal_contact_side,'corridor');assert.equal(s.seal_on_wet_side,false);assert.equal(s.corridor_calculated_clear_mm,expected[1]);assert.equal(s.owner_seal_clear_mm,m.contour_observations.clear_door_mm);assert.equal(s.unexplained_clearance_residual_mm,expected[1]-s.owner_seal_clear_mm);assert.equal(s.additional_total_intrusion_mm,null);assert.equal(s.conditional_symmetric_projection_mm,null);assert.equal(s.seal_mount_face,o.owner_profile_correction?.seal_mount_face??null);assert.equal(s.seal_primary_compression_axis,o.owner_profile_correction?.seal_primary_compression_axis??null);assert.equal(s.individual_seal_projection_mm,null);assert.equal(s.swing_toward_room_id,7);assert.equal(s.field_verified,false);}
  }
  for(const [key,target] of [['depth',entry.depth_mm],['room_offset',entry.room_corner_to_outer_casing_mm],['corridor_offset',entry.corridor_corner_to_outer_casing_mm]]){
   const row=ea[key], [u,v]=row.points_xy_mm;
   assert.equal(row.observed_mm,target);
   assert.ok(Math.abs(Math.hypot(u[0]-v[0],u[1]-v[1])-row.actual_mm)<1e-7);
   assert.ok(Math.abs(row.actual_mm-target-row.residual_mm)<1e-7);
   assert.ok(row.source_refs.every(id=>r.architecture.some(q=>q.id===id)));
  }
  if(m.casing_observations){
   const cw=m.casing_observations,s=r.plan_features.find(q=>q.entity_id==='shower-entry'&&q.kind==='door_opening_symbol');
   assert.equal(ea.casing_widths.length,2);
   for(const c of s.casings){
    const mesh=r.architecture.find(q=>q.id===c.entity_id).triangles.flat();
    for(const j of [0,1])assert.deepEqual([Math.min(...c.points.map(p=>p[j])),Math.max(...c.points.map(p=>p[j]))],[Math.min(...mesh.map(p=>p[j])),Math.max(...mesh.map(p=>p[j]))]);
   }
   assert.deepEqual(ea.local_chain.target_corner_to_inner_casing_mm,[entry.corridor_corner_to_outer_casing_mm+cw.corridor_casing_width_mm,entry.room_corner_to_outer_casing_mm+cw.room_casing_width_mm]);
   for(const q of ea.casing_widths)assert.ok(Math.abs(q.residual_mm)<.001,'SH-Q03 actual casing matches survey after exact shared-face reconciliation');
   for(const q of r.door_casing_fit_audit.filter(q=>q.door_id==='shower-entry'))assert.ok(Math.abs(q.residual_mm)<.001,'SH-Q03 all four vertical casings match survey');
   const x=ea.depth.points_xy_mm[0][0],y=ea.corridor_offset.points_xy_mm[0][1],wall=r.walls.find(q=>q.id==='wall-section-2');
   assert.ok(wall.rings.some(ring=>ring.some(p=>p[0]===x&&p[1]>y)),'SH-Q03 exact shared corridor face replaces rounded polygon');

  }
  const q05=ea.casing_to_passage;
  if(m.casing_observations&&m.contour_observations.clear_door_mm!=null){
   assert.ok(q05,'SH-Q05 physical audit');
   const pts=id=>r.architecture.find(q=>q.id===id).triangles.flat();
   const edge=Math.min(...pts('local-door-rebate-shower-entry-jamb-right-edges').map(p=>p[1]));
   const high=id=>Math.max(...pts(id).map(p=>p[1])),low=id=>Math.min(...pts(id).map(p=>p[1]));
   for(const [key,actual,field] of [
    ['K',high('shower-entry-shared-frame-trim-room-right-edges')-edge,'corridor_outer_to_clear_edge_mm'],
    ['L',high('shower-entry-shared-frame-trim-hall-right-edges')-edge,'room_outer_to_clear_edge_mm'],
    ['M',high('shower-entry-shared-frame-trim-hall-right-edges')-low('shower-entry-shared-frame-trim-hall-left-edges'),'room_outer_casing_span_mm']]){
    const q=q05[key],observed=m.casing_to_passage_observations?.[field]??null;
    assert.ok(Math.abs(q.actual_mm-actual)<1e-7,'SH-Q05 independent physical '+key);
    assert.equal(q.observed_mm,observed);assert.equal(q.residual_mm,observed==null?null:q.actual_mm-observed);
   }
   assert.equal(q05.actual_wet_minus_corridor_outer_edge_mm,q05.L.actual_mm-q05.K.actual_mm);
   if(q05.target_profile){
    const t=q05.target_profile,j=m.junction_observations,o=m.casing_to_passage_observations;
    assert.ok(Math.abs(t.clear_mm[1]-t.clear_mm[0]-m.contour_observations.clear_door_mm)<1e-7);
    assert.ok(Math.abs(t.corridor_outer_mm[1]-t.corridor_outer_mm[0]-j.corridor_outer_casing_span_mm)<1e-7);
    assert.ok(Math.abs(t.wet_outer_mm[1]-t.wet_outer_mm[0]-o.room_outer_casing_span_mm)<1e-7);
    assert.ok(Math.abs(t.corridor_outer_mm[1]-t.clear_mm[1]-o.corridor_outer_to_clear_edge_mm)<1e-7);
    assert.ok(Math.abs(t.wet_outer_mm[1]-t.clear_mm[1]-o.room_outer_to_clear_edge_mm)<1e-7);
    assert.equal(t.field_verified,false);
    // The supported wet-side casing fit uses measured relative placement;
    // it does not certify the still-unresolved clear passage edge.
    const expectedShift=o.room_outer_to_clear_edge_mm-o.corridor_outer_to_clear_edge_mm;
    const corridorHigh=q05.K.points_xy_mm[1][1],wetHigh=q05.L.points_xy_mm[1][1];
    if(o.room_outer_casing_span_mm===j.corridor_outer_casing_span_mm&&expectedShift===0){
     assert.ok(Math.abs(wetHigh-corridorHigh)<1e-7);
     assert.ok(Math.abs(q05.M.actual_mm-o.room_outer_casing_span_mm)<1e-7);
     const span=(id,k)=>{const a=pts(id);return [Math.min(...a.map(p=>p[k])),Math.max(...a.map(p=>p[k]))];};
     for(const side of ['left','right']){
      assert.deepEqual(span('shower-entry-shared-frame-trim-hall-'+side+'-edges',1),span('shower-entry-shared-frame-trim-room-'+side+'-edges',1));
      const id='shower-entry-shared-frame-jamb-'+side+'-edges',jamb=r.architecture.find(q=>q.id===id),xx=span(id,0)[1],zz=span(id,2)[0],top=span('shower-entry-shared-frame-trim-hall-head-edges',2)[0],yy=span(id,1),cc=span('shower-entry-shared-frame-trim-hall-'+side+'-edges',1);
      const width=side==='left'?yy[1]-cc[1]:cc[0]-yy[0];
      const caps=jamb.triangles.filter(tr=>tr.every(p=>Math.abs(p[0]-xx)<1e-7));
      assert.equal(caps.length,width>1e-7?2:0);
      assert.ok(Math.abs(caps.reduce((sum,[A,B,C])=>sum+Math.abs((B[1]-A[1])*(C[2]-A[2])-(B[2]-A[2])*(C[1]-A[1]))/2,0)-width*(top-zz))<1e-6);
      assert.equal(result.working.surfaces.filter(v=>v.entity_id===id&&v.pts.every(p=>Math.abs(p[0]-xx)<1e-7)).length,caps.length);
     }
    }
   }
   if(q05.K.observed_mm==null||q05.L.observed_mm==null){
    assert.equal(q05.target_wet_minus_corridor_outer_edge_mm,null);
    if(ea.entrance_gap)assert.equal(ea.entrance_gap.conditional_room_corner_y_mm,null);
   }
  }
  const gap=ea.entrance_gap;
  if(gap){
   const entrance=r.rooms.find(q=>q.id===3).measurement.upper_entrance_recess.entry_door.owner_survey;
   const front=r.photo_objects.find(q=>q.id===13125).parts[1];
   const mesh=r.architecture.find(q=>q.id===gap.source_refs[1]).triangles.flat();
   const actual=Math.min(...mesh.map(p=>p[1]))-(front[1]+front[4]);
   assert.equal(gap.observed_mm,entrance.entry_trim_to_shower_trim_mm);
   assert.ok(Math.abs(gap.actual_mm-actual)<1e-7);
   assert.ok(Math.abs(gap.conditional_outer_casing_y_mm[0]-(front[1]+front[4]+gap.observed_mm))<1e-7);
   assert.equal(gap.working_casing_span_status,m.junction_observations?'compared_with_owner_measurement':'not_owner_measured');
   const symbol=r.plan_features.find(q=>q.entity_id==='entrance-main-door'&&q.kind==='door_opening_symbol');
   assert.ok(Math.abs(Math.max(...symbol.casings.flatMap(q=>q.points.map(p=>p[1])))-(front[1]+front[4]))<1e-7);
  }
  if(m.junction_observations){
   const j=m.junction_observations,ja=ea.junction;
   assert.equal(ja.corridor_width.observed_mm,j.corridor_clear_width_mm);
   assert.equal(ja.outer_casing_span.observed_mm,j.corridor_outer_casing_span_mm);
   assert.equal(ja.target_inner_casing_span_mm,j.corridor_outer_casing_span_mm-2*m.casing_observations.corridor_casing_width_mm);
   assert.ok(Math.abs(ja.outer_casing_span.actual_mm-ea.entrance_gap.working_outer_casing_span_mm)<1e-7);
   assert.ok(Math.abs(ja.outer_casing_span.residual_mm)<1e-7);
   assert.ok(Math.abs(ea.entrance_gap.residual_mm)<1e-7);
   // The newly exposed jamb front is a real boundary, not a separate patch.
   const range=(pts,k)=>[Math.min(...pts.map(p=>p[k])),Math.max(...pts.map(p=>p[k]))],mesh=id=>r.architecture.find(q=>q.id===id);
   const top=range(mesh('shower-entry-shared-frame-trim-room-head-edges').triangles.flat(),2)[0];
   for(const [k,side] of ['left','right'].entries()){
    const jamb=mesh('shower-entry-shared-frame-jamb-'+side+'-edges'),casing=mesh('shower-entry-shared-frame-trim-room-'+side+'-edges'),pts=jamb.triangles.flat(),x=range(pts,0)[0],z=range(pts,2)[0],j=range(pts,1),c=range(casing.triangles.flat(),1),lo=k===0?c[1]:j[0],hi=k===0?j[1]:c[0];
    const caps=jamb.triangles.filter(tr=>tr.every(p=>Math.abs(p[0]-x)<1e-7)),expected=(hi-lo)*(top-z);
    assert.ok(expected>=-1e-7);
    assert.equal(caps.length,expected>1e-7?2:0);
    const area=caps.reduce((n,[A,B,C])=>n+Math.abs((B[1]-A[1])*(C[2]-A[2])-(B[2]-A[2])*(C[1]-A[1]))/2,0);
    assert.ok(Math.abs(area-expected)<1e-6);
    assert.ok(caps.flat().every(p=>p[1]>=lo-1e-7&&p[1]<=hi+1e-7&&p[2]>=z-1e-7&&p[2]<=top+1e-7));
    assert.equal(result.working.surfaces.filter(v=>v.entity_id===jamb.id&&v.pts.every(p=>Math.abs(p[0]-x)<1e-7)).length,caps.length);
   }

  }
  assert.equal(ea.field_verified,false);
 }
 assert.equal(a.field_verified,false);
 console.log('PASS: shower measured height, tile modules and material-only surface partition');
}
{
 const h=r.lighting.existing_power_opening;
 assert.equal(h.diameter_mm,100);
 assert.equal(h.field_verified,false);
 const [x,y,z]=h.center_mm;
 const contains=t=>{const s=t.map((a,i)=>{const b=t[(i+1)%3];return (b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0])});return s.every(v=>v>=-1e-6)||s.every(v=>v<=1e-6);};
 assert.ok(!result.working.surfaces.some(f=>f.pts.every(p=>Math.abs(p[2]-z)<5)&&contains(f.pts)),'Existing electrical opening covered by a ceiling surface');
 assert.ok(result.working.surfaces.some(f=>f.entity_id==='living-ceiling-power-opening-reveal'));
 assert.ok(result.working.surfaces.some(f=>f.entity_id==='living-ceiling-power-opening-recess'&&contains(f.pts)));
 console.log('PASS: existing 100 mm ceiling aperture is open in actual room geometry');
}

{
 const l=r.lighting,trim=r.architecture.find(q=>q.id==='living-ceiling-cornice');
 assert.equal(l.border_width_mm,100);
 assert.equal(l.border_width_mm,db.survey.living_lighting.border_width_mm);
 assert.ok(trim&&trim.triangles.length>0,'Existing ceiling cornice must be in canonical architecture');
 assert.deepEqual(trim.color,[31,58,47,255]);
 const projected=result.working.surfaces.filter(q=>q.entity_id===trim.id);
 assert.equal(projected.length,trim.triangles.length,'Cornice absent from regular actual-state 3D geometry');
 const z=r.rooms.find(q=>q.id===5).geometry.ceiling_plane_z_mm;
 assert.ok(projected.some(q=>q.pts.every(p=>p[2]<z)),'Cornice hidden behind ceiling plane');
 const horizontal=projected.filter(q=>q.pts.every(p=>p[2]===Math.min(...trim.triangles.flat().map(p=>p[2]))));
 const area=horizontal.reduce((sum,q)=>{const [a,b,c]=q.pts;return sum+Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2},0);
 const xs=l.region.map(p=>p[0]),ys=l.region.map(p=>p[1]),w=l.border_width_mm,W=Math.max(...xs)-Math.min(...xs),L=Math.max(...ys)-Math.min(...ys);
 assert.ok(Math.abs(area-(W*L-(W-2*w)*(L-2*w)))<.01,'Cornice does not follow canonical 100 mm perimeter');

 // Test the actual vertical surfaces independently: every side must lie
 // on an outer or inner perimeter line, never on a strip's internal joint.
 const x=Math.min(...xs),X=Math.max(...xs),y=Math.min(...ys),Y=Math.max(...ys);
 const bottom=Math.min(...trim.triangles.flat().map(p=>p[2])),vertical=projected.filter(q=>q.pts.some(p=>p[2]===bottom)&&q.pts.some(p=>p[2]===z));
 for(const q of vertical){
  const valid=[0,1].some(k=>{const values=k===0?[x,X,x+w,X-w]:[y,Y,y+w,Y-w];return values.some(v=>q.pts.every(p=>Math.abs(p[k]-v)<1e-8));});
  assert.ok(valid,'Cornice internal join surface');
 }
 const verticalArea=vertical.reduce((sum,q)=>{const [a,b,c]=q.pts,u=b.map((p,i)=>p-a[i]),v=c.map((p,i)=>p-a[i]);return sum+Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2},0);
 assert.ok(Math.abs(verticalArea-(4*W+4*L-8*w)*(z-bottom))<.01,'Cornice has duplicated or missing side faces');
 assert.ok(!projected.some(q=>q.pts.every(p=>p[2]===z)),'Cornice cap coincides with existing ceiling');
 console.log('PASS: green 100 mm cornice projected in actual architecture independent of lighting scheme');
}

 // Individual door fit is tested before unrelated room checks. Dimensions are
 // per opening, not an equality requirement between different door blocks.
 {
  const ids=['bedroom-entry','bathroom-door-63','living-entry','shower-entry','kitchen-entry'];
  const fit=r.local_door_rebate_audit;
  assert.deepEqual(fit.map(q=>q.id),ids);
  assert.equal(new Set(fit.map(q=>Math.round(q.leaf_width_mm))).size,ids.length);
  for(const q of fit){
   assert.ok(q.side_gaps_mm.every(v=>v>=0)&&q.head_gap_mm>=0,q.id+' closed leaf intersects jamb');
   assert.ok(Math.abs(q.opening_width_mm-q.leaf_width_mm-q.side_gaps_mm.reduce((a,b)=>a+b,0))<.001,q.id+' local opening arithmetic');
   for(const name of ['left','right','head']){
    const id='local-door-rebate-'+q.id+'-jamb-'+name+'-edges';
    const p=r.architecture.find(a=>a.id===id);
    assert.ok(p&&p.triangles.length&&result.working.surfaces.some(s=>s.entity_id===id),q.id+' missing stop '+name);
    assert.equal(p.field_verified,false,'Do not certify estimated rebate depth');
   }
  }
  const o=r.rooms.find(q=>q.id===4),od=o.working.door;
  assert.equal(od.leaf.height_mm,o.measurement.entrance.leaf_height_mm);
  assert.equal(od.outer_trim_height_mm,o.measurement.entrance.outer_trim_height_mm);
  assert.ok(result.working.surfaces.some(s=>s.entity_id==='office-entry-rebate-header-edges'));
  for(const id of ['face-3438885','face-3438839','face-3438869','face-3438877']){
   assert.ok(r.architecture.find(a=>a.id===id)?.render_suppressed_by);
   assert.ok(!result.working.surfaces.some(s=>s.entity_id===id),'Old office casing visible: '+id);
  }
  const symbols=r.plan_features.filter(f=>f.kind==='door_opening_symbol');
  assert.deepEqual(symbols.map(f=>f.entity_id).sort(),['bathroom-door-63','bedroom-entry','entrance-main-door','kitchen-entry','living-entry','office-detail-door','shower-entry']);
  for(const f of symbols){assert.equal(f.points.length,4);assert.equal(f.closed_leaf.length,4);assert.ok(f.width_mm>0);}
  for(const id of [63,81,86]){assert.ok(geometry.skipObjects.has(id),'Legacy door still rendered: '+id);assert.equal(r.objects.find(o=>o.id===id).current_model,false,'Legacy door outline still on plan: '+id);}
  const kitchenSymbol=symbols.find(f=>f.entity_id==='kitchen-entry');assert.equal(kitchenSymbol.swing.status,'owner_confirmed_inward_right_schematic_angle');assert.ok(kitchenSymbol.swing.points[2][1]>kitchenSymbol.swing.points[0][1]&&kitchenSymbol.swing.points[1][0]<kitchenSymbol.swing.points[0][0],'Kitchen swing must open into kitchen on right hinge');
  const entrySymbol=symbols.find(f=>f.entity_id==='entrance-main-door');
  assert.equal(entrySymbol.width_mm,840);assert.equal(entrySymbol.swing.status,'owner_confirmed_outward_right_schematic_angle');
  assert.equal(entrySymbol.swing.radius_mm,840);assert.ok(entrySymbol.swing.points[2][0]>entrySymbol.swing.points[0][0]);
  assert.ok(Math.max(...entrySymbol.points.map(p=>p[0]))-Math.min(...entrySymbol.points.map(p=>p[0]))>80,'Entrance symbol must include the recessed frame');
  assert.ok(read('office-update-loader.js').includes("'data-door-part':'open-leaf'"),'Plan must draw a single open leaf');
  for(const f of symbols){assert.equal(f.jambs.length,2,'Missing individual door frame '+f.entity_id);assert.ok(f.jambs.every(j=>j.length===4&&j.flat().every(Number.isFinite)));}
  assert.match(read('office-update-loader.js'),/doorLayer\(g\);\\n if\(\$\('diff'\)\.checked\)/,'Door plan layer must render independently of conflict toggle');
  console.log('PASS: six individually fitted door openings, stops and preserved office measurements');
 }

assert.strictEqual(result.canonical,db,'A second apartment database was introduced');
assert.strictEqual(result.models[0],result.models[1],'Plan and 3D are not reading the same model');
assert.strictEqual(result.engineering.floors,r.floors,'Plan floor data diverges from canonical records');
assert.equal(r.rooms.length, 9);
assert.equal(new Set(r.rooms.map(room => room.id)).size, r.rooms.length);
assert.equal(new Set(r.photo_objects.map(item => item.id)).size, r.photo_objects.length);
const showerLighting=r.inventory.items.filter(q=>q.room_id===6&&['derived','owner_observation'].includes(q.source));
const shLightOwner=r.rooms.find(q=>q.id===6).ceiling_construction.owner_lighting_observation;
const showerArchiveSurfaces=r.inventory.items.filter(q=>q.source==='archive_surface');
assert.equal(r.inventory.items.length,r.objects.length+r.photo_objects.length+showerLighting.length+showerArchiveSurfaces.length);
assert.equal(new Set(r.inventory.items.map(q=>q.id)).size,r.inventory.items.length);
assert.equal(showerLighting.length,shLightOwner.recessed_count+shLightOwner.vanity_fixture_count);
assert.equal(r.inventory.items.find(q=>q.id==='archive-7').physical_status,'superseded');
for(const f of showerLighting.filter(q=>q.source==='derived')){
 const pts=f.surface_ids.flatMap(id=>r.architecture.find(q=>q.id===id).triangles.flat());
 assert.equal(f.surface_ids.length,2);
 assert.deepEqual(f.geometry_bounds_mm,[0,1].map(k=>[0,1,2].map(j=>(k?Math.max:Math.min)(...pts.map(p=>p[j])))));
 assert.equal(f.actual_dimensions_mm,null);
}
const pendingLight=showerLighting.find(q=>q.source==='owner_observation');
assert.equal(pendingLight.lamp_count,shLightOwner.vanity_spot_count);
assert.equal(pendingLight.approximate_globe_diameter_mm,shLightOwner.vanity_globe_diameter_approx_mm);
assert.equal(pendingLight.geometry_bounds_mm,null);assert.equal(pendingLight.actual_dimensions_mm,null);assert.deepEqual(pendingLight.surface_ids,[]);

{
 const survey=db.survey.photo_surveys.find(q=>q.feature_id==='shower-photo-survey-2026-12-16');
 const evidence=r.inventory.shower_photo_evidence;
 assert.equal(evidence.length,survey.observed_features.length);
 for(const feature of survey.observed_features){
  const entry=evidence.find(q=>q.id===feature.id);
  assert.deepEqual(entry.source_refs,feature.refs);assert.equal(entry.field_verified,false);
  assert.deepEqual(entry.archive_candidates.map(q=>q.archive_id),feature.archive_ids);
  for(const id of feature.archive_ids){
   const item=r.inventory.items.find(q=>q.id==='archive-'+id);
   assert.equal(item.room_id,6);assert.equal(item.room_status,'photo_observed_archive_candidate');
   assert.deepEqual(item.source_photo_refs,feature.refs);assert.equal(item.source_feature_id,feature.id);
   const rebuilt=id===3&&r.shower_cabin_photo_audit?.archive_render_replaced?r.shower_cabin_photo_audit:r.shower_fixture_photo_audit?.fixtures.find(q=>q.id===id);
   assert.equal(item.photo_match_status,rebuilt?'photo_reconstructed_working_geometry_not_verified':'archive_candidate_not_geometry_verified');
   if(rebuilt){assert.deepEqual(item.surface_ids,rebuilt.surface_ids);assert.ok(geometry.skipObjects.has(id));assert.ok(item.surface_ids.every(id=>result.working.surfaces.some(s=>s.entity_id===id)));}
  }
 }
 const vanity=survey.observed_features.find(q=>q.id==='shower-vanity-observed').archive_surface_groups[0];
 const cabinet=showerArchiveSurfaces.find(q=>q.source_id===vanity.id);
 assert.equal(showerArchiveSurfaces.length,1);assert.equal(cabinet.room_id,6);
 assert.deepEqual(cabinet.surface_ids,vanity.surface_ids);assert.equal(new Set(cabinet.surface_ids).size,25);
 const points=cabinet.surface_ids.flatMap(id=>r.architecture.find(q=>q.id===id).triangles.flat());
 assert.deepEqual(cabinet.geometry_bounds_mm,[0,1].map(k=>[0,1,2].map(j=>(k?Math.max:Math.min)(...points.map(p=>p[j])))));
 assert.equal(cabinet.actual_dimensions_mm,null);
 assert.equal(cabinet.photo_observed_front.panel_orientation,'vertical_side_by_side');
 assert.equal(cabinet.archive_front_layout,'horizontal_stacked_drawers');
 assert.equal(cabinet.photo_match_status,'archive_geometry_candidate_photo_observed_front_mismatch');
 const vanityPreview=r.photo_objects.find(q=>q.id===vanity.working_front_reconstruction.replacement_id);
 assert.equal(cabinet.physical_status,'superseded');
 assert.equal(cabinet.replacement_id,vanityPreview.id);
 assert.equal(vanityPreview.source_group_id,vanity.id);
 assert.equal(vanityPreview.actual_dimensions_mm,null);
 assert.equal(vanityPreview.parts.length,6);
 assert.deepEqual(vanityPreview.part_roles.slice(-2),['left_vertical_front','right_vertical_front']);
 const [left,right]=vanityPreview.parts.slice(-2);
 assert.equal(left[1],right[1]);assert.equal(left[2],right[2]);assert.equal(left[5],right[5]);
 assert.ok(right[0]>left[0]+left[3]);
 assert.ok(Math.abs((right[0]-left[0]-left[3])-vanityPreview.front_profile.working_seam_mm)<1e-8);
 assert.ok(vanity.surface_ids.every(id=>r.architecture.find(q=>q.id===id).render_suppressed_by===vanityPreview.id));
 assert.ok(result.working.surfaces.every(q=>!vanity.surface_ids.includes(q.entity_id)));
 assert.ok(result.photo_layer.objects.some(q=>q.id===vanityPreview.id));
 assert.deepEqual(vanityPreview.plan_rings[0],[...[[0,0],[1,0],[1,1],[0,1],[0,0]].map(([i,j])=>[i?Math.max(...vanityPreview.parts.map(p=>p[0]+p[3])):Math.min(...vanityPreview.parts.map(p=>p[0])),j?Math.max(...vanityPreview.parts.map(p=>p[1]+p[4])):Math.min(...vanityPreview.parts.map(p=>p[1]))])]);
 for(let i=0;i<vanityPreview.parts.length;i++)for(let j=i+1;j<vanityPreview.parts.length;j++){
  const p=vanityPreview.parts[i],q=vanityPreview.parts[j];
  assert.ok([0,1,2].some(k=>Math.min(p[k]+p[k+3],q[k]+q[k+3])-Math.max(p[k],q[k])<1e-8),'SH-12 solid volume overlap');
 }
 assert.deepEqual(evidence.find(q=>q.id==='shower-vanity-observed').archive_surface_candidates[0].surface_ids,cabinet.surface_ids);
 assert.equal(r.inventory.items.find(q=>q.id==='archive-81').physical_status,'superseded');
 assert.ok(geometry.skipObjects.has(81),'Do not restore archived shower door');
}
// SH-Q08: measured worktop, common datum, archive identity and working fit.
{
 const o=r.rooms.find(q=>q.id===6).measurement.furniture_observations.countertop,a=r.shower_vanity_worktop_audit,p=r.photo_objects.find(q=>q.id===a.worktop_id),c=r.photo_objects.find(q=>q.id===16001),s=p.parts[0],near=(a,b)=>Math.abs(a-b)<1e-6;
 assert.equal(o.object_reference,82);assert.deepEqual(p.actual_dimensions_mm,[o.width_mm,o.depth_mm,o.thickness_mm]);assert.deepEqual(s.slice(3,6),p.actual_dimensions_mm);assert.ok(near(s[2]+s[5]-a.floor_z_mm,o.top_height_mm));assert.ok(near(Math.max(...c.parts.map(q=>q[2]+q[5])),s[2]));assert.ok(geometry.skipObjects.has(82));assert.equal(r.objects.find(q=>q.id===82).render_suppressed_by,p.id);assert.equal(r.inventory.items.find(q=>q.id==='archive-82').physical_status,'superseded');assert.ok(result.photo_layer.objects.some(q=>q.id===p.id));assert.deepEqual(p.plan_rings[0],[[s[0],s[1]],[s[0]+s[3],s[1]],[s[0]+s[3],s[1]+s[4]],[s[0],s[1]+s[4]],[s[0],s[1]]]);
 for(const id of [3,5,6,83,84]){const original=r.shower_vanity_worktop_source.objects.find(q=>q.id===id),active=r.objects.find(q=>q.id===id);const fitted=active.archive_fitted_bounds_mm??[active.min,active.max];assert.ok(geometry.point(original.min,id).every((n,k)=>near(n,fitted[0][k])));assert.ok(geometry.point(original.max,id).every((n,k)=>near(n,fitted[1][k])));}
 const ratio=c.worktop_relative_envelope;
 assert.ok(ratio&&ratio.field_verified===false&&ratio.actual_dimensions_mm===null,'SH-12 photo estimate is not an owner measurement');
 const [f,F]=ratio.working_span_fraction_from_entry;
 assert.ok(near(Math.min(...c.parts.map(q=>q[0])),s[0]+f*s[3]));
 assert.ok(near(Math.max(...c.parts.map(q=>q[0]+q[3])),s[0]+F*s[3]));
 assert.ok(near(ratio.working_width_mm,(F-f)*s[3]));
 assert.ok(ratio.working_width_mm>ratio.archive_width_mm,'SH-12 correct narrow archive cabinet silhouette');
 assert.equal(a.cabin_fit.actual_width_mm,null);assert.ok(a.cabin_fit.working_gap_mm>=-1e-7);assert.ok(a.cabin_fit.working_width_mm<=a.cabin_fit.available_owner_span_mm);assert.ok(r.elevations.filter(e=>e.geometry?.faces?.includes(3437713)).every(e=>e.geometry.object_details.some(q=>q.id===p.id)));
 const raw=JSON.parse(read('apartment-db.json'));raw.records.rooms.find(q=>q.id===6).measurement.furniture_observations.countertop.width_mm+=10;engine.openDatabase({},raw);assert.equal(raw.records.photo_objects.find(q=>q.id===p.id).parts[0][3],o.width_mm+10);assert.ok(near(raw.records.shower_vanity_worktop_audit.cabin_fit.working_width_mm,a.cabin_fit.working_width_mm-10));
}

// SH-11: photo-reconstructed active fixture contours and surfaces, no duplicate archive.
{
 const a=r.shower_fixture_photo_audit,work=r.shower_vanity_worktop_audit;
 assert.deepEqual(a.replaced_archive_ids,[4,5,6,83,84]);
 assert.equal(a.mirror_clips.length,4);assert.equal(geometry.skipObjects.has(8),false);
 for(const f of a.fixtures){
  const o=r.objects.find(q=>q.id===f.id),pts=f.surface_ids.flatMap(id=>r.architecture.find(q=>q.id===id).triangles.flat());
  assert.equal(f.actual_dimensions_mm,null);assert.equal(f.field_verified,false);assert.ok(geometry.skipObjects.has(f.id));
  assert.deepEqual(f.geometry_bounds_mm,[0,1].map(k=>[0,1,2].map(j=>(k?Math.max:Math.min)(...pts.map(p=>p[j])))));
  assert.deepEqual([o.min,o.max],f.geometry_bounds_mm);assert.deepEqual(o.outline,f.outline_mm);
  assert.ok(f.surface_ids.every(id=>result.working.surfaces.some(s=>s.entity_id===id)));
  assert.ok(r.inventory.items.some(q=>q.id==='archive-'+f.id&&JSON.stringify(q.geometry_bounds_mm)===JSON.stringify(f.geometry_bounds_mm)));
  assert.ok(Math.abs(o.min[2]-(f.id===4?work.floor_z_mm:work.working_bounds_mm[1][2]))<1e-6);
 }
 assert.ok(a.mirror_clips.every(q=>r.architecture.some(s=>s.id===q.surface_id&&s.source_object_id===8)&&result.working.surfaces.some(s=>s.entity_id===q.surface_id)));
 assert.ok(r.elevations.filter(e=>e.geometry?.room_id===6&&['vanity','shower_toilet'].includes(e.geometry.side)).every(e=>e.geometry.object_details.some(q=>q.feature_id==='SH-11-fixtures')));
}
// SH-14: source raster and world-mm mapping are tied only to the measured slab.
{
 const o=r.rooms.find(q=>q.id===6).measurement.furniture_observations.countertop,mat=o.working_reconstruction.material,p=r.photo_objects.find(q=>q.id===16002),grid=r.shower_vanity_worktop_audit.texture_grid,uri=read(mat.texture_asset).trim();
 assert.ok(uri.startsWith('data:image/jpeg;base64,'));const bytes=Buffer.from(uri.split(',')[1],'base64');assert.equal(createHash('sha256').update(bytes).digest('hex'),mat.jpeg_sha256);const sof=bytes.indexOf(Buffer.from([255,192]));assert.ok(sof>=0);assert.deepEqual([bytes.readUInt16BE(sof+7),bytes.readUInt16BE(sof+5)],mat.texture_resolution_px);
 assert.deepEqual(grid.grid_mm,[...p.parts[0].slice(0,2),...mat.working_repeat_mm]);assert.deepEqual(grid.extent_mm,[o.width_mm,o.depth_mm]);assert.equal(grid.physical_scale_verified,false);assert.equal(mat.physical_repeat_mm,null);assert.deepEqual(grid.z_range_mm,[p.parts[0][2],p.parts[0][2]+p.parts[0][5]]);assert.equal(grid.grain_axis,'world_x_longitudinal');
}
const scopedPhotoRefs=new Set(r.photo_objects.flatMap(o=>(o.photos||[]).map(photo=>String(o.room)+':'+String(photo))));
assert.equal(r.inventory.photo_ref_identity,'room_id:photo_index');
assert.equal(r.inventory.photo_refs.length,scopedPhotoRefs.size,'Photo references merged across different rooms');
for(const photoRef of scopedPhotoRefs)assert.ok(r.inventory.photo_refs.includes(photoRef),'Missing room-scoped image reference: '+photoRef);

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
 const referenceArea=room.geometry.area_type==='external_envelope'?room.geometry.clear_floor_area_m2:room.geometry.area_m2;
 assert.ok(Number.isFinite(referenceArea),'Missing clear floor area: '+room.name);
 assert.ok(Math.abs(calculated-referenceArea)<.001,'Room clear floor area inconsistent: '+room.name);
 if(room.geometry.area_type==='external_envelope'){
  const w=room.measurement?.width_mm,l=room.measurement?.length_mm;
  assert.ok(w>0&&l>0&&Math.abs(room.geometry.area_m2-w*l/1e6)<.001,'External envelope area inconsistent: '+room.name);
 }
}
// Cabinet geometry and its 2D/3D views are derived from this same canonical DB.
const officeNear=(a,b,label)=>assert.ok(Math.abs(a-b)<.01,label+': '+a+' vs '+b);
const office=r.rooms.find(x=>x.id===4);
assert.ok(office?.working?.anchor,'Office geometry absent');
const ow=office.working, om=office.measurement;
assert.strictEqual(result.working.rooms['4'],ow,'Office plan/3D uses a detached room model');
const doorSurvey=om.entrance.swing;
assert.equal(om.entrance.leaf_height_mm,1956);
assert.equal(db.survey.entrance.leaf_height_mm,1956);
assert.equal(ow.door.leaf.height_mm,1956);
assert.equal(ow.door.leaf.height_status,'owner_measured');
assert.equal(om.entrance.actual_height_mm,null,'Do not conflate leaf height and opening height');
assert.equal(om.entrance.outer_trim_height_mm,2098);
assert.equal(db.survey.entrance.outer_trim_height_mm,2098);
assert.equal(ow.door.outer_trim_height_mm,2098);
assert.equal(ow.door.height_mm,2011);
assert.equal(ow.door.height_status,'calculated_from_confirmed_trim_dimensions');
assert.equal(ow.door.top_trim_width_mm,87);
assert.equal(ow.door.top_trim_width_status,'owner_confirmed');
assert.equal(ow.unresolved.door_top_trim_width,false);
assert.ok(db.derived_dimensions.some(x=>x.label==='Дверь: высота внутреннего проёма'&&x.value_mm===2011&&x.status==='confirmed'));
assert.ok(db.derived_dimensions.some(x=>x.label==='Дверь: ширина верхнего наличника'&&x.value_mm===87&&x.status==='confirmed'));
assert.equal(om.entrance.archived_inner_face_height_mm,2040.899);
assert.equal(om.entrance.top_trim_width_mm,87);
assert.equal(db.survey.entrance.top_trim_width_mm,87);
const nearTrim=r.elevations.find(e=>e.geometry?.room_id===4&&e.geometry.side==='near').geometry.details.filter(f=>f.kind==='trim');
assert.equal(Math.max(...nearTrim.flatMap(f=>f.ring.map(p=>p[1]))),2098,'Trim elevation not reconciled');
const nearTrimMesh=r.architecture.filter(f=>f.id.startsWith('working-face-')&&f.kind==='trim'&&f.triangles.flat().every(p=>Math.abs(p[1]-ow.anchor[1])<.01&&p[0]>=ow.door.outer[0]-.01&&p[0]<=ow.door.outer[1]+.01));
assert.ok(nearTrimMesh.length>0);
assert.ok(Math.abs(Math.max(...nearTrimMesh.flatMap(f=>f.triangles.flat().map(p=>p[2])))-ow.anchor[2]-2098)<.001,'3D trim height mismatch');
assert.ok(db.derived_dimensions.some(x=>x.label==='Дверь: высота верхнего внешнего края наличника'&&x.value_mm===2098&&x.status==='confirmed'));
assert.equal(ow.unresolved.door_leaf_height,false);
assert.equal(ow.unresolved.door_leaf_bottom_clearance,false);
assert.equal(om.entrance.leaf_bottom_clearance_mm,null);
assert.equal(om.entrance.leaf_bottom_clearance_working_mm,10);
assert.equal(db.survey.entrance.leaf_bottom_clearance_working_mm,10);
assert.equal(ow.door.leaf.bottom_clearance_mm,10);
assert.equal(ow.door.leaf.bottom_clearance_status,'owner_authorized_estimate');
assert.ok(Math.abs(ow.door.leaf.bottom_z_mm-ow.anchor[2]-10)<.001);
assert.ok(db.derived_dimensions.some(x=>x.label==='Дверь: зазор под полотном'&&x.value_mm===10&&x.status==='calculated_unverified'));
const doorLeafZ=r.architecture.filter(a=>a.id.startsWith('office-detail-door-')).flatMap(a=>a.triangles.flat().map(p=>p[2]));
assert.ok(doorLeafZ.length>0);
assert.ok(Math.abs(Math.min(...doorLeafZ)-ow.anchor[2]-10)<.001,'3D door leaf bottom gap mismatch');
assert.ok(Math.abs(Math.max(...doorLeafZ)-Math.min(...doorLeafZ)-1956)<.001,'3D leaf height mismatch');
assert.ok(db.derived_dimensions.some(x=>x.label==='Дверь: высота полотна'&&x.value_mm===1956&&x.status==='confirmed'));
assert.equal(doorSurvey.status,'owner_confirmed','Office door hinge/opening answer not recorded');
assert.equal(doorSurvey.hinges_viewpoint,'office_facing_corridor','Hinge viewpoint incorrectly interpreted');
assert.deepEqual(db.survey.entrance.swing,doorSurvey,'Survey and room hinge information diverges');
assert.equal(doorSurvey.hinge_side,'left','Office door hinge must be left from inside the room');
assert.equal(doorSurvey.direction,'inward','Office door opens into the cabinet');
assert.equal(doorSurvey.fully_open_toward,'wall','Office door opens toward a wall');
assert.equal(doorSurvey.open_angle_deg,null,'Unmeasured door angle was invented');
assert.equal(ow.unresolved.door_swing,false,'Confirmed door direction still marked unknown');
assert.deepEqual(ow.door.leaf.hinge_plan_xy,[ow.door.inner[1],ow.anchor[1]],'Hinge is on wrong side of opening');
assert.equal(ow.door.leaf.open_angle_status,'calculated_unverified','Estimated arc mistaken for measured opening angle');
assert.equal(doorSurvey.opening_limit,'handle_contacts_wall');
assert.equal(ow.door.leaf.thickness_mm,34);
assert.equal(ow.door.leaf.thickness_status,'owner_measured');
assert.equal(ow.unresolved.door_leaf_thickness,false);
assert.ok(Math.abs(Math.hypot(...ow.door.leaf.mesh_plan_ring[0].map((v,i)=>v-ow.door.leaf.mesh_plan_ring[1][i]))-34)<.001,'Door leaf mesh thickness');
assert.equal(doorSurvey.working_handle_estimate.status,'owner_accepted_projection_inset_estimated');
assert.equal(doorSurvey.working_handle_estimate.projection_from_leaf_face_mm,60);
assert.equal(doorSurvey.working_handle_estimate.projection_status,'owner_accepted_working');
assert.equal(doorSurvey.working_handle_estimate.contact_inset_status,'visual_assumption_not_measured');
assert.equal(ow.unresolved.door_handle_geometry,false);
assert.equal(doorSurvey.open_angle_deg,null);
assert.ok(ow.door.leaf.handle_contact.angle_deg>90&&ow.door.leaf.handle_contact.angle_deg<100,'Owner reported slightly over 90 degrees');
assert.ok(Math.abs(ow.door.leaf.handle_contact.wall_gap_mm)<.001,'Estimated handle does not stop at wall');
assert.deepEqual(ow.door.leaf.mesh_plan_ring,ow.door.leaf.schematic_open_plan_ring,'3D and plan door opening diverge');
const doorArcs=result.working.plan_features.filter(x=>x.kind==='door_swing'&&x.entity_id==='office-detail-door');
assert.equal(doorArcs.length,1,'Missing or duplicated office door swing in apartment plan');
assert.equal(doorArcs[0].radius_mm,800,'Office door swing does not use confirmed door width');
assert.equal(ow.door.leaf.hinge_side,'right_from_corridor');
assert.equal(doorArcs[0].sweep,0,'Right-hinged swing must use reversed arc');
assert.deepEqual(doorArcs[0].points[1],[ow.door.inner[0],ow.anchor[1]],'Arc starts at wrong free end');
assert.ok(doorArcs[0].points[2][1]>doorArcs[0].points[0][1],'Office door swing should point into room');
assert.ok(doorArcs[0].points[2][0]>doorArcs[0].points[0][0],'Door must swing slightly past perpendicular toward sofa wall');
assert.ok(db.derived_dimensions.some(x=>x.label==='Дверь: направление открывания'&&x.status==='confirmed'),'Owner-confirmed opening still marked unknown');

assert.equal(ow.length_mm,om.plan.length_mm,'Office wall length mismatch');
assert.equal(ow.height_mm,om.plan.finished_ceiling_mm,'Office ceiling height mismatch');
assert.ok(Math.abs(ow.area_m2-15.694144)<.001,'Office floor area inconsistent');
officeNear(ow.door.inner[1]-ow.door.inner[0],om.entrance.inner_span_mm,'Office door width mismatch');
officeNear(ow.end.frame[1]-ow.end.frame[0],om.end_window.frame_width_mm,'End frame width mismatch');
officeNear(ow.side.frame[1]-ow.side.frame[0],om.side_window.frame_width_mm,'Side frame width mismatch');
officeNear(ow.end.head_z-ow.end.frame_bottom_z,om.end_window.frame_height_mm,'End frame height mismatch');
officeNear(ow.side.head_z-ow.side.frame_bottom_z,om.side_window.frame_height_mm,'Side frame height mismatch');
officeNear(ow.end.sill_z-ow.anchor[2],om.end_window.sill_top_z_mm,'End sill elevation mismatch');
officeNear(ow.side.sill_z-ow.anchor[2],om.side_window.sill_top_z_mm,'Side sill elevation mismatch');
officeNear(ow.pipes.axis_x_mm[1]-ow.pipes.axis_x_mm[0]-ow.pipes.diameter_mm,om.pipes.clear_gap_mm,'Pipe spacing mismatch');
officeNear(ow.pipes.z_extent_mm[1]-ow.pipes.z_extent_mm[0],ow.height_mm,'Pipe height mismatch');
officeNear(ow.exterior.left_thickness_mm,om.side_window.section.wall_thickness_mm,'Left outside wall thickness mismatch');
officeNear(ow.exterior.end_thickness_mm,om.end_window.section.wall_thickness_mm,'End outside wall thickness mismatch');
officeNear(ow.ceiling.height_mm,ow.height_mm,'Ceiling is not linked to room height');
const officeElevations=r.elevations.filter(e=>e.geometry?.room_id===office.id);
assert.deepEqual(new Set(officeElevations.map(e=>e.geometry.side)),new Set(['near','far','left','right']),'Incomplete office elevations');
for(const e of officeElevations)officeNear(e.geometry.height,ow.height_mm,'Elevation height inconsistent: '+e.geometry.side);
assert.ok(r.architecture.some(a=>a.id==='office-confirmed-ceiling'&&a.triangles.length),'Office ceiling surface absent');
assert.equal(r.windows.filter(w=>w.exterior_geometry_status&&[3434905,3437764].includes(w.id)).length,2,'Office window exterior details missing');
assert.equal(r.architecture.filter(a=>a.id.startsWith('office-envelope-')).length,8,'Exterior wall solid missing');
assert.equal(ow.dimension_audit.conflicts.length,0,'Office survey-geometry conflict');
assert.ok(ow.dimension_audit.records>=48,'Incomplete office dimensions');
assert.equal(ow.end.sill_thickness_mm,20);
assert.equal(ow.side.sill.thickness_mm,20);
assert.equal(ow.end.sill_thickness_status,'owner_accepted_working');
assert.equal(ow.side.sill.thickness_status,'owner_accepted_working');
assert.equal(ow.unresolved.sill_thickness,false);
assert.deepEqual(ow.end.front_projection_mm_by_end,[75,50]);
officeNear(ow.anchor[1]+ow.length_mm-ow.end.sill_front_y,75,'Left sill forward projection');
officeNear(ow.anchor[1]+ow.length_mm-ow.end.sill_front_y_right,50,'Right sill forward projection');
for(const id of ['office-detail-far-sill','office-detail-left-sill','bedroom-end-window-sill','bedroom-side-window-sill','living-window-sill']){
 const a=r.architecture.find(q=>q.id===id);assert.ok(a?.triangles.length,'Continuous sill missing: '+id);
 assert.equal(a.fascia_height_mm,50);assert.equal(a.material_id,'white-pvc-window-sill');
 const p=a.triangles.flat(),zs=p.map(v=>v[2]);officeNear(Math.max(...zs)-Math.min(...zs),50,'Sill fascia: '+id);
 assert.ok(new Set(zs.map(v=>v.toFixed(5))).size>6,'Rounded nose not tessellated: '+id);
 const f=r.plan_features.filter(q=>q.kind==='sill'&&q.entity_id===id);
 assert.equal(f.length,1,'Duplicate or missing sill plan contour: '+id);assert.deepEqual(f[0].points,a.plan_ring);
}

assert.ok(r.pvc_sill_contact_audit.some(a=>a.sill_id==='office-detail-far-sill'&&a.removed_coplanar_mm2>0),'Office sill/wall coplanar contact not resolved');
const photoOffice=r.photo_objects.filter(o=>Number(o.room)===office.id);
const officeSofa=photoOffice.find(o=>o.id===1008);
assert.ok(officeSofa&&officeSofa.parts.length===officeSofa.part_roles.length,'Office sofa must remain one canonical furniture object');
assert.equal(officeSofa.part_roles.filter(x=>x==='decorative_pillow').length,2,'Two floral pillows are visible in the original photographs');
assert.equal(officeSofa.part_roles.filter(x=>x==='folded_throw').length,3,'Folded throw must be represented by cloth layers');
assert.ok(officeSofa.parts.filter((p,i)=>officeSofa.part_roles[i]==='decorative_pillow'||officeSofa.part_roles[i]==='folded_throw').every(p=>p[1]>officeSofa.preview_bounds[0][1]+1100),'Pillows and throw must be at the desk end');
assert.equal(officeSofa.part_roles.filter(x=>x==='foot').length,4,'Four sofa feet');
assert.deepEqual(officeSofa.actual_dimensions_mm,[1030,2200,1020],'Office sofa measured dimensions changed');
assert.equal(officeSofa.upholstery_material.pattern,'none','Office sofa must be plain fabric');
// Regression: reopening previously restored obsolete arm bevels from the local survey.
const sofaSource=db.survey.photo_surveys.find(q=>q.room_id===4).objects.find(o=>o.id===1008);
for(const role of ['left_arm_panel','right_arm_panel','folding_backrest']){
 const p=officeSofa.parts[officeSofa.part_roles.indexOf(role)],source=sofaSource.parts[sofaSource.part_roles.indexOf(role)];
 assert.deepEqual(p[7],source[7],'Runtime must retain corrected source shape');
 assert.ok(!source[7].arm_panel_side&&!source[7].backrest_front_profile&&!source[7].bottom_inset_start&&!source[7].bottom_inset_end,'Obsolete upholstery deformation in canonical survey');
}
{const clone=JSON.parse(JSON.stringify(db));engine.openDatabase({},clone);assert.deepEqual(clone.records.photo_objects.find(q=>q.id===1008).parts,officeSofa.parts,'Reopening must not restore obsolete upholstery geometry');}

// Owner correction: rectangular arm panels, real raised side-face piping and no legacy fabric grid.
for(const role of ['left_arm_panel','right_arm_panel']){
 const p=officeSofa.parts[officeSofa.part_roles.indexOf(role)],m=p[7];
 assert.deepEqual(p.slice(3,6),[1030,95,585]);
 assert.ok(!m.arm_panel_side&&!m.bottom_inset_start&&!m.bottom_inset_end&&!m.pillow_lean,'Arm panel must not be tapered or warped');
 assert.ok(m.radius_mm<=5&&m.edge_seams.length===2&&m.edge_seams.every(s=>s.axis===1&&s.radius_mm>=4&&s.inset_fraction>=2),'Arm piping must be raised and visible on both side faces');
 const mesh=engine.smoothUpholsteryVertices(p,[76,120,135,255]);
 const piping=mesh.filter(v=>v[6][0]<65);
 for(const sign of [-1,1]){
  const face=p[1]+(sign>0?p[4]:0),side=piping.filter(v=>Math.abs(v[1]-face)<3);
  assert.ok(side.length>100,'Missing exposed side piping');
  for(const axis of [0,2])assert.ok(Math.max(...side.map(v=>v[axis]))-Math.min(...side.map(v=>v[axis]))>p[axis+3]-35,'Piping does not encircle arm panel');
 }
}
assert.ok(read('office-update-loader.js').includes('plainSofa&&this.flattenSofaAtlasPixels'),'Legacy fabric atlas must be flattened');
assert.ok(read('office-update-loader.js').includes('return source*(.86+.25*max(dot(normalize(n)'),'Blue upholstery must bypass periodic material sampling');
assert.equal(officeSofa.parts.filter(p=>p[7]?.shape==='smooth_upholstery').length,13,'Missing upholstered and folded textile surfaces');

assert.equal(officeSofa.parts.filter(p=>p[7]?.pillow_softness>0).length,2,'Office sofa must have two stuffed back cushions, not rectangular blocks');
const officeBackCushions=officeSofa.parts.filter(p=>p[7]?.sewn_back_cushion).sort((a,b)=>a[1]-b[1]);
assert.equal(officeBackCushions.length,2);
assert.ok(officeBackCushions.every(p=>p[5]===officeSofa.owner_measurements_mm.back_cushion_own_height));
const cushionMeshes=officeBackCushions.map(p=>engine.smoothUpholsteryVertices(p,[76,120,135,255])
 .filter(v=>Math.abs(v[2]-p[2]-p[5]/2)<10));
assert.ok(cushionMeshes.every(mesh=>mesh.length>0),'Missing cushion cross-section');
const seamGap=Math.min(...cushionMeshes[1].map(v=>v[1]))-Math.max(...cushionMeshes[0].map(v=>v[1]));
assert.ok(seamGap>=0&&seamGap<8,'Cushions must meet at a narrow seam without a visible slot or interpenetration');
assert.ok(officeSofa.parts.filter((p,i)=>officeSofa.part_roles[i].startsWith('integrated_seat')).every(p=>Math.abs(p[2]+p[5]-ow.anchor[2]-405)<.01),'Integrated seat top must remain 405 mm above floor');
for(const p of officeSofa.parts.filter(p=>p[7]?.shape==='smooth_upholstery')){
 const verts=engine.smoothUpholsteryVertices(p,[84,129,140,255]);
 assert.ok(verts.length>1000&&verts.length%3===0,'Smooth upholstery mesh must be triangulated');
 assert.ok(verts.every(v=>v.slice(0,6).every(Number.isFinite)&&Math.abs(Math.hypot(...v.slice(3,6))-1)<1e-8),'Invalid smooth upholstery normals');
 for(let j=0;j<3;j++)assert.ok(verts.every(v=>v[j]>=p[j]-1e-6&&v[j]<=p[j]+p[j+3]+1e-6),'Upholstery mesh exceeds canonical bounds');
}
assert.ok(read('office-update-loader.js').includes('window.HomeTwinWorking.smoothUpholsteryVertices(q,rgb(q[6]))'),'Shared 3D renderer bypasses smooth sofa surfaces');

// Owner-directed removal d591f64a: reject resurrected items, while checking
// each retained object by identity, not a stale aggregate count.
const removedOfficeIds=[1011,1013,14021,14022],retainedOfficeIds=[1008,1009,1010,1012,1014,14024,14015,14016,14017,14018,14019,14020,14023];
for(const id of removedOfficeIds)assert.ok(!photoOffice.some(o=>o.id===id),'Owner-rejected office item restored: '+id);
const officeArchiveRule=db.meta.archive_triangle_exclusions.find(q=>q.asset_id===22);
assert.ok(officeArchiveRule&&!geometry.skipObjects.has(22),'Mixed archive group must retain non-office geometry');
const cut=officeArchiveRule.min_world_mm;
assert.ok(geometry.dropTriangle([[400,cut+50,0],[500,cut+50,0],[400,cut+50,100]],22),'Obsolete entrance-side archive triangle retained');
assert.ok(!geometry.dropTriangle([[100,cut-100,0],[200,cut-100,0],[100,cut-100,100]],22),'Unrelated archive geometry removed');
assert.ok(!geometry.dropTriangle([[400,cut+50,0],[500,cut+50,0],[400,cut+50,100]],1010),'Synthesizer geometry removed');
assert.ok(r.objects.find(o=>o.id===22).outline.flat().every(p=>p[1]<=cut),'Archive plan footprint still contains removed portion');
for(const id of retainedOfficeIds)assert.ok(photoOffice.some(o=>o.id===id&&o.parts?.length),'Retained office item missing or empty: '+id);
const restoredShelf=photoOffice.find(o=>o.id===1014);
assert.equal(restoredShelf.parts.length,11,'Restored office shelf lost source components');
assert.deepEqual(restoredShelf.owner_measurements_mm,{width:720,depth:293,overall_height:1730});
assert.deepEqual(restoredShelf.actual_dimensions_mm,[293,720,1730]);
assert.ok(restoredShelf.preview_bounds[1].every((v,i)=>Math.abs(v-restoredShelf.preview_bounds[0][i]-[293,720,1730][i])<.001),'Restored shelf geometry differs from measurements');
// Architectural plans are not interior decoration inventories. Retain the objects in 3D.
const planRoles=new Set(['furniture','fixed_equipment','visual_only','overhead','inset']);
assert.ok(r.photo_objects.every(o=>planRoles.has(o.plan_role)),'Photo object lacks canonical drawing visibility');
for(const o of r.photo_objects){
 const role=engine.drawingProjectionRole(o,'plan'),elevation=engine.drawingProjectionRole(o,'elevation');
 if(o.plan_role==='overhead'){
  assert.equal(role,'overhead');assert.ok(o.plan_rings?.length&&o.parts?.length,'Overhead projection must have canonical geometry');
 }else if(o.plan_role==='inset'){
  assert.equal(role,null);assert.ok(r.photo_objects.some(p=>p.id===o.parent_cabinet_id&&p.room===o.room&&p.plan_role==='furniture'),'Inset must have a visible host footprint');
 }else if(o.plan_role==='visual_only'){assert.equal(role,null);assert.equal(elevation,null);}
 else assert.equal(role,'outline');
 if(o.plan_role!=='visual_only')assert.equal(elevation,'outline');
 if(['overhead','inset'].includes(o.plan_role))assert.ok(r.elevations.some(e=>e.geometry?.object_details?.some(d=>d.id===o.id&&d.rings?.length)),'Missing canonical elevation projection '+o.id);
}
assert.equal(engine.drawingProjectionRole({plan_role:'unknown'},'plan'),null);
assert.equal(engine.drawingProjectionRole({plan_role:'unknown'},'elevation'),null);

const visualOnlyNames=['Синий ковёр','Две картины за спинкой дивана','Подвесной светильник'];
for(const name of visualOnlyNames){
 const o=photoOffice.find(x=>x.name===name);
 assert.equal(o?.plan_role,'visual_only','Decor wrongly included on architectural drawing: '+name);
 assert.ok(o?.parts?.length,'Decor was removed from the canonical 3D source: '+name);
}
assert.ok(photoOffice.some(x=>x.name==='Сине-зелёный диван'&&x.plan_role==='furniture'),'Sofa vanished from drawing');
assert.ok(photoOffice.some(x=>x.name==='Рабочий стол'&&x.plan_role==='furniture'),'Desk vanished from drawing');

const desk=photoOffice.find(x=>x.id===14015);
assert.ok(desk,'Office adjustable desk missing from canonical photo objects');
assert.equal(desk.height_adjustable,true,'Adjustable office desk was changed to fixed-height furniture');
assert.deepEqual(desk.owner_measurements_mm,{width:2000,depth:700,tabletop_thickness:40},'Owner-measured desk tabletop changed');
assert.deepEqual(desk.actual_dimensions_mm,[2000,700,null],'Adjustable office desk must keep tabletop dimensions separate from its changing overall height');
assert.equal(desk.height_adjustment.current_height_mm,710,'Owner-approximate current desk height changed');
assert.equal(desk.height_adjustment.current_height_status,'owner_approximate','Desk height incorrectly certified as exactly measured');
assert.equal(desk.height_adjustment.min_height_mm,null,'Desk minimum adjustable height was invented');
assert.equal(desk.height_adjustment.max_height_mm,null,'Desk maximum adjustable height was invented');
const tabletop=desk.parts.find(p=>Math.abs(p[3]-2000)<.01&&Math.abs(p[4]-700)<.01&&Math.abs(p[5]-40)<.01);
assert.ok(tabletop,'Measured 2000 x 700 x 40 mm tabletop was not reconstructed in 3D');
assert.ok(Math.abs(tabletop[2]+tabletop[5]-ow.anchor[2]-710)<.01,'Working 3D tabletop surface differs from approximate 710 mm height');

const deskEquipment=photoOffice.find(x=>x.id===14019);
assert.ok(deskEquipment?.parts?.length,'Office desktop accessories missing');
const tabletopZ=tabletop[2]+tabletop[5];
assert.ok(Math.abs(Math.min(...deskEquipment.parts.map(p=>p[2]))-tabletopZ)<.01,'Office desktop accessories float above or penetrate the tabletop');
assert.ok(Math.abs(deskEquipment.preview_bounds[0][2]-tabletopZ)<.01,'Desktop equipment bounds diverge from tabletop support');
const piano=photoOffice.find(x=>x.id===1010);
assert.ok(piano&&piano.plan_role==='furniture'&&piano.parts.length>0,'Piano must remain a standalone movable object in plan and 3D');
assert.equal(piano.actual_dimensions_mm,null,'Unmeasured piano dimensions were converted into certified physical sizes');
// The number of tessellated parts may legitimately change during reconstruction.
 // Every retained ID above must still have real geometry; do not certify a
 // mesh merely because an arbitrary aggregate part count matches an archive.
 assert.ok(photoOffice.filter(o=>o.id!==1008).every(o=>o.parts.every(p=>p.slice(0,6).every(Number.isFinite)&&p.slice(3,6).every(v=>v>0))),'Invalid retained office part dimensions');
for(const [id,dims,actual,side] of [[1012,[800,67,500],[800,67,500],'far'],[14024,[67,400,500],[67,400,500],'left']]){
 const o=photoOffice.find(q=>q.id===id);
 assert.equal(o.plan_role,'fixed_equipment');
 assert.deepEqual(o.actual_dimensions_mm,actual);
 assert.deepEqual(o.preview_bounds[1].map((v,i)=>Math.round(v-o.preview_bounds[0][i])),dims);
 assert.ok(r.elevations.some(e=>e.geometry?.room_id===4&&e.geometry.side===side&&e.geometry.object_details.some(q=>q.id===id)),'Radiator absent from elevation');
 const item=r.inventory.items.find(q=>q.id==='photo-'+id);
 assert.deepEqual(item.actual_dimensions_mm,actual,'Radiator owner measurements lost');
 assert.equal(o.actual_depth_mm,67,'Radiator body depth derived from wall distances');
 assert.equal(o.actual_wall_clearance_mm,6,'Radiator rear clearance');
 assert.equal(o.wall_to_front_mm,73,'Radiator wall projection');
 assert.equal(o.working_floor_clearance_mm,117,'Owner approximate clearance');
 assert.equal(o.floor_clearance_status,'owner_approximate');
 assert.equal(o.actual_floor_clearance_mm,null,'Approximate clearance must not be certified exact');
 assert.ok(Math.abs(o.preview_bounds[0][2]-ow.anchor[2]-117)<.001,'Radiator floor clearance in 3D');
 assert.ok(Math.abs(o.preview_bounds[1][2]-ow.anchor[2]-617)<.001,'Radiator upper edge in 3D');
 const [lo,hi]=o.preview_bounds, [ax,ay]=ow.anchor;
 const wall=ay+ow.length_mm;
 assert.ok(Math.abs((side==='far'?wall-hi[1]:lo[0]-ax)-6)<.001,'Rear clearance in model');
 assert.ok(Math.abs((side==='far'?wall-lo[1]:hi[0]-ax)-73)<.001,'Front projection in model');
}
assert.equal(r.architecture.filter(q=>q.id.startsWith('office-radiator-connection-')&&q.field_verified===false).length,4,'Radiator visual branch routing');
assert.ok(photoOffice.every(o=>o.plan_rings?.length&&o.plan_rings.every(r=>r.length>=3&&r.flat().every(Number.isFinite))),'Invalid office furniture plan');
assert.ok(!photoOffice.some(o=>o.id===14021||o.name==='Растения на подоконнике'),'Owner-removed sill plants restored');
assert.ok(!db.survey.photo_surveys.find(q=>q.room_id===4).objects.some(o=>o.id===1021),'Removed plants remain in active survey');
assert.ok(db.survey.photo_surveys.find(q=>q.room_id===4).owner_excluded_object_ids.includes(1021),'Permanent removal policy missing');
assert.equal(ow.photo_reconstruction.verified,false,'Visual estimates must not be presented as photogrammetry');
const roomDims=r.measurements.filter(d=>d.room_id===office.id);
for(const label of ['Ширина у входа','Ширина у окна','Длина','Правая стена','Между наличниками','От двери до блока','Боковой оконный блок','До бокового окна'])assert.ok(roomDims.some(d=>d.label===label),'Office dimension omitted: '+label);

const bath=r.rooms.find(x=>x.id===2);
const seatedAdult=result.photo_layer.objects.find(q=>q.id===190018);
assert.ok(seatedAdult&&seatedAdult.room===2&&seatedAdult.parts.length>=18,'Full seated adult diagnostic absent from shared 3D');
assert.ok(!r.photo_objects.some(q=>q.id===190018)&&!r.inventory.items.some(q=>q.source_id===190018),'Diagnostic human is not an actual apartment fixture');
assert.equal(seatedAdult.profile.sitting_height_mm,906);
assert.equal(seatedAdult.profile.shoulder_breadth_mm,465);
assert.deepEqual(seatedAdult.diagnostic.contacts,[],'Representative seated adult must not intersect surrounding bathroom fixtures');
assert.equal(seatedAdult.diagnostic.estimated_forward_clearance_needed_mm,0,'Seated adult requires additional clearance');
const audit=r.bathroom_geometry_audit;
assert.ok(bath&&audit,'Bathroom audit missing');
assert.equal(audit.elevation_count,8);
assert.equal(audit.opening_count,3,'Door, window and service hatch must share the same opening register');
const floorRing=r.floors.find(q=>q.id===bath.geometry.floor_id)?.rings?.[0];
assert.ok(floorRing?.length===12,'Unexpected bathroom architectural wall contour');
const bathroomDoorSource=r.objects.find(q=>q.id===63)?.opening_observation;
assert.equal(bathroomDoorSource?.source,'owner_confirmed','Owner-confirmed bathroom door direction not saved');
assert.equal(bathroomDoorSource.viewpoint,'bathroom_facing_corridor');
assert.equal(bathroomDoorSource.direction,'outward_to_corridor');
assert.equal(bathroomDoorSource.hinge_side_from_bathroom,'left');
assert.equal(bathroomDoorSource.actual_open_angle_deg,null,'Unmeasured actual door angle falsely certified');
const bathroomDoorOpening=bath.geometry.openings.find(q=>q.kind==='door'&&q.side==='entrance');
const bathroomDoorSwing=bathroomDoorOpening?.swing;
const bathroomArc=r.plan_features.find(q=>q.kind==='door_swing'&&q.entity_id==='bathroom-door-63');
assert.ok(bathroomDoorSwing&&bathroomArc,'Bathroom door swing missing from the canonical drawing');
assert.equal(bathroomDoorSwing.source,'owner_confirmed');
assert.equal(bathroomDoorSwing.direction,'outward_to_corridor');
assert.equal(bathroomDoorSwing.hinge_side_from_bathroom,'left');
assert.equal(bathroomDoorSwing.actual_open_angle_deg,null,'Estimated 90-degree swing presented as a measurement');
assert.equal(bathroomDoorSwing.schematic_angle_deg,90);
assert.equal(bathroomArc.status,'owner_confirmed_direction_hinge_schematic_angle');
assert.equal(bathroomArc.sweep,1,'Door arc must sweep clockwise from the closed leaf toward the outward corridor');
assert.equal(r.plan_features.filter(q=>q.entity_id==='bathroom-door-63'&&q.kind==='door_swing').length,1,'Duplicate bathroom swing');
const [bathHinge,bathClosed,bathOpen]=bathroomArc.points;
// Keep the full archived opening observation and the fitted leaf distinct.
assert.ok(Math.hypot(...bathroomDoorSwing.hinge_world_xy_mm.map((v,i)=>v-floorRing[3][i]))<.001,'Bathroom archive hinge-side return moved');
assert.ok(Math.hypot(...bathroomDoorSwing.free_edge_closed_world_xy_mm.map((v,i)=>v-floorRing[2][i]))<.001,'Bathroom archive opposite return moved');
assert.ok(Math.abs(Math.hypot(...bathroomDoorSwing.hinge_world_xy_mm.map((v,i)=>v-bathroomDoorSwing.free_edge_closed_world_xy_mm[i]))-(bathroomDoorOpening.end_mm-bathroomDoorOpening.start_mm))<.001,'Bathroom archive opening and elevation widths diverged');
assert.ok(Math.abs(bathroomDoorSwing.schematic_open_end_world_xy_mm[0]-bathroomDoorSwing.hinge_world_xy_mm[0]-(bathroomDoorOpening.end_mm-bathroomDoorOpening.start_mm))<.001);
assert.equal(bathroomDoorSwing.schematic_open_end_world_xy_mm[1],bathroomDoorSwing.hinge_world_xy_mm[1]);
const bathPose=bathroomDoorOpening.working_kinematic_reference;
assert.equal(bathPose.actual_hinge_xy_mm,null);assert.equal(bathPose.field_verified,false);
assert.deepEqual(bathroomArc.points,bathPose.points,'Active plan and fitted leaf use different pivots');
assert.ok(bathOpen[0]>bathHinge[0]+600&&Math.abs(bathOpen[1]-bathHinge[1])<.001,'Bathroom door must swing outward into corridor (+X)');
assert.ok(Math.abs(bathroomArc.radius_mm-bathPose.leaf_width_mm)<.001,'Active arc must describe leaf, not archived opening width');
assert.ok(bathHinge[1]>bathClosed[1],'Working pivot must stay on owner-confirmed hinge side');
const bathroomDoorElevation=r.elevations.find(q=>q.id==='bathroom-elevation-entrance');
assert.ok(bathroomDoorElevation,'Bathroom door wall drawing missing');
assert.deepEqual(bathroomDoorElevation.geometry.opening.swing,bathroomDoorSwing,'Door wall elevation and canonical room opening disagree');
assert.deepEqual(bathroomDoorElevation.geometry.opening.working_kinematic_reference,bathPose,'Elevation must retain the fitted assembly reference separately');
assert.ok(bathroomDoorElevation.measurements.some(q=>q[0]==='Открывание'&&q[1]==='Наружу в коридор; петли слева из ванной'&&q[2]==='подтверждено владельцем'),'Bathroom door confirmation absent from wall drawing');

const wallSpecs=[['bath',0,1],['entrance',1,3],['step',3,4],['vanity_right',4,5],['vanity_back',5,6],['window',8,0],['shaft_long',6,7],['shaft_return',7,8]];
const solid3D=result.working.surfaces.filter(f=>['architecture','wall','reveal','frame'].includes(f.kind));
const sub3=(a,b)=>a.map((v,i)=>v-b[i]);
const cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot3=(a,b)=>a.reduce((z,v,i)=>z+v*b[i],0);
function intersectsRay(origin,dir,triangle,limit=450){
 const [p,q,t]=triangle,e1=sub3(q,p),e2=sub3(t,p),h=cross3(dir,e2),a=dot3(e1,h);
 if(Math.abs(a)<1e-8)return false;
 const f=1/a,s=sub3(origin,p),u=f*dot3(s,h);
 if(u<-.001||u>1.001)return false;
 const v=f*dot3(dir,cross3(s,e1));
 if(v<-.001||u+v>1.001)return false;
 const dst=f*dot3(e2,cross3(s,e1));
 return dst>.01&&dst<limit;
}
const ceilingZero=bath.geometry.ceiling.world_z_mm-bath.geometry.ceiling.height_mm;
for(const [wall,a,b] of wallSpecs){
 const p=floorRing[a],q=floorRing[b],len=Math.hypot(q[0]-p[0],q[1]-p[1]),outward=[(q[1]-p[1])/len,(p[0]-q[0])/len,0];
 const op=bath.geometry.openings.find(e=>e.side===wall);
 for(const u of [.1,.25,.5,.75,.9])for(const height of [500,1250,2200]){
  const mid=[p[0]+u*(q[0]-p[0]),p[1]+u*(q[1]-p[1]),ceilingZero+height];
  const origin=[mid[0]-outward[0]*150,mid[1]-outward[1]*150,mid[2]];
  const blocked=solid3D.some(f=>intersectsRay(origin,outward,f.pts));
  const opening=!!op&&u*len>op.start_mm+5&&u*len<op.end_mm-5&&height>op.bottom_mm+5&&height<op.top_mm-5;
  assert.equal(blocked,!opening,'Bathroom 3D wall opening or gap mismatch: '+wall+' '+u+' '+height);
 }
}

const glazing=r.architecture.find(a=>a.id==='bathroom-window-glazing');
assert.ok(glazing&&glazing.triangles.length===2,'Bathroom glazing omitted in 3D');
assert.ok(glazing.color?.length===4&&glazing.color[3]<255,'Glazing is not transparent');
assert.equal(glazing.plane_status,'window_depth_visual_estimate_not_measured');
const glassPoints=glazing.triangles.flat();
const axisMin=i=>Math.min(...glassPoints.map(p=>p[i])),axisMax=i=>Math.max(...glassPoints.map(p=>p[i]));
const opening=bath.geometry.openings.find(o=>o.kind==='window');
assert.ok(Math.abs((axisMax(1)-axisMin(1))-(opening.end_mm-opening.start_mm))<3,'Window glazing width mismatch');
assert.ok(Math.abs((axisMax(2)-axisMin(2))-(opening.top_mm-opening.bottom_mm))<.01,'Window glazing height mismatch');
// Real photo evidence is scoped to the bathroom's two supplied images.
// Estimated finishes and fixtures must remain explicitly unverified.
const bathPhotos=db.survey.photo_surveys.find(s=>s.room_id===2);
assert.equal(bathPhotos?.source_count,13,'Bathroom source photo inventory is incomplete');
assert.equal(new Set(bathPhotos.reference_files).size,13,'Bathroom photo identity or de-duplication changed');
assert.equal(r.bathroom_photo_review.full_room_identical,false,'Unverified bathroom cannot be marked identical');
assert.equal(r.bathroom_photo_review.dimension_confidence,'visual_estimate_only','Photo dimensions mislabeled as measured');
assert.equal(r.photo_objects.filter(q=>q.room===2).length,26,'Bathroom photographed equipment or door glazing missing');
for(const id of Array.from({length:25},(_,i)=>1015+i)){
 const fixture=r.photo_objects.find(q=>q.id===id);
 assert.ok(fixture?.parts?.length,'Missing photographed bathroom element: '+id);
 if(fixture.owner_measurement?.source==='owner_measured'){
  const m=fixture.owner_measurement;
  assert.ok([m.width,m.depth,m.height].every(v=>Number.isFinite(v)&&v>0),'Invalid owner fixture measurement: '+id);
  assert.deepEqual(fixture.actual_dimensions_mm,[m.width,m.depth,m.height],'Owner fixture measurement lost: '+id);
  const item=r.inventory.items.find(x=>x.source_id===id&&x.source==='photo');
  assert.deepEqual(item?.actual_dimensions_mm,fixture.actual_dimensions_mm,'Fixture inventory measurement differs: '+id);
 }else if(id===1020){
  const m=r.bathroom_shaft_survey.countertop_measurement_mm;
  assert.equal(m.source,'owner_measured');
  assert.deepEqual(fixture.actual_dimensions_mm,[null,null,m.thickness],'Only measured countertop thickness may be asserted');
 }else if(id===1032){
  const m=r.bathroom_shaft_survey.hatch_dimensions_mm;
  assert.equal(m.source,'owner_measured');
  assert.deepEqual(fixture.actual_dimensions_mm,[null,m.width,m.height],'Only measured hatch width and height may be asserted; recess depth unknown');
 }else if(fixture.actual_dimensions_mm!==null){assert.ok([1020,1032].includes(id),'Unexpected partially measured fixture: '+id);assert.deepEqual(fixture.actual_dimensions_mm,id===1020?[null,null,27]:[null,400,305]);const item=r.inventory.items.find(x=>x.source_id===id&&x.source==='photo');assert.deepEqual(item?.actual_dimensions_mm,fixture.actual_dimensions_mm);}else assert.equal(fixture.actual_dimensions_mm,null,'Unmeasured fixture size was asserted: '+id);
 assert.equal(fixture.actual_coordinates_mm,null,'Unmeasured fixture coordinates asserted: '+id);
 assert.notEqual(fixture.field_verified,true,'Photographic estimate mislabeled as measured: '+id);
}
const photographedDoor=r.objects.find(q=>q.id===63);
const photographedDoorGlass=r.photo_objects.find(q=>q.id===1040);
assert.ok(photographedDoor&&photographedDoorGlass,'Bathroom door photographic detail missing');
assert.equal(photographedDoor.name,'Дверь ванной — деревянная с матовой вставкой','Archive door still has placeholder name');
assert.equal(photographedDoorGlass.parent_source_id,63,'Door glass not linked to its canonical parent');
assert.equal(photographedDoorGlass.plan_role,'visual_only','Door glass must not become a second wall');
assert.equal(photographedDoorGlass.geometry_status,'visual_estimate_not_measured','Door pane estimate mislabeled as measured');
assert.equal(photographedDoorGlass.actual_dimensions_mm,null,'Invented measured bathroom door glass dimensions');
assert.deepEqual(photographedDoorGlass.persistent_photo_refs,['bath-photo-09','bath-photo-10']);
assert.ok(photographedDoorGlass.parts.length===1&&photographedDoorGlass.parts[0][0]<photographedDoor.min[0],'Door glazing must be visible from inside bathroom');
assert.ok(r.inventory.items.some(q=>q.source_id===1040),'Bathroom glass detail absent from shared inventory');
assert.ok(db.meta.skip_asset_ids.includes(63),'Bathroom legacy mesh still active');
assert.equal(photographedDoorGlass.render_suppressed_by,'bath-door-photo-09');
const bathPhotoFaces=r.architecture.filter(q=>q.id.startsWith('bath-door-photo-'));
assert.ok(bathPhotoFaces.some(q=>q.id==='bath-door-photo-leaf-upper-glazing')&&bathPhotoFaces.some(q=>q.id==='bath-door-photo-leaf-lower-glazing'),'Both frosted glass sections must exist');
assert.ok(bathPhotoFaces.some(q=>q.id.includes('-texture-'))&&bathPhotoFaces.some(q=>q.id.includes('-handle-lever')),'Door finish or hardware missing');
assert.ok(geometry.skipObjects.has(63)&&geometry.skipObjects.has(57),'Archived door meshes still active');
const bathProfile=photographedDoor.photo_review.surface_profile;
assert.deepEqual(bathProfile.grid_size,[16,32]);
assert.ok(Object.values(bathProfile.samples).every(s=>s.grid.length===512&&/^[0-9a-f]+$/.test(s.grid)),'Invalid photo sample grid');
assert.ok(bathPhotoFaces.some(q=>q.id.includes('-joint-')),'Panel grooves must not be holes through the leaf');
assert.ok(bathPhotoFaces.every(q=>q.field_verified===false),'Photo estimates treated as verified dimensions');
assert.ok(result.working.surfaces.some(q=>q.entity_id==='bath-door-photo-leaf-upper-glazing'),'New bathroom leaf missing from shared 3D');
const photographedVanity=r.photo_objects.find(q=>q.id===1015);
assert.ok(photographedVanity.parts.length>=14,'Two drawers and two-handle faucet details omitted');
assert.ok(photographedVanity.part_shapes.includes('basin'),'Inset curved sink omitted');
assert.ok(photographedVanity.parts.filter(q=>q[6]==='#e5dac6').length===2,'Two cream drawer fronts not represented');
const photographedSpeaker=r.photo_objects.find(q=>q.id===1019);
assert.equal(photographedSpeaker.plan_role,'visual_only','Speaker must not clutter architectural drawing');
assert.ok(photographedSpeaker.parts.some(q=>q[7]?.shape==='cylinder'),'Speaker lacks cylindrical 3D geometry');
assert.equal(r.wall_finishes.filter(x=>x.room_id===2).length,8,'Eight photographed wall finishes must be present');
const tileProfile=r.bathroom_tile_profile;
assert.equal(tileProfile.render_mode,'single_canonical_tile_grid_with_integrated_relief');
assert.equal(tileProfile.secondary_bevel_mesh_enabled,false);
assert.ok(tileProfile&&tileProfile.kind==='glazed_ceramic_pillowed_surface','Bathroom glazing lacks a canonical source record');
assert.deepEqual(tileProfile.measured_tile_dimensions_mm,[180,115]);
assert.equal(tileProfile.measured_grout_mm,3);
assert.equal(tileProfile.measured_material_dimensions_source,'owner_measured_2026-12-11');
assert.equal(tileProfile.profile_field_verified,false,'Tile relief profile cannot be called measured');
assert.equal(tileProfile.grout_surface_offset_working_mm,1.5);
assert.ok(tileProfile.face_raise_from_grout_working_mm>tileProfile.edge_raise_from_grout_working_mm,'Pillowed bathroom tiles lost raised faces');
const bathroomWallFinishes=r.wall_finishes.filter(x=>x.room_id===2);
const photoFinishedSides=new Set(bathroomWallFinishes.map(x=>x.side));
assert.deepEqual(photoFinishedSides,new Set(['bath','entrance','step','vanity_right','vanity_back','window','shaft_long','shaft_return']));
for(const finish of bathroomWallFinishes){
 assert.equal(finish.field_verified,true,'Owner-confirmed tile dimensions missing');
 assert.equal(finish.actual_tile_width_mm,180);
 assert.equal(finish.actual_tile_height_mm,115);
 assert.equal(finish.actual_grout_mm,3);
 assert.equal(finish.tile_width_mm,180);
 assert.equal(finish.tile_height_mm,115);
 assert.equal(finish.grout_mm,3);
 assert.equal(finish.layout_verified,false,'Tile layout origin is not measured');
 for(const part of ['grout','tile']){
  const surface=r.architecture.find(q=>q.id==='bathroom-photo-finish-'+finish.side+'-'+part);
  assert.ok(surface?.render_only&&surface.triangles.length,'3D tile finish not generated: '+finish.side+' '+part);
  assert.ok(surface.triangles.flat(2).every(Number.isFinite),'Invalid tile finish triangles');
  assert.equal(surface.field_verified,false,'3D finish geometry must not claim owner-measured surface shape');
 }
 assert.ok(!r.architecture.some(q=>q.id==='bathroom-photo-finish-'+finish.side+'-bevel'),'Duplicate tile outline resurfaced: '+finish.side);
 const front=r.architecture.find(q=>q.id==='bathroom-photo-finish-'+finish.side+'-tile');
 const grout=r.architecture.find(q=>q.id==='bathroom-photo-finish-'+finish.side+'-grout');
 assert.ok(front.tile_modules?.length>0,'Missing canonical module ranges');
 assert.equal(front.triangle_colors.length,front.triangles.length,'Ceramic facet colors must follow the actual geometry');
 assert.ok(new Set(front.triangle_colors.map(c=>c.join(','))).size>=3,'Rounded ceramic shading missing');
 assert.equal(front.tile_modules.reduce((n,m)=>n+m.triangle_count,0),front.triangles.length,'Untracked or overlapping ceramic facet ranges');
 assert.ok(grout.triangles.length>0&&front.triangles.length>0,'Missing canonical tile layers');
 // Tile and grout must partition the wall, not overlap in projection.
 const wallGeometry=r.elevations.find(e=>e.geometry?.side===finish.side&&e.geometry.room_id===2).geometry;
 const [s0,s1]=({bath:[0,1],entrance:[1,3],step:[3,4],vanity_right:[4,5],vanity_back:[5,6],window:[8,0],shaft_long:[6,7],shaft_return:[7,8]})[finish.side];
 const pa=floorRing[s0],pb=floorRing[s1],L=Math.hypot(pb[0]-pa[0],pb[1]-pa[1]),tx=(pb[0]-pa[0])/L,ty=(pb[1]-pa[1])/L;
 const area2=t=>{const a=t[0],b=t[1],c=t[2],u=b.map((v,j)=>v-a[j]),v=c.map((n,j)=>n-a[j]);return Math.abs((u[0]*tx+u[1]*ty)*v[2]-u[2]*(v[0]*tx+v[1]*ty))/2;};
 const expectedArea=wallGeometry.details.filter(d=>d.kind==='wall').reduce((n,d)=>{const u=d.ring.map(v=>v[0]),h=d.ring.map(v=>v[1]);return n+(Math.max(...u)-Math.min(...u))*(Math.max(...h)-Math.min(...h));},0);
 const renderedArea=[...front.triangles,...grout.triangles].reduce((n,tri)=>n+area2(tri),0);
 assert.ok(Math.abs(renderedArea-expectedArea)<1,'Tile and grout areas do not partition wall '+finish.side);

 assert.ok(front.triangles.every(t=>{
  const a=t[0],b=t[1],c=t[2];
  const n=[(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])];
  // Every bathroom wall is traversed CCW, so the inward normal is (-ty,+tx).
  const [sa,sb]=({bath:[0,1],entrance:[1,3],step:[3,4],vanity_right:[4,5],vanity_back:[5,6],window:[8,0],shaft_long:[6,7],shaft_return:[7,8]})[finish.side];
  const va=floorRing[sa],vb=floorRing[sb],dx=vb[0]-va[0],dy=vb[1]-va[1];
  return n[0]*(-dy)+n[1]*dx>0;
 }),'Bathroom tiled faces point away from interior: '+finish.side);
}
// Validate the *rendered* geometry, not only the recorded tile dimensions.
const bathTileFace=r.architecture.find(q=>q.id==='bathroom-photo-finish-bath-tile');
const bathTileQuads=[];
for(const m of bathTileFace.tile_modules){
 const pts=bathTileFace.triangles.slice(m.first_triangle,m.first_triangle+m.triangle_count).flat(),xs=pts.map(q=>q[0]),zs=pts.map(q=>q[2]-ceilingZero),ys=pts.map(q=>q[1]);
 bathTileQuads.push({u:Math.min(...xs)-floorRing[0][0],h:Math.min(...zs),w:Math.max(...xs)-Math.min(...xs),height:Math.max(...zs)-Math.min(...zs),relief:Math.max(...ys)-Math.min(...ys),decorative:m.decorative_variant});
}
const fullTileFaces=bathTileQuads.filter(q=>Math.abs(q.w-180)<.01&&Math.abs(q.height-115)<.01);
assert.ok(fullTileFaces.length>30,'Bathroom tiles have too few full 180×115-mm nominal faces');
assert.ok(fullTileFaces.filter(m=>!m.decorative).every(m=>Math.abs(m.relief-(tileProfile.face_raise_from_grout_working_mm-tileProfile.edge_raise_from_grout_working_mm))<.01),'Integrated tile bevel relief missing or incorrect');
const decorModules=bathTileFace.tile_modules.filter(m=>m.decorative_variant);
assert.deepEqual(decorModules.map(m=>m.decorative_variant).sort(),['offset_rectangles','padded_squares','round_dots']);
assert.ok(decorModules.every(m=>m.triangle_count>500&&m.decorative_position_status==='photo_grid_estimate_not_measured'));
assert.ok(fullTileFaces.filter(m=>m.decorative).every(m=>m.relief>tileProfile.face_raise_from_grout_working_mm-tileProfile.edge_raise_from_grout_working_mm+.5),'Decorative relief is not physically raised');
const uniqueOrigins=(vals)=>[...new Set(vals.map(v=>Math.round(v*1000)/1000))].sort((a,b)=>a-b);
const tileColumns=uniqueOrigins(fullTileFaces.map(q=>q.u)),tileRows=uniqueOrigins(fullTileFaces.map(q=>q.h));
assert.ok(tileColumns.length>3&&tileRows.length>10,'Bathroom tile modules not spread across the wall');
assert.ok(tileColumns.slice(1).every((v,i)=>Math.abs(v-tileColumns[i]-183)<.01),'Real 180+3-mm horizontal tile pitch not represented in 3D');
assert.ok(tileRows.slice(1).every((v,i)=>Math.abs(v-tileRows[i]-118)<.01),'Real 115+3-mm vertical tile pitch not represented in 3D');
for(const side of ['entrance','window','shaft_long']){
 const e=r.elevations.find(q=>q.geometry.room_id===2&&q.geometry.side===side).geometry;
 const [a,b]=side==='entrance'?[floorRing[1],floorRing[3]]:side==='shaft_long'?[floorRing[6],floorRing[7]]:[floorRing[8],floorRing[0]],len=Math.hypot(b[0]-a[0],b[1]-a[1]),op=e.opening;
 for(const f of r.architecture.filter(q=>q.id.startsWith('bathroom-photo-finish-'+side)))for(const tri of f.triangles){const mid=tri[0].map((_,i)=>tri.reduce((s,p)=>s+p[i],0)/3),u=((mid[0]-a[0])*(b[0]-a[0])+(mid[1]-a[1])*(b[1]-a[1]))/len,z=mid[2]-ceilingZero;assert.ok(!(u>op.start_mm+1&&u<op.end_mm-1&&z>op.bottom_mm+1&&z<op.top_mm-1),'Tile finish covers opening');}
}
assert.equal(photographedVanity.part_shapes.length,photographedVanity.parts.length);
assert.equal(photographedVanity.part_shapes[5],'basin');
assert.ok(r.photo_objects.find(q=>q.id===1021).parts.some(q=>q[7]?.shape==='tube_path'));
assert.ok(r.photo_objects.find(q=>q.id===1023).parts.length>=10);
assert.ok(r.photo_objects.find(q=>q.id===1026).parts.length>=8);
assert.ok(r.architecture.some(q=>q.id.startsWith('bathroom-photo-floor-')));
const bathroomFinish=r.architecture.filter(q=>q.id.startsWith('bathroom-photo-floor-'));
const visibleFloor=r.architecture.find(q=>q.id==='floor-room-2');
assert.ok(visibleFloor?.triangles.length,'Missing canonical bathroom floor surface');
const polygonInside=(point,ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>point[1])!==(b[1]>point[1])&&point[0]<(b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
let bathroomFinishArea=0;
for(const surface of bathroomFinish)for(const triangle of surface.triangles){
 const mid=triangle[0].map((_,i)=>triangle.reduce((sum,p)=>sum+p[i],0)/3);
 assert.ok(polygonInside(mid,floorRing),'Bathroom floor finishing escaped the canonical floor contour');
 bathroomFinishArea+=Math.abs(orient(...triangle.map(p=>p.slice(0,2))))/2;
}
const bathroomArea=polygonArea(floorRing);
assert.ok(bathroomFinishArea>bathroomArea*.94&&bathroomFinishArea<=bathroomArea+.1,'Bathroom flooring leaves gaps or overlaps the single physical floor');
const shaft=r.bathroom_shaft_survey;
const hatchOpening=bath.geometry.openings.find(q=>q.kind==='service_hatch');
assert.ok(hatchOpening&&hatchOpening.side==='shaft_long','Service hatch absent from canonical opening register');
assert.equal(hatchOpening.end_mm-hatchOpening.start_mm,shaft.hatch_dimensions_mm.width,'Hatch plan/elevation width differs from owner measurement');
assert.equal(hatchOpening.top_mm-hatchOpening.bottom_mm,shaft.hatch_dimensions_mm.height,'Hatch elevation height differs from owner measurement');
assert.equal(hatchOpening.horizontal_uncertainty_mm,15,'Estimated hatch offset accuracy lost');
assert.equal(hatchOpening.actual_recess_depth_mm,null,'Unmeasured hatch recess depth must remain unknown');
const hatchElevation=r.elevations.find(q=>q.id==='bathroom-elevation-shaft_long');
assert.deepEqual(hatchElevation.geometry.opening,hatchOpening&&(({side,...o})=>o)(hatchOpening),'3D and elevation hatch descriptions diverged');
assert.equal(hatchElevation.geometry.details.filter(q=>q.kind==='service_hatch').length,1,'Hatch opening missing in wall drawing');
assert.ok(hatchElevation.measurements.some(q=>q[0]==='Ширина проёма'&&q[1]===400&&q[2].startsWith('обмер')),'Measured hatch marked as SKP estimate');
const hatchFront=r.architecture.find(q=>q.id===shaft.id);
assert.ok(hatchFront?.triangles.length,'3D front shaft wall missing');
for(const tri of hatchFront.triangles){const mid=tri[0].map((_,i)=>tri.reduce((z,p)=>z+p[i],0)/3);const inHatch=Math.abs(mid[0]-floorRing[6][0])<.1&&mid[1]>shaft.hatch_position_mm.horizontal_start_world_y_mm+1&&mid[1]<shaft.hatch_position_mm.horizontal_start_world_y_mm+shaft.hatch_dimensions_mm.width-1&&mid[2]>ceilingZero+hatchOpening.bottom_mm+1&&mid[2]<ceilingZero+hatchOpening.top_mm-1;assert.ok(!inHatch,'3D shaft wall blocks registered service opening');}
assert.equal(shaft.depth_mm,165);
assert.deepEqual(shaft.width_range_mm,[503,504]);
assert.equal(shaft.working_width_mm,503.5);
const shaftGrid=r.wall_finishes.find(q=>q.side==='shaft_long');
assert.equal(shaftGrid.horizontal_grid_start_mm,-45.5,'Photo-estimated tile origin was discarded');
const shaftTileFaces=r.architecture.find(q=>q.id==='bathroom-photo-finish-shaft_long-tile');
const tileU=shaftTileFaces.triangles.flat().map(p=>floorRing[6][1]-p[1]);
assert.ok(tileU.some(u=>Math.abs(u-(shaftGrid.horizontal_grid_start_mm+shaftGrid.grout_mm/2+shaftGrid.tile_width_mm))<.1),'Shaft tile seam no longer follows the canonical grid anchor');
if(shaft.hatch_position_mm?.horizontal_photo_estimate){const hp=shaft.hatch_position_mm;assert.equal(hp.offset_from_outer_corner_mm,45);assert.ok(Math.abs(hp.horizontal_start_world_y_mm-floorRing[7][1]-45)<.01);assert.ok(Math.abs(hp.offset_from_outer_corner_mm+shaft.hatch_dimensions_mm.width+hp.offset_from_inner_corner_mm-shaft.working_width_mm)<.01);assert.equal(hp.horizontal_photo_estimate.actual_offset_mm,null);}
const photoArchive=r.bathroom_photo_review.persistent_archive;
if(photoArchive?.unique_sha256_count){assert.equal(photoArchive.files.length,12);assert.equal(new Set(photoArchive.files.map(f=>f.sha256)).size,12);const known=new Set(photoArchive.files.map(f=>f.id));for(const q of r.photo_objects.filter(q=>q.room===2))assert.ok((q.persistent_photo_refs||[]).every(x=>known.has(x)));}

if(shaft.lower_box_geometry){const o=r.photo_objects.find(q=>q.id===1031),b=o.preview_bounds;assert.deepEqual(b[1].map((v,i)=>Math.round(v-b[0][i])),[600,324,245]);assert.equal(o.parts.length,3);}
if(shaft.hatch_recess_geometry){const o=r.photo_objects.find(q=>q.id===1032);assert.equal(shaft.hatch_position_mm.top_above_floor_mm,995);assert.equal(shaft.hatch_position_mm.bottom_above_floor_mm,690);assert.ok(r.architecture.some(q=>q.id==='bathroom-hatch-recess'));const e=r.elevations.find(q=>q.id==='bathroom-elevation-shaft_long').geometry;assert.equal(e.details.filter(q=>q.kind==='wall').length,4);assert.ok(o.parts[0][0]<floorRing[6][0]);}

assert.ok(Math.abs(distance(floorRing[6],floorRing[7])-503.5)<.001,'Shaft width in floor');
assert.ok(Math.abs(distance(floorRing[7],floorRing[8])-165)<.001,'Shaft depth in floor');
assert.ok(Math.abs(polygonArea(shaft.archive_floor_ring)-polygonArea(floorRing)-165*503.5)<.01,'Shaft area deducted');
assert.ok(r.walls.some(w=>w.id===shaft.id),'Shaft absent from plan');
assert.ok(result.working.surfaces.some(s=>s.entity_id===shaft.id),'Shaft absent from 3D');
assert.ok(r.bathroom_photo_review.blockers.some(q=>q.id==='shaft'));
for(const c of audit.expected_interface_candidates){
 const bathInterface=[1027,1029,1030].some(id=>id===c.a||id===c.b);
 const hatchInterface=[c.a,c.b].includes(1020)&&[c.a,c.b].includes(1032)&&shaft.hatch_countertop_relation?.source==='owner_measured'&&shaft.hatch_countertop_relation?.crosses_opening===true;
 const plumbingInterface=[c.a,c.b].includes(1031)&&[c.a,c.b].includes(1038)&&shaft.lower_box_geometry?.object_id===1031&&r.photo_objects.find(q=>q.id===1031)?.intended_overlap_ids?.some(q=>q.id===1038);
 assert.ok(c.reason&&(bathInterface||hatchInterface||plumbingInterface),'Unexplained interface overlap');
}
const liveLoader=read('office-update-loader.js');
assert.ok(liveLoader.includes('t:transparent,canonical:true'),'3D loader does not render translucent panes');
assert.ok(liveLoader.includes("part.kind==='service_hatch'"),'Shared elevation must visibly mark service hatch');

assert.ok(audit.checked_object_ids.includes(1),'Historic bath mesh missing');
const tub=r.objects.find(q=>q.id===1),tubSurfaces=r.architecture.filter(q=>q.id.startsWith('bathroom-tub-photo-'));
assert.equal(tubSurfaces.length,4,'Tub, drain rim, drain opening and overflow must exist');assert.ok(geometry.skipObjects.has(1),'Old tub must not render together with new bowl');
assert.ok(tubSurfaces.every(q=>q.field_verified===false&&q.source_object_id===1));assert.ok(tubSurfaces.flatMap(q=>q.triangles.flat()).every(p=>p.every((v,i)=>v>=tub.min[i]-.001&&v<=tub.max[i]+.001)),'Tub mesh outside archive envelope');
assert.ok(tubSurfaces[0].triangles.length>1000,'Tub bowl must be rounded and hollow');
// Verify actual canonical WebGL batch identity, not the exact spelling of
// the former two-branch conditional. Additional reconstructed fixtures must
// never invalidate the bath assertion or collide with the archive object.
{
 const source=read('office-update-loader.js');
 const mapping=source.match(/batches\.push\(\{id:(walkGroup[^,]+),buf,n:canonicalTriangles\.length/);
 assert.ok(mapping,'Canonical batch identity mapping missing');
 const batchId=new Function('walkGroup','return '+mapping[1]);
 const walkModule={exports:{}};
 new Function('module',read('walk-camera.js'))(walkModule);
 const classify=walkModule.exports.surfaceGroup;
 assert.equal(batchId('main'),0);
 assert.equal(batchId('bathroom-floor'),0);
 assert.equal(batchId('bathroom-tub'),1,'New tub must remain individually addressable');
 assert.ok(source.includes("/^bathroom-tub-photo-/.test(face.entity_id||'')?'bathroom-tub'"),'Bath surfaces must use the dedicated group');
 const expected=new Map([['bathroom-tub-photo-',1],['shower-cabin-photo-',3],...([4,5,6,83,84].map(id=>['shower-fixture-photo-'+id+'-',id]))]);
 const active=result.working.surfaces;
 for(const [prefix,id] of expected){
  const surfaces=active.filter(f=>f.entity_id.startsWith(prefix));
  if(!surfaces.length){
   assert.ok(id!==1&&!(id===3&&r.shower_cabin_photo_audit?.archive_render_replaced),'Missing reconstructed surfaces '+id);
   continue;
  }
  assert.ok(geometry.skipObjects.has(id),'Duplicate active archive object '+id);
  for(const f of surfaces){
   const group=id===1?'bathroom-tub':classify(f);
   assert.equal(batchId(group),id,'Incorrect canonical GPU object identity '+f.entity_id);
  }
 }
}
for(const id of [1015,1016,1017,1018])assert.ok(audit.checked_object_ids.includes(id),'Bathroom fixture missing '+id);
assert.equal(audit.collision_candidates.length,0,'Fixture volume collisions');
assert.equal(audit.outside_footprint_candidates.length,0,'Fixture outside bathroom footprint');
assert.equal(audit.invalid_parts.length,0,'Invalid fixture dimensions');
assert.ok(audit.observations.some(o=>o.type==='toilet_adjacent_space'&&o.dimensions_mm==null),'Unmeasured toilet space must remain unmeasured');
assert.ok(r.architecture.some(a=>a.id==='wall-bathroom-corridor-shaft'&&a.triangles?.some(t=>Math.max(...t.map(p=>p[2]))-Math.min(...t.map(p=>p[2]))>1)),'Bathroom partition missing vertical faces');
assert.ok(result.working.surfaces.length>100,'Incomplete shared 3D surfaces');
const seenTriangles=new Set();
// CORE-P64: exact parquet cells must not be mistaken for degenerate mesh.
// Verify physical provenance independently of the renderer's ID-prefix filter.
const woodPartition=r.floor_finishes.find(f=>f.id==='apartment-shared-wood-floor');
const woodCellSources=new Map(r.architecture.filter(a=>a.material_id===woodPartition?.id&&a.kind==='finish'&&a.parent_floor_id!=null).map(a=>[a.id,a]));
const exactTriangleKey=pts=>pts.map(p=>p.join(',')).sort().join(';');
const area2=pts=>{const [p,q,t]=pts,ab=q.map((v,j)=>v-p[j]),ac=t.map((v,j)=>v-p[j]);return Math.hypot(ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]);};
function verifiedSmallWoodCell(face,doubledArea){
 const source=woodCellSources.get(face.entity_id);
 const room=r.rooms.find(q=>q.id===source?.room_id);
 return !!(source&&room&&woodPartition&&doubledArea>1e-8&&face.kind==='finish'&&face.material_id===woodPartition.id&&
  /^shared-wood-floor-\d+-(joints|\d+)$/.test(face.entity_id)&&
  source.parent_floor_id===room.geometry?.floor_id&&woodPartition.room_ids.includes(room.id)&&
  face.pts.every(p=>p[2]===face.pts[0][2])&&
  source.triangles.some(t=>exactTriangleKey(t)===exactTriangleKey(face.pts)));
}
// CORE-P82/P83: prove every exact shaft cell comes from the canonical wall.
const shaftSource=r.architecture.find(a=>a.id==='wall-bathroom-corridor-shaft'&&a.kind==='wall');
const shaftKeys=new Set(shaftSource.triangles.map(exactTriangleKey));
const activeShaft=result.working.surfaces.filter(f=>f.entity_id===shaftSource.id);
assert.equal(shaftKeys.size,shaftSource.triangles.length,'Duplicate canonical shaft cells');
assert.deepEqual(activeShaft.map(f=>exactTriangleKey(f.pts)).sort(),[...shaftKeys].sort(),'Shaft canonical partition lost in 3D');
function verifiedSmallShaftCell(face,doubledArea){
 return face.entity_id===shaftSource.id&&face.kind===shaftSource.kind&&doubledArea>1e-8&&shaftKeys.has(exactTriangleKey(face.pts));
}
const bedroomPartitionSources=new Map(r.architecture.filter(a=>['face-3436058','face-3438369'].includes(a.id)).map(a=>[a.id,a]));
for(const [id,source] of bedroomPartitionSources){
 const keys=source.triangles.map(exactTriangleKey);
 assert.equal(new Set(keys).size,keys.length,'Duplicate canonical partition cells '+id);
 assert.deepEqual(result.working.surfaces.filter(f=>f.entity_id===id).map(f=>exactTriangleKey(f.pts)).sort(),keys.sort(),'Bedroom partition lost canonical cells '+id);
}
function verifiedSmallBedroomPartitionCell(face,doubledArea){
 const source=bedroomPartitionSources.get(face.entity_id);
 return !!(source&&face.kind===source.kind&&doubledArea>1e-8&&source.triangles.some(t=>exactTriangleKey(t)===exactTriangleKey(face.pts)));
}
let smallWoodCells=0,smallShaftCells=0,smallBedroomPartitionCells=0;
for(const face of result.working.surfaces){
 assert.equal(face.pts.length,3,'Renderer surface must be triangular');
 assert.ok(face.pts.every(p=>p.length===3&&p.every(Number.isFinite)),'Non-finite 3D coordinates');
 const [p,q,t]=face.pts,ab=q.map((v,j)=>v-p[j]),ac=t.map((v,j)=>v-p[j]);
 const doubledArea=Math.hypot(ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]);
 if(doubledArea<.02){
  const verify=verifiedSmallShaftCell(face,doubledArea)?verifiedSmallShaftCell:verifiedSmallBedroomPartitionCell(face,doubledArea)?verifiedSmallBedroomPartitionCell:verifiedSmallWoodCell;
  assert.ok(verify(face,doubledArea),'Degenerate or unproven mesh sliver in 3D display: '+face.entity_id);
  if(verify===verifiedSmallShaftCell)smallShaftCells++;else if(verify===verifiedSmallBedroomPartitionCell)smallBedroomPartitionCells++;else smallWoodCells++;
  // Negative controls: a fabricated ID, mismatched coordinates or zero area
  // cannot use the exact parquet-partition contract.
  assert.ok(!verify({...face,entity_id:'unrelated-sliver'},doubledArea));
  const shifted=face.pts.map(p=>[p[0]+.123456,p[1],p[2]]);
  assert.ok(!verify({...face,pts:shifted},area2(shifted)));
  assert.ok(!verify({...face,pts:[face.pts[0],face.pts[0],face.pts[2]]},0));
 }
 const key=face.kind+'|'+(face.color||[]).join(',')+'|'+face.pts.map(p=>p.map(x=>Math.round(x*1e5)).join(':')).sort().join(';');
 assert.ok(!seenTriangles.has(key),'Duplicated 3D render triangle');
 seenTriangles.add(key);
}

console.log('PASS: verified exact canonical parquet cells below legacy display cutoff: '+smallWoodCells+'; shaft cells: '+smallShaftCells+'; bedroom partition cells: '+smallBedroomPartitionCells);
assert.ok(db.derived_dimensions.length>500,'Incomplete dimension registry');
function signature() {
 return JSON.stringify({walls:r.walls.length,architecture:r.architecture.length,elevations:r.elevations.length,photoObjects:r.photo_objects.length,segments:r.segments.length,measurements:r.measurements.length,inventory:r.inventory.items.length,derived:db.derived_dimensions.length,surfaces:result.working.surfaces.length});
}

// Regress the full chain from the inside corner on the left of the living entrance.
{
 const wardrobe=r.rooms.find(x=>x.id===9), m=wardrobe.measurement, w=wardrobe.working;
 const reference=r.living_wardrobe_geometry_audit.wardrobe_length_reference;
 const corner=r.architecture.find(q=>q.id==='face-3439785');
 const sideYs=corner.triangles.flat().map(p=>p[1]),y=reference.corner_world_xy_mm[1], [x,y0,z]=w.anchor;
 assert.ok(y>=Math.min(...sideYs)-.01&&y<=Math.max(...sideYs)+.01,'Solved datum is outside existing side return');
 assert.equal(reference.physical_corner_verified,false);
 assert.equal(reference.source_status,'solved_from_two_owner_lengths_not_archive_cupboard_back');
 assert.equal(reference.source_ref,corner.id);
 assert.equal(wardrobe.measurement.length_reference.kind,'living_room_interior_corner_left_of_door');
 const jambs=r.segments.filter(x=>x.id===-9101).sort((a,b)=>a.a[1]-b.a[1]);
 const near=(a,b,label)=>assert.ok(Math.abs(a-b)<.01,label+': '+a+' vs '+b);
 assert.equal(jambs.length,2,'Wardrobe must have two opening-side piers');
 near(y0,y,'Wardrobe envelope anchored to solved longitudinal datum');
 near(reference.cupboard_back_y_mm,Math.max(...sideYs),'Separate physical cupboard back');
 near(jambs[0].b[1]-y,m.door_wall_to_opening_mm,'Living-room corner to passage');
 near(m.door_wall_to_opening_mm,1240,'Owner corrected door-wall reference');
 near(jambs[1].a[1]-jambs[0].b[1],780,'Clear passage width');
 near(y0+m.length_mm-jambs[1].a[1],615,'Opposite wall to passage');
 near(m.length_mm,2635,'External wardrobe length');
 near(m.width_mm,1610,'External wardrobe width');
 const walls=['unverified-section-1','unverified-section-2'].map(id=>r.uncertain_walls.find(a=>a.id===id));
 near(Math.max(...walls[0].rings[0].map(p=>p[1])),jambs[0].b[1],'First pier plan junction');
 near(Math.min(...walls[1].rings[0].map(p=>p[1])),jambs[1].a[1],'Second pier plan junction');
 const dim=r.measurements.find(d=>d.id===-9204);
 near(dim.a[1],y,'Dimension origin at the living-room inside corner');
 near(dim.b[1],jambs[0].b[1],'Dimension endpoint at first jamb');
 const faces=result.working.surfaces.filter(a=>/^wardrobe-working-face-(4[3-9]|5[0-4])$/.test(a.entity_id));
 assert.ok(faces.length>=8,'Wardrobe pier 3D surfaces absent');
 assert.ok(faces.every(a=>a.pts.every(p=>p[1]<=jambs[0].b[1]+.01||p[1]>=jambs[1].a[1]-.01)),'3D wall intrudes into passage');
 const cupboard=r.living_wardrobe_geometry_audit.entry_cupboard;
 assert.ok(cupboard?.presence_confirmed_by_owner,'Confirmed built-in cupboard missing');
 for(const id of cupboard.wall_ids)assert.ok(r.walls.some(a=>a.id===id),'Cupboard wall missing from shared plan: '+id);
 for(const id of cupboard.restored_face_ids)assert.ok(result.working.surfaces.some(a=>a.entity_id===id),'Cupboard surface missing from 3D: '+id);
 for(const id of cupboard.door_ids)assert.ok(r.objects.some(a=>a.id===id)&&db.meta.skip_asset_ids.includes(id),'Archive cupboard door must be preserved but superseded by photo facade: '+id);
 assert.equal(cupboard.photo_review.facade.lower_louvered_doors,3);
 assert.equal(cupboard.photo_review.facade.upper_louvered_doors,3);
 assert.equal(cupboard.photo_review.interior.narrow_section.shelves_visible,3);
 assert.equal(cupboard.photo_review.interior.wide_section.clothes_rod,true);
 for(const id of cupboard.photo_review.model_photo_object_ids)assert.ok(r.photo_objects.some(a=>a.id===id),'Missing cupboard photo model '+id);
 for(const id of cupboard.photo_review.lining_surface_ids)assert.ok(result.working.surfaces.some(a=>a.entity_id===id),'Missing cupboard lining surface '+id);
 assert.equal(cupboard.cupboard_interior_lining.floor_lined,false);
 assert.deepEqual(cupboard.cupboard_interior_lining.exact_coverage,['rear_wall','left_wall','right_wall']);
 const facade=r.photo_objects.find(a=>a.id===cupboard.photo_review.model_photo_object_ids[0]);
 assert.ok(facade.parts.every(p=>p[2]+p[5]<=2514.071),'Cupboard upper doors exceed archived ceiling');
 // The cupboard interior is on the +Y side of the facade. The owner
 // confirmed that every louver must slope down towards the corridor (-Y).
 const louvers=facade.parts.filter(p=>p[7]?.shape==='louver_slat');
 assert.equal(louvers.length,234,'All six cupboard doors must retain their slats');
 assert.equal(facade.louver_profile.outward_direction_world_y,-1);
 assert.ok(louvers.every(p=>{
  const m=p[7],angle=m.angle_deg*Math.PI/180;
  const lowerY=p[1]+p[4]/2+Math.sin(angle)*m.blade_width_mm/2;
  const upperY=p[1]+p[4]/2-Math.sin(angle)*m.blade_width_mm/2;
  return lowerY<upperY&&m.angle_deg===facade.louver_profile.angle_deg;
 }),'A cupboard louver slopes upwards towards the corridor');
 {const clone=JSON.parse(JSON.stringify(db));engine.openDatabase({},clone);assert.ok(clone.records.photo_objects.find(q=>q.id===13101).parts.filter(p=>p[7]?.shape==='louver_slat').every(p=>p[7].angle_deg<0),'Reopening reverses the owner-confirmed slat direction');}
 const side=r.architecture.find(q=>q.id==='face-3439785'),lining=r.architecture.find(q=>q.id==='entry-cupboard-lining-left'),ret=r.architecture.find(q=>q.id==='entry-cupboard-left-front-return'),sidePlan=r.walls.find(q=>q.id==='wall-section-3');
 const front=cupboard.working_closed_frame_plane_y_mm;
 const top=q=>Math.max(...q.triangles.flat().map(p=>p[2]));
 const fullHeight=db.survey.large_cupboard_foam_block_topology?.full_height_wall_confirmed===true&&db.survey.large_cupboard_foam_block_topology?.vertical_continuity_behind_separator===true;
 if(fullHeight){
  const hall=r.architecture.find(q=>q.id==='ceiling-room-3'),ward=r.architecture.find(q=>q.id==='ceiling-room-9'),upper=r.architecture.find(q=>q.id==='entry-cupboard-left-front-upper-return');
  assert.ok(hall&&ward&&upper,'Confirmed C05 wall ceiling sources missing');
  near(top(side),top(hall),'Exterior cupboard wall must reach actual corridor ceiling');
  near(top(upper),top(hall),'Exterior cupboard front return must reach actual corridor ceiling');
  near(Math.min(...upper.triangles.flat().map(p=>p[2])),top(lining),'Upper return must start at original lining top');
  assert.ok(top(side)>top(lining),'Confirmed full-height wall continuation missing');
  near(r.large_cupboard_outer_height_audit.wardrobe_ceiling_z_mm,top(ward),'Independent wardrobe ceiling retained');
 }else near(top(side),top(lining),'Exterior cupboard wall must hide lining to ceiling');
 near(Math.min(...side.triangles.flat().map(p=>p[1])),front,'Exterior side starts at facade plane');
 near(Math.min(...sidePlan.rings[0].map(p=>p[1])),front,'Plan side starts at facade plane');
 assert.ok(ret.triangles.flat().every(p=>Math.abs(p[1]-front)<.01),'Cupboard front return is not flush');
 // The original masonry face already contains both cap triangles.
 // Test physical coverage exactly once, not the presence of a duplicate ID.
 const sameTriangle=(a,b)=>a.map(p=>p.join(',')).sort().join(';')===b.map(p=>p.join(',')).sort().join(';');
 const retSource=r.architecture.find(q=>q.id==='face-3439833');
 assert.ok(retSource&&ret.same_physical_surface_as===retSource.id&&ret.render_suppressed_by===retSource.id,'Equivalent cupboard cap lacks canonical identity');
 assert.ok(ret.triangles.every(t=>retSource.triangles.some(q=>sameTriangle(t,q))),'Cupboard return alias does not match canonical source');
 for(const t of ret.triangles){
  const matches=result.working.surfaces.filter(s=>['architecture','wall','reveal'].includes(s.kind)&&sameTriangle(s.pts,t));
  assert.equal(matches.length,1,'Missing or duplicate physical cupboard cap');
  assert.equal(matches[0].entity_id,retSource.id);
 }
 near(cupboard.working_rear_finished_plane_y_mm-cupboard.working_inner_door_plane_y_mm,595,'Owner cupboard internal depth');
 const rightPier=r.walls.find(q=>q.id==='wall-section-13');
 near(Math.min(...rightPier.rings[0].map(p=>p[1])),front,'Right pier and closed facade must be coplanar');
 near(Math.min(...facade.plan_rings[0].map(p=>p[1])),front,'Plan footprint must not include handle projection');
 const innerBack=r.architecture.find(q=>q.id==='entry-cupboard-lining-rear').triangles[0][0][1];
 near(Math.max(...facade.plan_rings[0].map(p=>p[1])),innerBack,'Cupboard plan ends at internal rear wall, not inside partition');
 const unitSpans=[15002,15003].map(id=>r.photo_objects.find(q=>q.id===id).plan_rings[0].map(p=>p[1])).map(v=>[Math.min(...v),Math.max(...v)]).sort((a,b)=>a[0]-b[0]);
 assert.ok(wardrobe.label_xy_mm[1]<unitSpans[1][0]&&wardrobe.label_xy_mm[1]-230>unitSpans[0][1],'Wardrobe label and area must remain in aisle');
 const hallDims=result.working.architectural_plan.room_dimensions.filter(d=>d.room_id===3);
 const corridorDims=hallDims.filter(d=>d.dimension_kind!=='cupboard_clear_depth');
 assert.equal(corridorDims.length,1,'No misleading corridor bounding-box dimension across adjacent rooms');
 assert.equal(corridorDims[0].id,'corridor-measured-cross-section');
 near(corridorDims[0].length_mm,1345,'Confirmed corridor cross-section');
 const cupboardDims=hallDims.filter(d=>d.dimension_kind==='cupboard_clear_depth');
 assert.deepEqual(cupboardDims.map(d=>d.id).sort((a,b)=>a-b),[-98202,-98201]);
 for(const dim of cupboardDims){
  assert.equal(dim.overview_eligible,false,'Cupboard clear depth must not become an overview corridor dimension');
  near(dim.length_mm,595,'Owner confirmed clear depth of each cupboard');
  near(Math.abs(dim.b[1]-dim.a[1]),595,'Cupboard dimension must span physical planes');
  near(dim.residual_mm,0,'Cupboard depth discrepancy');
 }
 const clearFloor=r.floors.find(q=>q.id===wardrobe.geometry.floor_id),checks=r.living_wardrobe_geometry_audit.area_checks;
 near(wardrobe.geometry.area_m2,1610*2635/1e6,'External envelope area');
 near(wardrobe.geometry.clear_floor_area_m2,clearFloor.area,'Clear area matches plan');
 near(checks.wardrobe_floor_3d_m2,clearFloor.area,'Clear area matches floor mesh');
 near(checks.wardrobe_ceiling_3d_m2,clearFloor.area,'Clear area matches ceiling mesh');
 const block=r.walls.find(a=>a.id===cupboard.foam_block_wall_id),ply=r.uncertain_walls.find(a=>a.id===cupboard.plywood_wall_id);
 assert.equal(block.materials.composition.foam_concrete_block,true);
 assert.equal(block.materials.nominal_thickness_mm,100,'Owner approximate foam block size missing');
 assert.equal(block.materials.nominal_thickness_status,'owner_approximate_not_measured');
 assert.equal(block.dimensions.measured_thickness_mm,null,'Estimate must not be presented as measured');
 near(block.dimensions.thickness_mm,cupboard.foam_block_archive_geometry_thickness_mm,'Archive block geometry preserved');
 assert.equal(cupboard.foam_block_thickness_mm,100);
 assert.equal(cupboard.plywood_attachment,'direct_to_foam_block');
 assert.equal(cupboard.intermediate_gypsum_board,false);
 assert.equal(ply.materials.substrate_wall_id,block.id);
 assert.equal(ply.materials.intermediate_gap_mm,0);
 assert.equal(cupboard.cupboard_internal_depth_mm,595);
 assert.ok(Math.abs(cupboard.cupboard_internal_depth_mm-cupboard.archive_depth_mm)<1,'Reported depth differs from archive by more than 1 mm');
 assert.equal(cupboard.cupboard_interior_lining.material,'plywood');
 assert.equal(cupboard.cupboard_interior_lining.thickness_mm,null,'Unknown exact plywood thickness must not be invented');
 assert.equal(cupboard.cupboard_interior_lining.thickness_min_mm,10);
 assert.equal(cupboard.cupboard_interior_lining.thickness_max_mm,15);
 assert.deepEqual(cupboard.wardrobe_plywood_thickness_range_mm,[10,15]);
 assert.equal(cupboard.cupboard_interior_lining.thickness_status,'owner_approximate_range_not_measured');
 const assembly=db.survey.large_cupboard_foam_block_topology.assembly_observation;
 assert.equal(assembly.actual_assembly_thickness_mm,null);
 assert.equal(assembly.foam_block_actual_thickness_mm,null);
 assert.equal(assembly.material_boundary_verified,false);
 assert.deepEqual(assembly.plywood_each_side_range_mm,[10,15]);
 assert.deepEqual(assembly.nominal_assembly_estimate_range_mm, [100+2*10,100+2*15]);
 assert.equal(cupboard.adjacent_wall_total_thickness_mm,null,'Full wall thickness still unknown');
 assert.equal(cupboard.foam_block_plus_wardrobe_plywood_estimate_mm,110);
 assert.deepEqual(cupboard.adjacent_wall_nominal_estimate_range_mm,assembly.nominal_assembly_estimate_range_mm);
 assert.equal(cupboard.adjacent_wall_model_includes_cupboard_lining,false);
 assert.equal(cupboard.adjacent_wall_measured_total_thickness_mm,null);
 near(Math.max(...block.rings[0].map(v=>v[1])),Math.min(...ply.rings[0].map(v=>v[1])),'Plywood must contact foam block without gap');
 near(cupboard.adjacent_wall_model_thickness_mm,block.dimensions.thickness_mm+ply.dimensions.model_thickness_mm,'Model assembly thickness');
 assert.equal(ply.materials.composition.plywood_mm,10);
 assert.ok(result.working.surfaces.some(a=>a.entity_id===ply.id),'Plywood surface missing in 3D');
 const cabinets=wardrobe.geometry.cabinet_reconstruction;
 assert.equal(cabinets.actual_depth_mm,585,'Owner cabinet depth lost');
 const bodies=cabinets.object_ids.map(id=>r.photo_objects.find(a=>a.id===id)).map(o=>{
  assert.equal(o.actual_depth_mm,585);
  const ys=o.plan_rings[0].map(p=>p[1]);return [Math.min(...ys),Math.max(...ys)];
 }).sort((a,b)=>a[0]-b[0]);
 for(const b of bodies)near(b[1]-b[0],585,'Wardrobe cabinet body depth');
 assert.ok(bodies[0][1]<jambs[0].b[1]&&bodies[1][0]>jambs[1].a[1],'Cabinets must be recessed behind jambs');
 near(bodies[1][0]-bodies[0][1],cabinets.clearance_between_units_mm,'Wardrobe cabinet clear distance');
 assert.ok(cabinets.clearance_between_units_mm>m.opening_width_mm,'Cabinets obstruct opening');
 assert.equal(cabinets.owner_entry_constraint.actual_clearance_mm,null,'Provisional clearance must not be presented as measured');
 const floor=r.floors.find(a=>a.id===wardrobe.geometry.floor_id);
 near(Math.min(...floor.rings[0].map(p=>p[1])),cupboard.wardrobe_finish_plane_y_mm,'Wardrobe floor must start behind cupboard and plywood');
 assert.ok(r.architecture.find(a=>a.id==='floor-room-9').triangles.every(tr=>tr.every(p=>p[1]>=cupboard.wardrobe_finish_plane_y_mm-.01)),'3D wardrobe floor intrudes into cupboard');
}


// Living-room audit: compare actual plan and mesh, not just stored measurements.
{
 const living=r.rooms.find(x=>x.id===5),wardrobe=r.rooms.find(x=>x.id===9);
 const cornerY=r.living_wardrobe_geometry_audit.wardrobe_length_reference.corner_world_xy_mm[1];
 const f=r.floors.find(x=>x.id===living.geometry.floor_id);
 const [lx,ny,rx,fy]=living.geometry.bounds,wy=wardrobe.working.anchor[1]+wardrobe.measurement.length_mm;
 const near=(a,b,label,t=.01)=>assert.ok(Math.abs(a-b)<t,label+': '+a+' vs '+b);
 const parea=p=>Math.abs(p.reduce((s,v,i)=>{const q=p[(i+1)%p.length];return s+v[0]*q[1]-q[0]*v[1]},0))/2;
 const mesh=id=>r.architecture.find(x=>x.id===id);
 const meshArea=a=>a.triangles.reduce((s,p)=>s+parea(p),0)/1e6;
 const a=r.living_north_partition_audit,chain=r.living_wardrobe_geometry_audit.working_outer_chain_mm,office=r.rooms.find(q=>q.id===4).working;
 assert.ok(a&&chain&&!a.field_verified);
 near(fy,office.exterior.outer_end_y_mm-office.exterior.end_thickness_mm,'Living wall plane from common facade');
 near(fy-cornerY,chain.overall_depth_mm,'Living reference depth');
 near(fy-wy,chain.main_zone_depth_mm,'Clear main zone depth');
 near(fy-wy,db.survey.living_main_zone_depth.value_mm,'Measured main zone depth must agree with physical partition');
 near(chain.depth_residual_mm,0,'Living and wardrobe chain closure');
 near(r.living_wardrobe_geometry_audit.outer_chain_mm.overall_depth_mm,6330,'Archive depth retained separately');
 near(r.living_wardrobe_geometry_audit.outer_chain_mm.main_zone_depth_mm,3695,'Archive main depth retained separately');
 near(meshArea(mesh('floor-room-5')),f.area,'Living plan / floor mesh area',1e-6);
 near(meshArea(mesh('ceiling-room-5'))+(r.lighting.existing_power_opening?.area_mm2||0)/1e6,f.area,'Living gross ceiling area including electrical opening',1e-6);
 const opening=living.geometry.openings.find(x=>x.kind==='window');
 const g=mesh('living-window-glazing');
 assert.ok(g&&g.color[3]<255&&g.field_verified===false,'Window render-only glazing missing or falsely verified');
 const pts=g.triangles.flat(),extent=(p,i)=>Math.max(...p.map(v=>v[i]))-Math.min(...p.map(v=>v[i]));
 near(extent(pts,0),opening.width_mm,'Living window glazing width');
 near(extent(pts,2),opening.height_mm,'Living window glazing height');
 assert.equal(opening.actual_frame_width_mm,null,'Unknown actual frame width must remain null');
 const detail=opening.working_detail;
 assert.ok(detail&&detail.field_verified===false&&detail.render_only===true,'Living window working detail not marked provisional');
 const bounds=opening.opening_bounds_world_mm;
 const frames=detail.element_ids.filter(id=>id.startsWith('living-window-frame-')).map(mesh);
 assert.equal(frames.length,4,'Four perimeter frame parts required');
 assert.ok(frames.every(a=>a&&a.parent_window_id===3437783&&a.kind==='frame'&&a.field_verified===false),'Frame does not resolve to canonical window');
 const fp=frames.flatMap(a=>a.triangles.flat());
 for(let i=0;i<3;i++)assert.ok(fp.every(p=>p[i]>=bounds[i]-.01&&p[i]<=bounds[i+3]+.01),'Window frame exceeds archive opening');
 near(extent(fp,0),opening.width_mm,'Frame outer width');near(extent(fp,2),opening.height_mm,'Frame outer height');
 near(extent(fp,1),detail.frame_depth_mm,'Frame profile depth');
 const sill=mesh('living-window-sill');assert.ok(sill&&sill.field_verified===false&&sill.parent_window_id===3437783,'Provisional sill missing');
 assert.equal(detail.actual_pane_count,null,'Unknown pane count must remain unknown');
 for(const id of detail.element_ids)assert.ok(result.working.surfaces.some(s=>s.entity_id===id),'Canonical window part missing from 3D: '+id);

 const cp=r.floors.find(x=>x.id===r.rooms.find(x=>x.id===3).geometry.floor_id);
 assert.ok(cp.rings[0].some(p=>Math.abs(p[0]-wardrobe.working.anchor[0])<.01&&Math.abs(p[1]-ny)<.01),'Entrance threshold footprint not closed');
 const step=mesh('living-entry-floor-level-junction');
 near(extent(step.triangles.flat(),2),living.geometry.openings.find(x=>x.kind==='door').level_difference_mm,'Entrance floor-level junction');
 // Project each room floor to triangles and measure pairwise overlap.
 const tri=f=>engine.triangulateFace(f.rings.map(r=>r.map(p=>[p[0],p[1],0])),[0,0,1]);
 const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
 function intersect(a,b){
  let p=a.map(v=>v.slice(0,2));const sign=Math.sign(cross(b[0],b[1],b[2]));
  for(let i=0;i<3&&p.length;i++){
   const q=[],v=b[i],w=b[(i+1)%3];
   for(let j=0;j<p.length;j++){
    const x=p[j],y=p[(j+1)%p.length],u=sign*cross(v,w,x),t=sign*cross(v,w,y),inside=u>=-1e-8,after=t>=-1e-8;
    if(inside)q.push(x);if(inside!==after){const k=u/(u-t);q.push(x.map((a,i)=>a+k*(y[i]-a)));}
   }p=q;
  }
  return parea(p);
 }
 const floors=r.rooms.map(x=>({id:x.id,ts:tri(r.floors.find(y=>y.id===x.geometry.floor_id))}));
 for(const a of floors)for(const b of floors)if(a.id<b.id&&[5,9].some(id=>[a.id,b.id].includes(id))){
  let area=0;for(const p of a.ts)for(const q of b.ts)area+=intersect(p,q);
  assert.ok(area<1,'Overlapping room floor footprints (mm²): '+a.id+'/'+b.id+' '+area);
 }
 // Exact same-material joint patches must survive the render gate without holes.
 for(const a of r.architecture.filter(x=>/^shared-wood-floor-\\d+-joints$/.test(x.id))){
  const active=result.working.surfaces.filter(x=>x.entity_id===a.id);
  const twice=t=>Math.abs((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]));
  assert.ok(active.length&&active.every(x=>twice(x.pts)>=.02),'Joint mesh sliver '+a.id);
  assert.ok(Math.abs(active.reduce((n,x)=>n+twice(x.pts),0)-a.triangles.reduce((n,t)=>n+twice(t),0))<1e-7,'Joint render coverage loss '+a.id);
 }
 const finish=r.floor_finishes.find(x=>x.id==='apartment-shared-wood-floor');
 assert.equal(finish.material,'wood_effect_planks');
 assert.deepEqual(finish.room_ids,[1,3,4,5,9]);
 assert.deepEqual(finish.origin_xy_mm,[0,0]);
 assert.equal(finish.actual_dimensions_mm,null,'Approximate floor modules cannot be marked measured');
 assert.ok(!r.architecture.some(x=>x.id.startsWith('living-photo-floor-')||x.id.startsWith('office-photo-finish-floor-')),'Duplicate room-specific floor finish');
 for(const id of finish.room_ids){
  const room=r.rooms.find(x=>x.id===id),fl=r.floors.find(x=>x.id===room.geometry.floor_id);
  const surfaces=r.architecture.filter(x=>x.id.startsWith('shared-wood-floor-'+id+'-'));
  assert.ok(surfaces.length>0&&surfaces.every(x=>x.render_only&&x.field_verified===false&&x.parent_floor_id===fl.id&&x.material_id===finish.id),'Shared finish missing or detached: '+id);
  assert.ok(surfaces.every(x=>(x.id.endsWith('-joints')?[finish.joint_color]:finish.colors).some(c=>c.every((v,i)=>v===x.color[i]))),'Room-specific floor palette: '+id);
  {
   const baseId=id===4?'working-face-0':(id===5||id===9?'floor-room-'+id:'face-'+fl.id);
   const base=r.architecture.find(x=>x.id===baseId);
   assert.equal(base.render_suppressed_by,finish.id,'Base floor must not overlap rendered finish');
   assert.ok(!result.working.surfaces.some(x=>x.entity_id===baseId),'Structural floor must be excluded from rendered surfaces');
   assert.ok(surfaces.some(x=>x.id.endsWith('-joints')),'Explicit planar floor joints missing');
   const z=base.triangles[0][0][2];
   assert.ok(surfaces.every(x=>x.triangles.every(t=>t.every(p=>Math.abs(p[2]-z)<1e-8))),'Floor finish and joints must lie in one plane');
   const tileUnderlay=id===3?r.architecture.filter(x=>x.id==='entrance-tile-floor-grout').reduce((n,x)=>n+meshArea(x),0):0;
   assert.ok(Math.abs(surfaces.reduce((sum,x)=>sum+meshArea(x),0)+tileUnderlay-meshArea(base))<0.00005,'Flat finish and entrance tile region must cover the entire structural floor');
  }
  const area=tri(fl).reduce((sum,t)=>sum+parea(t),0)/1e6;
  const tiles=id===3?r.architecture.filter(x=>x.id.startsWith('entrance-tile-floor-tile-')):[];
  const covered=[...surfaces,...tiles].reduce((s,x)=>s+meshArea(x),0);
  if(id===3){const entry=r.floor_finishes.find(x=>x.id==='entrance-wood-look-tile');
   assert.deepEqual(entry.actual_dimensions_mm,[894,145]);
   assert.ok(tiles.length>0&&tiles.every(x=>x.triangles.every(t=>t.every(p=>p[0]>=entry.working_transition_x_mm-1e-5))));
   assert.ok(surfaces.every(x=>x.triangles.every(t=>t.every(p=>p[0]<=entry.working_transition_x_mm+1e-5))));
   const recess=r.rooms.find(x=>x.id===3).measurement.upper_entrance_recess;assert.ok(!r.photo_objects.some(x=>x.id===13110),'Rejected 330 mm bench must not be in active scene');const bench=recess.previous_shoe_preview;assert.equal(recess.width_mm,1610);assert.equal(recess.recess_depth_left_mm,50);assert.equal(recess.recess_depth_right_mm,40);assert.ok(recess.upper_recess_geometry.lower_wall_continuous);assert.ok(r.photo_objects.some(x=>x.id===13125&&x.category==='door'),'Entrance door missing');const cabinet=r.photo_objects.find(x=>x.id===13120),panel=r.photo_objects.find(x=>x.id===13123);assert.equal(cabinet.category,'furniture');assert.equal(panel.category,'electrical_panel');assert.deepEqual(panel.actual_dimensions_mm,[275,100,374]);assert.equal(panel.parts.length,3);assert.ok(panel.parts.every(p=>!cabinet.parts.some(q=>JSON.stringify(q)===JSON.stringify(p))),'Fixed panel must be independent of hidden furniture');assert.deepEqual(bench.catalog_dimensions_mm,[1598,330,540]);assert.deepEqual(bench.catalog_unit_dimensions_mm,[794,330,540]);assert.equal(bench.quantity,2);assert.equal(bench.plan_rings.length,2);assert.deepEqual(bench.tray_positions.map(x=>x.bench),[1,2,1,2]);assert.equal(bench.purchase_fit_verified,false);assert.equal(bench.tray_positions.length,4);assert.deepEqual(bench.tray_positions.map(x=>x.shelf),[1,1,2,2]);assert.ok(bench.tray_positions.every(x=>x.z_mm>bench.preview_bounds[0][2]));assert.ok(!r.photo_objects.some(x=>x.id===13111),'No standalone floor tray');
  }
  assert.ok(covered<=area+1e-6&&covered>area*.97,'Shared finish coverage: '+id+' '+covered+'/'+area);
 }
 const doorDetail=living.geometry.openings.find(x=>x.kind==='door').working_detail;
 assert.ok(doorDetail?.field_verified===false&&doorDetail.actual_hinge_side===null&&doorDetail.actual_opening_direction==='inward_living_room','Living entrance owner-confirmed direction must be retained without certifying estimated dimensions');
 const livingDoor=living.geometry.openings.find(x=>x.kind==='door'),swing=livingDoor.swing;
 assert.equal(swing.towards,'wardrobe_and_entry_cupboard');
 assert.equal(swing.hinge_side_from_living_room,'left');
 assert.equal(swing.actual_angle_deg,null);
 const arc=r.plan_features.find(q=>q.entity_id==='living-entry'&&q.kind==='door_swing');
 assert.ok(arc&&arc.points[2][1]>arc.points[0][1]&&arc.points[1][0]<arc.points[0][0],'Living door swing must point inward toward wardrobe-side hinge');
 near(Math.hypot(...arc.points[2].map((v,i)=>v-arc.points[0][i])),arc.radius_mm,'Living door arc radius');
 assert.ok(db.meta.skip_asset_ids.includes(57),'Archived living door mesh must not render alongside canonical leaf');
 assert.ok(!r.objects.some(q=>q.id===57),'Superseded living door must not appear in active plan objects');
 const leafParts=r.architecture.filter(q=>q.id.startsWith('living-entry-detail-leaf-')||q.id==='living-entry-detail-glazing');
 assert.ok(leafParts.some(q=>q.id==='living-entry-detail-leaf-upper-glazing')&&leafParts.some(q=>q.id==='living-entry-detail-leaf-lower-glazing'),'Living door must show two photo-observed panes');
 assert.ok(leafParts.some(q=>q.id.includes('handle-lever'))&&leafParts.some(q=>q.id.includes('texture-')),'Living door hardware or sampled finish absent');
 assert.equal(doorDetail.working_glazing_count,2);
 const lp=leafParts.flatMap(q=>q.triangles.flat()),floorMesh=r.architecture.find(q=>q.id==='floor-room-5');
 assert.ok(floorMesh?.triangles.length,'Living door requires the actual finished floor mesh');
 const floorZ=floorMesh.triangles[0][0][2];
 assert.ok(floorMesh.triangles.flat().every(p=>Math.abs(p[2]-floorZ)<1e-8),'Living floor is planar');
 near(living.geometry.ceiling_plane_z_mm-floorZ,living.geometry.actual_ceiling_height_mm,'Living finished ceiling height uses physical floor');
 assert.ok(lp.every(p=>p[0]<wardrobe.geometry.bounds[0]&&p[2]>=floorZ),'Open living door collides with wardrobe or finished floor');
 const axis=arc.points[2].map((v,i)=>(v-arc.points[0][i])/arc.radius_mm);
 near(Math.max(...lp.map(p=>(p[0]-arc.points[0][0])*axis[0]+(p[1]-arc.points[0][1])*axis[1])),arc.radius_mm,'Open leaf endpoint agrees with plan arc');
 assert.ok(result.working.plan_features.some(q=>q.entity_id==='living-entry'&&q.kind==='door_swing'),'Living door swing not visible on shared drawing');

 assert.ok(doorDetail.element_ids.every(id=>result.working.surfaces.some(s=>s.entity_id===id)),'Living entrance absent from shared 3D');
 const livingObjects=r.photo_objects.filter(q=>q.room===5);
 assert.deepEqual(new Set(livingObjects.map(q=>q.id)),new Set([15001,15005,15006]),'Living room must contain only curtains, provisional radiator, and the planned sofa');
 const sofa=livingObjects.find(q=>q.id===15006);
 assert.ok(sofa&&sofa.status==='planned_not_delivered'&&sofa.plan_role==='furniture','Future sofa must be identifiable as planned');
 assert.deepEqual(sofa.product_nominal_dimensions_mm,{width:2400,depth:1210,height:null},'Approved sofa footprint lost');
 assert.equal(sofa.actual_dimensions_mm,null);assert.equal(sofa.actual_coordinates_mm,null);
 assert.equal(sofa.placement_status,'provisional_not_approved');
 assert.ok(sofa.parts.length>=20&&sofa.parts.length===sofa.part_roles.length,'Detailed sofa cushions, arms, seams and feet missing');
 const [sa,sb]=sofa.preview_bounds;
 near(sb[0]-sa[0],1210,'Sofa depth');near(sb[1]-sa[1],2400,'Sofa width');
 assert.ok(sa[1]>=10362.246255&&sb[1]<=living.geometry.bounds[3]&&sb[0]<=living.geometry.bounds[2],'Planned sofa extends outside living area');
 assert.ok(sb[2]<living.geometry.ceiling_plane_z_mm,'Planned sofa extends above ceiling');
 assert.ok(sofa.parts.every(p=>p.slice(0,6).every(Number.isFinite)&&p.slice(3,6).every(v=>v>0)),'Sofa contains invalid geometry');
 assert.ok(result.photo_layer.objects.includes(sofa),'Owner-requested Bali sofa must remain visible before delivery');
 assert.ok(result.photo_layer.planned_objects.includes(sofa),'Canonical planned sofa record lost');
 assert.equal(result.photo_layer.objects.filter(q=>q.id===15006&&Number(q.room)===5).length,1,'Duplicate sofa in shared view');
 assert.deepEqual(result.photo_layer.objects.filter(q=>q.room===5).map(q=>q.id).sort(),[15001,15005,15006],'Living room must contain only curtains, radiator and ordered sofa');
 {const clone=JSON.parse(JSON.stringify(db)),again={};engine.openDatabase(again,clone);const s=clone.records.photo_objects.find(q=>q.id===15006);assert.ok(again.photo_layer.objects.includes(s)&&again.photo_layer.planned_objects.includes(s),'Bali sofa disappears on reopening');assert.deepEqual(s.preview_bounds,sofa.preview_bounds,'Reopening moved Bali sofa');}
 const sofaInventory=r.inventory.items.find(x=>x.id==='photo-15006');
 assert.ok(sofaInventory&&sofaInventory.source_id===sofa.id&&sofaInventory.physical_status==='planned_not_delivered','One canonical inventory must distinguish the future sofa from current furniture');
 const sofaFloor=r.floors.find(q=>q.id===living.geometry.floor_id);
 assert.ok([sa[0],sb[0]].every(x=>[sa[1],sb[1]].every(y=>(()=>{const ring=sofaFloor.rings[0];let inside=false;for(let i=0,k=ring.length-1;i<ring.length;k=i++){const a=ring[i],b=ring[k];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside})())),'Sofa footprint is not fully within living polygon');
 const rad=livingObjects.find(q=>q.id===15005);
 assert.equal(rad.actual_dimensions_mm,null);assert.equal(rad.actual_coordinates_mm,null);assert.equal(rad.plan_role,'fixed_equipment');
 // The archive remains unmeasured; the later owner observation controls the active geometry.
 const ceilingObs=db.survey.uniform_finished_ceiling;
 if(ceilingObs){
  const archive=r.living_ceiling_owner_source.ceiling,active=living.geometry,ceiling=r.architecture.find(q=>q.id==='ceiling-room-5');
  assert.equal(ceilingObs.source_status,'owner_confirmed_uniform_working_finished_height');
  assert.equal(archive.actual_ceiling_height_mm,null,'Archive ceiling must not be relabelled as measured');
  assert.equal(archive.ceiling_status,'provisional_archive_plane_not_measured');
  near(archive.ceiling_plane_z_mm-floorZ,active.archive_ceiling_height_mm,'Retain original archive height');
  assert.equal(active.ceiling_observation_id,ceilingObs.id);
  assert.equal(active.ceiling_status,'owner_confirmed_uniform_height');
  assert.equal(active.actual_ceiling_height_mm,ceilingObs.height_mm);
  const target=floorZ+ceilingObs.height_mm;
  near(active.ceiling_plane_z_mm,target,'Owner-confirmed finished ceiling datum');
  assert.ok(ceiling.triangles.length&&ceiling.triangles.flat().every(p=>Math.abs(p[2]-target)<1e-8),'Physical ceiling does not follow owner observation');
  const rendered=result.working.surfaces.filter(q=>q.entity_id===ceiling.id);
  assert.ok(rendered.length&&rendered.every(q=>q.pts.every(p=>Math.abs(p[2]-target)<1e-8)),'Rendered ceiling does not follow owner observation');
 }else assert.equal(living.geometry.actual_ceiling_height_mm,null,'Archive ceiling is not a measured height');
}


// Kitchen archive audit: preserve source evidence and do not claim a field survey.
if(r.kitchen_geometry_audit){
 const k=r.kitchen_geometry_audit, room=r.rooms.find(x=>x.id===k.room_id);
 const f=r.floors.find(x=>x.id===k.source_floor_id);
 assert.equal(room.geometry.floor_id,f.id);
 // The raw audit is the archived rectangular envelope; the measured return
 // deliberately removes the space behind its exposed faces from the clear floor.
 const ret=r.kitchen_graphite_return_audit;
 if(ret){
  const archive=r.kitchen_graphite_return_source.records.floors[f.id];
  assert.ok(Math.abs(polygonArea(archive.rings[0])/1e6-k.clear_floor_area_m2)<.001,'Kitchen archive floor evidence changed');
  const g=r.architecture.find(q=>q.id==='face-3440051').triangles.flat(),v=r.architecture.find(q=>q.id==='face-3440091').triangles.flat();
  const span=Math.max(...g.map(p=>p[0]))-Math.min(...g.map(p=>p[0])),depth=Math.max(...v.map(p=>p[1]))-Math.min(...v.map(p=>p[1]));
  assert.equal(span,k.cabinet_reconstruction.owner_request.sink_wall_span_observation.actual_finished_wall_span_mm);
  assert.ok(Math.abs(polygonArea(f.rings[0])/1e6-(k.clear_floor_area_m2-span*depth/1e6))<1e-8,'Kitchen clear floor must exclude the actual return');
  assert.ok(Math.abs(f.area-room.geometry.area_m2)<1e-8&&Math.abs(room.geometry.ceiling.area_m2-f.area)<1e-8,'Kitchen clear plan/floor/ceiling areas diverge');
 }else assert.ok(Math.abs(polygonArea(f.rings[0])/1e6-k.clear_floor_area_m2)<.001);
 const bounds=poly=>[0,1].map(n=>[Math.min(...poly.map(p=>p[n])),Math.max(...poly.map(p=>p[n]))]);
 const extent=bounds(f.rings[0]).map(b=>b[1]-b[0]);
 assert.deepEqual(extent,k.clear_floor_extents_mm);
 const items=k.archive_cabinet_source_ids.map(id=>r.inventory.items.find(x=>x.source==='archive'&&x.source_id===id));
 assert.ok(items.every(x=>x&&x.room_id===k.room_id),'Kitchen audit contains foreign/missing inventory');
 const overlaps=[];
 for(let i=0;i<items.length;i++)for(let n=i+1;n<items.length;n++){
  const a=items[i],b=items[n],A=a.geometry_bounds_mm,B=b.geometry_bounds_mm;
  const v=[0,1,2].map(d=>Math.min(A[1][d],B[1][d])-Math.max(A[0][d],B[0][d]));
  if(v.every(q=>q>0))overlaps.push({source_ids:[a.source_id,b.source_id],overlap_mm:v.map(q=>Math.round(q*1000)/1000),status:'bounding_box_candidate_not_mesh_collision'});
 }
 assert.deepEqual(overlaps,k.archive_cabinet_aabb_overlap_candidates,'Kitchen archive module overlap audit is stale');
 const sections=k.archive_window.source_section_ids.map(id=>r.windows.find(x=>x.id===id));
 assert.ok(sections.every(Boolean));
 const w=sections.map(x=>bounds(x.rings[0])).sort((a,b)=>a[1][0]-b[1][0]);
 assert.deepEqual(w[0][0],w[1][0],'Kitchen window sections no longer share a horizontal span');
 assert.equal(w[0][0][1]-w[0][0][0],k.archive_window.shared_span_mm);
 assert.equal(w[1][1][0]-w[0][1][1],k.archive_window.section_joint_residual_mm);
 assert.deepEqual(sections.map(x=>x.depth),k.archive_window.section_depths_mm);
}

// Lighting follows the canonical living ceiling; estimates never become installed fixtures.
{
 const {beamModel,directLux,sampleIlluminance}=await import('../lighting-preview.mjs');
 const L=r.lighting,g=r.rooms.find(q=>q.id===L.room_id).geometry;
 assert.equal(L.z,g.ceiling_plane_z_mm);
 assert.equal(Math.min(...L.region.map(p=>p[1])),g.bounds[3]-g.dimension_chain.main_zone_depth_mm);
 assert.equal(L.existing_power_anchor_mm,null);
 assert.equal(L.photometry.source_status,'design_assumptions_not_product_IES_or_field_measurements');
 for(const d of Object.values(L.designs)){
  assert.equal(d.flux_lm,d.fixtures.reduce((a,b)=>a+b.flux_lm,0));
  for(const f of d.fixtures){assert.ok(f.z<L.z&&f.y>=L.region[0][1]&&f.y<=g.bounds[3]);assert.ok(f.flux_lm>0&&beamModel(f).peak>0);}
 }
 const a={x:0,y:0,z:2000,target_mm:[0,0,0],flux_lm:1000,beam_angle_deg:60,group:'general'};
 assert.ok(Math.abs(directLux(a,[0,0,0])-beamModel(a).peak/4)<1e-8);
 assert.equal(directLux(a,[0,0,0],0),0);
 assert.ok(directLux(a,[0,0,1000])>directLux(a,[0,0,0]));
 const stats=sampleIlluminance([...L.designs[L.photometry.recommended_scheme].fixtures,...L.supplementary_fixtures],L.region,L.z-g.archive_ceiling_height_mm+800);
 assert.ok(stats.count>0&&stats.average>0&&stats.max>=stats.average);
 // The canonical feed-constrained schemes supersede the retired
 // "balanced" and "parallel" plans.
 assert.deepEqual(new Set(L.schemes),new Set(['feed_l','feed_t','feed_line']));
 const best=L.designs[L.photometry.recommended_scheme];
 assert.ok(best&&best.segments.length>=1,'Current recommendation has no ceiling track geometry');
 assert.ok(best.fixtures.some(f=>f.group==='general')&&best.fixtures.some(f=>f.group==='accent'),'Recommended lighting groups missing');
 const z=L.z-g.archive_ceiling_height_mm+800;
 const dimming={general:.65,accent:.4};
 for(const name of L.schemes){
  const design=L.designs[name];
  assert.ok(design?.fixtures.length>=3&&design?.segments.length>=1,'Single-feed ceiling design missing: '+name);
  const preview=sampleIlluminance([...design.fixtures,...L.supplementary_fixtures],L.region,z,dimming);
  assert.ok(Number.isFinite(preview.average)&&preview.average>0&&preview.max>=preview.average,'Lighting scheme cannot generate positive direct illuminance: '+name);
 }

}

const once=signature();
engine.openDatabase(result,db);
assert.equal(signature(),once,'Duplicate geometry generated on reload');
const loader=read('office-update-loader.js');

const materialWindow={};
new Function('window',loader)(materialWindow);
const obsoleteBathGrid=["if(bath&&abs(nn.z)<.1&&world.z>20.&&world.z<2450.){float u=abs(nn.x)>.7?world.y:world.x;float seam=max(step(.98,fract(u/200.)),step(.98,fract(world.z/200.)));base=mix(vec3(.94,.94,.91),vec3(.32,.33,.32),seam);}","if(root&&bath&&abs(nn.z)<.1&&world.z>20.&&world.z<2450.){float u=abs(nn.x)>.7?world.y:world.x;vec2 p=vec2(u,world.z)/200.;float seam=max(smoothstep(.979,.994,fract(p.x)),smoothstep(.979,.994,fract(p.y)));base=mix(swatch(6,p)*1.13,vec3(.20,.20,.19),seam);}"];
assert.equal(materialWindow.HomeOffice.stripLegacyBathroomGrid('before'+obsoleteBathGrid.join('')+'after'),'beforeafter','Legacy overview must not paint an independent 200 mm square tile grid');
assert.ok(loader.includes('html=this.stripLegacyBathroomGrid(html);'),'Overview shader patch is not applied');
const bathFloorSample=materialWindow.HomeOffice.bathroomFloorPhotoSample(db),bathFloorSpec=r.floor_finishes.find(q=>q.room_id===2);assert.equal(bathFloorSample.data.length,16*32*4,'Photographic bathroom floor sample missing');assert.ok(new Set(bathFloorSample.data).size>30,'Photographic floor grain lost');assert.deepEqual(bathFloorSample.grid.slice(2),[bathFloorSpec.plank_length_mm,bathFloorSpec.plank_width_mm],'Material must follow canonical plank dimensions');assert.ok(loader.includes("group==='bathroom-floor'&&bathSrc?3"),'Bathroom photo material not bound');
const mirrorSource='out vec4 outColor;void main(){vec3 nn=length(smoothN)>.5?normalize(smoothN):n;if(chosen)col=mix(col,vec3(.95,.57,.20),.5);}';const mirrored=materialWindow.HomeOffice.patchBathroomReflectionShader(mirrorSource);assert.ok(mirrored.includes('htMirrorImage')&&mirrored.includes('(world.y-htMirrorPlane)*htMirrorSide<-.6')&&mirrored.includes('objectId==htMirrorObject')&&mirrored.includes('htBathMetal(col,nn,eye,objectId)'),'Overview signed mirror/reflection shader missing');
{const source=loader.match(/replace\('<\/head>',"(<script>\\nwindow\.htBathMirror=\(function\(\)\{[\s\S]*?\\n<\/script>)"\+overviewDrawSource/);assert.ok(source,'Shared mirror runtime must be installed');const win={};new Function('window',JSON.parse('"'+source[1]+'"').replace(/^<script>\n|\n<\/script>$/g,''))(win);
 const rt=win.htBathMirror,m=r.objects.find(q=>q.id===8),pose=[(m.min[0]+m.max[0])/2,m.max[1]+850,(m.min[2]+m.max[2])/2];
 assert.deepEqual(rt.select(r,{position:pose,view:'walk'}),{id:8,roomId:6,plane:m.max[1],side:1,view:'walk'});
 assert.equal(rt.select(r,{roomId:6,eyeY:1}).id,8);assert.equal(rt.select(r,{roomId:6,eyeY:-1}),null);
 assert.equal(rt.select(r,{position:pose,hidden:new Set(['8'])}),null);
 const bath=rt.select(r,{roomId:2,eyeY:-1});assert.equal(bath.id,1016);assert.equal(bath.side,-1);assert.equal(bath.plane,r.photo_objects.find(q=>q.id===1016).parts[0][1]);
 assert.equal(rt.select(r,{roomId:2,eyeY:1}),null);
 const changed={...r,objects:r.objects.map(q=>q.id===8?{...q,max:[q.max[0],q.max[1]+5,q.max[2]]}:q)};assert.equal(rt.select(changed,{roomId:6,eyeY:1}).plane,m.max[1]+5);
}assert.ok(loader.includes('2*mirrorPlane-center[1]')&&read('walk-camera.js').includes('2*plane-pose.pos[1]'),'Both views must reflect actual camera across mirror surface');
const floorShader=materialWindow.HomeOffice.patchBathroomFloorShader("else if(bath)base=vec3(.22,.23,.22);out vec4 outColor;void main(){vec3 base=color.rgb;}");
assert.ok(!floorShader.includes("else if(bath)base=vec3(.22,.23,.22);")&&floorShader.includes('canonicalBathFloor')&&floorShader.includes('bathGrain(world.xy)'),'Bathroom floor must retain canonical plank colour and wood grain');
assert.ok(loader.includes("bathroomFloor:walkGroup==='bathroom-floor'")&&read('walk-camera.js').includes("b.walkGroup==='bathroom-floor'?1:0"),'Both renderers must identify the same bathroom floor batch');
const woodPixels=new Uint8ClampedArray(48*24*4);
for(let y=0;y<24;y++)for(let x=0;x<48;x++)woodPixels.set(x<24?[100+x*2,60+y*2,30,255]:[7,8,9,255],4*(y*48+x));
const wood=materialWindow.HomeOffice.extractSharedWoodPixels(woodPixels,48,24,[{material:'oak_floor',index:0},{material:'sofa_fabric',index:1}]);
assert.equal(wood.material,'oak_floor');
assert.ok(wood.width>1&&wood.height>1&&wood.data.length===wood.width*wood.height*4&&new Set(wood.data).size>8,'Original photographic pixel variation must survive extraction');
for(let i=0;i<wood.data.length;i+=4){assert.ok(wood.data[i]>=100&&wood.data[i+1]>=60&&wood.data[i+2]===30,'Other material leaked into wood texture');}
assert.ok(loader.includes("sharedFloor:walkGroup.startsWith('shared-floor')")&&read('walk-camera.js').includes('htWoodFloor?.bind'),'Both renderers must use the same wood material');
const atlasPixels=new Uint8ClampedArray([10,20,30,10,50,60,70,200,7,8,9,255,1,2,3,255]);
assert.equal(materialWindow.HomeOffice.flattenSofaAtlasPixels(atlasPixels,4,1,[{material:'sofa_fabric',index:0},{material:'oak_floor',index:1}]),true);
assert.deepEqual([...atlasPixels],[30,40,50,255,30,40,50,255,7,8,9,255,1,2,3,255],'Sofa fabric must be uniformly opaque without modifying floor atlas');
assert.equal(r.bathroom_tile_profile.render_texture_policy,'canonical_geometry_only','Measured ceramic geometry must not inherit independent texture joints');
const bathAtlas=new Uint8ClampedArray([10,20,30,255,1,2,3,255,4,5,6,255,7,8,9,255,11,12,13,255,14,15,16,255,17,18,19,255,20,21,22,255]);
const bathSwatches=[{material:'bath_wall_tile',index:0},{material:'bathroom_floor_tile',index:1},{material:'ceramic_white',index:2},{material:'sofa_fabric',index:3}];
assert.deepEqual(materialWindow.HomeOffice.flattenBathroomWallAtlasPixels(bathAtlas,8,1,bathSwatches),['bath_wall_tile','ceramic_white']);
assert.deepEqual([...bathAtlas],[255,255,255,255,255,255,255,255,4,5,6,255,7,8,9,255,255,255,255,255,255,255,255,255,17,18,19,255,20,21,22,255],'Legacy wall tile texture must be neutral without modifying floors or upholstery');
assert.ok(read('index.html').includes('await HomeOffice.prepareMaterials(workingHtml,workingState)'),'Published viewer does not prepare plain sofa material before rendering');
assert.ok(read('preview-v10-renderer.js').includes('map:null,bumpMap:null,bumpScale:0,roughness:1'),'Legacy preview still uses repeating sofa texture');
assert.ok(loader.includes('function doorLayer(g)')&&loader.includes('if(f.swing)')&&loader.includes("' A'+r"),'Common plan lacks door swing arc');
for(const symbol of r.plan_features.filter(f=>f.kind==='door_opening_symbol'&&f.swing)){
 assert.ok(symbol.swing.points.length===3&&symbol.swing.radius_mm>0,'Missing canonical door arc '+symbol.entity_id);
}
assert.ok(loader.includes("Петли слева из кабинета (справа из коридора), внутрь к стене"),'Door properties do not reflect confirmed answer');

assert.ok(loader.includes("drawingProjectionRole(o,'plan')")&&loader.includes("drawingProjectionRole(o,'elevation')"),'Drawing must use canonical role policy in both views');
assert.ok(loader.includes("...($('photoobjects').checked?(wg?.object_details||[])"),'Elevation object projection must not depend on custom wall details');
assert.ok(loader.includes('overhead-projection')&&loader.includes('stroke-dasharray:5 3'),'Overhead projection must not be a filled floor footprint');
assert.ok(loader.includes("(wg?.object_details||[]).filter(d=>P.objects.some")&&loader.includes("drawingProjectionRole(o,'elevation')"),'Wall elevations must filter decorative objects through the canonical drawing role policy');
assert.ok(loader.includes("o.status==='planned_not_delivered'"),'Planned sofa lacks explicit source status on shared 2D plan');
assert.ok(loader.includes("d.width+' × '+d.depth"),'Sofa nominal dimensions missing from common object properties');
const fixtureSource="for(const o of ph.objects){if(o.render_suppressed_by)continue;const verts=o.parts.flatMap(q=>partVertices(q,o))";
const fixturePatched=materialWindow.HomeOffice.patchFixtureMeshes(fixtureSource);
assert.ok(fixturePatched.includes('function meshFixture(q,o,i)'),'Fixture mesh generator not installed');
assert.ok(fixturePatched.includes("for(const o of ph.objects){if(o.render_suppressed_by)continue;const verts=window.htImportedMeshVertices?.(o)||o.parts.flatMap((q,i)=>meshFixture(q,o,i))"),'Photo shapes are ignored or suppressed parts are restored');
assert.throws(()=>materialWindow.HomeOffice.patchFixtureMeshes('incompatible renderer'),/fixture geometry source/);
const fixtureBody=fixturePatched.slice(0,fixturePatched.indexOf('for(const o of ph.objects)'));
const fixtureMesh=new Function('rgb','partVertices',fixtureBody+';return meshFixture;')(()=>[255,255,255,255],()=>[]);
const bathRug=r.photo_objects.find(q=>q.id===1037),rugVertices=fixtureMesh(bathRug.parts[0],bathRug,0);assert.ok(rugVertices.length>10000&&new Set(rugVertices.map(v=>v[6].join(','))).size>30,'Bathroom rug photographic pattern lost');assert.ok(rugVertices.every(v=>v.slice(0,3).every((a,j)=>a>=bathRug.preview_bounds[0][j]-.001&&a<=bathRug.preview_bounds[1][j]+.001)),'Rug photo surface outside recorded bounds');
const woodRGB=s=>[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16),255];const woodFixture=new Function('rgb','partVertices',fixtureBody+';return meshFixture;')(woodRGB,()=>[]);const sill=r.photo_objects.find(q=>q.id===1022),woodVerts=woodFixture(sill.parts[0],sill,0);assert.ok(woodVerts.length>1000&&new Set(woodVerts.map(v=>v[6].join(','))).size>10,'Photo-derived sill surface must not be a flat color');assert.ok(woodVerts.every(v=>v.slice(0,3).every((a,j)=>a>=sill.preview_bounds[0][j]-.001&&a<=sill.preview_bounds[1][j]+.001)),'Wood finish extends beyond sill geometry');
assert.ok(sill.window_sill.continuous_wooden_solid&&sill.parts.length===2,'Bath sill must be one stepped wooden body');
assert.ok(!result.working.surfaces.some(s=>s.entity_id==='bathroom-window-sill'),'Duplicate architectural sill still rendered');
assert.equal(woodFixture(sill.parts[1],sill,1).length,0,'Second independent wood sill draw');
const sillTop=sill.preview_bounds[1][2],topArea=woodVerts.reduce((sum,v,i)=>{if(i%3)return sum;const a=v,b=woodVerts[i+1],c=woodVerts[i+2];return Math.abs(a[2]-sillTop)<.001&&Math.abs(b[2]-sillTop)<.001&&Math.abs(c[2]-sillTop)<.001?sum+Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2:sum;},0);
{const expectedArea=sill.parts.reduce((sum,p)=>sum+p[3]*p[4],0);assert.ok(Math.abs(topArea-expectedArea)<.01,'Continuous wood covers entire sill top exactly once: '+topArea+' vs '+expectedArea);}
{const again={};engine.openDatabase(again,JSON.parse(JSON.stringify(db)));assert.deepEqual(again.photo_layer.objects.find(q=>q.id===1022&&Number(q.room)===2).parts,sill.parts,'Bath sill changes on reopening');}

const lowerBathBox=r.photo_objects.find(q=>q.id===1031),boxTiles=woodFixture(lowerBathBox.parts[0],lowerBathBox,0);
assert.deepEqual(lowerBathBox.tile_finish.tile_dimensions_mm,[180,115]);
assert.equal(lowerBathBox.tile_finish.grout_mm,3);
assert.ok(boxTiles.length>100&&new Set(boxTiles.map(v=>v[6].join(','))).size===2,'Lower bathroom box must show measured tile and grout module');
assert.ok(boxTiles.every(v=>v.slice(0,3).every((x,j)=>x>=lowerBathBox.preview_bounds[0][j]-.001&&x<=lowerBathBox.preview_bounds[1][j]+.001)),'Box tile outside measured envelope');
const toiletWood=r.photo_objects.find(q=>q.id===1018),lidWood=woodFixture(toiletWood.parts[4],toiletWood,4),seatWood=woodFixture(toiletWood.parts[2],toiletWood,2);
assert.ok(new Set(lidWood.map(v=>v[6].join(','))).size>10&&new Set(seatWood.map(v=>v[6].join(','))).size>10,'Wooden toilet seat or lid still flat');
assert.ok(lidWood.some(v=>v[6].join(',')===woodRGB('#eeeae0').join(',')),'Photo-observed lid bumpers missing');
const radiatorParts=new Function('rgb','partVertices',fixtureBody+';return meshFixture;')(x=>x,p=>[p]);const bathRad=r.photo_objects.find(q=>q.id===1023),radBody=bathRad.parts[0],radGrille=radiatorParts(radBody,bathRad,0);assert.ok(radGrille.length>40,'Open radiator top grille missing');assert.ok(radGrille.every(p=>p.slice(0,3).every((a,j)=>a>=radBody[j]&&a+p[j+3]<=radBody[j]+radBody[j+3]+.001)),'Radiator grille outside canonical envelope');
const textileMesh=new Function('rgb','partVertices',fixtureBody+';return meshFixture;')(x=>x,()=>[]);
for(const id of [1033,1034,1036]){
 const o=r.photo_objects.find(q=>q.id===id);
 const indices=id===1036?o.part_shapes.map((shape,i)=>shape==='hanging_robe'?i:-1).filter(i=>i>=0):[id===1034?1:0];
 assert.equal(indices.length,id===1036?2:1,'Expected hanging textile bodies: '+id);
 for(const i of indices){
  const p=o.parts[i],v=textileMesh(p,o,i);
  assert.ok(v.length>1000,'Hanging textile has no drape mesh: '+id+'/'+i);
  assert.ok(v.every(a=>a.slice(0,3).every((x,j)=>x>=p[j]-1e-6&&x<=p[j]+p[j+3]+1e-6)),'Textile escapes working envelope');
  if(id!==1036)assert.equal(new Set(v.map(a=>a[6])).size,2,'Striped towel lost its two colours');
 }
}
const faucetMesh=new Function('rgb','partVertices',fixtureBody+';return meshFixture;')(x=>x,p=>[p]);const bathTap=r.photo_objects.find(q=>q.id===1027);for(const i of [3,4])assert.equal(faucetMesh(bathTap.parts[i],bathTap,i).length,4,'Cross handle must have stem, two crossbars and cap');assert.equal(faucetMesh(bathTap.parts[6],bathTap,6).length,2,'Hand shower head missing');
const oval=photographedVanity.parts[5],cutVertices=fixtureMesh(photographedVanity.parts[1],photographedVanity,1);
assert.ok(cutVertices.length>100,'Wood corners around elliptical inset basin are missing');
assert.ok(cutVertices.every(p=>Math.hypot((p[0]-oval[0]-oval[3]/2)/(oval[3]/2),(p[1]-oval[1]-oval[4]/2)/(oval[4]/2))>=.93999),'Countertop must not cover oval basin');
for(const id of [1029,1030]){const o=r.photo_objects.find(q=>q.id===id);const v=fixtureMesh(o.parts[0],o,0);assert.ok(v.length>1000,'Draped fabric not tessellated');assert.ok(o.parts.slice(1).every((p,i)=>fixtureMesh(p,o,i+1).length===0),'Detached fabric strips still rendered');assert.ok(v.every(p=>p.slice(0,3).every((x,i)=>x>=o.preview_bounds[0][i]-1e-6&&x<=o.preview_bounds[1][i]+1e-6)),'Fabric exceeds recorded bounds');}

for(const [id,index,shape] of [[1015,5,'basin'],[1016,0,'ellipse_y'],[1018,2,'seat']]){
 const object=r.photo_objects.find(o=>o.id===id);assert.equal(object.part_shapes[index],shape);
 const q=object.parts[index],v=fixtureMesh(q,object,index);assert.ok(v.length>100,'Fixture shape not tessellated: '+id);
 const axis=shape==='ellipse_y'?2:1,center=[q[0]+q[3]/2,q[axis]+q[axis+3]/2];
 assert.ok(v.every(p=>Math.hypot((p[0]-center[0])/(q[3]/2),(p[axis]-center[1])/(q[axis+3]/2))<=1.00001),'Fixture mesh has rectangular corner: '+id);
}
assert.match(loader,/new URL\('apartment-db\.json(?:\?v=[^']+)?',location\.href\),\{cache:'no-store'\}/,'Site must fetch the current canonical apartment database');
assert.ok(loader.includes('type="checkbox" checked> Размеры</label><select id="dimlevel"'),'Engineering dimensions are hidden on first open');
assert.ok(!loader.includes('Обстановка по фото ≈\',\'<input id="photoobjects" type="checkbox">'),'Office furniture is forced off on first open');
const entrySurvey=db.records.rooms.find(q=>q.id===3).measurement?.upper_entrance_recess;
if(entrySurvey?.lighting?.led_project){
 const {entryLightingProject,directLux:entryLux}=await import('../lighting-preview.mjs');
 const project=entryLightingProject(entrySurvey),fixtures=project.designs.strip.fixtures;
 const cabinet=db.records.photo_objects.find(q=>q.id===13120),slats=cabinet.parts.filter(p=>p[7]?.shape==='louver_slat');
 if(entrySurvey.design_candidate.door_catalog.slat_profile){assert.equal(slats.length,30);assert.ok(slats.every(p=>p[4]<=20&&p[5]>26),'Louvers must fit the catalog frame and overlap in front projection');assert.ok(loader.includes("meta?.shape==='louver_slat'"),'Shared 3D must use inclined slat geometry');}
 for(const id of entrySurvey.visible_utility_object_ids||[])assert.ok(db.records.photo_objects.some(q=>q.id===id&&q.category!=='furniture'),'Visible utility must be independent: '+id);
 assert.equal(fixtures.length,8);
 assert.ok(Math.abs(fixtures.reduce((s,f)=>s+f.flux_lm,0)-508.5)<.001,'Entry strip flux distribution');
 assert.ok(entryLux(fixtures[0],[fixtures[0].x,fixtures[0].y,fixtures[0].z-500])>0,'LED must emit light below cabinet');
 assert.ok(loader.includes("roomsel.value==='3'?3:5"),'Existing light control must open entry lighting');
 assert.ok(loader.includes("if(htHidden.has(String(b.id)))continue"),'Hidden furniture must be skipped in render and picking');
 assert.ok(loader.includes("htFurnitureShowAll.onclick"),'Restore furniture visibility control missing');
 const floor=db.records.floors.find(q=>q.id===3439849),base=db.records.architecture.find(q=>q.id==='face-3439849');
 const left=db.records.architecture.find(q=>q.id==='face-3435854'),anchor=entrySurvey.design_candidate.anchor;
 assert.ok(left.triangles.flat().some(p=>Math.abs(p[1]-anchor.world_y_back-50)<.001),'Left reveal 50 mm not represented in mesh');
 const x=anchor.world_x_left-entrySurvey.width_mm,back=anchor.world_y_back-entrySurvey.recess_depth_right_mm;
 if(entrySurvey.upper_recess_geometry){
  const upper=entrySurvey.upper_recess_geometry,ret=r.architecture.find(q=>q.id==='face-3435178');
  assert.ok(ret.triangles.flat().some(p=>Math.abs(p[0]-x)<.001&&Math.abs(p[1]-back)<.001&&Math.abs(p[2]-upper.bottom_world_z_mm)<.001),'Upper right return missing');
  assert.ok(ret.triangles.flat().every(p=>p[2]>=upper.bottom_world_z_mm-.001),'Upper return incorrectly extends to floor');
  assert.ok(!floor.rings[0].some(p=>Math.abs(p[0]-x)<.001&&Math.abs(p[1]-back)<.001),'Upper recess must not be a floor-plan notch');
  assert.ok(!base.triangles.flat().some(p=>Math.abs(p[0]-x)<.001&&Math.abs(p[1]-back)<.001),'Floor mesh incorrectly follows upper niche');
 }else{
  assert.ok(floor.rings[0].some(p=>Math.abs(p[0]-x)<.001&&Math.abs(p[1]-back)<.001),'Right return absent from floor contour');
  assert.ok(base.triangles.flat().some(p=>Math.abs(p[0]-x)<.001&&Math.abs(p[1]-back)<.001),'Floor mesh does not follow canonical contour');
 }
}
// Furniture selection uses canonical roles, never translated display names.
for(const id of [13120,13101,13102,13103,1025,1026,1008,14015,15006]){
 assert.ok(engine.isHideableFurniture(r.photo_objects.find(q=>q.id===id)),'Furniture cannot be hidden: '+id);
}
for(const id of [1009,1012,14024,15005,13121,13122,13123,13124,13125,13126,13127]){
 assert.ok(!engine.isHideableFurniture(r.photo_objects.find(q=>q.id===id)),'Non-furniture would disappear: '+id);
}
assert.ok(loader.includes('window.HomeTwinWorking.isHideableFurniture(o)'),'3D furniture controls must use canonical visibility');
const entryFinish=r.floor_finishes.find(q=>q.id==='entrance-wood-look-tile');
assert.equal(entryFinish.transition_clear_width_mm,1315);
assert.equal(entryFinish.transition_wall_width_mm,1315+2*15);
const tileModule=engine.entryTileModule(entryFinish);
assert.deepEqual(tileModule,{length:894,width:145,g:2,pitchX:147,pitchY:896},'Measured tile size excludes grout');
const baseboards=r.architecture.find(q=>q.id==='entrance-photo-baseboards');
assert.ok(baseboards?.triangles.length&&baseboards.runs.length>=4,'Missing photo-observed skirting boards');
assert.ok(baseboards.runs.every(q=>q.projection_mm===15),'Skirting depth must use owner measurement');
assert.equal(entryFinish.baseboard.actual_height_mm,null,'Do not certify estimated skirting height');
{
 const std=r.baseboard_standard,boards=r.architecture.filter(q=>q.id.startsWith('common-baseboard-')||q.id==='entrance-photo-baseboards');
 assert.deepEqual(std.room_ids,[1,3,4,5,9]);assert.deepEqual(std.absent_room_ids,[2,6,7,8]);
 assert.ok(boards.every(q=>q.working_height_mm===80&&Math.abs(Math.max(...q.triangles.flat().map(p=>p[2]))-Math.min(...q.triangles.flat().map(p=>p[2]))-80)<.001),'Skirting height must be 80 mm in actual meshes');
 assert.ok(std.room_ids.every(id=>boards.some(q=>q.room_id===id))&&boards.every(q=>std.room_ids.includes(q.room_id)),'Incorrect skirting room scope');
 const passage=r.rooms.find(q=>q.id===5).geometry.openings.find(q=>q.id==='living-entry').working_detail.working_opening_bounds_mm;
 const mid=passage[1]+400,side=(x)=>boards.filter(q=>q.room_id===3).flatMap(q=>q.runs).some(q=>Math.abs(q.a[0]-x)<5&&Math.abs(q.b[0]-x)<5&&Math.min(q.a[1],q.b[1])<mid&&Math.max(q.a[1],q.b[1])>mid);
 assert.ok(side(passage[0])&&side(passage[3]),'Living entrance recess side skirting missing');
}
const threshold=r.architecture.find(q=>q.id==='entrance-tile-floor-threshold');
assert.ok(threshold?.triangles.length,'Measured entrance threshold not generated');
const thresholdY=threshold.triangles.flat().map(p=>p[1]);
assert.ok(Math.abs(Math.max(...thresholdY)-Math.min(...thresholdY)-1315)<.01,'Threshold must use owner clear span, not archive wall width');
// Current hall photographs override obsolete archive spotlights.
for(const id of [65,66,67,68,85]){assert.ok(!r.objects.some(q=>q.id===id),'Obsolete hall wall lamp '+id);assert.ok(geometry.skipObjects.has(id),'Obsolete hall mesh '+id);}
const hallRack=r.photo_objects.find(q=>q.id===13128);
assert.ok(hallRack?.parts.length>30&&engine.isHideableFurniture(hallRack),'Existing hall tree missing from furniture');
assert.deepEqual(hallRack.actual_dimensions_mm,[374,1780,1813]);
assert.equal(hallRack.section_layout.right_width_reported_mm,550);
assert.equal(hallRack.section_layout.right_width_status,'owner_measured_2026-12-16');
assert.deepEqual(hallRack.section_layout.owner_measured_clear_widths_mm,[547,567,550]);
assert.deepEqual(hallRack.section_layout.clear_widths_mm,[551,571,550]);
assert.equal(hallRack.drawer_type,'pull_out');
assert.equal(hallRack.part_roles.filter(x=>x==='drawer_front').length,3);
assert.equal(hallRack.owner_measurements_mm.seat_height,386);
assert.equal(hallRack.part_roles.filter(x=>x==='horizontal_grain_hook_board').length,3);
assert.equal(hallRack.part_roles.filter(x=>x==='upper_hook').length,9);
assert.equal(hallRack.part_roles.filter(x=>x==='lower_hook').length,9);
assert.ok(hallRack.parts.every((p,i)=>!['upper_hook','lower_hook'].includes(hallRack.part_roles[i])||p[7]?.shape==='tube_path'));
assert.deepEqual(hallRack.working_dimensions_mm,[1780,374,1813]);
assert.deepEqual(hallRack.section_layout.owner_seat_overhang_mm,[0,0]);
assert.deepEqual(hallRack.section_layout.owner_top_shelf_overhang_mm,[0,0]);
assert.equal(hallRack.section_layout.width_chain_residual_mm,0);
assert.equal(hallRack.section_layout.owner_observation_residual_mm,8);
assert.equal(hallRack.section_layout.width_chain_status,'working_geometry_closed_owner_observation_residual_retained');
{
 const p=hallRack.parts.filter((p,i)=>['side','divider'].includes(hallRack.part_roles[i])).sort((a,b)=>a[1]-b[1]);
 assert.deepEqual(p.slice(1).map((q,i)=>q[1]-p[i][1]-p[i][4]),[551,571,550]);
 assert.equal(hallRack.owner_measurements_mm.divider_thickness,27);
 assert.ok(p.every(q=>q[4]===27));
 assert.deepEqual(hallRack.section_layout.working_partition_thickness_mm,[27,27,27,27]);
 for(const role of ['seat','top_shelf']){const q=hallRack.parts[hallRack.part_roles.indexOf(role)];assert.equal(q[1],p[0][1]);assert.equal(q[1]+q[4],p.at(-1)[1]+p.at(-1)[4]);}
 assert.equal(hallRack.parts[hallRack.part_roles.indexOf('top_shelf')][3],275);
 assert.equal(hallRack.preview_bounds[1][1]-hallRack.preview_bounds[0][1],1780);
 assert.equal(hallRack.placement_reference.right_wall_working_y_mm-hallRack.preview_bounds[1][1],15);
 assert.equal(hallRack.actual_dimensions_mm[1]-(547+567+550+4*hallRack.owner_measurements_mm.divider_thickness),8);
}
// Changing the canonical survey must regenerate the actual rack, not merely its labels.
{
 const source=JSON.parse(readFileSync(new URL('../apartment-db.json',import.meta.url),'utf8')),w={};new Function('window',readFileSync(new URL('../working-model.js',import.meta.url),'utf8'))(w);
 const m=source.survey.photo_surveys.find(q=>q.feature_id==='apartment-entrance-zone').existing_furniture_and_lighting.coat_rack_owner_measurements.values;
 Object.assign(m,{clear_right_reported:552,top_depth:280,right_gap_mm:17});w.HomeTwinWorking.openDatabase({},source);
 const rack=source.records.photo_objects.find(q=>q.id===13128),p=rack.parts.filter((p,i)=>['side','divider'].includes(rack.part_roles[i])).sort((a,b)=>a[1]-b[1]);
 assert.deepEqual(p.slice(1).map((q,i)=>q[1]-p[i][1]-p[i][4]),[550,570,552]);
 assert.equal(rack.parts[rack.part_roles.indexOf('top_shelf')][3],280);
 assert.equal(rack.placement_reference.right_wall_working_y_mm-rack.preview_bounds[1][1],17);
 assert.equal(rack.section_layout.owner_observation_residual_mm,6);
 const saved=JSON.stringify(rack);w.HomeTwinWorking.openDatabase({},source);assert.equal(JSON.stringify(source.records.photo_objects.find(q=>q.id===13128)),saved,'Rack regeneration must be idempotent');
}
assert.ok(read('office-update-loader.js').includes('col=htRackFinish(col,color.rgb,world,nn,objectId)'),'Hall rack grain not wired to renderer');

assert.ok(r.architecture.some(q=>q.id==='entry-kitchen-globe-preview'&&q.room_id===3),'Second hall globe missing');
assert.ok(r.photo_objects.some(q=>q.id===13129&&!engine.isHideableFurniture(q)),'Second pendant suspension must remain visible');
const shell=read('index.html');
assert.match(shell,/<script src="office-update-loader\.js\?v=[^"]+"><\/script>/,'Published shell must load the versioned shared-drawing module');
assert.ok(!shell.includes('office-sheet.js')&&!shell.includes('office-workspace.js'),'Published shell embeds an alternate office drawing');
console.log('PASS: 9 room outlines, office windows/door/furniture, bathroom fixtures, 3D and idempotent reload');

// Photo-derived bedroom door must occupy the original opening and remain single, with two glazing sections.
{
 const bdb=JSON.parse(readFileSync(new URL('../apartment-db.json',import.meta.url),'utf8')),w={};new Function('window',readFileSync(new URL('../working-model.js',import.meta.url),'utf8'))(w);const view={};w.HomeTwinWorking.openDatabase(view,bdb);const rr=bdb.records,bed=rr.rooms.find(q=>q.id===1),door=bed.geometry.openings.find(q=>q.id==='bedroom-entry');assert.ok(door&&JSON.stringify(door.actual_leaf_dimensions_mm)===JSON.stringify([800,30,1997]));assert.equal(door.working_glazing_count,2);assert.equal(rr.plan_features.filter(q=>q.kind==='door_swing'&&q.entity_id==='bedroom-entry').length,1);const glass=rr.architecture.filter(q=>q.id.startsWith('bedroom-entry-detail-leaf-')&&q.kind==='glass');assert.equal(glass.length,2);assert.ok(door.element_ids.every(id=>view.working.surfaces.some(s=>s.entity_id===id)));const before=JSON.stringify(rr.architecture.filter(q=>q.id.startsWith('bedroom-entry-detail-')));w.HomeTwinWorking.openDatabase({},bdb);assert.equal(JSON.stringify(rr.architecture.filter(q=>q.id.startsWith('bedroom-entry-detail-'))),before,'Bedroom regeneration must be idempotent');
}

// Shared door leaf colours and shape must remain identical in every room instance.
{
 const raw=JSON.parse(readFileSync(new URL('../apartment-db.json',import.meta.url),'utf8')),w={};new Function('window',readFileSync(new URL('../working-model.js',import.meta.url),'utf8'))(w);const view={};w.HomeTwinWorking.openDatabase(view,raw);
 const r=raw.records,template=r.interior_door_template,prefixes=['bedroom-entry-detail-leaf-','bath-door-photo-leaf-','living-entry-detail-leaf-','office-detail-door-shared-','shower-entry-detail-leaf-','kitchen-entry-detail-leaf-'];
 const signature=prefix=>r.architecture.filter(a=>a.id.startsWith(prefix)).map(a=>[a.id.slice(prefix.length),a.kind,a.color,a.triangles.length]).sort((a,b)=>a[0].localeCompare(b[0]));
 assert.ok(signature(prefixes[0]).length>10);for(const prefix of prefixes.slice(1))assert.deepEqual(signature(prefix),signature(prefixes[0]),'Shared door mismatch: '+prefix);
 assert.equal(template.instances.length,6);const sh=r.rooms.find(x=>x.id===6).geometry.openings.find(x=>x.id==='shower-entry');assert.equal(sh.kind,'door');assert.equal(sh.actual_leaf_dimensions_mm,null);assert.ok(Math.abs(sh.working_opening_bounds_mm[4]-sh.working_opening_bounds_mm[1]-645)<.01);assert.ok(sh.element_ids.every(id=>view.working.surfaces.some(s=>s.entity_id===id)));
 const kitchen=r.rooms.find(x=>x.id===7).geometry.openings.find(x=>x.id==='kitchen-entry');assert.equal(kitchen.kind,'door');assert.equal(kitchen.actual_door_presence,true);assert.ok(kitchen.element_ids.every(id=>view.working.surfaces.some(s=>s.entity_id===id)));const arc=r.plan_features.find(f=>f.entity_id==='shower-entry'&&f.kind==='door_swing');assert.ok(arc&&arc.points[2][0]<arc.points[0][0]&&arc.points[1][1]<arc.points[0][1]);assert.equal(arc.sweep,0);assert.equal(sh.actual_opening_direction,'outward');assert.equal(sh.actual_hinge_side,'right_from_inside_shower');assert.equal(sh.swing_toward_room_id,7);
 const showerHinges=r.architecture.filter(q=>/^shower-entry-detail-leaf-hinge-\d+$/.test(q.id));assert.equal(showerHinges.length,2);for(const q of showerHinges){const ys=q.triangles.flat().map(p=>p[1]);assert.ok(Math.abs(Math.max(...ys)-arc.points[0][1])<1e-7&&Math.min(...ys)>arc.points[0][1]-10);assert.ok(view.working.surfaces.some(s=>s.entity_id===q.id));}const swing=r.interior_door_swing_audit.find(q=>q.entity_id==='shower-entry');assert.equal(swing.max_sampled_overlap_mm2,0);assert.equal(swing.continuous_clearance.certified,true);assert.ok(swing.continuous_clearance.jambs.every(j=>j.minimum_separation_lower_bound_mm>0));assert.equal(swing.field_verified,false);
 console.log('PASS: identical shared door leaf materials and construction in six instances; confirmed kitchen and shower doors');
 // The common jamb body has eight side triangles. SH-Q04/05 add only
 // exposed end faces, which have their own physical coverage/area checks.
 const sharedFrameTriangleCount=a=>{

  if(/^office-entry-shared-frame-jamb-(left|right)-edges$/.test(a.id)){
   const obs=raw.survey.p0_junction_owner_measurements?.office;
   const bounds=(pts,k)=>[Math.min(...pts.map(p=>p[k])),Math.max(...pts.map(p=>p[k]))],pts=a.triangles.flat(),y=bounds(pts,1)[0],z=bounds(pts,2)[0],j=bounds(pts,0),left=a.id.includes('-left-'),side=left?'left':'right';
   const trim=r.architecture.find(q=>q.id==='office-entry-shared-frame-trim-room-'+side+'-edges'),head=r.architecture.find(q=>q.id==='office-entry-shared-frame-trim-room-head-edges');
   const c=bounds(trim.triangles.flat(),0),top=bounds(head.triangles.flat(),2)[0];
   const lo=left?Math.max(j[0],Math.min(j[1],c[1])):j[0],hi=left?j[1]:Math.max(j[0],Math.min(j[1],c[0]));
   const caps=a.triangles.filter(tr=>tr.every(p=>Math.abs(p[1]-y)<1e-7));
   const expected=obs?.corridor_side_left_leaf_to_casing_mm!=null?(hi-lo)*(top-z):0;
   assert.equal(caps.length,expected>1e-7?2:0,'Office exposed corridor jamb face count '+side);
   assert.ok(caps.flat().every(p=>p[0]>=lo-1e-7&&p[0]<=hi+1e-7&&p[2]>=z-1e-7&&p[2]<=top+1e-7));
   const signed=caps.reduce((sum,[A,B,C])=>sum+((B[2]-A[2])*(C[0]-A[0])-(B[0]-A[0])*(C[2]-A[2]))/2,0);
   assert.ok(Math.abs(signed+expected)<1e-6,'Office exposed jamb area and outward normal '+side);
   const active=view.working.surfaces.filter(v=>v.entity_id===a.id&&v.pts.every(p=>Math.abs(p[1]-y)<1e-7));
   assert.deepEqual(active.map(q=>q.pts),caps,'Office exposed jamb is in active 3D '+side);
   return a.triangles.length-caps.length;
  }
  // CORE-P57: the measured narrow bathroom casing exposes a portion of
  // its original jamb end. Validate the additional boundary, then compare
  // the unchanged eight shared body triangles with the common template.
  if(a.id==='bath-door-shared-frame-jamb-right-edges'){
   const obs=raw.survey.p0_junction_owner_measurements?.bathroom;
   const bounds=(pts,k)=>[Math.min(...pts.map(p=>p[k])),Math.max(...pts.map(p=>p[k]))],pts=a.triangles.flat(),x=bounds(pts,0)[0],z=bounds(pts,2)[0],j=bounds(pts,1);
   const trim=r.architecture.find(q=>q.id==='bath-door-shared-frame-trim-room-right-edges'),head=r.architecture.find(q=>q.id==='bath-door-shared-frame-trim-room-head-edges');
   const c=bounds(trim.triangles.flat(),1),top=bounds(head.triangles.flat(),2)[0];
   const lo=Math.max(j[0],Math.min(j[1],c[1])),hi=j[1];
   const caps=a.triangles.filter(tr=>tr.every(p=>Math.abs(p[0]-x)<1e-7));
   const expected=obs?.room_side_left_casing_width_mm!=null?(hi-lo)*(top-z):0;
   assert.equal(caps.length,expected>1e-7?2:0,'Bathroom exposed jamb end count');
   assert.ok(caps.flat().every(p=>p[1]>=lo-1e-7&&p[1]<=hi+1e-7&&p[2]>=z-1e-7&&p[2]<=top+1e-7),'Bathroom end lies on original jamb');
   const signed=caps.reduce((sum,[A,B,C])=>sum+((B[1]-A[1])*(C[2]-A[2])-(B[2]-A[2])*(C[1]-A[1]))/2,0);
   assert.ok(Math.abs(signed+expected)<1e-6,'Bathroom exposed jamb area and outward normal');
   const active=view.working.surfaces.filter(v=>v.entity_id===a.id&&v.pts.every(p=>Math.abs(p[0]-x)<1e-7));
   assert.deepEqual(active.map(q=>q.pts),caps,'Bathroom exposed jamb is in active 3D');
   return a.triangles.length-caps.length;
  }
  if(!/^shower-entry-shared-frame-jamb-(left|right)-edges$/.test(a.id))return a.triangles.length;
  const x=a.triangles.flat().map(p=>p[0]),ends=[Math.min(...x),Math.max(...x)];
  const side=a.id.includes('-left-')?'left':'right';
  const bounds=(pts,k)=>[Math.min(...pts.map(p=>p[k])),Math.max(...pts.map(p=>p[k]))],j=bounds(a.triangles.flat(),1),z=bounds(a.triangles.flat(),2)[0];
  for(const [i,name] of ['room','hall'].entries()){
   const trim=r.architecture.find(q=>q.id==='shower-entry-shared-frame-trim-'+name+'-'+side+'-edges');
   const head=r.architecture.find(q=>q.id==='shower-entry-shared-frame-trim-'+name+'-head-edges');
   const c=bounds(trim.triangles.flat(),1),top=bounds(head.triangles.flat(),2)[0],lo=side==='left'?c[1]:j[0],hi=side==='left'?j[1]:c[0],caps=a.triangles.filter(tr=>tr.every(p=>Math.abs(p[0]-ends[i])<1e-7));
   assert.ok(lo>=j[0]-1e-7&&hi<=j[1]+1e-7&&hi>=lo-1e-7,'SH-Q05 cap lies on original jamb '+name+' '+side);
   assert.equal(caps.length,hi-lo>1e-7?2:0,'SH-Q05 exposed end count '+name+' '+side);
   assert.ok(caps.flat().every(p=>p[1]>=lo-1e-7&&p[1]<=hi+1e-7&&p[2]>=z-1e-7&&p[2]<=top+1e-7));
   const signed=caps.reduce((sum,[A,B,C])=>sum+((B[1]-A[1])*(C[2]-A[2])-(B[2]-A[2])*(C[1]-A[1]))/2,0);
   assert.ok(Math.abs(signed-(i?1:-1)*(hi-lo)*(top-z))<1e-6,'SH-Q05 exposed end area and normal '+name+' '+side);
   assert.equal(view.working.surfaces.filter(v=>v.entity_id===a.id&&v.pts.every(p=>Math.abs(p[0]-ends[i])<1e-7)).length,caps.length);
  }
  return a.triangles.filter(tr=>!ends.some(x=>tr.every(p=>Math.abs(p[0]-x)<1e-7))).length;
 };
 const frameSignature=(room)=>r.architecture.filter(a=>a.room_id===room&&a.material_id===template.id&&['frame','trim'].includes(a.kind)&&!a.id.includes('-leaf-')&&!a.id.startsWith('office-detail-door-shared-')).map(a=>[a.id.replace(/^(bedroom-entry-detail-|bath-door-shared-frame-|living-entry-shared-frame-|office-entry-shared-frame-|shower-entry-shared-frame-|kitchen-entry-shared-frame-)/,''),a.kind,a.color,sharedFrameTriangleCount(a)]).sort((a,b)=>a[0].localeCompare(b[0]));
 const fsig=frameSignature(1);assert.ok(fsig.length>12);
 const casing=template.frame_profile.visible_casing_width_mm;assert.equal(casing,r.rooms.find(x=>x.id===4).measurement.entrance.trim_width_mm);
 for(const room of [1,2,4,5,6,7]){
  const rows=r.architecture.filter(a=>a.room_id===room&&a.material_id===template.id&&a.kind==='trim'&&/-head-/.test(a.id));
  const measured=room===6?r.rooms.find(q=>q.id===6).measurement.casing_observations:null;
  if(measured){
   // SH-Q03: room/hall in the shared mesh IDs are reversed relative to the physical shower faces.
   for(const [side,target] of [['room',measured.corridor_casing_width_mm],['hall',measured.room_casing_width_mm]]){
    assert.ok(Number.isFinite(target)&&target>0,'Missing measured shower casing profile '+side);
    const pts=rows.filter(a=>a.id.includes('-trim-'+side+'-head-')).flatMap(a=>a.triangles.flat());
    assert.ok(pts.length,'Missing shower header '+side);
    assert.ok(Math.abs(Math.max(...pts.map(p=>p[2]))-Math.min(...pts.map(p=>p[2]))-target)<.01,'Measured shower header width differs on '+side);
   }
  }else{
   const pts=rows.flatMap(a=>a.triangles.flat());assert.ok(pts.length);
   assert.ok(Math.abs(Math.max(...pts.map(p=>p[2]))-Math.min(...pts.map(p=>p[2]))-(room===1?70:casing))<.01,'Visible header width differs in room '+room);
  }
 }
 for(const room of [2,4,5,6,7])assert.deepEqual(frameSignature(room),fsig,'Shared full door frame mismatch: room '+room);
 assert.ok(r.architecture.filter(a=>a.id.startsWith('office-entry-shared-frame-')).every(a=>view.working.surfaces.some(s=>s.entity_id===a.id&&s.material_id===template.id)));
 assert.ok(r.architecture.filter(a=>a.render_suppressed_by==='office-entry-shared-frame').every(a=>!view.working.surfaces.some(s=>s.entity_id===a.id)));
 const trim=r.architecture.filter(a=>a.id.startsWith('office-entry-shared-frame-')&&a.kind==='trim'),ow=r.rooms.find(x=>x.id===4).working;
 assert.ok(Math.abs(Math.max(...trim.flatMap(a=>a.triangles.flat().map(p=>p[2])))-ow.anchor[2]-ow.door.outer_trim_height_mm)<.001,'Measured office outer trim height changed');
 const range=(prefix,part,axis)=>{const a=r.architecture.filter(q=>q.id.startsWith(prefix)&&q.id.includes(part)).flatMap(q=>q.triangles.flat().map(p=>p[axis]));assert.ok(a.length);return [Math.min(...a),Math.max(...a)];};
 const bathLeft=range('bath-door-shared-frame-','jamb-left',1),bathRight=range('bath-door-shared-frame-','jamb-right',1),bathLeaf=range('bath-door-photo-leaf-','handle-stile',1),bathHinge=range('bath-door-photo-leaf-','hinge-stile',1);assert.ok(Math.abs(bathLeaf[0]-bathLeft[1]-3)<.01&&Math.abs(bathRight[0]-bathHinge[1]-3)<.01,'Bathroom leaf side clearance');
 assert.ok(template.wood_texture.source_file==='IMG_20261130_141429_889.jpg');
 console.log('PASS: all six complete door frames, shared colour signature, no legacy office trim in scene; bath 3mm leaf clearances');
}

{
 // The room floors and aperture bridges must use one continuous wood material.
 const p=db.records.doorway_floor_policy,t=db.records.doorway_floor_transitions;
 assert.equal(p.bathroom_drop_mm,10);
 assert.equal(t.length,6);
 const z=db.records.architecture.find(a=>a.id==='working-face-0').triangles[0][0][2];
 for(const a of db.records.architecture.filter(a=>a.id.startsWith('shared-wood-floor-'))){
  assert.ok(a.triangles.every(q=>q.every(v=>Math.abs(v[2]-z)<1e-8)),'Wood floor plane mismatch '+a.id);
 }
 for(const roomId of [1,4,5,6,7])assert.equal(t.find(q=>q.room_id===roomId).level_difference_mm,0);
 for(const roomId of [1,4,5])assert.equal(t.find(q=>q.room_id===roomId).kind,'continuous_wood');
 for(const name of ['office','bedroom']){
  const a=db.records.architecture.find(q=>q.id==='shared-wood-floor-doorway-'+name);
  assert.ok(a?.triangles.length&&a.material_id==='apartment-shared-wood-floor');
  assert.ok(result.working.surfaces.some(s=>s.entity_id===a.id));
 }
 const step=db.records.architecture.find(q=>q.id==='doorway-floor-bathroom-step');
 const heights=step.triangles.flat().map(p=>p[2]);
 assert.ok(Math.abs(Math.max(...heights)-Math.min(...heights)-10)<1e-8);
 assert.ok(db.records.architecture.filter(q=>q.id.startsWith('bathroom-photo-floor-')).every(q=>q.triangles.every(t=>t.every(p=>Math.abs(p[2]-(z-10))<1e-8))));
 for(const id of ['face-3434118','face-3438278','face-3438305','living-entry-floor-level-junction','face-3440186'])assert.ok(!result.working.surfaces.some(q=>q.entity_id===id),'Old doorway barrier still visible '+id);
 const showerLeaf=db.records.architecture.filter(a=>a.id.startsWith('shower-entry-detail-leaf-')&&a.id.includes('top-rail')).flatMap(a=>a.triangles.flat().map(p=>p[2]));
 const showerHead=db.records.architecture.filter(a=>a.id.startsWith('shower-entry-shared-frame-jamb-head-')).flatMap(a=>a.triangles.flat().map(p=>p[2]));
 const showerFrame=db.records.architecture.filter(a=>a.id.startsWith('shower-entry-shared-frame-')).flatMap(a=>a.triangles.flat().map(p=>p[2]));
 assert.ok(showerLeaf.length&&showerHead.length&&showerFrame.length);
 assert.ok(Math.abs(Math.min(...showerHead)-Math.max(...showerLeaf)-5)<.01,'Shower door overlaps head or lacks 5 mm working clearance');
 assert.ok(Math.abs(Math.min(...showerFrame)-z)<.01,'Shower door frame not aligned with finished floor');
 for(const id of ['face-3438851','face-3438905','face-3438913','face-3438863','face-3438935'])assert.ok(!result.working.surfaces.some(s=>s.entity_id===id),'Superseded archive office trim still visible '+id);
 console.log('PASS: six floor junctions; continuous dry-room wood plane; exactly 10 mm bathroom drop; shower leaf head clearance');
}


 // Owner bedroom photos 2026-12-16: architrave joins must not overlap.
 {
  const r=db.records,range=(p,k)=>[Math.min(...p.map(v=>v[k])),Math.max(...p.map(v=>v[k]))];
  assert.equal(r.door_casing_mitre_audit.length,12);
  for(const f of r.plan_features.filter(q=>q.kind==='door_opening_symbol'&&q.frame_section_source_ids)){
   const axis=Math.abs(f.points[1][0]-f.points[0][0])>Math.abs(f.points[1][1]-f.points[0][1])?0:1;
   const pts=id=>r.architecture.filter(q=>q.id.startsWith(id.replace(/-edges$/,'-'))).flatMap(q=>q.triangles.flat());
   for(let i=0;i<f.casings.length;i+=2){
    const left=pts(f.casings[i].entity_id),right=pts(f.casings[i+1].entity_id),head=pts(f.casings[i].entity_id.replace(/left-edges$/,'head-edges'));
    const L=range(left,axis),R=range(right,axis),Z=range(head,2),eps=1e-5;
    const seam=(p,side)=>Z[0]+(Z[1]-Z[0])*(side===0?(L[1]-p[axis])/(L[1]-L[0]):(p[axis]-R[0])/(R[1]-R[0]));
    assert.ok(left.every(p=>p[2]<=seam(p,0)+eps)&&right.every(p=>p[2]<=seam(p,1)+eps),'Stile overlaps mitred header '+f.entity_id);
    assert.ok(head.every(p=>(p[axis]>=L[1]-eps||p[2]>=seam(p,0)-eps)&&(p[axis]<=R[0]+eps||p[2]>=seam(p,1)-eps)),'Header overlaps stile '+f.entity_id);
    for(const [p,u,z] of [[left,L[1],Z[0]],[left,L[0],Z[1]],[right,R[0],Z[0]],[right,R[1],Z[1]]]){
     assert.ok(p.some(v=>Math.abs(v[axis]-u)<eps&&Math.abs(v[2]-z)<eps)&&head.some(v=>Math.abs(v[axis]-u)<eps&&Math.abs(v[2]-z)<eps),'Mitre contact missing '+f.entity_id);
    }
   }
  }
  console.log('PASS: all twelve fitted architrave pairs have nonoverlapping mitred joints');
 }


{
 const q=r.bedroom_door_survey_audit,d=r.rooms.find(x=>x.id===1).geometry.openings.find(x=>x.id==='bedroom-entry'),f=r.plan_features.find(x=>x.entity_id==='bedroom-entry'&&x.kind==='door_opening_symbol'),p=db.survey.photo_surveys.find(x=>x.room_id===1).door_photo_profile.owner_survey_2026_12_16;
 const near=(a,b)=>assert.ok(Math.abs(a-b)<.001,'Bedroom door dimension '+a+' != '+b),bounds=(parts,k)=>{const v=parts.flatMap(x=>x.triangles.flat()).map(x=>x[k]);return [Math.min(...v),Math.max(...v)];};
 const body=r.architecture.filter(x=>/^bedroom-entry-detail-leaf-(hinge-stile|handle-stile)-/.test(x.id));
 for(const [axis,value] of [[0,p.leaf_width_mm],[1,p.leaf_thickness_mm],[2,p.leaf_height_mm]]){const b=bounds(body,axis);near(b[1]-b[0],value);}
 near(f.width_mm,p.clear_width_mm);near(f.swing.radius_mm,p.leaf_width_mm);near(bounds(r.architecture.filter(x=>x.id.startsWith('bedroom-entry-detail-jamb-head-')),2)[0]-d.working_opening_bounds_mm[2],p.clear_height_mm);
 const trim=r.architecture.filter(x=>x.id.startsWith('bedroom-entry-detail-trim-room-head-'));
 near(bounds(trim,2)[1]-d.working_opening_bounds_mm[2],2094);near(bounds(trim,1)[1]-bounds(trim,1)[0],10);near(q.frame_depth_residual_mm,0);near(q.working_frame_depth_mm,p.frame_depth_mm);near(q.working_corridor_wall_step_mm,p.corridor_wall_step_mm);near(q.working_right_casing_to_corner_mm,p.corridor_right_casing_to_corner_mm);near(q.unallocated_casing_to_clear_width_mm,10);assert.equal(q.field_verified,false);
 console.log('PASS: measured bedroom depth, flush wall, right corner clearance');
}


{
 const q=r.bedroom_door_survey_audit,p=db.survey.photo_surveys.find(x=>x.room_id===1).door_photo_profile.owner_survey_2026_12_16;
 const near=(a,b)=>assert.ok(Math.abs(a-b)<.001,'Bedroom fitted profile '+a+' != '+b);
 near(q.working_casing_inner_width_mm,p.corridor_outer_width_mm-p.corridor_casing_left_mm-p.corridor_casing_right_mm);
 near(q.working_casing_inner_width_mm-q.clear_width_mm,q.unallocated_casing_to_clear_width_mm);
 const faces=r.architecture.filter(x=>x.id.startsWith('bedroom-entry-casing-reveal-step-'));
 assert.equal(faces.length,2);
 for(const face of faces){assert.ok(result.working.surfaces.some(s=>s.entity_id===face.id));assert.equal(face.field_verified,false);}
 near(q.working_leaf_depth_from_casing_face_mm,p.closed_leaf_depth_from_corridor_casing_face_mm);
 near(q.working_corridor_outer_width_mm,p.corridor_outer_width_mm);near(q.working_corridor_casing_widths_right_left_mm[0],p.corridor_casing_right_mm);near(q.working_corridor_casing_widths_right_left_mm[1],p.corridor_casing_left_mm);
 assert.equal(q.candidate_corner_field_verified,false);
 console.log('PASS: independent casing and clear widths, physical reveal steps, measured finished envelope');
}

{
 // A source database has no derived shower preview before the iframe is compiled.
 const raw=JSON.parse(read('apartment-db.json')),r0=raw.records,mini={db:{records:{rooms:r0.rooms.filter(q=>q.id===6),floor_finishes:r0.floor_finishes.filter(q=>q.room_id===6),wall_finishes:r0.wall_finishes.filter(q=>q.room_id===6),photo_objects:[]},survey:{}}};
 assert.equal(mini.db.records.shower_finish_preview,undefined);
 const mock={},ImageStub=class{naturalWidth=512;naturalHeight=1024;async decode(){}},doc={createElement:()=>({getContext:()=>({drawImage(){},getImageData(){return {data:new Uint8Array(512*1024*4)}}})})};
 new Function('window','fetch','location','Image','document','btoa',read('office-update-loader.js'))(mock,async()=>({ok:true,text:async()=>read('materials/shower-stone-photo-20261216-r1.data')}),{href:'https://test.invalid/'},ImageStub,doc,()=> 'test-pixels');
 const html=await mock.HomeOffice.prepareMaterials('<html><head></head></html>',mini);assert.ok(html.includes('ht-shower-stone-pixels')&&html.includes('"grids":null'));
 const p=r.shower_finish_preview;for(const mode of [10,11,12])assert.deepEqual(p.texture_grids[mode].slice(2),[601,601]);
 assert.equal(p.texture_grids[11][1],p.base_floor_z_mm);assert.equal(p.texture_grids[12][1],p.base_floor_z_mm);
 assert.ok(read('office-update-loader.js').includes('syncShowerGrid(D.canonical.records.shower_finish_preview)'));
 console.log('SH-14: raw DB raster preparation and derived mesh UV grid passed');
}
