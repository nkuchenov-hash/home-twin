import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),win={};
new Function('window',read('working-model.js'))(win);
const raw=read('apartment-db.json');

const oldIds=[89,90,91,92,93,94,95,96],ids=oldIds.map(x=>17000+x),keep=[],eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),check=(v,msg)=>{if(!v)throw Error(msg)};
function open(edit){const d=JSON.parse(raw),v={};edit?.(d);win.HomeTwinWorking.openDatabase(v,d);return {d,v};}
const a=open(),b=open(d=>{const s=d.records.kitchen_geometry_audit.cabinet_reconstruction;delete s.modules;delete s.worktop_reconstruction;});
const q=a.d.records.kitchen_geometry_audit.cabinet_reconstruction,o=q.runtime_audit,by=id=>a.d.records.photo_objects.find(x=>x.id===id);
check(o.modules.length===8,'eight physical cabinet/oven IDs');check(o.field_verified===false&&q.actual_dimensions_mm===null,'no invented measurements');
for(const id of oldIds){const x=by(id+17000),old=a.d.records.objects.find(y=>y.id===id);check(x&&old.current_model===false&&old.render_suppressed_by===x.id&&a.d.meta.skip_asset_ids.includes(id),'single physical identity '+id);check(x.parts.every(p=>p.slice(0,6).every(Number.isFinite)&&p.slice(3,6).every(v=>v>0)),'positive geometry '+id);check(x.actual_dimensions_mm===null&&x.field_verified===false,'measurement status '+id);check(x.facade_panels.length===q.modules.find(m=>m.archive_id===id).panels.length,'photo panel count '+id);check(x.parts.find((p,i)=>x.part_roles[i]==='recessed_plinth')[2]===o.floor_z_mm,'floor contact '+id);}
const hex=rgba=>'#'+rgba.slice(0,3).map(v=>v.toString(16).padStart(2,'0')).join('');
for(const id of ids){const x=by(id);for(let n=0;n<x.parts.length;n++){const role=x.part_roles[n],field=role==='carcass'||role==='corner_hidden_return'?'body_rgba':role==='recessed_plinth'?'plinth_rgba':role.startsWith('front_')?'front_rgba':role.startsWith('oven_metal_')?'oven_metal_rgba':role==='oven_glass'?'oven_glass_rgba':role==='oven_control'?'oven_control_rgba':'handle_rgba';check(x.parts[n][6]===hex(q.working_profile[field]),'renderer color '+id+'/'+role);}}
const recolor=open(d=>{d.records.kitchen_geometry_audit.cabinet_reconstruction.working_profile.front_rgba=[1,23,245,255];});check(recolor.d.records.photo_objects.find(x=>x.id===ids[0]).parts.some(p=>p[6]==='#0117f5'),'color mutation');
for(const id of keep)check(eq(a.d.records.objects.find(x=>x.id===id),b.d.records.objects.find(x=>x.id===id))&&!a.d.meta.skip_asset_ids.includes(id),'retained archive '+id);
const overlap=(a,b)=>[Math.min(a[2],b[2])-Math.max(a[0],b[0]),Math.min(a[3],b[3])-Math.max(a[1],b[1])].every(v=>v>1e-6);
for(let i=0;i<o.modules.length;i++)for(let j=i+1;j<o.modules.length;j++)check(!overlap(o.modules[i].body_bounds_xy_mm,o.modules[j].body_bounds_xy_mm),'cabinet collision');
for(const u of o.modules){check(Math.abs(Math.abs(u.front_plane_mm-u.wall_plane_mm)-u.depth_mm)<1e-6,'derived depth');for(const id of keep){const k=a.d.records.objects.find(x=>x.id===id);check(!overlap(u.body_bounds_xy_mm,[k.min[0],k.min[1],k.max[0],k.max[1]]),'retained overlap '+u.id+'/'+id);}}
for(const k of ['architecture','floors','walls','uncertain_walls'])check(eq(a.d.records[k],b.d.records[k]),'unrelated structure '+k);
check(eq(a.d.survey,b.d.survey),'owner surveys preserved');
check(eq(a.d.records.objects.filter(x=>!oldIds.includes(x.id)),b.d.records.objects.filter(x=>!oldIds.includes(x.id))),'unrelated archive objects');
check(eq(a.d.records.photo_objects.filter(x=>!ids.includes(x.id)&&![17100,17101,17102,17103,17104,17120,17121,17122,17123].includes(x.id)),b.d.records.photo_objects),'unrelated photo objects');
check(eq(a.v.working.surfaces,b.v.working.surfaces),'architectural surfaces unchanged');
check(eq(a.v.working.architectural_plan,b.v.working.architectural_plan),'architectural wall plan unchanged');
for(const arm of ['sink','cooking'])check(a.d.records.elevations.some(e=>e.geometry?.faces?.includes(Number(q.wall_face_ids[arm].slice(5)))&&e.geometry.object_details?.some(x=>ids.includes(x.id))),'elevations '+arm);
const chain=q.working_cooking_front_photo,ordered=chain.left_to_right_archive_ids.map(id=>o.modules.find(v=>v.archive_id===id)),sum=ordered.reduce((v,u)=>v+u.width_mm,0);
const effectiveBreaks=chain.normalized_breakpoints.slice();
if(q.owner_request.actual_cooking_narrow_front_width_mm!=null){
 const first=(q.owner_request.actual_cooking_narrow_front_width_mm+q.working_profile.reveal_mm)/sum,originalFirst=effectiveBreaks[1];
 for(let i=1;i<effectiveBreaks.length;i++)effectiveBreaks[i]=first+(1-first)*(chain.normalized_breakpoints[i]-originalFirst)/(1-originalFirst);
}
{const k=a.d.records.kitchen_geometry_audit.major_appliances_reconstruction.oven,i=chain.left_to_right_archive_ids.indexOf(k.archive_module_id),offset=q.owner_request.actual_appliance_outer_offsets_mm.cooking.from_free_end_mm+q.owner_request.actual_appliance_outer_dimensions_mm.cooking_hob[0]/2;const width=a.d.records.kitchen_geometry_audit.major_appliances_reconstruction.owner_request.oven_visible_width_mm+q.working_profile.reveal_mm;effectiveBreaks[i]=(offset-width/2)/sum;effectiveBreaks[i+1]=(offset+width/2)/sum;}
for(let i=0;i<ordered.length;i++){check(Math.abs(ordered[i].width_mm/sum-(effectiveBreaks[i+1]-effectiveBreaks[i]))<1e-8,'photo width ratio '+ordered[i].id);if(i)check(Math.abs(ordered[i-1].visible_span_mm[0]-ordered[i].visible_span_mm[1])<1e-8,'cooking chain contact');}
check(eq(by(17090).facade_panels.map(v=>v.kind),['knob','knob']),'both oven-adjacent knobs from photo');
check(!by(17091).part_roles.some(x=>x.startsWith('oven_'))&&by(17091).part_roles.includes('pull_0')&&by(17120).part_roles.includes('oven_glass'),'separate oven and lower drawer');
const corner=ordered.at(-1),sink=o.modules.find(u=>u.archive_id===89);
check(Math.abs(corner.body_bounds_xy_mm[0]-sink.body_bounds_xy_mm[2])<1e-8&&Math.abs(corner.visible_span_mm[0]-sink.body_bounds_xy_mm[3])<1e-8,'continuous corner datums');
check(Math.abs(corner.hidden_corner_span_mm[0]-sink.body_bounds_xy_mm[1])<1e-8,'hidden corner to shared wall');
const observed=q.owner_request,w=o.worktop_datums;
check(observed.actual_worktop_height_mm===905&&observed.actual_depths_mm.every(v=>v===600)&&observed.actual_plinth_height_mm===150,'owner measurements recorded');
check(observed.actual_worktop_thickness_mm===40&&observed.actual_cooking_narrow_front_width_mm===145&&observed.actual_arm_lengths_mm.every(v=>v===null),'confirmed thickness and facade; no direct rear arm measurement');
check(eq(observed.actual_appliance_outer_dimensions_mm,{cooking_hob:[580,510],sink:[580,480]}),'appliance external sizes not cutouts');
check(eq(observed.additional_owner_responses.map(v=>v.raw_mm),[{A:582,B:1005,E:40,G:145},{A1:2066,B1:1732}]),'raw owner dimensions retained');
check(eq(observed.actual_front_arm_lengths_mm,[1732,2066])&&eq(observed.front_arm_source.labels,{A1:'sink',B1:'cooking'}),'owner annotated variant 1');
const endY=a.d.records.architecture.find(q=>q.id==='face-3440219').triangles[0][0][1],graphiteY=a.d.records.architecture.find(q=>q.id==='face-3440051').triangles[0][0][1],contactLength=endY-graphiteY;
check(eq(w.derived_arm_lengths_mm,[2332,2666])&&Math.abs(w.working_arm_lengths_mm[0]-contactLength)<1e-8&&w.working_arm_lengths_mm[1]===2326&&w.sink_rear_estimate_mm===2326,'historical front derivation retained; photo contact controls working end');
check(w.cooking_end_contact_audit.field_verified===false&&w.cooking_end_contact_audit.actual_gap_mm===null,'K04-Q09 not measured');
check(Math.abs(w.wall_span_audit.sink.span_outside_source_face_mm-3)<1e-6&&w.wall_span_audit.cooking.span_outside_source_face_mm<1e-6,'working graphite wall and approximate end overhang');
const frontMut=open(d=>{const x=d.records.kitchen_geometry_audit.cabinet_reconstruction.owner_request;x.actual_front_arm_lengths_mm=[1742,2086];x.actual_depths_mm=[610,620];});
const frontMutAudit=frontMut.d.records.kitchen_geometry_audit.cabinet_reconstruction.runtime_audit.worktop_datums;
check(eq(frontMutAudit.derived_arm_lengths_mm,[2362,2696])&&eq(frontMutAudit.working_arm_lengths_mm,w.working_arm_lengths_mm),'front measurement and opposite depth mutation');
const narrow=by(17093),narrowFace=narrow.parts.find((p,i)=>narrow.part_roles[i]==='front_0');
check(Math.abs(narrowFace[4]-145)<1e-8,'physical narrow facade width');
const thick=open(d=>{d.records.kitchen_geometry_audit.cabinet_reconstruction.owner_request.actual_worktop_thickness_mm=45;});
check(Math.abs(thick.d.records.kitchen_geometry_audit.cabinet_reconstruction.runtime_audit.top_z_mm-o.top_z_mm+5)<1e-8,'thickness mutation moves underside not worktop top');
check(Math.abs(w.top_world_z_mm-o.floor_z_mm-905)<1e-8&&w.working_thickness_mm===40&&Math.abs(o.top_z_mm-o.floor_z_mm-865)<1e-8,'worktop datum and measured underside');
for(const u of o.modules){check(Math.abs(u.plinth_height_mm-150)<1e-8,'measured plinth '+u.id);check(Math.abs(w.front_planes_mm[u.arm]-u.wall_plane_mm)===600,'measured worktop depth '+u.id);check(Math.abs(u.depth_mm-580)<1e-8,'provisional body inset '+u.id);}
const c=open(d=>{const x=d.records.kitchen_geometry_audit.cabinet_reconstruction.owner_request;x.actual_plinth_height_mm=160;x.actual_worktop_height_mm=915;x.actual_depths_mm=[610,610];});
const ca=c.d.records.kitchen_geometry_audit.cabinet_reconstruction.runtime_audit;
check(ca.modules.every(u=>Math.abs(u.plinth_height_mm-160)<1e-8&&Math.abs(u.depth_mm-590)<1e-8),'owner plinth and worktop depth mutation');
check(Math.abs(ca.top_z_mm-o.top_z_mm-10)<1e-8&&Math.abs(ca.worktop_datums.top_world_z_mm-w.top_world_z_mm-10)<1e-8,'owner worktop height mutation');
const sl=q.working_sink_front_photo,su=sl.left_to_right_archive_ids.map(id=>o.modules.find(v=>v.archive_id===id)),sw=su.reduce((v,u)=>v+u.width_mm,0);
for(let i=0;i<su.length;i++){check(Math.abs(su[i].width_mm/sw-(sl.normalized_breakpoints[i+1]-sl.normalized_breakpoints[i]))<1e-8,'sink photo width ratio '+su[i].id);if(i)check(Math.abs(su[i-1].visible_span_mm[0]-su[i].visible_span_mm[1])<1e-8,'sink chain contact');}
const sx=by(17089),strip=sx.parts.find((p,i)=>sx.part_roles[i]==='front_fixed_corner_strip'),panel=sx.parts.find((p,i)=>sx.part_roles[i]==='front_0');
check(Math.abs(su[0].fixed_corner_strip_mm-sw*sl.corner_fixed_strip_fraction)<1e-8&&strip&&Math.abs(strip[3]+q.working_profile.reveal_mm-su[0].fixed_corner_strip_mm)<1e-8,'corner strip dimension from photo');
check(Math.abs(strip[0]-panel[0]-panel[3]-q.working_profile.reveal_mm)<1e-8,'corner strip/front reveal, no overlap');
check(sx.parts.filter((p,i)=>sx.part_roles[i].startsWith('pull_')).every(p=>p[0]>=panel[0]&&p[0]+p[3]<=panel[0]+panel[3]),'handles center on active front, not filler');
check(a.d.records.elevations.some(e=>e.geometry?.object_details?.some(x=>x.id===17089&&x.facade_parts.some(p=>p.role==='front_fixed_corner_strip'))),'corner strip derived elevation');
const sm=open(d=>{d.records.kitchen_geometry_audit.cabinet_reconstruction.working_sink_front_photo.corner_fixed_strip_fraction=.05;});
const sma=sm.d.records.kitchen_geometry_audit.cabinet_reconstruction.runtime_audit;
check(Math.abs(sma.modules.find(u=>u.archive_id===89).fixed_corner_strip_mm-sw*.05)<1e-8,'sink strip source mutation');
const measuredLengths=w.working_arm_lengths_mm.map(v=>v-20),targetNarrow=140;
const lm=open(d=>{const x=d.records.kitchen_geometry_audit.cabinet_reconstruction.owner_request;x.actual_arm_lengths_mm=measuredLengths;x.actual_cooking_narrow_front_width_mm=targetNarrow;});
const la=lm.d.records.kitchen_geometry_audit.cabinet_reconstruction.runtime_audit,ld=la.worktop_datums;
check(ld.working_arm_lengths_mm.every((v,i)=>Math.abs(v-measuredLengths[i])<1e-8),'measured arm lengths derive actual ends');
const ln=lm.d.records.photo_objects.find(x=>x.id===17093),lf=ln.parts.find((p,i)=>ln.part_roles[i]==='front_0');
check(Math.abs(lf[4]-targetNarrow)<1e-8,'measured narrow facade drives physical panel not carcass');
for(let i=0;i<la.modules.length;i++)for(let j=i+1;j<la.modules.length;j++)check(!overlap(la.modules[i].body_bounds_xy_mm,la.modules[j].body_bounds_xy_mm),'mutated arm collision');
check(eq(lm.d.records.architecture,a.d.records.architecture)&&eq(lm.d.records.floors,a.d.records.floors),'arm measurements do not change architecture');
const repeat=open();check(eq(o,repeat.d.records.kitchen_geometry_audit.cabinet_reconstruction.runtime_audit),'deterministic reconstruction');
console.log('K06 eight IDs, photo panels, shared datum, no body collisions, owner data preserved, elevations and mutation PASS');

const worktop=a.d.records.photo_objects.find(x=>x.id===17100),shell=worktop.worktop_shell;
check(worktop.parts.length===shell.rects.length&&worktop.plan_rings.length===3&&shell.cutouts_pending&&worktop.field_verified===false,'K07 one working cut envelope');
check(Math.abs(shell.z1-o.floor_z_mm-905)<1e-8&&Math.abs(shell.z1-shell.z0-40)<1e-8,'K07 measured height and thickness');
check(Math.abs(shell.area_mm2-(contactLength*600+2326*600-600*600-(580-24)*(510-24)-(580-24)*(480-24)))<1e-6,'K07 L area no duplicated corner');
for(let i=0;i<shell.rects.length;i++)for(let j=i+1;j<shell.rects.length;j++)check(!overlap(shell.rects[i],shell.rects[j]),'K07 partition no duplicate top');
check(Math.abs(shell.boundary[6][0]-shell.boundary[7][0]-1726)<1e-8&&Math.abs(shell.boundary[5][1]-shell.boundary[6][1]-(contactLength-600))<1e-8,'K07 actual front edges');
check(o.modules.every(u=>u.body_bounds_xy_mm[0]>=worktop.preview_bounds[0][0]-1e-8&&u.body_bounds_xy_mm[2]<=worktop.preview_bounds[1][0]+1e-8&&u.body_bounds_xy_mm[1]>=worktop.preview_bounds[0][1]-1e-8&&u.body_bounds_xy_mm[3]<=worktop.preview_bounds[1][1]+1e-8),'K07 cabinet envelope coverage');
check(a.d.records.elevations.filter(e=>e.geometry?.object_details?.some(p=>p.id===17100)).length>=2,'K07 common elevations');
check(eq(worktop,repeat.d.records.photo_objects.find(x=>x.id===17100)),'K07 deterministic');
const wm=open(d=>{const x=d.records.kitchen_geometry_audit.cabinet_reconstruction.owner_request;x.actual_front_arm_lengths_mm=[1742,2086];x.actual_worktop_thickness_mm=45;});
const ws=wm.d.records.photo_objects.find(x=>x.id===17100).worktop_shell;
check(Math.abs(ws.area_mm2-shell.area_mm2)<1e-6&&Math.abs(ws.z0-shell.z0+5)<1e-8,'K07 owner mutation reaches slab and shared datum');
check(shell.material.sample_indices_hex.length===24*72&&shell.material.physical_repeat_mm===null,'K07 photo sample not claimed calibrated');
// Exercise exactly the renderer branch injected into the shared meshFixture.
const source=read('office-update-loader.js'),marker='if(o.worktop_shell){',start=source.indexOf(marker),end=source.indexOf('\\n if(o.dining_top_material',start);
check(start>=0&&end>start,'K07 renderer branch present');
const mesh=new Function('q','o','i','rgb',source.slice(start,end)),rgb=c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16),255];
const verts=mesh(worktop.parts[0],worktop,0,rgb);check(verts.length>0&&verts.length%3===0&&mesh(worktop.parts[1],worktop,1,rgb).length===0,'K07 one rendered shell');
let topArea=0,verticalArea=0;const colors=new Set();
for(let i=0;i<verts.length;i+=3){const [A,B,C]=verts.slice(i,i+3),u=B.slice(0,3).map((v,j)=>v-A[j]),v=C.slice(0,3).map((v,j)=>v-A[j]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],area=Math.hypot(...n)/2;check(area>0&&n.every((x,j)=>Math.abs(x/(2*area)-A[j+3])<1e-8),'K07 shell orientation');if(A[5]===1){topArea+=area;colors.add(A[6].join(','));}else if(A[5]===0)verticalArea+=area;}
const perimeter=shell.boundary.reduce((n,p,i)=>n+Math.hypot(...p.map((v,j)=>v-shell.boundary[(i+1)%shell.boundary.length][j])),0);
check(Math.abs(topArea-shell.area_mm2)<1e-5&&Math.abs(verticalArea-(perimeter+shell.hole_boundaries.reduce((n,q)=>n+q.reduce((v,p,i)=>v+Math.hypot(...p.map((x,j)=>x-q[(i+1)%q.length][j])),0),0))*40)<1e-5&&colors.size>20,'K07 rendered area, exterior only, photo sample');
console.log('K07 measured L envelope, shared plan/elevations, single exterior shell, photo vertex preview and mutation PASS');

const placement=w.appliance_outer_placement;
check(eq(observed.actual_appliance_outer_offsets_mm,{cooking:{from_free_end_mm:580,from_front_edge_mm:42},sink:{from_free_end_mm:1005,from_front_edge_mm:52}}),'K07 latest owner rim offsets');
for(const [arm,back,corner] of [['cooking',48,contactLength-600-580-580],['sink',68,141]]){const p=placement[arm];check(Math.abs(p.back_clearance_mm-back)<1e-8&&Math.abs(p.inner_corner_clearance_mm-corner)<1e-8,'K07 rim clearances '+arm);}
const pm=open(d=>{d.records.kitchen_geometry_audit.cabinet_reconstruction.owner_request.actual_appliance_outer_offsets_mm.cooking.from_free_end_mm+=10;});
const pp=pm.d.records.kitchen_geometry_audit.cabinet_reconstruction.runtime_audit.worktop_datums.appliance_outer_placement;
check(Math.abs(pp.cooking.bounds_xy_mm[1]-placement.cooking.bounds_xy_mm[1]+10)<1e-8&&eq(pp.sink,placement.sink),'K07 offset mutation affects only cooking rim');
console.log('K07 measured outer rim placement audit PASS; cutouts pending');

check(observed.sink_wall_contact_observation.contact==='flush_against_wall'&&observed.sink_wall_contact_observation.gap_mm===0,'K07 qualitative owner wall contact');
check(w.sink_wall_contact_audit.geometry_status==='working_measured_wall_with_approximate_end_overhang_not_field_verified'&&w.sink_wall_contact_audit.working_span_residual_mm===3&&Math.abs(w.sink_wall_contact_audit.archive_span_residual_mm-157.667763)<1e-6&&w.sink_wall_contact_audit.field_verified===false,'K07 keep archive span discrepancy visible; not a measured physical gap');

check(shell.working_cutouts.length===2&&q.worktop_reconstruction.cutouts.cooking===null&&q.worktop_reconstruction.cutouts.sink===null,'K07 estimates do not overwrite actual cutouts');
for(const arm of ['cooking','sink']){const p=q.worktop_reconstruction.working_appliance_profile[arm],obj=by(p.id),hole=shell.working_cutouts.find(x=>x.arm===arm).bounds_xy_mm,b=placement[arm].bounds_xy_mm;check(obj&&eq(obj.preview_bounds[0].slice(0,2),b.slice(0,2))&&eq(obj.preview_bounds[1].slice(0,2),b.slice(2)),'K07 physical rim bounds '+arm);check(shell.rects.every(x=>!overlap(x,hole)),'K07 clear cutout '+arm);check(obj.kitchen_appliance_faces.length>10&&obj.field_verified===false,'K07 provisional appliance shell '+arm);for(const cab of ids.map(by))for(let i=0;i<cab.parts.length;i++){const x=cab.parts[i];if(cab.part_roles[i]==='carcass'&&x[2]+x[5]>shell.z1-(arm==='sink'?p.bowl_depth_mm:p.clearance_depth_mm)+1e-6)check(!overlap([x[0],x[1],x[0]+x[3],x[1]+x[4]],hole),'K07 cabinet clearance '+arm);}}
const appStart=source.indexOf('if(o.kitchen_appliance_faces){'),appEnd=source.indexOf('\\n ',appStart),appMesh=new Function('q','o','i','rgb',source.slice(appStart,appEnd));
for(const id of [17101,17102]){const obj=by(id),v=appMesh(obj.parts[0],obj,0,rgb);check(v.length>30&&v.length%3===0&&v.every(x=>x.slice(0,6).every(Number.isFinite)),'K07 real renderer appliance '+id);}
console.log('K07 working cutouts, physical rims, recessed sink and clearance meshes PASS');

const sinkRim=by(17102),sinkVertices=appMesh(sinkRim.parts[0],sinkRim,0,rgb),sinkProfile=q.worktop_reconstruction.working_appliance_profile.sink,sinkBounds=placement.sink.bounds_xy_mm,bowlCenter=[(sinkBounds[0]+sinkProfile.bowl_border_mm+sinkBounds[0]+(sinkBounds[2]-sinkBounds[0])*sinkProfile.bowl_width_fraction)/2,(sinkBounds[1]+sinkBounds[3])/2];
let bowlWalls=0;for(let i=0;i<sinkVertices.length;i+=3){const v=sinkVertices.slice(i,i+3);if(v.some(p=>p[2]<shell.z0)&&v.some(p=>p[2]>shell.z1)){const A=v[0],cx=v.reduce((n,p)=>n+p[0],0)/3,cy=v.reduce((n,p)=>n+p[1],0)/3;check(A[5]>0&&A[3]*(bowlCenter[0]-cx)+A[4]*(bowlCenter[1]-cy)>0,'K09 basin walls face inward and upwards');bowlWalls++;}}check(bowlWalls===8*(sinkProfile.round_corner_segments+1),'K09 rounded recessed basin walls');
console.log('K09 basin inward normals PASS');

for(const tap of sinkProfile.faucets){const f=by(tap.id),m=appMesh(f.parts[0],f,0,rgb);check(m.length>600&&m.every(x=>x.slice(0,6).every(Number.isFinite))&&f.actual_dimensions_mm===null,'K09 curved tap geometry '+tap.id);for(let i=0;i<3;i++){check(Math.abs(Math.min(...m.map(v=>v[i]))-f.preview_bounds[0][i])<1e-8&&Math.abs(Math.max(...m.map(v=>v[i]))-f.preview_bounds[1][i])<1e-8,'K09 tap bounds '+tap.id);}}
check(eq(by(17103),repeat.d.records.photo_objects.find(x=>x.id===17103))&&eq(by(17104),repeat.d.records.photo_objects.find(x=>x.id===17104)),'K09 deterministic faucet identities');
console.log('K09 rounded bowl and two separate curved taps PASS');

 
// K09: independent outward-normal audit of the actual spout tube triangles.
// The old ordering failed on the straight riser as well as the curved arc.
{
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],minus=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),avg=ps=>[0,1,2].map(j=>ps.reduce((n,p)=>n+p[j],0)/ps.length);
 const outward=(block,upperIndex,id)=>{const even=block.filter((_,i)=>i%2===0),c0=avg(even.map(f=>f.vertices[0])),c1=avg(even.map(f=>f.vertices[upperIndex])),axis=minus(c1,c0);
  for(const f of block){const [A,B,C]=f.vertices,n=cross(minus(B,A),minus(C,A)),m=avg(f.vertices),v=minus(m,c0),u=dot(v,axis)/dot(axis,axis),rad=v.map((x,j)=>x-u*axis[j]);check(dot(n,rad)>0,'K09 exterior tube normal '+id);}};
 for(const p of sinkProfile.faucets){
  const faces=by(p.id).kitchen_appliance_faces,start=96,segments=26,steps=20;
  for(let i=0;i<segments;i++)outward(faces.slice(start+i*steps*2,start+(i+1)*steps*2),1,p.id);
  const lever=faces.slice(start+segments*steps*2+steps);
  check(lever.length===112&&p.working_side_lever.status==='photo_observed_shape_working_dimensions_not_measured','K09 separate side-control profile '+p.id);
  for(let i=0;i<3;i++)outward(lever.slice(i*32,(i+1)*32),2,p.id);
 }
 const m=open(d=>{d.records.kitchen_geometry_audit.cabinet_reconstruction.worktop_reconstruction.working_appliance_profile.sink.faucets[0].working_side_lever.rise_mm+=5;});
 check(!eq(by(17103).kitchen_appliance_faces,m.d.records.photo_objects.find(p=>p.id===17103).kitchen_appliance_faces)&&eq(by(17104),m.d.records.photo_objects.find(p=>p.id===17104)),'K09 source lever mutation isolated');
 const ribFaces=sinkRim.kitchen_appliance_faces.filter(f=>f.color===sinkProfile.rib_css),rimTop=shell.z1+sinkProfile.rim_height_mm;
 check(ribFaces.length===sinkProfile.working_drainboard_ribs.count*14,'K09 connected drainboard ridges');
 const rx=ribFaces.flatMap(f=>f.vertices);check(Math.abs(Math.min(...rx.map(v=>v[2]))-rimTop)<1e-8&&Math.abs(Math.max(...rx.map(v=>v[2]))-rimTop-sinkProfile.rib_height_mm)<1e-8,'K09 no floating ribs');
 check(ribFaces.every(f=>{const [A,B,C]=f.vertices;return Math.hypot(...cross(minus(B,A),minus(C,A)))>1e-8;}),'K09 nondegenerate ridges');
 check(rx.every(p=>p[0]>sinkBounds[0]+(sinkBounds[2]-sinkBounds[0])*sinkProfile.bowl_width_fraction&&p[0]<sinkBounds[2]),'K09 ribs remain on wing');
 console.log('K09 exterior tube normals, side levers, attached cross-wing relief and isolated mutation PASS');
}

 
// K07 physical UV coordinates are derived from the same L envelope as the actual mesh.
{
 const uv=w.worktop_texture_grid,mat=q.worktop_reconstruction.material;
 check(uv.id===mat.texture_id&&eq(uv.grid_mm,[w.front_planes_mm.cooking,w.front_planes_mm.sink,...mat.working_repeat_mm]),'K07 canonical texture origin and repeat');
 check(eq(uv.z_range_mm,[shell.z0,shell.z1])&&uv.physical_scale_verified===false,'K07 texture follows slab and preserves unknown scale');
 const m=open(d=>{const x=d.records.kitchen_geometry_audit.cabinet_reconstruction;x.owner_request.actual_depths_mm=[610,620];x.worktop_reconstruction.material.working_repeat_mm=[610,1952];});
 const u=m.d.records.kitchen_geometry_audit.cabinet_reconstruction.runtime_audit.worktop_datums;
 check(eq(u.worktop_texture_grid.grid_mm,[u.front_planes_mm.cooking,u.front_planes_mm.sink,610,1952])&&u.worktop_texture_grid.grid_mm[0]===uv.grid_mm[0]-10&&u.worktop_texture_grid.grid_mm[1]===uv.grid_mm[1]+20,'K07 UV mutation reaches measured datum');
 check(eq(m.d.records.architecture,a.d.records.architecture),'K07 material mutation does not alter architecture');
 console.log('K07 photo texture canonical UV origin, repeat, edge level and mutation PASS');
}

// K04-Q07: preserve both raw owner constraints; a candidate mapping is not a geometry correction.
{
 const v=w.sink_wall_measurement_audit;
 check(v.actual_finished_wall_span_mm===2323&&Math.abs(v.owner_minus_archive_mm-154.667763)<1e-6,'K04 measured wall distinct from archive');
 check(v.working_derived_back_edge_mm===2326&&v.working_minus_measured_mm===3&&v.historical_front_derived_back_edge_mm===2666&&v.historical_front_minus_working_mm===340,'K04 unresolved current dimension chain');
 check(v.alternate_arm_mapping_back_edge_mm===2332&&v.alternate_minus_measured_mm===9&&!v.field_verified,'K04 alternate hypothesis only');
 const m=open(d=>{d.records.kitchen_geometry_audit.cabinet_reconstruction.owner_request.sink_wall_span_observation.actual_finished_wall_span_mm=2330;});
 const q2=m.d.records.kitchen_geometry_audit.cabinet_reconstruction.runtime_audit.worktop_datums;
 check(q2.sink_wall_measurement_audit.working_minus_measured_mm===3&&q2.sink_rear_estimate_mm===2333&&q2.sink_wall_measurement_audit.alternate_minus_measured_mm===2,'K04 owner measurement mutation');
 check(!eq(m.d.records.architecture,a.d.records.architecture)&&!eq(m.d.records.photo_objects,a.d.records.photo_objects),'K04 source observation drives shared architecture and objects');
 console.log('K04 wall measurement, competing dimension chains and unchanged geometry PASS');
}


// K04-Q07a: independently cross-check all four interpretations against measured appliance offsets.
{
 const v=w.sink_wall_measurement_audit,byId=Object.fromEntries(v.datum_candidates.map(x=>[x.id,x]));
 check(v.datum_candidates.length===4&&v.datum_resolution_status==='no_candidate_satisfies_both_constraints','K04 all four datum candidates, no silently chosen mapping');
 const expected={recorded_front:[[1732,2066],[2332,2666],[572,481],343],recorded_full:[[1132,1466],[1732,2066],[-28,-119],-257],swapped_front:[[2066,1732],[2666,2332],[906,147],9],swapped_full:[[1466,1132],[2066,1732],[306,-453],-591]};
 for(const [id,[front,back,clear,residual]] of Object.entries(expected)){
  const x=byId[id];check(eq(x.straight_front_mm,front)&&eq(x.back_edge_mm,back)&&eq(x.appliance_inner_corner_clearance_mm,clear)&&x.sink_back_minus_wall_mm===residual&&!x.field_verified,'K04 candidate '+id);
  check(x.appliance_fits_straight_arms===clear.every(v=>v>=0)&&x.sink_back_fits_measured_wall_span===(residual<=0),'K04 conditional candidate flags '+id);
 }
 const m=open(d=>{d.records.kitchen_geometry_audit.cabinet_reconstruction.owner_request.sink_wall_span_observation.actual_finished_wall_span_mm=2332;});
 const q2=m.d.records.kitchen_geometry_audit.cabinet_reconstruction.runtime_audit.worktop_datums.sink_wall_measurement_audit;
 check(q2.datum_resolution_status==='candidate_not_field_verified'&&q2.datum_candidates.find(x=>x.id==='swapped_front').sink_back_minus_wall_mm===0&&!q2.datum_candidates.find(x=>x.id==='swapped_front').field_verified,'K04 candidate becomes feasible but not verified');
 check(q2.working_wall_span_mm===2332&&q2.working_derived_back_edge_mm===2335,'K04 measured wall drives architecture and worktop; old candidate remains diagnostic');
 console.log('K04 four datum hypotheses, appliance offset cross-check and mutation PASS');
}

// K04-Q07a: direct measurement remains null; owner estimate drives shared working geometry.
{const x=observed.sink_worktop_overhang_observation;check(x.estimated_end_overhang_mm===3&&x.status==='owner_approximate_not_direct_measurement','K04 preserve approximate source');const m=open(d=>{d.records.kitchen_geometry_audit.cabinet_reconstruction.owner_request.sink_worktop_overhang_observation.estimated_end_overhang_mm=8;});const y=m.d.records.kitchen_geometry_audit.cabinet_reconstruction.runtime_audit.worktop_datums;check(y.working_arm_lengths_mm[1]===2331&&Math.abs(y.working_arm_lengths_mm[0]-contactLength)<1e-8,'K04 overhang mutation reaches shared arm');check(eq(m.d.records.architecture,a.d.records.architecture),'K04 architecture untouched');console.log('K04 approximate overhang source and geometry mutation PASS');}

 // K04: independent geometry/plan/ceiling coverage for the existing return.
 {
 const r=a.d.records,k=r.kitchen_graphite_return_audit,face=id=>r.architecture.find(q=>q.id===id),q=face('face-3440051').triangles.flat(),v=face('face-3440091').triangles.flat(),X=Math.max(...q.map(p=>p[0])),B=Math.min(...q.map(p=>p[0])),Y=q[0][1],y=Math.min(...v.map(p=>p[1]));
 check(X-B===2323&&v.every(p=>p[0]===B)&&Math.max(...v.map(p=>p[1]))===Y&&Y-y===552,'K04 exact shared measured corner with owner measured depth');
 const floor=r.floors.find(q=>q.id===3440128),ring=floor.rings[0],sect=a.v.working.architectural_plan.wall_sections.find(q=>q.id===k.wall_id);
 for(const p of [[B,y],[B,Y],[X,Y]]){check(ring.some(v=>eq(v,p))&&sect.rings.flat().some(v=>eq(v,p)),'K04 floor/section shared corner '+p);}
 const z=face('face-3440128').triangles[0][0][2],area=t=>Math.abs((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]))/2;
 const visible=a.v.working.surfaces.filter(q=>q.entity_id==='face-3440051'||q.entity_id==='face-3440091');
 check(visible.length>0&&visible.every(s=>s.pts.every(p=>p[2]>=z)),'K04 active wall skin');
 check(!a.v.working.surfaces.some(s=>['face-3439640','face-3439214','face-3440192','face-3440259','kitchen-south-east-return'].includes(s.entity_id)),'K04 buried skins not rendered');
 check(Math.abs(face('face-3440128').triangles.reduce((s,t)=>s+area(t),0)-floor.area*1e6)<1e-5&&Math.abs(face('ceiling-room-7').triangles.reduce((s,t)=>s+area(t),0)-floor.area*1e6)<1e-5,'K04 floor and ceiling area');
 check(r.wall_floor_intersection_audit.find(x=>x.room_id===7).section_overlaps.length===0,'K04 no wall intersects clear floor');
 check(r.elevations.filter(e=>['257','295'].includes(e.id)).every(e=>e.geometry.width===2323&&e.geometry.active_source_face_ids.length===1),'K04 elevation actual width');
 const m=open(d=>{d.records.kitchen_geometry_audit.cabinet_reconstruction.owner_request.sink_wall_span_observation.actual_finished_wall_span_mm+=10;});const mr=m.d.records,mk=mr.kitchen_graphite_return_audit;
 check(mk.working_span_mm===2333&&mk.return_x_mm===B-10&&Math.abs(mk.floor_area_m2-k.floor_area_m2 +5520/1e6)<1e-8,'K04 wall measurement mutation propagates clear floor');
 check(eq(mr.floors.filter(q=>q.id!==3440128),r.floors.filter(q=>q.id!==3440128))&&eq(m.v.working.architectural_plan.openings,a.v.working.architectural_plan.openings),'K04 adjacent floors and openings unchanged');
 const depth=observed.graphite_return_depth_observation;check(depth.actual_finished_return_depth_mm===552&&depth.status==='owner_measured'&&k.return_depth_residual_mm===0,'K04 Q08 owner datum');
 const mDepth=open(d=>{d.records.kitchen_geometry_audit.cabinet_reconstruction.owner_request.graphite_return_depth_observation.actual_finished_return_depth_mm+=10;});const dk=mDepth.d.records.kitchen_graphite_return_audit;check(dk.return_depth_mm===562&&dk.graphite_wall_y_mm===Y+10&&Math.abs(dk.floor_area_m2-k.floor_area_m2+23230/1e6)<1e-8,'K04 depth mutation');check(eq(mDepth.d.records.floors.filter(q=>q.id!==3440128),r.floors.filter(q=>q.id!==3440128))&&eq(mDepth.v.working.architectural_plan.openings,a.v.working.architectural_plan.openings),'K04 Q08 other rooms and doors preserved');
 const cook=face('face-3440211').triangles.flat();check(Math.min(...cook.map(p=>p[1]))===Y&&r.elevations.find(e=>e.id==='296').geometry.width===552,'K04 cooking wall and return elevation share new corner');
 const rv={};win.HomeTwinWorking.openDatabase(rv,a.d);check(eq(rv.working.architectural_plan,a.v.working.architectural_plan)&&eq(a.d.records.kitchen_graphite_return_audit,k),'K04 reopen idempotence');
 console.log('K04 graphite return, shared floor/ceiling/section/elevations, isolated mutation and reopen PASS');
 }

{
 const item=a.d.records.inventory.items.find(x=>x.source==='archive'&&x.source_id===89);
 check(item.room_id===7&&item.footprint_room_id===null&&item.room_status==='photo_observed_archive_candidate'&&item.physical_status==='superseded'&&item.source_photo_refs.includes('K-photo-04'),'K04 archive footprint conflict does not erase photo-supported identity');
 console.log('K04 historical cabinet 89 provenance and superseded identity PASS');
}

{
 const p=a.d.records.kitchen_geometry_audit.upper_storage_reconstruction;
 const objects=p.runtime_audit.object_ids.map(by);
 check(objects.length===4&&new Set(objects.map(o=>o.id)).size===4,'K09 one upper cabinet and three shelves');
 for(const obj of objects){
  check(obj.actual_dimensions_mm===null&&obj.field_verified===false&&obj.parts.every(q=>q.slice(3,6).every(v=>v>0)),'K09 photo estimate status and positive geometry');
  check(a.d.records.elevations.some(e=>e.geometry?.object_details?.some(q=>q.id===obj.id)),'K09 shared elevation '+obj.id);
  check(eq(obj,repeat.d.records.photo_objects.find(x=>x.id===obj.id)),'K09 deterministic '+obj.id);
 }
 check(objects[0].part_roles.filter(x=>x.startsWith('door_')).length===2,'K09 two cabinet doors');
 for(const obj of objects.slice(1))check(obj.part_roles.filter(x=>x==='bracket_wall').length===2&&obj.part_roles.filter(x=>x==='bracket_horizontal').length===2,'K09 two brackets each shelf');
 const m=open(d=>{d.records.kitchen_geometry_audit.upper_storage_reconstruction.shelves[0].width_mm+=10;});
 const get=id=>m.d.records.photo_objects.find(x=>x.id===id);
 check(get(17111).parts[0][3]===by(17111).parts[0][3]+10&&eq(get(17112),by(17112)),'K09 isolated shelf mutation');
 console.log('K09 upper storage four IDs, shared elevations, brackets, deterministic mutation PASS');
}

{
 const p=a.d.records.kitchen_geometry_audit.major_appliances_reconstruction,ap=p.runtime_audit,oven=by(17120),micro=by(17121),hood=by(17122),duct=by(17123),cab=by(17091),center=(placement.cooking.bounds_xy_mm[1]+placement.cooking.bounds_xy_mm[3])/2;
 check(ap.ids.length===4&&new Set(ap.ids).size===4,'K08 four stable independent objects');
 const near=(a,b)=>Math.abs(a-b)<1e-6;
 check(near((oven.preview_bounds[0][1]+oven.preview_bounds[1][1])/2,center)&&near((hood.preview_bounds[0][1]+hood.preview_bounds[1][1])/2,center),'K08 oven and hood aligned to measured hob');
 check(oven.parent_cabinet_id===17091&&cab.part_roles.every(x=>!x.startsWith('oven_')),'K08 no duplicated oven');
 const body=oven.parts.find((_,i)=>oven.part_roles[i]==='oven_body');
 for(const c of cab.parts)check(![0,1,2].every(j=>Math.min(body[j]+body[j+3],c[j]+c[j+3])-Math.max(body[j],c[j])>1e-6),'K08 oven body does not occupy cabinet solid');
 check(near(micro.preview_bounds[0][2],w.top_world_z_mm)&&micro.preview_bounds[0][1]>placement.cooking.bounds_xy_mm[3],'K08 microwave sits on worktop clear of hob');
 const path=duct.duct_path,upper=by(17110);
 check(near(path.centers.at(-1)[1],w.front_planes_mm.sink-600)&&duct.preview_bounds[0][2]>upper.preview_bounds[1][2],'K08 duct wall contact and cabinet clearance');
 check(near(path.centers[0][1],center-p.hood.chimney_width_mm/2),'K08 pipe connects hood');
 for(const obj of [oven,micro,hood,duct]){check(obj.field_verified===false&&obj.actual_dimensions_mm!==null,'K08 measured partial dimensions, not full field verification');check(eq(obj,repeat.d.records.photo_objects.find(x=>x.id===obj.id)),'K08 deterministic '+obj.id);check(a.d.records.elevations.some(e=>e.geometry?.object_details?.some(d=>d.id===obj.id)),'K08 shared elevation '+obj.id);}
 for(const obj of [hood,duct]){const v=appMesh(obj.parts[0],obj,0,rgb);check(v.length===obj.kitchen_appliance_faces.length*3&&v.every(q=>q.slice(0,6).every(Number.isFinite)),'K08 real renderer mesh '+obj.id);}
 const moved=pm.d.records.photo_objects.find(x=>x.id===17122);check(near(moved.preview_bounds[0][1],hood.preview_bounds[0][1]-10),'K08 measured hob offset drives hood');
 console.log('K08 aligned separate oven, microwave, tapered hood, continuous duct, clearance, elevations and mutation PASS');
}

{
 const p=a.d.records.kitchen_geometry_audit.major_appliances_reconstruction,req=p.owner_request,near=(a,b)=>Math.abs(a-b)<1e-6;
 check(eq(req.raw_mm,{A:596,B:445,C:600,D:864,E:110})&&req.status==='owner_confirmed','K08 exact owner observation');
 check(near(by(17120).preview_bounds[1][1]-by(17120).preview_bounds[0][1],596)&&near(by(17121).preview_bounds[1][1]-by(17121).preview_bounds[0][1],445)&&near(by(17122).preview_bounds[1][1]-by(17122).preview_bounds[0][1],600)&&near(by(17122).preview_bounds[0][2]-w.top_world_z_mm,864)&&by(17123).duct_path.diameter_mm===110,'K08 five measured values physically implemented');
 const m=open(d=>{d.records.kitchen_geometry_audit.major_appliances_reconstruction.owner_request.hood_bottom_above_worktop_mm+=10;});check(near(m.d.records.photo_objects.find(x=>x.id===17122).preview_bounds[0][2]-by(17122).preview_bounds[0][2],10),'K08 measured hood height mutation');console.log('K08-Q01 exact five owner dimensions and mutation PASS');
}
{
 const p=a.d.records.kitchen_geometry_audit.entry_accessories_reconstruction,ids=p.runtime_audit.ids,fridge=by(17130),old=a.d.records.objects.find(x=>x.id===87),near=(a,b)=>Math.abs(a-b)<1e-6;
 check(ids.length===9&&new Set(ids).size===9&&old.current_model===false&&old.render_suppressed_by===17130&&a.d.meta.skip_asset_ids.includes(87),'K10 single fridge identity and nine objects');
 check(near(fridge.preview_bounds[0][2],o.floor_z_mm)&&fridge.preview_bounds[1][0]<7581.143858&&fridge.part_roles.includes('upper_door')&&fridge.part_roles.includes('freezer_door'),'K10 two doors on floor clear of entry');
 const ret=a.d.records.architecture.find(x=>x.id==='face-3440091').triangles.flat(),X=ret[0][0],lo=Math.min(...ret.map(v=>v[1])),hi=Math.max(...ret.map(v=>v[1]));
 for(const id of [17131,17132,17133]){const k=by(id);check(k.preview_bounds[0][1]>lo&&k.preview_bounds[1][1]<hi&&near(k.preview_bounds[1][0],X)&&k.part_roles.filter(x=>x==='front_slat').length===2,'K10 baskets fit measured return '+id);check(a.d.records.elevations.some(e=>e.geometry?.object_details?.some(x=>x.id===id)),'K10 basket shared elevation '+id);}
 const pairOverlap=(x,y)=>[0,1,2].every(j=>Math.min(x.preview_bounds[1][j],y.preview_bounds[1][j])-Math.max(x.preview_bounds[0][j],y.preview_bounds[0][j])>1e-6);
 for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)check(!pairOverlap(by(ids[i]),by(ids[j])),'K10 independent accessories no overlap '+ids[i]+'/'+ids[j]);
 for(const id of ids){const k=by(id);check(k.field_verified===false&&k.actual_dimensions_mm===null&&eq(k,repeat.d.records.photo_objects.find(x=>x.id===id)),'K10 provenance/determinism '+id);}
 const m=open(d=>{d.records.kitchen_geometry_audit.entry_accessories_reconstruction.owner_request.basket_width_mm-=10;});check(near(m.d.records.photo_objects.find(x=>x.id===17131).preview_bounds[1][1]-by(17131).preview_bounds[1][1],-10)&&eq(m.d.records.photo_objects.find(x=>x.id===17130),fridge),'K10 independent basket mutation');const dims=k=>k.preview_bounds[1].map((v,i)=>v-k.preview_bounds[0][i]);check(dims(fridge).every((v,i)=>near(v,[590,590,2000][i])),'K10-Q01 fridge exact outer envelope incl handle');for(const id of [17131,17132,17133]){const k=by(id);check(dims(k).every((v,i)=>near(v,[141,500,440][i]))&&near(hi-k.preview_bounds[1][1],7),'K10-Q01 basket profile and clearance '+id);}console.log('K10 refrigerator identity, three baskets, two rails, magnetic strip, socket plates, collisions and mutation PASS');
}

{
 const p=a.d.records.kitchen_geometry_audit.dining_reconstruction,ids=p.runtime_audit.ids,table=by(17140),old=a.d.records.objects.find(q=>q.id===88),near=(a,b)=>Math.abs(a-b)<1e-6;
 check(eq(ids,[17140,17141,17143,17144,17145])&&new Set(ids).size===5&&old.current_model===false&&old.render_suppressed_by===17140&&a.d.meta.skip_asset_ids.includes(88),'K11 five independent objects and suppressed archive group');
 check(table.part_roles.filter(x=>x==='table_leg').length===4&&table.part_roles.includes('tabletop'),'K11 actual table geometry');
 for(const id of [17141,17143,17144]){const k=by(id);check(k.part_roles.filter(x=>x==='back_slat').length===3&&k.part_roles.includes('green_seat_cushion'),'K11 ladder back and cushion '+id);}
 check(by(17145).parts.find((q,i)=>by(17145).part_roles[i]==='round_stool_seat')[7].shape==='cylinder','K11 round stool');
 for(const id of ids){const k=by(id);check((id===17140?eq(k.actual_dimensions_mm,[1118,737,733]):k.actual_dimensions_mm===null)&&k.field_verified===false&&near(k.preview_bounds[0][2],o.floor_z_mm)&&eq(k,repeat.d.records.photo_objects.find(x=>x.id===id)),'K11 provenance/contact/reopen '+id);}
 const top=table.parts.find((q,i)=>table.part_roles[i]==='tabletop');check(eq(top.slice(3,5),[1118,737])&&near(top[2]+top[5]-table.preview_bounds[0][2],733),'K11 measured solid tabletop');
  check(!by(17142)&&!a.v.photo_layer.objects.some(q=>q.id===17142)&&a.d.records.elevations.every(e=>!e.geometry?.object_details?.some(q=>q.id===17142)),'K11 removed fourth chair in all derived views');
  const m=open(d=>{const x=d.records.kitchen_geometry_audit.dining_reconstruction.owner_request;x.table_width_mm+=5;x.table_depth_mm+=4;x.table_height_mm+=7;x.chair_count=4;});const mt=m.d.records.photo_objects.find(q=>q.id===17140),part=mt.parts.find((q,i)=>mt.part_roles[i]==='tabletop');check(eq(part.slice(3,5),[1123,741])&&near(mt.preview_bounds[1][2]-table.preview_bounds[1][2],7)&&eq(m.d.records.photo_objects.find(q=>q.id===17131),by(17131)),'K11 independent table mutation');
  check(m.d.records.photo_objects.some(q=>q.id===17142),'K11 inventory mutation');m.d.records.kitchen_geometry_audit.dining_reconstruction.owner_request.chair_count=3;win.HomeTwinWorking.openDatabase({},m.d);check(!m.d.records.photo_objects.some(q=>q.id===17142)&&m.d.records.elevations.every(e=>!e.geometry?.object_details?.some(q=>q.id===17142)),'K11 inventory mutation removes stale elevation on reopen');
 console.log('K11 table, chairs, green cushions, round stool, shared floor, solid clearance and mutation PASS');
}

{
 const o=by(17140),q=o.parts[0],m=o.dining_top_material,source=read('office-update-loader.js'),start=source.indexOf('if(o.dining_top_material&&'),end=source.indexOf('\\n const shape=',start);
 check(m?.source_ref==='K-material-01'&&m.sample_indices_hex.length===48*30&&m.palette.length===16&&m.grain_axis==='x'&&m.physical_scale_verified===false&&start>=0&&end>start,'K11 material source and working scale');
 const verts=new Function('o','q','i','rgb','partVertices',source.slice(start,end).replace(/\\n/g,'\n'))(o,q,0,()=>[161,133,105,255],()=>{throw Error('K11 material fallback');});
 const top=verts.filter(v=>v[5]===1),colors=new Set(top.map(v=>v[6].join(','))),near=(a,b)=>Math.abs(a-b)<1e-6;
 check(top.length===47*29*6&&verts.length-top.length===30&&colors.size===16,'K11 one photo-colored closed top mesh');
 for(let j=0;j<3;j++)check(near(Math.min(...verts.map(v=>v[j])),q[j])&&near(Math.max(...verts.map(v=>v[j])),q[j]+q[j+3]),'K11 material envelope unchanged '+j);
 let area=0;for(let i=0;i<top.length;i+=3){const [A,B,C]=top.slice(i,i+3);area+=Math.abs((B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]))/2;}
 check(near(area,q[3]*q[4]),'K11 one top surface, no coincident overlay');
 console.log('K11 table original photo material, exact mesh envelope and surface area PASS');
}

{const near=(a,b)=>Math.abs(a-b)<1e-6,old=open(d=>{delete d.records.kitchen_geometry_audit.cabinet_reconstruction.owner_request.cooking_wall_contact_observation;}),oldSlab=old.d.records.photo_objects.find(x=>x.id===17100),cabinet=by(17093);
check(near(endY-Math.max(...worktop.worktop_shell.boundary.map(p=>p[1])),0)&&near(endY-Math.max(...cabinet.parts.map(p=>p[1]+p[4])),0),'K04-Q09 physical slab and cabinet end contact');
check(near(endY-oldSlab.preview_bounds[1][1],contactLength-2332)&&endY-oldSlab.preview_bounds[1][1]>250,'K04-Q09 reproduces old gap');
check(eq(old.d.records.architecture,a.d.records.architecture)&&eq(old.d.records.floors,a.d.records.floors)&&eq(old.v.working.architectural_plan,a.v.working.architectural_plan),'K04-Q09 architecture and openings unchanged');
const m=open(d=>{d.records.kitchen_geometry_audit.cabinet_reconstruction.owner_request.cooking_wall_contact_observation.working_gap_mm=5;});
check(near(endY-m.d.records.photo_objects.find(q=>q.id===17100).preview_bounds[1][1],5),'K04-Q09 mutation changes physical gap');
console.log('K04-Q09 physical end contact, former gap, isolated architecture and mutation PASS');}
