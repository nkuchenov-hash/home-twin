import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),win={};
new Function('window',read('working-model.js'))(win);
const raw=read('apartment-db.json');

const oldIds=[89,90,91,92,93,94,95,96],ids=oldIds.map(x=>17000+x),keep=[],eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),check=(v,msg)=>{if(!v)throw Error(msg)};
function open(edit){const d=JSON.parse(raw),v={};edit?.(d);win.HomeTwinWorking.openDatabase(v,d);return {d,v};}
const a=open(),b=open(d=>{delete d.records.kitchen_geometry_audit.cabinet_reconstruction;});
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
check(eq(a.d.records.photo_objects.filter(x=>!ids.includes(x.id)),b.d.records.photo_objects),'unrelated photo objects');
check(eq(a.v.working.surfaces,b.v.working.surfaces),'architectural surfaces unchanged');
check(eq(a.v.working.architectural_plan,b.v.working.architectural_plan),'architectural wall plan unchanged');
for(const arm of ['sink','cooking'])check(a.d.records.elevations.some(e=>e.geometry?.faces?.includes(Number(q.wall_face_ids[arm].slice(5)))&&e.geometry.object_details?.some(x=>ids.includes(x.id))),'elevations '+arm);
const chain=q.working_cooking_front_photo,ordered=chain.left_to_right_archive_ids.map(id=>o.modules.find(v=>v.archive_id===id)),sum=ordered.reduce((v,u)=>v+u.width_mm,0);
const effectiveBreaks=chain.normalized_breakpoints.slice();
if(q.owner_request.actual_cooking_narrow_front_width_mm!=null){
 const first=(q.owner_request.actual_cooking_narrow_front_width_mm+q.working_profile.reveal_mm)/sum,originalFirst=effectiveBreaks[1];
 for(let i=1;i<effectiveBreaks.length;i++)effectiveBreaks[i]=first+(1-first)*(chain.normalized_breakpoints[i]-originalFirst)/(1-originalFirst);
}
for(let i=0;i<ordered.length;i++){check(Math.abs(ordered[i].width_mm/sum-(effectiveBreaks[i+1]-effectiveBreaks[i]))<1e-8,'photo width ratio '+ordered[i].id);if(i)check(Math.abs(ordered[i-1].visible_span_mm[0]-ordered[i].visible_span_mm[1])<1e-8,'cooking chain contact');}
check(eq(by(17090).facade_panels.map(v=>v.kind),['knob','knob']),'both oven-adjacent knobs from photo');
check(by(17091).part_roles.includes('oven_glass')&&by(17091).part_roles.includes('pull_0'),'oven and lower drawer');
const corner=ordered.at(-1),sink=o.modules.find(u=>u.archive_id===89);
check(Math.abs(corner.body_bounds_xy_mm[0]-sink.body_bounds_xy_mm[2])<1e-8&&Math.abs(corner.visible_span_mm[0]-sink.body_bounds_xy_mm[3])<1e-8,'continuous corner datums');
check(Math.abs(corner.hidden_corner_span_mm[0]-sink.body_bounds_xy_mm[1])<1e-8,'hidden corner to shared wall');
const observed=q.owner_request,w=o.worktop_datums;
check(observed.actual_worktop_height_mm===905&&observed.actual_depths_mm.every(v=>v===600)&&observed.actual_plinth_height_mm===150,'owner measurements recorded');
check(observed.actual_worktop_thickness_mm===40&&observed.actual_cooking_narrow_front_width_mm===145&&observed.actual_arm_lengths_mm.every(v=>v===null),'confirmed thickness and facade; no direct rear arm measurement');
check(eq(observed.actual_appliance_outer_dimensions_mm,{cooking_hob:[580,510],sink:[580,480]}),'appliance external sizes not cutouts');
check(eq(observed.additional_owner_responses.map(v=>v.raw_mm),[{A:582,B:1005,E:40,G:145},{A1:2066,B1:1732}]),'raw owner dimensions retained');
check(eq(observed.actual_front_arm_lengths_mm,[1732,2066])&&eq(observed.front_arm_source.labels,{A1:'sink',B1:'cooking'}),'owner annotated variant 1');
check(eq(w.derived_arm_lengths_mm,[2332,2666])&&w.working_arm_lengths_mm.every((v,i)=>Math.abs(v-w.derived_arm_lengths_mm[i])<1e-8),'front lengths plus perpendicular depth derive full arms');
check(Math.abs(w.wall_span_audit.sink.span_outside_source_face_mm-497.667763)<1e-6&&w.wall_span_audit.cooking.span_outside_source_face_mm<1e-6,'unresolved archive wall contact remains visible');
const frontMut=open(d=>{const x=d.records.kitchen_geometry_audit.cabinet_reconstruction.owner_request;x.actual_front_arm_lengths_mm=[1742,2086];x.actual_depths_mm=[610,620];});
const frontMutAudit=frontMut.d.records.kitchen_geometry_audit.cabinet_reconstruction.runtime_audit.worktop_datums;
check(eq(frontMutAudit.derived_arm_lengths_mm,[2362,2696])&&frontMutAudit.working_arm_lengths_mm.every((v,i)=>Math.abs(v-frontMutAudit.derived_arm_lengths_mm[i])<1e-8),'front measurement and opposite depth mutation');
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
