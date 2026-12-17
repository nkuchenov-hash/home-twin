// Apartment-wide consistency audit: measured values are constraints, not suggestions.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const db=JSON.parse(read('apartment-db.json')),win={};
new Function('window',read('working-model.js'))(win);
const measuredView={};win.HomeTwinWorking.openDatabase(measuredView,db);
const r=db.records,p=db.meta.consistency_policy,issues=[],progressChecks=[];
// Owner-directed removals are scoped to office; bathroom ID 1022 is unrelated.
const officeRemovedSource=new Set([1011,1013,1021,1022]),officeRemovedActive=new Set([1011,1013,14021,14022]);
const officeSurvey=db.survey.photo_surveys.find(q=>q.room_id===4);
const retainedShelf=officeSurvey.objects.find(o=>o.id===1014),activeShelf=r.photo_objects.find(o=>o.id===1014&&Number(o.room)===4);
assert.ok(retainedShelf&&activeShelf,'Measured office shelf must remain in source and active model');
assert.deepEqual(retainedShelf.owner_measurements_mm,{width:720,depth:293,overall_height:1730});
assert.deepEqual(activeShelf.actual_dimensions_mm,[293,720,1730]);
assert.ok(officeSurvey.objects.every(o=>!officeRemovedSource.has(o.id)),'Owner-removed office object in source survey');
assert.ok(r.photo_objects.every(o=>Number(o.room)!==4||!officeRemovedActive.has(o.id)),'Owner-removed office object restored in active geometry');
assert.ok(r.photo_objects.some(o=>Number(o.room)===4&&o.id===1010),'Office synthesizer must remain');
assert.ok((officeSurvey.superseded_archive_ids||[]).every(id=>db.meta.skip_asset_ids.includes(id)),'Office archival assets must remain suppressed');

const report=(id,actual,expected,tol,unit)=>{assert.ok(Number.isFinite(actual)&&Number.isFinite(expected),'Non-finite constraint: '+id);const residual=Math.abs(actual-expected);progressChecks.push({id,actual,expected,tolerance:tol,residual,unit,pass:residual<=tol});if(residual>tol)issues.push({id,actual,expected,residual,unit});};
// K04-Q08: compare the owner measurement against the actual emitted return face.
{
 const o=r.kitchen_geometry_audit?.cabinet_reconstruction?.owner_request?.graphite_return_depth_observation;
 if(o){
  const pts=measuredView.working.surfaces.filter(q=>q.entity_id===o.source_face_id).flatMap(q=>q.pts);
  assert.ok(pts.length&&pts.every(q=>Math.abs(q[0]-pts[0][0])<.001),'K04-Q08 physical return surface');
  report('kitchen-graphite-return-depth',Math.max(...pts.map(q=>q[1]))-Math.min(...pts.map(q=>q[1])),o.actual_finished_return_depth_mm,p.linear_tolerance_mm,'mm');
 }
}
// K10-Q01: six owner-observed envelope dimensions from active box parts.
// One basket was measured; count the shared profile once, not as nine independent measurements.
{
 const o=r.kitchen_geometry_audit?.entry_accessories_reconstruction?.owner_request;
 if(o){
  const measure=(id,axis)=>{const x=r.photo_objects.find(q=>q.id===id);assert.ok(x?.parts?.length,'K10 active physical parts '+id);return Math.max(...x.parts.map(q=>q[axis]+q[axis+3]))-Math.min(...x.parts.map(q=>q[axis]));};
  for(const [kind,id,axes] of [['fridge',17130,[0,1,2]],['basket',17131,[1,0,2]]])for(const [i,name] of ['width','depth','height'].entries()){
   const target=o[kind+'_'+name+'_mm'];if(target!=null)report('kitchen-k10-'+kind+'-'+name,measure(id,axes[i]),target,p.linear_tolerance_mm,'mm');
  }
 }
}
// K11-Q01: use emitted furniture parts and actual inventory, not copied metadata.
{
 const o=r.kitchen_geometry_audit?.dining_reconstruction?.owner_request;
 if(o?.status==='owner_measured'){
  const group=measuredView.photo_layer.objects.filter(q=>q.feature_id==='K11-dining-photo-v1'),table=group.find(q=>q.id===17140),top=table.parts.find((q,i)=>table.part_roles[i]==='tabletop'),floorId=r.rooms.find(q=>q.id===7).geometry.floor_id,sourceId='face-'+floorId;
  // The actual kitchen floor is a material partition of the canonical floor.
  // Read only its emitted clear-floor cells, not the suppressed base or raised sill.
  const floorParts=r.architecture.filter(q=>q.parent_floor_id===floorId&&q.source_surface_id===sourceId&&!q.render_suppressed_by);
  const floorIds=new Set(floorParts.map(q=>q.id)),floor=measuredView.working.surfaces.filter(q=>floorIds.has(q.entity_id)).flatMap(q=>q.pts);
  assert.ok(floorParts.length&&floor.length&&floor.every(p=>Math.abs(p[2]-floor[0][2])<1e-6),'K11 active canonical finished-floor plane');
  assert.ok(top&&floor.length,'K11 active table and floor');
  report('kitchen-k11-table-width',top[3],o.table_width_mm,1e-6,'mm');
  report('kitchen-k11-table-depth',top[4],o.table_depth_mm,1e-6,'mm');
  report('kitchen-k11-table-height',top[2]+top[5]-Math.min(...floor.map(q=>q[2])),o.table_height_mm,1e-6,'mm');
  report('kitchen-k11-chair-count',group.filter(q=>q.part_roles.includes('green_seat_cushion')).length,o.chair_count,0,'count');
 }
}
// SH-Q08: independent measured worktop dimensions, actual emitted solid and floor datum.
{
 const room=r.rooms.find(q=>q.id===6),o=room.measurement.furniture_observations?.countertop;if(o?.object_reference===82){
  const a=r.shower_vanity_worktop_audit,p=measuredView.photo_layer.objects.find(q=>q.id===a?.worktop_id),floor=measuredView.working.surfaces.filter(q=>q.entity_id==='face-'+room.geometry.floor_id).flatMap(q=>q.pts);assert.ok(p?.parts.length===1&&floor.length,'SH-Q08 active solid and floor');const q=p.parts[0],base=Math.min(...floor.map(v=>v[2]));
  report('shower-vanity-worktop-width',q[3],o.width_mm,1e-6,'mm');report('shower-vanity-worktop-depth',q[4],o.depth_mm,1e-6,'mm');report('shower-vanity-worktop-thickness',q[5],o.thickness_mm,1e-6,'mm');report('shower-vanity-worktop-top-height',q[2]+q[5]-base,o.top_height_mm,1e-6,'mm');
 }
}
// K04-Q07: compare the measured finished wall to actual emitted geometry.
{
 const o=r.kitchen_geometry_audit?.cabinet_reconstruction?.owner_request?.sink_wall_span_observation;
 if(o){const p=measuredView.working.surfaces.filter(q=>q.entity_id===o.source_face_id).flatMap(q=>q.pts);assert.ok(p.length,'K04 measured wall has no active faces');const span=Math.max(...p.map(q=>q[0]))-Math.min(...p.map(q=>q[0]));report('kitchen-graphite-wall-finished-span',span,o.actual_finished_wall_span_mm,1e-6,'mm');}
}
// CORE-P61-Q01: test actual emitted finish vertices against the owner observation.
{
 const obs=db.survey.photo_surveys.find(q=>q.feature_id==='apartment-entrance-zone').floor.transition.level_observation;
 const z=prefix=>measuredView.working.surfaces.filter(q=>q.entity_id.startsWith(prefix)).flatMap(q=>q.pts.map(p=>p[2]));
 const tile=z('entrance-tile-floor-tile-'),wood=z('shared-wood-floor-3-');
 assert.ok(obs&&tile.length&&wood.length,'Missing entrance finished-floor evidence');
 const min=a=>a.reduce((n,v)=>Math.min(n,v),Infinity),max=a=>a.reduce((n,v)=>Math.max(n,v),-Infinity);
 report('corridor-entry-tile-planarity',max(tile)-min(tile),0,1e-6,'mm');
 report('corridor-entry-parquet-planarity',max(wood)-min(wood),0,1e-6,'mm');
 report('corridor-entry-finished-floor-level',min(tile)-min(wood),obs.tile_minus_parquet_mm,1e-6,'mm');
}
// C05: even the lower end of the owner-reported plywood range must fit.
{
 const o=db.survey.large_cupboard_foam_block_topology?.assembly_observation;
 if(o){
  const f=r.architecture.find(q=>q.id==='entry-cupboard-lining-rear'),b=r.walls.find(q=>q.id==='wall-section-14');
  const rear=f.triangles[0][0][1],front=Math.min(...b.rings.flat().map(q=>q[1])),v=front-rear,[lo,hi]=o.plywood_each_side_range_mm;
  report('large-cupboard-rear-lining-owner-range',v,Math.min(hi,Math.max(lo,v)),0.001,'mm');
 }
}
const area=ring=>Math.abs(ring.reduce((s,a,i)=>{const b=ring[(i+1)%ring.length];return s+a[0]*b[1]-a[1]*b[0]},0))/2e6;
const spanAt=(ring,x)=>{const y=ring.slice(0,-1).flatMap((a,i)=>{const b=ring[i+1];return (a[0]<=x&&b[0]>x||b[0]<=x&&a[0]>x)?[a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])]:[]}).sort((a,b)=>a-b);assert.equal(y.length,2,'Ambiguous entrance cross-section');return y[1]-y[0]};
for(const k of ['rooms','floors','walls','objects','photo_objects','architecture','measurements']){const ids=r[k].map(o=>o.id);assert.ok(ids.every(id=>id!=null),'Missing stable ID: '+k);assert.equal(new Set(ids).size,ids.length,'Duplicate ID: '+k)}
// A source CAD edge ID can legitimately split into multiple segments at openings.
const segmentKeys=r.segments.map(q=>JSON.stringify([q.id,...[q.a,q.b].sort()]));
assert.equal(new Set(segmentKeys).size,segmentKeys.length,'Duplicate physical segment with same source and endpoints');
for(const room of r.rooms){const f=r.floors.find(q=>q.id===room.geometry?.floor_id);assert.ok(f?.rings?.length,'Missing room floor: '+room.id);for(const ring of f.rings){assert.ok(ring.length>=4&&ring.every(pt=>pt.length===2&&pt.every(Number.isFinite)),'Invalid floor ring: '+room.id);assert.ok(Math.hypot(ring[0][0]-ring.at(-1)[0],ring[0][1]-ring.at(-1)[1])<.001,'Open floor ring: '+room.id)}const actual=f.rings.reduce((a,q,i)=>a+(i?-1:1)*area(q),0);assert.ok(actual>0,'Invalid floor area: '+room.id);report('floor-area-'+room.id,actual,f.area,p.area_tolerance_m2,'m2');report('room-clear-area-'+room.id,actual,room.geometry.area_type==='external_envelope'?room.geometry.clear_floor_area_m2:room.geometry.area_m2,p.area_tolerance_m2,'m2')}
// Cross-room topology: correct individual areas do not imply non-overlapping rooms.
const signedArea=ring=>ring.reduce((s,a,i)=>{const b=ring[(i+1)%ring.length];return s+a[0]*b[1]-a[1]*b[0]},0)/2;
const side=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function triangleOverlap(a,b){
 let p=a;const sign=Math.sign(signedArea(b));if(!sign)return 0;
 for(let i=0;i<3;i++){const u=b[i],v=b[(i+1)%3],out=[];
  for(let j=0;j<p.length;j++){const x=p[j],y=p[(j+1)%p.length],cx=side(u,v,x)*sign,cy=side(u,v,y)*sign;
   if(cx>=0)out.push(x);
   if((cx>=0)!==(cy>=0)){const t=cx/(cx-cy);out.push([x[0]+t*(y[0]-x[0]),x[1]+t*(y[1]-x[1])]);}
  }p=out;
 }return Math.abs(signedArea(p));
}
const fixture=[[0,0],[10,0],[0,10]];
assert.ok(Math.abs(triangleOverlap(fixture,fixture)-50)<1e-8,'Overlap fixture: identical triangles');
assert.ok(triangleOverlap(fixture,[[10,0],[20,0],[10,10]])<1e-8,'Overlap fixture: touching edges');
assert.ok(Math.abs(triangleOverlap(fixture,[[5,0],[15,0],[5,10]])-12.5)<1e-8,'Overlap fixture: partial intersection');
const roomTriangles=r.rooms.map(room=>{
 const f=r.floors.find(q=>q.id===room.geometry.floor_id);
 const triangles=win.HomeTwinWorking.triangulateFace(f.rings.map(ring=>ring.map(pt=>[...pt,0])),[0,0,1]).map(t=>t.map(pt=>pt.slice(0,2)));
 assert.ok(triangles.length,'Missing triangulation: '+room.id);
 report('floor-triangulation-area-'+room.id,triangles.reduce((sum,t)=>sum+Math.abs(signedArea(t))/1e6,0),f.area,p.area_tolerance_m2,'m2');
 return {id:room.id,triangles};
});
for(let i=0;i<roomTriangles.length;i++)for(let j=i+1;j<roomTriangles.length;j++){
 const a=roomTriangles[i],b=roomTriangles[j];let overlap=0;
 for(const t of a.triangles)for(const u of b.triangles)overlap+=triangleOverlap(t,u);
 report('room-floor-overlap-'+a.id+'-'+b.id,overlap/1e6,0,p.area_tolerance_m2,'m2');
}

for(const d of r.measurements.filter(q=>q.observed_mm!=null)){const actual=Math.hypot(...d.a.map((v,j)=>v-d.b[j]));report('dimension-'+d.id,actual,d.observed_mm,p.linear_tolerance_mm,'mm')}
const e=db.survey.photo_surveys.find(q=>q.feature_id==='apartment-entrance-zone'),m=e.owner_measurements_mm,f=r.floor_finishes.find(q=>q.id==='entrance-wood-look-tile'),room=r.rooms.find(q=>q.id===3),floor=r.floors.find(q=>q.id===room.geometry.floor_id);
const c=win.HomeTwinWorking.entryConstraints(db),expected=c.width;
report('entry-cut-position',f.working_transition_x_mm,c.cut,p.linear_tolerance_mm,'mm');
report('entry-survey-cut-position',e.floor.transition.working_world_x_mm,c.cut,p.linear_tolerance_mm,'mm');
for(const [id,width] of [['34',room.measurement.upper_entrance_recess.width_mm],['75',room.measurement.upper_entrance_recess.width_mm],...(room.measurement.upper_entrance_recess.recess_depth_right_mm===0?[]:[['37',room.measurement.upper_entrance_recess.recess_depth_right_mm]])])report('entry-elevation-'+id,r.elevations.find(q=>q.id===id).geometry.width,width,p.linear_tolerance_mm,'mm');
for(const [id,width] of [[3435117,room.measurement.upper_entrance_recess.width_mm],...(room.measurement.upper_entrance_recess.upper_recess_geometry||room.measurement.upper_entrance_recess.recess_depth_right_mm===0?[]:[[3435178,room.measurement.upper_entrance_recess.recess_depth_right_mm]])])report('entry-plan-segment-'+id,r.segments.find(q=>q.id===id).length,width,p.linear_tolerance_mm,'mm');
report('entry-survey-wall-width',e.floor.entry_clear_width_mm,expected,p.linear_tolerance_mm,'mm');
report('entry-finish-wall-width',f.transition_wall_width_mm,expected,p.linear_tolerance_mm,'mm');
report('entry-room-wall-width',room.measurement.entrance_zone.entry_width_mm,expected,p.linear_tolerance_mm,'mm');
report('entry-transition-wall-width',c.actual,expected,p.linear_tolerance_mm,'mm');
{
 const a=r.living_wardrobe_geometry_audit.entry_cupboard,frame=r.photo_objects.find(q=>q.id===13101).parts.find(q=>q[3]===35&&q[4]===26&&q[5]>400),rear=r.architecture.find(q=>q.id==='entry-cupboard-lining-rear').triangles[0][0][1];
 report('entry-cupboard-physical-depth',rear-frame[1]-frame[4],a.cupboard_internal_depth_mm,p.linear_tolerance_mm,'mm');
 const pier=r.architecture.find(q=>q.id==='face-3437240').triangles[0][0][1];
 report('entry-threshold-to-pier',c.actual_wall_points[1][1],pier,p.linear_tolerance_mm,'mm');
}

 // Owner-confirmed coplanarity of the actual closed door frame and the white pier.
 // Handle protrusions are deliberately excluded; do not compare a stored nominal offset.
 {
  const spec=db.survey.photo_surveys.find(q=>q.feature_id==='entry-cupboard-right').observations.facade.adjacent_white_pier_alignment;
  assert.equal(spec.source_status,'owner_confirmed');
  const face=r.architecture.find(q=>q.id===spec.reference_face_id),obj=r.photo_objects.find(q=>q.id===spec.object_id);
  const pts=face.triangles.flat(),frame=obj.parts.filter(q=>q[3]===35&&q[4]===26&&q[5]>400);
  assert.ok(frame.length===12&&pts.length>0,'Missing canonical closed facade frame or pier geometry');
  const wallY=pts[0][1];
  assert.ok(pts.every(q=>Math.abs(q[1]-wallY)<.001),'White pier is not planar');
  assert.ok(frame.every(q=>Math.abs(q[1]-frame[0][1])<.001),'Closed facade frame is not planar');
  report('entry-cupboard-facade-flush',wallY-frame[0][1],spec.offset_mm,p.linear_tolerance_mm,'mm');
 }

// The wardrobe and living entrance share a longitudinal dimension chain.
{
 const wardrobe=r.rooms.find(q=>q.id===9);
 const cornerFace=r.architecture.find(q=>q.id==='face-3439785');
 const reference=r.living_wardrobe_geometry_audit.wardrobe_length_reference,referenceY=reference.corner_world_xy_mm[1],sideYs=cornerFace.triangles.flat().map(p=>p[1]);
 assert.equal(reference.physical_corner_verified,false,'Do not mislabel provisional absolute datum');
 assert.ok(referenceY>=Math.min(...sideYs)-.01&&referenceY<=Math.max(...sideYs)+.01,'Solved datum must lie on existing side return');
 report('wardrobe-origin-at-solved-longitudinal-datum',wardrobe.working.anchor[1],referenceY,p.linear_tolerance_mm,'mm');
 const partition=r.uncertain_walls.find(q=>q.id==='unverified-section-3');
 const farY=Math.max(...partition.rings[0].map(p=>p[1]));
 report('wardrobe-length-from-solved-datum',farY-referenceY,wardrobe.measurement.length_mm,p.linear_tolerance_mm,'mm');
 const living=r.rooms.find(q=>q.id===5),floor=r.floors.find(q=>q.id===living.geometry.floor_id);
 const north=Math.max(...floor.rings.flat().map(p=>p[1]));
 report('living-measured-depth-physical-partition',north-farY,db.survey.living_main_zone_depth.value_mm,p.linear_tolerance_mm,'mm');
}

// HT-Z6-C06-Q02-CD: independently read the actual compiled separator planes.
{
 const s=db.survey.small_corridor_cupboard_photo;
 if(s?.separator_height_observation){
  const ids=['face-3438619','face-3438612'],a=r.small_cupboard_photo_audit;
  assert.deepEqual(s.separator_height_observation.source_ids,ids);
  const zs=ids.map(id=>{
   const pts=measuredView.working.surfaces.filter(q=>q.entity_id===id).flatMap(q=>q.pts);
   assert.ok(pts.length,'Missing measured cupboard separator face '+id);
   const z=pts[0][2];assert.ok(pts.every(q=>Math.abs(q[2]-z)<1e-6),'Nonplanar cupboard separator face '+id);
   assert.ok(pts.some(q=>Math.abs(q[1]-a.closed_frame_plane_y_mm)<1e-6),'Measured cupboard separator face not at facade');
   return z;
  });
  report('small-cupboard-separator-height',zs[1]-zs[0],s.actual_dimensions_mm.separator_height,p.linear_tolerance_mm,'mm');
 }
}

// The owner measured along the green wall; the current casing is not on that wall.
{
 const s=db.survey.small_corridor_cupboard_photo;
 if(s?.green_wall_corner_to_casing_observation){
  const a=r.small_cupboard_green_wall_span_audit,floor=r.floors.find(q=>q.id===a.source_ids[0]),x=Math.min(...floor.rings.flat().map(p=>p[0])),y=Math.min(...floor.rings.flat().map(p=>p[1]));
  const pts=id=>measuredView.working.surfaces.filter(q=>q.entity_id===id).flatMap(q=>q.pts),green=pts(a.source_ids[1]),trim=pts(a.source_ids[2]);
  assert.ok(green.some(q=>Math.abs(q[0]-x)<.001&&Math.abs(q[1]-y)<.001)&&trim.length,'Missing green wall measurement candidate');
  assert.ok(a.plan_matches_mesh);
  // A projection is not a verified physical distance; expose its mismatch, not a closed constraint.
  report('small-cupboard-green-wall-casing-projected-span',Math.min(...trim.map(q=>q[0]))-x,s.actual_dimensions_mm.green_wall_corner_to_casing,p.linear_tolerance_mm,'mm');
 }
}

// The uniform owner ceiling target is implemented in the living room first.
{
 const s=db.survey.uniform_finished_ceiling;
 if(s){
  const ss=measuredView.working.surfaces,f=ss.filter(q=>q.entity_id.startsWith('shared-wood-floor-5-')).flatMap(q=>q.pts),c=ss.filter(q=>q.entity_id==='ceiling-room-5').flatMap(q=>q.pts);
  assert.ok(f.length&&c.length,'Living measured floor/ceiling missing');
  const z=f[0][2],Z=c[0][2];assert.ok(f.every(p=>Math.abs(p[2]-z)<1e-6)&&c.every(p=>Math.abs(p[2]-Z)<1e-6),'Living measured ceiling plane');
  report('living-finished-ceiling-height',Z-z,s.height_mm,p.linear_tolerance_mm,'mm');
 }
}

// Owner-measured living casing constraints, checked against installed geometry.
{
 const q=r.living_measured_casing_audit;
 if(q){
  assert.ok(q.plan_matches_mesh,'Living casing plan/mesh mismatch');
  report('living-casing-outer-depth',q.actual_depth_mm,q.observed_depth_mm,p.linear_tolerance_mm,'mm');
  report('living-casing-cupboard-flush',q.actual_signed_offset_mm,q.observed_signed_offset_mm,p.linear_tolerance_mm,'mm');
  if(q.office_span){assert.ok(q.office_span.plan_matches_mesh,'Office casing plan/mesh mismatch');report('office-living-casing-separation',q.office_span.actual_span_mm,q.office_span.observed_span_mm,p.linear_tolerance_mm,'mm');}
  const installation=q.office_installation_depth;
  if(installation){
   const source=db.survey.additional_surveys.find(x=>x.id==='wardrobe').length_reference.corridor_photo_observation;
   const [casingId,wallId,floorId]=installation.source_ids;
   const y=id=>r.architecture.find(x=>x.id===id).triangles.flat().map(p=>p[1]);
   const casingY=Math.min(...y(casingId)),wallY=Math.min(...y(wallId)),floor=r.floors.find(x=>x.id===floorId);
   assert.ok(floor.rings.some(ring=>ring.some((p,i)=>i+1<ring.length&&Math.abs(p[1]-wallY)<.001&&Math.abs(ring[i+1][1]-wallY)<.001&&Math.abs(p[0]-ring[i+1][0])>1)),'Office installation reference wall/floor mismatch');
   assert.equal(installation.observation_id,source.office_installation_depth_observation.id);
   assert.ok(Math.abs(installation.actual_mm-(wallY-casingY))<1e-6);
   report('office-casing-to-finished-wall-depth',wallY-casingY,source.office_installation_depth_mm,p.linear_tolerance_mm,'mm');
  }
  const alignment=db.survey.office_living_facade_alignment;
  if(alignment){
   const q=installation.longitudinal_closure.relative_alignment;
   assert.equal(q.observation_id,alignment.id);
   const y=id=>r.architecture.find(x=>x.id===id).triangles.flat().map(p=>p[1]);
   const O=Math.min(...y('office-envelope-far-pier-1')),L=Math.min(...y('face-3437137'));
   const floorY=id=>Math.max(...r.floors.find(f=>f.id===r.rooms.find(room=>room.id===id).geometry.floor_id).rings.flat().map(p=>p[1]));
   report('office-living-finished-window-plane-alignment',O-L,alignment.offset_mm,p.linear_tolerance_mm,'mm');
   report('office-window-wall-floor-contact',floorY(4),O,p.linear_tolerance_mm,'mm');
   if(db.survey.plan.length_authority?.source_status==='owner_directed_authoritative_length'){
    const nearY=Math.min(...y('working-face-2'));
    const target=db.survey.plan.length_mm;
    const floor=r.floors.find(f=>f.id===r.rooms.find(room=>room.id===4).geometry.floor_id);
    assert.ok(floor.rings.some(ring=>ring.some((v,i)=>i+1<ring.length&&Math.abs(v[1]-nearY)<.001&&Math.abs(ring[i+1][1]-nearY)<.001&&Math.abs(v[0]-ring[i+1][0])>1)),'Office near finished wall/floor contact');
    report('office-authoritative-clear-length',O-nearY,target,p.linear_tolerance_mm,'mm');
    report('office-authoritative-floor-length',floorY(4)-nearY,target,p.linear_tolerance_mm,'mm');
    const right=db.survey.plan.right_wall_check_2026_12_17;
    if(right?.baseboard_confirmation?.source_status==='owner_confirmed_common_profile_in_office'){
     const observed=right.components_mm.reduce((a,b)=>a+b,0)+right.baseboard_confirmation.end_count*r.baseboard_standard.projection_mm;
     const pts=r.architecture.find(q=>q.id==='working-face-15').triangles.flat(),ys=pts.map(q=>q[1]);
     const ends=[Math.min(...ys),Math.max(...ys)].map(Y=>pts.find(q=>Math.abs(q[1]-Y)<1e-8));
     const actual=Math.hypot(ends[1][0]-ends[0][0],ends[1][1]-ends[0][1]);
     report('office-right-wall-independent-owner-chain',actual,observed,p.linear_tolerance_mm,'mm');
    }
   }
   report('living-window-wall-floor-contact',floorY(5),L,p.linear_tolerance_mm,'mm');
  }
  const direct=db.survey.living_main_zone_depth.direct_window_to_casing_observation;
  if(direct?.reference_status==='owner_rejected_window_to_casing_reference_other_wall_segment_unbound'){
   const a=r.living_direct_window_to_casing_audit;
   assert.equal(a.observation_id,direct.id);assert.equal(a.observed_mm,direct.value_mm);
   assert.equal(a.status,'unbound_other_wall_segment');assert.deepEqual(a.source_ids,[]);
   assert.equal(a.actual_mm,null);assert.equal(a.residual_mm,null);assert.equal(a.required_casing_y_mm,null);
   assert.equal(a.geometry_translation_authorized,false);
   // This is a missing physical reference, not a numerical geometric contradiction.
   console.log('UNBOUND_MEASUREMENT '+JSON.stringify({id:direct.id,observed_mm:direct.value_mm,scope:direct.scope}));
  }else if(direct){
   const a=r.living_direct_window_to_casing_audit,datum=r.wardrobe_photo_datum_audit;
   const y=id=>r.architecture.find(x=>x.id===id).triangles.flat().map(p=>p[1]);
   const actual=Math.min(...y('face-3437137'))-Math.max(...y(datum.casing_id));
   assert.equal(a.observation_id,direct.id);assert.ok(Math.abs(a.actual_mm-actual)<1e-6);
   report('living-direct-window-to-casing',actual,direct.value_mm,p.linear_tolerance_mm,'mm');
  }
  const wallObs=db.survey.additional_surveys.find(q=>q.id==='wardrobe').wall_segment_observation;
  if(wallObs){assert.equal(r.wardrobe_photo_datum_audit.measurement_scope,'wall_segment_not_room_length');assert.equal(r.wardrobe_photo_datum_audit.observed_wall_segment_mm,wallObs.value_mm);}
  report('living-casing-wardrobe-datum',r.wardrobe_photo_datum_audit.actual_wall_segment_mm??r.wardrobe_photo_datum_audit.physical_wardrobe_length_mm,wallObs?.value_mm??r.wardrobe_photo_datum_audit.observed_wardrobe_length_mm,p.linear_tolerance_mm,'mm');
 }
}
const a=room.measurement.upper_entrance_recess;
if(a.upper_recess_geometry){
 const s=a.upper_recess_geometry,y=s.lower_wall_world_y_mm,x=a.design_candidate.anchor.world_x_left-a.width_mm,z=s.bottom_world_z_mm,face=id=>r.architecture.find(q=>q.id===id);
 const lower=[...face('face-3435117').triangles.flat(),...face('face-3435868').triangles.flat(),...face('face-3435161').triangles.flat()].filter(p=>p[2]<z-.01);
 assert.ok(lower.length>0&&lower.every(p=>Math.abs(p[1]-y)<.01),'Lower entrance wall must be flat');
 const ret=face('face-3435178').triangles.flat(),ys=ret.map(p=>p[1]);
 report('upper-niche-right-depth',Math.max(...ys)-Math.min(...ys),a.recess_depth_right_mm,p.linear_tolerance_mm,'mm');
 assert.ok(ret.every(p=>Math.abs(p[0]-x)<.01&&p[2]>=z-.01),'Right return extends below niche');
 const ledge=face('entry-upper-recess-bottom-ledge').triangles.flat(),leftX=a.design_candidate.anchor.world_x_left;
 const yl=ledge.filter(p=>Math.abs(p[0]-leftX)<.01).map(p=>p[1]);
 report('upper-niche-left-depth',Math.max(...yl)-Math.min(...yl),a.recess_depth_left_mm,p.linear_tolerance_mm,'mm');
 assert.ok(ledge.every(p=>Math.abs(p[2]-z)<.01),'Niche ledge not horizontal');
 assert.ok(!r.segments.some(p=>p.id===3435178),'Upper recess incorrectly added to floor plan');
 assert.ok(floor.rings[0].filter(p=>Math.abs(p[0]-x)<.02).every(p=>Math.abs(p[1]-y)<.02),'Floor plan retains a step');
 report('entry-furniture-span',r.segments.find(q=>q.id===3435117).length,a.width_mm,p.linear_tolerance_mm,'mm');
}else{report('entry-recess-width',a.design_candidate.anchor.world_x_left-Math.min(...floor.rings[0].filter(q=>Math.abs(q[1]-a.design_candidate.anchor.world_y_back)<.01).map(q=>q[0])),a.width_mm,p.linear_tolerance_mm,'mm');}
// Both measured reveals are constraints on actual floor-contour junctions.
const recessAnchor=a.design_candidate.anchor,edgeX=recessAnchor.world_x_left;
const leftCorner=floor.rings[0].filter(pt=>Math.abs(pt[0]-edgeX)<.01).map(pt=>pt[1]).filter(y=>y>recessAnchor.world_y_back+.01);
assert.ok(leftCorner.length,'Missing left reveal endpoint');
if(!a.upper_recess_geometry)report('entry-floor-left-reveal',Math.min(...leftCorner)-recessAnchor.world_y_back,a.recess_depth_left_mm,p.linear_tolerance_mm,'mm');
for(const room of r.rooms)for(const conflict of room.working?.dimension_audit?.conflicts||[]){issues.push({id:'room-audit-'+room.id+'-'+JSON.stringify(conflict),residual:Infinity,unit:'mm'})}
// Mutating only the owner survey must rebuild the real geometry and projections.
// Use a separate in-memory fixture; never change the owner's measurements here.
{
 const fixture=JSON.parse(read('apartment-db.json')),view={};
 const survey=fixture.survey.photo_surveys.find(q=>q.feature_id==='apartment-entrance-zone'),m=survey.owner_measurements_mm;
 m.floor_transition_from_corner+=25;m.transition_clear_width_between_baseboards-=20;m.baseboard_projection+=2;
 survey.floor.tile_dimensions_mm=[900,150];survey.floor.joint_mm=4;survey.baseboard.height_mm=70;
 win.HomeTwinWorking.openDatabase(view,fixture);
 const fr=fixture.records,fin=fr.floor_finishes.find(q=>q.id==='entrance-wood-look-tile'),zone=fr.rooms.find(q=>q.id===3).measurement.entrance_zone,cc=win.HomeTwinWorking.entryConstraints(fixture);
 assert.equal(fin.working_transition_x_mm,cc.cut,'Survey update did not move finish boundary');
 assert.equal(zone.working_transition_x_mm,cc.cut,'Survey update did not move drawing boundary');
 assert.equal(fin.transition_wall_width_mm,m.transition_clear_width_between_baseboards+2*m.baseboard_projection);
 assert.equal(zone.entry_width_mm,fin.transition_wall_width_mm);
 assert.equal(fin.transition_clear_width_mm,m.transition_clear_width_between_baseboards);
 assert.equal(fin.baseboard.projection_mm,m.baseboard_projection);
 assert.equal(fin.baseboard.working_height_mm,70);
 assert.equal(fin.actual_dimensions_mm.join(','),'900,150');
 assert.equal(fin.working_joint_mm,4);
 const tile=win.HomeTwinWorking.entryTileModule(fin);
 assert.equal(tile.pitchX,154);assert.equal(tile.pitchY,904);
 const mesh=fr.architecture.find(q=>q.id==='entrance-tile-floor-threshold');
 const vertices=mesh.triangles.flat(),ys=vertices.map(q=>q[1]),xs=vertices.map(q=>q[0]);
 assert.ok(Math.abs(Math.min(...xs)-cc.cut)<.01,'3D threshold not moved');
 assert.ok(Math.abs(Math.max(...ys)-Math.min(...ys)-cc.clear)<.01,'3D threshold not resized');
 const base=fr.architecture.find(q=>q.id==='entrance-photo-baseboards');
 assert.ok(base.runs.every(q=>q.projection_mm===m.baseboard_projection),'3D baseboard not resized');
 assert.equal(base.working_height_mm,70);
 assert.ok(Math.abs(Math.max(...base.triangles.flat().map(p=>p[2]))-Math.min(...base.triangles.flat().map(p=>p[2]))-70)<.01,'3D baseboard height not rebuilt');
 assert.equal(view.engineering.floors,fr.floors,'Plan is not using the same updated database');
 assert.ok(Math.abs(cc.residual)<fixture.meta.consistency_policy.linear_tolerance_mm,'Owner width did not rebuild the architecture');
 const snap=JSON.stringify({fin,zone,mesh,base,transition:survey.floor.transition});
 win.HomeTwinWorking.openDatabase({},fixture);
 assert.equal(JSON.stringify({fin,zone,mesh:fr.architecture.find(q=>q.id==='entrance-tile-floor-threshold'),base:fr.architecture.find(q=>q.id==='entrance-photo-baseboards'),transition:survey.floor.transition}),snap,'Entrance rebuild not idempotent');
}


// Photo-observed opposite pier skirting must touch the actual wall plane,
// not a displaced archived floor edge. Both parts use the same measured thickness.
{
 const sk=r.architecture.find(q=>q.id==='entrance-photo-baseboards');
 const survey=db.survey.photo_surveys.find(q=>q.feature_id==='apartment-entrance-zone');
 for(const spec of survey.baseboard.wall_face_runs||[]){
  const face=r.architecture.find(q=>q.id===spec.face_id),pts=face.triangles.flat(),ax=spec.axis,other=1-ax;
  const run=sk.runs.find(q=>q.wall_face_id===spec.face_id);
  assert.ok(run,'Missing photo-observed skirting '+spec.face_id);
  assert.equal(run.a[other],pts[0][other]);assert.equal(run.b[other],pts[0][other]);
  assert.equal(run.a[ax],Math.min(...pts.map(p=>p[ax])));
  assert.equal(run.b[ax],Math.max(...pts.map(p=>p[ax])));
  assert.equal(run.projection_mm,survey.owner_measurements_mm.baseboard_projection);
 }
}


 // Existing built-in cupboard uses true inclined blades, not painted shadow bars.
 {
  const o=r.photo_objects.find(q=>q.id===13101),slats=o.parts.filter(q=>q[7]?.shape==='louver_slat');
  assert.equal(slats.length,o.louver_profile.slat_count);
  // The owner confirmed lower edges towards the corridor (-Y); the
  // signed angle follows the same rotation as the shared 3D renderer.
  assert.equal(o.louver_profile.outward_direction_world_y,-1);
  const physical=q=>{
   const p=q[7],a=p.angle_deg*Math.PI/180,S=Math.sin(a),C=Math.cos(a);
   const lowerY=p.blade_width_mm*S/2,upperY=-lowerY;
   return p.angle_deg===o.louver_profile.angle_deg&&Math.abs(p.angle_deg)>0&&Math.abs(p.angle_deg)<90&&lowerY<upperY
    &&Math.abs(q[4]-(p.blade_width_mm*Math.abs(S)+p.blade_thickness_mm*Math.abs(C)))<.001
    &&Math.abs(q[5]-(p.blade_width_mm*Math.abs(C)+p.blade_thickness_mm*Math.abs(S)))<.001;
  };
  assert.ok(slats.length>0&&slats.every(physical),'Invalid physical louver profile');
  const reversed=slats[0].slice();reversed[7]={...reversed[7],angle_deg:-reversed[7].angle_deg};
  assert.ok(!physical(reversed),'Reversed louver must fail even with identical bounds');
  const wrong=slats[0].slice();wrong[4]+=.1;
  assert.ok(!physical(wrong),'Incorrect louver envelope must fail');
  assert.ok(!o.parts.some(q=>q[6]==='#bdb6a9'&&q[4]===10),'Fake shadow bars remain in built-in cupboard');
 }

// Both structural planes on the owner-confirmed straight west facade must coincide.
{
 const t=r.exterior_wall_template,office=r.rooms.find(q=>q.id===4).working;
 for(const id of t.facade_runs.find(q=>q.id==='west-bedroom-bath-office').window_ids){
  const w=r.windows.find(q=>q.id===id),s=t.windows.find(q=>q.id===id),f=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===s.room).geometry.floor_id);
  report('west-exterior-plane-'+id,w.working_section.outside_plane_mm,office.exterior.outer_left_x_mm,p.linear_tolerance_mm,'mm');
  report('west-interior-plane-'+id,Math.min(...f.rings.flat().map(v=>v[0])),office.anchor[0],p.linear_tolerance_mm,'mm');
  report('west-wall-thickness-'+id,w.depth,office.exterior.left_thickness_mm,p.linear_tolerance_mm,'mm');
 }
}
// SH-Q01: verify the actual room-facing planes against the owner observations.
{
 const room=r.rooms.find(q=>q.id===6),m=room.measurement.contour_observations;
 if(m)for(const [key,axis,refs,target] of [['length',0,m.length_reference,m.length_mm],['width',1,m.width_reference,m.width_mm]]){
  const planes=refs.map(id=>{const pts=r.architecture.find(q=>q.id===id).triangles.flat();assert.ok(pts.every(v=>Math.abs(v[axis]-pts[0][axis])<.001));return pts[0][axis];});
  report('shower-clear-'+key,Math.abs(planes[1]-planes[0]),target,p.linear_tolerance_mm,'mm');
 }
}
{
 const m=r.rooms.find(q=>q.id===6).measurement.contour_observations;
 if(m?.clear_door_mm!=null){
  const stops=['left','right'].map(side=>r.architecture.find(q=>q.id==='local-door-rebate-shower-entry-jamb-'+side+'-edges'));
  assert.ok(stops.every(q=>q?.triangles.length));
  const ys=stops.map(q=>q.triangles.flat().map(p=>p[1]));
  report('shower-clear-door',Math.min(...ys[1])-Math.max(...ys[0]),m.clear_door_mm,p.linear_tolerance_mm,'mm');
 }
}

 // SH-Q02: independent physical wall/casing measurements.
 {
  const m=r.rooms.find(q=>q.id===6).measurement.entry_observations;
  if(m){
   const pts=id=>r.architecture.find(q=>q.id===id).triangles.flat();
   const plane=(id,axis)=>{const a=pts(id);assert.ok(a.every(p=>Math.abs(p[axis]-a[0][axis])<.001));return a[0][axis];};
   const [hall,wet]=m.depth_reference.map(id=>plane(id,0));
   const parts=r.architecture.filter(q=>q.id.startsWith('shower-entry-shared-frame-trim-')&&q.id.endsWith('-right-edges')).map(q=>q.triangles.flat()).sort((a,b)=>Math.max(...a.map(p=>p[0]))-Math.max(...b.map(p=>p[0])));
   assert.equal(parts.length,2);
   assert.ok(Math.max(...parts[0].map(p=>p[0]))<=hall+.001&&Math.min(...parts[1].map(p=>p[0]))>=wet-.001);
   report('shower-entry-depth',wet-hall,m.depth_mm,p.linear_tolerance_mm,'mm');
   report('shower-room-corner-to-casing',plane(m.room_corner_reference,1)-Math.max(...parts[1].map(p=>p[1])),m.room_corner_to_outer_casing_mm,p.linear_tolerance_mm,'mm');
   report('shower-corridor-corner-to-casing',plane(m.corridor_corner_reference,1)-Math.max(...parts[0].map(p=>p[1])),m.corridor_corner_to_outer_casing_mm,p.linear_tolerance_mm,'mm');
   const entrance=r.rooms.find(q=>q.id===3).measurement.upper_entrance_recess.entry_door.owner_survey;
   if(entrance?.entry_trim_to_shower_trim_mm!=null){
    const fixed=r.photo_objects.find(q=>q.id===13125).parts[1];
    const left=r.architecture.filter(q=>q.id.startsWith('shower-entry-shared-frame-trim-')&&q.id.endsWith('-left-edges')).map(q=>q.triangles.flat()).sort((a,b)=>Math.max(...a.map(p=>p[0]))-Math.max(...b.map(p=>p[0])));
    assert.equal(left.length,2);
    assert.ok(Math.max(...left[0].map(p=>p[0]))<=hall+.001);
    report('shower-entrance-casing-gap',Math.min(...left[0].map(p=>p[1]))-(fixed[1]+fixed[4]),entrance.entry_trim_to_shower_trim_mm,p.linear_tolerance_mm,'mm');
   }
   const joint=r.rooms.find(q=>q.id===6).measurement.junction_observations;
   if(joint){
    const [west,east]=joint.corridor_width_reference.map(id=>plane(id,0));
    const left=pts('shower-entry-shared-frame-trim-room-left-edges');
    report('shower-corridor-clear-width',east-west,joint.corridor_clear_width_mm,p.linear_tolerance_mm,'mm');
    report('shower-corridor-outer-casing-span',Math.max(...parts[0].map(p=>p[1]))-Math.min(...left.map(p=>p[1])),joint.corridor_outer_casing_span_mm,p.linear_tolerance_mm,'mm');
   }
   const q05=r.rooms.find(q=>q.id===6).measurement.casing_to_passage_observations;
   if(q05){
    const edge=Math.min(...pts('local-door-rebate-shower-entry-jamb-right-edges').map(p=>p[1]));
    const wetLeft=pts('shower-entry-shared-frame-trim-hall-left-edges');
    const high=parts.map(part=>Math.max(...part.map(p=>p[1])));
    for(const [id,actual,target] of [
     ['shower-corridor-casing-to-passage',high[0]-edge,q05.corridor_outer_to_clear_edge_mm],
     ['shower-room-casing-to-passage',high[1]-edge,q05.room_outer_to_clear_edge_mm],
     ['shower-room-outer-casing-span',high[1]-Math.min(...wetLeft.map(p=>p[1])),q05.room_outer_casing_span_mm]
    ])if(target!=null)report(id,actual,target,p.linear_tolerance_mm,'mm');
   }
   const cw=r.rooms.find(q=>q.id===6).measurement.casing_observations;
   if(cw){
    const symbol=r.plan_features.find(q=>q.entity_id==='shower-entry'&&q.kind==='door_opening_symbol');
    const range=(pts,j)=>[Math.min(...pts.map(p=>p[j])),Math.max(...pts.map(p=>p[j]))];
    for(const c of symbol.casings){
     const mesh=pts(c.entity_id),side=Math.max(...mesh.map(p=>p[0]))<=hall+.001?'corridor':'room',span=range(mesh,1);
     for(const j of [0,1])assert.deepEqual(range(c.points,j),range(mesh,j),'SH-Q03 plan/mesh casing '+c.entity_id);
     const suffix=c.entity_id.endsWith('-right-edges')?'':'-opposite';
     report('shower-'+side+'-casing-width'+suffix,span[1]-span[0],cw[side+'_casing_width_mm'],p.linear_tolerance_mm,'mm');
    }
   }
  }
 }
// Owner-confirmed local door junction measurements are release constraints,
// not merely informational rows in the independent section diagnostic.
{
 const o=db.survey.p0_junction_owner_measurements;
 if(o){
  const symbol=id=>r.plan_features.find(q=>q.entity_id===id&&q.kind==='door_opening_symbol');
  const mesh=id=>{const q=r.architecture.find(s=>s.id===id);assert.ok(q?.triangles.length,'Missing measured door mesh '+id);return q.triangles.flat();};
  const range=(pts,j)=>[Math.min(...pts.map(v=>v[j])),Math.max(...pts.map(v=>v[j]))],width=(pts,j)=>{const [a,b]=range(pts,j);return b-a;};
  const casing=(door,id,axis)=>{
   const part=door.casings.find(q=>q.entity_id===id),pts=mesh(id);
   assert.ok(part,'Missing casing section '+id);
   for(const j of [0,1])assert.deepEqual(range(part.points,j),range(pts,j),'Casing and 3D differ '+id);
   return {span:range(pts,axis),width:width(pts,axis)};
  };
  const b=symbol('bathroom-door-63'),bath=o.bathroom;
  const jambs=b.frame_section_source_ids.map(mesh).sort((a,b)=>range(a,1)[0]-range(b,1)[0]);
  report('bathroom-frame-body-span',range(jambs[1],1)[0]-range(jambs[0],1)[1],bath.maximum_inner_frame_body_span_mm,p.linear_tolerance_mm,'mm');
  report('bathroom-frame-depth',width(jambs.flat(),0),bath.frame_depth_excluding_casings_mm,p.linear_tolerance_mm,'mm');
  report('bathroom-room-left-casing',casing(b,'bath-door-shared-frame-trim-room-right-edges',1).width,bath.room_side_left_casing_width_mm,p.linear_tolerance_mm,'mm');
  if(bath.minimum_clear_passage_mm!=null){
   const stops=['left','right'].map(side=>mesh('local-door-rebate-bathroom-door-63-jamb-'+side+'-edges')).sort((a,b)=>range(a,1)[0]-range(b,1)[0]);
   report('bathroom-minimum-clear-passage',range(stops[1],1)[0]-range(stops[0],1)[1],bath.minimum_clear_passage_mm,p.linear_tolerance_mm,'mm');
  }
  const f=symbol('office-detail-door'),office=o.office;
  const cl=casing(f,'office-entry-shared-frame-trim-room-left-edges',0),cr=casing(f,'office-entry-shared-frame-trim-room-right-edges',0),rc=casing(f,'office-entry-shared-frame-trim-hall-right-edges',0);
  report('office-corridor-left-casing-width',cl.width,office.corridor_side_left_casing_width_mm,p.linear_tolerance_mm,'mm');
  if(office.corridor_side_right_casing_width_mm!=null)report('office-corridor-right-casing-width',cr.width,office.corridor_side_right_casing_width_mm,p.linear_tolerance_mm,'mm');
  const frame=f.frame_section_source_ids.map(mesh),y=range(frame.flat(),1),x=range(f.points,0),center=(x[0]+x[1])/2;
  const floor=id=>r.floors.find(q=>q.id===r.rooms.find(q=>q.id===id).geometry.floor_id);
  // Walk the connected boundary at the two actual faces of the frame.
  // Never use world-coordinate windows, the global room bounding box or a stored residual.
  const faceRun=(floor,face)=>{
   const spans=floor.rings.flatMap(ring=>ring.slice(0,-1).flatMap((a,i)=>{
    const b=ring[i+1];return Math.abs(a[1]-face)<=.05&&Math.abs(b[1]-face)<=.05&&Math.abs(a[0]-b[0])>1e-7?[[Math.min(a[0],b[0]),Math.max(a[0],b[0])]]:[];
   })).sort((a,b)=>a[0]-b[0]);
   const joined=[];
   for(const s of spans){const q=joined.at(-1);if(q&&s[0]<=q[1]+1e-7)q[1]=Math.max(q[1],s[1]);else joined.push(s.slice());}
   const run=joined.filter(q=>q[0]<=center&&q[1]>=center);assert.equal(run.length,1,'Missing unique door-adjacent boundary');
   return run[0];
  };
  const room=faceRun(floor(4),y[1]),hall=faceRun(floor(3),y[0]);
  report('office-room-left-corner-to-casing',room[1]-rc.span[1],office.room_side_left_corner_to_outer_casing_mm,p.linear_tolerance_mm,'mm');
  // CORE-P58: the room-side 800 mm casing span and the separately measured
  // 800 mm leaf plus reported 20 mm offsets are not interchangeable facts.
  // Keep the conflict visible; offsets include the adjoining strip, not a gap.
  const source=db.survey.entrance,side=source.owner_side_profile_2026_12_16?.office_side;
  if(side?.left_and_right_reported===true&&Number.isFinite(side.leaf_edge_to_casing_mm)){
   const left=casing(f,'office-entry-shared-frame-trim-hall-left-edges',0),leaf=range(f.closed_leaf,0);
   const span=rc.span[0]-left.span[1],leafWidth=leaf[1]-leaf[0],offset=side.leaf_edge_to_casing_mm;
   report('office-room-side-casing-span',span,source.inner_span_mm,p.linear_tolerance_mm,'mm');
   report('office-room-side-leaf-width',leafWidth,source.leaf_width_mm,p.linear_tolerance_mm,'mm');
   report('office-room-side-leaf-to-casing-low-x',leaf[0]-left.span[1],offset,p.linear_tolerance_mm,'mm');
   report('office-room-side-leaf-to-casing-high-x',rc.span[0]-leaf[1],offset,p.linear_tolerance_mm,'mm');
   report('office-room-side-owner-dimension-chain',source.inner_span_mm,source.leaf_width_mm+2*offset,p.linear_tolerance_mm,'mm');
  }

  report('office-corridor-left-corner-to-casing',cl.span[0]-hall[0],office.corridor_side_left_corner_to_outer_casing_mm,p.linear_tolerance_mm,'mm');
  report('office-corridor-right-corner-to-casing',hall[1]-cr.span[1],office.corridor_side_right_corner_to_outer_casing_mm,p.linear_tolerance_mm,'mm');
  if(office.corridor_side_inner_casing_span_mm!=null){
   const observed=office.corridor_side_inner_casing_span_mm,chain=observed+office.corridor_side_left_casing_width_mm+office.corridor_side_right_casing_width_mm+office.corridor_side_left_corner_to_outer_casing_mm+office.corridor_side_right_corner_to_outer_casing_mm;
   report('office-corridor-inner-casing-span',cr.span[0]-cl.span[1],observed,p.linear_tolerance_mm,'mm');
   report('office-corridor-corner-chain',hall[1]-hall[0],chain,p.linear_tolerance_mm,'mm');
   const a=r.office_corridor_casing_audit;
   assert.equal(a.observed_span_mm,observed);assert.equal(a.observed_corner_chain_mm,chain);
   assert.ok(Math.abs(a.actual_span_mm-(cr.span[0]-cl.span[1]))<1e-6);
   assert.ok(Math.abs(a.actual_corner_chain_mm-(hall[1]-hall[0]))<1e-6);assert.equal(a.world_anchor_mm,null);
   if(office.corridor_side_left_leaf_to_casing_mm!=null){
    const leaf=range(f.closed_leaf,0),left=leaf[0]-cl.span[1],right=cr.span[0]-leaf[1],target=office.corridor_side_left_leaf_to_casing_mm,inferredRight=observed-(leaf[1]-leaf[0])-target;
    assert.ok(inferredRight>=0,'Incompatible owner door profile');
    report('office-corridor-left-leaf-to-casing',left,target,p.linear_tolerance_mm,'mm');
    report('office-corridor-right-leaf-to-casing-derived',right,inferredRight,p.linear_tolerance_mm,'mm');
    assert.ok(Math.abs(a.left_offset_actual_mm-left)<1e-6&&Math.abs(a.right_offset_actual_mm-right)<1e-6);
   }
  }
 }
}
// BR-Q01a: owner measurement vs actual floor and skirting geometry, not audit copies.
{
 const g=db.survey.photo_surveys.find(q=>q.feature_id==='bedroom-photo-survey-2026-12-16').geometry_verification;
 if(g.followup_status==='answered'){
  const room=r.rooms.find(q=>q.id===1),f=r.floors.find(q=>q.id===room.geometry.floor_id),shelf=r.photo_objects.find(q=>q.id===1002&&q.room===1);
  // Height is measured between physical surfaces, not copied from the ceiling metadata.
  const ceiling=r.architecture.find(q=>q.id==='ceiling-room-1'),floorMesh=r.architecture.find(q=>q.id==='face-'+f.id);
  if(g.actual_finished_ceiling_mm!=null){
   assert.ok(ceiling?.triangles.length&&floorMesh?.triangles.length,'BR-03 physical ceiling and floor');
   const z=floorMesh.triangles[0][0][2],Z=ceiling.triangles[0][0][2];
   assert.ok(ceiling.triangles.flat().every(q=>Math.abs(q[2]-Z)<1e-6));
   assert.deepEqual(ceiling.triangles.map(t=>t.map(q=>q.slice(0,2))),floorMesh.triangles.map(t=>t.map(q=>q.slice(0,2))));
   const rule=g.ceiling_resolution,uniform=db.survey.uniform_finished_ceiling;
   const target=rule&&uniform?.id===rule.source_ref?uniform.height_mm:g.actual_finished_ceiling_mm;
   report('bedroom-finished-ceiling-height',Z-z,target,p.linear_tolerance_mm,'mm');
   assert.equal(room.geometry.ceiling.actual_height_mm,g.actual_finished_ceiling_mm);
   assert.equal(room.geometry.ceiling.height_mm,target);
   // Wall bodies may continue above the ceiling; only a positive opening is a defect.
   const wallIds=rule?.visible_perimeter_source_ids??['face-3434520','face-3434537','face-3434445','face-3436021','face-3436091','face-3434609'];
   const gaps=wallIds.map(id=>{
    const face=r.architecture.find(q=>q.id===id);
    assert.ok(face?.triangles.length&&!face.render_suppressed_by,'BR-03 active perimeter face '+id);
    return Math.max(0,Z-Math.max(...face.triangles.flat().map(q=>q[2])));
   });
   report('bedroom-ceiling-perimeter-open-contact',Math.max(...gaps),0,p.linear_tolerance_mm,'mm');
   assert.equal(room.geometry.ceiling.world_z_mm,Z);
   assert.equal(room.ceiling_actual_mm,g.actual_finished_ceiling_mm);
   if(rule){
    // Independently check emitted triangles along each physical ceiling edge.
    const [x,y,X,Y]=room.geometry.bounds,edges=[[0,x,y,Y],[0,X,y,Y],[1,y,x,X],[1,Y,x,X]];
    for(const [axis,v,lo,hi] of edges){
     const intervals=measuredView.working.surfaces.filter(s=>wallIds.includes(s.entity_id)&&s.pts.every(q=>Math.abs(q[axis]-v)<.001&&q[1-axis]>=lo-.001&&q[1-axis]<=hi+.001)).flatMap(s=>{
      const top=s.pts.filter(q=>Math.abs(q[2]-Z)<.001).map(q=>q[1-axis]);
      if(top.length<2)return [];
      const a=Math.min(...top),b=Math.max(...top);return b-a>.001?[[a,b]]:[];
     }).sort((a,b)=>a[0]-b[0]);
     let end=lo,gap=0,overlap=0;
     for(const [a,b] of intervals){gap+=Math.max(0,a-end);overlap+=Math.max(0,Math.min(end,b)-a);end=Math.max(end,b);}
     gap+=Math.max(0,hi-end);
     report('bedroom-ceiling-edge-gap-'+axis+'-'+v,gap,0,.001,'mm');
     report('bedroom-ceiling-edge-overlap-'+axis+'-'+v,overlap,0,.001,'mm');
    }
   }
  }
  const pts=f.rings.flat(),x=Math.min(...pts.map(q=>q[0])),X=Math.max(...pts.map(q=>q[0])),y=Math.min(...pts.map(q=>q[1])),Y=Math.max(...pts.map(q=>q[1]));
  assert.ok(pts.every(q=>Math.abs(q[0]-x)<.02||Math.abs(q[0]-X)<.02||Math.abs(q[1]-y)<.02||Math.abs(q[1]-Y)<.02),'Bedroom rectangle no longer valid; use measured section endpoints');
  const board=r.architecture.find(q=>q.id==='common-baseboard-1'),at=Y-Math.min(300,(Y-y)/4);
  const sideRuns=board.runs.filter(q=>Math.abs(q.a[0]-q.b[0])<.001&&at>Math.min(q.a[1],q.b[1])&&at<Math.max(q.a[1],q.b[1]));
  assert.equal(sideRuns.length,2,'Bedroom entrance-side skirting planes unresolved');
  const planes=sideRuns.map(q=>q.a[0]+q.normal[0]*q.projection_mm).sort((a,b)=>a-b);
  for(const px of planes)assert.ok(board.triangles.flat().some(q=>Math.abs(q[0]-px)<.001),'Missing physical skirting face');
  assert.equal(g.actual_clear_span_x_mm,g.actual_clear_span_between_skirting_mm+g.skirting_projection_left_mm+g.skirting_projection_right_mm);
  const seg=g.longitudinal_chain.segments.map(q=>q.length_mm);
  assert.equal(g.actual_clear_span_y_mm,seg.reduce((a,b)=>a+b,0));
  const a=[0,Math.min(...shelf.parts.map(q=>q[1]))],b=[0,Math.max(...shelf.parts.map(q=>q[1]+q[4]))];
  assert.ok(Math.abs(a[1]-shelf.preview_bounds[0][1])<.001&&Math.abs(b[1]-shelf.preview_bounds[1][1])<.001,'Bedroom shelf physical parts and preview bounds disagree');

  // BR-Q01f: independently test the active entrance-side wall faces at the
  // same physical section. Unknown direct span is not a measured value.
  const entryObs=g.entry_smooth_span_observation;
  if(entryObs){
   const sectionY=Y-entryObs.working_section_from_entry_wall_mm;
   const sectionZ=floorMesh.triangles[0][0][2]+entryObs.working_section_above_floor_mm;
   const physical=entryObs.reference_ids.map(id=>{
    const f=r.architecture.find(q=>q.id===id);
    assert.ok(f?.triangles.length&&!f.render_suppressed_by,'BR-Q01f active wall '+id);
    const px=f.triangles[0][0][0];
    assert.ok(f.triangles.flat().every(q=>Math.abs(q[0]-px)<.001));
    // Intersect each triangle with the horizontal plane, then check Y span.
    const hit=f.triangles.some(t=>{
     const ys=[];
     for(let i=0;i<3;i++){
      const a=t[i],b=t[(i+1)%3];
      if(Math.abs(a[2]-sectionZ)<1e-6)ys.push(a[1]);
      if((a[2]<sectionZ&&b[2]>sectionZ)||(a[2]>sectionZ&&b[2]<sectionZ))ys.push(a[1]+(b[1]-a[1])*(sectionZ-a[2])/(b[2]-a[2]));
     }
     return ys.length>=2&&Math.min(...ys)<=sectionY+1e-6&&Math.max(...ys)>=sectionY-1e-6;
    });
    assert.ok(hit,'BR-Q01f physical section missing '+id);
    return px;
   });
   const actual=physical[1]-physical[0],direct=entryObs.actual_direct_span_mm,audit=r.bedroom_window_datum_audit.entry_smooth_span;
   assert.deepEqual(audit.physical_endpoints_x_mm,physical);
   assert.equal(audit.physical_span_mm,actual);
   assert.equal(audit.direct_observed_mm,direct);
   assert.equal(audit.derived_from_skirting_mm,g.actual_clear_span_x_mm);
   assert.equal(audit.physical_minus_direct_mm,direct==null?null:actual-direct);
   assert.equal(audit.derived_minus_direct_mm,direct==null?null:g.actual_clear_span_x_mm-direct);
   if(direct!=null){
    assert.ok(Number.isFinite(direct)&&direct>0,'BR-Q01f direct observation');
    report('bedroom-entry-smooth-span-direct',actual,direct,p.linear_tolerance_mm,'mm');
    report('bedroom-entry-smooth-span-reference-chain',g.actual_clear_span_x_mm,direct,p.linear_tolerance_mm,'mm');
   }else if(entryObs.status==='resolved_from_existing_skirting_chain'){
    assert.equal(entryObs.direct_measurement_required,false);
    const derived=g.actual_clear_span_between_skirting_mm+g.skirting_projection_left_mm+g.skirting_projection_right_mm;
    assert.equal(audit.derived_from_skirting_mm,derived);
    assert.equal(audit.physical_minus_derived_mm,actual-derived);
    assert.equal(audit.direct_observed_mm,null);
    // This is the same owner chain checked by bedroom-clear-span-skirting;
    // also verify the wall faces independently without labelling it direct.
    report('bedroom-entry-smooth-span-derived',actual,derived,p.linear_tolerance_mm,'mm');
   }else assert.equal(entryObs.status,'awaiting_owner');
  }
  report('bedroom-clear-span-skirting',planes[1]-planes[0],g.actual_clear_span_between_skirting_mm,p.linear_tolerance_mm,'mm');
  report('bedroom-clear-length',Y-y,g.actual_clear_span_y_mm,p.linear_tolerance_mm,'mm');
  if(g.window_corner_observation){
   const o=g.window_corner_observation,side=r.architecture.find(q=>q.id===o.reference_ids[0]),reveal=r.architecture.find(q=>q.id===o.reference_ids[1]),pts=side.triangles.flat(),plane=pts[0][0];
   assert.ok(pts.every(q=>Math.abs(q[0]-plane)<.001)&&Math.abs(plane-x)<.001,'BR-Q01c west face and floor contact');
   const edge=Math.min(...reveal.triangles.flat().filter(q=>Math.abs(q[1]-y)<.001).map(q=>q[0]));
   assert.ok(Number.isFinite(edge)&&edge>plane,'BR-Q01c nearest physical reveal');
   report('bedroom-end-window-smooth-corner',edge-plane,o.distance_mm,p.linear_tolerance_mm,'mm');
   const far=Math.max(...reveal.triangles.flat().filter(q=>Math.abs(q[1]-y)<.001).map(q=>q[0]));
   const eastWall=r.architecture.find(q=>q.id===g.corner_observation.reference_ids[1]),eastPts=eastWall.triangles.flat(),east=eastPts[0][0];
   assert.ok(eastPts.every(q=>Math.abs(q[0]-east)<.001)&&edge<far&&far<east,'BR-Q01d ordered physical chain');
   const chain=r.bedroom_window_datum_audit.end_wall_chain;
   assert.deepEqual(chain.working_endpoints_x_mm,[plane,edge,far,east]);
   assert.deepEqual(chain.working_segments_mm,[edge-plane,far-edge,east-far]);
   assert.ok(Math.abs(chain.working_span_mm-(east-plane))<.001&&Math.abs(chain.closure_residual_mm)<.001,'BR-Q01d chain closure');
   assert.deepEqual(chain.observed_segments_mm,[o.distance_mm,g.end_window_chain_observation?.opening_width_mm??null,g.end_window_chain_observation?.brick_corner_mm??null]);
   assert.equal(chain.entrance_span_is_not_end_wall_observation,true);
   if(g.end_window_chain_observation?.opening_width_mm!=null)report('bedroom-end-window-reveal-width',far-edge,g.end_window_chain_observation.opening_width_mm,p.linear_tolerance_mm,'mm');
   if(g.end_window_chain_observation?.brick_corner_mm!=null)report('bedroom-end-window-brick-corner',east-far,g.end_window_chain_observation.brick_corner_mm,p.linear_tolerance_mm,'mm');
   if(g.end_window_chain_observation?.opening_width_mm!=null&&g.end_window_chain_observation?.brick_corner_mm!=null){
    const obs=o.distance_mm+g.end_window_chain_observation.opening_width_mm+g.end_window_chain_observation.brick_corner_mm;
    assert.equal(chain.observed_span_mm,obs);
    report('bedroom-end-wall-finished-span',east-plane,obs,p.linear_tolerance_mm,'mm');
    const mat=db.survey.photo_surveys.find(q=>q.feature_id==='bedroom-photo-survey-2026-12-16').layout_review.owner_feedback_2026_12_16.brick_cladding.material_observation;
    if(mat?.maximum_installed_projection_mm!=null){
     const max=mat.maximum_installed_projection_mm,delta=g.actual_clear_span_x_mm-obs;
     assert.ok(mat.working_installed_projection_mm>=0&&mat.working_installed_projection_mm<=max,'BR-Q01e working cladding within owner bound');
     assert.equal(chain.cladding_reconciliation.minimum_unexplained_width_difference_mm,Math.max(0,delta-max));
     assert.equal(chain.cladding_reconciliation.cladding_alone_can_explain,delta>=0&&delta<=max);
    }
   }
  }
  report('bedroom-shelf-depth',b[1]-a[1],seg[1],p.linear_tolerance_mm,'mm');
  report('bedroom-entry-wall-to-shelf',Y-b[1],seg[0],p.linear_tolerance_mm,'mm');
  report('bedroom-shelf-to-window-wall',a[1]-y,seg[2],p.linear_tolerance_mm,'mm');
  if(g.corner_observation){
   const o=g.corner_observation,wall=r.architecture.find(q=>q.id===o.reference_ids[1]),trim=r.architecture.find(q=>q.id===o.reference_ids[0]),pts=wall.triangles.flat(),plane=pts[0][0];
   assert.ok(pts.every(q=>Math.abs(q[0]-plane)<.001)&&Math.abs(plane-X)<.001,'BR-Q01b physical corner and floor boundary');
   const edge=Math.max(...trim.triangles.flat().map(q=>q[0]));
   report('bedroom-room-casing-right-to-corner',plane-edge,o.right_outer_casing_to_corner_mm,p.linear_tolerance_mm,'mm');
  }

 }
}

// Enumerate every measured conflict before rejecting a release. A new
// contradiction must not hide previously known ones from the owner.
function consistencyFailures(issues, knownConflicts, diagnosticOnly) {
 const known=new Map(knownConflicts.map(q=>[q.id,q])), failures=[];
 for(const q of issues){
  const k=known.get(q.id);
  if(!k) failures.push('New contradiction: '+q.id);
  else if(q.unit!=='mm'||!(q.residual<=k.maximum_residual_mm+0.001)) failures.push('Worsened contradiction: '+q.id);
 }
 for(const id of known.keys())if(!issues.some(q=>q.id===id))failures.push('Resolved exception must be removed: '+id);
 if(!diagnosticOnly&&issues.length)failures.push('Apartment is not fully reconciled: '+issues.length+' open contradiction(s)');
 return failures;
}
// Negative fixtures prove that reporting more conflicts never relaxes the gate.
{
 const a={id:'known',unit:'mm',residual:10}, b={id:'new',unit:'mm',residual:2}, c={id:'worse',unit:'mm',residual:11};
 const baseline=[{id:'known',maximum_residual_mm:10},{id:'worse',maximum_residual_mm:10},{id:'resolved',maximum_residual_mm:1}];
 assert.deepEqual(consistencyFailures([b,a,c],baseline,true),['New contradiction: new','Worsened contradiction: worse','Resolved exception must be removed: resolved']);
 assert.deepEqual(consistencyFailures([a],baseline.slice(0,1),true),[]);
 assert.deepEqual(consistencyFailures([a],baseline.slice(0,1),false),['Apartment is not fully reconciled: 1 open contradiction(s)']);
 assert.deepEqual(consistencyFailures([],[],false),[]);
}
const diagnosticOnly=process.argv.includes('--allow-known-conflicts');
assert.ok(!(diagnosticOnly&&process.argv.includes('--strict')),'Conflicting audit modes');
for(const q of issues)console.log('OPEN',JSON.stringify(q));
const failures=consistencyFailures(issues,p.known_conflicts,diagnosticOnly);
console.log('Consistency audit: '+r.rooms.length+' rooms, '+r.measurements.filter(q=>q.observed_mm!=null).length+' coordinate measurements, '+issues.length+' explicitly open contradiction(s).');
assert.equal(new Set(progressChecks.map(q=>q.id)).size,progressChecks.length,'Duplicate quantitative progress check ID');
const progress={schema:1,complete:true,total:progressChecks.length,passed:progressChecks.filter(q=>q.pass).length,failed:issues.length,strictPassed:failures.length===0&&!diagnosticOnly,checks:progressChecks};
console.log('Geometry progress: '+progress.passed+'/'+progress.total+' quantitative checks passed; '+progress.failed+' open');
if(process.argv.includes('--progress-json'))console.log('GEOMETRY_PROGRESS '+JSON.stringify(progress));
assert.equal(failures.length,0,failures.join('\n'));
