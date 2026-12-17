import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// Each shard starts from the same raw canonical DB in a separate Node process.
// This prevents the full-size mutation fixtures in earlier groups from consuming
// the later groups' heap; default invocation still runs every assertion.
const ARCH_PLAN_SHARDS=['structure','constraints','room-regressions'];
const shard=process.argv[2];
if(process.argv.length===2){
 for(const name of ARCH_PLAN_SHARDS){
  console.log('Architectural plan shard: '+name);
  const run=spawnSync(process.execPath,[...process.execArgv,fileURLToPath(import.meta.url),name],{stdio:'inherit'});
  if(run.error||run.status!==0){console.error('Architectural plan shard failed: '+name,run.error||run.signal||run.status);process.exitCode=1;}
 }
}else{
 assert.ok(process.argv.length===3&&ARCH_PLAN_SHARDS.includes(shard),'Unknown architectural plan shard: '+shard);
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const win={};new Function('window',read('working-model.js'))(win);
const db=JSON.parse(read('apartment-db.json')),view={};win.HomeTwinWorking.openDatabase(view,db);
const p=view.working.architectural_plan,r=db.records;
if(shard==='structure'){
{
 const a=r.large_cupboard_assembly_audit,o=db.survey.large_cupboard_foam_block_topology.assembly_observation;
 if(o){
  const b=r.walls.find(q=>q.id==='wall-section-14'),p=r.uncertain_walls.find(q=>q.id==='wardrobe-cupboard-adjacent-plywood'),f=r.architecture.find(q=>q.id==='entry-cupboard-lining-rear');
  const rear=f.triangles[0][0][1],B=Math.min(...b.rings.flat().map(q=>q[1])),C=Math.max(...b.rings.flat().map(q=>q[1])),D=Math.max(...p.rings.flat().map(q=>q[1])),[lo,hi]=o.plywood_each_side_range_mm;
  assert.deepEqual(a.working_planes_y_mm,[rear,B,C,D]);assert.equal(a.working_finished_span_mm,D-rear);assert.equal(a.working_cupboard_lining_candidate_mm,B-rear);
  assert.deepEqual(a.block_range_if_existing_finished_planes_fixed_mm,[D-rear-2*hi,D-rear-2*lo]);
  assert.equal(a.cupboard_lining_shortfall_to_range_mm,Math.max(0,lo-(B-rear),B-rear-hi));
  assert.equal(a.working_cupboard_depth_mm,595);assert.equal(a.actual_assembly_thickness_mm,null);assert.equal(a.material_boundary_verified,false);
  assert.equal(p.dimensions.measured_thickness_mm,null);assert.deepEqual(p.dimensions.owner_approximate_thickness_range_mm,[lo,hi]);
  assert.deepEqual(b.materials.assembly_nominal_estimate_range_mm,o.nominal_assembly_estimate_range_mm);
  const liningId='entry-cupboard-rear-plywood-section',section=r.uncertain_walls.find(q=>q.id===liningId),plan=p0=>p0.working.architectural_plan.wall_sections.find(q=>q.id===liningId);
  assert.ok(section&&section.field_verified===false&&section.dimensions.measured_thickness_mm===null);
  assert.deepEqual(section.rings,plan(view).rings);
  assert.equal(f.material_section_id,liningId);
  assert.ok(Math.abs(B-rear-section.dimensions.model_thickness_mm)<1e-7&&B-rear>=lo-1e-7&&B-rear<=hi+1e-7);
  assert.equal(a.cupboard_lining_shortfall_to_range_mm,0);
  assert.ok(section.rings.flat().every(q=>q[1]===rear||q[1]===B));
  assert.equal(section.materials.substrate_wall_id,b.id);
  const fixture=JSON.parse(read('apartment-db.json')),changed={};
  fixture.survey.large_cupboard_foam_block_topology.assembly_observation.plywood_each_side_range_mm[0]=lo+2;
  win.HomeTwinWorking.openDatabase(changed,fixture);
  const c=fixture.records.large_cupboard_assembly_audit;
  assert.ok(Math.abs(c.working_cupboard_lining_candidate_mm-(lo+2))<1e-7&&Math.abs(c.working_block_mm-a.working_block_mm)<1e-7);
  assert.equal(c.working_cupboard_depth_mm,a.working_cupboard_depth_mm);
  assert.equal(fixture.records.living_measured_depth_audit.calculated_mm,db.survey.living_main_zone_depth.value_mm);
  assert.ok(Math.abs(fixture.records.rooms.find(q=>q.id===9).geometry.cabinet_reconstruction.internal_length_model_mm-(r.rooms.find(q=>q.id===9).geometry.cabinet_reconstruction.internal_length_model_mm-2))<1e-7);
  const again={};win.HomeTwinWorking.openDatabase(again,fixture);
  assert.deepEqual(plan(again).rings,plan(changed).rings);
  console.log('C05 assembly: actual working plywood section in owner range, measured depth preserved, mutation and reopen PASS; exact thickness remains unmeasured');
 }
}
{
 const s=db.survey.large_cupboard_foam_block_topology,a=r.large_cupboard_foam_block_topology_audit;
 if(s){
  assert.equal(s.plan_shape,'L');assert.equal(s.material,'foam_concrete_block');
  assert.ok(a.perpendicular_candidates&&a.corner_connected,'HT-Z5 L-wall candidate plan continuity');
  assert.equal(a.vertical_continuity_behind_separator,s.vertical_continuity_behind_separator);
  assert.equal(a.material_boundary_verified,false);assert.equal(a.full_height_verified,false);assert.equal(a.field_verified,false);
  console.log('HT-Z5-C05-PHOTO-01: owner L topology and archive candidate plan continuity PASS; owner height status preserved; exact material boundary unresolved');
 }
}


{
 // Zone 1: the facade, balcony return and far right wall are a single
 // geometric union. Independently sample plan sections and actual mesh.
 const check=(r,w)=>{
  const n=r.living_corner_junction_audit.north,a=n.north_contact;
  const ids=['wall-living-right-far','wall-section-17','shared-exterior-3437783-pier-1'];
  const sections=ids.map(id=>w.architectural_plan.wall_sections.find(q=>q.id===id).rings[0]);
  const [[west,y0],[x0],...tail]=a.contact_chain_xy,east=tail.at(-1)[0],south=a.original_far_ring[0][1];
  const [z0,z1]=a.contact_z_mm,area=p=>Math.abs(p.slice(1).reduce((v,q,i)=>v+(p[i][0]-p[0][0])*(q[1]-p[0][1])-(p[i][1]-p[0][1])*(q[0]-p[0][0]),0))/2;
  const oldRet=[[x0,y0],tail.at(-1),[east,n.balcony_return_end_y_mm],[x0,n.balcony_return_end_y_mm],[x0,y0]];
  const near=(a,b,msg)=>assert.ok(Math.abs(a-b)<1e-6,msg+' '+a+' / '+b);
  near(area(a.original_far_ring)+area(oldRet)-area(sections[0])-area(sections[1]),(x0-west)*(tail.at(-1)[1]-y0)/2,'Zone 1 double-owned plan area');
  const slice=(p,x)=>{
   const ys=[];for(let i=1;i<p.length;i++){const A=p[i-1],B=p[i];if((A[0]<x)!==(B[0]<x))ys.push(A[1]+(B[1]-A[1])*(x-A[0])/(B[0]-A[0]));}
   return ys.sort((a,b)=>a-b);
  };
  const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
  const contains=(t,p,axes)=>{
   const [u,v,w]=t.pts.map(q=>axes.map(i=>q[i])),k=[cross(u,v,p),cross(v,w,p),cross(w,u,p)];
   return k.every(x=>x>1e-8)||k.every(x=>x< -1e-8);
  };
  const far=w.surfaces.filter(q=>q.entity_id===ids[0]),cap=w.surfaces.filter(q=>q.entity_id===a.cap_source_id),skin=w.surfaces.filter(q=>q.entity_id===a.skin_source_id&&q.pts.every(p=>Math.abs(p[1]-y0)<1e-8));
  const top=[...far,...cap].filter(q=>q.pts.every(p=>Math.abs(p[2]-z1)<1e-8));
  for(let i=0;i<53;i++){
   const x=west+(east-west)*(i+.37)/53,sp=sections.map(p=>slice(p,x)).filter(p=>p.length).sort((a,b)=>a[0]-b[0]);
   assert.equal(sp.length,2,'Zone 1 expected two touching sections');
   near(sp[0][0],south,'Zone 1 union start');near(sp[0][1],sp[1][0],'Zone 1 plan overlap or gap');
   near(sp[1][1],x<x0?n.facade_end_y_mm:n.balcony_return_end_y_mm,'Zone 1 exterior boundary');
   const end=x<x0?y0:n.balcony_return_end_y_mm;
   for(let j=0;j<37;j++){const y=south+(end-south)*(j+.613)/37;assert.equal(top.filter(q=>contains(q,[x,y],[0,1])).length,1,'Zone 1 top cap duplicate or gap');}
  }
  for(let i=0;i<9;i++)for(let j=0;j<13;j++){
   const x=west+(x0-west)*(i+.37)/9,z=z0+(z1-z0)*(j+.613)/13;
   assert.equal(skin.filter(q=>contains(q,[x,z],[0,2])).length,0,'Zone 1 buried facade skin');
   assert.equal(skin.filter(q=>contains(q,[west-1-(i+.37),z],[0,2])).length,1,'Zone 1 visible facade skin missing');
  }
  for(let i=1;i<a.contact_chain_xy.length;i++){
   const A=a.contact_chain_xy[i-1],B=a.contact_chain_xy[i];
   assert.ok(!far.some(q=>q.pts.every(p=>Math.abs(cross(A,B,p))<1e-6)&&Math.max(...q.pts.map(p=>p[2]))>z0+1e-8&&Math.min(...q.pts.map(p=>p[2]))<z1-1e-8),'Zone 1 internal far wall cap');
  }
  const low=Math.min(...far.flatMap(q=>q.pts.map(p=>p[2]))),bottom=far.filter(q=>q.pts.every(p=>Math.abs(p[2]-low)<1e-8));
  near(bottom.reduce((v,q)=>v+Math.abs(cross(q.pts[0],q.pts[1],q.pts[2]))/2,0),area(a.original_far_ring),'Zone 1 original below-floor bottom');
  return {sections,a,mesh:[...far,...cap,...skin]};
 };
 const baseline=check(r,view.working),s=view.working.surfaces,a=baseline.a,cap=s.filter(q=>q.entity_id===a.cap_source_id);
 assert.throws(()=>check(r,{...view.working,surfaces:[...s,...cap]}),/Zone 1 top cap duplicate or gap/);
 assert.throws(()=>check(r,{...view.working,surfaces:s.filter(q=>q.entity_id!==a.cap_source_id)}),/Zone 1 top cap duplicate or gap/);
 const bad={...view.working,architectural_plan:{...view.working.architectural_plan,wall_sections:view.working.architectural_plan.wall_sections.map(q=>q.id==='wall-living-right-far'?{...q,rings:[a.original_far_ring]}:q)}};
 assert.throws(()=>check(r,bad),/Zone 1 double-owned plan area|Zone 1 plan overlap or gap/);
 const fixture=JSON.parse(read('apartment-db.json')),changed={};fixture.survey.living_main_zone_depth.value_mm+=20;
 win.HomeTwinWorking.openDatabase(changed,fixture);assert.deepEqual(check(fixture.records,changed.working),baseline,'Zone 1 partition depends on unrelated wardrobe datum');
 win.HomeTwinWorking.openDatabase(changed,fixture);assert.deepEqual(check(fixture.records,changed.working),baseline,'Zone 1 partition changes on reopen');
 console.log('Zone 1: 53 plan sections, 1961 cap probes, 234 facade probes; original bottom, negative fixtures, independent mutation and reopen passed');
}


{
 // Zone 5: exact archive edge strip already covered by a larger pair.
 const check=(r,w)=>{
  const audits=r.wardrobe_cupboard_edge_duplicate_audit;
  assert.deepEqual(audits.map(q=>q.id),['face-3437199','face-3437215'],'Zone 5 proven duplicate strip audit');
  for(const a of audits){
   const s=w.surfaces.filter(q=>q.entity_id===a.id&&q.pts.every(p=>Math.abs(p[a.axis]-a.plane_mm)<1e-8)),[x,X]=a.x_mm,[y,Y]=a.other_mm;
   assert.ok(Math.abs(a.removed_area_mm2-(X-x)*(Y-y))<1e-6);
   const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
   for(let i=0;i<13;i++)for(let j=0;j<17;j++){
    const p=[x+(X-x)*(i+.37)/13,y+(Y-y)*(j+.61)/17];
    const n=s.filter(q=>{const [u,v,w]=q.pts.map(p=>[p[0],p[a.other_axis]]),k=[cross(u,v,p),cross(v,w,p),cross(w,u,p)];return k.every(v=>v>1e-7)||k.every(v=>v< -1e-7)}).length;
    assert.equal(n,1,'Zone 5 cupboard strip duplicate or missing '+a.id);
   }
  }
  return audits;
 };
 const before=check(r,view.working),s=view.working.surfaces,a=before[0],owner=s.filter(q=>q.entity_id===a.id&&q.pts.every(p=>Math.abs(p[a.axis]-a.plane_mm)<1e-8));
 assert.throws(()=>check(r,{...view.working,surfaces:[...s,...owner]}),/Zone 5 cupboard strip duplicate or missing/);
 assert.throws(()=>check(r,{...view.working,surfaces:s.filter(q=>q.entity_id!==a.id)}),/Zone 5 cupboard strip duplicate or missing/);
 const fixture=JSON.parse(read('apartment-db.json')),changed={};
 fixture.survey.living_main_zone_depth.value_mm+=20;
 win.HomeTwinWorking.openDatabase(changed,fixture);
 assert.deepEqual(check(fixture.records,changed.working),before,'Zone 5 duplicate strip depends on unresolved wardrobe datum');
 console.log('Zone 5: 442 strip probes, two negative fixtures and independent depth mutation passed');
}

{
 const verifyLivingCeiling=(d,v)=>{
  const s=d.survey.uniform_finished_ceiling;if(!s)return null;
  const r=d.records,a=r.living_ceiling_owner_audit,ss=v.working.surfaces,floor=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===5).geometry.floor_id),ring=floor.rings[0],pts=id=>ss.filter(q=>q.entity_id===id).flatMap(q=>q.pts);
  const floorPts=ss.filter(q=>q.entity_id.startsWith('shared-wood-floor-5-')).flatMap(q=>q.pts),ceilPts=pts('ceiling-room-5');assert.ok(floorPts.length&&ceilPts.length,'Living ceiling physical planes missing');
  const z=floorPts[0][2],Z=ceilPts[0][2];assert.ok(floorPts.every(p=>Math.abs(p[2]-z)<1e-6)&&ceilPts.every(p=>Math.abs(p[2]-Z)<1e-6),'Living ceiling nonplanar');
  assert.ok(Math.abs(Z-z-s.height_mm)<1e-6,'Living ceiling measured height mismatch');assert.equal(a.finished_ceiling_z_mm,Z);
  assert.equal(r.office_living_partition_audit.upper_office_skin_height_mm,Math.max(0,r.rooms.find(q=>q.id===4).working.ceiling.world_z_mm-Z));
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const contains=(t,p)=>{const a=t.map((v,i)=>cross(v,t[(i+1)%t.length],p));return a.every(v=>v>=-1e-7)||a.every(v=>v<=1e-7);};
  const jambs=['wardrobe-working-face-46','wardrobe-working-face-52'].map(id=>pts(id)),gap=[Math.max(...jambs[0].map(p=>p[1])),Math.min(...jambs[1].map(p=>p[1]))];
  assert.ok(Math.abs(gap[1]-gap[0]-r.rooms.find(q=>q.id===9).measurement.opening_width_mm)<1e-6,'Living ceiling wardrobe passage changed');
  let probes=0,open=0;
  for(let i=1;i<ring.length;i++){
   const A=ring[i-1],B=ring[i],L=Math.hypot(B[0]-A[0],B[1]-A[1]);if(L<.01)continue;
   const n=p=>((B[0]-A[0])*(p[1]-A[1])-(B[1]-A[1])*(p[0]-A[0]))/L,along=p=>((p[0]-A[0])*(B[0]-A[0])+(p[1]-A[1])*(B[1]-A[1]))/L;
   const H=Z-1.123,candidates=ss.filter(q=>q.kind!=='ceiling_cornice'&&q.pts.every(p=>Math.abs(n(p))<.005)&&Math.min(...q.pts.map(p=>p[2]))<H&&Math.max(...q.pts.map(p=>p[2]))>H).map(q=>q.pts.map(p=>[along(p),p[2]]));
   for(let j=0;j<19;j++){const u=(j+.373)/19,y=A[1]+u*(B[1]-A[1]),x=A[0]+u*(B[0]-A[0]),point=[L*u,H],isOpening=Math.abs(A[0]-B[0])<.001&&Math.abs(x-jambs[0][0][0])<.001&&y>gap[0]&&y<gap[1];
    assert.equal(candidates.filter(t=>contains(t,point)).length,isOpening?0:1,'Living ceiling upper perimeter gap or duplicate');probes++;if(isOpening)open++;
   }
  }
  assert.ok(open>0,'Living ceiling wardrobe passage is not open');
  for(const id of ['living-left-wall','living-window-wall','living-entrance-wall']){const e=r.elevations.find(q=>q.id===id);assert.equal(e.geometry.height,s.height_mm);assert.equal(e.measurements.find(q=>q[0]==='Высота потолка')[1],s.height_mm);}
  for(const id of ['305','wall-living-right-far'])assert.equal(r.elevations.find(q=>q.id===id).measurements.find(q=>q[0]==='Высота потолка')[1],s.height_mm);
  const c=r.architecture.find(q=>q.id==='living-ceiling-cornice'),ap=r.architecture.find(q=>q.id==='living-ceiling-power-opening-reveal');
  assert.ok(Math.abs(Math.max(...c.triangles.flat().map(p=>p[2]))-Z)<1e-6&&Math.abs(Math.min(...ap.triangles.flat().map(p=>p[2]))-Z)<1e-6,'Living ceiling attached finish displaced');
  assert.equal(a.hidden_topology_verified,false);
  return {height:Z-z,probes,open};
 };
 if(db.survey.uniform_finished_ceiling){
  const a=verifyLivingCeiling(db,view);
  const bad={...view,working:{...view.working,surfaces:view.working.surfaces.filter(q=>q.entity_id!=='face-3438717')}};
  assert.throws(()=>verifyLivingCeiling(db,bad),/Living ceiling upper perimeter gap or duplicate/);
  const badHeight={...view,working:{...view.working,surfaces:view.working.surfaces.map(q=>q.entity_id==='ceiling-room-5'?{...q,pts:q.pts.map(p=>[p[0],p[1],p[2]-2])}:q)}};
  assert.throws(()=>verifyLivingCeiling(db,badHeight),/Living ceiling measured height mismatch/);
  const fixture=JSON.parse(read('apartment-db.json')),changed={};fixture.survey.uniform_finished_ceiling.height_mm-=20;
  win.HomeTwinWorking.openDatabase(changed,fixture);assert.equal(verifyLivingCeiling(fixture,changed).height,a.height-20);
  win.HomeTwinWorking.openDatabase(changed,fixture);assert.equal(verifyLivingCeiling(fixture,changed).height,a.height-20);
  console.log('HT-Z8-C08-PHOTO-01 height: '+a.probes+' perimeter probes including '+a.open+' intentional full-height passage samples, ceiling, elevation, attachments, negative fixtures, mutation and reopen PASS');
 }
}

{
 // Zone 8: the common northern cap must have exactly one surface owner.
 const check=(r,w)=>{
  const a=r.office_living_partition_audit.north_top_overlap,j=r.north_facade_junction_audit;
  assert.ok(a&&a.removed_duplicate_area_mm2>0,'Zone 8 north cap overlap audit absent');
  assert.ok(Math.abs(a.source_area_mm2-a.retained_area_mm2-a.removed_duplicate_area_mm2)<1e-6,'Zone 8 north cap area conservation');
  const ring=w.architectural_plan.wall_sections.find(q=>q.id===j.id).rings[0],xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]),x=Math.min(...xs),X=Math.max(...xs),y=Math.min(...ys),Y=Math.max(...ys),z=a.plane_z_mm;
  const s=w.surfaces.filter(q=>[a.source_id,a.owner_id].includes(q.entity_id)&&q.pts.every(p=>Math.abs(p[2]-z)<1e-8));
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const count=p=>s.filter(q=>{const [a,b,c]=q.pts,k=[cross(a,b,p),cross(b,c,p),cross(c,a,p)];return k.every(v=>v>1e-7)||k.every(v=>v< -1e-7)}).length;
  for(let i=0;i<31;i++)for(let j=0;j<23;j++)assert.equal(count([x+(X-x)*(i+.37)/31,y+(Y-y)*(j+.61)/23]),1,'Zone 8 north cap duplicate or gap');
  // Below the new ceiling the former partition top is a buried
  // contact. Check both retained provenance and its absence in the
  // actual external mesh, with the adjacent facade cap still present.
  const body=w.architectural_plan.wall_sections.find(q=>q.id==='derived-wall-cut-office-living').rings[0],near=Math.min(...body.map(p=>p[1])),far=y;
  const source=r.architecture.find(q=>q.id===a.source_id),cap=source.living_height_partition_cap;
  const resolved=r.resolved_geometry.partial_solids.find(q=>q.id==='derived-wall-cut-office-living');
  const insideInterval=z>resolved.vertical_range_mm[0]+1e-8&&z<resolved.vertical_range_mm[1]-1e-8;
  const contains=(t,p)=>{const [a,b,c]=t,k=[cross(a,b,p),cross(b,c,p),cross(c,a,p)];return k.every(v=>v>1e-7)||k.every(v=>v< -1e-7);};
  if(insideInterval){
   assert.ok(cap&&cap.field_verified===false&&cap.internal_area_mm2>0,'Missing buried partition cap evidence');
   assert.ok(Math.abs(cap.source_area_mm2-cap.retained_area_mm2-cap.internal_area_mm2)<1e-6,'Buried partition cap area conservation');
   assert.ok(Math.abs(cap.source_area_mm2-a.retained_area_mm2)<1e-6,'Archive partition cap provenance changed');
   for(let i=1;i<16;i++)for(let j=1;j<12;j++){
    const pY=near+(far-near)*(i+.17)/17,pX=body[0][0]+(body[3][0]-body[0][0])*(pY-near)/(far-near);
    const pt=[pX+(X-pX)*j/12,pY];
    assert.equal(source.triangles.filter(t=>contains(t,pt)).length,1,'Zone 8 partition cap source missing');
    assert.equal(cap.internal_triangles.filter(t=>contains(t,pt)).length,1,'Zone 8 buried partition cap missing');
    assert.equal(count(pt),0,'Zone 8 buried partition cap exposed');
   }
   const retained=cap.active_triangles.filter(t=>t.every(p=>Math.abs(p[2]-z)<1e-8));
   for(const t of retained){
    const pt=[0,1].map(k=>t.reduce((n,p)=>n+p[k],0)/3);
    if(Math.abs(cross(...t))>1e-5)assert.equal(count(pt),1,'Zone 8 exterior partition cap missing');
   }
  }else{
   assert.ok(!cap,'Exposed archive cap classified as buried');
   for(let i=1;i<16;i++)assert.equal(count([(x+X)/2,near+(far-near)*(i+.17)/17]),1,'Zone 8 partition top remainder missing');
  }
  for(const id of [3,4,5]){
   assert.ok(Math.abs(r.final_room_area_audit.find(q=>q.room_id===id).mesh_minus_plan_m2)<1e-6,'Zone 8 floor area mismatch');
   assert.equal(r.wall_floor_intersection_audit.find(q=>q.room_id===id).section_overlaps.length,0,'Zone 8 floor-wall overlap');
  }
  return a;
 };
 const before=check(r,view.working),s=view.working.surfaces,owner=s.filter(q=>q.entity_id===before.owner_id&&q.pts.every(p=>Math.abs(p[2]-before.plane_z_mm)<1e-8));
 assert.throws(()=>check(r,{...view.working,surfaces:[...s,...owner]}),/Zone 8 north cap duplicate or gap/);
 assert.throws(()=>check(r,{...view.working,surfaces:s.filter(q=>!owner.includes(q))}),/Zone 8 north cap duplicate or gap/);
 const capSource=r.architecture.find(q=>q.id===before.source_id),cap=capSource.living_height_partition_cap;
 if(cap){
  const leak=cap.internal_triangles.map(pts=>({entity_id:capSource.id,pts,kind:capSource.kind,color:capSource.color}));
  assert.throws(()=>check(r,{...view.working,surfaces:[...s,...leak]}),/Zone 8 buried partition cap exposed/);
  const omit=s.filter(q=>q.entity_id!==capSource.id);
  assert.throws(()=>check(r,{...view.working,surfaces:omit}),/Zone 8 exterior partition cap missing/);
 }
 const fixture=JSON.parse(read('apartment-db.json')),changed={};
 fixture.survey.living_main_zone_depth.value_mm+=20;
 win.HomeTwinWorking.openDatabase(changed,fixture);
 assert.deepEqual(check(fixture.records,changed.working),before,'Zone 8 cap depends on unverified wardrobe datum');
 console.log('Zone 8: 713 facade cap probes, 165 archived/buried cap probes (or 15 exposed archive probes), negative overlap/gap and independent depth mutation passed');
}

{
 // Zone 6: verify both external sides of the repaired cupboard/door pier
 // and the retained split-height archive recess, not merely plan occupancy.
 const check=(r,w)=>{
  const {x_mm:[x,X],y_mm:[y,Y]}=r.living_corner_junction_audit.left_cupboard;
  const ss=w.surfaces,face=id=>ss.filter(q=>q.entity_id===id),points=id=>face(id).flatMap(q=>q.pts),range=(id,i)=>{const a=points(id).map(p=>p[i]);return [Math.min(...a),Math.max(...a)]};
  const front=r.living_entrance_front_audit.front_y_mm,[z,Z]=range('face-3439833',2),head=range('face-3438536',2)[1];
  const pierFront=Math.min(...r.walls.find(q=>q.id==='wall-section-1').rings.flat().map(p=>p[1]));
  const backX=range('face-3437056',0)[0],lo=range('face-3438619',2)[0],hi=range('face-3438612',2)[0],shelfY=range('face-3438790',1)[0];
  const cut=Math.max(...points('face-3437072').filter(p=>Math.abs(p[2]-lo)<1e-8).map(p=>p[1]));
  const jambEnd=range('face-3438159',0)[1];
  assert.ok(x<X&&front<cut&&cut<y&&y<Y&&z<lo&&lo<hi&&hi<head&&head<Z,'Zone 6 source intervals invalid');
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const checkRect=(id,axis,plane,ar,br,expected=1)=>{
   const axes=[0,1,2].filter(i=>i!==axis),ts=face(id).filter(s=>s.pts.every(p=>Math.abs(p[axis]-plane)<1e-8));
   for(let i=0;i<17;i++)for(let j=0;j<11;j++){
    const p=[ar[0]+(ar[1]-ar[0])*(i+.37)/17,br[0]+(br[1]-br[0])*(j+.61)/11];
    const n=ts.filter(s=>{const [a,b,c]=s.pts.map(p=>axes.map(i=>p[i])),v=[cross(a,b,p),cross(b,c,p),cross(c,a,p)];return v.every(v=>v>1e-7)||v.every(v=>v< -1e-7)}).length;
    assert.equal(n,expected,'Zone 6 physical surface mismatch '+id);
   }
  };
  checkRect('face-3439833',1,pierFront,[x,X],[z,Z]);
  checkRect('face-3437215',1,Y,[x,X],[z,Z]);
  checkRect('face-3438536',0,X,[pierFront,Y],[z,head]);
  checkRect('face-3437199',2,Z,[x,X],[y,Y]);
  checkRect('face-3437056',1,y,[backX,x],[z,Z]);
  checkRect('face-3437072',0,x,[pierFront,cut],[z,lo]);
  checkRect('face-3437072',0,x,[pierFront,cut],[hi,Z]);
  checkRect('face-3437072',0,x,[cut,y],[z,Z]);
  checkRect('face-3437072',0,x,[pierFront,cut],[lo,hi],0);
  checkRect('face-3438159',2,head,[X,jambEnd],[pierFront,Y]);
  if(pierFront>front){
   checkRect('face-3437072',0,x,[front,pierFront],[z,lo],0);
   checkRect('face-3437072',0,x,[front,pierFront],[hi,Z],0);
   checkRect('small-cupboard-separator-exposed-end',0,x,[front,pierFront],[lo,hi]);
  }
  const depth=r.corridor_cupboard_depth_audit;
  assert.equal(depth.small.depth_mm,depth.owner_depth_mm);
  assert.equal(depth.large.depth_mm,depth.owner_depth_mm);
  for(const id of [3,5,9]){
   assert.ok(Math.abs(r.final_room_area_audit.find(q=>q.room_id===id).mesh_minus_plan_m2)<1e-6,'Zone 6 plan/mesh area mismatch');
   assert.equal(r.wall_floor_intersection_audit.find(q=>q.room_id===id).section_overlaps.length,0,'Zone 6 floor-wall overlap');
  }
  return {x,X,y,Y,front,pierFront,z,Z,head,lo,hi,cut,shelfY,backX,jambEnd};
 };
 const before=check(r,view.working),s=view.working.surfaces;
 assert.throws(()=>check(r,{...view.working,surfaces:s.filter(q=>q.entity_id!=='face-3439833')}),/Zone 6/);
 assert.throws(()=>check(r,{...view.working,surfaces:s.filter(q=>q.entity_id!=='face-3437215')}),/Zone 6/);
 const {x,front,pierFront,cut,lo,hi}=before,A=[x,pierFront,lo],B=[x,cut,lo],C=[x,cut,hi],D=[x,pierFront,hi];
 if(pierFront>front)assert.throws(()=>check(r,{...view.working,surfaces:s.filter(q=>q.entity_id!=='small-cupboard-separator-exposed-end')}),/Zone 6 physical surface mismatch/);
 assert.throws(()=>check(r,{...view.working,surfaces:[...s,...[[A,B,C],[A,C,D]].map(pts=>({entity_id:'face-3437072',pts}))]}),/Zone 6 physical surface mismatch/);
 const fixture=JSON.parse(read('apartment-db.json')),changed={};
 fixture.survey.living_main_zone_depth.value_mm+=20;
 win.HomeTwinWorking.openDatabase(changed,fixture);
 assert.deepEqual(check(fixture.records,changed.working),before,'Zone 6 depends on unverified wardrobe datum');

 // Photo-backed small cupboard leaves must replace, not duplicate, the archives.
 const verifySmallPhoto=(d,v)=>{
  const r=d.records,a=r.small_cupboard_photo_audit;
  assert.ok(a&&a.clear_depth_mm===595&&a.field_verified===false);
  assert.deepEqual(a.layouts.map(q=>q.fields.map(f=>f.slats)),[[33,34],[14]]);
  assert.ok(a.working_archive_upper_max_z_mm>a.working_ceiling_z_mm);
  assert.equal(a.layouts[1].z_mm[1],a.working_ceiling_z_mm);
  for(const [i,id] of a.replacement_ids.entries()){
   const o=v.photo_layer.objects.find(q=>q.id===id),archive=r.objects.find(q=>q.id===a.archive_ids[i]);
   assert.ok(o&&archive&&archive.current_model===false&&archive.render_suppressed_by===id&&d.meta.skip_asset_ids.includes(archive.id),'Zone 6 archive replacement not unique');
   assert.equal(o.hinge_side,'right');assert.equal(o.handle_side,'left');assert.equal(o.actual_dimensions_mm,null);
   assert.equal(o.parts.filter(p=>p[7]?.shape==='louver_slat').length,i?14:67);
   assert.equal(o.parts.filter(p=>p[7]?.shape==='tube_path').length,1);
   const fields=a.layouts[i].fields;
   for(const p of o.parts.filter(p=>p[7]?.shape==='louver_slat')){
    assert.ok(p[7].angle_deg<0&&p[1]>=a.closed_frame_plane_y_mm-1e-6&&p[1]+p[4]<=a.closed_inner_plane_y_mm+1e-6&&fields.some(f=>p[2]>=f.z_mm[0]-1e-6&&p[2]+p[5]<=f.z_mm[1]+1e-6),'Zone 6 blade outside physical field');
   }
  }
  assert.deepEqual(r.photo_objects.find(q=>q.id===a.replacement_ids[0]).plan_rings,r.objects.find(q=>q.id===58).outline);
  assert.ok(a.finished.every(q=>q.interior_triangles>0));
  return a;
 };
 if(db.survey.small_corridor_cupboard_photo){
  const photo=verifySmallPhoto(db,view);assert.deepEqual(verifySmallPhoto(fixture,changed),photo);
  const bad={...view,photo_layer:{...view.photo_layer,objects:view.photo_layer.objects.filter(q=>q.id!==photo.replacement_ids[1])}};
  assert.throws(()=>verifySmallPhoto(db,bad),/Zone 6 archive replacement/);
  console.log('Zone 6 photo facade: 81 physical louvers, both left handles, right hinges, ceiling cap, archive retention, depth and independent mutation PASS');
 }

 const verifySeparator=(d,v,requireMatch=true)=>{
  const s=d.survey.small_corridor_cupboard_photo,obs=s.separator_height_observation;
  if(!obs)return null;
  assert.equal(obs.id,'HT-Z6-C06-Q02-CD');assert.equal(obs.source_status,'owner_measured');
  const ids=['face-3438619','face-3438612'],observed=s.actual_dimensions_mm.separator_height,a=d.records.small_cupboard_photo_audit;
  assert.ok(Number.isFinite(observed)&&observed>0,'Zone 6 measured separator height');
  assert.deepEqual(obs.source_ids,ids);
  const planes=ids.map(id=>{
   const pts=v.working.surfaces.filter(q=>q.entity_id===id).flatMap(q=>q.pts);
   assert.ok(pts.length>0,'Zone 6 missing separator face '+id);
   const z=pts[0][2];assert.ok(pts.every(p=>Math.abs(p[2]-z)<1e-6),'Zone 6 nonplanar separator face '+id);
   assert.ok(pts.some(p=>Math.abs(p[1]-a.closed_frame_plane_y_mm)<1e-6),'Zone 6 separator does not reach facade');
   return z;
  });
  const actual=planes[1]-planes[0];assert.ok(actual>0);
  assert.deepEqual(a.separator_height.source_ids,ids);assert.equal(a.separator_height.observation_id,obs.id);
  assert.ok(Math.abs(a.separator_height.actual_mm-actual)<1e-6&&a.separator_height.observed_mm===observed&&Math.abs(a.separator_height.residual_mm-(actual-observed))<1e-6,'Zone 6 separator audit mismatch');
  if(requireMatch)assert.ok(Math.abs(actual-observed)<=d.meta.consistency_policy.linear_tolerance_mm,'Zone 6 separator height mismatch');
  return actual;
 };
 if(db.survey.small_corridor_cupboard_photo?.separator_height_observation){
  const actual=verifySeparator(db,view);assert.equal(verifySeparator(fixture,changed),actual);
  const bad={...view,working:{...view.working,surfaces:view.working.surfaces.filter(q=>q.entity_id!=='face-3438612')}};
  assert.throws(()=>verifySeparator(db,bad),/Zone 6 missing separator face/);
  const moved={...view,working:{...view.working,surfaces:view.working.surfaces.map(q=>q.entity_id==='face-3438612'?{...q,pts:q.pts.map(p=>[p[0],p[1],p[2]+2])}:q)}};
  assert.throws(()=>verifySeparator(db,moved),/Zone 6 separator audit mismatch/);
  const reload=JSON.parse(JSON.stringify(db)),reloaded={};win.HomeTwinWorking.openDatabase(reloaded,reload);
  assert.equal(verifySeparator(reload,reloaded),actual);
  const differentDb=JSON.parse(read('apartment-db.json')),different={};
  differentDb.survey.small_corridor_cupboard_photo.actual_dimensions_mm.separator_height+=2;
  win.HomeTwinWorking.openDatabase(different,differentDb);
  assert.equal(verifySeparator(differentDb,different,false),actual);
  assert.throws(()=>verifySeparator(differentDb,different),/Zone 6 separator height mismatch/);
  console.log('HT-Z6-C06-Q02-CD measured separator matches actual facade faces; mutation, negative fixtures and reopen PASS');
 }

 const verifyGreenWallSpan=(d,v)=>{
  const o=d.survey.small_corridor_cupboard_photo?.green_wall_corner_to_casing_observation;if(!o)return null;
  const r=d.records,a=r.small_cupboard_green_wall_span_audit;
  assert.equal(a.observation_id,o.id);assert.equal(o.source_status,'owner_measured');
  assert.equal(a.physical_endpoint_verified,false);assert.equal(a.concealed_assembly_verified,false);
  const floor=r.floors.find(q=>q.id===a.source_ids[0]),x=Math.min(...floor.rings.flat().map(p=>p[0])),y=Math.min(...floor.rings.flat().map(p=>p[1]));
  const pts=id=>v.working.surfaces.filter(q=>q.entity_id===id).flatMap(q=>q.pts),green=pts(a.source_ids[1]),trim=pts(a.source_ids[2]);
  assert.ok(green.some(p=>Math.abs(p[0]-x)<.001&&Math.abs(p[1]-y)<.001),'Zone 6 missing green wall corner');assert.ok(trim.length,'Zone 6 missing room-facing casing candidate');
  const X=Math.min(...trim.map(p=>p[0])),Y=Math.max(...trim.map(p=>p[1]));
  assert.ok(Math.abs(a.projected_candidate_mm-(X-x))<.001&&Math.abs(a.normal_separation_mm-(y-Y))<.001,'Zone 6 green wall span audit mismatch');
  assert.ok(a.plan_matches_mesh);assert.equal(a.observed_mm,d.survey.small_corridor_cupboard_photo.actual_dimensions_mm.green_wall_corner_to_casing);
  return a;
 };
 if(db.survey.small_corridor_cupboard_photo?.green_wall_corner_to_casing_observation){
  const a=verifyGreenWallSpan(db,view);assert.deepEqual(verifyGreenWallSpan(fixture,changed),a);
  const bad={...view,working:{...view.working,surfaces:view.working.surfaces.filter(q=>q.entity_id!==a.source_ids[2])}};
  assert.throws(()=>verifyGreenWallSpan(db,bad),/Zone 6 missing room-facing casing candidate/);
  const shifted={...view,working:{...view.working,surfaces:view.working.surfaces.map(q=>q.entity_id===a.source_ids[2]?{...q,pts:q.pts.map(p=>[p[0]+2,p[1],p[2]])}:q)}};
  assert.throws(()=>verifyGreenWallSpan(db,shifted),/Zone 6 green wall span audit mismatch/);
  console.log('HT-Z6-C06-Q02-632: projected physical candidate, plane separation, negative fixtures and independent mutation PASS; not acceptance');
 }

 console.log('Zone 6: 1870 multi-height samples including retained recess and door header, three negative fixtures and independent depth mutation passed');
}

{
 // Zone 1: the source balcony skin and the derived right wall share one
 // external physical surface, not two coincident polygons.
 const check=(r,w)=>{
  const n=r.living_corner_junction_audit.north;
  const x=n.shared_x_mm,y=n.balcony_return_end_y_mm,Y=n.facade_end_y_mm;
  const source=w.surfaces.filter(s=>s.entity_id==='face-3434656');
  const coords=source.flatMap(s=>s.pts),range=i=>[Math.min(...coords.map(p=>p[i])),Math.max(...coords.map(p=>p[i]))];
  const bx=range(0)[0],[by,bY]=range(1),[z,Z]=range(2);
  assert.ok(source.length&&bx>x&&bY===y&&Y>y&&Z>z,'Zone 1 source return absent');
  const far=w.architectural_plan.wall_sections.find(q=>q.id==='wall-living-right-far'),farY=Math.max(...far.rings.flat().map(p=>p[1]));
  const tri=(p,t)=>{const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);const a=t.map(v=>[v[1],v[2]]),ds=[cross(a[0],a[1],p),cross(a[1],a[2],p),cross(a[2],a[0],p)];return ds.every(v=>v>1e-7)||ds.every(v=>v< -1e-7);};
  const count=(ss,X,p)=>ss.filter(s=>s.pts.every(v=>Math.abs(v[0]-X)<1e-8)&&tri(p,s.pts)).length;
  const skins=w.surfaces.filter(s=>['wall-living-right-far','face-3434656'].includes(s.entity_id));
  for(let i=0;i<17;i++)for(let j=0;j<11;j++)assert.equal(count(skins,bx,[by+(farY-by)*(i+.37)/17,z+(Z-z)*(j+.61)/11]),1,'Zone 1 balcony skin duplicate or missing');
  const end=w.surfaces.filter(s=>s.entity_id==='living-north-facade-exposed-end'),pts=end.flatMap(s=>s.pts),top=Math.max(...pts.map(p=>p[2]));
  assert.ok(end.length&&top>=Z,'Zone 1 exposed facade end absent');
  for(let i=0;i<9;i++)for(let j=0;j<11;j++)assert.equal(count(end,x,[y+(Y-y)*(i+.37)/9,z+(top-z)*(j+.61)/11]),1,'Zone 1 exposed facade end duplicate or missing');
  for(const id of [5,8]){
   const area=r.final_room_area_audit.find(q=>q.room_id===id);
   assert.ok(Math.abs(area.mesh_minus_plan_m2)<1e-6,'Zone 1 floor area mismatch '+id);
   assert.equal(r.wall_floor_intersection_audit.find(q=>q.room_id===id).section_overlaps.length,0,'Zone 1 floor-wall overlap '+id);
  }
  return {x,bx,by,farY,z,Z,top};
 };
 const before=check(r,view.working),s=view.working.surfaces,source=s.filter(q=>q.entity_id==='face-3434656');
 assert.throws(()=>check(r,{...view.working,surfaces:[...s,...source]}),/Zone 1 balcony skin duplicate or missing/);
 assert.throws(()=>check(r,{...view.working,surfaces:s.filter(q=>q.entity_id!=='face-3434656')}),/Zone 1 source return absent/);
 assert.throws(()=>check(r,{...view.working,surfaces:s.filter(q=>q.entity_id!=='living-north-facade-exposed-end')}),/Zone 1 exposed facade end absent/);
 const fixture=JSON.parse(read('apartment-db.json')),changed={};
 fixture.survey.living_main_zone_depth.value_mm+=20;
 win.HomeTwinWorking.openDatabase(changed,fixture);
 assert.deepEqual(check(fixture.records,changed.working),before,'Zone 1 unexpectedly depends on provisional wardrobe datum');
 console.log('Zone 1: 187 balcony skin samples, 99 exposed end samples, floor area and three negative fixtures passed');
}

{
 // Zone 7: verify the room-facing return at multiple heights, not merely its 2D cut.
 const check=(records,working)=>{
  const surfaces=working.surfaces,face=id=>surfaces.filter(s=>s.entity_id===id),pts=id=>face(id).flatMap(s=>s.pts);
  const x=Math.min(...pts('face-3438717').map(p=>p[0]));
  const ret=pts('face-3437215').filter(p=>Math.abs(p[0]-x)<1e-6);
  const start=Math.min(...ret.map(p=>p[1])),end=Math.min(...pts('face-3438717').map(p=>p[1]));
  const z=Math.min(...pts('face-3438717').map(p=>p[2])),top=Math.max(...ret.map(p=>p[2]));
  const floor=records.floors.find(q=>q.id===records.rooms.find(q=>q.id===5).geometry.floor_id);
  const contains=(p,t)=>{const [a,b,c]=t.map(q=>[q[1],q[2]]);
   const cross=(u,v,w)=>(v[0]-u[0])*(w[1]-u[1])-(v[1]-u[1])*(w[0]-u[0]);
   const d=[cross(a,b,p),cross(b,c,p),cross(c,a,p)];return d.every(k=>k>=-1e-6)||d.every(k=>k<=1e-6);};
  const planar=['face-3438770','face-3438678','face-3438686','face-3438717'].flatMap(face).filter(s=>s.pts.every(p=>Math.abs(p[0]-x)<1e-6));
  const intruding=surfaces.filter(s=>s.entity_id.startsWith('face-')&&s.pts.length===3&&s.pts.every(p=>p[0]>x+1e-5&&p[0]<=x+60+1e-5)&&Math.max(...s.pts.map(p=>p[0]))-Math.min(...s.pts.map(p=>p[0]))<1e-6&&Math.max(...s.pts.map(p=>p[2]))-Math.min(...s.pts.map(p=>p[2]))>1);
  const inside=(p,ring)=>{let hit=false;for(let i=0,k=ring.length-1;i<ring.length;k=i++){const a=ring[i],b=ring[k];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
  assert.ok(Number.isFinite(start)&&end>start&&top>z,'Zone 7 physical reference is missing');
  let samples=0;
  for(let i=1;i<30;i++){
   const y=start+(end-start)*i/30;
   assert.ok(inside([x+10,y],floor.rings[0])&&!inside([x-10,y],floor.rings[0]),'Zone 7 clear floor disagrees with reference wall');
   for(let j=1;j<12;j++){
    const height=z+(top-z)*j/12;
    assert.ok(planar.some(s=>contains([y,height],s.pts)),'Zone 7 missing room-facing wall at '+y+' / '+height);
    assert.ok(!intruding.some(s=>contains([y,height],s.pts)),'Zone 7 residual protruding vertical surface at '+y+' / '+height);
    samples++;
   }
  }
  const recess=face('face-3438770').filter(s=>s.pts.every(p=>Math.abs(p[0]-(x+60))<1e-6&&p[1]<start-1e-6));
  assert.ok(recess.length>0&&recess.some(s=>Math.max(...s.pts.map(p=>p[2]))<2000)&&recess.some(s=>Math.min(...s.pts.map(p=>p[2]))>2000),'Zone 7 correction removed the existing split-height return');
  // Same physical face intervals must have equal finish and consistent
  // room-facing normals, with identical seam vertices at shared heights.
  const ids=['face-3438770','face-3438678','face-3438686','face-3438717'];
  const ref=records.architecture.find(q=>q.id===ids[3]).color;
  const spans=ids.map(id=>{
   const ss=planar.filter(s=>s.entity_id===id);
   assert.ok(ss.length,'Missing living corner skin '+id);
   for(const s of ss){
    const [a,b,c]=s.pts;
    assert.ok((b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1])>0,'Reversed living corner normal '+id);
    assert.deepEqual(s.color,ref,'Wrong room-side finish '+id);
   }
   const ps=ss.flatMap(s=>s.pts),lo=Math.min(...ps.map(p=>p[1])),hi=Math.max(...ps.map(p=>p[1])),z0=Math.min(...ps.map(p=>p[2])),z1=Math.max(...ps.map(p=>p[2]));
   const A=ss.reduce((sum,s)=>{const [a,b,c]=s.pts;return sum+((b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]))/2;},0);
   assert.ok(Math.abs(A-(hi-lo)*(z1-z0))<1e-6,'Living corner skin missing or double area '+id);
   return {lo,hi,z0,z1,ps};
  });
  for(let i=1;i<spans.length;i++){
   const a=spans[i-1],b=spans[i],low=Math.max(a.z0,b.z0),high=Math.min(a.z1,b.z1);
   assert.ok(Math.abs(a.hi-b.lo)<1e-8,'Living corner gap');
   const levels=(v,y)=>[...new Set(v.ps.filter(p=>Math.abs(p[1]-y)<1e-8&&p[2]>=low&&p[2]<=high).map(p=>p[2]))].sort((a,b)=>a-b);
   assert.deepEqual(levels(a,a.hi),levels(b,b.lo),'Mismatched shared wall edge vertices');
  }
  const oldFace=records.architecture.find(q=>q.id===ids[0]);
  // C06's newly supplied photos identify the interior cupboard lining on the
  // shared archival face. Preserve the C07 assertion everywhere outside that
  // independently bounded interior; require the observed dark finish inside.
  const rear=records.architecture.find(q=>q.id==='face-3437056'),rearPts=rear.triangles.flat(),minX=Math.min(...rearPts.map(p=>p[0])),maxX=Math.max(...rearPts.map(p=>p[0])),rearY=rearPts[0][1],front=records.living_entrance_front_audit.front_y_mm;
  const dark=records.architecture.find(q=>q.id==='entry-cupboard-lining-rear').color;
  const photo=records.small_cupboard_photo_audit?.source_id==='HT-Z6-C06-PHOTO-01';
  const finishRecess=surfaces.filter(s=>s.entity_id===ids[0]&&s.pts.some(p=>p[1]<start-1e-6));
  const insideCupboard=s=>s.pts.every(p=>p[0]>=minX-.001&&p[0]<=maxX+.001&&p[1]>=front-.001&&p[1]<=rearY+.001);
  assert.ok(finishRecess.some(insideCupboard),'Zone 7/C06 cupboard finish boundary not tested');
  const contact=oldFace.living_height_internal_contact;
  if(contact){
   // The former outside-cupboard sample is now a buried archive contact.
   // Require its unchanged provenance, exclusion from the active mesh,
   // AND test the adjacent actual room-facing perpendicular finish.
   assert.equal(contact.triangle_indices.length,2);
   assert.equal(contact.field_verified,false);
   const archive=contact.triangle_indices.map(i=>oldFace.triangles[i]);
   for(const i of contact.triangle_indices)assert.deepEqual(oldFace.triangle_colors[i],oldFace.color,'Archive contact finish changed');
   assert.ok(archive.every(t=>!insideCupboard({pts:t})),'Buried contact is not cupboard lining');
   const keys=new Set(archive.map(t=>JSON.stringify(t)));
   assert.ok(!finishRecess.some(s=>keys.has(JSON.stringify(s.pts))),'Buried contact exposed');
   assert.ok(finishRecess.every(insideCupboard),'Unexpected outside-cupboard recess surface');
   const adjacent=records.architecture.find(q=>q.id==='face-3437215');
   const adjacentSkin=face(adjacent.id).filter(s=>s.pts.every(p=>Math.abs(p[1]-start)<1e-8)&&s.pts.some(p=>Math.abs(p[0]-x)<1e-8));
   assert.ok(adjacentSkin.length>=2,'Adjacent room-side finish boundary not tested');
   for(const s of adjacentSkin)assert.deepEqual(s.color,adjacent.color,'Unrelated corridor/recess finish changed');
  }else assert.ok(finishRecess.some(s=>!insideCupboard(s)),'Zone 7/C06 finish boundary not tested');
  for(const s of finishRecess)assert.deepEqual(s.color,photo&&insideCupboard(s)?dark:oldFace.color,'Unrelated corridor/recess finish changed');
  const e=records.elevations.find(q=>q.id==='living-left-wall').geometry,width=Math.max(...floor.rings.flat().map(p=>p[1]))-start;
  assert.ok(Math.abs(e.width-width)<1e-8&&Math.abs(e.rings[0][0][1][0]-width)<1e-8,'Living left elevation omits physical return');
  assert.deepEqual(e.faces,[3438770,3438678,3438686,3438717]);
  return {x,start,end,z,top,samples,width};
 };
 const before=check(r,view.working),fixture=JSON.parse(read('apartment-db.json')),changed={};
 fixture.survey.living_main_zone_depth.value_mm+=20;
 win.HomeTwinWorking.openDatabase(changed,fixture);
 assert.deepEqual(check(fixture.records,changed.working),before,'Zone 7 unexpectedly depends on provisional wardrobe length datum');
 assert.throws(()=>check(r,{...view.working,surfaces:view.working.surfaces.filter(s=>s.entity_id!=='face-3438678')}),/Zone 7 missing room-facing wall/);
 const displaced=view.working.surfaces.filter(s=>s.entity_id==='face-3438678').map(s=>({...s,pts:s.pts.map(p=>[p[0]+60,p[1],p[2]])}));
 assert.throws(()=>check(r,{...view.working,surfaces:[...view.working.surfaces,...displaced]}),/Zone 7 residual protruding vertical surface/);
 const recolor=view.working.surfaces.map(s=>s.entity_id==='face-3438770'&&s.pts.every(p=>Math.abs(p[0]-before.x)<1e-8)?{...s,color:[229,230,224,255]}:s);
 assert.throws(()=>check(r,{...view.working,surfaces:recolor}),/Wrong room-side finish/);
 const reverse=view.working.surfaces.map(s=>s.entity_id==='face-3438678'?{...s,pts:[s.pts[0],s.pts[2],s.pts[1]]}:s);
 assert.throws(()=>check(r,{...view.working,surfaces:reverse}),/Reversed living corner normal/);
 if(db.survey.small_corridor_cupboard_photo){
  const rear=r.architecture.find(q=>q.id==='face-3437056'),rearPts=rear.triangles.flat(),minX=Math.min(...rearPts.map(p=>p[0])),maxX=Math.max(...rearPts.map(p=>p[0])),rearY=rearPts[0][1],front=r.living_entrance_front_audit.front_y_mm;
  const inside=s=>s.pts.every(p=>p[0]>=minX-.001&&p[0]<=maxX+.001&&p[1]>=front-.001&&p[1]<=rearY+.001);
  const oldFace=r.architecture.find(q=>q.id==='face-3438770'),dark=r.architecture.find(q=>q.id==='entry-cupboard-lining-rear').color;
  const restoreWhite=view.working.surfaces.map(s=>s.entity_id===oldFace.id&&inside(s)?{...s,color:oldFace.color}:s);
  assert.throws(()=>check(r,{...view.working,surfaces:restoreWhite}),/Unrelated corridor\/recess finish changed/);
  const contact=oldFace.living_height_internal_contact;
  const spreadDark=view.working.surfaces.map(s=>(contact?s.entity_id==='face-3437215'&&s.pts.every(p=>Math.abs(p[1]-before.start)<1e-8)&&s.pts.some(p=>Math.abs(p[0]-before.x)<1e-8):s.entity_id===oldFace.id&&s.pts.some(p=>p[1]<before.start-1e-6)&&!inside(s))?{...s,color:dark}:s);
  assert.throws(()=>check(r,{...view.working,surfaces:spreadDark}),/Unrelated corridor\/recess finish changed/);
  if(contact){
   const leaked=contact.triangle_indices.map(i=>({entity_id:oldFace.id,pts:oldFace.triangles[i],color:oldFace.triangle_colors[i],kind:oldFace.kind}));
   assert.throws(()=>check(r,{...view.working,surfaces:[...view.working.surfaces,...leaked]}),/Buried contact exposed/);
  }
 }
 console.log('Zone 7: continuous finish, consistent normals, shared edge vertices and full left elevation verified');
 console.log('Zone 7: 319 height/length samples, no protruding vertical surface, clear floor and separate recess preserved; independent depth mutation and two negative fixtures passed');
}

{
 // Check the external boundary using rays at 11 heights on both sides
 // of each source contact. Reopening must not mutate the primary fixture.
 const check=(r,w)=>{
  const ids=['face-3438668','face-3439083','face-3439089','face-3439077'],audit=r.living_corner_contact_audit;
  assert.ok(audit,'Missing internal wall contact classification');
  assert.deepEqual(audit.contacts.map(q=>q.id),ids);
  assert.equal(audit.hidden_closure_verified,false);
  const x=r.living_straight_corner_audit.new_inside_x_mm;
  const surfaces=w.surfaces.filter(s=>['architecture','wall','reveal'].includes(s.kind));
  const hits=(y,z)=>{
   const xs=[];
   for(const s of surfaces){const [a,b,c]=s.pts,dy=b[1]-a[1],dz=b[2]-a[2],ey=c[1]-a[1],ez=c[2]-a[2],det=dy*ez-dz*ey;if(Math.abs(det)<1e-10)continue;
    const u=((y-a[1])*ez-(z-a[2])*ey)/det,v=(dy*(z-a[2])-dz*(y-a[1]))/det;
    if(u< -1e-8||v< -1e-8||u+v>1+1e-8)continue;
    xs.push({x:a[0]+u*(b[0]-a[0])+v*(c[0]-a[0]),id:s.entity_id});
   }return xs;
  };
  for(const [i,id] of ids.entries()){
   const f=r.architecture.find(q=>q.id===id),p=f.triangles.flat(),range=j=>[Math.min(...p.map(q=>q[j])),Math.max(...p.map(q=>q[j]))];
   assert.equal(f.triangles.length,[2,1,1,1][i],'Archive contact lost '+id);
   assert.equal(f.boundary_role,'internal_wall_contact');
   assert.ok(!w.surfaces.some(s=>s.entity_id===id),'Internal contact leaked into exposed mesh '+id);
   const [a,A]=range(0),[y,Y]=range(1),[z,Z]=range(2);
   assert.equal(A,x);
   const opposite=i===0?['face-3438705','wall-bathroom-corridor-shaft']:['wall-bathroom-corridor-shaft','working-face-15'];
   const exterior=i===0?['face-3438678','face-3438686']:['face-3438686','face-3438717'];
   for(const [j,Y0] of [y-.02,Y+.02].entries())for(let k=1;k<12;k++){
    const Z0=z+(Z-z)*k/12,h=hits(Y0,Z0);
    assert.ok(h.some(q=>q.id===opposite[j]&&q.x<=a+1e-7),'Missing opposing physical skin '+id);
    assert.ok(h.some(q=>q.id===exterior[j]&&Math.abs(q.x-x)<1e-7),'Missing exterior physical skin '+id);
   }
  }
  return audit;
 };
 const before=check(r,view.working),reopened={},reopenFixture=JSON.parse(read('apartment-db.json'));
 win.HomeTwinWorking.openDatabase(reopened,reopenFixture);win.HomeTwinWorking.openDatabase(reopened,reopenFixture);
 assert.deepEqual(check(reopenFixture.records,reopened.working),before);
 const fixture=JSON.parse(read('apartment-db.json')),changed={};fixture.survey.living_main_zone_depth.value_mm+=20;win.HomeTwinWorking.openDatabase(changed,fixture);
 assert.deepEqual(check(fixture.records,changed.working),before);
 const q=r.architecture.find(q=>q.id==='face-3438668');
 assert.throws(()=>check(r,{...view.working,surfaces:[...view.working.surfaces,...q.triangles.map(pts=>({pts,entity_id:q.id,kind:q.kind,color:q.color}))]}),/Internal contact leaked/);
 assert.throws(()=>check(r,{...view.working,surfaces:view.working.surfaces.filter(s=>s.entity_id!=='face-3438705')}),/Missing opposing physical skin/);
 console.log('Zone 7: 88 opposing/exterior ray pairs, five internal source facets retained, no exposed contact, mutation/reopen and two negative tests passed');
}

{
 // The perpendicular corner must not have a T-junction at an existing
 // height: compare actual boundary segments, not just bounding boxes.
 const check=(r,w)=>{
  const c=r.living_straight_corner_audit,x=c.new_inside_x_mm,y=c.range_y_mm[0],ids=['face-3437215','face-3438770'];
  const on=p=>Math.abs(p[0]-x)<1e-8&&Math.abs(p[1]-y)<1e-8;
  const sets=ids.map(id=>w.surfaces.filter(s=>s.entity_id===id).flatMap(s=>s.pts.flatMap((a,k)=>{const b=s.pts[(k+1)%s.pts.length];return on(a)&&on(b)?[[Math.min(a[2],b[2]),Math.max(a[2],b[2])]]:[];})).sort((a,b)=>a[0]-b[0]));
  const source=r.architecture.find(q=>q.id===ids[0]).triangles.flat().filter(on);
  const lo=Math.min(...source.map(p=>p[2])),top=Math.max(...source.map(p=>p[2]));
  const levels=r.living_corner_edge_audit.levels_mm.filter(z=>z>=lo&&z<=top);
  const expected=levels.slice(1).map((z,i)=>[levels[i],z]);
  assert.deepEqual(sets[0],expected,'Perpendicular corner edge T-junction');
  assert.deepEqual(sets[1].filter(q=>q[0]>=lo&&q[1]<=top),expected,'Perpendicular corner edge T-junction');
  return sets;
 };
 const before=check(r,view.working),fresh=JSON.parse(read('apartment-db.json')),v={};
 fresh.survey.living_main_zone_depth.value_mm+=20;win.HomeTwinWorking.openDatabase(v,fresh);assert.deepEqual(check(fresh.records,v.working),before);
 win.HomeTwinWorking.openDatabase(v,fresh);assert.deepEqual(check(fresh.records,v.working),before);
 const id='face-3437215',ss=view.working.surfaces.filter(q=>q.entity_id===id),x=r.living_straight_corner_audit.new_inside_x_mm,y=r.living_straight_corner_audit.range_y_mm[0];
 const corner=ss.filter(s=>s.pts.filter(p=>p[0]===x&&p[1]===y).length===2);
 assert.ok(corner.length>1);
 assert.throws(()=>check(r,{...view.working,surfaces:view.working.surfaces.filter(s=>s!==corner[0])}),/Perpendicular corner edge T-junction/);
 const sourceFace=r.architecture.find(q=>q.id==='face-3438770'),contact=sourceFace.living_height_internal_contact;
 if(db.survey.uniform_finished_ceiling&&r.living_ceiling_owner_audit.finished_ceiling_z_mm>r.living_ceiling_owner_audit.archive_plane_z_mm+3){
  assert.equal(contact.triangle_indices.length,2);
  assert.equal(contact.section_probes,38);assert.equal(contact.field_verified,false);
  const old=contact.triangle_indices.map(i=>sourceFace.triangles[i]);
  assert.throws(()=>check(r,{...view.working,surfaces:[...view.working.surfaces,...old.map(pts=>({pts,entity_id:sourceFace.id}))]}),/Perpendicular corner edge T-junction/);
 }
 console.log('Zone 7: conforming shared perpendicular edge, area unchanged; mutation/reopen and missing-edge negative fixture passed');
}

{
 // The two physical side skins must meet the existing front cap at the plan cut.
 const check=(records,working)=>{
  const a=records.living_wardrobe_geometry_audit.entry_cupboard,front=a.working_closed_frame_plane_y_mm;
  const close=(x,y)=>{if(Math.abs(x-y)>1e-7)throw Error('Cupboard front return gap: '+x+' / '+y);};
  for(const [wall,cap,ids,side] of [['wall-section-3','entry-cupboard-left-front-return',['face-3439820','face-3438566'],1],['wall-section-13','face-3437240',['face-3439793','face-3438572','face-3438596'],0]]){
   const c=records.architecture.find(q=>q.id===cap),s=working.architectural_plan.wall_sections.find(q=>q.id===wall);
   const edge=arr=>Math[side?'max':'min'](...arr.map(p=>p[0]));
   const x=edge(c.triangles.flat());
   close(edge(s.rings.flat()),x);
   for(const id of ids){
    const pts=working.surfaces.filter(q=>q.entity_id===id).flatMap(q=>q.pts);
    if(!pts.length)throw Error('Missing cupboard side '+id);
    close(Math.min(...pts.map(p=>p[1])),front);close(Math.min(...pts.map(p=>p[0])),x);
   }
  }
  close(a.working_rear_finished_plane_y_mm-a.working_inner_door_plane_y_mm,595);
  close(records.living_measured_depth_audit.calculated_mm,records.living_measured_depth_audit.observed_mm);
 };
 check(r,view.working);
 const fixture=JSON.parse(read('apartment-db.json')),changed={};
 fixture.survey.living_main_zone_depth.value_mm+=20;
 win.HomeTwinWorking.openDatabase(changed,fixture);
 check(fixture.records,changed.working);
}

console.log('Cupboard front return skins meet their physical caps and plan sections');

{
 // Independent integration of the final projected ceiling and recessed aperture.
 const projected=ts=>ts.reduce((n,[a,b,c])=>n+Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2e6,0);
 const close=(a,b)=>{if(!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a-b)>1e-8)throw Error('Final ceiling projection differs: '+a+' / '+b);};
 const check=(records,working,diameter)=>{
  const q=records.final_room_area_audit.find(x=>x.room_id===5),ceiling=records.architecture.find(x=>x.id==='ceiling-room-5'),recess=records.architecture.find(x=>x.id==='living-ceiling-power-opening-recess');
  const N=recess.triangles.length+2,expected=N*(diameter/2)**2*Math.sin(2*Math.PI/N)/2e6;
  const physical=projected(working.surfaces.filter(x=>x.entity_id===ceiling.id).map(x=>x.pts));
  close(ceiling.openings[0].diameter_mm,diameter);close(projected(recess.triangles),expected);
  close(q.ceiling_mesh_m2,projected(ceiling.triangles));close(q.ceiling_mesh_m2,physical);
  close(q.ceiling_openings_m2,expected);close(q.ceiling_minus_plan_m2,-expected);
  close(q.ceiling_gross_projected_m2,q.plan_m2);close(q.ceiling_gross_minus_plan_m2,0);
  close(records.living_wardrobe_geometry_audit.area_checks.living_ceiling_3d_m2,physical);
  return q;
 };
 const original=check(r,view.working,db.survey.living_lighting.existing_power_opening.diameter_mm);
 const changed=JSON.parse(read('apartment-db.json')),changedView={};
 changed.survey.living_lighting.existing_power_opening.diameter_mm+=20;
 const source=JSON.stringify(changed);
 win.HomeTwinWorking.openDatabase(changedView,changed);
 const next=check(changed.records,changedView.working,changed.survey.living_lighting.existing_power_opening.diameter_mm);
 close(original.plan_m2,next.plan_m2);
 if(!(next.ceiling_mesh_m2<original.ceiling_mesh_m2))throw Error('Power opening mutation must reduce net ceiling area');
 const fresh=JSON.parse(source),freshView={};
 win.HomeTwinWorking.openDatabase(freshView,fresh);
 check(fresh.records,freshView.working,fresh.survey.living_lighting.existing_power_opening.diameter_mm);
}
console.log('Final net/gross ceiling areas match rendered mesh, aperture and recess; mutation and source reload passed');
assert.equal(p.source,'canonical_runtime_geometry');
assert.equal(p.wall_sections.length,r.walls.length+r.uncertain_walls.length);
assert.equal(p.openings.length,r.windows.length+8);
assert.equal(p.balcony_doors.length,1);
assert.equal(p.balcony_doors[0].source_object_id,2);
const handrail=p.overhead_edges.find(edge=>edge.kind==='balcony_handrail');
assert.ok(handrail,'The balcony railing above the section plane must appear as an overhead edge');
assert.ok(!p.wall_sections.some(w=>w.id===handrail.entity_id),'The railing must not fill the balcony opening as a wall');
const railingMesh=view.working.surfaces.filter(f=>f.entity_id===handrail.entity_id).flatMap(f=>f.pts);
assert.ok(railingMesh.length&&railingMesh.every(v=>v[2]>p.cut_height_mm),'The projection must come from the handrail above the cut');
const xs=railingMesh.map(v=>v[0]),ys=railingMesh.map(v=>v[1]);
const centerY=(Math.min(...ys)+Math.max(...ys))/2;
assert.deepEqual([handrail.a,handrail.b],[[Math.min(...xs),centerY],[Math.max(...xs),centerY]]);

assert.equal(new Set(p.room_dimensions.map(d=>d.room_id)).size,r.rooms.length);
assert.ok(p.room_dimensions.length>=r.rooms.length*2);
assert.equal(p.room_dimensions.filter(d=>d.room_id===4).length,3);
const kitchen=r.kitchen_east_wall_audit;assert.ok(kitchen&&kitchen.section_thickness_mm>0);
 // Independent source-coordinate regression: the inferred wall must not use
 // rounded coordinates or claim an unverified lower opening is measured.
 {
  const section=r.uncertain_walls.find(q=>q.source_face===3435731);
  const pts=id=>r.architecture.find(q=>q.id===id).triangles.flat();
  const ext=(p,j)=>[Math.min(...p.map(v=>v[j])),Math.max(...p.map(v=>v[j]))];
  const cap=pts('face-3435731'),[x,X]=ext(cap,0),[y,Y]=ext(cap,1);
  const gapLo=ext(pts('face-3440211'),1)[1],gapHi=ext(pts('face-3439559'),1)[0];
  const expected=[[x,gapLo],[x,y],[X,y],[X,Y],[x,Y],[x,gapHi],[x,gapLo]];
  assert.deepEqual(section.rings,[expected],'Inferred cap section lost exact source coordinates');
  assert.equal(section.field_verified,false);
  assert.deepEqual(p.wall_sections.find(q=>q.id===section.id).rings,[expected]);
  const floor=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===7).geometry.floor_id);
  assert.equal(Math.max(...floor.rings.flat().map(v=>v[0])),x,'Shared kitchen wall and floor planes diverge');
  assert.ok(!r.wall_floor_intersection_audit.find(q=>q.room_id===7).section_overlaps.some(q=>q.wall_id===section.id),'Rounded inferred wall penetrates kitchen floor');
 }

// The kitchen-facing edges of both southern wall sections must coincide
// with the source finished surface, not its rounded archive transcription.
{
 const floor=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===7).geometry.floor_id);
 const y=Math.min(...floor.rings.flat().map(v=>v[1]));
 for(const id of ['face-3440198','face-3440192','face-3440259']){
  assert.ok(r.architecture.find(q=>q.id===id).triangles.flat().every(v=>v[1]===y),'Kitchen south 3D face diverges '+id);
 }
 for(const id of ['wall-section-2','wall-section-15']){
  const section=p.wall_sections.find(q=>q.id===id),edge=section.rings.flat().filter(v=>Math.abs(v[1]-y)<.01);
  assert.ok(edge.length>=2&&edge.every(v=>v[1]===y),'Rounded kitchen south section '+id);
  assert.ok(!r.wall_floor_intersection_audit.find(q=>q.room_id===7).section_overlaps.some(q=>q.wall_id===id),'Kitchen south wall penetrates floor '+id);
 }
}
// The east end of the balcony partition shares exact existing source nodes.
{
 const pts=id=>r.architecture.find(q=>q.id===id).triangles.flat();
 const near=pts('face-3440219'),south=pts('face-3439348');
 const x=Math.max(...south.map(v=>v[0])),y=near[0][1],Y=south[0][1];
 const section=p.wall_sections.find(q=>q.id==='wall-section-18');
 assert.equal(Math.max(...section.rings.flat().map(v=>v[0])),x);
 assert.equal(Math.min(...section.rings.flat().map(v=>v[1])),y);
 assert.ok(!p.wall_boundary.some(e=>[e.a,e.b].every(v=>Math.abs(v[0]-x)<.01)&&Math.min(e.a[1],e.b[1])>=y-.001&&Math.max(e.a[1],e.b[1])<=Y+.001&&Math.abs(e.a[1]-e.b[1])>.001),'False slit at balcony east partition junction');
 assert.equal(r.walls.find(q=>q.id===section.id).field_verified,false);
}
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

const degrees=new Map();
for(const e of p.wall_boundary)for(const v of [e.a,e.b]){const k=v.map(x=>Math.round(x*100)).join(',');degrees.set(k,(degrees.get(k)||0)+1);}
assert.ok([...degrees.values()].every(n=>n%2===0),'Open wall boundary after canonical union');
for(const id of ['derived-wall-cut-office-living','derived-wall-cut-bedroom-entry-pier'])assert.ok(p.wall_sections.some(w=>w.id===id),'Missing derived section of existing wall '+id);
const fixture=JSON.parse(read('apartment-db.json')),fview={};
fixture.records.rooms.find(q=>q.id===4).measurement.exterior_wall_defaults.external_reveal_mm+=10;
win.HomeTwinWorking.openDatabase(fview,fixture);
const old=p.wall_sections.find(w=>w.id==='office-envelope-left-pier-0'),changed=fview.working.architectural_plan.wall_sections.find(w=>w.id===old.id);
const minX=w=>Math.min(...w.rings.flat().map(v=>v[0]));
assert.ok(Math.abs(minX(old)-minX(changed)-10)<.01,'Changing canonical section must move the plan');
const mesh=fview.working.surfaces.filter(a=>a.entity_id==='office-envelope-left-pier-0').flatMap(a=>a.pts);
assert.ok(Math.abs(Math.min(...mesh.map(v=>v[0]))-minX(changed))<.01,'Changing canonical section must move 3D by the same amount');
console.log('Closed wall outlines and measured-section mutation verified in plan and 3D');

// Regression: the north facade junction is part of the same cut and 3D geometry.
const north=r.north_facade_junction_audit;
assert.ok(north&&north.width_mm>0);
const joint=p.wall_sections.find(w=>w.id===north.id);
assert.ok(joint&&view.working.surfaces.some(s=>s.entity_id===north.id));
for(const [a,b] of [[joint.rings[0][0],joint.rings[0][3]],[joint.rings[0][1],joint.rings[0][2]]]){
 assert.ok(!p.wall_boundary.some(e=>Math.abs(e.a[0]-a[0])<.001&&Math.abs(e.b[0]-a[0])<.001&&Math.min(e.a[1],e.b[1])>=Math.min(a[1],b[1])-.001&&Math.max(e.a[1],e.b[1])<=Math.max(a[1],b[1])+.001),'False seam inside facade junction');
}
assert.ok(p.room_dimensions.filter(d=>d.room_id===3).every(d=>d.overview_eligible===false||d.id==='corridor-measured-cross-section'),'Do not display a corridor bounding envelope as clear width');
assert.ok(p.room_dimensions.filter(d=>d.room_id===7).every(d=>d.overview_eligible===true));
assert.ok(loader.includes('if(d.overview_eligible===false)continue'));
console.log('North facade gap and misleading corridor envelope regression passed');

 // Independent clipping of legacy polygons against the actual facade junction.
 {
  const verify=(d,v)=>{
   const r=d.records,p=v.working.architectural_plan,a=r.office_living_partition_audit;
   const joint=p.wall_sections.find(q=>q.id==='shared-north-office-living-junction'),legacy=p.wall_sections.find(q=>q.id==='wall-section-12');
   const pts=joint.rings[0],x=Math.min(...pts.map(p=>p[0])),X=Math.max(...pts.map(p=>p[0])),y=Math.min(...pts.map(p=>p[1])),Y=Math.max(...pts.map(p=>p[1]));
   if(!pts.every(p=>(p[0]===x||p[0]===X)&&(p[1]===y||p[1]===Y)))throw Error('Expected rectangular north junction');
   const clip=(p,k,z,sign)=>p.flatMap((u,i)=>{const v=p[(i+1)%p.length],U=(u[k]-z)*sign,V=(v[k]-z)*sign;return [...(U>=0?[u]:[]),...((U>=0)!==(V>=0)?[u.map((c,j)=>c+(v[j]-c)*U/(U-V))]:[])];});
   const area=p=>p.length<3?0:Math.abs(p.slice(1,-1).reduce((s,b,i)=>{const a=p[0],c=p[i+2];return s+(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);},0))/2;
   const overlap=legacy.rings.reduce((n,p)=>n+area(clip(clip(clip(clip(p,0,x,1),0,X,-1),1,y,1),1,Y,-1)),0);
   if(overlap>1e-6)throw Error('Duplicate north junction plan ownership: '+overlap);
   if(!(a.north_junction_duplicate_plan_area_mm2>=0&&a.north_junction_id===joint.id))throw Error('Missing north ownership audit');
   const mesh=v.working.surfaces.filter(q=>q.entity_id===joint.id).flatMap(q=>q.pts);
   for(const [k,L,H] of [[0,x,X],[1,y,Y]])if(Math.min(...mesh.map(p=>p[k]))!==L||Math.max(...mesh.map(p=>p[k]))!==H)throw Error('North facade mesh extent mismatch');
   if(Math.abs(r.living_measured_depth_audit.calculated_mm-r.living_measured_depth_audit.observed_mm)>1e-6)throw Error('Measured living depth changed');
   return a.north_junction_duplicate_plan_area_mm2;
  };
  if(!(verify(db,view)>0))throw Error('North junction archive overlap not reproduced');
  const fixture=JSON.parse(read('apartment-db.json')),v={};
  fixture.records.rooms.find(q=>q.id===4).measurement.exterior_wall_defaults.external_reveal_mm+=10;
  win.HomeTwinWorking.openDatabase(v,fixture);verify(fixture,v);
  const again={};win.HomeTwinWorking.openDatabase(again,fixture);verify(fixture,again);
 }
 console.log('North facade junction: unique ownership, mesh and mutation verified');


const bed=r.bedroom_east_partition_audit;
assert.ok(bed&&bed.archive_inner_skew_mm>0&&!bed.field_verified);
assert.ok(Math.abs(north.adjacent_outer_plane_delta_mm)<.001,'North facade must be straight');
for(const [id,x] of [[3436091,bed.inside_plane_x_mm],[3438369,bed.outside_plane_x_mm]]){
 const seg=r.segments.find(q=>q.id===id);
 assert.ok(Math.abs(seg.a[0]-x)<.01&&Math.abs(seg.b[0]-x)<.01,'Bedroom plan partition must be orthogonal');
 const mesh=view.working.surfaces.filter(q=>q.entity_id==='face-'+id).flatMap(q=>q.pts);
 assert.ok(mesh.length&&mesh.every(q=>Math.abs(q[0]-x)<.01),'Bedroom mesh must match plan');
}
const bf=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===1).geometry.floor_id);
assert.ok(bf.rings[0].filter(q=>q[0]>bed.inside_plane_x_mm-1).every(q=>Math.abs(q[0]-bed.inside_plane_x_mm)<.01));
console.log('Bedroom floor and 3D partition are orthogonal; north facade is coplanar');


 // Owner-confirmed single finished plane at the living entrance.
const entryFront=r.living_entrance_front_audit,front=entryFront.front_y_mm;
assert.ok(entryFront.old_step_mm>0);
for(const id of ['wall-section-1','wall-section-3','wall-section-13']){
 const wall=p.wall_sections.find(w=>w.id===id);
 assert.ok(Math.abs(Math.min(...wall.rings.flat().map(q=>q[1]))-(id==='wall-section-1'?(entryFront.door_front_y_mm??front):front))<.01,id+' front must match independent supporting plane');
}
const leftFace=view.working.surfaces.filter(q=>q.entity_id==='face-3438814').flatMap(q=>q.pts);
assert.ok(leftFace.length&&leftFace.every(q=>Math.abs(q[1]-front)<.01),'3D left wall must be flush');
const headFace=view.working.surfaces.filter(q=>q.entity_id==='face-3439833').flatMap(q=>q.pts);
const headerEnd=Math.min(...r.walls.find(q=>q.id==='wall-section-3').rings.flat().map(q=>q[0]));
assert.ok(headFace.length&&headFace.every(q=>Math.abs(q[1]-front)<.01||q[0]<=headerEnd+.001&&Math.abs(q[1]-(entryFront.door_front_y_mm??front))<.01),'Living entrance wall and lintel must meet their two supporting planes');
const cupboard=r.photo_objects.find(q=>q.id===13101);
assert.ok(Math.abs(Math.min(...cupboard.plan_rings.flat().map(q=>q[1]))-front)<.01);
const livingDoor=r.plan_features.find(q=>q.entity_id==='living-entry'&&q.kind==='door_opening_symbol');
assert.ok(Math.abs(Math.min(...livingDoor.closed_leaf.map(q=>q[1]))-(entryFront.door_front_y_mm??front))<.01);
for(const [id,index] of [[58,0],[62,0]]){
 const object=r.objects.find(q=>q.id===id);
 assert.ok(Math.abs(object.outline[0][index][1]-front)<.01,'Left cupboard facade must be flush');
}
assert.ok(p.room_dimensions.filter(d=>d.room_id===9&&d.axis===1).every(d=>d.overview_eligible===false)&&p.room_dimensions.some(d=>d.room_id===9&&d.axis===0&&d.overview_eligible===true),'Keep wardrobe dimensions in its detail view, not over the label');
console.log('Living entrance front is coplanar in plan and 3D');
}else if(shard==='constraints'){

 // Every calculated clear dimension must traverse actual clear floor, not the
 // enclosing box or a recess. Test both rectangular and irregular rooms.
 const insideFloorRing=(p,ring)=>{
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const a=ring[i],b=ring[j];
   if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
 };
 for(const id of [1,2,5,6,7,8]){
  const room=r.rooms.find(q=>q.id===id),f=r.floors.find(q=>q.id===room.geometry.floor_id);
  const dims=p.room_dimensions.filter(d=>d.room_id===id);
  assert.equal(dims.length,2,'Each room needs two clear sections');
  for(const d of dims){
   assert.equal(d.dimension_kind,'actual_floor_cross_section');
   assert.equal(d.display_offset_mm,0,'Interior dimension must not be offset into wall');
   for(let i=1;i<100;i++){
    const t=i/100,v=d.a.map((x,j)=>x+(d.b[j]-x)*t);
    assert.ok(insideFloorRing(v,f.rings[0])&&!f.rings.slice(1).some(q=>insideFloorRing(v,q)),'Dimension leaves the clear floor: '+d.id);
   }
  }
 }
 console.log('Clear dimension lines in six rooms traverse physical floor sections');

 // Built-in corridor doors reach the floor. Skirting must stop at their
 // frontage, but remain on the adjacent white pier.
 const cupboardFacade=r.photo_objects.find(q=>q.id===13101),facadeRing=cupboardFacade.plan_rings.flat();
 const facadeY=r.living_wardrobe_geometry_audit.entry_cupboard.working_closed_frame_plane_y_mm;
 const facadeX=[Math.min(...facadeRing.map(q=>q[0])),Math.max(...facadeRing.map(q=>q[0]))];
 const skirting=r.architecture.filter(q=>['entrance-photo-baseboards','common-baseboard-3'].includes(q.id)).flatMap(q=>q.runs);
 const frontageRuns=skirting.filter(q=>Math.abs(q.a[1]-facadeY)<.1&&Math.abs(q.b[1]-facadeY)<.1);
 assert.ok(frontageRuns.length,'Adjacent wall skirting disappeared');
 for(const q of frontageRuns){
  const overlap=Math.min(Math.max(q.a[0],q.b[0]),facadeX[1])-Math.max(Math.min(q.a[0],q.b[0]),facadeX[0]);
  assert.ok(overlap<.1,'Skirting crosses a floor-height cupboard door');
 }
 assert.ok(frontageRuns.some(q=>Math.min(q.a[0],q.b[0])>=facadeX[1]-.1&&q.length_mm>100),'Adjacent pier lost its skirting');
 console.log('Built-in cupboard doors remain unobstructed; adjacent skirting preserved');

 // The final schedule must be recomputed after every geometry correction.
 // Mesh areas are independently integrated, not copied from the floor ring.
 const finalAreas=r.final_room_area_audit;
 assert.equal(finalAreas.length,r.rooms.length);
 for(const room of r.rooms){
  const q=finalAreas.find(q=>q.room_id===room.id),floor=r.floors.find(q=>q.id===room.geometry.floor_id);
  assert.ok(q&&Number.isFinite(q.floor_mesh_m2),'Missing independent structural mesh audit '+room.id);
  assert.ok(Math.abs(q.mesh_minus_plan_m2)<.001,'Floor mesh does not match final plan '+room.id);
  assert.equal(q.plan_m2,floor.area);
  assert.equal(q.plan_m2,room.geometry.area_type==='external_envelope'?room.geometry.clear_floor_area_m2:room.geometry.area_m2);
 }
 const schedule=r.living_wardrobe_geometry_audit.area_checks;
 for(const [id,key] of [[3,'corridor'],[5,'living'],[9,'wardrobe']]){
  const q=finalAreas.find(q=>q.room_id===id);
  assert.equal(schedule[key+'_plan_m2'],q.plan_m2);
  assert.equal(schedule[key+'_floor_3d_m2'],q.floor_mesh_m2);
  if(q.ceiling_mesh_m2!=null)assert.equal(schedule[key+'_ceiling_3d_m2'],q.ceiling_mesh_m2);
 }
 console.log('Final room area schedule matches actual plan and independently measured floor meshes');


 // Paired revisions of both measured lengths move the divider, floor, ceiling
 // and drawing together while preserving the solved longitudinal datum.
 {
  const copy=JSON.parse(read('apartment-db.json')),changed={};
  const survey=copy.survey.additional_surveys.find(q=>q.id==='wardrobe');
  survey.length_mm+=20;
  survey.door_wall_to_opening_mm+=20;
  copy.survey.living_main_zone_depth.value_mm-=20;
  win.HomeTwinWorking.openDatabase(changed,copy);
  const baseline=r.rooms.find(q=>q.id===9),revised=copy.records.rooms.find(q=>q.id===9);
  assert.deepEqual(revised.working.anchor,baseline.working.anchor);
  assert.ok(Math.abs(revised.geometry.bounds[3]-baseline.geometry.bounds[3]-20)<.001);
  const maxY=points=>Math.max(...points.map(v=>v[1]));
  const wall=plan=>plan.wall_sections.find(q=>q.id==='unverified-section-3').rings[0];
  assert.ok(Math.abs(maxY(wall(changed.working.architectural_plan))-maxY(wall(p))-20)<.001);
  for(const id of ['wardrobe-working-face-57','ceiling-room-9']){
   const points=d=>d.working.surfaces.filter(f=>f.entity_id===id).flatMap(f=>f.pts);
   assert.ok(Math.abs(maxY(points(changed))-maxY(points(view))-20)<.001,'Wardrobe mutation did not reach '+id);
  }
  const mainFloor=copy.records.floors.find(q=>q.id===revised.geometry.floor_id);
  const baseFloor=r.floors.find(q=>q.id===baseline.geometry.floor_id);
  assert.ok(Math.abs(maxY(mainFloor.rings[0])-maxY(baseFloor.rings[0])-20)<.001);
  const length=changed.working.architectural_plan.room_dimensions.find(q=>q.id===-9201);
  assert.equal(length.length_mm,2655);
 }
 console.log('Wardrobe length mutation updates the partition, floor, ceiling and drawing from one source');


 // Elevation tables must follow the same final geometry as plan and 3D.
 {
  const check=(d,v)=>{
   const rr=d.records,w=rr.rooms.find(q=>q.id===9),m=w.measurement;
   const val=(id,label)=>v.working.face_measurements[id].find(q=>q[0]===label)[1];
   const same=(id,label,n)=>assert.ok(Math.abs(val(id,label)-n)<.001,'Stale elevation row '+id+' / '+label);
   same('wardrobe-left','Чистая площадь',w.geometry.clear_floor_area_m2);
   same('wardrobe-left','Расстояние между секциями',w.geometry.cabinet_reconstruction.clearance_between_units_mm);
   same('wardrobe-left','Длина',m.length_mm);
   same('wardrobe-right','Длина',m.length_mm);
   same('wardrobe-left','От стены с дверью до прохода',m.door_wall_to_opening_mm);
   same('wardrobe-left','Ширина прохода',m.opening_width_mm);
   same('wardrobe-left','От противоположной наружной стены до прохода',m.external_wall_to_opening_mm);
   for(const id of ['wall-living-right-near','wall-living-right-far'])
    same(id,'Длина участка',v.engineering.wallgroups[id].width);
   const livingDoor=rr.rooms.find(q=>q.id===5).geometry.openings.find(q=>q.id==='living-entry');
   const jamb=rr.architecture.find(q=>q.id==='face-3438536').triangles.flat();
   const depth=Math.max(...jamb.map(p=>p[1]))-Math.min(...jamb.map(p=>p[1]));
   assert.ok(Math.abs(livingDoor.depth_mm-depth)<1e-6,'Living entrance depth differs from its actual left return');
   same('living-entrance-wall','Глубина входа',depth);
   assert.equal(rr.elevations.find(q=>q.id==='living-entrance-wall').measurements.find(q=>q[0]==='Глубина входа')[2],'расчёт по итоговой геометрии, не обмер');
   same('living-entrance-wall','Перепад пола',rr.rooms.find(q=>q.id===5).geometry.openings.find(q=>q.id==='living-entry').level_difference_mm);
  };
  check(db,view);
  const fixture=JSON.parse(read('apartment-db.json')),changed={};
  const survey=fixture.survey.additional_surveys.find(q=>q.id==='wardrobe');
  survey.length_mm+=20;survey.door_wall_to_opening_mm+=20;
  fixture.survey.living_main_zone_depth.value_mm-=20;
  win.HomeTwinWorking.openDatabase(changed,fixture);
  check(fixture,changed);
  assert.notEqual(changed.working.face_measurements['wardrobe-left'].find(q=>q[0]==='Чистая площадь')[1],view.working.face_measurements['wardrobe-left'].find(q=>q[0]==='Чистая площадь')[1]);
  const first=JSON.stringify(changed.working.face_measurements);
  const again={};win.HomeTwinWorking.openDatabase(again,fixture);
  assert.equal(JSON.stringify(again.working.face_measurements),first,'Elevation schedule must be idempotent');
 }
 console.log('Final elevation schedules and owner measurement mutation passed');


 // A structural aperture includes the frame, while the casing must be
 // projected separately from the real individual mesh on both wall faces.
 for(const f of r.plan_features.filter(q=>q.kind==='door_opening_symbol')){
  const opening=p.openings.find(q=>q.id===f.entity_id);
  assert.deepEqual(opening.rings,[f.rough_opening]);
  const span=(points,k)=>[Math.min(...points.map(v=>v[k])),Math.max(...points.map(v=>v[k]))];
  const axis=Math.abs(f.points[1][0]-f.points[0][0])>Math.abs(f.points[1][1]-f.points[0][1])?0:1;
  const outer=span(f.rough_opening,axis),clear=span(f.points,axis);
  assert.ok(outer[0]<=clear[0]+.01&&outer[1]>=clear[1]-.01,'Cut excludes frame '+f.entity_id);
  assert.ok(f.casings.length===(f.entity_id==='entrance-main-door'?2:4),'Missing actual casings '+f.entity_id);
  for(const j of f.jambs)for(const k of [0,1]){
   const range=span(j,k),cut=span(f.rough_opening,k);
   assert.ok(range[0]>=cut[0]-.01&&range[1]<=cut[1]+.01,'Frame intersects uncut masonry '+f.entity_id);
  }
  if(f.frame_section_source_ids)for(const q of f.casings){
   const mesh=r.architecture.find(a=>a.id===q.entity_id).triangles.flat();
   for(const k of [0,1])assert.deepEqual(span(q.points,k),span(mesh,k),'Casing projection must equal actual mesh '+q.entity_id);
  }
 }
 console.log('Structural aperture, frame and separate casing sections passed');

 // Existing wall returns constrain the two unmeasured frame sections.
 {
  const fit=r.door_return_fit_audit,door=id=>r.plan_features.find(q=>q.kind==='door_opening_symbol'&&q.entity_id===id);
  const a=door('living-entry'),b=door('bedroom-entry');
  const near=(a,b)=>assert.ok(Math.abs(a-b)<.01,'Door section disagrees with structural return');
  const lo=(p,j)=>Math.min(...p.map(v=>v[j])),hi=(p,j)=>Math.max(...p.map(v=>v[j]));
  assert.deepEqual(a.rough_opening,fit.living.rough_opening);
  assert.deepEqual(b.rough_opening,fit.bedroom.rough_opening);
  assert.ok(fit.living.side_installation_gaps_mm.every(v=>v>=0&&v<5),'Uncovered living installation joint');
  near(hi(a.casings[0].points,1),fit.living.hall_casing_plane_mm);
  near(hi(a.casings[1].points,1),fit.living.hall_casing_plane_mm);
  near(hi(b.jambs[1],0),fit.bedroom.right_wall_min_x_mm);
  assert.ok(b.rough_opening[1][0]>b.rough_opening[2][0],'Skewed existing masonry was replaced by a rectangular cut');
  for(const f of [a,b])assert.ok(f.closed_leaf.every(v=>v[0]>=lo(f.points,0)-.01&&v[0]<=hi(f.points,0)+.01),'Leaf crosses fitted jamb');
  assert.equal(fit.living.field_verified,false);
  assert.equal(fit.bedroom.field_verified,false);
 }
 console.log('Living and bedroom door return fit passed');


// Every final room participates in the same exact wall-floor intersection audit.
// Confirmed clear office space is a hard invariant, including after a survey change.
{
 const report=r.wall_floor_intersection_audit;
 assert.equal(report.length,r.rooms.length);
 assert.equal(new Set(report.map(q=>q.room_id)).size,r.rooms.length);
 assert.equal(report.find(q=>q.room_id===4).section_overlaps.length,0,'Archived masonry enters the measured office');
 assert.ok(!report.find(q=>q.room_id===3).section_overlaps.some(q=>q.wall_id==='wall-section-11'&&q.overlap_mm2>10),'Junction must preserve the entire measured face chain');

 // CORE-P14 repaired wall-section-6 upstream. Exercise the clearance cut with
 // a deterministic 20 mm penetration in a disposable source copy instead of
 // requiring an actual production defect to remain.
 {
  const fixture=JSON.parse(read('apartment-db.json')),changed={};
  const [x,y]=r.rooms.find(q=>q.id===4).working.anchor;
  const id='fixture-office-clear-space-penetration';
  const ring=[[x+500,y-20],[x+550,y-20],[x+550,y+20],[x+500,y+20],[x+500,y-20]];
  fixture.records.walls.push({id,rings:[ring],source_status:'synthetic_test_only',field_verified:false});
  win.HomeTwinWorking.openDatabase(changed,fixture);
  const a=fixture.records.surveyed_clear_space_audit.sections.find(q=>q.id===id);
  if(!a||Math.abs(a.removed_mm2-1000)>1e-6)throw Error('Office clear-space cut must remove exactly the invading 1000 mm²');
  const section=changed.working.architectural_plan.wall_sections.find(q=>q.id===id);
  if(!section?.rings.length||!section.rings.flat().every(p=>p[1]<=y+1e-8))throw Error('Synthetic wall must terminate at actual clear-room plane');
  const area=ring=>Math.abs(ring.slice(1,-1).reduce((n,b,i)=>{const a=ring[0],c=ring[i+2];return n+(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);},0))/2;
  if(Math.abs(section.rings.reduce((n,q)=>n+area(q),0)-1000)>1e-6)throw Error('Clear-space cut removed supported exterior material');
  if(fixture.records.wall_floor_intersection_audit.find(q=>q.room_id===4).section_overlaps.length)throw Error('Synthetic office wall remains inside measured floor');
 }

 const office=r.rooms.find(q=>q.id===4);
 assert.equal(office.working.near_width_mm,office.measurement.plan.near_width_mm);
 assert.equal(office.working.far_width_mm,office.measurement.plan.far_width_mm);
 // A changed surveyed contour must be revalidated, not merely redraw a cached cut.
 const fixture=JSON.parse(read('apartment-db.json')),changed={};
 const measured=fixture.records.rooms.find(q=>q.id===4).measurement;
 measured.exterior_wall_defaults.external_reveal_mm+=10;
 win.HomeTwinWorking.openDatabase(changed,fixture);
 assert.equal(fixture.records.wall_floor_intersection_audit.find(q=>q.room_id===4).section_overlaps.length,0);
}
console.log('Exact all-room wall-floor intersections, surveyed office clearance and full corridor junction checked');

 // Independent material collision check, not a comparison of two copies
 // of the same coordinates. Sample all casing interiors against the wall
 // union minus the actual structural openings.
 {
  const inside=(p,ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
  const occupied=pt=>p.wall_sections.some(w=>w.rings.reduce((v,r)=>v!==inside(pt,r),false))&&!p.openings.some(w=>w.rings.reduce((v,r)=>v!==inside(pt,r),false));
  const span=(points,k)=>[Math.min(...points.map(v=>v[k])),Math.max(...points.map(v=>v[k]))];
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  for(const f of r.plan_features.filter(q=>q.kind==='door_opening_symbol')){
   for(const c of f.casings){const x=span(c.points,0),y=span(c.points,1);for(let i=0;i<25;i++)for(let j=0;j<25;j++)assert.ok(!occupied([x[0]+(x[1]-x[0])*(i+.5)/25,y[0]+(y[1]-y[0])*(j+.5)/25]),'Casing crosses structural wall '+f.entity_id+' '+c.entity_id);}
   if(f.swing){assert.equal(f.open_leaf.length,4);for(let k=0;k<4;k++)assert.ok(Math.abs(distance(f.open_leaf[k],f.open_leaf[(k+1)%4])-distance(f.closed_leaf[k],f.closed_leaf[(k+1)%4]))<.001,'Rotated leaf changed dimensions '+f.entity_id);}
  }
  const f=r.plan_features.find(q=>q.kind==='door_opening_symbol'&&q.entity_id==='entrance-main-door'),h=f.swing.points[0],a=r.entrance_door_section_audit;
  assert.ok(Math.abs(a.hinge_to_rear_frame_mm)<.001,'Entrance leaf disconnected from rear frame');
  assert.ok(f.jambs.some(q=>span(q,0)[1]===h[0]&&h[1]>=span(q,1)[0]-.001&&h[1]<=span(q,1)[1]+.001),'Entrance hinge is outside fitted frame');
  for(let i=0;i<2;i++){const c=f.casings[i].points,l=f.reveal_linings[i].points,j=f.jambs[i];assert.ok(Math.abs(span(c,0)[1]-span(l,0)[0])<.001&&Math.abs(span(l,0)[1]-span(j,0)[0])<.001,'Entrance reveal not connected to casing and frame');}
  assert.equal(a.measured_leaf_width_mm,840);assert.equal(a.measured_recess_depth_mm,150);
  assert.equal(a.field_verified,false);
  assert.equal(r.door_casing_fit_audit.length,24);
 }
 console.log('Independent door casing/wall collision, entrance frame connectivity and rigid leaf rotation passed');


// Living room: independent owner measurement and physical near-wall junction.
{
 const wall=p.wall_sections.find(q=>q.id==='wall-living-right-near');
 const mesh=view.working.surfaces.filter(q=>q.entity_id===wall.id).flatMap(q=>q.pts);
 const start=points=>Math.min(...points.map(q=>q[1])),end=points=>Math.max(...points.map(q=>q[1]));
 assert.ok(mesh.length&&Math.abs(start(mesh)-start(wall.rings.flat()))<.001);
 const back=r.walls.find(q=>q.id==='wall-section-14').rings.flat();
 const side=r.walls.find(q=>q.id==='wall-section-13').rings.flat();
 assert.ok(start(wall.rings.flat())<=end(back)+.001&&start(wall.rings.flat())<=end(side)+.001,'Open junction at cupboard shared wall');
 const e=r.elevations.find(q=>q.id===wall.id);
 assert.ok(Math.abs(e.geometry.width-(end(mesh)-start(mesh)))<.001,'Stale living wall elevation');
 const obs=db.survey.living_main_zone_depth,d=r.measurements.find(q=>q.id===-9609),a=r.living_measured_depth_audit;
 assert.equal(obs.value_mm,3657);
 assert.equal(d.observed_mm,obs.value_mm);
 const actual=p.room_dimensions.find(q=>q.room_id===5&&q.axis===1);
 assert.ok(Math.abs(d.calculated_mm-actual.length_mm)<.001);
 assert.ok(Math.abs(a.residual_mm-(actual.length_mm-obs.value_mm))<.001);
 assert.equal(a.status,Math.abs(a.residual_mm)<.5?'agrees':'unresolved_constraint_conflict');
 assert.ok(Math.abs(a.required_reference_corner_y_mm+r.rooms.find(q=>q.id===9).measurement.length_mm+obs.value_mm-a.window_wall_y_mm)<.001);
}
console.log('Living owner depth is independent of derived geometry; cupboard wall section and elevation agree');


// Reported living corner defects: independent occupancy samples, not copies
// of the reported audit lengths. A point contact is not a wall junction.
{
 const j=r.living_corner_junction_audit,c=r.living_straight_corner_audit;
 assert.ok(j&&c);
 const inside=(p,ring)=>{let hit=false;for(let i=0,k=ring.length-1;i<ring.length;k=i++){const a=ring[i],b=ring[k];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
 const occupied=pt=>p.wall_sections.some(w=>w.rings.reduce((v,r)=>v!==inside(pt,r),false))&&!p.openings.some(w=>w.rings.reduce((v,r)=>v!==inside(pt,r),false));
 const [x,X]=j.left_cupboard.x_mm,[y,Y]=j.left_cupboard.y_mm;
 for(let i=1;i<20;i++)for(let k=1;k<20;k++)assert.ok(occupied([x+(X-x)*i/20,y+(Y-y)*k/20]),'Missing masonry at left cupboard corner');
 const north=j.north,ny=north.balcony_return_end_y_mm-50;
 for(const dx of [-.001,0,.001])assert.ok(occupied([north.shared_x_mm+dx,ny]),'Open living facade/return junction');
 assert.ok(view.working.surfaces.some(s=>s.entity_id==='living-north-facade-exposed-end'),'Missing exposed facade end surface');
 const [lo,hi]=c.range_y_mm,lf=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===5).geometry.floor_id);
 for(let i=1;i<20;i++){
  const yy=lo+(hi-lo)*i/20;
  assert.ok(!occupied([c.new_inside_x_mm+10,yy])&&inside([c.new_inside_x_mm+10,yy],lf.rings[0]),'False bend intrudes into living clear space');
  assert.ok(occupied([c.new_inside_x_mm-10,yy]),'Straightened wall is missing masonry');
 }
 assert.ok(Math.abs(r.final_room_area_audit.find(q=>q.room_id===5).mesh_minus_plan_m2)<.000001);
 assert.ok(!r.wall_floor_intersection_audit.find(q=>q.room_id===3).section_overlaps.some(q=>q.wall_id==='wall-section-1'));
}
console.log('Living corner regressions: cupboard masonry, facade junction, straight room wall and floor agreement passed');


// Corridor finished-face chains, including the non-collinear shaft vertex,
// must be represented exactly in the floor and wall footprints.
{
 const c=r.corridor_face_chain_audit,f=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===3).geometry.floor_id);
 assert.ok(c&&c.shaft.length===3&&c.shower.length===3);
 const contains=(ring,v)=>ring.some(p=>Math.hypot(p[0]-v[0],p[1]-v[1])<.00001);
 for(const chain of [c.shower,c.south,c.shaft])for(const v of chain)assert.ok(contains(f.rings[0],v),'Lost corridor finished-face vertex');
 for(const [id,chain] of [['wall-section-0',c.shower],['wall-section-11',c.south],['wall-bathroom-corridor-shaft',c.shaft]]){
  const wall=p.wall_sections.find(q=>q.id===id);
  for(const v of chain)assert.ok(wall.rings.some(ring=>contains(ring,v)),'Wall loses the physical face chain '+id);
 }
 assert.equal(r.wall_floor_intersection_audit.find(q=>q.room_id===3).section_overlaps.length,0,'Corridor masonry intersects clear floor');
 assert.ok(Math.abs(r.rooms.find(q=>q.id===3).measurement.entrance_zone.working_width_residual_mm)<.001,'Entrance measured width changed');
 assert.ok(Math.abs(r.final_room_area_audit.find(q=>q.room_id===3).mesh_minus_plan_m2)<.000001);
}
console.log('Complete corridor wall face chains, clear floor and measured entrance width passed');

// Dimension labels must use physical faces after the common facade and entrance
// were reconciled; the owner's independent longitudinal measurement is retained.
{
 const l=r.rooms.find(q=>q.id===5),w=r.rooms.find(q=>q.id===9),op=l.geometry.openings.find(q=>q.id==='living-entry').working_detail.working_opening_bounds_mm;
 const lf=r.floors.find(q=>q.id===l.geometry.floor_id),north=Math.max(...lf.rings.flat().map(q=>q[1]));
 const d=id=>r.measurements.find(q=>q.id===id),near=(a,b)=>assert.ok(Math.abs(a-b)<.001);
 near(d(-9600).length_mm,north-op[1]);near(d(-9606).length_mm,north-op[4]);near(d(-9614).length_mm,op[4]-op[1]);
 near(d(-9605).a[1],north);near(d(-9605).b[1],north);
 near(d(-9607).length_mm,r.elevations.find(q=>q.id==='wall-living-right-near').geometry.width);
 near(d(-9608).length_mm,r.elevations.find(q=>q.id==='wall-living-right-far').geometry.width);
 near(d(-9608).b[1],north);near(d(-9609).observed_mm,db.survey.living_main_zone_depth.value_mm);
 assert.deepEqual(w.geometry.display_bounds,w.geometry.bounds);
 for(const id of r.living_dimension_projection_audit.updated_ids){const q=d(id);assert.equal(q.observed_mm,null);assert.ok(q.archive_dimension);near(q.length_mm,Math.hypot(q.b[0]-q.a[0],q.b[1]-q.a[1]));}
}
console.log('Living dimensions and elevations follow final geometry without replacing survey observations');

// The two provisional wardrobe sections must have one exterior shell;
// independent horizontal slices must contain no internal contact faces.
{
 const wall=id=>p.wall_sections.find(q=>q.id===id),span=(w,k)=>[Math.min(...w.rings.flat().map(q=>q[k])),Math.max(...w.rings.flat().map(q=>q[k]))];
 const pier=wall('unverified-section-2'),cross=wall('unverified-section-3'),[x,X]=span(pier,0),[y,Y]=span(pier,1),[a,A]=span(cross,0),[b,B]=span(cross,1);
 const near=(u,v)=>assert.ok(Math.abs(u-v)<.00001,u+' != '+v);
 near(x,a);near(Y,b);
 const ring=[[x,y],[X,y],[X,Y],[A,Y],[A,B],[x,B]],expected=ring.map((q,i)=>[q,ring[(i+1)%ring.length]]);
 const ids=new Set([49,50,51,52,53,54,55,56,57,58,59,60].map(n=>'wardrobe-working-face-'+n));
 const surfaces=view.working.surfaces.filter(q=>ids.has(q.entity_id));
 for(const z of [100,500,1000,1500,2200,2500]){
  const segments=[];
  for(const s of surfaces){const hit=[];for(let i=0;i<3;i++){const u=s.pts[i],v=s.pts[(i+1)%3];if((u[2]-z)*(v[2]-z)<0){const t=(z-u[2])/(v[2]-u[2]);hit.push([u[0]+t*(v[0]-u[0]),u[1]+t*(v[1]-u[1])]);}}if(hit.length===2)segments.push(hit);}
  let total=0;
  for(const [u,v] of segments){const len=Math.hypot(u[0]-v[0],u[1]-v[1]);total+=len;assert.ok(expected.some(([q,w])=>{const k=Math.abs(q[0]-w[0])<.00001?0:1,j=1-k;return [u,v].every(s=>Math.abs(s[k]-q[k])<.00001&&s[j]>=Math.min(q[j],w[j])-.00001&&s[j]<=Math.max(q[j],w[j])+.00001);}), 'Internal or stray wardrobe shell edge at '+z);}
  near(total,expected.reduce((n,[u,v])=>n+Math.hypot(u[0]-v[0],u[1]-v[1]),0));
 }
 const m=r.rooms.find(q=>q.id===9).measurement;near(m.length_mm,2635);near(m.opening_width_mm,780);near(m.width_mm,1610);
 assert.equal(r.wardrobe_far_junction_audit.field_verified,false);
}
console.log('Wardrobe far junction exterior shell agrees with both plan sections at six heights');

// Independent owner depth must drive the actual divider and floor/ceiling,
// not merely the dimension text. A cupboard back is a separate boundary.
{
 const verify=(d,v,expected)=>{
  const rr=d.records,w=rr.rooms.find(q=>q.id===9),l=rr.rooms.find(q=>q.id===5),a=rr.living_wardrobe_geometry_audit.entry_cupboard;
  const wall=v.working.architectural_plan.wall_sections.find(q=>q.id==='unverified-section-3');
  const ys=pts=>pts.map(q=>q[1]),max=pts=>Math.max(...ys(pts)),near=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' != '+b);
  const far=max(wall.rings.flat()),lf=rr.floors.find(q=>q.id===l.geometry.floor_id),north=max(lf.rings.flat());
  near(north-far,expected);near(far-w.working.anchor[1],w.measurement.length_mm);
  near(north-max(v.working.surfaces.filter(q=>q.entity_id==='wardrobe-working-face-57').flatMap(q=>q.pts)),expected);
  near(rr.living_measured_depth_audit.residual_mm,0);
  const dim=v.working.architectural_plan.room_dimensions.find(q=>q.id==='room-clear-section-5-1');
  near(dim.length_mm,expected);near(dim.observed_mm,expected);near(dim.residual_mm,0);
  assert.equal(dim.source_measurement_id,-9609);
  assert.equal(dim.reference_planes_match,true);
  assert.equal(dim.source_status,'measured','Confirmed owner measurement must not be shown as approximate');
  assert.equal(dim.measurement_agreement,'confirmed');
  assert.equal(v.working.architectural_plan.room_dimensions.find(q=>q.id==='room-clear-section-5-0').source_status,'calculated_working','Unmeasured perpendicular span must not inherit measured status');
  assert.ok(lf.rings.flat().some(q=>Math.abs(q[1]-far)<.00001),'Living floor missing relocated partition');
  near(a.working_rear_finished_plane_y_mm-a.working_inner_door_plane_y_mm,595);
  near(rr.rooms.find(q=>q.id===3).measurement.entrance_zone.working_actual_wall_width_mm,1345);
  assert.ok(w.geometry.cabinet_reconstruction.internal_length_model_mm>1950);
  assert.ok(w.geometry.cabinet_reconstruction.clearance_between_units_mm>780);
  assert.equal(rr.living_wardrobe_geometry_audit.wardrobe_length_reference.physical_corner_verified,false);
  for(const id of [3,5,9])assert.equal(rr.wall_floor_intersection_audit.find(q=>q.room_id===id).section_overlaps.length,0);
 };
 verify(db,view,3657);
 const changed=JSON.parse(read('apartment-db.json')),v={};changed.survey.living_main_zone_depth.value_mm+=20;
 win.HomeTwinWorking.openDatabase(v,changed);verify(changed,v,3677);
 const far=plan=>Math.max(...plan.wall_sections.find(q=>q.id==='unverified-section-3').rings.flat().map(q=>q[1]));
 assert.ok(Math.abs(far(v.working.architectural_plan)-far(p)+20)<.00001,'Depth mutation did not relocate physical wall');
 const again={};win.HomeTwinWorking.openDatabase(again,changed);verify(changed,again,3677);
}
console.log('Measured living depth drives physical wardrobe partition, floor and mesh while preserving corridor and cupboard');

 // The bathroom-side masonry edges follow exact source faces. The derived
 // corridor junction must inherit the same south-plane endpoint.
 {
  const floor=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===2).geometry.floor_id);
  const a=r.bathroom_finished_plane_audit;
  assert.equal(a.length,2);
  for(const [id,ref,side] of [['wall-section-5','face-3436929','min'],['wall-section-6','face-3436869','max']]){
   const pts=r.architecture.find(q=>q.id===ref).triangles.flat(),y=Math[side](...floor.rings.flat().map(q=>q[1]));
   assert.ok(pts.every(q=>q[1]===y),'Bathroom source plane differs from floor '+id);
   const w=p.wall_sections.find(q=>q.id===id),lo=Math.min(...pts.map(q=>q[0])),hi=Math.max(...pts.map(q=>q[0]));
   const near=w.rings.flat().filter(q=>q[0]>=lo-.01&&q[0]<=hi+.01&&Math.abs(q[1]-y)<.01);
   assert.ok(near.length>=2&&near.every(q=>Math.abs(q[1]-y)<1e-7),'Rounded bathroom section '+id);
  }
  assert.ok(!r.wall_floor_intersection_audit.find(q=>q.room_id===2).section_overlaps.some(q=>['wall-section-5','wall-section-6','wall-section-11'].includes(q.wall_id)),'Bathroom masonry penetrates clear floor');
 }
 console.log('Bathroom exact finished planes and dependent corridor junction passed');

{
 const floor=id=>r.floors.find(f=>f.id===r.rooms.find(q=>q.id===id).geometry.floor_id);
 const y=r.architecture.find(q=>q.id==='face-3434609').triangles[0][0][1];
 assert.equal(Math.max(...floor(1).rings.flat().map(p=>p[1])),y);
 const b=r.architecture.find(q=>q.id==='face-3434656').triangles[0][0][0];
 assert.equal(Math.min(...floor(8).rings.flat().map(p=>p[0])),b);
 const south=Math.min(...floor(8).rings.flat().map(p=>p[1]));
 for(const id of ['wall-section-16','wall-section-18'])assert.ok(p.wall_sections.find(q=>q.id===id).rings.flat().filter(q=>Math.abs(q[1]-south)<.01).every(q=>q[1]===south));
 for(const id of [1,8])assert.ok(Math.abs(r.final_room_area_audit.find(q=>q.room_id===id).mesh_minus_plan_m2)<1e-8,'Structural floor area differs from contour '+id);
}
console.log('Bedroom and balcony exact source floor geometry passed');

// Independent section occupancy and actual triangles at the plywood contact.
{
 const verify=(r,view)=>{
  const p=view.working.architectural_plan,w=p.wall_sections.find(q=>q.id==='wardrobe-cupboard-adjacent-plywood'),pts=w.rings.flat();
  const x=Math.max(...pts.map(q=>q[0])),y=Math.min(...pts.map(q=>q[1])),Y=Math.max(...pts.map(q=>q[1]));
  assert.ok(Math.abs(Y-y-10)<.00001);
  const faces=view.working.surfaces.filter(s=>['wardrobe-cupboard-adjacent-plywood','wall-living-right-near','wardrobe-existing-right-wall-upper-face'].includes(s.entity_id)&&s.pts.every(q=>Math.abs(q[0]-x)<.00001));
  const has=(yy,z)=>faces.some(s=>{const a=s.pts.map(q=>[q[1],q[2]]),sign=(u,v)=> (v[0]-u[0])*(z-u[1])-(v[1]-u[1])*(yy-u[0]),v=a.map((u,i)=>sign(u,a[(i+1)%a.length]));return v.every(q=>q>=-.00001)||v.every(q=>q<=.00001);});
  for(const z of [100,500,1000,1500,2200,2530,2550])for(const fraction of [.13,.37,.71,.89]){
   assert.ok(!has(y+(Y-y)*fraction,z),'Exposed internal plywood/right-wall contact at '+z);
   assert.ok(has(Y+1,z),'Missing exposed right wall beside plywood at '+z);
  }
  const pointIn=(q,ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>q[1])!==(b[1]>q[1])&&q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
  for(const [id,dx] of [['wardrobe-cupboard-adjacent-plywood',-1],['wall-living-right-near',1]])assert.ok(p.wall_sections.find(q=>q.id===id).rings.some(ring=>pointIn([x+dx,(y+Y)/2],ring)),'Missing material at plywood/right-wall junction');
  assert.equal(r.wardrobe_right_contact_audit.field_verified,false);
 };
 verify(r,view);
 const fixture=JSON.parse(read('apartment-db.json')),v={};fixture.survey.living_main_zone_depth.value_mm+=20;
 win.HomeTwinWorking.openDatabase(v,fixture);verify(fixture.records,v);
 const again={};win.HomeTwinWorking.openDatabase(again,fixture);verify(fixture.records,again);
}
console.log('Wardrobe plywood/right-wall continuity checked at seven heights including repeated source rebuild');

// The lower pier and the plywood are contiguous material, not two exposed
// overlapping faces. Verify geometry and passage clearance from footprints.
{
 const verify=(r,v)=>{
  const p=v.working.architectural_plan,wall=id=>p.wall_sections.find(q=>q.id===id),span=(w,k)=>[Math.min(...w.rings.flat().map(q=>q[k])),Math.max(...w.rings.flat().map(q=>q[k]))];
  const pier=wall('unverified-section-1'),ply=wall('wardrobe-cupboard-adjacent-plywood'),far=wall('unverified-section-2');
  const [a,x]=span(pier,0),[y,Y]=span(pier,1),[b,B]=span(ply,1),[f,F]=span(far,0),[fy]=span(far,1);
  const near=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' != '+b);
  near(a,f);near(x,F);near(y,b);near(fy-Y,780);
  const faces=v.working.surfaces.filter(s=>['wardrobe-working-face-44','wardrobe-cupboard-adjacent-plywood'].includes(s.entity_id)&&s.pts.every(q=>Math.abs(q[0]-x)<.00001));
  const has=(yy,z)=>faces.some(s=>{const a=s.pts.map(q=>[q[1],q[2]]),sign=(u,v)=> (v[0]-u[0])*(z-u[1])-(v[1]-u[1])*(yy-u[0]),v=a.map((u,i)=>sign(u,a[(i+1)%a.length]));return v.every(q=>q>=-.00001)||v.every(q=>q<=.00001);});
  for(const z of [100,500,1000,1500,2200,2530,2550]){
   assert.ok(!has((b+B)/2,z),'Internal lower pier/plywood face at '+z);
   assert.ok(has(B+1,z),'Missing lower pier exposed side at '+z);
  }
  const cabinet=r.rooms.find(q=>q.id===9).geometry.cabinet_reconstruction;
  assert.ok(cabinet.working_recess_mm.every(v=>v>0),'Cabinet body obstructs passage');
  assert.equal(r.wardrobe_near_pier_contact_audit.field_verified,false);
 };
 verify(r,view);
 const fixture=JSON.parse(read('apartment-db.json')),v={};fixture.survey.living_main_zone_depth.value_mm+=20;
 win.HomeTwinWorking.openDatabase(v,fixture);verify(fixture.records,v);
 const again={};win.HomeTwinWorking.openDatabase(again,fixture);verify(fixture.records,again);
}
console.log('Lower wardrobe pier and plywood contact, aligned piers and 780 mm passage verified');

{
 const f=id=>r.floors.find(q=>q.id===id);
 const back=r.architecture.find(q=>q.id==='face-3437056').triangles.flat();
 for(const a of back)assert.ok(f(3439849).rings[0].some(q=>q[0]===a[0]&&q[1]===a[1]),'Corridor floor lost a physical cupboard back node');
 const j=r.architecture.find(q=>q.id==='face-3437297').triangles.flat();
 for(const a of j)assert.ok(f(3439688).rings[0].some(q=>q[0]===a[0]&&q[1]===a[1]),'Shower floor lost physical jamb node');
 for(const id of [3,6])assert.ok(Math.abs(r.final_room_area_audit.find(q=>q.room_id===id).mesh_minus_plan_m2)<1e-8,'Floor mesh area differs from contour '+id);
 assert.ok(Math.abs(r.rooms.find(q=>q.id===3).measurement.entrance_zone.working_width_residual_mm)<.001,'Entrance width changed');
}
console.log('Shared corridor/cupboard and shower floor nodes verified');

 // The 1 mm physical end step at the shower/east facade must use the exact
 // source vertices in both wall records; otherwise the union loses an edge.
 {
  const pts=r.architecture.find(q=>q.id==='face-3435710').triangles.flat();
  const x=pts[0][0],ys=[...new Set(pts.map(q=>q[1]))].sort((a,b)=>a-b);
  assert.equal(ys.length,2);
  assert.ok(Math.abs(ys[1]-ys[0]-1)<1e-8);
  for(const [id,y] of [['wall-section-0',ys[0]],['wall-section-2',ys[1]]])assert.ok(p.wall_sections.find(q=>q.id===id).rings.flat().some(q=>q[0]===x&&q[1]===y),'Shared shower facade endpoint lost '+id);
 }
 console.log('Exact shower facade end step and shared vertices passed');

// Both corridor cupboards must use the same physical clear depth, not facade-to-wall envelopes.
{
 const verifyDepth=(d,v,expected)=>{
  const r=d.records,face=id=>r.architecture.find(q=>q.id===id).triangles.flat();
  const near=(a,b)=>assert.ok(Math.abs(a-b)<.001,`Cupboard depth: ${a} vs ${b}`);
  const smallDoor=r.objects.find(q=>q.id===62),frame=r.photo_objects.find(q=>q.id===13101).parts.find(p=>p[3]===35&&p[4]===26&&p[5]>400);
  const front=Math.min(...smallDoor.outline.flat().map(p=>p[1])),inner=Math.max(...smallDoor.outline.flat().map(p=>p[1]));
  near(front,frame[1]);
  for(const [id,y] of [['face-3437056',inner],['entry-cupboard-lining-rear',frame[1]+frame[4]]]){
   const pts=face(id);assert.ok(pts.length);
   for(const p of pts)near(p[1]-y,expected);
   const mesh=v.working.surfaces.filter(f=>f.entity_id===id).flatMap(f=>f.pts);
   assert.ok(mesh.length);for(const p of mesh)near(p[1]-y,expected);
  }
  const dims=v.working.architectural_plan.room_dimensions.filter(q=>q.dimension_kind==='cupboard_clear_depth');
  assert.equal(dims.length,2);
  for(const q of dims){near(q.b[1]-q.a[1],expected);near(q.length_mm,expected);}
  const floor=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===3).geometry.floor_id);
  const rear=face('face-3437056');
  for(const x of [Math.min(...rear.map(p=>p[0])),Math.max(...rear.map(p=>p[0]))])assert.ok(floor.rings.flat().some(p=>Math.abs(p[0]-x)<.001&&Math.abs(p[1]-inner-expected)<.001),'Small cupboard rear not shared with floor');
  for(const q of r.wall_floor_intersection_audit.filter(q=>[3,5,9].includes(q.room_id)))assert.equal(q.section_overlaps.length,0);
 };
 verifyDepth(db,view,595);
 const fixture=JSON.parse(read('apartment-db.json')),v={};
 fixture.records.rooms.find(q=>q.id===9).measurement.entry_cupboard_wall.cupboard_internal_depth_mm=605;
 win.HomeTwinWorking.openDatabase(v,fixture);verifyDepth(fixture,v,605);
 const again={};win.HomeTwinWorking.openDatabase(again,fixture);verifyDepth(fixture,again,605);
}
console.log('Both corridor cupboard clear depths, physical meshes, floor, dimensions, mutation and reopening verified');


// A covered archival office return must not create a second rendered skin.
// Keep its source triangles; verify actual coverage, mutation and reopening.
{
 const verify=(d,v)=>{
  const r=d.records,src=r.architecture.find(q=>q.id==='face-3439142'),ret=r.architecture.find(q=>q.id==='working-face-2');
  assert.ok(src&&ret&&src.triangles.length,'Keep the archived source geometry');
  const pts=ret.triangles.flat(),y=pts[0][1],lo=j=>Math.min(...pts.map(p=>p[j])),hi=j=>Math.max(...pts.map(p=>p[j]));
  assert.ok(src.triangles.flat().every(p=>Math.abs(p[1]-y)<=.01&&p[0]>=lo(0)&&p[0]<=hi(0)&&p[2]>=lo(2)&&p[2]<=hi(2)),'Archived return must be fully covered before suppression');
  assert.equal(src.render_suppressed_by,ret.id);
  assert.equal(v.working.surfaces.filter(q=>q.entity_id===src.id).length,0,'Duplicate office return skin');
  assert.equal(v.working.surfaces.filter(q=>q.entity_id===ret.id).length,2,'Working return must remain intact');
  assert.equal(r.office_living_partition_audit.hidden_closure_verified,false);
 };
 verify(db,view);
 const fixture=JSON.parse(read('apartment-db.json')),v={};
 fixture.survey.living_main_zone_depth.value_mm+=20;
 win.HomeTwinWorking.openDatabase(v,fixture);verify(fixture,v);
 const again={};win.HomeTwinWorking.openDatabase(again,fixture);verify(fixture,again);
 const shifted=JSON.parse(read('apartment-db.json')),sv={};
 shifted.records.architecture.find(q=>q.id==='face-3439142').triangles=shifted.records.architecture.find(q=>q.id==='face-3439142').triangles.map(t=>t.map(p=>[p[0],p[1]-.1,p[2]]));
 win.HomeTwinWorking.openDatabase(sv,shifted);
 assert.ok(sv.working.surfaces.some(q=>q.entity_id==='face-3439142'),'Uncovered source must remain visible');
}
console.log('Office return overlap, source preservation, mutation, reopening and negative control verified');



// Zone 5: exact upper wall continuation derived from the two ceiling planes.
{
 const verify=(d,v)=>{
  const r=d.records,a=r.large_cupboard_outer_height_audit,obs=d.survey.large_cupboard_foam_block_topology;
  if(!obs?.full_height_wall_confirmed||!obs.vertical_continuity_behind_separator){assert.equal(a,undefined);return;}
  assert.equal(a.wardrobe_ceiling_z_mm-a.floor_z_mm,r.rooms.find(q=>q.id===9).measurement.height_mm);
  assert.equal(a.ceiling_z_mm-a.floor_z_mm,d.survey.uniform_finished_ceiling.height_mm);
  for(const [id,Z] of [['ceiling-room-3',a.ceiling_z_mm],['ceiling-room-9',a.wardrobe_ceiling_z_mm]])assert.ok(r.architecture.find(q=>q.id===id).triangles.flat().every(p=>Math.abs(p[2]-Z)<1e-6));
  assert.equal(a.common_ceiling,Math.abs(a.ceiling_z_mm-a.wardrobe_ceiling_z_mm)<1e-6);
  for(const id of ['wall-section-3','wall-section-14'])assert.deepEqual(r.walls.find(q=>q.id===id).confirmed_finished_vertical_range_mm,a.common_ceiling?[a.floor_z_mm,a.ceiling_z_mm]:undefined);
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  assert.ok(a.hall_header&&a.hall_header.field_verified===false,'C05 hall header evidence');
  const header=a.hall_header,source=r.architecture.find(q=>q.id==='face-3439833');
  assert.deepEqual(r.architecture.find(q=>q.id===header.id).color,source.color);
  assert.equal(header.span_mm[1],a.faces[1].span_mm[0]);
  for(const f of [...a.faces,header]){
   const other=1-f.axis,ts=v.working.surfaces.filter(q=>q.pts.every(p=>Math.abs(p[f.axis]-f.plane_mm)<1e-6));
   assert.ok(Math.abs(f.added_area_mm2-(f.span_mm[1]-f.span_mm[0])*a.extension_mm)<1e-6);
   for(let i=0;i<17;i++)for(let j=0;j<11;j++){
    const p=[f.span_mm[0]+(f.span_mm[1]-f.span_mm[0])*(i+.37)/17,a.archive_top_z_mm+a.extension_mm*(j+.41)/11];
    const hit=ts.filter(q=>{const ps=q.pts.map(p=>[p[other],p[2]]),sign=ps.map((u,k)=>cross(u,ps[(k+1)%ps.length],p));return sign.every(x=>x>1e-7)||sign.every(x=>x< -1e-7);});
    assert.equal(hit.length,1,'C05 outer height coverage '+f.id);assert.equal(hit[0].entity_id,f.id);
   }
  }
  assert.equal(a.concealed_upper_contact_verified,false);assert.equal(a.hidden_material_boundary_verified,false);
 };
 verify(db,view);
 const fixture=JSON.parse(read('apartment-db.json')),v={};
 fixture.survey.living_main_zone_depth.value_mm+=20;
 win.HomeTwinWorking.openDatabase(v,fixture);verify(fixture,v);
 const again={};win.HomeTwinWorking.openDatabase(again,fixture);verify(fixture,again);
 const a=db.records.large_cupboard_outer_height_audit;
 assert.throws(()=>verify(db,{...view,working:{...view.working,surfaces:view.working.surfaces.filter(q=>q.entity_id!==a.faces[0].id)}}),/C05 outer height coverage/);
 assert.throws(()=>verify(db,{...view,working:{...view.working,surfaces:view.working.surfaces.filter(q=>q.entity_id!==a.hall_header.id)}}),/C05 outer height coverage/);
 // Global working ceiling and independently measured wardrobe height may
 // differ in a mutation. Both actual planes must remain authoritative.
 const lower=JSON.parse(read('apartment-db.json')),lv={};lower.survey.uniform_finished_ceiling.height_mm-=20;
 win.HomeTwinWorking.openDatabase(lv,lower);verify(lower,lv);
 const la=lower.records.large_cupboard_outer_height_audit;
 assert.equal(la.ceiling_z_mm,a.ceiling_z_mm-20);assert.equal(la.wardrobe_ceiling_z_mm,a.wardrobe_ceiling_z_mm);assert.equal(la.common_ceiling,false);
 const oldTop={...lv,working:{...lv.working,surfaces:lv.working.surfaces.map(q=>q.entity_id===la.faces[0].id?{...q,pts:q.pts.map(p=>p[2]===la.ceiling_z_mm?[p[0],p[1],p[2]-20]:p)}:q)}};
 assert.throws(()=>verify(lower,oldTop),/C05 outer height coverage/);
 win.HomeTwinWorking.openDatabase(lv,lower);verify(lower,lv);
 const unresolved=JSON.parse(read('apartment-db.json')),uv={};unresolved.survey.large_cupboard_foam_block_topology.full_height_wall_confirmed=false;
 win.HomeTwinWorking.openDatabase(uv,unresolved);verify(unresolved,uv);
}
console.log('C05 corridor ceiling outer skin and hall header: 561 probes, depth and ceiling mutations, reopen and negative controls passed');

// C05: archive and generated top caps must have one physical owner
// across their shared footprint. This is separate from hidden wall height.
{
 const verify=(d,v)=>{
  const r=d.records,a=r.wardrobe_right_cap_ownership_audit;
  assert.ok(a&&a.archive_owner_id==='face-3437199'&&a.generated_owner_id==='wall-living-right-near','C05 top cap ownership audit missing');
  const box=pts=>[Math.min(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1])),Math.max(...pts.map(p=>p[0])),Math.max(...pts.map(p=>p[1]))];
  const [x,y,X,Y]=box(r.uncertain_walls.find(q=>q.id===a.generated_owner_id).rings[0]),[bx,by,bX,bY]=box(r.walls.find(q=>q.id==='wall-section-14').rings[0]);
  const l=Math.max(x,bx),b=Math.max(y,by),h=Math.min(X,bX),H=Math.min(Y,bY);
  assert.deepEqual(a.overlap_xy_mm,[l,b,h,H]);
  assert.ok(Math.abs(a.removed_duplicate_area_mm2-(h-l)*(H-b))<1e-6);
  assert.ok(Math.abs(a.source_generated_area_mm2-a.retained_generated_area_mm2-a.removed_duplicate_area_mm2)<1e-6);
  assert.equal(a.material_boundary_verified,false);assert.equal(a.concealed_upper_contact_verified,false);
  const ts=v.working.surfaces.filter(q=>q.pts.every(p=>Math.abs(p[2]-a.plane_z_mm)<1e-8));
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const hit=(t,p)=>{const s=t.map((q,i)=>cross(q,t[(i+1)%t.length],p));return s.every(q=>q>1e-8)||s.every(q=>q< -1e-8);};
  const check=(l,b,h,H,id)=>{
   assert.ok(h>l&&H>b,'C05 invalid probe bounds');
   for(let i=0;i<17;i++)for(let j=0;j<19;j++){
    const p=[l+(h-l)*(i+.37)/17,b+(H-b)*(j+.41)/19];
    assert.deepEqual(ts.filter(q=>hit(q.pts,p)).map(q=>q.entity_id),[id],'C05 cap double ownership or gap');
   }
  };
  check(l,b,h,H,a.archive_owner_id);
  check(x,H,X,Y,a.generated_owner_id);
  check(h,y,X,H,a.generated_owner_id);
  check(bx+100,by,l,bY,a.archive_owner_id);
  const top=ts.filter(q=>q.entity_id===a.generated_owner_id),area=t=>Math.abs(cross(...t.pts))/2;
  assert.ok(Math.abs(top.reduce((n,t)=>n+area(t),0)-a.retained_generated_area_mm2)<1e-6,'C05 generated cap area');
  return a;
 };
 const before=verify(db,view),[x,y,X,Y]=before.overlap_xy_mm,z=before.plane_z_mm;
 const extra={entity_id:before.generated_owner_id,kind:'wall',pts:[[x,y,z],[X,y,z],[X,Y,z]]};
 const bad={...view,working:{...view.working,surfaces:[...view.working.surfaces,extra]}};
 assert.throws(()=>verify(db,bad),/C05 cap double ownership or gap/);
 const missing={...view,working:{...view.working,surfaces:view.working.surfaces.filter(q=>q.entity_id!==before.archive_owner_id)}};
 assert.throws(()=>verify(db,missing),/C05 cap double ownership or gap/);
 const fixture=JSON.parse(read('apartment-db.json')),changed={};
 fixture.survey.living_main_zone_depth.value_mm+=20;
 win.HomeTwinWorking.openDatabase(changed,fixture);assert.deepEqual(verify(fixture,changed),before,'C05 cap depends on unrelated wardrobe datum');
 win.HomeTwinWorking.openDatabase(changed,fixture);assert.deepEqual(verify(fixture,changed),before,'C05 cap changes on reopen');
}
console.log('C05 cross-ID top cap: 1292 probes, area conservation, depth mutation, reopen and negative controls passed');

// Right wall and foam-block overlap: exclude only the internal side intervals
// evidenced by existing cupboard rear faces, not an assumed full-height wall.
{
 const verify=(d,v)=>{
  const r=d.records,c=r.wardrobe_right_contact_audit,a=c.block_contact_audit;
  const block=r.walls.find(q=>q.id==='wall-section-14'),right=r.uncertain_walls.find(q=>q.id==='wall-living-right-near');
  const span=(pts,j)=>[Math.min(...pts.map(p=>p[j])),Math.max(...pts.map(p=>p[j]))];
  const [x,X]=span(block.rings.flat(),0),[y,Y]=span(block.rings.flat(),1),[rx,rX]=span(right.rings.flat(),0);
  assert.ok(x<rx&&rx<X&&X<rX);
  assert.ok(Math.abs(a.overlap_plan_area_mm2-(X-rx)*(Y-y))<1e-5);
  const ranges=['face-3439827','face-3437045'].map(id=>span(r.architecture.find(q=>q.id===id).triangles.flat(),2));
  assert.deepEqual(a.archive_z_ranges_mm,ranges);
  const confirmed=d.survey.large_cupboard_foam_block_topology?.full_height_wall_confirmed===true&&d.survey.large_cupboard_foam_block_topology?.vertical_continuity_behind_separator===true;
  assert.equal(a.owner_confirmed_continuity,confirmed);
  assert.deepEqual(a.supported_z_ranges_mm,confirmed?[[ranges[0][0],ranges[1][1]]]:ranges);
  const surfaces=v.working.surfaces.filter(q=>q.entity_id===right.id&&q.pts.every(p=>Math.abs(p[0]-rx)<1e-5));
  const has=(yy,z)=>surfaces.some(q=>{const [l,h]=span(q.pts,1),[b,t]=span(q.pts,2);return yy>l+1e-6&&yy<h-1e-6&&z>b+1e-6&&z<t-1e-6;});
  for(const [lo,hi] of ranges)for(const t of [.1,.5,.9]){
   const z=lo+(hi-lo)*t;
   assert.ok(!has((y+Y)/2,z),'Internal right wall/block surface survives at '+z);
   assert.ok(has(c.y_mm[1]+1,z),'Uncovered exterior side lost at '+z);
  }
  const middle=(ranges[0][1]+ranges[1][0])/2;
  assert.equal(has((y+Y)/2,middle),!confirmed,'Foam-block continuity at former unsupported band');
  if(confirmed){
   assert.equal(a.owner_observation_id,'HT-Z5-C05-PHOTO-01');
   assert.equal(a.owner_wall_height_mm,d.records.rooms.find(q=>q.id===9).measurement.height_mm);
   for(let i=0;i<17;i++)for(let j=0;j<11;j++)assert.ok(!has(y+(Y-y)*(i+.37)/17,ranges[0][1]+(ranges[1][0]-ranges[0][1])*(j+.41)/11),'Internal contact in confirmed continuous wall');
   assert.ok(has(c.y_mm[1]+1,middle),'Exterior surface lost in formerly unsupported band');
  }
  assert.equal(a.material_boundary_verified,false);
  assert.equal(a.full_height_verified,false);
 };
 verify(db,view);
 const fixture=JSON.parse(read('apartment-db.json')),v={};
 fixture.survey.living_main_zone_depth.value_mm+=20;
 win.HomeTwinWorking.openDatabase(v,fixture);verify(fixture,v);
 const again={};win.HomeTwinWorking.openDatabase(again,fixture);verify(fixture,again);
 const cupboard=JSON.parse(read('apartment-db.json')),cv={};
 cupboard.records.rooms.find(q=>q.id===9).measurement.entry_cupboard_wall.cupboard_internal_depth_mm=605;
 win.HomeTwinWorking.openDatabase(cv,cupboard);verify(cupboard,cv);
 const unresolved=JSON.parse(read('apartment-db.json')),uv={};
 if(unresolved.survey.large_cupboard_foam_block_topology){
  unresolved.survey.large_cupboard_foam_block_topology.full_height_wall_confirmed=false;
  unresolved.survey.large_cupboard_foam_block_topology.vertical_continuity_behind_separator=null;
  win.HomeTwinWorking.openDatabase(uv,unresolved);verify(unresolved,uv);
 }
}
console.log('Foam-block/right-wall contact intervals, owner-confirmed continuous band, negative evidence fixture, dimensions and reopening verified');


// Cabinet depth is owner data: only the derived mesh and footprint change.
// The hypothetical values below exist exclusively in disposable test copies.
{
 const verify=(d,v,depth,throat,status)=>{
  const w=d.records.rooms.find(q=>q.id===9),c=w.geometry.cabinet_reconstruction;
  assert.equal(w.measurement.cabinet_depth_mm,depth);
  const span=o=>[Math.min(...o.plan_rings.flat().map(p=>p[1])),Math.max(...o.plan_rings.flat().map(p=>p[1]))];
  const near=d.records.photo_objects.find(q=>q.id===15003),far=d.records.photo_objects.find(q=>q.id===15002);
  for(const o of [near,far]){
   const [lo,hi]=span(o);
   assert.ok(Math.abs(hi-lo-depth)<1e-6);
   assert.ok(Math.abs(o.parts[0][4]-depth)<1e-6);
   assert.ok(Math.abs(o.parts[2][4]-18)<1e-6,'Preserve modeled back panel thickness');
  }
  assert.ok(Math.abs(c.clearance_between_units_mm-(span(far)[0]-span(near)[1]))<1e-6);
  assert.ok(Math.abs(c.structural_throat_clear_mm-throat)<1e-6);
  assert.equal(c.geometry_constraint_status,status);
  assert.equal(w.measurement.opening_width_mm,780);
  assert.equal(w.measurement.length_mm,2635);
  assert.equal(w.measurement.width_mm,1610);
  assert.equal(w.measurement.entry_cupboard_wall.cupboard_internal_depth_mm,595);
  assert.equal(d.survey.living_main_zone_depth.value_mm,3657);
 };
 verify(db,view,585,780,'agrees');
 for(const [depth,throat,status] of [[580,780,'agrees'],[595,777.5,'unresolved_constraint_conflict']]){
  const fixture=JSON.parse(read('apartment-db.json')),v={};
  fixture.records.rooms.find(q=>q.id===9).measurement.cabinet_depth_mm=depth;
  win.HomeTwinWorking.openDatabase(v,fixture);verify(fixture,v,depth,throat,status);
  const again={};win.HomeTwinWorking.openDatabase(again,fixture);verify(fixture,again,depth,throat,status);
 }
}
console.log('Wardrobe cabinet depth, fixed owner measurements, passage and conflict detection verified');


// D03: preserve sampled diagnostics and certify the entire working leaf arc; pivot remains unmeasured.
{
 const audit=r.living_door_swing_audit,f=r.plan_features.find(q=>q.entity_id==='living-entry'&&q.kind==='door_opening_symbol');
 assert.equal(audit.field_verified,false);
 assert.deepEqual(audit.hinge_world_xy_mm,f.swing.points[0]);
 assert.deepEqual(audit.jamb_source_ids,f.frame_section_source_ids);
 assert.ok(audit.closed.jamb_overlap_mm2.every(x=>x<.01));
 // Independent integration of horizontal slices of the actual open polygon.
 const poly=f.open_leaf,j=f.jambs[1],x0=Math.min(...j.map(p=>p[0])),x1=Math.max(...j.map(p=>p[0])),y0=Math.min(...j.map(p=>p[1])),y1=Math.max(...j.map(p=>p[1]));
 let approx=0;const N=4000;
 for(let i=0;i<N;i++){const y=y0+(y1-y0)*(i+.5)/N,x=[];
  for(let k=0;k<poly.length;k++){const a=poly[k],b=poly[(k+1)%poly.length];if((a[1]>y)!==(b[1]>y))x.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));}
  if(x.length===2)approx+=Math.max(0,Math.min(x1,Math.max(...x))-Math.max(x0,Math.min(...x)))*(y1-y0)/N;
 }
 assert.ok(Math.abs(approx-audit.opened.jamb_overlap_mm2[1])<.1,'Independent actual open leaf/jamb area differs');
 assert.equal(audit.collision_detected,audit.max_sampled_overlap_mm2>.01);
 assert.ok(audit.max_sampled_overlap_mm2>=audit.opened.jamb_overlap_mm2[1]-.001);
 const proof=audit.continuous_clearance;
 assert.equal(proof.field_verified,false);assert.equal(proof.certified,true);
 const h=f.swing.points[0],radius=Math.max(...f.closed_leaf.map(p=>Math.hypot(p[0]-h[0],p[1]-h[1])));
 const left=Math.max(...f.jambs[0].map(p=>p[0])),right=Math.min(...f.jambs[1].map(p=>p[0]));
 assert.ok(Math.abs(proof.jambs[0].minimum_separation_lower_bound_mm-(h[0]-radius-left))<.001);
 assert.ok(Math.abs(proof.jambs[1].minimum_separation_lower_bound_mm-(right-h[0]))<.001);
 assert.ok(proof.jambs.every(j=>j.axis===0&&j.minimum_separation_lower_bound_mm>0));
 const bad=JSON.parse(JSON.stringify(f));bad.swing.points.forEach(p=>p[1]-=20);
 assert.equal(win.HomeTwinWorking.continuousLeafJambClearance(bad).certified,false);
 const fixture={swing:{points:[[0,0],[-10,1],[-10,-1]]},closed_leaf:[[-10,1],[-9,1],[-9,1.1],[-10,1.1]],jambs:[[[-10.03,-.5],[-10.01,-.5],[-10.01,.5],[-10.03,.5]],[[1,-1],[2,-1],[2,1],[1,1]]]};
 assert.equal(win.HomeTwinWorking.continuousLeafJambClearance(fixture).certified,false);

 const source=JSON.parse(read('apartment-db.json')),again={};win.HomeTwinWorking.openDatabase(again,source);
 assert.deepEqual(source.records.living_door_swing_audit,audit,'Swing diagnostic must be deterministic');
 console.log('Living leaf/jamb swing diagnostic (not acceptance):',JSON.stringify({status:audit.status,opened:audit.opened,max:audit.max_sampled_overlap_mm2}));
}


// E02: top caps are a union, not one overlapping rectangle per run.
{
 const verify=(r,id)=>{
  const item=r.architecture.find(q=>q.id==='common-baseboard-'+id),audit=item.corner_union_audit;
  assert.ok(audit.removed_overlap_mm2>0,'Expected physical strip overlap at corners');
  const z=Math.max(...item.triangles.flat().map(p=>p[2])),top=item.triangles.filter(t=>t.every(p=>p[2]===z));
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const topArea=top.reduce((n,t)=>n+Math.abs(cross(...t))/2,0);
  assert.ok(Math.abs(topArea-audit.union_area_mm2)<.01);
  const runs=item.runs,inside=p=>runs.some(({a,b,normal:n,projection_mm:t})=>{const x=b[0]-a[0],y=b[1]-a[1],L=Math.hypot(x,y),u=((p[0]-a[0])*x+(p[1]-a[1])*y)/L,v=(p[0]-a[0])*n[0]+(p[1]-a[1])*n[1];return u>0&&u<L&&v>0&&v<t;});
  for(const e of audit.boundary){const a=e.a,b=e.b,x=b[0]-a[0],y=b[1]-a[1],L=Math.hypot(x,y),m=a.map((v,i)=>(v+b[i])/2),n=[-y/L*1e-5,x/L*1e-5];assert.notEqual(inside(m.map((v,i)=>v+n[i])),inside(m.map((v,i)=>v-n[i])),'Internal skirting face');}
  for(const t of top){const m=[0,1].map(k=>(t[0][k]+t[1][k]+t[2][k])/3);assert.ok(inside(m),'Top outside run footprints');}
  assert.equal(item.working_height_mm,r.baseboard_standard.working_height_mm);
  assert.ok(runs.every(q=>q.projection_mm===r.baseboard_standard.projection_mm));
  return audit;
 };
 const first=[5,9].map(id=>verify(r,id)),source=JSON.parse(read('apartment-db.json')),again={};win.HomeTwinWorking.openDatabase(again,source);
 assert.deepEqual([5,9].map(id=>verify(source.records,id)),first);
 console.log('Living/wardrobe skirting union passed');
}


// Corridor: equal-height and independently measured height-step cases.
{
 const verify=(r)=>{
  const items=['entrance-photo-baseboards','common-baseboard-3'].map(id=>r.architecture.find(q=>q.id===id));
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const area=t=>Math.abs(cross(...t))/2;
  const contains=(p,q,eps)=>{const {a,b,normal:n,projection_mm:t}=q,x=b[0]-a[0],y=b[1]-a[1],L=Math.hypot(x,y),u=((p[0]-a[0])*x+(p[1]-a[1])*y)/L,v=(p[0]-a[0])*n[0]+(p[1]-a[1])*n[1];return u>=eps&&u<=L-eps&&v>=eps&&v<=t-eps;};
  for(const item of items){
   const audit=item.corner_union_audit,z=Math.max(...item.triangles.flat().map(p=>p[2])),top=item.triangles.filter(t=>t.every(p=>p[2]===z));
   assert.ok(audit.input_strip_area_mm2>audit.own_union_area_mm2);
   assert.ok(Math.abs(top.reduce((n,t)=>n+area(t),0)-audit.exposed_top_area_mm2)<.01);
   for(const t of top){const m=[0,1].map(k=>(t[0][k]+t[1][k]+t[2][k])/3);assert.ok(item.runs.some(q=>contains(m,q,-1e-7)),'Corridor cap outside original strips '+JSON.stringify(m));}
   assert.ok(Math.abs(Math.max(...item.triangles.flat().map(p=>p[2]))-Math.min(...item.triangles.flat().map(p=>p[2]))-item.working_height_mm)<.01);
  }
  const sorted=items.slice().sort((a,b)=>b.working_height_mm-a.working_height_mm);
  const a=sorted[0],b=sorted[1],z=Math.max(...b.triangles.flat().map(p=>p[2]));
  for(const t of b.triangles.filter(t=>t.every(p=>p[2]===z))){const m=[0,1].map(k=>(t[0][k]+t[1][k]+t[2][k])/3);assert.ok(!a.runs.some(q=>contains(m,q,1e-7)),'Duplicated corridor top');}
  return items.map(q=>q.corner_union_audit);
 };
 const first=verify(r),source=JSON.parse(read('apartment-db.json')),again={};win.HomeTwinWorking.openDatabase(again,source);assert.deepEqual(verify(source.records),first);
 const changed=JSON.parse(read('apartment-db.json')),entry=changed.survey.photo_surveys.find(q=>q.feature_id==='apartment-entrance-zone');entry.baseboard.height_mm=70;
 win.HomeTwinWorking.openDatabase({},changed);verify(changed.records);
 assert.equal(changed.records.architecture.find(q=>q.id==='entrance-photo-baseboards').working_height_mm,70);
 assert.equal(changed.records.architecture.find(q=>q.id==='common-baseboard-3').working_height_mm,r.baseboard_standard.working_height_mm);
 console.log('Corridor skirting layered union, separate measured height and reopening passed');
}


// E03: do not expose an archived window section as a current dimension.
// Room opening, engineering window record, shared facade and dimension
// must all respond to the same actual geometry, never to a copied label.
{
 const verify=r=>{
  const room=r.rooms.find(q=>q.id===5),opening=room.geometry.openings.find(q=>q.id==='living-window'),window=r.windows.find(q=>q.id===3437783),s=window.working_section,d=id=>r.measurements.find(q=>q.id===id);
  const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' differs from '+b);
  assert.deepEqual(window.opening_geometry,opening);
  assert.equal(window.archive_opening_geometry.archive_reveal_mm,181);
  const box=opening.opening_bounds_world_mm;
  close(box[1],s.inside_plane_mm);close(box[4],s.outside_plane_mm);
  close(d(-9616).a[1],box[1]);close(d(-9616).b[1],box[4]);close(d(-9616).length_mm,window.depth);
  close(d(-9616).length_mm,Math.abs(s.outside_plane_mm-s.inside_plane_mm));
  assert.equal(d(-9616).observed_mm,null);
  assert.equal(d(-9616).archive_dimension.length_mm,181);
  const core=r.walls.find(q=>q.id==='wall-living-right-core'),pts=core.rings.flat(),span=k=>Math.max(...pts.map(p=>p[k]))-Math.min(...pts.map(p=>p[k]));
  close(d(-9601).length_mm,span(1));close(d(-9602).length_mm,span(0));
  return d(-9616).length_mm;
 };
 const before=verify(r),fixture=JSON.parse(read('apartment-db.json'));
 fixture.records.rooms.find(q=>q.id===4).measurement.exterior_wall_defaults.external_reveal_mm+=10;
 win.HomeTwinWorking.openDatabase({},fixture);assert.ok(Math.abs(verify(fixture.records)-before-10)<.001,'Common facade mutation did not update living window dimension');
 const again=JSON.parse(read('apartment-db.json'));win.HomeTwinWorking.openDatabase({},again);assert.equal(verify(again.records),before);
 console.log('Living window section, current dimension, archive and common wall dimensions passed');
}



}else if(shard==='room-regressions'){
{
 const checkShower=(db,view)=>{
  const room=db.records.rooms.find(q=>q.id===6),g=room.geometry,m=room.measurement,rows=db.records.elevations.filter(e=>e.geometry?.room_id===6);
  assert.equal(rows.length,4,'Four room-specific shower elevations');
  assert.equal(g.ceiling.height_mm,m.finished_ceiling_mm);
  for(const a of g.shower_elevation_audit){
   const el=rows.find(e=>e.id===a.id);
   assert.ok(el&&el.geometry.height===m.finished_ceiling_mm&&el.geometry.width===a.width_mm);
   assert.equal(view.engineering.face_to_wall[String(el.geometry.faces[0])],a.id);
   const area=el.geometry.details.filter(d=>d.kind==='wall').reduce((n,d)=>{const u=d.ring.map(p=>p[0]),v=d.ring.map(p=>p[1]);return n+(Math.max(...u)-Math.min(...u))*(Math.max(...v)-Math.min(...v));},0);
   assert.ok(Math.abs(area-a.source_wall_area_mm2)<.1,'Elevation does not conserve projected physical wall area '+a.id);
   assert.equal(el.geometry.field_verified,false);
  }
  const door=rows.find(e=>e.geometry.side==='entry').geometry.opening;
  assert.ok(door&&door.kind==='door'&&door.entity_id==='shower-entry');
  const plan=db.records.final_room_area_audit.find(x=>x.room_id===6);
  assert.ok(Math.abs(plan.plan_m2-plan.floor_mesh_m2)<1e-9);
  // The door recess is outside the gross ceiling footprint. The lamp holes
  // are inside it and must be accounted for separately, not hidden by tolerance.
  const ceiling=db.records.architecture.find(x=>x.id==='ceiling-room-6');
  const profile=room.ceiling_construction.photo_preview_luminaires;
  const projected=ts=>ts.reduce((n,[a,b,c])=>n+Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2e6,0);
  const close=(a,b,label)=>assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-9,label+': '+a+' / '+b);
  assert.equal(ceiling.openings.length,profile.actual_count??profile.observed_count_minimum);
  let holes=0;
  for(const [i,o] of ceiling.openings.entries()){
   const f=g.ceiling.luminaire_layout.fixtures[i],ring=o.ring_mm;
   assert.equal(o.id,f.id+'-aperture');
   assert.equal(o.field_verified,false);
   assert.equal(ring.length,48);
   assert.deepEqual(ring.map(p=>p.slice(0,2)),f.aperture_ring);
   assert.ok(ring.every(p=>p[2]===g.ceiling.world_z_mm));
   assert.deepEqual(o.center_mm,[...f.working_center_xy_mm,g.ceiling.world_z_mm]);
   assert.equal(o.diameter_mm,profile.working_outer_diameter_mm);
   const area=projected(ring.slice(1,-1).map((_,j)=>[ring[0],ring[j+1],ring[j+2]]));
   close(area,o.area_mm2/1e6,'Shower aperture polygon');
   close(area,48*(o.diameter_mm/2)**2*Math.sin(2*Math.PI/48)/2e6,'Shower aperture diameter');
   holes+=area;
  }
  close(plan.ceiling_mesh_m2,projected(ceiling.triangles),'Shower ceiling net mesh');
  const rendered=view.working.surfaces.filter(x=>x.entity_id===ceiling.id);
  const triangleKey=t=>JSON.stringify(t.map(p=>p.join(',')).sort());
  assert.deepEqual(rendered.map(s=>triangleKey(s.pts)).sort(),ceiling.triangles.map(triangleKey).sort(),'Every ceiling partition cell must survive the display pipeline');
  assert.ok(ceiling.triangles.every(t=>projected([t])*1e6>=.01),'Canonical ceiling triangulation must not create subthreshold slivers');
  assert.equal(new Set(rendered.map(s=>triangleKey(s.pts))).size,rendered.length,'Duplicate shower ceiling triangles');
  close(plan.ceiling_mesh_m2,projected(rendered.map(x=>x.pts)),'Shower rendered net ceiling');
  close(plan.ceiling_openings_m2,holes,'Shower aperture area schedule');
  close(g.ceiling.preview_apertures_area_mm2/1e6,holes,'Shower removed mesh area');
  close(plan.ceiling_gross_projected_m2,plan.ceiling_mesh_m2+holes,'Shower gross ceiling');
  close(plan.ceiling_gross_projected_m2,g.ceiling.area_m2,'Shower gross canonical footprint');
  close(plan.plan_m2-plan.ceiling_gross_projected_m2,g.ceiling.door_recess_excluded_area_m2,'Shower doorway recess');
  close(plan.ceiling_gross_minus_plan_m2,-g.ceiling.door_recess_excluded_area_m2,'Shower gross minus plan');
  close(plan.ceiling_minus_plan_m2,-g.ceiling.door_recess_excluded_area_m2-holes,'Shower net minus plan');
  assert.ok(g.ceiling.door_recess_excluded_area_m2>0);
  return rows.map(e=>({id:e.id,geometry:e.geometry,measurements:e.measurements}));
 };
 const before=checkShower(db,view);
 const originalSnapshot=JSON.stringify(before);
 const vanity=before.find(q=>q.id==='shower-elevation-vanity'),top=vanity.geometry.object_details.find(q=>q.id===16002),ring=top.rings[0],obs=db.records.rooms.find(q=>q.id===6).measurement.furniture_observations.countertop;
 assert.ok(Math.abs(Math.max(...ring.map(q=>q[1]))-obs.top_height_mm)<1e-8,'SH-Q08 elevation uses local finished floor');
 assert.ok(Math.abs(Math.min(...ring.map(q=>q[1]))-(obs.top_height_mm-obs.thickness_mm))<1e-8,'SH-Q08 underside elevation');
 assert.ok(Math.abs(Math.max(...ring.map(q=>q[0]))-vanity.geometry.width)<1e-8&&Math.abs(Math.max(...ring.map(q=>q[0]))-Math.min(...ring.map(q=>q[0]))-obs.width_mm)<1e-8,'SH-Q08 correct reversed elevation direction');
 const fixture=JSON.parse(read('apartment-db.json')),changed={};
 fixture.records.rooms.find(q=>q.id===6).measurement.finished_ceiling_mm+=10;
 win.HomeTwinWorking.openDatabase(changed,fixture);
 checkShower(fixture,changed);
 assert.ok(fixture.records.elevations.filter(e=>e.geometry?.room_id===6).every(e=>e.geometry.height===2490));
 const repeat={};win.HomeTwinWorking.openDatabase(repeat,db);
 assert.equal(JSON.stringify(before),originalSnapshot,'SH-Q08 previous elevation snapshot must not be mutated on reopen');
 assert.deepEqual(checkShower(db,repeat),before,'Shower derived elevations must be idempotent');
 // Change only the unmeasured working aperture diameter in an isolated source
 // fixture. Gross coverage must stay fixed; the net mesh and schedule must move.
 const altered=JSON.parse(read('apartment-db.json')),alteredView={};
 const alteredRoom=altered.records.rooms.find(q=>q.id===6);
 alteredRoom.ceiling_construction.photo_preview_luminaires.working_outer_diameter_mm+=10;
 win.HomeTwinWorking.openDatabase(alteredView,altered);
 checkShower(altered,alteredView);
 const oldArea=db.records.final_room_area_audit.find(x=>x.room_id===6),newArea=altered.records.final_room_area_audit.find(x=>x.room_id===6);
 assert.ok(Math.abs(oldArea.ceiling_gross_projected_m2-newArea.ceiling_gross_projected_m2)<1e-9);
 assert.ok(newArea.ceiling_openings_m2>oldArea.ceiling_openings_m2);
 assert.ok(newArea.ceiling_mesh_m2<oldArea.ceiling_mesh_m2);
 assert.ok(Math.abs(oldArea.ceiling_mesh_m2-newArea.ceiling_mesh_m2-(newArea.ceiling_openings_m2-oldArea.ceiling_openings_m2))<1e-9);
 console.log('SH-04/05/16: shower elevations, gross/net ceiling coverage, aperture polygons, rendered mesh, height/diameter mutations and reload passed');
}


{
 // SH-14: use the same physical module and texture grouping in both 3D views.
 const walkWindow={},mod={exports:{}};
 new Function('window','module',read('walk-camera.js'))(walkWindow,mod);
 const group=mod.exports.surfaceGroup||walkWindow.HomeTwinWalk.surfaceGroup;
 const p=db.records.shower_finish_preview,faces=view.working.surfaces.filter(f=>p.source_surface_ids.includes(f.entity_id));
 const tile=faces.filter(f=>f.finish_role==='tile'),grout=faces.filter(f=>f.finish_role==='grout');
 assert.ok(tile.length&&grout.length,'Shower ceramic/grout roles missing');
 assert.deepEqual(new Set(tile.map(group)),new Set(['shower-stone-floor','shower-stone-wall-x','shower-stone-wall-y']));
 assert.ok(grout.every(f=>!group(f).startsWith('shower-stone-')),'Grout must not get stone raster');
 const f=db.records.floor_finishes.find(f=>f.id==='shower-floor-tile'),w=db.records.wall_finishes.find(f=>f.id==='shower-wall-tile');
 assert.equal(f.texture_asset,w.texture_asset);assert.equal(f.photo_texture.variants,2);
 assert.equal(f.photo_texture.grout_baked_into_texture,false);
 assert.ok(read(f.texture_asset).startsWith('data:image/jpeg;base64,/9j/'));
 assert.deepEqual(p.floor_pitch_mm,[601,601]);assert.deepEqual(p.wall_pitch_mm,[601,601]);
 console.log('SH-14: shared photo-atlas grouping and separate grout passed');
}

// Independently compare the photo datum to the actual installed casing.
{
 const datum=r.wardrobe_photo_datum_audit,obs=db.survey.additional_surveys.find(q=>q.id==='wardrobe');
 if(obs.length_reference.photo_observation?.physical_reference_identified){
  assert.ok(datum);
  const pts=view.working.surfaces.filter(q=>q.entity_id===datum.casing_id).flatMap(q=>q.pts);
  const door=r.plan_features.find(q=>q.entity_id==='living-entry'&&q.kind==='door_opening_symbol');
  const c=door.casings.find(q=>q.entity_id===datum.casing_id);
  const y=Math.max(...pts.map(p=>p[1])),x=Math.max(...pts.map(p=>p[0]));
  const wall=view.working.surfaces.filter(q=>q.entity_id===datum.wall_id).flatMap(q=>q.pts);
  const near=(a,b)=>assert.ok(Math.abs(a-b)<.00001);
  assert.ok(pts.length&&wall.length&&c);
  near(y,Math.max(...c.points.map(p=>p[1])));
  near(datum.visible_corner_xy_mm[1],y);
  near(datum.edge_to_wall_gap_mm,Math.abs(wall[0][0]-x));
  near(datum.physical_length_residual_mm,r.rooms.find(q=>q.id===9).geometry.bounds[3]-y-(obs.wall_segment_observation?.value_mm??obs.length_mm));
  if(obs.wall_segment_observation){assert.equal(datum.measurement_scope,'wall_segment_not_room_length');assert.equal(datum.observed_wall_segment_mm,obs.wall_segment_observation.value_mm);assert.equal(datum.measured_room_length_mm,null);assert.equal(r.measurements.find(q=>q.id===-9201).observed_mm,null);}
  assert.equal(datum.status,Math.abs(datum.physical_length_residual_mm)<.01&&datum.edge_to_wall_gap_mm<.01&&datum.plan_matches_mesh&&datum.edge_on_wall_return?'geometry_agrees_with_photo_datum':'unresolved_physical_datum_conflict');
  assert.equal(datum.field_verified,false);
 }
}
console.log('Photo-identified wardrobe reference checked against installed casing triangles');
{
 const o=db.survey.living_main_zone_depth.direct_window_to_casing_observation;
 if(o?.reference_status==='owner_rejected_window_to_casing_reference_other_wall_segment_unbound'){
  const check=(R,source)=>{
   const a=R.living_direct_window_to_casing_audit;
   assert.equal(a.observation_id,source.id);assert.equal(a.observed_mm,source.value_mm);
   assert.equal(a.status,'unbound_other_wall_segment');assert.deepEqual(a.source_ids,[]);
   assert.equal(a.actual_mm,null);assert.equal(a.residual_mm,null);assert.equal(a.required_casing_y_mm,null);
   assert.equal(a.same_scope_as_other_chains,false);assert.equal(a.geometry_translation_authorized,false);
   return a;
  };
  check(r,o);
  const fixture=JSON.parse(read('apartment-db.json')),v={};
  const source=fixture.survey.living_main_zone_depth.direct_window_to_casing_observation;source.value_mm+=10;
  win.HomeTwinWorking.openDatabase(v,fixture);const changed=check(fixture.records,source);
  assert.deepEqual(v.working.architectural_plan,view.working.architectural_plan,'Unbound wall length cannot move plan geometry');
  assert.deepEqual(v.working.surfaces,view.working.surfaces,'Unbound wall length cannot move 3D surfaces');
  const snap=JSON.stringify(changed);win.HomeTwinWorking.openDatabase(v,fixture);
  assert.equal(JSON.stringify(check(fixture.records,source)),snap);
  console.log('HT-Z2-B01-11 corrected scope, unbound source mutation and reopen PASS');
 }else if(o){
  const check=(R,V,source)=>{
   const a=R.living_direct_window_to_casing_audit,pts=id=>V.working.surfaces.filter(x=>x.entity_id===id).flatMap(x=>x.pts);
   const actual=Math.min(...pts(a.source_ids[0]).map(p=>p[1]))-Math.max(...pts(a.source_ids[1]).map(p=>p[1]));
   assert.equal(a.observation_id,source.id);assert.equal(a.observed_mm,source.value_mm);
   assert.ok(Math.abs(actual-a.actual_mm)<1e-6);assert.ok(Math.abs(a.residual_mm-(actual-source.value_mm))<1e-6);
   assert.equal(a.geometry_translation_authorized,false);return a;
  };
  const a=check(r,view,o);
  const fixture=JSON.parse(read('apartment-db.json')),v={};
  const source=fixture.survey.living_main_zone_depth.direct_window_to_casing_observation;source.value_mm+=10;
  win.HomeTwinWorking.openDatabase(v,fixture);const changed=check(fixture.records,v,source);
  assert.equal(changed.actual_mm,a.actual_mm);assert.equal(changed.residual_mm,a.residual_mm-10);
  assert.equal(changed.required_casing_y_mm,a.required_casing_y_mm-10);
  const snap=JSON.stringify(changed);win.HomeTwinWorking.openDatabase(v,fixture);assert.equal(JSON.stringify(check(fixture.records,v,source)),snap);
  console.log('HT-Z2-B01-11 direct owner length, actual surfaces, mutation and reopen PASS');
 }
}

{
 const q=r.living_measured_casing_audit;
 if(q){
  const check=(R,V)=>{
   const a=R.living_measured_casing_audit,pts=id=>V.working.surfaces.filter(x=>x.entity_id===id).flatMap(x=>x.pts);
   const lo=Math.min(...pts(a.source_ids[0]).map(p=>p[1])),hi=Math.max(...pts(a.source_ids[1]).map(p=>p[1]));
   const frame=R.photo_objects.find(x=>x.id===13101).parts.find(p=>p[3]===35&&p[4]===26&&p[5]>400)[1];
   const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,'Living casing independent physical plane');
   near(a.actual_depth_mm,hi-lo);near(hi-lo,a.observed_depth_mm);near(a.actual_signed_offset_mm,frame-lo);near(frame-lo,a.observed_signed_offset_mm);
   if(a.office_span){const c=a.office_span,office=Math.min(...pts(c.source_id).map(p=>p[1]));
    near(c.actual_span_mm,office-lo);near(c.residual_mm,office-lo-c.observed_span_mm);near(c.required_office_casing_to_common_window_mm,R.living_measured_depth_audit.window_wall_y_mm-c.required_office_casing_y_mm);assert.ok(c.plan_matches_mesh);}near(a.depth_residual_mm,hi-lo-a.observed_depth_mm);near(a.offset_residual_mm,frame-lo-a.observed_signed_offset_mm);
   near(a.remaining_chain_residual_mm,R.living_measured_depth_audit.required_reference_corner_y_mm-frame+a.observed_signed_offset_mm-a.observed_depth_mm);
   assert.ok(a.plan_matches_mesh);assert.equal(a.field_verified,false);return a;
  };
  check(r,view);
  const fixture=JSON.parse(read('apartment-db.json')),v={};
  const source=fixture.survey.additional_surveys.find(x=>x.id==='wardrobe').length_reference.corridor_photo_observation;
  source.casing_outer_to_outer_depth_mm+=10;source.corridor_casing_to_cupboard_frame_signed_offset_mm+=3;
  if(source.office_to_living_corridor_casing_span_mm!=null)source.office_to_living_corridor_casing_span_mm+=5;
  win.HomeTwinWorking.openDatabase(v,fixture);const a=check(fixture.records,v);
  assert.ok(Math.abs(a.remaining_chain_residual_mm-q.remaining_chain_residual_mm+7)<1e-6,'Measured casing target must track both independent observations');
  assert.ok(Math.abs(a.actual_depth_mm-q.actual_depth_mm-10)<1e-6,'Measured depth must rebuild actual frame');
  if(q.office_span)assert.ok(Math.abs(a.office_span.residual_mm-q.office_span.residual_mm+5-3)<1e-6,'Casing separation audit must depend on owner span and casing offset');
  const snapshot=JSON.stringify(a);win.HomeTwinWorking.openDatabase(v,fixture);assert.equal(JSON.stringify(check(fixture.records,v)),snapshot,'Measured casing audit must be idempotent');
  assert.throws(()=>check(r,{working:{...view.working,surfaces:view.working.surfaces.map(x=>x.entity_id===q.source_ids[0]?{...x,pts:x.pts.map(p=>[p[0],p[1]+1,p[2]])}:x)}}),/Living casing independent physical plane/);
 }
}
console.log('Living owner-measured casing depth and cupboard plane audited from actual mesh, mutation/reopen and negative fixture');

// HT-Z2-B01-05: independently measure actual mesh/floor endpoints, not a copied audit.
{
 const source=db.survey.additional_surveys.find(q=>q.id==='wardrobe').length_reference.corridor_photo_observation;
 if(source.office_installation_depth_observation){
  const check=(D,V)=>{
   const a=D.records.living_measured_casing_audit.office_installation_depth;
   const s=D.survey.additional_surveys.find(q=>q.id==='wardrobe').length_reference.corridor_photo_observation;
   const pts=id=>V.working.surfaces.filter(x=>x.entity_id===id).flatMap(x=>x.pts);
   const casing=Math.min(...pts(a.source_ids[0]).map(p=>p[1])),wall=Math.min(...pts(a.source_ids[1]).map(p=>p[1]));
   const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,'Office installation independent mesh constraint');
   near(a.observed_mm,s.office_installation_depth_mm);near(a.actual_mm,wall-casing);near(wall-casing,s.office_installation_depth_mm);near(a.residual_mm,0);
   const span=s.office_to_living_corridor_casing_span_mm,wardrobe=D.survey.additional_surveys.find(q=>q.id==='wardrobe').length_mm;
   near(a.required_office_length_if_common_facade_mm,D.survey.living_main_zone_depth.value_mm+wardrobe+s.casing_outer_to_outer_depth_mm-span-s.office_installation_depth_mm);
   const c=a.longitudinal_closure,officeFloor=D.records.floors.find(q=>q.id===c.office_floor_id),livingFloor=D.records.floors.find(q=>q.id===c.living_floor_id);
   const maxY=f=>Math.max(...f.rings.flat().map(p=>p[1]));
   const O=maxY(officeFloor),L=maxY(livingFloor),owner=D.survey.plan.length_mm;
   near(c.office_window_plane_y_mm,O);near(c.living_window_plane_y_mm,L);
   near(c.actual_office_length_mm,O-wall);near(a.working_office_length_mm,O-wall);
   near(c.owner_working_length_mm,owner);assert.equal(c.owner_length_status,D.survey.plan.length_status);
   near(c.actual_window_plane_offset_mm,O-L);
   near(c.required_window_plane_offset_mm,owner-a.required_office_length_if_common_facade_mm);
   near(c.required_office_window_plane_y_mm,L+c.required_window_plane_offset_mm);
   near(c.window_plane_offset_residual_mm,O-L-c.required_window_plane_offset_mm);
   near(c.required_office_inner_if_window_fixed_y_mm,O-owner);
   near(a.conditional_length_delta_mm,a.required_office_length_if_common_facade_mm-(O-wall));
   assert.equal(c.common_facade_field_verified,false);
   const alignment=D.survey.office_living_facade_alignment;
   if(alignment){
    const q=c.relative_alignment,officePlane=Math.min(...pts(q.office_face_id).map(p=>p[1])),livingPlane=Math.min(...pts(q.living_face_id).map(p=>p[1]));
    assert.equal(q.observation_id,alignment.id);assert.equal(q.source_status,alignment.source_status);
    near(q.expected_offset_mm,alignment.offset_mm);near(q.actual_offset_mm,officePlane-livingPlane);
    near(q.residual_mm,officePlane-livingPlane-alignment.offset_mm);
    near(q.office_floor_contact_residual_mm,O-officePlane);near(q.living_floor_contact_residual_mm,L-livingPlane);
    near(c.required_length_from_confirmed_relative_alignment_mm,a.required_office_length_if_common_facade_mm+alignment.offset_mm);
    near(c.working_length_residual_mm,O-wall-c.required_length_from_confirmed_relative_alignment_mm);
    near(c.approximate_chain_residual_mm,owner-c.required_length_from_confirmed_relative_alignment_mm);
    assert.equal(q.absolute_world_coordinates_measured,false);
    if(D.survey.side_window.frame_width_observation?.source_status==='owner_confirmed_exact'){
     const side=D.survey.side_window,b=c.datum_resolution;
     const sideLength=side.end_corner_to_window_mm+side.frame_width_mm+side.window_to_entrance_wall_mm;
     const conditional=D.survey.living_main_zone_depth.value_mm+wardrobe+s.casing_outer_to_outer_depth_mm-span-s.office_installation_depth_mm+alignment.offset_mm-sideLength;
     near(b.conditional_length_difference_mm,conditional);
     near(b.side_chain_near_minus_door_wall_if_shared_far_and_casing_datum_mm,conditional);
     near(b.casing_minus_wardrobe_datum_if_side_chain_same_end_planes_mm,conditional);
     assert.equal(b.assumption_field_verified,false);
     const nearCheck=D.survey.plan.near_wall_alignment_2026_12_17;
     if(nearCheck?.source_status==='owner_confirmed_relative_alignment'){
      const a=b.near_wall_alignment,sideNear=Math.min(...pts('office-envelope-left-pier-0').map(v=>v[1]));
      assert.equal(a.observation_id,nearCheck.id);
      near(a.observed_mm,nearCheck.offset_mm);near(a.actual_mesh_mm,sideNear-wall);
      near(a.residual_mm,sideNear-wall-nearCheck.offset_mm);
      near(b.actual_side_chain_near_minus_door_wall_mm,nearCheck.offset_mm);
      near(b.remaining_casing_minus_wardrobe_datum_if_far_and_living_joint_shared_mm,conditional-nearCheck.offset_mm);
      assert.ok(b.source_observation_ids.includes(nearCheck.id));
      const joint=D.survey.living_main_zone_depth.shared_wardrobe_end_plane_observation;
      if(joint){assert.equal(b.shared_wardrobe_end_plane_observation_id,joint.id);near(b.confirmed_living_plus_wardrobe_mm,D.survey.living_main_zone_depth.value_mm+(D.survey.additional_surveys.find(q=>q.id==='wardrobe').wall_segment_observation?.value_mm??wardrobe));near(b.office_to_living_chain_mm,owner+s.office_installation_depth_mm+span-s.casing_outer_to_outer_depth_mm);near(b.common_end_chain_difference_mm,b.confirmed_living_plus_wardrobe_mm-b.office_to_living_chain_mm);}
     }else assert.equal(b.actual_side_chain_near_minus_door_wall_mm,null);
     assert.equal(b.actual_side_chain_far_minus_door_wall_mm,null);
     assert.equal(b.actual_casing_minus_wardrobe_datum_mm,null);
     assert.equal(b.geometry_translation_authorized,false);
     assert.ok(b.source_observation_ids.includes('HT-Z2-B01-06'));
     const authority=D.survey.plan.length_authority;
     if(authority?.source_status==='owner_directed_authoritative_length'){
      const fixed=c.owner_authoritative_length;
      assert.equal(fixed.observation_id,authority.id);
      near(fixed.target_mm,owner);near(fixed.actual_mm,O-wall);near(fixed.residual_mm,O-wall-owner);
      near(fixed.conditional_other_chain_mm,sideLength+conditional);
      assert.equal(fixed.conditional_other_chain_is_length_target,false);
      near(fixed.fixed_office_finished_near_y_mm,O-owner);
      near(fixed.candidate_office_casing_y_mm,O-owner-s.office_installation_depth_mm);
      near(fixed.candidate_living_hall_casing_y_mm,O-owner-s.office_installation_depth_mm-span);
      near(fixed.candidate_living_room_casing_y_mm,O-owner-s.office_installation_depth_mm-span+s.casing_outer_to_outer_depth_mm);
      near(fixed.candidate_casing_minus_conditional_wardrobe_datum_mm,fixed.candidate_living_room_casing_y_mm-D.records.living_measured_depth_audit.required_reference_corner_y_mm);
      assert.equal(fixed.candidate_coordinates_field_verified,false);
      assert.equal(fixed.geometry_translation_authorized,false);
      assert.equal(b.status,'owner_length_confirmed_reference_chain_unresolved');
      assert.equal(c.length_target_status,'owner_directed_authoritative_length_other_chain_diagnostic_only');
      const right=D.survey.plan.right_wall_check_2026_12_17;
      if(right){
       const obs=c.independent_right_wall_check,projection=D.records.baseboard_standard.projection_mm;
       const measured=right.components_mm.reduce((a,b)=>a+b,0)+2*projection;
       const f=officeFloor.rings[0],nearRight=f.reduce((a,b)=>b[1]<a[1]||b[1]===a[1]&&b[0]>a[0]?b:a),farRight=f.reduce((a,b)=>b[1]>a[1]||b[1]===a[1]&&b[0]>a[0]?b:a);
       const physical=Math.hypot(farRight[0]-nearRight[0],farRight[1]-nearRight[1]);
       assert.equal(obs.observation_id,right.id);near(obs.observed_finished_wall_length_mm,measured);near(obs.actual_finished_wall_length_mm,physical);
       near(obs.residual_mm,physical-measured);near(obs.opposite_wall_observation_difference_mm,owner-measured);
       assert.equal(obs.supersedes_authoritative_length,false);assert.equal(obs.geometry_translation_authorized,false);
       near(D.records.measurements.find(q=>q.id===-4).observed_mm,measured);
      }
     }else{
      assert.equal(b.status,Math.abs(conditional)<1e-6?'conditional_chain_closes_endpoints_unverified':'owner_advice_required_on_physical_endpoint_identity');
     }
    }
   }
   assert.equal(a.field_verified,false);return a;
  };
  const initial=check(db,view);
  const fixture=JSON.parse(read('apartment-db.json')),changed={};fixture.survey.additional_surveys.find(q=>q.id==='wardrobe').length_reference.corridor_photo_observation.office_installation_depth_mm+=10;
  win.HomeTwinWorking.openDatabase(changed,fixture);const a=check(fixture,changed);
  assert.ok(Math.abs(a.actual_mm-initial.actual_mm-10)<1e-6);assert.ok(Math.abs(a.residual_mm)<1e-6);assert.ok(Math.abs(a.actual_corridor_casing_y_mm-initial.actual_corridor_casing_y_mm+10)<1e-6);assert.ok(Math.abs(a.required_office_length_if_common_facade_mm-initial.required_office_length_if_common_facade_mm+10)<1e-6);
  assert.ok(Math.abs(a.longitudinal_closure.required_window_plane_offset_mm-initial.longitudinal_closure.required_window_plane_offset_mm-10)<1e-6);
  assert.equal(a.longitudinal_closure.actual_office_length_mm,initial.longitudinal_closure.actual_office_length_mm);
  const snapshot=JSON.stringify(a);win.HomeTwinWorking.openDatabase(changed,fixture);assert.equal(JSON.stringify(check(fixture,changed)),snapshot);
  assert.throws(()=>check(db,{working:{...view.working,surfaces:view.working.surfaces.map(x=>x.entity_id===initial.source_ids[0]?{...x,pts:x.pts.map(p=>[p[0],p[1]+1,p[2]])}:x)}}),/Office installation independent mesh constraint/);
  console.log('HT-Z2-B01-05: physical casing/wall endpoints, conditional longitudinal chain, mutation, reopen and negative mesh fixture PASS');
 }
}




// BR-03: provenance and common floor invariants, not a field survey.
{
 const source=db.survey.photo_surveys.find(q=>q.feature_id==='bedroom-photo-survey-2026-12-16');
 assert.ok(source&&source.room_id===1);
 assert.equal(source.source_refs.length,11);
 assert.equal(new Set(source.source_refs.map(q=>q.id)).size,11);
 assert.ok(source.source_refs.every(q=>/^[a-f0-9]{64}$/.test(q.sha256)&&q.bytes>0&&q.width>0&&q.height>0));
 assert.equal(source.original_photo_archive.binary_files_public_repo,false);
 const legacy=db.survey.photo_surveys.find(q=>q.room_id===1);
 assert.ok(legacy!==source&&legacy.door_photo_profile.owner_survey_2026_12_16);
 const room=r.rooms.find(q=>q.id===1),floor=r.floors.find(q=>q.id===room.geometry.floor_id);
 const triangleArea=t=>Math.abs((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]))/2;
 const structural=r.architecture.find(q=>q.id==='face-'+floor.id);
 const finish=view.working.surfaces.filter(q=>q.entity_id.startsWith('shared-wood-floor-1-'));
 assert.ok(structural.triangles.length&&finish.length);
 assert.ok(Math.abs(structural.triangles.reduce((a,t)=>a+triangleArea(t),0)/1e6-floor.area)<1e-8);
 assert.ok(Math.abs(finish.reduce((a,q)=>a+triangleArea(q.pts),0)/1e6-floor.area)<1e-8);
 assert.ok(Math.abs(room.geometry.area_m2-floor.area)<1e-8);
 assert.equal(new Set(finish.flatMap(q=>q.pts.map(v=>v[2]))).size,1);
 const owner=legacy.door_photo_profile.owner_survey_2026_12_16;
 const door=r.door_aperture_evidence.find(q=>q.entity_id==='bedroom-entry');
 assert.equal(door.clear_passage.width_mm,owner.clear_width_mm);
 assert.equal(door.clear_passage.residual_mm,0);
 assert.equal(door.concealed_structural_aperture.field_verified,false);
 const dims=view.working.architectural_plan.room_dimensions.filter(q=>q.room_id===1);
 assert.equal(dims.length,2);
 for(const d of dims)assert.ok(Math.abs(Math.hypot(d.a[0]-d.b[0],d.a[1]-d.b[1])-d.length_mm)<1e-8);
 console.log('BR-03: photo provenance, common floor area and measured door PASS');
}

{
 const o=r.rooms.find(q=>q.id===6).measurement.contour_observations;
 const dims=p.room_dimensions.filter(q=>q.room_id===6);assert.equal(dims.length,2);
 for(const q of dims){const key=q.axis===0?'length':'width',refs=o[key+'_reference'];const coords=refs.map(id=>r.architecture.find(a=>a.id===id).triangles[0][0][q.axis]).sort((a,b)=>a-b);
 assert.deepEqual([q.a[q.axis],q.b[q.axis]],coords);assert.deepEqual(q.source_refs,refs);assert.equal(q.observed_mm,o[key+'_mm']);assert.ok(Math.abs(q.residual_mm-(q.length_mm-q.observed_mm))<1e-8);assert.equal(q.reference_planes_match,true);assert.equal(q.source_status,Math.abs(q.residual_mm)<.5?'measured':'calculated_working');}
 console.log('SH-Q01 physical plan dimensions and owner provenance passed');
}


// K03: photo-observed checkerboard covers the canonical floor once.
{
 const verify=(r,w)=>{
  const f=r.floor_finishes.find(q=>q.id==='kitchen-checkerboard-floor'),room=r.rooms.find(q=>q.id===7),floor=r.floors.find(q=>q.id===room.geometry.floor_id),base=r.architecture.find(q=>q.id==='face-'+floor.id);
  assert.equal(base.render_suppressed_by,f.id);
  assert.ok(!w.surfaces.some(s=>s.entity_id===base.id),'Kitchen base must not render below coplanar finish');
  const finish=r.architecture.filter(q=>q.material_id===f.id&&q.parent_floor_id===floor.id),surfaces=w.surfaces.filter(q=>finish.some(a=>a.id===q.entity_id));
  assert.equal(finish.length,3);assert.ok(surfaces.length>0);
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const area=surfaces.reduce((s,t)=>s+Math.abs(cross(...t.pts))/2,0);
  assert.ok(finish.every(q=>q.field_verified===false&&q.module_field_verified===true&&q.layout_verified===false),'Measured module must not certify working phase');
  const source=r.architecture.find(q=>q.id==='doorway-floor-kitchen-room');
  assert.ok(source&&source.render_suppressed_by===f.id,'Old kitchen transition still renders');
  const entry=r.architecture.filter(q=>q.source_surface_id===source.id),visible=w.surfaces.filter(q=>entry.some(a=>a.id===q.entity_id));
  assert.ok(entry.length>=2&&visible.length>0,'Missing measured kitchen threshold finish');
  assert.ok(!w.surfaces.some(q=>q.entity_id===source.id));
  const entryArea=visible.reduce((n,t)=>n+Math.abs(cross(...t.pts))/2,0),sourceArea=source.triangles.reduce((n,t)=>n+Math.abs(cross(...t))/2,0);
  assert.ok(Math.abs(entryArea-sourceArea)<.01,'Kitchen threshold finish changes area');
  assert.ok(visible.every(t=>t.pts.every(p=>p[1]<=room.geometry.bounds[1]+1e-6)),'Kitchen transition overlaps clear floor');
  const transition=r.doorway_floor_transitions.find(q=>q.id==='kitchen-entry');
  assert.ok(entry.every(a=>transition.surface_ids.includes(a.id))&&transition.source_surface_ids.includes(source.id),'Kitchen threshold ownership lost');
  assert.ok(Math.abs(area-floor.area*1e6)<.01,'Kitchen finish does not preserve floor area');
  const [x,y,X,Y]=room.geometry.bounds,z=base.triangles[0][0][2],pitch=f.actual_dimensions_mm[0]+f.actual_joint_mm;
  // Field origin is still unknown; verify the photo-based working datum independently of its runtime implementation.
  const [ox,oy,px,py]=f.runtime_texture_grid.grid_mm;
  assert.equal(ox,x);assert.ok(oy>=y&&oy<y+pitch);
  assert.deepEqual([px,py],[pitch,pitch]);assert.equal(f.runtime_texture_grid.joint_mm,f.actual_joint_mm);assert.equal(f.runtime_texture_grid.field_verified,false);
  const photoOffset=f.working_window_wall_joint.distance_from_baseboard_face_mm;
  const lastJoint=oy+Math.floor((Y-oy)/pitch)*pitch;
  assert.ok(Math.abs(Y-r.baseboard_standard.kitchen.actual_projection_mm-lastJoint-photoOffset)<1e-6,'Kitchen photo joint datum must match the generated grid');
  assert.ok(surfaces.every(s=>s.pts.every(p=>p[2]===z&&p[0]>=x-1e-7&&p[0]<=X+1e-7&&p[1]>=y-1e-7&&p[1]<=Y+1e-7)));
  const at=p=>surfaces.filter(s=>{const [a,b,c]=s.pts,k=[cross(a,b,p),cross(b,c,p),cross(c,a,p)];return k.every(v=>v>1e-7)||k.every(v=>v< -1e-7)});
  for(let i=Math.floor((x-ox)/pitch);ox+i*pitch<X;i++)for(let j=Math.floor((y-oy)/pitch);oy+j*pitch<Y;j++){
   const p=[ox+(i+.39)*pitch,oy+(j+.53)*pitch];if(p[0]<=x||p[0]>=X||p[1]<=y||p[1]>=Y)continue;
   const s=at(p),ret=r.kitchen_graphite_return_audit;
   if(ret&&p[0]>ret.return_x_mm&&p[1]<y+ret.return_depth_mm){assert.equal(s.length,0,'Kitchen tiles behind return');continue;}
   assert.equal(s.length,1,'Kitchen tile gap or overlap');assert.deepEqual(s[0].color,f.colors[((i+j+f.working_phase)%2+2)%2]);
  }
  for(let i=0;i<19;i++)for(let j=0;j<17;j++){const p=[x+(X-x)*(i+.37)/19,y+(Y-y)*(j+.61)/17],ret=r.kitchen_graphite_return_audit;assert.equal(at(p).length,ret&&p[0]>ret.return_x_mm&&p[1]<y+ret.return_depth_mm?0:1,'Kitchen floor coverage');}
  return {area,count:surfaces.length};
 };
 assert.deepEqual(r.floor_finishes.find(q=>q.id==='kitchen-checkerboard-floor').actual_dimensions_mm,[315,315]);
 assert.equal(r.floor_finishes.find(q=>q.id==='kitchen-checkerboard-floor').actual_joint_mm,3);
 const wall=r.wall_finishes.find(q=>q.id==='kitchen-cooking-wall-tile');assert.deepEqual([wall.actual_tile_width_mm,wall.actual_tile_height_mm,wall.actual_grout_mm],[98,98,3]);
 assert.deepEqual([r.baseboard_standard.kitchen.actual_height_mm,r.baseboard_standard.kitchen.actual_projection_mm],[55,10]);
 const before=verify(r,view.working),fixture=JSON.parse(read('apartment-db.json')),changed={};
 fixture.records.floor_finishes.find(q=>q.id==='kitchen-checkerboard-floor').actual_dimensions_mm=[335,335];
 win.HomeTwinWorking.openDatabase(changed,fixture);
 const after=verify(fixture.records,changed.working);
 assert.ok(Math.abs(after.area-before.area)<.01);assert.notEqual(after.count,before.count);
 console.log('Kitchen checkerboard: coverage, parity, no coplanar base, area and module mutation passed');
}

{
 const f=r.floor_finishes.find(q=>q.id==='kitchen-checkerboard-floor'),sill=r.architecture.find(q=>q.id==='face-3439283'),a=f.runtime_balcony_sill;
 assert.ok(a&&a.surface_ids.length>=2&&sill.render_suppressed_by===f.id);
 assert.ok(!view.working.surfaces.some(q=>q.entity_id===sill.id));
 const ts=view.working.surfaces.filter(q=>a.surface_ids.includes(q.entity_id)),area=t=>Math.abs((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]))/2;
 assert.ok(Math.abs(ts.reduce((n,q)=>n+area(q.pts),0)-sill.triangles.reduce((n,q)=>n+area(q),0))<.01);
 assert.ok(ts.every(q=>q.pts.every(p=>p[2]===a.level_mm)));
 assert.equal(a.layout_verified,false);
 const p=r.baseboard_standard.kitchen,board=r.architecture.find(q=>q.id==='kitchen-photo-baseboard');
 assert.ok(board?.triangles.length&&board.runs.length>=2);
 assert.equal(board.working_height_mm,55);assert.ok(board.runs.every(q=>q.projection_mm===10));
 assert.ok(board.profile_field_verified&&!board.coverage_verified&&!board.field_verified);
 assert.ok(!r.architecture.some(q=>q.id==='common-baseboard-7'));
 const z=r.architecture.find(q=>q.id==='face-3440128').triangles[0][0][2],[x,y,X,Y]=r.rooms.find(q=>q.id===7).geometry.bounds;
 assert.ok(board.triangles.flat().every(v=>v[0]>=x-1e-6&&v[0]<=X+1e-6&&v[1]>=y-1e-6&&v[1]<=Y+1e-6&&v[2]>=z-1e-6&&v[2]<=z+55+1e-6));
 assert.ok(board.corner_union_audit.removed_overlap_mm2>=-1e-6);
 const fixture=JSON.parse(read('apartment-db.json'));fixture.records.baseboard_standard.kitchen.actual_height_mm=65;fixture.records.baseboard_standard.kitchen.actual_projection_mm=12;win.HomeTwinWorking.openDatabase({},fixture);const changed=fixture.records.architecture.find(q=>q.id===board.id);
 assert.equal(changed.working_height_mm,65);assert.ok(changed.runs.every(q=>q.projection_mm===12));
 console.log('Kitchen raised balcony sill, independent measured skirting profile, corner union and profile mutation passed');
}




// BR-03: photo-supported orientation, not a measured furniture envelope.
{
 const s=db.survey.photo_surveys.find(q=>q.feature_id==='bedroom-photo-survey-2026-12-16');
 const o=r.photo_objects.find(q=>q.id===1002&&q.room===1),live=view.photo_layer.objects.find(q=>q.id===1002&&q.room===1);
 const [[x,y,z],[X,Y,Z]]=o.preview_bounds;
 assert.equal(s.layout_review.wall_roles.positive_x,'brick_in_bed_zone_only_smooth_on_entry_side_of_shelf');
 const brick=s.layout_review.owner_feedback_2026_12_16.brick_cladding;
 assert.equal(brick.wall,'positive_x');assert.equal(brick.boundary_reference_object_id,1002);assert.equal(brick.brick_side,'toward_end_window_and_bed');assert.equal(brick.entry_side,'smooth_wall');assert.equal(brick.exact_boundary_y_mm,null);
 assert.equal(o.layout_review.axis,'world_x');
 assert.ok(X-x>Y-y,'Bedroom shelf must divide the room transversely');
 assert.equal(o.layout_review.field_verified,false);
 assert.equal(o.actual_dimensions_mm,null);
 assert.equal(o.actual_coordinates_mm,null);
 assert.deepEqual(live.parts,o.parts);
 const b=r.rooms.find(q=>q.id===1).geometry.bounds;
 assert.ok(x>b[0]&&X<=b[2]&&y>b[1]&&Y<b[3]);
 for(const q of r.photo_objects.filter(q=>q.room===1&&q.id!==1002))for(const [a,c,k,w,d] of q.parts){
  assert.ok(Math.min(X,a+w)<=Math.max(x,a)||Math.min(Y,c+d)<=Math.max(y,c),'Shelf overlaps individual part of '+q.id);
 }
 const g=s.geometry_verification;
 if(g.followup_status==='answered'){
  const dims=view.working.architectural_plan.room_dimensions.filter(q=>q.room_id===1);
  assert.equal(dims.length,2);
  for(const d of dims){
   const target=d.axis===0?g.actual_clear_span_x_mm:g.actual_clear_span_y_mm;
   assert.equal(d.observed_mm,target);
   assert.equal(d.calculated_mm,d.length_mm);
   assert.ok(Math.abs(d.residual_mm-(d.length_mm-target))<1e-8);
   assert.equal(d.source_status,'calculated_working');
   assert.equal(d.reference_planes_match,null);
  }
 }
 if(s.geometry_verification.corner_observation){
  const g=s.geometry_verification;
  assert.ok(Math.abs((Y-y)-g.longitudinal_chain.segments[1].length_mm)<1e-6);
  assert.ok(Math.abs(y-b[1]-g.longitudinal_chain.segments[2].length_mm)<1e-6);
  assert.equal(o.layout_review.measured_depth_mm,g.longitudinal_chain.segments[1].length_mm);
  const audit=r.bedroom_corner_observation_audit;
  assert.equal(audit.observed_mm,g.corner_observation.right_outer_casing_to_corner_mm);
  assert.ok(Math.abs(audit.conditional_east_x_mm-audit.conditional_west_x_mm-g.actual_clear_span_x_mm)<1e-6);
 }
 console.log('BR-03: transverse shelf, shared live parts and clear provisional layout PASS');
}

}
}
