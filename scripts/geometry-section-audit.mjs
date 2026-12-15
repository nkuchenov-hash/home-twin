// Independent geometric comparison of the active 3D surfaces and 2D plan.
// Usage: node scripts/geometry-section-audit.mjs > section-audit.json
// Shadow diagnostic: archived structural surfaces are not yet closed solids.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

const EPS=1e-7, MATCH_MM=.05;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const length=e=>dist(e.a,e.b);
function sectionTriangle(t,z){
 const dz=t.map(p=>p[2]-z),hits=[];
 if(dz.every(v=>Math.abs(v)<EPS))return {coplanar:true};
 const add=p=>{const q=p.slice(0,2);if(!hits.some(v=>dist(v,q)<EPS))hits.push(q);};
 for(let i=0;i<3;i++){const j=(i+1)%3,u=dz[i],v=dz[j];
  if(Math.abs(u)<EPS)add(t[i]);
  if((u>EPS&&v< -EPS)||(u< -EPS&&v>EPS))add(lerp(t[i],t[j],u/(u-v)));
 }
 return hits.length===2&&dist(...hits)>EPS?{a:hits[0],b:hits[1]}:null;
}
function meshSection(surfaces,z){
 const edges=[],coplanar=new Set(),counts={};
 for(const f of surfaces){
  if(!['architecture','wall','reveal'].includes(f.kind))continue;
  for(let i=1;i<f.pts.length-1;i++){
   const e=sectionTriangle([f.pts[0],f.pts[i],f.pts[i+1]],z);
   if(e?.coplanar){coplanar.add(f.entity_id);continue;}
   if(e){edges.push({...e,id:f.entity_id,kind:f.kind});counts[f.kind]=(counts[f.kind]||0)+1;}
  }
 }
 return {edges,coplanar:[...coplanar],counts};
}
function ringEdges(records){
 return records.flatMap(w=>w.rings.flatMap(ring=>ring.map((a,i)=>({a,b:ring[(i+1)%ring.length],id:w.id})).filter(e=>length(e)>EPS)));
}
// Project only geometrically coincident/near-collinear intervals onto the
// tested segment; merge intervals so overlapping triangles cannot inflate coverage.
// MATCH_MM is a diagnostic matching threshold, not a survey or release tolerance.
function coverage(e,candidates,tol=MATCH_MM){
 const l=length(e);if(l<EPS)return {matched_mm:0,unmatched:[],source_ids:[]};
 const u=sub(e.b,e.a).map(v=>v/l),ranges=[],ids=new Set();
 for(const q of candidates){
  const A=sub(q.a,e.a),B=sub(q.b,e.a);
  if(Math.abs(cross(u,A))>tol||Math.abs(cross(u,B))>tol)continue;
  const x=dot(u,A),y=dot(u,B),lo=Math.max(0,Math.min(x,y)),hi=Math.min(l,Math.max(x,y));
  if(hi-lo<=EPS)continue;
  ranges.push([lo,hi]);if(q.id!=null)ids.add(q.id);
 }
 ranges.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 let end=0,matched=0;const gaps=[];
 for(const [a,b] of ranges){if(a>end+EPS)gaps.push([end,a]);if(b>end){matched+=b-Math.max(a,end);end=b;}}
 if(end<l-EPS)gaps.push([end,l]);
 return {matched_mm:matched,unmatched:gaps.map(([a,b])=>({a:lerp(e.a,e.b,a/l),b:lerp(e.a,e.b,b/l),length_mm:b-a})),source_ids:[...ids].sort()};
}
function pointSegment(p,e){
 const u=sub(e.b,e.a),d=dot(u,u);if(d<EPS)return dist(p,e.a);
 return dist(p,lerp(e.a,e.b,Math.max(0,Math.min(1,dot(sub(p,e.a),u)/d))));
}
const roomProximity=(p,rooms)=>rooms.filter(r=>r.edges.some(e=>pointSegment(p,e)<=600)).map(r=>r.id);
// 600 mm is a spatial search radius for triage only; it does not assert ownership.
function audit(db,view){
 const r=db.records,p=view.working.architectural_plan,plan=p.wall_boundary;
 const rooms=r.rooms.map(q=>({id:q.id,name:q.name,edges:ringEdges([r.floors.find(f=>f.id===q.geometry.floor_id)])}));
 const rawEdges=ringEdges(p.wall_sections),z=p.cut_height_mm,mesh=meshSection(view.working.surfaces,z);
 const openings=ringEdges(p.openings),candidates=[...rawEdges,...openings];
 const planRows=plan.map(e=>{
  const c=coverage(e,mesh.edges),owners=coverage(e,candidates).source_ids;
  return {a:e.a,b:e.b,length_mm:length(e),matched_mm:c.matched_mm,unmatched:c.unmatched,mesh_source_ids:c.source_ids,plan_candidate_ids:owners,near_room_ids:roomProximity(lerp(e.a,e.b,.5),rooms)};
 });
 const meshById=new Map();
 for(const e of mesh.edges){
  const c=coverage(e,plan),row=meshById.get(e.id)||{id:e.id,kind:e.kind,raw_segment_length_mm:0,matched_raw_length_mm:0,unmatched_raw_length_mm:0,near_room_ids:[],plan_section_candidate_ids:[]};
  row.raw_segment_length_mm+=length(e);row.matched_raw_length_mm+=c.matched_mm;row.unmatched_raw_length_mm+=length(e)-c.matched_mm;
  row.near_room_ids=[...new Set([...row.near_room_ids,...roomProximity(lerp(e.a,e.b,.5),rooms)])];
  row.plan_section_candidate_ids=[...new Set([...row.plan_section_candidate_ids,...coverage(e,candidates).source_ids])];
  meshById.set(e.id,row);
 }
 const perWall=p.wall_sections.map(w=>{
  const es=ringEdges([w]),same=mesh.edges.filter(e=>e.id===w.id),matched=new Set();
  for(const e of es)for(const id of coverage(e,mesh.edges).source_ids)matched.add(id);
  return {id:w.id,section_edges:es.length,same_id_mesh_segments:same.length,geometric_candidate_mesh_ids:[...matched].sort(),source_status:w.source_status};
 });
 const summarize=rows=>({plan_edge_count:rows.length,plan_length_mm:rows.reduce((s,e)=>s+e.length_mm,0),matched_mm:rows.reduce((s,e)=>s+e.matched_mm,0),unmatched_mm:rows.reduce((s,e)=>s+e.length_mm-e.matched_mm,0)});
 return {schema:1,mode:'shadow_diagnostic_not_release_gate',cut_world_z_mm:z,match_distance_mm:MATCH_MM,
  limits:['Boundary-length comparison only; not solid symmetric-difference area.','3D input includes archived open surfaces and internal faces. Raw mesh lengths may count duplicated/overlapping segments.','Plan opening edges may be intentionally different from frame/finish surfaces. Candidate IDs and room proximity do not prove physical ownership.','Other cut heights have mesh-only counts until a corresponding independent plan section exists.'],
  plan:summarize(planRows),rooms:rooms.map(q=>({id:q.id,name:q.name,...summarize(planRows.filter(e=>e.near_room_ids.includes(q.id)))})),
  mesh:{segment_count:mesh.edges.length,source_count:meshById.size,coplanar_ids:mesh.coplanar,counts:mesh.counts,by_entity:[...meshById.values()].sort((a,b)=>b.unmatched_raw_length_mm-a.unmatched_raw_length_mm)},
  wall_mapping:perWall,plan_edges:planRows,other_cuts:[100,500,1500,2200,2450].filter(h=>h!==z).map(h=>{const m=meshSection(view.working.surfaces,h);return {z_mm:h,segment_count:m.edges.length,counts:m.counts,coplanar_ids:m.coplanar};})};
}
// Hard regression for the migrated subset, independent of the legacy-wide
// shadow diagnostic. Slice actual active renderer triangles at several heights.
// Independently verify conforming oriented triangulation of each solid.
// Use exact shared vertex coordinates (not a generous snapping tolerance).
// Real witness bracketed by the existing opposite structural faces.
// Current-model regression coordinate, not a new measured dimension.
function verifyWallComponentUnion(db,view,engine){
 const sq=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
 const cases=[
  {id:'overlap',rings:[sq(0,0,10,10),sq(5,0,10,10)],expected:150},
  {id:'nested exterior',rings:[sq(0,0,10,10),sq(2,2,6,6)],expected:100},
  {id:'crossing edges',rings:[sq(0,0,10,10),[[5,-5],[15,5],[5,15],[-5,5]]],expected:200},
  {id:'disjoint',rings:[sq(0,0,10,10),sq(20,0,10,10)],expected:200},
  {id:'opposite winding exterior',rings:[sq(0,0,10,10),sq(5,0,10,10).reverse()],expected:150}
 ];
 const ar=t=>Math.abs((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]))/2;
 const fixtures=cases.map(c=>{const actual=engine.triangulateWallComponentUnion(c.rings).reduce((n,t)=>n+ar(t),0);assert.ok(Math.abs(actual-c.expected)<1e-6,'Wall union '+c.id);return {id:c.id,expected_area_mm2:c.expected,actual_area_mm2:actual};});
 const p=[3296.5,8000],r=db.records;
 const inside=(p,ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
 const q=view.working.architectural_plan.wall_sections.find(q=>q.id==='wall-section-12');
 assert.ok(q.rings.some(r=>inside(p,r)),'False void remains inside wall-section-12');
 assert.ok(!r.floors.some(f=>f.rings.reduce((v,r)=>v!==inside(p,r),false)),'Wall union fills a clear floor');
 const positions=id=>meshSection(view.working.surfaces.filter(f=>f.entity_id===id),1000).edges.filter(e=>(e.a[1]>p[1])!==(e.b[1]>p[1])).map(e=>e.a[0]+(p[1]-e.a[1])*(e.b[0]-e.a[0])/(e.b[1]-e.a[1]));
 const left=positions('face-3438705'),right=positions('face-3438770');
 assert.ok(left.some(x=>x<p[0])&&right.some(x=>x>p[0]),'Witness no longer bracketed by existing wall surfaces');
 return {fixtures,witness_mm:p,opposite_face_x_mm:[left,right],audit:r.wall_component_union_audit};
}

function verifyPrismShell(body,mesh){
 assert.ok(mesh?.length,'Missing solid mesh '+body.id);
 const edges=new Map(),vertices=new Set(),base=mesh[0][0];let volume=0;
 const sub3=(a,b)=>a.map((v,i)=>v-b[i]),cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 for(const t of mesh){
  assert.ok(t.length===3&&t.every(p=>p.length===3&&p.every(Number.isFinite)),'Invalid triangle '+body.id);
  const a=sub3(t[0],base),b=sub3(t[1],base),c=sub3(t[2],base),normal=cross3(sub3(b,a),sub3(c,a));
  assert.ok(Math.hypot(...normal)>1e-8,'Degenerate triangle '+body.id);
  volume+=a.reduce((n,x,i)=>n+x*cross3(b,c)[i],0)/6;
  for(let i=0;i<3;i++){const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),key=[a,b].sort().join('|');vertices.add(a);const q=edges.get(key)||{uses:0,dir:0};q.uses++;q.dir+=a<b?1:-1;edges.set(key,q);}
 }
 const bad=[...edges.values()].filter(q=>q.uses!==2||q.dir!==0).length;
 const p=body.footprint,area=Math.abs(p.slice(1,-1).reduce((n,b,i)=>n+(b[0]-p[0][0])*(p[i+2][1]-p[0][1])-(b[1]-p[0][1])*(p[i+2][0]-p[0][0]),0))/2;
 const expected=area*(body.vertical_range_mm[1]-body.vertical_range_mm[0]),euler=vertices.size-edges.size+mesh.length;
 assert.equal(bad,0,'Nonconforming or inconsistently oriented mesh '+body.id);
 assert.equal(euler,2,'Unexpected shell Euler characteristic '+body.id);
 assert.ok(Math.abs(volume-expected)<Math.max(.00001,expected*1e-10),'Wrong signed mesh volume '+body.id);
 return {id:body.id,triangles:mesh.length,invalid_edges:bad,euler,expected_volume_mm3:expected,mesh_volume_mm3:volume};
}
function verifyPrismFixtures(engine){
 const check=(id,footprint)=>{const body={id,footprint,vertical_range_mm:[0,10]};return verifyPrismShell(body,engine.verticalPrismTriangles(body));};
 const results=[
  check('rectangle',[[0,0],[10,0],[10,20],[0,20]]),
  check('clockwise',[[0,0],[0,20],[10,20],[10,0]]),
  check('concave',[[0,0],[10,0],[10,10],[5,10],[5,5],[0,5]]),
  check('collinear',[[0,0],[5,0],[10,0],[10,20],[0,20]])
 ];
 const invalid=[
  ['bowtie',[[0,0],[10,10],[0,10],[10,0]]],
  ['self-cross',[[0,0],[10,10],[0,10],[8,0],[0,2]]],
  ['duplicate',[[0,0],[10,0],[10,0],[10,10],[0,10]]],
  ['backtrack',[[0,0],[10,0],[5,0],[10,10],[0,10]]]
 ];
 for(const [id,p] of invalid){let rejected=false;try{engine.verticalPrismTriangles({id,footprint:p,vertical_range_mm:[0,10]});}catch{rejected=true;}assert.ok(rejected,'Invalid prism accepted '+id);}
 const body={id:'negative-shell',footprint:[[0,0],[10,0],[10,20],[0,20]],vertical_range_mm:[0,10]},tri=engine.verticalPrismTriangles(body);
 let rejected=false;try{verifyPrismShell(body,tri.slice(1));}catch{rejected=true;}assert.ok(rejected,'Missing mesh triangle was not detected');
 rejected=false;try{verifyPrismShell(body,tri.map(t=>[t[0],t[2],t[1]]));}catch{rejected=true;}assert.ok(rejected,'Reversed mesh winding was not detected');
 return results;
}

function verifyResolvedBodies(db,view,engine){
 const resolved=db.records.resolved_geometry;
 assert.ok(resolved?.scope==='office_envelope_pilot','Missing migrated volume records');
 assert.equal(resolved.solids.length,8);
 assert.equal(new Set(resolved.solids.map(b=>b.id)).size,8);
 const heights=[100,500,1000,1500,2200,2450],result=[];
 for(const body of resolved.solids){
  const facets=view.working.surfaces.filter(f=>f.entity_id===body.id);
  assert.ok(facets.length,'Missing active mesh '+body.id);
  const zs=[...new Set([...heights,(body.vertical_range_mm[0]+body.vertical_range_mm[1])/2])].filter(z=>body.vertical_range_mm.every(k=>Math.abs(k-z)>EPS));
  for(const z of zs){
   const rings=engine.verticalPrismSection(body,z),expected=ringEdges([{id:body.id,rings}]),actual=meshSection(facets,z).edges;
   const a=expected.reduce((n,e)=>n+length(e)-coverage(e,actual,1e-5).matched_mm,0);
   const b=actual.reduce((n,e)=>n+length(e)-coverage(e,expected,1e-5).matched_mm,0);
   assert.ok(a<1e-5&&b<1e-5,'Independent section mismatch '+body.id+' at '+z+': '+a+'/'+b);
   result.push({id:body.id,z_mm:z,expected_edges:expected.length,actual_edges:actual.length,unmatched_expected_mm:a,unmatched_mesh_mm:b});
  }
  const plan=view.working.architectural_plan,section=plan.wall_sections.find(w=>w.id===body.id),expected=engine.verticalPrismSection(body,plan.cut_height_mm);
  assert.deepEqual(section?.rings||[],expected,'Plan must use resolved body '+body.id);
  assert.ok(body.source_refs?.length&&body.field_verified===false,'Provenance missing or unverified source mislabelled');
 }
 return result;
}

function fixtures(){
 const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,String(a)+' != '+b);
 const e={a:[0,0],b:[10,0]};
 eq(coverage(e,[{a:[0,0],b:[4,0]},{a:[3,0],b:[8,0]},{a:[10,0],b:[8,0]}]).matched_mm,10);
 eq(coverage(e,[{a:[3,0],b:[7,0]},{a:[3,0],b:[7,0]}]).matched_mm,4);
 eq(coverage(e,[{a:[0,1],b:[10,1]}]).matched_mm,0);
 eq(coverage(e,[{a:[5,-5],b:[5,5]}]).matched_mm,0);
 eq(coverage(e,[{a:[0,0],b:[4,0]},{a:[6,0],b:[10,0]}]).unmatched[0].length_mm,2);
 const cut=sectionTriangle([[0,0,0],[10,0,0],[10,0,10]],5);eq(length(cut),5);
 assert.equal(sectionTriangle([[0,0,0],[10,0,0],[0,10,0]],5),null);
 assert.ok(sectionTriangle([[0,0,5],[10,0,5],[0,10,5]],5).coplanar);
 // A 10x20x10 prism independently sliced from its vertical mesh faces.
 const ring=[[0,0],[10,0],[10,20],[0,20]],surfaces=ring.map((a,i)=>{const b=ring[(i+1)%ring.length];return {entity_id:'fixture-wall',kind:'wall',pts:[[...a,0],[...b,0],[...b,10],[...a,10]]};});
 const m=meshSection(surfaces,5);
 const plan=ringEdges([{id:'fixture-wall',rings:[ring]}]);
 eq(plan.reduce((n,e)=>n+coverage(e,m.edges).matched_mm,0),60);
 eq(plan.reduce((n,e)=>n+coverage(e,meshSection(surfaces.slice(1),5).edges).matched_mm,0),50);
 // Shift the actual mesh without moving the plan: the comparator detects it.
 const shifted=surfaces.map(f=>({...f,pts:f.pts.map(p=>[p[0]+1,p[1]+1,p[2]])}));
 eq(plan.reduce((n,e)=>n+coverage(e,meshSection(shifted,5).edges).matched_mm,0),0);
}
fixtures();
const win={},db=JSON.parse(read('apartment-db.json')),view={};
new Function('window',read('working-model.js'))(win);
win.HomeTwinWorking.openDatabase(view,db);
const report=audit(db,view);
report.resolved_body_checks=verifyResolvedBodies(db,view,win.HomeTwinWorking);
report.prism_shell_fixtures=verifyPrismFixtures(win.HomeTwinWorking);
report.wall_component_union=verifyWallComponentUnion(db,view,win.HomeTwinWorking);
report.resolved_body_shells=db.records.resolved_geometry.solids.map(b=>verifyPrismShell(b,db.records.architecture.find(q=>q.id===b.id).triangles));
// Mutate an existing source measurement, not a duplicate plan or mesh record.
const changed=JSON.parse(read('apartment-db.json')),changedView={};
changed.records.rooms.find(q=>q.id===4).measurement.exterior_wall_defaults.external_reveal_mm+=10;
win.HomeTwinWorking.openDatabase(changedView,changed);
report.resolved_body_mutation_checks=verifyResolvedBodies(changed,changedView,win.HomeTwinWorking);
report.resolved_body_mutation_shells=changed.records.resolved_geometry.solids.map(b=>verifyPrismShell(b,changed.records.architecture.find(q=>q.id===b.id).triangles));
const first=db.records.resolved_geometry.solids.find(q=>q.id==='office-envelope-left-pier-0'),second=changed.records.resolved_geometry.solids.find(q=>q.id===first.id);
assert.ok(Math.abs(Math.min(...first.footprint.map(p=>p[0]))-Math.min(...second.footprint.map(p=>p[0]))-10)<.01,'Source reveal did not update common solid');
assert.equal(report.rooms.length,db.records.rooms.length);
assert.ok(report.plan.plan_length_mm>0&&report.plan.matched_mm>0&&report.mesh.source_count>0);
console.log(JSON.stringify(report,null,2));
