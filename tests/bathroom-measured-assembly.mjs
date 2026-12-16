import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const win={};new Function('window',read('working-model.js'))(win);
const load=()=>JSON.parse(read('apartment-db.json'));
const run=d=>{win.HomeTwinWorking.openDatabase({},d);return d.records;};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6);
const d=load(),r=run(d),s=r.bathroom_shaft_survey,ob=id=>r.photo_objects.find(o=>o.id===id);
close(ob(1020).parts[0][0]+ob(1020).parts[0][3],ob(1015).parts[1][0]);
assert.deepEqual(r.bathroom_geometry_audit.collision_candidates,[]);
assert.deepEqual(r.bathroom_geometry_audit.outside_footprint_candidates,[]);
const snap=()=>JSON.stringify([s,...[1015,1020,1031,1032].map(id=>ob(id).parts)]);
const previous=snap();run(d);assert.equal(snap(),previous);
const m=load(),ms=m.records.bathroom_shaft_survey;ms.countertop_measurement_mm.top_above_finished_floor+=12;ms.countertop_measurement_mm.thickness+=3;ms.hatch_dimensions_mm.height+=10;ms.lower_box_dimensions_mm.height+=5;
const rr=run(m),o=id=>rr.photo_objects.find(q=>q.id===id),room=rr.rooms.find(q=>q.id===2),z=room.geometry.ceiling.world_z_mm-room.geometry.ceiling.height_mm;
close(o(1015).parts[1][2]+o(1015).parts[1][5]-z,ms.countertop_measurement_mm.top_above_finished_floor);
close(o(1020).parts[0][5],ms.countertop_measurement_mm.thickness);
close(o(1031).preview_bounds[1][2]-z,ms.lower_box_dimensions_mm.height);
const op=room.geometry.openings.find(q=>q.kind==='service_hatch');
close(op.top_mm,ms.countertop_measurement_mm.top_above_finished_floor+ms.hatch_countertop_relation.exact_offset_mm);
close(op.top_mm-op.bottom_mm,ms.hatch_dimensions_mm.height);
close(o(1032).preview_bounds[0][2]-z,op.bottom_mm);
assert.equal(ms.hatch_recess_geometry.actual_depth_mm,null);
console.log('Bathroom measured assembly: baseline, idempotence and mutation passed');

const dimension=(key)=>d.derived_dimensions.find(q=>q.entity==='bathroom-'+key);
assert.equal(d.derived_dimensions.find(q=>q.entity==='room-2'&&q.label==='Высота потолка').value_mm,r.rooms.find(q=>q.id===2).geometry.ceiling.height_mm);
for(const key of ['countertop-top','countertop-thickness','hatch-width','hatch-height','hatch-offset']){const row=dimension(key);assert.equal(row.status,'confirmed');close(row.residual_mm,0);}
assert.equal(dimension('hatch-depth').value_mm,null);
assert.equal(dimension('hatch-depth-working').status,'calculated_unverified');
for(const key of ['tub-toilet','tub-vanity','toilet-vanity','radiator-sill']){const row=dimension(key);assert.ok(row.value_mm>0);assert.equal(row.status,'calculated_unverified');}

const bc=r.rooms.find(q=>q.id===2);
assert.equal(bc.ceiling_construction.type,'lowered_gypsum_board');
assert.equal(bc.ceiling_construction.source_status,'owner_confirmed');
assert.equal(bc.ceiling_construction.actual_finished_height_mm,null);
assert.equal(bc.ceiling_construction.installed_luminaire_count,null);
assert.equal(bc.ceiling_actual_mm,null);
const lp=ob(1039).parts[0];close(lp[2]+lp[5],bc.geometry.ceiling.world_z_mm);
assert.equal(r.architecture.find(q=>q.id==='bathroom-derived-ceiling').material,'gypsum_board');
assert.equal(ob(1015).sink_installation.type,'inset_oval');
assert.equal(ob(1015).sink_installation.actual_cutout_mm,null);
// Test the actual browser fixture renderer's vertices, not only its AABB.
const ldr=read('office-update-loader.js');
const line=ldr.split('\n').find(l=>l.includes('function meshFixture(q,o,i)'));
const start=line.indexOf('"function meshFixture'),end=line.lastIndexOf('");');
const src=JSON.parse(line.slice(start,end+1)).split('\nfor(const o of ph.objects)')[0];
const rgb=c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16),255];
const mesh=new Function('rgb','partVertices',src+';return meshFixture;')(rgb,()=>[]);
const vv=ob(1015),sink=vv.parts[5],counter=vv.parts[1],top=counter[2]+counter[5];
const vertices=mesh(counter,vv,1);
assert.ok(vertices.length>0);
const center=[sink[0]+sink[3]/2,sink[1]+sink[4]/2];
const cut=vv.sink_installation.working_cutout_fraction;
const topRing=vertices.filter(v=>Math.abs(v[2]-top)<1e-7&&v[0]>=sink[0]-1e-6&&v[0]<=sink[0]+sink[3]+1e-6&&v[1]>=sink[1]-1e-6&&v[1]<=sink[1]+sink[4]+1e-6);
assert.ok(topRing.some(v=>Math.abs(Math.hypot((v[0]-center[0])/(sink[3]/2),(v[1]-center[1])/(sink[4]/2))-cut)<1e-6),'Oval cutout corners missing');
assert.ok(topRing.every(v=>Math.hypot((v[0]-center[0])/(sink[3]/2),(v[1]-center[1])/(sink[4]/2))>=cut-1e-6),'Countertop covers basin');
assert.ok(mesh(sink,vv,5).some(v=>JSON.stringify(v[6])===JSON.stringify(rgb('#45423f'))),'Sink drain missing');
const shifted=load(),shiftRoom=shifted.records.rooms.find(q=>q.id===2);shiftRoom.ceiling_actual_mm=2480;
const sr=run(shifted),sl=sr.photo_objects.find(q=>q.id===1039).parts[0];
close(sl[2]+sl[5],shiftRoom.geometry.ceiling.world_z_mm);
assert.equal(shiftRoom.geometry.ceiling.height_mm,2480);
console.log('Bathroom recessed ceiling and oval sink geometry passed');

// Verify physical wall contact for the two photo-estimated robes.
const robe=ob(1036),host=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===2).geometry.floor_id).rings[0],hostY=host[4][1];
assert.equal(robe.wall_mount.actual_hook_positions_mm,null);
assert.equal(robe.parts.length,8);
for(let i=0;i<8;i+=4){const [plate,peg,tip,cloth]=robe.parts.slice(i,i+4);close(plate[1]+plate[4],hostY-.01);assert.ok(cloth[0]>=host[4][0]&&cloth[0]+cloth[3]<=host[3][0]);assert.ok(peg[1]<=cloth[1]+cloth[4]&&peg[1]+peg[4]>=cloth[1]);close(peg[2]+5,cloth[2]+cloth[5]);const cv=mesh(cloth,robe,i+3);assert.ok(cv.length>1000&&cv.every(v=>v.slice(0,6).every(Number.isFinite)));assert.ok(cv.some(v=>Math.abs(v[1]-(cloth[1]+cloth[4]/2))>cloth[4]*.2));}
const robeParts=JSON.stringify(robe.parts);run(d);assert.equal(JSON.stringify(ob(1036).parts),robeParts);assert.ok(r.elevations.find(e=>e.id==='bathroom-elevation-step').geometry.object_details.some(q=>q.id===1036));
console.log('Bathroom robe wall contact, draped mesh and idempotence passed');

 
// Photo-derived shared layout: preserve measured values and prove the prior
// diagnostic failure is eliminated in the actual derived fixture geometry.
{
 const original=load(),s0=original.records.bathroom_shaft_survey;
 const measured=JSON.stringify([s0.depth_mm,s0.width_range_mm,s0.countertop_measurement_mm,s0.lower_box_dimensions_mm,s0.hatch_dimensions_mm,s0.hatch_countertop_relation.exact_offset_mm]);
 const v0={};win.HomeTwinWorking.openDatabase(v0,original);
 const r0=original.records,p=id=>r0.photo_objects.find(q=>q.id===id);
 const s1=r0.bathroom_shaft_survey;
 assert.equal(JSON.stringify([s1.depth_mm,s1.width_range_mm,s1.countertop_measurement_mm,s1.lower_box_dimensions_mm,s1.hatch_dimensions_mm,s1.hatch_countertop_relation.exact_offset_mm]),measured);
 close(p(1020).parts[0][0]+p(1020).parts[0][3],p(1015).parts[1][0]);
 close(p(1031).preview_bounds[1][0],p(1015).parts[1][0]);
 close(p(1018).parts[4][1]+p(1018).parts[4][4],p(1020).parts[0][1]);
 assert.equal(s1.fixture_photo_layout.countertop_front_actual_mm,null);
 assert.equal(p(1018).actual_dimensions_mm,null);
 assert.deepEqual(v0.working.bathroom_seated_adult_diagnostic.contacts,[]);
 assert.equal(v0.working.bathroom_seated_adult_diagnostic.estimated_forward_clearance_needed_mm,0);
 const parts=JSON.stringify([1015,1016,1018,1020,1031].map(id=>p(id).parts));
 win.HomeTwinWorking.openDatabase({},original);
 assert.equal(JSON.stringify([1015,1016,1018,1020,1031].map(id=>p(id).parts)),parts);
 const old=load(),oldView={};delete old.records.bathroom_shaft_survey.fixture_photo_layout;win.HomeTwinWorking.openDatabase(oldView,old);
 assert.ok(oldView.working.bathroom_seated_adult_diagnostic.contacts.some(q=>q.target==='countertop_over_toilet'));
 // Perturb the photo estimate, not the owner measurements: all dependent
 // front edges follow and the no-notch case remains valid.
 for(const delta of [-15,15]){
  const m=load(),v={};m.records.bathroom_shaft_survey.fixture_photo_layout.countertop_front_from_shaft_outer_corner_working_mm+=delta;
  win.HomeTwinWorking.openDatabase(v,m);
  const e=m.records.photo_objects.find(q=>q.id===1020);
  close(e.parts[0][1],p(1020).parts[0][1]+delta);
  assert.deepEqual(v.working.bathroom_seated_adult_diagnostic.contacts,[]);
 }
 console.log('Bathroom photo layout, preserved measurements and seated clearance regression passed');
}


// Owner's screenshot: the separate wide smooth platform and floating
// accessories were wrong. Use the measured shaft reference and same tiles,
// not a new unverified measurement or visual-only shifted mesh.
{
 const d0=load(),r0=run(d0),o=id=>r0.photo_objects.find(q=>q.id===id);
 const s0=r0.bathroom_shaft_survey,layout=s0.radiator_ledge_photo_layout;
 const [x,y]=s0.archive_floor_ring[6],X=x+s0.depth_mm,Y=y-s0.working_width_mm;
 const ledge=o(1024),a=ledge.parts[0],brush=o(1035);
 close(a[0]+a[3],X);close(a[1]+a[4],Y);
 assert.ok(a[3]<205,'Old projecting platform remains');
 assert.equal(ledge.actual_dimensions_mm,null);
 assert.equal(layout.actual_front_from_window_wall_mm,null);
 assert.deepEqual(ledge.tile_finish.tile_dimensions_mm,[180,115]);
 assert.equal(ledge.tile_finish.grout_mm,3);
 assert.deepEqual(brush.wall_sides,['shaft_return']);
 close(brush.parts[0][1]+brush.parts[0][4],Y-.1);
 close(brush.parts[4][1]+brush.parts[4][4],Y-.1);
 assert.ok(brush.parts[2][2]>a[2]+a[5]);
 assert.deepEqual(r0.bathroom_geometry_audit.collision_candidates,[]);
 assert.deepEqual(r0.bathroom_geometry_audit.outside_footprint_candidates,[]);
 const verts=mesh(a,ledge,0);
 assert.ok(verts.length>100,'Missing tiled ledge mesh');
 assert.ok(verts.every(v=>v.slice(0,6).every(Number.isFinite)));
 const front=verts.filter(v=>Math.abs(v[0]-X)<1e-6);
 assert.ok(front.some(v=>JSON.stringify(v[6])===JSON.stringify(rgb('#514b45'))),'Missing front grout');
 assert.ok(front.some(v=>JSON.stringify(v[6])===JSON.stringify(rgb('#f1eee8'))),'Missing tile front');
 const top=verts.filter(v=>Math.abs(v[2]-a[2]-a[5])<1e-6);
 assert.ok(top.some(v=>JSON.stringify(v[6])===JSON.stringify(rgb('#514b45'))),'Missing top grout');
 const snapshot=JSON.stringify([ledge.parts,brush.parts,ledge.tile_finish]);
 run(d0);assert.equal(JSON.stringify([o(1024).parts,o(1035).parts,o(1024).tile_finish]),snapshot);
 const changed=load();changed.records.bathroom_shaft_survey.radiator_ledge_photo_layout.actual_front_from_window_wall_mm=150;
 const c=run(changed).photo_objects.find(q=>q.id===1024).parts[0];
 close(c[0]+c[3],x+150);
 console.log('Bathroom radiator ledge, ceramic joints and shaft-mounted accessories passed');
}


// Real photos show round pipe bends, a taller oval lid and a rounded
// ceramic tank. No verified fixture or room dimensions are changed.
{
 const d0=load(),r0=run(d0),t=r0.photo_objects.find(q=>q.id===1018),rail=r0.photo_objects.find(q=>q.id===1021);
 const lid=t.parts[4],tank=t.parts[3],seat=t.parts[2],slab=r0.photo_objects.find(q=>q.id===1020).parts[0];
 assert.equal(t.bowl_profile.actual_lid_height_mm,null);
 assert.ok(lid[5]>lid[3]&&lid[2]+lid[5]<slab[2]);
 close(lid[2],seat[2]+seat[5]-8);
 assert.equal(rail.pipe_profile.actual_bend_radius_mm,null);
 const p=rail.parts[0][7].points,world=p.map(a=>a.map((v,j)=>v*rail.parts[0][j+3]));
 assert.equal(p.length,101);
 for(let k=1;k<world.length-1;k++){
  const a=world[k].map((v,j)=>v-world[k-1][j]),b=world[k+1].map((v,j)=>v-world[k][j]);
  const c=a.reduce((s,v,j)=>s+v*b[j],0)/(Math.hypot(...a)*Math.hypot(...b));
  assert.ok(c>.98,'Angular pipe bend in reconstructed path');
 }
 const lv=mesh(lid,t,4),sv=mesh(seat,t,2),tv=mesh(tank,t,3);
 assert.ok(lv.length>15000&&sv.length>10000,'Wood grain cap needs local tessellation');
 assert.ok(tv.length>1500,'Rounded ceramic cistern mesh missing');
 for(const [part,verts] of [[lid,lv],[seat,sv],[tank,tv]])assert.ok(verts.every(v=>v.slice(0,3).every((a,j)=>a>=part[j]-.001&&a<=part[j]+part[j+3]+.001)),'Photo-derived geometry escapes canonical envelope');
 assert.deepEqual(r0.bathroom_geometry_audit.collision_candidates,[]);
 const view={};win.HomeTwinWorking.openDatabase(view,d0);
 assert.deepEqual(view.working.bathroom_seated_adult_diagnostic.contacts,[]);
 console.log('Bathroom photo-observed pipe bends, oval wooden lid and rounded cistern mesh passed');
}


// Photographed tub: rectangular deck, asymmetric bowl, physical drain.
{
 const d=load(),raw=d.records.objects.find(q=>q.id===1),original=JSON.stringify([raw.min,raw.max,raw.outline]);
 const r=run(d),o=r.objects.find(q=>q.id===1),p=o.tub_photo_profile,g=o.working_tub_geometry;
 assert.equal(p.actual_dimensions_mm,null);assert.equal(p.actual_profile_mm,null);assert.equal(p.actual_drain_position_mm,null);
 assert.equal(JSON.stringify([o.min,o.max,o.archive_outline]),original);
 assert.equal(o.field_verified,false);
 assert.deepEqual(o.outline[0],g.outer_footprint_mm);
 assert.ok(o.outline[0].filter(q=>Math.abs(q[1]-o.min[1])<1e-6).length>=2,'Rectangular long side absent');
 assert.ok(p.inner_sections.at(-1)[2]>p.inner_sections.at(-1)[1],'Backrest and faucet slopes must differ');
 const surfaces=r.architecture.filter(q=>q.id.startsWith('bathroom-tub-photo-'));
 assert.equal(surfaces.length,4);
 const enamel=surfaces.find(q=>q.id.endsWith('enamel')),dark=surfaces.find(q=>q.id.endsWith('drain-opening'));
 const [cx,cy,z]=g.drain_center_mm;
 const contains=(a,b,c)=>{const cross=(p,q)=>(q[0]-p[0])*(cy-p[1])-(q[1]-p[1])*(cx-p[0]);const s=[cross(a,b),cross(b,c),cross(c,a)];return s.every(v=>v>=-1e-6)||s.every(v=>v<=1e-6);};
 assert.ok(!enamel.triangles.some(t=>t.every(q=>Math.abs(q[2]-z)<1e-6)&&contains(...t)),'Enamel covers the drain opening');
 assert.ok(dark.triangles.some(t=>t.every(q=>q[2]<z-1)&&contains(...t)),'Drain well missing');
 const coords=surfaces.flatMap(q=>q.triangles.flat());
 assert.ok(coords.every(q=>q.every((v,i)=>Number.isFinite(v)&&v>=o.min[i]-.001&&v<=o.max[i]+.001)));
 for(const {triangles} of surfaces)for(const [a,b,c] of triangles){
  const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);
  assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>=.02,'Degenerate tub triangle');
 }
 const before=JSON.stringify([g,surfaces]);
 run(d);
 assert.equal(JSON.stringify([o.working_tub_geometry,r.architecture.filter(q=>q.id.startsWith('bathroom-tub-photo-'))]),before);
 assert.deepEqual(r.bathroom_geometry_audit.collision_candidates,[]);
 console.log('Rectangular tub deck, asymmetric photo bowl, real drain and overflow passed');
}
