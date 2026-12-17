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
function meshSection(surfaces,z,kinds=['architecture','wall','reveal']){
 const edges=[],coplanar=new Set(),counts={};
 for(const f of surfaces){
  if(!kinds.includes(f.kind))continue;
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
// Independent planar arrangement: exact slab integration in floating point.
function wallFloorUnionArea(floor, walls, openings){
 const eps=1e-8, bounds=g=>{const p=g.rings.flat();return [Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))];};
 const fb=bounds(floor),intersects=g=>{const b=bounds(g);return b[0]<fb[2]&&b[2]>fb[0]&&b[1]<fb[3]&&b[3]>fb[1];};
 const ws=walls.filter(intersects),os=openings.filter(intersects),groups=[floor,...ws,...os],edges=[],xs=[fb[0],fb[2]];
 const addX=x=>{if(x>fb[0]&&x<fb[2])xs.push(x);};
 for(let k=0;k<groups.length;k++)for(const ring of groups[k].rings){
  for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];addX(a[0]);if(a[0]===b[0])continue;
   const lo=Math.min(a[0],b[0]),hi=Math.max(a[0],b[0]);if(lo>=fb[2]||hi<=fb[0])continue;
   edges.push({k,a,b,lo,hi,slope:(b[1]-a[1])/(b[0]-a[0])});}
 }
 const at=(e,x)=>e.a[1]+(x-e.a[0])*e.slope;
 // Edge crossings partition the integration axis into slabs of fixed event order.
 for(let i=0;i<edges.length;i++)for(let j=i+1;j<edges.length;j++){
  const a=edges[i],b=edges[j],lo=Math.max(a.lo,b.lo,fb[0]),hi=Math.min(a.hi,b.hi,fb[2]);
  if(hi-lo<=eps||a.slope===b.slope)continue;
  const mid=(lo+hi)/2,x=mid+(at(b,mid)-at(a,mid))/(a.slope-b.slope);
  if(x>lo&&x<hi)addX(x);
 }
 xs.sort((a,b)=>a-b);const X=xs.filter((x,i)=>i===0||x-xs[i-1]>eps);
 const detail=ws.map(w=>({wall_id:w.id,raw_overlap_mm2:0,net_overlap_mm2:0,raw_overlap_bounds_mm:null,net_overlap_witness_mm:null,largest_net_slab_mm2:0}));
 let floorArea=0,raw=0,net=0,duplicate=0;
 for(let i=1;i<X.length;i++){
  const dx=X[i]-X[i-1],m=(X[i]+X[i-1])/2;
  const events=edges.filter(e=>e.lo<m&&m<e.hi).map(e=>({k:e.k,y:at(e,m),edge:e})).sort((a,b)=>a.y-b.y||a.k-b.k);
  const on=new Set();
  for(let j=0;j<events.length;j++){
   const e=events[j];if(on.has(e.k))on.delete(e.k);else on.add(e.k);
   if(j===events.length-1||!on.has(0))continue;
   const area=(events[j+1].y-e.y)*dx; if(area<=0)continue;
   floorArea+=area;
   const ids=[...on].filter(k=>k>=1&&k<=ws.length);
   if(!ids.length)continue;
   const opening=[...on].some(k=>k>ws.length);
   raw+=area;if(!opening)net+=area;
   if(ids.length>1)duplicate+=area;
   const ys=[at(e.edge,X[i-1]),at(e.edge,X[i]),at(events[j+1].edge,X[i-1]),at(events[j+1].edge,X[i])],bb=[X[i-1],Math.min(...ys),X[i],Math.max(...ys)];
   for(const k of ids){
    const q=detail[k-1];q.raw_overlap_mm2+=area;
    const b=q.raw_overlap_bounds_mm;q.raw_overlap_bounds_mm=b?[Math.min(b[0],bb[0]),Math.min(b[1],bb[1]),Math.max(b[2],bb[2]),Math.max(b[3],bb[3])]:bb;
    if(!opening){q.net_overlap_mm2+=area;if(area>q.largest_net_slab_mm2){q.largest_net_slab_mm2=area;q.net_overlap_witness_mm=[m,(e.y+events[j+1].y)/2];}}
   }
  }
  if(on.size)throw Error('Odd polygon event count in floor/wall union '+floor.id);
 }
 return {floor_area_mm2:floorArea,raw_union_overlap_mm2:raw,net_union_overlap_mm2:net,multiple_wall_coverage_mm2:duplicate,by_wall:detail.filter(q=>q.raw_overlap_mm2>0).sort((a,b)=>b.raw_overlap_mm2-a.raw_overlap_mm2),numerical_x_event_epsilon_mm:eps};
}

function verifyWallFloorUnionFixtures(){
 const rect=(id,x,y,w,h)=>({id,rings:[[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]]});
 const floor=rect('floor',0,0,10,10),eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);
 const a=wallFloorUnionArea(floor,[rect('a',0,0,6,10),rect('b',4,0,6,10)],[rect('door',4,0,2,10)]);
 eq(a.raw_union_overlap_mm2,100);eq(a.net_union_overlap_mm2,80);eq(a.multiple_wall_coverage_mm2,20);
 eq(a.by_wall.reduce((n,w)=>n+w.raw_overlap_mm2,0),120);
 assert.deepEqual(a.by_wall.find(w=>w.wall_id==='a').raw_overlap_bounds_mm,[0,0,6,10]);
 assert.deepEqual(a.by_wall.find(w=>w.wall_id==='a').net_overlap_witness_mm,[2,5]);
 const hole={...floor,rings:[floor.rings[0],rect('hole',2,2,6,6).rings[0]]};
 const b=wallFloorUnionArea(hole,[rect('wall',0,0,10,10)],[]);eq(b.floor_area_mm2,64);eq(b.raw_union_overlap_mm2,64);
 const c=wallFloorUnionArea(floor,[{id:'tri',rings:[[[0,0],[10,0],[0,10]]]}],[{id:'cut',rings:[[[10,0],[10,10],[0,0]]]}]);
 eq(c.raw_union_overlap_mm2,50);eq(c.net_union_overlap_mm2,25);
 const d=wallFloorUnionArea(floor,[rect('thin',9.99,0,.02,10)],[]);eq(d.raw_union_overlap_mm2,.1);
 const contact=wallFloorUnionArea(floor,[rect('contact',10,0,2,10)],[]);eq(contact.raw_union_overlap_mm2,0);
 const reversed=wallFloorUnionArea({...floor,rings:[floor.rings[0].slice().reverse()]},[rect('b',4,0,6,10),rect('a',0,0,6,10)],[rect('door',4,0,2,10)]);
 eq(reversed.raw_union_overlap_mm2,100);eq(reversed.net_union_overlap_mm2,80);
 return {fixtures:6,overlap:a,hole:b,crossing:c,sub_mm2:d,contact,reversed};
}
function auditWallFloorUnion(db,view){
 const r=db.records,p=view.working.architectural_plan;
 return r.rooms.map(room=>{
  const floor=r.floors.find(f=>f.id===room.geometry.floor_id);
  assert.ok(floor,'Missing room floor '+room.id);
  const q=wallFloorUnionArea(floor,p.wall_sections,p.openings);
  assert.ok(q.net_union_overlap_mm2<=q.raw_union_overlap_mm2+1e-7&&q.raw_union_overlap_mm2<=q.floor_area_mm2+1e-7,'Invalid union area '+room.id);
  return {room_id:room.id,room_name:room.name,floor_id:floor.id,...q};
 });
}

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


function verifyPartialPartition(db,view,engine){
 const r=db.records,plan=view.working.architectural_plan,body=r.resolved_geometry.partial_solids?.find(q=>q.id==='derived-wall-cut-office-living');
 assert.ok(body&&body.field_verified===false&&body.render_boundary_policy==='existing_opposing_skins_only','Missing bounded common partition');
 const section=plan.wall_sections.find(q=>q.id===body.id),legacy=plan.wall_sections.find(q=>q.id==='wall-section-12');
 assert.deepEqual(section.rings,engine.verticalPrismSection(body,plan.cut_height_mm),'Shared partition plan must slice the body');
 const overlap=wallFloorUnionArea(section,[legacy],[]).raw_union_overlap_mm2;
 assert.ok(overlap<1e-6,'Legacy wall still owns the common partition area '+overlap);
 const [on,ln,lf,of]=body.footprint,[lo,hi]=body.vertical_range_mm;
 const office=r.rooms.find(q=>q.id===4).working;
 assert.deepEqual(on,[office.anchor[0]+office.near_width_mm,office.anchor[1]]);
 assert.deepEqual(of,[office.anchor[0]+office.far_width_mm,office.anchor[1]+office.length_mm]);
 // Independently check the physical floor and owner-confirmed ceiling.
 const upper=body.unresolved_upper_interval_mm[1],survey=db.survey.uniform_finished_ceiling;
 if(survey){
  const floor=r.architecture.find(q=>q.id==='floor-room-5'),ceiling=r.architecture.find(q=>q.id==='ceiling-room-5');
  const z=floor.triangles[0][0][2],Z=z+survey.height_mm;
  assert.ok(floor.triangles.flat().every(p=>Math.abs(p[2]-z)<1e-8));
  assert.ok(ceiling.triangles.flat().every(p=>Math.abs(p[2]-Z)<1e-8));
  assert.equal(lo,z);assert.equal(hi,Math.min(Z,lo+office.height_mm));
  assert.equal(upper-hi,Math.max(0,office.height_mm-survey.height_mm));
 }else{assert.equal(hi-lo,2501);assert.equal(upper-hi,49);}
 assert.equal(upper-lo,office.height_mm);
 const shell=verifyPrismShell(body,engine.verticalPrismTriangles(body));
 const samples=[];
 for(const z of [lo+1,100,500,1000,1500,2200,2450,hi-1,...(upper>hi?[(hi+upper)/2]:[]),upper+1]){
  const expected=[{id:'working-face-15',a:on,b:of,active:z>lo&&z<upper},{id:'face-3438717',a:[ln[0],body.existing_living_skin_y_range_mm[0]],b:[lf[0],body.existing_living_skin_y_range_mm[1]],active:z>lo&&z<hi}];
  for(const e of expected){
   const facets=view.working.surfaces.filter(f=>f.entity_id===e.id),actual=meshSection(facets,z).edges;
   if(e.active){
    const missing=length(e)-coverage(e,actual,1e-5).matched_mm;
    const surplus=actual.reduce((n,f)=>n+length(f)-coverage(f,[e],1e-5).matched_mm,0);
    assert.ok(missing<1e-5&&surplus<1e-5,'Existing partition skin mismatch '+e.id+' at '+z);
   }else assert.equal(actual.length,0,'Unexpected surface above known interval '+e.id);
   samples.push({id:e.id,z_mm:z,expected_active:e.active});
  }
 }
 return {id:body.id,legacy_overlap_mm2:overlap,analytical_shell:shell,skin_checks:samples,upper_office_skin_mm:upper-hi,hidden_closure_verified:false};
}


function verifyShaftRecessSection(db,view){
 const r=db.records,s=r.bathroom_shaft_survey,plan=view.working.architectural_plan,shaft=r.walls.find(w=>w.id===s.id),detail=shaft.recess_section;
 assert.ok(detail&&detail.actual_depth_mm===null&&detail.field_verified===false,'Provisional recess depth must not be certified');
 const z=plan.cut_height_mm,active=z>=detail.opening_z_range_mm[0]&&z<detail.opening_z_range_mm[1];
 assert.equal(detail.active_at_cut,active);
 const [ya,yb]=detail.opening_y_range_mm,depth=detail.working_depth_mm;
 assert.equal(yb-ya,s.hatch_dimensions_mm.width);
 assert.equal(detail.opening_z_range_mm[1]-detail.opening_z_range_mm[0],s.hatch_dimensions_mm.height);
 const section=plan.wall_sections.find(w=>w.id===s.id);
 assert.deepEqual(section.rings,shaft.rings);
 const facets=view.working.surfaces.filter(q=>q.entity_id===s.id||q.entity_id==='bathroom-hatch-recess');
 const x=Math.max(...facets.flatMap(q=>q.pts.map(p=>p[0]))),bx=x-depth;
 const notch=[{a:[x,ya],b:[bx,ya]},{a:[bx,ya],b:[bx,yb]},{a:[bx,yb],b:[x,yb]}];
 const edges=ringEdges([section]),m=meshSection(facets,z).edges,front={a:[x,ya],b:[x,yb]};
 if(active){
  for(const e of notch){
   assert.ok(length(e)-coverage(e,edges,1e-5).matched_mm<1e-5,'Shaft plan misses recess boundary');
   assert.ok(length(e)-coverage(e,m,1e-5).matched_mm<1e-5,'Shaft 3D misses recess boundary');
  }
  assert.ok(coverage(front,edges,1e-5).matched_mm<1e-5,'Shaft plan falsely closes existing hatch');
 }else{
  assert.ok(length(front)-coverage(front,edges,1e-5).matched_mm<1e-5,'Shaft outside opening must retain continuous skin');
  assert.ok(length(front)-coverage(front,m,1e-5).matched_mm<1e-5,'Shaft 3D outside opening must retain continuous skin');
 }
 const floor=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===2).geometry.floor_id);
 assert.ok(wallFloorUnionArea(floor,[section],[]).raw_union_overlap_mm2<1e-6,'Recess section penetrates clear floor');
 return {id:s.id,active_at_cut:active,opening_width_mm:yb-ya,working_depth_mm:depth,actual_depth_mm:detail.actual_depth_mm,cut_height_mm:z};
}

// Compare the active mesh to the shared pier edge and existing return.
function verifyBedroomEndReturn(db,view){
 const r=db.records,id='shared-exterior-3435245-end-return';
 const pier=r.walls.find(q=>q.id==='shared-exterior-3435245-pier-1'),original=r.architecture.find(q=>q.id==='face-3435997'),surface=r.architecture.find(q=>q.id===id);
 assert.ok(pier&&original&&surface&&surface.field_verified===false,'Bedroom end return provenance');
 assert.deepEqual(surface.source_refs,[original.id,pier.id]);
 const pts=original.triangles.flat(),x=pts[0][0],old=Math.min(...pts.map(p=>p[1])),outer=Math.min(...pier.rings.flat().map(p=>p[1])),inner=Math.max(...pier.rings.flat().map(p=>p[1]));
 assert.ok(old>outer&&inner>old,'Bedroom pier extension geometry');
 const edge={a:[x,outer],b:[x,inner]},extension={a:[x,outer],b:[x,old]};
 assert.ok(Math.abs(coverage(edge,ringEdges([pier]),1e-6).matched_mm-length(edge))<1e-6,'Return is not an edge of the plan pier');
 const active=view.working.surfaces.filter(f=>[id,original.id].includes(f.entity_id));
 const z0=Math.max(pier.vertical_range_mm[0],Math.min(...pts.map(p=>p[2]))),z1=Math.min(pier.vertical_range_mm[1],Math.max(...pts.map(p=>p[2])));
 for(const t of [.05,.25,.5,.75,.95]){
  const z=z0+(z1-z0)*t,m=meshSection(active,z).edges;
  assert.ok(Math.abs(coverage(edge,m,1e-6).matched_mm-length(edge))<1e-6,'Bedroom end return discontinuity at '+z);
  const added=m.filter(q=>q.id===id);
  assert.ok(Math.abs(added.reduce((n,q)=>n+length(q),0)-length(extension))<1e-6,'Duplicate or incomplete derived return at '+z);
  assert.ok(Math.abs(coverage(extension,added,1e-6).matched_mm-length(extension))<1e-6,'Derived return does not meet the exterior plane');
 }
 for(const t of surface.triangles){
  const n=cross(sub(t[1].slice(1),t[0].slice(1)),sub(t[2].slice(1),t[0].slice(1)));
  assert.ok(n>0,'Bedroom return outward normal');
 }
 return {id,extension_mm:length(extension),sampled_heights:5,field_verified:false,source_refs:surface.source_refs};
}

// The two sections share a material contact, not a physical air gap.
function verifyBathroomPartitionContact(db,view){
 const r=db.records,shaft=r.walls.find(q=>q.id==='wall-bathroom-corridor-shaft'),neighbor=r.walls.find(q=>q.id==='wall-section-6'),contact=shaft.internal_contact;
 assert.ok(contact&&contact.neighbor_id===neighbor.id&&contact.field_verified===false,'Shaft contact provenance');
 const [a,b]=contact.edge,e={a,b},len=length(e);
 const cap=r.architecture.find(q=>q.id==='face-3438001'),bath=r.architecture.find(q=>q.id==='face-3436869'),office=r.architecture.find(q=>q.id==='working-face-1');
 assert.ok(cap.triangles.flat().some(p=>dist(p,a)<.01)&&cap.triangles.flat().some(p=>dist(p,b)<.01),'Shared contact must be supported by original cap vertices');
 assert.ok(bath.triangles.flat().some(p=>dist(p,b)<1e-6)&&office.triangles.flat().every(p=>p[1]===a[1]),'Contact endpoints must meet actual finished faces');
 for(const w of [shaft,neighbor])assert.ok(Math.abs(coverage(e,ringEdges([w]),1e-6).matched_mm-len)<1e-6,'Missing common contact edge '+w.id);
 assert.ok(coverage(e,view.working.architectural_plan.wall_boundary,1e-6).matched_mm<1e-6,'Internal shaft seam leaked into plan');
 const overlap=wallFloorUnionArea(shaft,[neighbor],[]).raw_union_overlap_mm2;
 assert.ok(overlap<1e-5,'Double ownership at shaft contact: '+overlap);
 const bathEnd={a:[Math.min(a[0],b[0]),b[1]],b},officeEnd={a,b:[b[0],a[1]]};
 for(const z of [100,500,1000,1500,2200]){
  const m=meshSection(view.working.surfaces,z).edges;
  assert.ok(coverage(e,m,1e-6).matched_mm<1e-6,'Internal shaft seam leaked into mesh at '+z);
  for(const s of [bathEnd,officeEnd])assert.ok(Math.abs(coverage(s,m,1e-6).matched_mm-length(s))<1e-6,'Missing finished face at shaft contact, z='+z);
 }
 return {id:shaft.id,neighbor_id:neighbor.id,contact_length_mm:len,overlap_mm2:overlap,sampled_heights:5,field_verified:false,source_refs:contact.source_refs};
}

function verifyBathroomWestContact(db,view){
 const r=db.records,wall=r.walls.find(q=>q.id==='wall-section-6'),contact=wall.west_internal_contact;
 assert.ok(contact&&contact.field_verified===false,'West contact provenance');
 const [a,b]=contact.edge,e={a,b},cap=r.architecture.find(q=>q.id===contact.source_refs[0]),office=r.architecture.find(q=>q.id===contact.source_refs[1]),bath=r.architecture.find(q=>q.id===contact.source_refs[2]);
 assert.ok([a,b].every(p=>cap.triangles.flat().some(q=>dist(p,q)<.01)),'West contact cap evidence');
 assert.ok(office.triangles.flat().some(p=>dist(a,p)<1e-8)&&bath.triangles.flat().some(p=>dist(b,p)<1e-8),'West contact source endpoints');
 assert.ok(coverage(e,view.working.architectural_plan.wall_boundary,1e-6).matched_mm<1e-6,'False internal west seam in plan');
 const near={a,b:[b[0],a[1]]},far={a:[a[0],b[1]],b};
 for(const z of [100,500,1000,1500,2200]){
  const m=meshSection(view.working.surfaces,z).edges;
  for(const s of [near,far])assert.ok(Math.abs(coverage(s,m,1e-6).matched_mm-length(s))<1e-6,'West contact finished face missing at '+z);
  assert.ok(m.some(q=>q.id==='face-3437995'),'Existing archived interface must remain');
 }
 return {id:wall.id,contact_length_mm:length(e),sampled_heights:5,field_verified:false,source_refs:contact.source_refs};
}

function verifyBedroomBathroomContacts(db,view){
 const r=db.records,south=r.walls.find(q=>q.id==='wall-section-5'),c=south.junction_contacts;
 assert.ok(c&&c.field_verified===false,'Bedroom bathroom contact provenance');
 const neighbors=c.neighbors.map(id=>r.walls.find(q=>q.id===id)),boundary=view.working.architectural_plan.wall_boundary;
 const arch=id=>r.architecture.find(q=>q.id===id);
 const inside=(p,t)=>{const a=t.map((v,i)=>{const q=t[(i+1)%3];return (q[0]-v[0])*(p[1]-v[1])-(q[1]-v[1])*(p[0]-v[0]);});return a.every(v=>v>=-1e-6)||a.every(v=>v<=1e-6);};
 const upper=[...arch(c.source_refs[0]).triangles,...arch(c.source_refs[2]).triangles],lower=[...arch(c.source_refs[1]).triangles,...arch(c.source_refs[3]).triangles];
 for(const [i,[a,b]] of c.edges.entries()){
  const e={a,b},L=length(e);
  for(const w of [south,neighbors[i]])assert.ok(Math.abs(coverage(e,ringEdges([w]),1e-6).matched_mm-L)<1e-6,'Missing common bedroom bathroom contact');
  assert.ok(coverage(e,boundary,1e-6).matched_mm<1e-6,'False internal bedroom bathroom boundary');
  assert.ok(wallFloorUnionArea(south,[neighbors[i]],[]).raw_union_overlap_mm2<1e-6,'Double ownership at bedroom bathroom contact');
  for(const k of [.1,.5,.9]){const p=[a[0]+k*(b[0]-a[0]),a[1]+k*(b[1]-a[1])];assert.ok([upper,lower].every(ts=>ts.some(t=>inside(p,t))),'Contact lacks top/bottom archive evidence');}
 }
 for(const z of [100,500,1000,1500,2000]){const m=meshSection(view.working.surfaces,z).edges;for(const id of ['face-3434882','face-3436929','face-3434586'])assert.ok(m.some(q=>q.id===id),'Existing finished face must remain '+id);}
 return {id:south.id,contact_lengths_mm:c.edges.map(([a,b])=>length({a,b})),sampled_heights:5,field_verified:false,source_refs:c.source_refs};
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
report.wall_floor_union_fixtures=verifyWallFloorUnionFixtures();
report.wall_floor_union=auditWallFloorUnion(db,view);
report.wall_floor_union_limits=['Plan-section material union after subtracting plan openings, not a proof of 3D solid overlap.','Raw and net overlaps are distinct; duplicate coverage is counted once in union.','No reporting threshold of 1 mm²; tiny positive floating-point residuals are diagnostic.'];
report.resolved_body_checks=verifyResolvedBodies(db,view,win.HomeTwinWorking);
report.partial_partition=verifyPartialPartition(db,view,win.HomeTwinWorking);
report.shaft_recess_section=verifyShaftRecessSection(db,view);
report.bedroom_end_return=verifyBedroomEndReturn(db,view);
report.bathroom_partition_contact=verifyBathroomPartitionContact(db,view);
report.bathroom_west_contact=verifyBathroomWestContact(db,view);
report.bedroom_bathroom_contacts=verifyBedroomBathroomContacts(db,view);
report.prism_shell_fixtures=verifyPrismFixtures(win.HomeTwinWorking);
report.wall_component_union=verifyWallComponentUnion(db,view,win.HomeTwinWorking);
report.resolved_body_shells=db.records.resolved_geometry.solids.map(b=>verifyPrismShell(b,db.records.architecture.find(q=>q.id===b.id).triangles));
// Mutate an existing source measurement, not a duplicate plan or mesh record.
const changed=JSON.parse(read('apartment-db.json')),changedView={};
changed.records.rooms.find(q=>q.id===4).measurement.exterior_wall_defaults.external_reveal_mm+=10;
win.HomeTwinWorking.openDatabase(changedView,changed);
report.resolved_body_mutation_checks=verifyResolvedBodies(changed,changedView,win.HomeTwinWorking);
report.partial_partition_mutation=verifyPartialPartition(changed,changedView,win.HomeTwinWorking);
report.bedroom_end_return_mutation=verifyBedroomEndReturn(changed,changedView);
report.bathroom_partition_contact_mutation=verifyBathroomPartitionContact(changed,changedView);
report.bathroom_west_contact_mutation=verifyBathroomWestContact(changed,changedView);
report.bedroom_bathroom_contacts_mutation=verifyBedroomBathroomContacts(changed,changedView);
// Move the measured opening above the cut in a test copy only.
const shaftMutation=JSON.parse(read('apartment-db.json')),shaftMutationView={};
shaftMutation.records.bathroom_shaft_survey.countertop_measurement_mm.top_above_finished_floor+=400;
win.HomeTwinWorking.openDatabase(shaftMutationView,shaftMutation);
report.shaft_recess_section_mutation=verifyShaftRecessSection(shaftMutation,shaftMutationView);
assert.equal(report.shaft_recess_section_mutation.active_at_cut,false);
report.resolved_body_mutation_shells=changed.records.resolved_geometry.solids.map(b=>verifyPrismShell(b,changed.records.architecture.find(q=>q.id===b.id).triangles));
function verifyBedroomEastSteppedReturn(db,view){
 const wall=db.records.walls.find(q=>q.id==='wall-section-10'),detail=wall.stepped_return;
 assert.ok(detail&&detail.field_verified===false,'Bedroom east stepped return must retain source provenance');
 const [A,B,C,D]=detail.points,faces=detail.source_refs.map(id=>db.records.architecture.find(q=>q.id===id));
 const check=(e,edges)=>assert.ok(length(e)-coverage(e,edges,1e-6).matched_mm<1e-6,'Missing real bedroom east return edge');
 const edges=[{a:A,b:B},{a:B,b:C},{a:C,b:D}];
 assert.ok(B[1]===C[1]&&C[0]>B[0]&&D[1]<C[1],'Real stepped return geometry');
 for(const [i,e] of edges.entries()){
  assert.ok([e.a,e.b].every(p=>faces[i+1].triangles.flat().some(q=>dist(p,q)<1e-8)),'Return edge not supported by source face');
  check(e,ringEdges([wall]));check(e,view.working.architectural_plan.wall_boundary);
  for(const z of [100,500,1000,1500,2000])check(e,meshSection(view.working.surfaces,z).edges);
 }
 assert.ok(coverage({a:A,b:D},view.working.architectural_plan.wall_boundary,1e-6).matched_mm<1e-5,'False diagonal across real stepped return');
 return {source_ids:detail.source_refs,edges_mm:edges.map(length),field_verified:false};
}
report.bedroom_east_stepped_return=verifyBedroomEastSteppedReturn(db,view);
report.bedroom_east_stepped_return_mutation=verifyBedroomEastSteppedReturn(changed,changedView);
function verifyKitchenShowerReturns(db,view){
 const r=db.records,wall=r.walls.find(q=>q.id==='wall-section-2'),neighbor=r.walls.find(q=>q.id==='wall-section-0'),north=wall.north_end,south=wall.south_east_return;
 assert.ok(north&&south&&north.field_verified===false&&south.field_verified===false,'Shower and kitchen returns must retain provisional provenance');
 const check=(e,edges)=>assert.ok(length(e)-coverage(e,edges,1e-6).matched_mm<1e-6,'Missing common kitchen/shower boundary');
 const N={a:north.edge[0],b:north.edge[1]},S={a:south.edge[0],b:south.edge[1]},boundary=view.working.architectural_plan.wall_boundary;
 const face=r.architecture.find(q=>q.id===north.source_refs[0]),derived=r.architecture.filter(q=>q.id==='kitchen-south-east-return');
 assert.ok([N.a,N.b].every(p=>face.triangles.flat().some(q=>dist(p,q)<1e-8)),'North return source endpoints');
 assert.equal(derived.length,1);assert.deepEqual(derived[0].source_refs,south.source_refs);
 const graphite=r.kitchen_graphite_return_audit;
 const active=[N];
 if(graphite){const floor=r.floors.find(q=>q.id===3440128),nodes=floor.rings[0];active.push({a:nodes[1],b:nodes[2]},{a:nodes[2],b:nodes[3]});assert.equal(length(active[2]),graphite.working_span_mm);assert.equal(south.boundary_role,'internal_contact_after_graphite_return');assert.ok(coverage(S,boundary,1e-6).matched_mm<1e-6,'Buried old return is not an exterior edge');}else active.push(S);
 for(const e of active){check(e,ringEdges([wall]));check(e,boundary);}
 assert.ok(wallFloorUnionArea(wall,[neighbor],[]).raw_union_overlap_mm2<1e-6,'Double ownership at shower wall contact');
 for(const z of [100,500,1000,1500,2000]){
  const m=meshSection(view.working.surfaces,z).edges;
  for(const e of active)check(e,m);
  const skin=m.filter(q=>q.id==='kitchen-south-east-return');
  if(graphite){assert.equal(skin.length,0,'Internal former return rendered');for(const [i,id] of [[1,'face-3440091'],[2,'face-3440051']]){const e=active[i],own=m.filter(q=>q.id===id);check(e,own);assert.ok(Math.abs(own.reduce((n,q)=>n+length(q),0)-length(e))<1e-6,'Duplicate/incomplete measured return '+id);assert.ok(coverage(e,m.filter(q=>q.id!==id),1e-6).matched_mm<1e-6,'Overlapping return skins '+id);}}else{check(S,skin);assert.ok(Math.abs(skin.reduce((n,q)=>n+length(q),0)-length(S))<1e-6,'Duplicate/incomplete derived kitchen return');assert.ok(coverage(S,m.filter(q=>q.id!=='kitchen-south-east-return'),1e-6).matched_mm<1e-6,'Derived return duplicates another active structural face');}
 }
 return {north_mm:length(N),south_mm:length(S),source_ids:[...north.source_refs,...south.source_refs],field_verified:false};
}
report.kitchen_shower_returns=verifyKitchenShowerReturns(db,view);
report.kitchen_shower_returns_mutation=verifyKitchenShowerReturns(changed,changedView);
const first=db.records.resolved_geometry.solids.find(q=>q.id==='office-envelope-left-pier-0'),second=changed.records.resolved_geometry.solids.find(q=>q.id===first.id);
assert.ok(Math.abs(Math.min(...first.footprint.map(p=>p[0]))-Math.min(...second.footprint.map(p=>p[0]))-10)<.01,'Source reveal did not update common solid');
assert.equal(report.rooms.length,db.records.rooms.length);
assert.ok(report.plan.plan_length_mm>0&&report.plan.matched_mm>0&&report.mesh.source_count>0);
// Reopening a runtime database must not duplicate a common contact or
// choose a different endpoint merely because the previous build is closed.
const contactSnapshot=d=>JSON.stringify(d.records.walls.filter(q=>['wall-section-5','wall-section-6','wall-section-11','derived-wall-cut-bedroom-entry-pier'].includes(q.id)).map(q=>({id:q.id,rings:q.rings,west:q.west_internal_contact,junction:q.junction_contacts})));
const reopened=JSON.parse(JSON.stringify(db)),reopenedView={},contactBefore=contactSnapshot(reopened);
win.HomeTwinWorking.openDatabase(reopenedView,reopened);
// Compare by physical identity, not incidental record ordering. No
// coordinate rounding or tolerance hides drift on subsequent opens.
const geometrySnapshot=x=>x.records.architecture.map(q=>[q.id,q.triangles]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
assert.deepEqual(geometrySnapshot(reopened),geometrySnapshot(db),'Architecture changes on repeated open');
report.architecture_reopen={surface_ids:db.records.architecture.length,changed_ids:0};

// A material union can be decomposed into cells, but reopening may not
// introduce artificial edges into an already disjoint wall section.
const officePartition=x=>x.records.walls.find(q=>q.id==='wall-section-12');
assert.deepEqual(officePartition(reopened).rings,officePartition(db).rings,'Office/corridor wall component cells must survive reopening unchanged');
const officeUnion=reopened.records.wall_component_union_audit.find(q=>q.id==='wall-section-12');
assert.equal(officeUnion.retained_disjoint_cells,true,'Reopen must retain a geometrically verified disjoint partition');
const officeArea=officePartition(reopened).rings.reduce((n,p)=>n+Math.abs(p.reduce((a,x,i)=>{const y=p[(i+1)%p.length];return a+x[0]*y[1]-x[1]*y[0]},0))/2,0);
assert.ok(Math.abs(officeArea-officeUnion.union_area_mm2)<1e-7,'Disjoint cells retain the same physical union area');
report.office_partition_reopen={ring_count:officePartition(reopened).rings.length,union_area_mm2:officeArea,retained_disjoint_cells:true};

assert.equal(contactSnapshot(reopened),contactBefore,'Bathroom/bedroom common contacts must survive reopening unchanged');
report.bathroom_west_contact_reopen=verifyBathroomWestContact(reopened,reopenedView);
report.bedroom_bathroom_contacts_reopen=verifyBedroomBathroomContacts(reopened,reopenedView);
report.bedroom_east_stepped_return_reopen=verifyBedroomEastSteppedReturn(reopened,reopenedView);
assert.deepEqual(reopened.records.walls.find(q=>q.id==='wall-section-10').stepped_return,db.records.walls.find(q=>q.id==='wall-section-10').stepped_return);
// Compare complete rings and dimension rows, not just two contact edges.
const kitchenSnapshot=d=>JSON.stringify({rings:d.records.walls.find(q=>q.id==='wall-section-2').rings,dimensions:d.derived_dimensions.filter(q=>q.entity==='wall-section-2')});
assert.equal(kitchenSnapshot(db),kitchenSnapshot(reopened),'Kitchen east wall must not generate a duplicate return vertex on reload');
for(const ring of reopened.records.walls.find(q=>q.id==='wall-section-2').rings)for(let i=1;i<ring.length;i++)assert.ok(dist(ring[i-1],ring[i])>EPS,'Zero-length kitchen section edge');
function verifyBedroomPierStep(d,v){
 const r=d.records,pier=r.walls.find(q=>q.id==='derived-wall-cut-bedroom-entry-pier'),bath=r.walls.find(q=>q.id==='wall-section-11');
 const c=pier.stepped_bathroom_contact;assert.ok(c&&c.field_verified===false,'Missing source-derived pier step');
 const [A,B,C,D]=c.points,boundary=v.working.architectural_plan.wall_boundary;
 for(const e of [{a:A,b:B},{a:B,b:C}]){
  for(const w of [pier,bath])assert.ok(length(e)-coverage(e,ringEdges([w]),1e-6).matched_mm<1e-6,'Missing common stepped contact');
  assert.ok(coverage(e,boundary,1e-6).matched_mm<1e-6,'Internal stepped seam leaked into plan');
 }
 const outer=pier.flush_corridor_contact?{a:pier.flush_corridor_contact.outer_edge[0],b:pier.flush_corridor_contact.outer_edge[1]}:{a:C,b:D},floor=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===3).geometry.floor_id);
 assert.ok(length(outer)-coverage(outer,boundary,1e-6).matched_mm<1e-6,'Missing external pier return');
 assert.ok(length(outer)-coverage(outer,ringEdges([floor]),1e-6).matched_mm<1e-6,'Floor omits physical pier end');
 for(const z of [200,500,1000,1500,2000])assert.ok(length(outer)-coverage(outer,meshSection(v.working.surfaces,z).edges,1e-6).matched_mm<1e-6,'Missing 3D external pier return');
 assert.ok(wallFloorUnionArea(pier,[bath],[]).raw_union_overlap_mm2<1e-6,'Double ownership at stepped contact');
 assert.ok(wallFloorUnionArea(floor,[pier,bath],[]).raw_union_overlap_mm2<1e-6,'Pier or bath wall penetrates corridor clear floor');
 return c;
}
report.bedroom_pier_step=verifyBedroomPierStep(db,view);
assert.deepEqual(verifyBedroomPierStep(reopened,reopenedView),report.bedroom_pier_step);
assert.deepEqual(reopened.records.floors.find(q=>q.id===3439849).rings,db.records.floors.find(q=>q.id===3439849).rings);
report.kitchen_shower_returns_reopen=verifyKitchenShowerReturns(reopened,reopenedView);
assert.deepEqual(report.kitchen_shower_returns_reopen,report.kitchen_shower_returns);
function verifyDoorApertureEvidence(db,view){
 const r=db.records,rows=r.door_aperture_evidence;
 assert.equal(rows.length,6);
 assert.deepEqual(rows.map(q=>q.entity_id).sort(),['bathroom-door-63','bedroom-entry','kitchen-entry','living-entry','office-detail-door','shower-entry']);
 for(const q of rows){
  const f=r.plan_features.find(f=>f.entity_id===q.entity_id&&f.kind==='door_opening_symbol');
  const opening=view.working.architectural_plan.openings.find(f=>f.id===q.entity_id);
  assert.equal(q.physical_wall_id,null,'Candidate association is not a verified wall identity');
  assert.equal(q.concealed_structural_aperture.ring,null,'Do not invent concealed masonry from installed jambs');
  assert.equal(q.field_verified,false);assert.equal(opening.field_verified,false);
  assert.deepEqual(opening.rings,[f.rough_opening]);
  assert.equal(opening.source_status,q.plan_cut.source_status);
  assert.ok(q.candidate_wall_ids.length&&q.candidate_wall_ids.every(id=>r.walls.some(w=>w.id===id)),'Candidate wall IDs must resolve');
  const range=pts=>[Math.min(...pts.map(p=>p[q.axis])),Math.max(...pts.map(p=>p[q.axis]))];
  const faces=q.archive_finished_evidence.source_ids.map(id=>r.architecture.find(f=>f.id===id));
  assert.ok(faces.length&&faces.every(x=>x?.triangles.length));
  if(['bathroom-door-63','office-detail-door'].includes(q.entity_id)){
   const [a,b]=faces.map(f=>range(f.triangles.flat()));
   const archive=q.axis===1?[a[0],b[1]]:[a[1],b[0]];
   assert.deepEqual(q.archive_finished_evidence.span_mm,archive);
   assert.ok(Math.abs(q.differences_mm.working_cut_minus_archive_span)>1,'Retain real disagreement with archive');
  }else if(['living-entry','bedroom-entry'].includes(q.entity_id)){
   const fit=r.door_return_fit_audit[q.entity_id==='living-entry'?'living':'bedroom'];
   assert.deepEqual(q.archive_finished_evidence.span_mm,range(fit.rough_opening));
   assert.equal(q.plan_cut.source_status,'provisional_existing_returns_not_verified_masonry');
  }else{
   assert.equal(q.archive_finished_evidence.span_mm,null);
   assert.equal(q.archive_finished_evidence.width_mm,null);
   assert.equal(q.differences_mm.working_cut_minus_archive_span,null);
   assert.equal(q.differences_mm.working_clear_minus_archive_span,null);
  }
  if(q.frame_body_span){
   const observed=q.entity_id==='bathroom-door-63'?db.survey.p0_junction_owner_measurements.bathroom.minimum_clear_passage_mm:q.entity_id==='shower-entry'?r.rooms.find(x=>x.id===6).measurement.contour_observations?.clear_door_mm:null;
   assert.deepEqual(q.frame_body_span.span_mm,range(f.points));
   assert.ok(Math.abs(q.frame_body_span.calculated_mm-(q.frame_body_span.span_mm[1]-q.frame_body_span.span_mm[0]))<1e-8);
   if(q.entity_id==='bathroom-door-63')assert.equal(f.width_measurement_role,'maximum_inner_frame_body_span_not_minimum_clear_passage');
   if(observed==null){assert.equal(q.clear_passage.span_mm,null);assert.equal(q.clear_passage.width_mm,null);}
   else {
    assert.ok(Math.abs(q.clear_passage.width_mm-observed)<1e-8);
    assert.ok(Math.abs(q.clear_passage.residual_mm)<1e-8);
    assert.equal(q.clear_passage.actual_minimum_width_mm??q.clear_passage.observed_width_mm,observed);
    assert.equal(q.clear_passage.source_ids.length,2);
    const stops=q.clear_passage.source_ids.map(id=>view.working.surfaces.filter(s=>s.entity_id===id).flatMap(s=>s.pts));
    assert.ok(stops.every(s=>s.length));
    const ranges=stops.map(range).sort((a,b)=>a[0]-b[0]),min=[ranges[0][1],ranges[1][0]];
    assert.deepEqual(q.clear_passage.span_mm,min);
    assert.ok(Math.abs(min[1]-min[0]-observed)<1e-8);
    assert.equal(f.minimum_clear_passage_mm,observed);
    assert.equal(f.stop_section.length,2);
    for(const part of f.stop_section){
     const idx=q.clear_passage.source_ids.indexOf(part.entity_id);assert.ok(idx>=0);
     for(const j of [0,1]){
      const bounds=p=>[Math.min(...p.map(v=>v[j])),Math.max(...p.map(v=>v[j]))];
      assert.deepEqual(bounds(part.points),bounds(stops[idx]));
     }
    }
   }
  }else assert.deepEqual(q.clear_passage.span_mm,range(f.points));
  const jambs=q.installed_frame.source_ids.map(id=>r.architecture.find(x=>x.id===id));
  assert.deepEqual(q.installed_frame.envelope_span_mm,range(jambs.flatMap(x=>x.triangles.flat())));
  assert.deepEqual(q.installed_frame.envelope_span_mm,range(f.jambs.flat()));
 }
 const office=rows.find(q=>q.entity_id==='office-detail-door');
 assert.equal(office.clear_passage.width_mm,800,'Preserve owner-confirmed office width');
 const swing=r.interior_door_swing_audit;
 assert.equal(swing.length,6);
 for(const q of swing){
  assert.equal(q.field_verified,false);
  assert.ok(q.samples.length>1&&q.samples.every(s=>s.jamb_overlap_mm2.every(x=>Number.isFinite(x)&&x>=0)));
  assert.equal(q.max_sampled_overlap_mm2,Math.max(...q.samples.flatMap(s=>s.jamb_overlap_mm2)));
  assert.equal(q.collision_detected,q.max_sampled_overlap_mm2>.01);
 }
 assert.deepEqual(swing[0],r.living_door_swing_audit);
 return {apertures:rows,swing:swing.map(({entity_id,max_sampled_overlap_mm2,collision_detected,status})=>({entity_id,max_sampled_overlap_mm2,collision_detected,status}))};
}
report.door_aperture_evidence=verifyDoorApertureEvidence(db,view);
assert.deepEqual(verifyDoorApertureEvidence(reopened,reopenedView),report.door_aperture_evidence);
console.error('DOOR_APERTURE_EVIDENCE '+JSON.stringify(report.door_aperture_evidence));
function verifyOfficeDoorPose(db,view){
 const r=db.records,id='office-detail-door',f=r.plan_features.find(q=>q.entity_id===id&&q.kind==='door_opening_symbol'),leaf=r.rooms.find(q=>q.id===4).working.door.leaf;
 const pts=view.working.surfaces.filter(q=>q.entity_id.startsWith('office-detail-door-shared-')&&/(hinge|handle)-stile-edges$/.test(q.entity_id)).flatMap(q=>q.pts);
 assert.ok(pts.length>0,'Missing independently rendered office stiles');
 const ring=f.open_leaf,u=sub(ring[1],ring[0]).map(x=>x/length({a:ring[0],b:ring[1]})),n=[-u[1],u[0]];
 const range=(p,t)=>[Math.min(...p.map(q=>dot(q,t))),Math.max(...p.map(q=>dot(q,t)))];
 const mismatch=(a,b)=>Math.max(...[u,n].flatMap(t=>range(a,t).map((x,i)=>Math.abs(x-range(b,t)[i]))));
 assert.ok(mismatch(ring,pts)<1e-6,'Actual 3D leaf and plan open leaf diverge');
 assert.ok(mismatch(leaf.mesh_plan_ring,pts)<1e-6,'Runtime leaf mesh ring is not the rendered leaf');
 assert.ok(mismatch(ring,pts.map(p=>[p[0]+n[0]*17,p[1]+n[1]*17]))>16.99,'Office leaf pose test must detect the former 17 mm error');
 assert.equal(f.width_mm,800);assert.equal(leaf.thickness_mm,34);
 assert.ok(leaf.handle_contact.angle_deg>90&&leaf.handle_contact.angle_deg<100);
 assert.ok(Math.abs(leaf.handle_contact.wall_gap_mm)<1e-6);
 assert.equal(leaf.swing.open_angle_deg,null,'Do not certify an unmeasured swing angle');
 return {max_mismatch_mm:mismatch(ring,pts),angle_deg:leaf.handle_contact.angle_deg,handle_contact_gap_mm:leaf.handle_contact.wall_gap_mm,field_verified:false};
}
report.office_door_pose=verifyOfficeDoorPose(db,view);
assert.deepEqual(verifyOfficeDoorPose(reopened,reopenedView),report.office_door_pose);
console.error('OFFICE_DOOR_POSE '+JSON.stringify(report.office_door_pose));
function verifyExactReturnNodes(db,view){
 const r=db.records,face=id=>r.architecture.find(q=>q.id===id),wall=id=>r.walls.find(q=>q.id===id);
 const pier=wall('wall-section-3'),x=pier.exact_return_plane.x_mm;
 for(const id of pier.exact_return_plane.source_refs)assert.equal(Math.min(...face(id).triangles.flat().map(p=>p[0])),x);
 assert.equal(Math.min(...pier.rings.flat().map(p=>p[0])),x);
 const living=r.plan_features.find(q=>q.entity_id==='living-entry'&&q.kind==='door_opening_symbol');
 assert.equal(Math.max(...living.rough_opening.map(p=>p[0])),x,'Door cut and shared pier must coincide');
 const shower=wall('wall-section-0'),q=shower.exact_return_nodes;
 const [A,B]=q.points,edge={a:A,b:B};
 for(const p of q.points)assert.ok(shower.rings.flat().some(v=>dist(v,p)<1e-10),'Exact source vertex omitted');
 for(const p of q.points)assert.ok(face(q.source_refs[0]).triangles.flat().some(v=>dist(v,p)<1e-10),'Shower vertex not supported by source');
 for(const z of [100,500,1000,1500,2000])assert.ok(length(edge)-coverage(edge,meshSection(view.working.surfaces,z).edges,1e-6).matched_mm<1e-6,'Missing active shower return at '+z);
 assert.ok(length(edge)-coverage(edge,view.working.architectural_plan.wall_boundary,1e-6).matched_mm<1e-6,'Plan return differs from physical source');
 return {pier:pier.exact_return_plane,shower:q};
}
report.exact_return_nodes=verifyExactReturnNodes(db,view);
assert.deepEqual(verifyExactReturnNodes(reopened,reopenedView),report.exact_return_nodes);
function verifyKitchenInwardAssembly(db,view){
 const r=db.records,id='kitchen-entry',f=r.plan_features.find(q=>q.entity_id===id&&q.kind==='door_opening_symbol'),d=r.rooms.find(q=>q.id===7).geometry.openings.find(q=>q.id===id),k=d.working_kinematic_reference;
 const range=(p,j)=>[Math.min(...p.map(q=>q[j])),Math.max(...p.map(q=>q[j]))];
 const [h,c,o]=f.swing.points,[w,t]=d.working_leaf_dimensions_mm,closed=f.closed_leaf;
 assert.equal(d.actual_opening_direction,'inward');assert.equal(d.actual_hinge_side,'right_from_corridor');
 assert.equal(k.actual_hinge_y_mm,null);assert.equal(k.field_verified,false);
 assert.ok(Math.abs(h[1]-range(closed,1)[1])<1e-8,'Hinge must lie on working inward leaf face');
 assert.ok(Math.abs(c[1]-h[1])<1e-8&&o[1]>h[1]&&Math.abs(o[0]-h[0])<1e-8);
 const left=range(f.jambs[0],0)[1],right=range(f.jambs[1],0)[0],frame=range(f.jambs.flat(),1);
 const stile=view.working.surfaces.filter(q=>q.entity_id.startsWith('kitchen-entry-detail-leaf-')&&/(hinge|handle)-stile-edges$/.test(q.entity_id)).flatMap(q=>q.pts);
 for(const axis of [0,1])assert.ok(range(stile,axis).every((v,i)=>Math.abs(v-range(closed,axis)[i])<1e-8),'Actual 3D closed leaf differs from plan');
 const stops=['left','right','head'].map(side=>view.working.surfaces.filter(q=>q.entity_id==='local-door-rebate-kitchen-entry-jamb-'+side+'-edges').flatMap(q=>q.pts));
 assert.ok(stops.every(q=>q.length&&Math.abs(range(q,1)[0]-frame[0])<1e-8),'Practical stop must seat against existing frame');
 const stopY=Math.max(...stops.flat().map(q=>q[1]));
 // Continuous analytical extrema for the rectangular leaf body over 0..90°,
 // not just a finite set of sampled angles: x=h.x-u*cos(a)-v*sin(a),
 // y=h.y+u*sin(a)-v*cos(a), with u in [0,w] and v in [0,t].
 const gaps={left_mm:h[0]-Math.hypot(w,t)-left,right_mm:right-h[0],stop_mm:h[1]-t-stopY};
 assert.ok(Object.values(gaps).every(q=>q>0),'Continuous kitchen leaf/jamb or stop collision');
 const oldPivot90Right=h[0]+t;
 assert.ok(oldPivot90Right>right,'Negative control: former opposite-face hinge must collide');
 assert.equal(r.interior_door_swing_audit.find(q=>q.entity_id===id).max_sampled_overlap_mm2,0);
 assert.equal(r.interior_door_standard.archive_openings.kitchen.angle_deg,null);
 return {width_mm:w,thickness_mm:t,gaps,field_verified:false,scope:'continuous_rectangular_leaf_body_vs_side_jambs_and_stop; not hardware or whole-room swept volume'};
}
report.kitchen_inward_assembly=verifyKitchenInwardAssembly(db,view);
assert.deepEqual(verifyKitchenInwardAssembly(reopened,reopenedView),report.kitchen_inward_assembly);
console.error('KITCHEN_INWARD_ASSEMBLY '+JSON.stringify(report.kitchen_inward_assembly));
function verifyBathroomOutwardAssembly(db,view){
 const r=db.records,id='bathroom-door-63',f=r.plan_features.find(q=>q.entity_id===id&&q.kind==='door_opening_symbol'),d=r.rooms.find(q=>q.id===2).geometry.openings.find(q=>q.kind==='door'&&q.side==='entrance'),k=d.working_kinematic_reference;
 const range=(p,j)=>[Math.min(...p.map(q=>q[j])),Math.max(...p.map(q=>q[j]))];
 const [h,c,o]=f.swing.points,w=k.leaf_width_mm,t=k.leaf_thickness_mm,closed=f.closed_leaf;
 assert.equal(d.swing.direction,'outward_to_corridor');assert.equal(d.swing.hinge_side_from_bathroom,'left');
 assert.equal(k.actual_hinge_xy_mm,null);assert.equal(k.field_verified,false);
 assert.ok(Math.abs(h[0]-range(closed,0)[1])<1e-8,'Bathroom working hinge must lie on outward face');
 assert.ok(Math.abs(c[0]-h[0])<1e-8&&o[0]>h[0]&&Math.abs(o[1]-h[1])<1e-8);
 assert.deepEqual(f.swing.points,k.points);
 const left=range(f.jambs[0],1)[1],right=range(f.jambs[1],1)[0],frame=range(f.jambs.flat(),0);
 const stile=view.working.surfaces.filter(q=>q.entity_id.startsWith('bath-door-photo-leaf-')&&/(hinge|handle)-stile-edges$/.test(q.entity_id)).flatMap(q=>q.pts);
 for(const axis of [0,1])assert.ok(range(stile,axis).every((v,i)=>Math.abs(v-range(closed,axis)[i])<1e-8),'Actual 3D bathroom closed leaf differs from plan');
 const stops=['left','right','head'].map(side=>view.working.surfaces.filter(q=>q.entity_id==='local-door-rebate-bathroom-door-63-jamb-'+side+'-edges').flatMap(q=>q.pts));
 assert.ok(stops.every(q=>q.length&&Math.abs(range(q,0)[0]-frame[0])<1e-8),'Bathroom stop must seat against existing frame');
 const stopX=Math.max(...stops.flat().map(q=>q[0]));
 // Continuous analytical bound: same geometry as kitchen, axes exchanged.
 const gaps={left_mm:h[1]-Math.hypot(w,t)-left,right_mm:right-h[1],stop_mm:h[0]-t-stopX};
 assert.ok(Object.values(gaps).every(q=>q>0),'Continuous bathroom leaf/jamb or stop collision');
 assert.ok(h[1]+t>right,'Negative control: former opposite-face hinge must collide');
 assert.equal(r.interior_door_swing_audit.find(q=>q.entity_id===id).max_sampled_overlap_mm2,0);
 assert.equal(d.swing.actual_open_angle_deg,null);
 return {width_mm:w,thickness_mm:t,gaps,field_verified:false,scope:'continuous_rectangular_leaf_body_vs_side_jambs_and_stop; not hardware or whole-room swept volume'};
}
report.bathroom_outward_assembly=verifyBathroomOutwardAssembly(db,view);
assert.deepEqual(verifyBathroomOutwardAssembly(reopened,reopenedView),report.bathroom_outward_assembly);
console.error('BATHROOM_OUTWARD_ASSEMBLY '+JSON.stringify(report.bathroom_outward_assembly));
function verifyLivingInwardAssembly(db,view){
 const r=db.records,id='living-entry',f=r.plan_features.find(q=>q.entity_id===id&&q.kind==='door_opening_symbol'),d=r.rooms.find(q=>q.id===5).geometry.openings.find(q=>q.id===id),b=d.working_detail.working_leaf_closed_bounds_mm;
 const range=(p,j)=>[Math.min(...p.map(q=>q[j])),Math.max(...p.map(q=>q[j]))];
 const [h,c,o]=f.swing.points,w=b[3]-b[0],t=b[4]-b[1];
 assert.deepEqual(h,[b[3],b[4]]);assert.deepEqual(c,[b[0],b[4]]);
 assert.deepEqual(h,d.swing.hinge_world_xy_mm);assert.deepEqual(h,d.working_detail.working_hinge_world_xy_mm);
 assert.equal(d.swing.actual_angle_deg,null);assert.equal(d.working_detail.actual_hinge_side,null);
 const angle=Math.atan2(o[1]-h[1],h[0]-o[0]);
 assert.ok(angle>0&&angle<=Math.PI/2,'Analytical clearance bound only covers 0..90 degrees');
 const stile=view.working.surfaces.filter(q=>q.entity_id.startsWith('living-entry-detail-leaf-')&&/(hinge|handle)-stile-edges$/.test(q.entity_id)).flatMap(q=>q.pts);
 assert.ok(stile.length&&f.open_leaf.every(p=>stile.some(q=>dist(p,q)<1e-8)),'Rendered living leaf corners differ from rotated plan');
 const planLeaf=r.plan_features.find(q=>q.entity_id===id&&q.kind==='door_leaf');
 assert.ok(f.open_leaf.every(p=>planLeaf.points.some(q=>dist(p,q)<1e-8)),'Independent plan leaf differs');
 const left=range(f.jambs[0],0)[1],right=range(f.jambs[1],0)[0];
 const stops=['left','right','head'].map(side=>view.working.surfaces.filter(q=>q.entity_id==='local-door-rebate-living-entry-jamb-'+side+'-edges').flatMap(q=>q.pts));
 assert.ok(stops.every(q=>q.length));
 const gaps={left_mm:h[0]-Math.hypot(w,t)-left,right_mm:right-h[0],stop_mm:h[1]-t-Math.max(...stops.flat().map(q=>q[1]))};
 assert.ok(Object.values(gaps).every(q=>q>0),'Continuous living leaf/jamb or stop collision');
 assert.ok(h[0]+t/2*Math.sin(angle)>right,'Former middle axis must collide');
 assert.equal(r.interior_door_swing_audit.find(q=>q.entity_id===id).max_sampled_overlap_mm2,0);
 return {width_mm:w,thickness_mm:t,gaps,field_verified:false,scope:'continuous_rectangular_leaf_body_vs_side_jambs_and_stop; not hardware or whole-room swept volume'};
}
report.living_inward_assembly=verifyLivingInwardAssembly(db,view);
assert.deepEqual(verifyLivingInwardAssembly(reopened,reopenedView),report.living_inward_assembly);
console.error('LIVING_INWARD_ASSEMBLY '+JSON.stringify(report.living_inward_assembly));
function verifyBedroomApertureObservation(d){
 const r=d.records,p=d.survey.photo_surveys.find(q=>q.room_id===1)?.door_photo_profile?.owner_survey_2026_12_16;
 if(!p)return null;
 const q=r.door_aperture_evidence.find(q=>q.entity_id==='bedroom-entry'),door=r.rooms.find(q=>q.id===1).geometry.openings.find(q=>q.id==='bedroom-entry');
 assert.equal(q.clear_passage.observed_width_mm,p.clear_width_mm);
 assert.equal(q.clear_passage.observation_id,door.owner_survey_id);
 assert.equal(q.clear_passage.source_status,'owner_measured_width_working_position');
 assert.ok(Math.abs(q.clear_passage.residual_mm)<1e-8);
 assert.equal(q.physical_wall_id,null);assert.equal(q.concealed_structural_aperture.ring,null);
 return q.clear_passage;
}
report.bedroom_aperture_observation=verifyBedroomApertureObservation(db);
assert.deepEqual(verifyBedroomApertureObservation(reopened),report.bedroom_aperture_observation);
function verifyEntranceSwingDiagnostic(db){
 const r=db.records,id='entrance-main-door',f=r.plan_features.find(q=>q.entity_id===id&&q.kind==='door_opening_symbol'),d=r.rooms.find(q=>q.id===3).measurement.upper_entrance_recess.entry_door;
 const q=r.entrance_door_swing_audit,obj=r.photo_objects.find(x=>x.id===d.object_id);
 assert.equal(q.source_object_id,obj.id);assert.equal(q.actual_hinge_xy_mm,null);assert.equal(q.actual_angle_deg,null);assert.equal(q.field_verified,false);
 const parts=q.source_part_indices.map(i=>obj.parts[i]),section=b=>[[b[0],b[1]],[b[0]+b[3],b[1]],[b[0]+b[3],b[1]+b[4]],[b[0],b[1]+b[4]]];
 assert.ok(parts.every(b=>b[7].door_section_role==='rear-side'));
 assert.deepEqual(parts.map(section),f.jambs);
 assert.deepEqual(q.hinge_world_xy_mm,f.swing.points[0]);
 assert.equal(f.swing.radius_mm,d.owner_survey.leaf.width_mm);
 const [h]=f.swing.points,w=d.owner_survey.leaf.width_mm,t=d.owner_survey.leaf.thickness_mm;
 const peak=q.samples.reduce((a,b)=>Math.max(...a.jamb_overlap_mm2)>Math.max(...b.jamb_overlap_mm2)?a:b);
 const rad=peak.angle_deg*Math.PI/180;
 const poly=f.closed_leaf.map(p=>{const x=p[0]-h[0],y=p[1]-h[1];return [h[0]+x*Math.cos(rad)+y*Math.sin(rad),h[1]-x*Math.sin(rad)+y*Math.cos(rad)];});
 // Independent midpoint integration through both rear jambs.
 const areas=f.jambs.map(j=>{
  const [x0,y0]=j[0],[x1,y1]=j[2],N=8000;let area=0;
  for(let i=0;i<N;i++){const y=y0+(y1-y0)*(i+.5)/N,x=[];
   for(let k=0;k<poly.length;k++){const a=poly[k],b=poly[(k+1)%poly.length];if((a[1]>y)!==(b[1]>y))x.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));}
   if(x.length===2)area+=Math.max(0,Math.min(x1,Math.max(...x))-Math.max(x0,Math.min(...x)))*(y1-y0)/N;
  }return area;
 });
 assert.ok(areas.every((area,i)=>Math.abs(area-peak.jamb_overlap_mm2[i])<.1),'Independent entrance swing area differs');
 assert.equal(q.collision_detected,q.max_sampled_overlap_mm2>.01);
 return {max_sampled_overlap_mm2:q.max_sampled_overlap_mm2,peak_angle_deg:peak.angle_deg,independent_peak_area_mm2:Math.max(...areas),free_corner_excursion_mm:Math.hypot(w,t)-w,source_object_id:obj.id,source_part_indices:q.source_part_indices,field_verified:false};
}
report.entrance_swing_diagnostic=verifyEntranceSwingDiagnostic(db);
assert.deepEqual(verifyEntranceSwingDiagnostic(reopened),report.entrance_swing_diagnostic);
console.error('ENTRANCE_SWING_DIAGNOSTIC '+JSON.stringify(report.entrance_swing_diagnostic));

function verifyBalconyApertureChain(db,view){
 const r=db.records,p=view.working.architectural_plan;
 const pts=id=>r.architecture.find(q=>q.id===id).triangles.flat();
 const rects=[3439242,3439253].map(id=>{
  const f=pts('face-'+id),w=r.windows.find(q=>q.id===id),ring=p.openings.find(q=>q.id===id).rings[0];
  assert.equal(w.field_verified,false);assert.deepEqual(w.source_refs,['face-'+id]);
  assert.ok(ring.every(v=>f.some(q=>v[0]===q[0]&&v[1]===q[1])),'Window opening detached from physical sill');
  const lo=j=>Math.min(...f.map(v=>v[j])),hi=j=>Math.max(...f.map(v=>v[j]));
  assert.equal(w.width,hi(0)-lo(0));assert.equal(w.depth,hi(1)-lo(1));assert.equal(w.z,lo(2));
  return [lo(0),lo(1),hi(0),hi(1)];
 });
 const door=p.balcony_doors[0];
 assert.equal(rects[0][0],rects[1][0]);assert.equal(rects[0][2],rects[1][2]);assert.equal(rects[0][3],rects[1][1]);
 assert.equal(rects[0][2],Math.min(...door.points.map(v=>v[0])));
 assert.equal(Math.max(...p.wall_sections.find(q=>q.id==='wall-section-16').rings.flat().map(v=>v[0])),rects[0][0]);
 assert.equal(Math.min(...p.wall_sections.find(q=>q.id==='wall-section-18').rings.flat().map(v=>v[0])),Math.max(...door.points.map(v=>v[0])));
 const k=r.kitchen_geometry_audit.archive_window;
 assert.equal(k.shared_span_mm,rects[0][2]-rects[0][0]);
 assert.deepEqual(k.section_depths_mm,rects.map(q=>q[3]-q[1]));
 assert.equal(k.section_joint_residual_mm,rects[1][1]-rects[0][3]);
 assert.equal(k.source_status,'derived_from_runtime_window_sections_not_field_verified');
 assert.ok(Math.abs(k.imported_transcription.shared_span_mm-k.shared_span_mm)<.01);
 return {window_ids:[3439242,3439253],rects,shared_span_mm:k.shared_span_mm,field_verified:false};
}
report.balcony_aperture_chain=verifyBalconyApertureChain(db,view);
assert.deepEqual(verifyBalconyApertureChain(reopened,reopenedView),report.balcony_aperture_chain);


function verifyBalconyVerticalEvidence(db,view){
 const r=db.records,p=view.working.architectural_plan,evidence=r.balcony_aperture_evidence;
 assert.equal(evidence.length,3);
 const window=evidence[0],door=evidence[2],head=window.world_z_range_mm[1],low=door.world_z_range_mm[0],sill=window.world_z_range_mm[0];
 assert.ok(low<sill&&sill<head);
 const [x,y]=window.ring[0],X=window.ring[1][0],D=door.ring[1][0],Y=evidence[1].ring[2][1];
 for(const q of evidence){
  assert.equal(q.field_verified,false);assert.equal(q.concealed_structural_aperture,null);assert.equal(q.actual_frame_profile,null);
  assert.equal(q.world_z_range_mm[1],head);
  const pts=r.architecture.find(f=>f.id===q.source_refs[0]).triangles.flat();
  assert.ok(pts.every(v=>v[2]===q.world_z_range_mm[0]));
  assert.ok(q.ring.every(v=>pts.some(w=>dist(v,w)<1e-8)));
  const opening=p.openings.find(f=>f.id===q.id);
  const ring=opening.rings[0];assert.ok(q.ring.every(v=>ring.some(w=>dist(v,w)<1e-8)));
 }
 const rows=[];
 for(const z of [low-50,(low+sill)/2,(sill+head)/2,head+20]){
  const edges=meshSection(view.working.surfaces,z).edges;
  const expectedWindow=z<sill||z>=head,expectedDoor=z<low||z>=head;
  for(const [plane,id] of [[y,'face-3440219'],[Y,'face-3439348']]){
   const faceEdges=edges.filter(e=>e.id===id);
   for(const [a,b,occupied] of [[x,X,expectedWindow],[X,D,expectedDoor]]){
    const len=b-a,matched=coverage({a:[a,plane],b:[b,plane]},faceEdges,1e-6).matched_mm;
    assert.ok(Math.abs(matched-(occupied?len:0))<1e-6,'Finished facade opening differs from 3D at z='+z+' '+id);
   }
  }
  rows.push({z_mm:z,window_open:!expectedWindow,door_open:!expectedDoor});
 }
 return {intervals:evidence.map(q=>({id:q.id,z_mm:q.world_z_range_mm})),rows,field_verified:false};
}
report.balcony_vertical_evidence=verifyBalconyVerticalEvidence(db,view);
assert.deepEqual(verifyBalconyVerticalEvidence(reopened,reopenedView),report.balcony_vertical_evidence);


function verifyBalconyApertureSlice(db,view,engine){
 const r=db.records,e=r.balcony_aperture_evidence;
 const [A,B,C]=e,lo=C.world_z_range_mm[0],sill=A.world_z_range_mm[0],head=A.world_z_range_mm[1];
 const sides=['face-3440219','face-3439348'],area=q=>{const [a,b,c]=q.ring;return Math.abs((b[0]-a[0])*(c[1]-b[1]));};
 const total=e.reduce((n,q)=>n+area(q),0),windowArea=area(A)+area(B);
 const rows=[];
 for(const [z,ids,expectedArea] of [[lo-50,[],total],[(lo+sill)/2,[C.id],windowArea],[(sill+head)/2,e.map(q=>q.id),0],[head+20,[],total],[lo,[C.id],windowArea],[sill,e.map(q=>q.id),0],[head,[],total]]){
  const s=engine.balconyApertureSlice(r,z);
  assert.equal(s.supported,true);assert.equal(s.hidden_solid_verified,false);
  assert.deepEqual(s.active_ids,ids);
  assert.ok(Math.abs(s.wall_sections.reduce((n,q)=>n+area({ring:q.rings[0]}),0)-expectedArea)<1e-6);
  assert.ok(s.wall_sections.every(q=>q.field_verified===false&&q.source_refs.some(id=>sides.includes(id))));
  // In non-coplanar sections compare material edges against both actual surfaces.
  if(![lo,sill,head].includes(z)){
   const edges=meshSection(view.working.surfaces,z).edges;
   for(const q of e)for(const [a,b] of [[q.ring[0],q.ring[1]],[q.ring[3],q.ring[2]]]){
    // Only the two external finished planes, not the inner seam between window parts.
    if(a[1]!==A.ring[0][1]&&a[1]!==B.ring[2][1])continue;
    const id=a[1]===A.ring[0][1]?sides[0]:sides[1];
    const matched=coverage({a,b},edges.filter(e=>e.id===id),1e-6).matched_mm;
    const expected=ids.includes(q.id)?0:dist(a,b);
    assert.ok(Math.abs(matched-expected)<1e-6,'Balcony slice material boundary differs from actual mesh');
   }
  }
  rows.push({z_mm:z,active_ids:ids,working_material_area_mm2:expectedArea});
 }
 const [min,max]=engine.balconyApertureSlice(r,lo).common_face_world_z_range_mm;
 for(const z of [min-1,max]){const s=engine.balconyApertureSlice(r,z);assert.equal(s.supported,false);assert.equal(s.active_ids.length,0);assert.equal(s.wall_sections.length,0);}
 const atPlan=engine.balconyApertureSlice(r,view.working.architectural_plan.cut_height_mm);
 assert.deepEqual(atPlan.active_ids,e.map(q=>q.id));assert.equal(atPlan.wall_sections.length,0);
 return {common_world_z_range_mm:[min,max],rows,field_verified:false,hidden_solid_verified:false};
}
report.balcony_aperture_band_sections=verifyBalconyApertureSlice(db,view,win.HomeTwinWorking);
assert.deepEqual(verifyBalconyApertureSlice(reopened,reopenedView,win.HomeTwinWorking),report.balcony_aperture_band_sections);

function verifyBalconyPartitionContacts(db,view,engine){
 const r=db.records,p=r.balcony_partition_evidence,plan=view.working.architectural_plan;
 assert.equal(p.field_verified,false);assert.equal(p.hidden_solid_verified,false);
 const range=engine.balconyApertureSlice(r,1000).common_face_world_z_range_mm;
 const area=ring=>{const [x,y]=ring[0];return Math.abs(ring.reduce((n,a,i)=>{const b=ring[(i+1)%ring.length];return n+(a[0]-x)*(b[1]-y)-(a[1]-y)*(b[0]-x);},0)/2);};
 const face=id=>r.architecture.find(q=>q.id===id);
 const pierAreas=p.piers.map(q=>area(q.ring));
 for(const q of p.piers){
  assert.deepEqual(plan.wall_sections.find(w=>w.id===q.id).rings,[q.ring]);
  assert.ok(q.source_refs.every(id=>face(id)),'Missing pier reference');
 }
 const near=p.floor_contacts[0],far=p.floor_contacts[1],cap=face(p.cap.face_id);
 for(const q of p.floor_contacts){
  const f=face(q.face_id);
  assert.ok(q.edge.every(v=>f.triangles.flat().some(w=>dist(v,w)<1e-8&&w[2]===q.world_z_mm)),'Floor contact '+q.face_id);
  assert.equal(q.world_z_mm,range[0]);
 }
 assert.equal(p.cap.world_z_mm,range[1]);
 assert.ok([...near.edge,...far.edge].every(v=>cap.triangles.flat().some(w=>dist(v,w)<1e-8&&w[2]===p.cap.world_z_mm)),'Cap contacts');
 const band=r.balcony_aperture_evidence.reduce((n,q)=>n+area(q.ring),0);
 const total=(p.cap.bounds[2]-p.cap.bounds[0])*(p.cap.bounds[3]-p.cap.bounds[1]);
 assert.ok(Math.abs(pierAreas.reduce((n,v)=>n+v,0)+band-total)<1e-6,'Partition footprint area');
 for(const z of [100,500,1000,1500,2400,2500]){
  const slice=engine.balconyApertureSlice(r,z),edges=meshSection(view.working.surfaces,z).edges;
  assert.equal(slice.piers.length,2);
  for(const q of slice.piers){
   const ring=q.rings[0];
   for(const [plane,id] of [[near.edge[0][1],'face-3440219'],[far.edge[0][1],'face-3439348']]){
    const xy=ring.filter(v=>v[1]===plane).sort((a,b)=>a[0]-b[0]),edge={a:xy[0],b:xy.at(-1)};
    assert.ok(Math.abs(coverage(edge,edges.filter(e=>e.id===id),1e-6).matched_mm-length(edge))<1e-6,'Balcony pier face missing at '+z);
   }
  }
 }
 return {pier_areas_mm2:pierAreas,partition_footprint_mm2:total,band_area_mm2:band,common_floor_z_mm:range[0],cap_z_mm:range[1],field_verified:false,hidden_solid_verified:false};
}
report.balcony_partition_contacts=verifyBalconyPartitionContacts(db,view,win.HomeTwinWorking);
assert.deepEqual(verifyBalconyPartitionContacts(reopened,reopenedView,win.HomeTwinWorking),report.balcony_partition_contacts);


// Frame coverage is a separate diagnostic: it cannot certify structural
// masonry or reduce the existing architecture-only mismatch metric.
function auditDoorFrameGapEvidence(db,view,report){
 const z=view.working.architectural_plan.cut_height_mm,rows=[];
 for(const aperture of db.records.door_aperture_evidence){
  const ids=aperture.installed_frame.source_ids;
  const frameEdges=meshSection(view.working.surfaces.filter(q=>ids.includes(q.entity_id)).map(q=>({...q,kind:'architecture'})),z).edges;
  const relevant=report.plan_edges.filter(q=>q.plan_candidate_ids.includes(aperture.entity_id));
  let raw=0,frame=0;const segments=[];
  for(const q of relevant)for(const e of q.unmatched){
   const c=coverage(e,frameEdges,1e-6);
   assert.ok(c.matched_mm>=0&&c.matched_mm<=e.length_mm+1e-6);
   raw+=e.length_mm;frame+=c.matched_mm;
   segments.push({a:e.a,b:e.b,length_mm:e.length_mm,frame_matched_mm:c.matched_mm,frame_ids:c.source_ids});
  }
  rows.push({entity_id:aperture.entity_id,raw_architecture_gap_mm:raw,frame_matched_mm:frame,not_explained_by_frame_mm:raw-frame,source_ids:ids,segments,concealed_structural_aperture_verified:false});
 }
 return rows;
}
report.door_frame_gap_evidence=auditDoorFrameGapEvidence(db,view,report);
assert.ok(report.door_frame_gap_evidence.every(q=>q.concealed_structural_aperture_verified===false));


// Attribute wall-adjacent gaps to installed casing separately from structural
// material. Only active side-casing meshes belonging to this door are eligible;
// decorative texture subfaces are part of the same installed casing.
function auditDoorAdjacentCasing(db,view,report){
 const z=view.working.architectural_plan.cut_height_mm,rows=[];
 for(const aperture of db.records.door_aperture_evidence){
  const f=db.records.plan_features.find(q=>q.kind==='door_opening_symbol'&&q.entity_id===aperture.entity_id);
  const ids=f.casings.map(q=>q.entity_id),prefixes=ids.map(id=>id.replace(/-edges$/,'-texture-'));
  const casingSurfaces=view.working.surfaces.filter(q=>q.kind==='trim'&&(ids.includes(q.entity_id)||prefixes.some(p=>q.entity_id?.startsWith(p))));
  const edges=meshSection(casingSurfaces.map(q=>({...q,kind:'architecture'})),z).edges;
  const relevant=report.plan_edges.filter(q=>q.plan_candidate_ids.some(id=>aperture.candidate_wall_ids.includes(id))&&!q.plan_candidate_ids.some(id=>db.records.door_aperture_evidence.some(a=>a.entity_id===id)));
  let raw=0,matched=0;const segments=[];
  for(const q of relevant)for(const e of q.unmatched){
   const c=coverage(e,edges,1e-6);
   raw+=e.length_mm;matched+=c.matched_mm;
   segments.push({a:e.a,b:e.b,length_mm:e.length_mm,casing_matched_mm:c.matched_mm,casing_surface_ids:c.source_ids,unexplained:c.unmatched});
  }
  assert.ok(matched>=0&&matched<=raw+1e-6);
  rows.push({entity_id:aperture.entity_id,candidate_wall_ids:aperture.candidate_wall_ids,raw_wall_gap_mm:raw,casing_matched_mm:matched,not_explained_by_casing_mm:raw-matched,source_ids:ids,segments,concealed_structural_aperture_verified:false});
 }
 return rows;
}

// Independent coverage of fitted jamb ends, including owner-confirmed
// reveal steps that legitimately provide the same exposed boundary.
// Do not treat a non-contacting casing plane as a verified opening.
function auditInstalledJambEndCoverage(db,view){
 const r=db.records,rows=[],bounds=(p,j)=>[Math.min(...p.map(v=>v[j])),Math.max(...p.map(v=>v[j]))],mesh=id=>r.architecture.find(q=>q.id===id);
 for(const f of r.plan_features.filter(q=>q.kind==='door_opening_symbol'&&q.frame_section_source_ids?.length===2)){
  const axis=Math.abs(f.points[1][0]-f.points[0][0])>Math.abs(f.points[1][1]-f.points[0][1])?0:1,depth=1-axis;
  const jambs=f.frame_section_source_ids.map(mesh).sort((a,b)=>bounds(a.triangles.flat(),axis)[0]-bounds(b.triangles.flat(),axis)[0]);
  const stops=r.architecture.filter(q=>q.parent_opening_id===f.entity_id&&q.kind==='door_stop').map(q=>q.id);
  for(const [side,pair] of [f.casings.slice(0,2),f.casings.slice(2,4)].entries()){
   assert.equal(pair.length,2,'Installed casing pair '+f.entity_id);
   const head=mesh(pair[0].entity_id.replace(/left-edges$/,'head-edges'));
   assert.ok(head?.triangles.length,'Missing casing head '+f.entity_id);
   for(const [k,jamb] of jambs.entries()){
    const points=jamb.triangles.flat(),J=bounds(points,axis),D=bounds(points,depth),Z=bounds(points,2),C=mesh(pair[k].entity_id),c=bounds(C.triangles.flat(),axis),cd=bounds(C.triangles.flat(),depth),hd=bounds(head.triangles.flat(),depth);
    const y=D[side],offset=cd[1-side]-y,headOffset=hd[1-side]-y;
    const row={entity_id:f.entity_id,jamb_id:jamb.id,casing_id:C.id,head_id:head.id,side:side===0?'low_depth':'high_depth',jamb_end_plane_mm:y,casing_contact_plane_offset_mm:offset,head_contact_plane_offset_mm:headOffset,field_verified:false};
    if(Math.abs(offset)>1e-6||Math.abs(headOffset)>1e-6){
     rows.push({...row,status:'unresolved_casing_to_jamb_plane_relation',exposed_width_mm:null,samples:[]});continue;
    }
    const lo=k===0?Math.max(J[0],Math.min(J[1],c[1])):J[0],hi=k===0?J[1]:Math.max(J[0],Math.min(J[1],c[0])),width=hi-lo,top=bounds(head.triangles.flat(),2)[0];
    assert.ok(top>Z[0]&&top<=Z[1]+1e-6,'Jamb end vertical range '+jamb.id);
    if(width<=EPS){rows.push({...row,status:'covered_by_casing',exposed_width_mm:0,samples:[]});continue;}
    const xy=u=>axis===0?[u,y]:[y,u],edge={a:xy(lo),b:xy(hi)};
    const active=view.working.surfaces.filter(q=>q.entity_id===jamb.id||stops.includes(q.entity_id)).map(q=>({...q,kind:'architecture'}));
    const samples=[.25,.5,.75].map(t=>{
     const z=Z[0]+(top-Z[0])*t,edges=meshSection(active,z).edges;
     const a=coverage(edge,edges.filter(q=>q.id===jamb.id),1e-6),b=coverage(edge,edges.filter(q=>stops.includes(q.id)),1e-6),total=coverage(edge,edges,1e-6);
     return {z_mm:z,jamb_covered_mm:a.matched_mm,reveal_covered_mm:b.matched_mm,union_covered_mm:total.matched_mm,missing_mm:Math.max(0,width-total.matched_mm),duplicate_owner_coverage_mm:Math.max(0,a.matched_mm+b.matched_mm-total.matched_mm),source_ids:total.source_ids};
    });
    rows.push({...row,status:samples.every(q=>q.missing_mm<1e-6&&q.duplicate_owner_coverage_mm<1e-6)?'working_exposed_boundary_covered':'unresolved_exposed_boundary',exposed_width_mm:width,samples});
   }
  }
 }
 return rows;
}
report.installed_jamb_end_coverage=auditInstalledJambEndCoverage(db,view);
assert.ok(report.installed_jamb_end_coverage.every(q=>q.status!=='unresolved_exposed_boundary'),'Exposed jamb end must be covered once by the active jamb or reveal boundary');
assert.deepEqual(auditInstalledJambEndCoverage(reopened,reopenedView),report.installed_jamb_end_coverage);
// Removing the actual owner surface must fail coverage even when all plan
// rectangles and metadata remain unchanged. A duplicate owner also fails.
const jambEvidence=report.installed_jamb_end_coverage.find(q=>q.entity_id==='office-detail-door'&&q.exposed_width_mm>0);
const missingJamb={working:{...view.working,surfaces:view.working.surfaces.filter(q=>q.entity_id!==jambEvidence.jamb_id)}};
assert.ok(auditInstalledJambEndCoverage(db,missingJamb).some(q=>q.jamb_id===jambEvidence.jamb_id&&q.status==='unresolved_exposed_boundary'));
const revealEvidence=report.installed_jamb_end_coverage.find(q=>q.entity_id==='bedroom-entry'&&q.samples.some(s=>s.reveal_covered_mm>0));
assert.ok(revealEvidence,'Bedroom reveal-step coverage evidence');
const revealIds=revealEvidence.samples.flatMap(s=>s.source_ids).filter(id=>id!==revealEvidence.jamb_id);
const missingReveal={working:{...view.working,surfaces:view.working.surfaces.filter(q=>!revealIds.includes(q.entity_id))}};
assert.ok(auditInstalledJambEndCoverage(db,missingReveal).some(q=>q.jamb_id===revealEvidence.jamb_id&&q.status==='unresolved_exposed_boundary'));
const duplicatedReveal={working:{...view.working,surfaces:[...view.working.surfaces,...view.working.surfaces.filter(q=>revealIds.includes(q.entity_id)).map(q=>({...q,entity_id:revealEvidence.jamb_id}))]}};
assert.ok(auditInstalledJambEndCoverage(db,duplicatedReveal).some(q=>q.jamb_id===revealEvidence.jamb_id&&q.samples.some(s=>s.duplicate_owner_coverage_mm>1e-6)));

report.door_adjacent_casing_evidence=auditDoorAdjacentCasing(db,view,report);
const officeCasing=report.door_adjacent_casing_evidence.find(q=>q.entity_id==='office-detail-door');
assert.ok(officeCasing.casing_matched_mm>0&&Math.abs(officeCasing.raw_wall_gap_mm-officeCasing.casing_matched_mm-officeCasing.not_explained_by_casing_mm)<1e-6&&!officeCasing.concealed_structural_aperture_verified,'Office casing coverage must not imply structural closure');
const noTrim={working:{...view.working,surfaces:view.working.surfaces.filter(q=>q.kind!=='trim')}};
assert.ok(auditDoorAdjacentCasing(db,noTrim,report).every(q=>q.casing_matched_mm===0),'Missing installed casing must not be inferred from its 2D envelope');
assert.deepEqual(auditDoorAdjacentCasing(reopened,reopenedView,report),report.door_adjacent_casing_evidence);


function verifyBalconyOuterWorkingSkin(db,view){
 const r=db.records,section=r.uncertain_walls.find(q=>q.id==='unverified-section-0'),q=section.balcony_outer_working_skin;
 assert.ok(q&&!q.field_verified&&!q.hidden_solid_verified&&q.actual_thickness_mm===null);
 const [a,b]=q.edge,face=r.architecture.find(f=>f.id===q.id);
 assert.ok(face&&!face.field_verified&&face.source_refs.includes(section.id));
 assert.ok(section.rings[0].some(p=>dist(p,b)<EPS));
 for(const z of [100,500,1000,1500,2400,2500]){
  const edges=meshSection(view.working.surfaces,z).edges.filter(e=>e.id===q.id);
  assert.ok(Math.abs(coverage({a,b},edges,1e-6).matched_mm-dist(a,b))<1e-6,'Missing balcony outer working skin at '+z);
 }
 return {length_mm:dist(a,b),source_refs:q.source_refs,field_verified:false,hidden_solid_verified:false,actual_thickness_mm:null};
}
report.balcony_outer_working_skin=verifyBalconyOuterWorkingSkin(db,view);
assert.deepEqual(verifyBalconyOuterWorkingSkin(reopened,reopenedView),report.balcony_outer_working_skin);
const withoutPhoto=JSON.parse(read('apartment-db.json')),withoutPhotoView={};
delete withoutPhoto.survey.p0_junction_photo_observation;
win.HomeTwinWorking.openDatabase(withoutPhotoView,withoutPhoto);
assert.ok(!withoutPhotoView.working.surfaces.some(q=>q.entity_id==='balcony-east-outer-working-skin'),'Do not infer photo-supported working skin without observation');


function verifyOwnerJunctionMeasurements(db,view){
 const o=db.survey.p0_junction_owner_measurements,r=db.records;
 const f=id=>r.plan_features.find(q=>q.kind==='door_opening_symbol'&&q.entity_id===id);
 const span=(points,j)=>Math.max(...points.map(p=>p[j]))-Math.min(...points.map(p=>p[j]));
 const bath=f('bathroom-door-63'),office=f('office-detail-door'),near=(a,b)=>Math.abs(a-b)<1e-6;
 const width=span(bath.points,1),depth=span(bath.jambs.flat(),0);
 assert.ok(near(width,o.bathroom.maximum_inner_frame_body_span_mm));
 assert.ok(near(depth,o.bathroom.frame_depth_excluding_casings_mm));
 const trim=(door,id,axis)=>span(door.casings.find(c=>c.entity_id===id).points,axis);
 const bathTrim=trim(bath,'bath-door-shared-frame-trim-room-right-edges',1),officeTrim=trim(office,'office-entry-shared-frame-trim-room-left-edges',0);
 assert.ok(near(bathTrim,o.bathroom.room_side_left_casing_width_mm));
 assert.ok(near(officeTrim,o.office.corridor_side_left_casing_width_mm));
 const e=r.door_aperture_evidence.find(q=>q.entity_id==='bathroom-door-63');
 assert.equal(e.clear_passage.actual_minimum_width_mm,o.bathroom.minimum_clear_passage_mm??null);
 assert.equal(e.concealed_structural_aperture.field_verified,false);
 const ofloor=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===4).geometry.floor_id),hall=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===3).geometry.floor_id);
 const rc=office.casings.find(q=>q.entity_id==='office-entry-shared-frame-trim-hall-right-edges'),cl=office.casings.find(q=>q.entity_id==='office-entry-shared-frame-trim-room-left-edges'),cr=office.casings.find(q=>q.entity_id==='office-entry-shared-frame-trim-room-right-edges');
 // Derive the corners of the connected floor-boundary run on each
 // frame face. No hardcoded world-coordinate windows or global room extrema.
 const x=(p,s)=>Math[s](...p.map(q=>q[0]));
 const faceRun=(floor,face,center)=>{
  const spans=ringEdges([floor]).filter(({a,b})=>Math.abs(a[1]-face)<=MATCH_MM&&Math.abs(b[1]-face)<=MATCH_MM&&Math.abs(a[0]-b[0])>EPS).map(({a,b})=>[Math.min(a[0],b[0]),Math.max(a[0],b[0])]).sort((a,b)=>a[0]-b[0]);
  const merged=[];
  for(const s of spans){const p=merged.at(-1);if(p&&s[0]<=p[1]+EPS)p[1]=Math.max(p[1],s[1]);else merged.push(s.slice());}
  const run=merged.filter(s=>s[0]<=center&&s[1]>=center);
  assert.equal(run.length,1,'Door face must resolve to one connected room boundary: '+floor.id);
  return run[0];
 };
 const center=(x(office.points,'min')+x(office.points,'max'))/2,ys=office.jambs.flat().map(p=>p[1]);
 const roomRun=faceRun(ofloor,Math.max(...ys),center),hallRun=faceRun(hall,Math.min(...ys),center);
 const actual={A:roomRun[1]-x(rc.points,'max'),B:x(cl.points,'min')-hallRun[0],C:hallRun[1]-x(cr.points,'max')};
 const rightTrim=trim(office,cr.entity_id,0);
 if(o.office.corridor_side_right_casing_width_mm!=null)assert.ok(near(rightTrim,o.office.corridor_side_right_casing_width_mm));
 const targetCorners=[x(cl.points,'min')-o.office.corridor_side_left_corner_to_outer_casing_mm,x(cr.points,'max')+o.office.corridor_side_right_corner_to_outer_casing_mm];
 const workingInnerSpan=x(cr.points,'min')-x(cl.points,'max'),observedInnerSpan=o.office.corridor_side_inner_casing_span_mm??null;
 const chain={current_width_mm:hallRun[1]-hallRun[0],target_width_mm:targetCorners[1]-targetCorners[0],target_width_status:observedInnerSpan==null?'conditional_on_working_corridor_casing_inner_span_not_an_independent_measurement':'working_geometry_compare_with_owner_corridor_inner_span',working_corridor_casing_inner_span_mm:workingInnerSpan,observed_corridor_casing_inner_span_mm:observedInnerSpan,observed_chain_width_mm:observedInnerSpan==null?null:observedInnerSpan+o.office.corridor_side_left_casing_width_mm+o.office.corridor_side_right_casing_width_mm+o.office.corridor_side_left_corner_to_outer_casing_mm+o.office.corridor_side_right_corner_to_outer_casing_mm,working_corner_x_mm:hallRun,target_corner_x_mm:targetCorners,corner_displacement_mm:targetCorners.map((v,i)=>v-hallRun[i]),field_verified:false};
 if(observedInnerSpan!=null){
  const observedChain=chain.observed_chain_width_mm;
  chain.observed_chain_residual_mm=chain.current_width_mm-observedChain;chain.inner_span_residual_mm=workingInnerSpan-observedInnerSpan;
  chain.target_width_status='owner_chain_width_known_world_anchor_unresolved';chain.target_width_mm=observedChain;
  chain.conditional_working_casing_target_corner_x_mm=chain.target_corner_x_mm;chain.target_corner_x_mm=null;chain.corner_displacement_mm=null;
  const a=r.office_corridor_casing_audit;
  assert.ok(near(a.actual_span_mm,workingInnerSpan)&&near(a.observed_corner_chain_mm,observedChain)&&near(a.actual_corner_chain_mm,chain.current_width_mm));assert.equal(a.world_anchor_mm,null);
  if(o.office.corridor_side_left_leaf_to_casing_mm!=null){
   const leaf=[x(office.closed_leaf,'min'),x(office.closed_leaf,'max')],L=leaf[0]-x(cl.points,'max'),R=x(cr.points,'min')-leaf[1],target=o.office.corridor_side_left_leaf_to_casing_mm,derived=observedInnerSpan-(leaf[1]-leaf[0])-target;
   assert.ok(near(L,target)&&near(R,derived)&&near(a.left_offset_actual_mm,L)&&near(a.right_offset_actual_mm,R));
   chain.leaf_width_mm=leaf[1]-leaf[0];chain.left_offset_observed_mm=target;chain.left_offset_actual_mm=L;chain.right_offset_calculated_mm=derived;chain.right_offset_actual_mm=R;
   chain.conditional_target_corner_x_mm=targetCorners;chain.conditional_corner_displacement_mm=targetCorners.map((v,i)=>v-hallRun[i]);
  }
 }
 const jambs=e.installed_frame.source_ids.map(id=>r.architecture.find(q=>q.id===id).triangles.flat()).sort((a,b)=>Math.min(...a.map(p=>p[1]))-Math.min(...b.map(p=>p[1])));
 const inner=[Math.max(...jambs[0].map(p=>p[1])),Math.min(...jambs[1].map(p=>p[1]))];
 assert.deepEqual(e.frame_body_span.span_mm,inner);
 assert.ok(near(inner[1]-inner[0],o.bathroom.maximum_inner_frame_body_span_mm));
 assert.ok(near(e.frame_body_span.residual_mm,0));
 assert.equal(e.clear_passage.width_mm,o.bathroom.minimum_clear_passage_mm??null);
 assert.equal(e.clear_passage.central_stop_present,true);
 const shift=(floor)=>({...floor,rings:floor.rings.map(ring=>ring.map(p=>[p[0]+400,p[1]-700]))});
 for(const [floor,y,run] of [[ofloor,Math.max(...ys),roomRun],[hall,Math.min(...ys),hallRun]]){
  const moved=faceRun(shift(floor),y-700,center+400);
  assert.ok(moved.every((v,i)=>near(v,run[i]+400)));
 }
 return {bathroom:{maximum_body_span_mm:width,frame_depth_mm:depth,left_casing_width_mm:bathTrim,minimum_clear_passage_mm:e.clear_passage.width_mm},office:{left_corridor_casing_width_mm:officeTrim,right_corridor_casing_width_mm:rightTrim,dimension_chain:chain,working_corner_clearance_mm:actual,observed_corner_clearance_mm:{A:o.office.room_side_left_corner_to_outer_casing_mm,B:o.office.corridor_side_left_corner_to_outer_casing_mm,C:o.office.corridor_side_right_corner_to_outer_casing_mm},residual_mm:{A:actual.A-o.office.room_side_left_corner_to_outer_casing_mm,B:actual.B-o.office.corridor_side_left_corner_to_outer_casing_mm,C:actual.C-o.office.corridor_side_right_corner_to_outer_casing_mm}},field_verified:false};
}
report.owner_junction_measurements=verifyOwnerJunctionMeasurements(db,view);
assert.deepEqual(verifyOwnerJunctionMeasurements(reopened,reopenedView),report.owner_junction_measurements);

// CORE-P54: independent section of the surviving source face outside the
// opening, not an assertion that the archived jamb corner is field measured.
function verifyRetainedOfficeCorridorSkins(db,view){
 const r=db.records,e=r.door_aperture_evidence.find(q=>q.entity_id==='office-detail-door');
 const xs=e.plan_cut.ring.map(p=>p[0]),cut=[Math.min(...xs),Math.max(...xs)];
 const prefix='office-corridor-retained-skin-',rows=[];
 for(const [side,sourceId,limit,sign] of [['left','face-3438935',cut[0],-1],['right','face-3438863',cut[1],1]]){
  const source=r.architecture.find(q=>q.id===sourceId),id=prefix+side;
  const face=r.architecture.find(q=>q.id===id);
  assert.ok(source?.render_suppressed_by==='office-detail-door'&&face&&!face.field_verified&&face.source_refs.includes(sourceId));
  const active=view.working.surfaces.filter(q=>q.entity_id===id);
  assert.ok(active.length&&!view.working.surfaces.some(q=>q.entity_id===sourceId));
  assert.ok(active.every(q=>q.pts.every(p=>sign*(p[0]-limit)>=-EPS)),'Restored skin inside frame cut '+side);
  for(const z of [100,500,1000,1500,2000]){
   const archive=meshSection(source.triangles.map(pts=>({pts,kind:source.kind,entity_id:sourceId})),z).edges;
   const values=archive.flatMap(q=>[q.a[0],q.b[0]]),lo=Math.min(...values),hi=Math.max(...values);
   const y=archive[0].a[1],expected={a:[sign<0?lo:Math.max(lo,limit),y],b:[sign<0?Math.min(hi,limit):hi,y]};
   const n=length(expected),edges=meshSection(active,z).edges;
   assert.ok(n>0&&Math.abs(coverage(expected,edges,1e-6).matched_mm-n)<1e-6,'Missing retained skin '+side+' at '+z);
   assert.ok(Math.abs(edges.reduce((s,q)=>s+length(q),0)-n)<1e-6,'Duplicate retained skin '+side+' at '+z);
   const others=meshSection(view.working.surfaces.filter(q=>q.entity_id!==id),z).edges;
   assert.ok(coverage(expected,others,1e-6).matched_mm<1e-6,'Duplicate active structural skin '+side+' at '+z);
   rows.push({id,z_mm:z,length_mm:n});
  }
 }
 return rows;
}
report.office_corridor_retained_skins=verifyRetainedOfficeCorridorSkins(db,view);
assert.deepEqual(verifyRetainedOfficeCorridorSkins(reopened,reopenedView),report.office_corridor_retained_skins);
const noRetainedOfficeSkins={working:{...view.working,surfaces:view.working.surfaces.filter(q=>!q.entity_id.startsWith('office-corridor-retained-skin-'))}};
assert.throws(()=>verifyRetainedOfficeCorridorSkins(db,noRetainedOfficeSkins));

// CORE-P55: independently compare the shared edge and active shaft skin.
// The tiny original aperture-plane offset remains explicit in the report.
function verifyOfficeShaftContact(db,view){
 const r=db.records,w=r.walls.find(q=>q.id==='wall-section-12'),c=w.office_shaft_internal_contact;
 assert.ok(c&&!c.field_verified);
 const [a,b]=c.edge,e={a,b},n=length(e);
 const shaft=view.working.architectural_plan.wall_sections.find(q=>q.id==='wall-bathroom-corridor-shaft');
 assert.ok(Math.abs(coverage(e,ringEdges([shaft]),1e-6).matched_mm-n)<1e-6);
 const plan=view.working.architectural_plan.wall_boundary;
 const exposed=coverage(e,plan,1e-6).matched_mm;
 // The old aperture-plane endpoint remains; report its residual separately.
 assert.ok(exposed<.01,'Shared shaft contact has a remaining exterior plan edge');
 const z=view.working.architectural_plan.cut_height_mm;
 const mesh=meshSection(view.working.surfaces,z).edges.filter(q=>q.id===shaft.id);
 assert.ok(Math.abs(coverage(e,mesh,1e-6).matched_mm-n)<1e-6,'Existing shaft skin missing');
 return {edge:c.edge,length_mm:n,exposed_plan_mm:exposed,source_refs:c.source_refs,field_verified:false};
}
report.office_shaft_contact=verifyOfficeShaftContact(db,view);
report.office_shaft_contact_reopened=verifyOfficeShaftContact(reopened,reopenedView);
assert.deepEqual(report.office_shaft_contact,report.office_shaft_contact_reopened);
const fakeExposedShaft={working:{...view.working,architectural_plan:{...view.working.architectural_plan,wall_boundary:[...view.working.architectural_plan.wall_boundary,{a:report.office_shaft_contact.edge[0],b:report.office_shaft_contact.edge[1]}]}}};
assert.throws(()=>verifyOfficeShaftContact(db,fakeExposedShaft));

// CORE-P56: a provisional aperture cut may meet an installed frame, not
// masonry. Match the exact active jamb by opening identity AND cut boundary.
// Never deduct these lengths from the original structural discrepancy.
function classifyApertureContacts(db,view,report){
 const z=report.cut_world_z_mm,p=view.working.architectural_plan;
 const evidence=(db.records.door_aperture_evidence||[]).filter(q=>q.plan_cut?.ring&&q.installed_frame?.source_ids?.length);
 const frames=meshSection(view.working.surfaces,z,['frame']).edges,tol=1e-6;
 const rows=[];
 for(const e of report.plan_edges)for(const g of e.unmatched){
  const n=length(g);
  const owners=evidence.filter(q=>p.openings.some(o=>o.id===q.entity_id&&coverage(g,ringEdges([o]),tol).matched_mm>=n-EPS)&&coverage(g,ringEdges([{id:q.entity_id,rings:[q.plan_cut.ring]}]),tol).matched_mm>=n-EPS);
  const owner=owners.length===1?owners[0]:null;
  const ids=owner?.installed_frame.source_ids.filter(id=>db.records.architecture.some(a=>a.id===id&&a.kind==='frame'&&a.parent_opening_id===owner.entity_id))||[];
  const contact=coverage(g,frames.filter(q=>ids.includes(q.id)),tol);
  rows.push({a:g.a,b:g.b,length_mm:n,opening_id:owner?.entity_id??null,frame_contact_mm:contact.matched_mm,frame_source_ids:contact.source_ids,unexplained_mm:n-contact.matched_mm,unexplained_segments:contact.unmatched,concealed_masonry_verified:false});
 }
 const raw=rows.reduce((n,q)=>n+q.length_mm,0),covered=rows.reduce((n,q)=>n+q.frame_contact_mm,0),rest=rows.reduce((n,q)=>n+q.unexplained_mm,0);
 assert.ok(Math.abs(raw-report.plan.unmatched_mm)<1e-6,'Contact diagnostic must reconcile with unchanged structural total');
 assert.ok(Math.abs(raw-covered-rest)<1e-6,'Contact diagnostic must partition every gap');
 return {cut_world_z_mm:z,exact_contact_tolerance_mm:tol,structural_unmatched_mm:report.plan.unmatched_mm,installed_jamb_contact_mm:covered,unexplained_mm:rest,rows,field_verified:false,limits:['Coincident active jamb faces are installed-frame evidence, not proof of hidden masonry or wall volume.','Nonmatching and ambiguous edges remain unexplained. Original structural metric is unchanged.']};
}
function verifyApertureContactFixtures(){
 const id='door',frame='jamb',a=[0,0],b=[0,10],g={a,b,length_mm:10};
 const make=(part='jamb',dx=0)=>({kind:'frame',entity_id:part,pts:[[dx,0,0],[dx,10,0],[dx,10,20],[dx,0,20]]});
 const e={entity_id:id,plan_cut:{ring:[a,b,[10,10],[10,0]]},installed_frame:{source_ids:[frame]}};
 const db={records:{door_aperture_evidence:[e],architecture:[{id:frame,kind:'frame',parent_opening_id:id}]}};
 const plan={openings:[{id,rings:[e.plan_cut.ring]}]},report={cut_world_z_mm:10,plan:{unmatched_mm:10},plan_edges:[{unmatched:[g]}]};
 const run=(surfaces,openings=plan.openings)=>classifyApertureContacts(db,{working:{surfaces,architectural_plan:{openings}}},report);
 assert.equal(run([make()]).installed_jamb_contact_mm,10);
 assert.equal(run([make('wrong')]).installed_jamb_contact_mm,0);
 assert.equal(run([make(frame,.01)]).installed_jamb_contact_mm,0);
 assert.equal(run([make()],[]).installed_jamb_contact_mm,0);
 assert.equal(run([]).unexplained_mm,10);
 assert.equal(run([make(),make()]).installed_jamb_contact_mm,10);
 db.records.architecture[0].parent_opening_id='other';
 assert.equal(run([make()]).installed_jamb_contact_mm,0);
 return 7;
}
function inspectOfficeShaftVerticalContact(db,view){
 const c=db.records.walls.find(q=>q.id==='wall-section-12').office_shaft_internal_contact;
 const e={a:c.edge[0],b:c.edge[1]},n=length(e);
 const surfaces=view.working.surfaces.filter(q=>q.entity_id==='wall-bathroom-corridor-shaft');
 const vertices=surfaces.flatMap(q=>q.pts),zmin=Math.min(...vertices.map(p=>p[2])),zmax=Math.max(...vertices.map(p=>p[2]));
 const rows=[0,100,500,1000,1500,2000,2100,2200,2450,2500,2550].map(z=>({z_mm:z,matched_mm:coverage(e,meshSection(surfaces,z).edges,1e-6).matched_mm}));
 assert.ok(rows.filter(q=>q.z_mm>zmin&&q.z_mm<zmax).every(q=>Math.abs(q.matched_mm-n)<1e-6),'Existing shaft contact not continuous at sampled levels');
 assert.ok(rows.filter(q=>q.z_mm<zmin||q.z_mm>zmax).every(q=>q.matched_mm<EPS),'Unexpected shaft surface outside its active z envelope');
 return {edge:c.edge,length_mm:n,active_surface_z_bounds_mm:[zmin,zmax],samples:rows,field_verified:false,limits:'Samples prove existing active skin only; do not infer enclosed volume, opposite material or continuous contact between samples.'};
}
report.aperture_contact_fixtures=verifyApertureContactFixtures();
report.aperture_contact_classification=classifyApertureContacts(db,view,report);
report.office_shaft_vertical_contact=inspectOfficeShaftVerticalContact(db,view);
assert.deepEqual(inspectOfficeShaftVerticalContact(reopened,reopenedView),report.office_shaft_vertical_contact);
const frameRemoved={working:{...view.working,surfaces:view.working.surfaces.filter(q=>q.entity_id!=='office-entry-shared-frame-jamb-left-edges')}};
const removedContact=classifyApertureContacts(db,frameRemoved,report);
const removedLength=report.aperture_contact_classification.rows.filter(q=>q.frame_source_ids.includes('office-entry-shared-frame-jamb-left-edges')).reduce((n,q)=>n+q.frame_contact_mm,0);
assert.ok(removedLength>0&&Math.abs(report.aperture_contact_classification.installed_jamb_contact_mm-removedContact.installed_jamb_contact_mm-removedLength)<1e-6,'Missing active frame must restore unexplained length');
console.error('APERTURE_CONTACT_CLASSIFICATION '+JSON.stringify((({structural_unmatched_mm,installed_jamb_contact_mm,unexplained_mm})=>({structural_unmatched_mm,installed_jamb_contact_mm,unexplained_mm}))(report.aperture_contact_classification)));

// CORE-P57: independent section of the modeled bathroom jamb end after
// fitting the measured narrow casing. The hidden wall remains unverified.
function verifyBathNarrowCasingJambEnd(db,view){
 const id='bath-door-shared-frame-jamb-right-edges',casingId='bath-door-shared-frame-trim-room-right-edges';
 const arch=db.records.architecture,pts=id=>arch.find(q=>q.id===id).triangles.flat();
 const jp=pts(id),cp=pts(casingId),head=pts('bath-door-shared-frame-trim-room-head-edges');
 const min=(p,k)=>Math.min(...p.map(v=>v[k])),max=(p,k)=>Math.max(...p.map(v=>v[k]));
 const x=min(jp,0),z0=min(jp,2),z1=min(head,2),lo=max(cp,1),hi=max(jp,1);
 assert.ok(Math.abs(max(cp,0)-x)<EPS&&lo>=min(jp,1)&&hi>lo&&z1>z0);
 const e={a:[x,lo],b:[x,hi]},n=length(e),active=view.working.surfaces.filter(q=>q.entity_id===id);
 const others=view.working.surfaces.filter(q=>q.entity_id!==id);
 const rows=[100,500,1000,1500,2000].filter(z=>z>z0&&z<z1).map(z=>{
  const mesh=meshSection(active,z,['frame']).edges,cover=coverage(e,mesh,1e-6);
  assert.ok(Math.abs(cover.matched_mm-n)<1e-6,'Missing jamb end at '+z);
  // Individual collinear segments must not overlap and double-draw the end.
  const raw=mesh.reduce((sum,q)=>sum+coverage(e,[q],1e-6).matched_mm,0);
  assert.ok(Math.abs(raw-n)<1e-6,'Duplicate jamb end at '+z);
  assert.ok(coverage(e,meshSection(others,z,['frame','trim','wall','architecture','reveal']).edges,1e-6).matched_mm<EPS,'Duplicate other boundary at '+z);
  return {z_mm:z,length_mm:n};
 });
 assert.ok(rows.length===5);
 const cap=active.filter(q=>q.pts.every(p=>Math.abs(p[0]-x)<EPS&&p[1]>=lo-EPS&&p[1]<=hi+EPS));
 assert.equal(cap.length,2,'Only two restored triangles');
 assert.ok(cap.every(q=>q.pts.every(p=>p[2]>=z0-EPS&&p[2]<=z1+EPS)));
 return {jamb_id:id,casing_id:casingId,edge:[e.a,e.b],length_mm:n,z_range_mm:[z0,z1],samples:rows,field_verified:false};
}
report.bath_narrow_casing_jamb_end=verifyBathNarrowCasingJambEnd(db,view);
assert.deepEqual(verifyBathNarrowCasingJambEnd(reopened,reopenedView),report.bath_narrow_casing_jamb_end);
const bathCasingMutation=JSON.parse(read('apartment-db.json')),bathCasingMutationView={};
bathCasingMutation.survey.p0_junction_owner_measurements.bathroom.room_side_left_casing_width_mm-=2;
win.HomeTwinWorking.openDatabase(bathCasingMutationView,bathCasingMutation);
const changedBathEnd=verifyBathNarrowCasingJambEnd(bathCasingMutation,bathCasingMutationView);
assert.ok(Math.abs(changedBathEnd.length_mm-report.bath_narrow_casing_jamb_end.length_mm-2)<1e-6,'Casing width must change actual jamb end');
const noBathEnd={working:{...view.working,surfaces:view.working.surfaces.filter(q=>!(q.entity_id===report.bath_narrow_casing_jamb_end.jamb_id&&q.pts.every(p=>Math.abs(p[0]-report.bath_narrow_casing_jamb_end.edge[0][0])<EPS)))}};
assert.throws(()=>verifyBathNarrowCasingJambEnd(db,noBathEnd));

// CORE-P58: partition the still-unexplained intervals once more using
// active casing backs belonging to the candidate door and wall. A casing
// contact is not hidden masonry evidence; retain the raw structural metric.
function classifyCasingBackContacts(db,view,report,apertureReport){
 const r=db.records,z=report.cut_world_z_mm,tol=1e-6,rows=[];
 const specs=(r.door_aperture_evidence||[]).flatMap(a=>{
  const f=r.plan_features.find(q=>q.entity_id===a.entity_id&&q.kind==='door_opening_symbol');
  if(!f?.jambs?.length)return [];
  const axis=a.axis,dep=1-axis,depth=f.jambs.flat().map(p=>p[dep]),bounds=[Math.min(...depth),Math.max(...depth)];
  return (f.casings||[]).flatMap(c=>{
   const base=r.architecture.find(q=>q.id===c.entity_id&&q.kind==='trim'&&q.parent_opening_id===a.entity_id);
   if(!base)return [];
   const ps=base.triangles.flat(),ds=ps.map(p=>p[dep]),lo=Math.min(...ds),hi=Math.max(...ds);
   const contacts=[Math.abs(hi-bounds[0])<tol?hi:null,Math.abs(lo-bounds[1])<tol?lo:null].filter(v=>v!=null);
   if(contacts.length!==1)return [];
   const plane=contacts[0],prefix=base.id.replace(/-edges$/,'-texture-');
   const ids=r.architecture.filter(q=>q.kind==='trim'&&q.parent_opening_id===a.entity_id&&(q.id===base.id||q.id.startsWith(prefix))).map(q=>q.id);
   const surfaces=view.working.surfaces.filter(q=>q.kind==='trim'&&ids.includes(q.entity_id)&&q.pts.every(p=>Math.abs(p[dep]-plane)<tol));
   const span=c.points.map(p=>p[axis]),A=[0,0],B=[0,0];A[axis]=Math.min(...span);B[axis]=Math.max(...span);A[dep]=B[dep]=plane;
   return [{opening:a.entity_id,wallIds:a.candidate_wall_ids,casing:base.id,edge:{a:A,b:B},mesh:meshSection(surfaces,z,['trim']).edges}];
  });
 });
 for(const q of apertureReport.rows)for(const g of q.unexplained_segments){
  const n=length(g),parents=report.plan_edges.filter(e=>coverage(g,[e],tol).matched_mm>=n-EPS);
  const owners=[...new Set(parents.flatMap(e=>e.plan_candidate_ids))];
  const candidates=specs.filter(s=>s.wallIds.some(id=>owners.includes(id))&&coverage(g,[s.edge],tol).matched_mm>=n-EPS);
  const contact=candidates.length===1?coverage(g,candidates[0].mesh,tol):coverage(g,[],tol);
  rows.push({a:g.a,b:g.b,length_mm:n,wall_candidate_ids:owners,casing_id:candidates.length===1?candidates[0].casing:null,opening_id:candidates.length===1?candidates[0].opening:null,casing_back_contact_mm:contact.matched_mm,source_ids:contact.source_ids,unexplained_mm:n-contact.matched_mm,unexplained_segments:contact.unmatched,concealed_masonry_verified:false});
 }
 const raw=rows.reduce((n,q)=>n+q.length_mm,0),matched=rows.reduce((n,q)=>n+q.casing_back_contact_mm,0),rest=rows.reduce((n,q)=>n+q.unexplained_mm,0);
 assert.ok(Math.abs(raw-apertureReport.unexplained_mm)<1e-6&&Math.abs(raw-matched-rest)<1e-6,'Casing contact partition must conserve structural residual');
 return {cut_world_z_mm:z,structural_unmatched_mm:report.plan.unmatched_mm,installed_jamb_contact_mm:apertureReport.installed_jamb_contact_mm,casing_back_contact_mm:matched,unexplained_mm:rest,rows,field_verified:false,limits:'Only active back faces on the matching jamb depth and canonical casing span, with candidate wall identity. No structural volume or actual concealed material is certified.'};
}
report.casing_back_classification=classifyCasingBackContacts(db,view,report,report.aperture_contact_classification);
const officeBackRemoved={working:{...view.working,surfaces:view.working.surfaces.filter(q=>!/^office-entry-shared-frame-trim-hall-left-/.test(q.entity_id))}};
const missingBack=classifyCasingBackContacts(db,officeBackRemoved,report,report.aperture_contact_classification);
const leftBack=report.casing_back_classification.rows.filter(q=>q.casing_id==='office-entry-shared-frame-trim-hall-left-edges').reduce((n,q)=>n+q.casing_back_contact_mm,0);
assert.ok(leftBack>0&&Math.abs(missingBack.unexplained_mm-report.casing_back_classification.unexplained_mm-leftBack)<1e-6,'Missing active casing must not be explained by plan metadata');
const wrongBackOwner={records:{...db.records,architecture:db.records.architecture.map(q=>/^office-entry-shared-frame-trim-hall-left-/.test(q.id)?{...q,parent_opening_id:'different-opening'}:q)}};
assert.ok(Math.abs(classifyCasingBackContacts(wrongBackOwner,view,report,report.aperture_contact_classification).unexplained_mm-missingBack.unexplained_mm)<1e-6,'Wrong casing ownership cannot account for gap');
console.error('CASING_BACK_CLASSIFICATION '+JSON.stringify((({rows,...q})=>q)(report.casing_back_classification)));


// CORE-P60: the entrance return is an existing shared physical vertex,
// not a new survey dimension. The independent section must use that node.
function verifyEntranceReturnNode(db,view){
 const ids=['face-3435063','face-3435854','face-3435795'];
 const points=ids.map(id=>db.records.architecture.find(q=>q.id===id).triangles.flat().map(p=>p.slice(0,2)));
 const common=[...new Map(points[0].filter(p=>points.slice(1).every(ps=>ps.some(q=>dist(p,q)<EPS))).map(p=>[p.join(','),p])).values()];
 assert.equal(common.length,1,'Entrance return must resolve one shared source node');
 const p=common[0],wall=db.records.walls.find(q=>q.id==='wall-section-10');
 assert.ok(wall.rings.flat().some(q=>dist(p,q)<EPS),'Rounded entrance section vertex');
 const boundary=view.working.architectural_plan.wall_boundary;
 assert.ok(boundary.some(e=>[e.a,e.b].some(q=>dist(p,q)<EPS)),'Entrance return absent from architectural boundary');
 const z=view.working.architectural_plan.cut_height_mm,edges=meshSection(view.working.surfaces,z).edges;
 for(const id of ids.slice(0,2))assert.ok(edges.some(e=>e.id===id&&[e.a,e.b].some(q=>dist(p,q)<EPS)),'Entrance return missing from active mesh '+id);
 return {point_mm:p,source_refs:ids,field_verified:false};
}
report.entrance_return_node=verifyEntranceReturnNode(db,view);
assert.deepEqual(verifyEntranceReturnNode(reopened,reopenedView),report.entrance_return_node);
const badEntrance={records:{...db.records,walls:db.records.walls.map(w=>w.id==='wall-section-10'?{...w,rings:w.rings.map(r=>r.map(p=>dist(p,report.entrance_return_node.point_mm)<EPS?[p[0]-.002,p[1]]:p))}:w)}};
assert.throws(()=>verifyEntranceReturnNode(badEntrance,view),/Rounded entrance section vertex/);


// CORE-P60b: independent active slices meet at both bedroom return nodes.
// Use the physical sources rather than the derived node audit metadata.
function verifyBedroomExactReturnNodes(db,view){
 const refs=[['face-3436099','face-3436105'],['face-3436084','face-3438369']];
 const wall=db.records.walls.find(q=>q.id==='wall-section-10');
 const z=view.working.architectural_plan.cut_height_mm,edges=meshSection(view.working.surfaces,z).edges;
 const nodes=refs.map(ids=>{
  const [a,b]=ids.map(id=>edges.filter(e=>e.id===id).flatMap(e=>[e.a,e.b]));
  const matches=a.filter(p=>b.some(q=>dist(p,q)<EPS));
  const distinct=matches.filter((p,i)=>!matches.slice(0,i).some(q=>dist(p,q)<EPS));
  assert.equal(distinct.length,1,'Bedroom return active junction not unique');
  const p=distinct[0];
  assert.ok(wall.rings.flat().some(q=>dist(p,q)<EPS),'Rounded bedroom section vertex');
  assert.ok(view.working.architectural_plan.wall_boundary.some(e=>[e.a,e.b].some(q=>dist(p,q)<EPS)),'Bedroom return missing from plan boundary');
  return p;
 });
 return nodes;
}
report.bedroom_exact_return_nodes=verifyBedroomExactReturnNodes(db,view);
assert.deepEqual(verifyBedroomExactReturnNodes(reopened,reopenedView),report.bedroom_exact_return_nodes);
for(const node of report.bedroom_exact_return_nodes){
 const bad={records:{...db.records,walls:db.records.walls.map(w=>w.id==='wall-section-10'?{...w,rings:w.rings.map(r=>r.map(p=>dist(p,node)<EPS?[p[0]-.002,p[1]]:p))}:w)}};
 assert.throws(()=>verifyBedroomExactReturnNodes(bad,view),/Rounded bedroom section vertex/);
}


// CORE-P60c: check the far corridor junction from the actual mesh section.
function verifyCorridorFarNode(db,view){
 const ids=['face-3438814','face-3438705'],z=view.working.architectural_plan.cut_height_mm,edges=meshSection(view.working.surfaces,z).edges;
 const [a,b]=ids.map(id=>edges.filter(e=>e.id===id).flatMap(e=>[e.a,e.b]));
 const matches=a.filter(p=>b.some(q=>dist(p,q)<EPS));
 const distinct=matches.filter((p,i)=>!matches.slice(0,i).some(q=>dist(p,q)<EPS));
 assert.equal(distinct.length,1,'Corridor far junction not unique');
 const p=distinct[0],wall=db.records.walls.find(q=>q.id==='wall-section-12'),floor=db.records.floors.find(q=>q.id===3439849);
 assert.ok(wall.rings.flat().some(q=>dist(p,q)<EPS),'Rounded corridor wall node');
 assert.ok(floor.rings.flat().some(q=>dist(p,q)<EPS),'Rounded corridor floor node');
 assert.ok(view.working.architectural_plan.wall_boundary.some(e=>[e.a,e.b].some(q=>dist(p,q)<EPS)),'Corridor junction missing from plan');
 return p;
}
report.corridor_far_node=verifyCorridorFarNode(db,view);
assert.deepEqual(verifyCorridorFarNode(reopened,reopenedView),report.corridor_far_node);
const badCorridor={records:{...db.records,floors:db.records.floors.map(f=>f.id===3439849?{...f,rings:f.rings.map(r=>r.map(p=>dist(p,report.corridor_far_node)<EPS?[p[0]-.002,p[1]]:p))}:f)}};
assert.throws(()=>verifyCorridorFarNode(badCorridor,view),/Rounded corridor floor node/);


// CORE-P60d: the independent archive return coordinates must agree with
// the floor, actual installed jamb ends and the casing contact surfaces.
function verifyOfficeCorridorReturnPlane(db,view){
 const r=db.records,ids=['face-3438935','face-3438863'];
 const points=ids.flatMap(id=>r.architecture.find(q=>q.id===id).triangles.flat().map(p=>p.slice(0,2)));
 const nodes=[...new Map(points.map(p=>[p.join(','),p])).values()].sort((a,b)=>a[0]-b[0]),y=nodes[0][1];
 assert.equal(nodes.length,4,'Four independent office return endpoints');
 assert.ok(nodes.every(p=>Math.abs(p[1]-y)<EPS),'Office source return plane');
 const floor=r.floors.find(q=>q.id===3439849),wall=r.walls.find(q=>q.id==='wall-section-12');
 assert.ok(nodes.every(p=>floor.rings.flat().some(q=>dist(p,q)<EPS)),'Office corridor floor return endpoint');
 assert.ok([nodes[0],nodes[3]].every(p=>wall.rings.flat().some(q=>dist(p,q)<EPS)),'Office corridor wall return endpoint');
 const f=r.plan_features.find(q=>q.entity_id==='office-detail-door'&&q.kind==='door_opening_symbol'),z=view.working.architectural_plan.cut_height_mm;
 const mesh=meshSection(view.working.surfaces.map(q=>({...q,kind:'architecture'})),z).edges;
 const range=(ps,j)=>[Math.min(...ps.map(p=>p[j])),Math.max(...ps.map(p=>p[j]))];
 const rows=f.frame_section_source_ids.map((id,k)=>{
  const j=r.architecture.find(q=>q.id===id),c=f.casings[k],part=r.architecture.find(q=>q.id===c.entity_id);
  const J=j.triangles.flat(),C=part.triangles.flat(),x=range(J,0),cx=range(C,0);
  assert.ok(Math.abs(range(J,1)[0]-y)<EPS&&Math.abs(range(C,1)[1]-y)<EPS,'Office jamb and casing share physical return plane');
  const actual=mesh.filter(e=>e.id===id);
  assert.ok(actual.some(e=>[e.a,e.b].some(p=>Math.abs(p[1]-y)<EPS)),'Office active jamb end absent');
  assert.ok(c.points.some(p=>Math.abs(p[1]-y)<EPS),'Office casing section lost shared plane');
  return {id,casing_id:c.entity_id,jamb_width_mm:x[1]-x[0],casing_width_mm:cx[1]-cx[0]};
 });
 const owner=db.survey.p0_junction_owner_measurements.office;
 assert.ok(Math.abs(rows[0].casing_width_mm-owner.corridor_side_left_casing_width_mm)<EPS&&Math.abs(rows[1].casing_width_mm-owner.corridor_side_right_casing_width_mm)<EPS,'Measured office casing widths preserved');
 return {y_mm:y,nodes,rows,source_refs:ids,field_verified:false};
}
report.office_corridor_return_plane=verifyOfficeCorridorReturnPlane(db,view);
assert.deepEqual(verifyOfficeCorridorReturnPlane(reopened,reopenedView),report.office_corridor_return_plane);
const badOfficeFloor={...db,records:{...db.records,floors:db.records.floors.map(f=>f.id===3439849?{...f,rings:f.rings.map(r=>r.map(p=>dist(p,report.office_corridor_return_plane.nodes[3])<EPS?[p[0],p[1]+.002]:p))}:f)}};
assert.throws(()=>verifyOfficeCorridorReturnPlane(badOfficeFloor,view),/Office corridor floor return endpoint/);
const badOfficeCasing={...db,records:{...db.records,architecture:db.records.architecture.map(q=>q.id===report.office_corridor_return_plane.rows[0].casing_id?{...q,triangles:q.triangles.map(t=>t.map(p=>[p[0],p[1]+.002,p[2]]))}:q)}};
assert.throws(()=>verifyOfficeCorridorReturnPlane(badOfficeCasing,view),/Office jamb and casing share physical return plane/);
assert.ok(report.office_shaft_contact.exposed_plan_mm<EPS,'Office shaft contact must no longer expose an artificial edge');
assert.ok(report.casing_back_classification.unexplained_mm<EPS,'Remaining unclassified plan/mesh boundary residual');


// CORE-P61a: compare final room area registry against actual active 3D
// surfaces, including nonstandard IDs and late-generated room ceilings.
function verifyFinalCeilingRegistry(db,view){
 const records=db.records,rows=records.final_room_area_audit;
 assert.equal(rows.length,records.rooms.length);
 const projected=ts=>ts.reduce((n,t)=>n+Math.abs((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]))/2,0)/1e6;
 return rows.map(row=>{
  const ceilings=records.architecture.filter(q=>q.kind==='ceiling'&&q.room_id===row.room_id&&!q.render_suppressed_by);
  if(!ceilings.length){
   assert.equal(row.ceiling_mesh_m2,null,'Unknown ceiling must stay null');
   assert.equal(row.ceiling_gross_projected_m2,null);
   return {room_id:row.room_id,ceiling_id:null,mesh_m2:null};
  }
  assert.equal(ceilings.length,1);
  const c=ceilings[0],tris=view.working.surfaces.filter(q=>q.entity_id===c.id).map(q=>q.pts);
  assert.ok(tris.length,'Active room ceiling missing '+c.id);
  const mesh=projected(tris);
  assert.ok(Number.isFinite(row.ceiling_mesh_m2)&&Math.abs(row.ceiling_mesh_m2-mesh)<1e-8,'Final ceiling registry differs from active mesh '+c.id);
  return {room_id:row.room_id,ceiling_id:c.id,mesh_m2:mesh};
 });
}
report.final_ceiling_registry=verifyFinalCeilingRegistry(db,view);
assert.deepEqual(verifyFinalCeilingRegistry(reopened,reopenedView),report.final_ceiling_registry);
for(const id of [1,2,3,4,5,6,7,9])assert.ok(report.final_ceiling_registry.find(q=>q.room_id===id).mesh_m2>0,'Known primary ceiling omitted '+id);
const staleCeilingRegistry={...db,records:{...db.records,final_room_area_audit:db.records.final_room_area_audit.map(q=>q.room_id===1?{...q,ceiling_mesh_m2:null}:q)}};
assert.throws(()=>verifyFinalCeilingRegistry(staleCeilingRegistry,view),/Final ceiling registry differs/);


// CORE-P61b: independent ceiling datum and perimeter coverage across actual
// active wall slices. Missing wall coverage is reported, not filled by guess.
function inspectKitchenCeilingContacts(db,view){
 const r=db.records,room=r.rooms.find(q=>q.id===7),f=r.floors.find(q=>q.id===room.geometry.floor_id),base=r.architecture.find(q=>q.id==='face-'+f.id);
 const id='ceiling-room-7',ceiling=view.working.surfaces.filter(q=>q.entity_id===id);
 assert.ok(ceiling.length,'Kitchen ceiling missing from active mesh');
 const z=base.triangles[0][0][2],Z=z+db.survey.uniform_finished_ceiling.height_mm;
 assert.ok(ceiling.every(q=>q.pts.every(p=>Math.abs(p[2]-Z)<EPS)),'Kitchen ceiling height differs from owner working datum');
 assert.equal(room.geometry.ceiling.actual_height_mm,room.ceiling_actual_mm??null,'Working height must not become field measurement');
 const perimeter=ringEdges([f]),lengthMm=perimeter.reduce((n,e)=>n+length(e),0);
 const levels=[view.working.architectural_plan.cut_height_mm,Z-100,Z-50,Z-.01];
 const slices=levels.map(h=>{
  const edges=meshSection(view.working.surfaces,h).edges;
  const gaps=perimeter.flatMap(e=>coverage(e,edges).unmatched);
  const uncovered=gaps.reduce((n,q)=>n+q.length_mm,0);
  assert.ok(uncovered>=0&&uncovered<=lengthMm+EPS,'Invalid perimeter coverage');
  return {z_mm:h,uncovered_mm:uncovered,matched_mm:lengthMm-uncovered,gaps};
 });
 return {floor_id:f.id,ceiling_id:id,floor_z_mm:z,ceiling_z_mm:Z,perimeter_mm:lengthMm,slices,field_verified:false};
}
report.kitchen_ceiling_contacts=inspectKitchenCeilingContacts(db,view);
assert.deepEqual(inspectKitchenCeilingContacts(reopened,reopenedView),report.kitchen_ceiling_contacts);
const missingKitchenCeiling={working:{...view.working,surfaces:view.working.surfaces.filter(q=>q.entity_id!=='ceiling-room-7')}};
assert.throws(()=>inspectKitchenCeilingContacts(db,missingKitchenCeiling),/Kitchen ceiling missing/);
const displacedKitchenCeiling={working:{...view.working,surfaces:view.working.surfaces.map(q=>q.entity_id==='ceiling-room-7'?{...q,pts:q.pts.map(p=>[p[0],p[1],p[2]+2])}:q)}};
assert.throws(()=>inspectKitchenCeilingContacts(db,displacedKitchenCeiling),/Kitchen ceiling height differs/);


// CORE-P61c: independently require full visible upper perimeter on emitted
// structural surfaces. This is not a closed masonry-volume claim.
function verifyKitchenUpperContact(db,view){
 const result=inspectKitchenCeilingContacts(db,view),top=result.slices.at(-1);
 assert.ok(top.uncovered_mm<1e-6,'Kitchen upper finished perimeter is open');
 assert.equal(db.records.kitchen_ceiling_wall_contact_audit.hidden_construction_verified,false);
 return top;
}
report.kitchen_upper_contact=verifyKitchenUpperContact(db,view);
assert.deepEqual(verifyKitchenUpperContact(reopened,reopenedView),report.kitchen_upper_contact);
const missingKitchenWestUpper={working:{...view.working,surfaces:view.working.surfaces.filter(q=>!(q.entity_id==='wall-living-right-core'&&q.pts.every(p=>p[0]===db.records.rooms.find(r=>r.id===7).geometry.bounds[0])&&q.pts.some(p=>p[2]>2514.070033)))}};
assert.throws(()=>verifyKitchenUpperContact(db,missingKitchenWestUpper),/Kitchen upper finished perimeter is open/);


// CORE-P61d: independent measurement of the emitted corridor ceiling,
// including the upper recess; retain historical height and datum residuals.
function verifyCorridorCeiling(db,view){
 const r=db.records,room=r.rooms.find(q=>q.id===3),f=r.floors.find(q=>q.id===room.geometry.floor_id),base=r.architecture.find(q=>q.id==='face-'+f.id),m=room.measurement;
 const z=base.triangles[0][0][2],Z=z+db.survey.uniform_finished_ceiling.height_mm;
 const mesh=view.working.surfaces.filter(q=>q.entity_id==='ceiling-room-3');
 assert.ok(mesh.length&&mesh.every(q=>q.pts.every(p=>Math.abs(p[2]-Z)<EPS)),'Corridor ceiling absent or wrong working height');
 const projected=ts=>ts.reduce((n,t)=>n+Math.abs(cross(sub(t[1],t[0]),sub(t[2],t[0])))/2/1e6,0);
 const outline=m.upper_entrance_recess.upper_recess_geometry.upper_outline_xy_mm;
 const extra=projected([[outline[0],outline[1],outline[2]],[outline[0],outline[2],outline[3]]]);
 const actual=projected(mesh.map(q=>q.pts)),floor=projected(base.triangles);
 const q=r.corridor_ceiling_datum_audit;
 const src=r.corridor_ceiling_wall_source['face-3439950'],adj=r.corridor_ceiling_wall_source['face-3435854'];
 assert.ok(src?.length&&adj?.length,'Entrance lintel archive missing');
 const h=src.flat(),hz=Math.max(...h.map(p=>p[2])),ends=h.filter(p=>p[2]===hz);
 const lo=ends.reduce((a,b)=>a[1]<b[1]?a:b).slice(0,2),hi=ends.reduce((a,b)=>a[1]>b[1]?a:b).slice(0,2);
 const end=adj.flat().reduce((a,b)=>a[1]>b[1]?a:b).slice(0,2);
 const outer=f.rings[0],j=outer.findIndex(p=>dist(p,hi)<EPS),next=outer[j+1];
 assert.ok(j>=0&&next,'Entrance upper footprint source edge');
 const signed=ring=>ring.reduce((n,p,i)=>n+cross(p,ring[(i+1)%ring.length]),0)/2;
 const corner=[end[0],lo[1]],upperEdges=meshSection(view.working.surfaces,Z-.01).edges;
 const retEdge={a:lo,b:corner},jambEdge={a:corner,b:next};
 assert.ok(Math.abs(coverage(retEdge,upperEdges.filter(e=>e.id==='face-3438948')).matched_mm-length(retEdge))<EPS,'Entrance upper return absent');
 assert.ok(Math.abs(coverage(jambEdge,upperEdges.filter(e=>e.id==='face-3435854')).matched_mm-length(jambEdge))<EPS,'Entrance jamb intersection absent');
 assert.ok(mesh.some(t=>t.pts.some(v=>dist(v,corner)<EPS)),'Entrance ceiling lacks physical corner');
 assert.ok(q.entrance_header_boundary.unresolved_join_mm<EPS&&!q.entrance_header_boundary.field_verified,'Entrance upper corner not derived');
 const delta=signed([hi,lo,corner,next])*Math.sign(signed(outer))/1e6;
 // Independently derive the bathroom header edge from emitted upper
 // triangles, not the ceiling audit or the lower doorway polygon.
 const bh=view.working.surfaces.filter(q=>q.entity_id==='face-3436650'&&q.pts.every(p=>p[2]>z)).flatMap(q=>q.pts).filter(p=>Math.abs(p[2]-Z)<EPS);
 assert.ok(bh.length,'Corridor bathroom header top missing');
 const bLo=bh.reduce((a,b)=>a[1]<b[1]?a:b).slice(0,2),bHi=bh.reduce((a,b)=>a[1]>b[1]?a:b).slice(0,2);
 const bIndex=outer.findIndex((p,i)=>p[1]===bLo[1]&&outer[i+1]&&dist(outer[i+1],bHi)<EPS);
 assert.ok(bIndex>=0&&bLo[0]===bHi[0],'Corridor bathroom header source edge');
 const bathDelta=signed([outer[bIndex],bLo,bHi])*Math.sign(signed(outer))/1e6;
 // Measure the living upper boundary from emitted surfaces, not floor reveal.
 const hp2=view.working.surfaces.filter(q=>q.entity_id==='living-entry-hall-upper-skin').flatMap(q=>q.pts).filter(p=>Math.abs(p[2]-Z)<EPS);
 const rp2=view.working.surfaces.filter(q=>q.entity_id==='entry-cupboard-left-front-upper-return').flatMap(q=>q.pts).filter(p=>Math.abs(p[2]-Z)<EPS);
 assert.ok(hp2.length&&rp2.length,'Living corridor upper boundary surfaces missing');
 const ends2=ps=>[ps.reduce((a,b)=>a[0]<b[0]?a:b).slice(0,2),ps.reduce((a,b)=>a[0]>b[0]?a:b).slice(0,2)];
 const [L,H]=ends2(hp2),[R,E]=ends2(rp2);
 assert.ok(L[1]===H[1]&&R[1]===E[1]&&H[0]===R[0],'Living header and cupboard upper return source order');
 const first=outer.findIndex(p=>dist(p,L)<EPS),last=outer.findIndex((p,i)=>i>first&&p[0]>L[0]&&p[0]<=H[0]&&p[1]===R[1]&&outer[i+1]?.[1]===R[1]&&outer[i+1][0]>=E[0]);
 assert.ok(first>=0&&last>first,'Living upper boundary source floor segment');
 const replaced=outer.slice();replaced.splice(first+1,last-first,H,...(dist(H,R)<EPS?[]:[R]),E);
 const livingDelta=(signed(replaced)-signed(outer))*Math.sign(signed(outer))/1e6;
 assert.ok(livingDelta<0,'Living upper header must exclude lower reveal');
 assert.ok(Math.abs(actual-floor-extra-delta-bathDelta-livingDelta)<1e-8,'Corridor ceiling does not follow three physical lintels and upper recess');
 const lj=q.living_header_boundary;assert.ok(lj&&!lj.field_verified&&Math.abs(lj.ceiling_area_delta_m2-livingDelta)<1e-8,'Living header ceiling area audit discrepancy');
 for(const edge of [{a:L,b:H},{a:R,b:E},...(dist(H,R)>EPS?[{a:H,b:R}]:[])]){
  assert.ok(mesh.some(t=>t.pts.some(v=>dist(v,edge.a)<EPS))&&mesh.some(t=>t.pts.some(v=>dist(v,edge.b)<EPS)),'Living ceiling lacks actual upper header node');
  assert.ok(Math.abs(coverage(edge,meshSection(view.working.surfaces,Z-.01).edges).matched_mm-length(edge))<EPS,'Living ceiling has unsupported header edge');
 }
 const bj=q.bathroom_header_boundary;
 assert.ok(bj&&Math.abs(bj.ceiling_area_delta_m2-bathDelta)<1e-8,'Corridor bathroom header area audit discrepancy');
 assert.ok(Math.abs(bj.unresolved_join_mm-dist(outer[bIndex],bLo))<EPS&&!bj.field_verified,'Corridor bathroom header unresolved return');
 assert.ok([bLo,bHi].every(p=>mesh.some(t=>t.pts.some(v=>dist(v,p)<EPS))),'Corridor ceiling lacks physical bathroom header nodes');
 const upper=meshSection(view.working.surfaces,Z-.01).edges.filter(e=>e.id==='face-3436650'),edge={a:bLo,b:bHi};
 assert.ok(Math.abs(coverage(edge,upper).matched_mm-length(edge))<EPS,'Corridor bathroom header not in upper contact');

 assert.ok(Math.abs(q.entrance_header_boundary.ceiling_area_delta_m2-delta)<1e-8,'Entrance upper area audit discrepancy');
 assert.equal(q.legacy_anchor_minus_current_floor_mm,m.entrance_zone.working_world_anchor_mm[2]-z);
 assert.equal(q.prior_entry_height_chain_mm,m.upper_entrance_recess.temporary_board.top_z_mm+m.upper_entrance_recess.temporary_board.top_to_ceiling_mm);
 const observation=db.survey.photo_surveys.find(q=>q.feature_id==='apartment-entrance-zone').floor.transition.level_observation;
 assert.equal(observation.id,'CORE-P61-Q01');
 assert.equal(q.physical_floor_level_difference_mm,observation.tile_minus_parquet_mm);
 assert.equal(room.geometry.ceiling.actual_height_mm,null);
 return {floor_z_mm:z,ceiling_z_mm:Z,area_m2:actual,recess_m2:extra,legacy_anchor_minus_current_floor_mm:q.legacy_anchor_minus_current_floor_mm,prior_chain_minus_working_height_mm:q.prior_chain_minus_working_height_mm,field_verified:false};
}
report.corridor_ceiling=verifyCorridorCeiling(db,view);
assert.deepEqual(verifyCorridorCeiling(reopened,reopenedView),report.corridor_ceiling);
const missingCorridorCeiling={working:{...view.working,surfaces:view.working.surfaces.filter(q=>q.entity_id!=='ceiling-room-3')}};
assert.throws(()=>verifyCorridorCeiling(db,missingCorridorCeiling),/Corridor ceiling absent/);
const missingLivingHeader={working:{...view.working,surfaces:view.working.surfaces.filter(q=>q.entity_id!=='living-entry-hall-upper-skin')}};
assert.throws(()=>verifyCorridorCeiling(db,missingLivingHeader),/Living corridor upper boundary surfaces missing/);
const missingEntryUpperReturn={working:{...view.working,surfaces:view.working.surfaces.filter(q=>q.entity_id!=='face-3438948')}};
assert.throws(()=>verifyCorridorCeiling(db,missingEntryUpperReturn),/Entrance upper return absent/);


// CORE-P61-Q01: independently read the active triangle vertices, not audit metadata.
// A threshold trim or recessed grout is not the top plane of either covering.
function verifyEntryFloorLevel(db,view){
 const obs=db.survey.photo_surveys.find(q=>q.feature_id==='apartment-entrance-zone').floor.transition.level_observation;
 const vertices=prefix=>view.working.surfaces.filter(q=>q.entity_id.startsWith(prefix)).flatMap(q=>q.pts.map(p=>p[2]));
 const tile=vertices('entrance-tile-floor-tile-'),wood=vertices('shared-wood-floor-3-');
 assert.ok(tile.length&&wood.length,'Entrance floor finish mesh absent');
 const min=a=>a.reduce((n,x)=>Math.min(n,x),Infinity),max=a=>a.reduce((n,x)=>Math.max(n,x),-Infinity);
 assert.ok(max(tile)-min(tile)<EPS&&max(wood)-min(wood)<EPS,'Entrance floor finish not planar');
 const delta=min(tile)-min(wood);
 assert.ok(Math.abs(delta-obs.tile_minus_parquet_mm)<EPS,'Entrance tile/parquet level conflict');
 return {observation_id:obs.id,tile_z_mm:min(tile),parquet_z_mm:min(wood),delta_mm:delta};
}

// F02: independently integrate the active horizontal floor surfaces over
// each working clear-passage strip. The frame envelope is provisional, not
// a surveyed threshold or proof of the concealed slab. Lower grout is
// coverage, but not a coplanar top-face collision.
function auditDoorwayFloorCoverage(db,view){
 const r=db.records,base=id=>({2:'floor-room-2',4:'working-face-0',5:'floor-room-5',9:'floor-room-9'}[id]??('face-'+r.rooms.find(q=>q.id===id).geometry.floor_id));
 const bases=new Set(r.rooms.map(q=>base(q.id))),transitionIds=new Set(r.doorway_floor_transitions.flatMap(q=>q.surface_ids));
 const dry=r.architecture.find(q=>q.id===base(4)).triangles[0][0][2],wet=dry-r.doorway_floor_policy.bathroom_drop_mm;
 const src=view.working.surfaces.filter(q=>(bases.has(q.entity_id)||transitionIds.has(q.entity_id)||q.kind==='finish'&&/^(shared-wood-floor-|entrance-tile-floor-|bathroom-photo-floor-|shower-floor-|kitchen-checkerboard-)/.test(q.entity_id))&&q.pts.every(p=>Math.abs(p[2]-q.pts[0][2])<EPS)&&q.pts[0][2]>=wet-1&&q.pts[0][2]<=dry+EPS);
 const polys=src.map((s,i)=>({id:String(i),rings:[s.pts.map(p=>p.slice(0,2))]}));
 return r.door_aperture_evidence.map(q=>{
  const ring=q.plan_cut?.ring,span=q.clear_passage?.span_mm,axis=q.axis;
  assert.ok(ring?.length&&span?.length===2,'Door floor coverage requires a working aperture '+q.entity_id);
  const [a,b]=span,lo=Math.min(...ring.map(p=>p[1-axis])),hi=Math.max(...ring.map(p=>p[1-axis])),p=(u,v)=>axis===0?[u,v]:[v,u];
  const rect={id:q.entity_id,rings:[[p(a,lo),p(b,lo),p(b,hi),p(a,hi)]]};
  const u=wallFloorUnionArea(rect,polys,[]),levels=new Map();
  for(const row of u.by_wall){
   const s=src[Number(row.wall_id)],z=s.pts[0][2];
   if(!levels.has(z))levels.set(z,[]);
   levels.get(z).push(polys[Number(row.wall_id)]);
  }
  const by_level=[...levels.entries()].sort((a,b)=>a[0]-b[0]).map(([z,p])=>{
   const v=wallFloorUnionArea(rect,p,[]);
   return {z_mm:z,coverage_mm2:v.raw_union_overlap_mm2,coplanar_overlap_mm2:v.multiple_wall_coverage_mm2};
  });
  const result={id:q.entity_id,working_strip_area_mm2:u.floor_area_mm2,covered_mm2:u.raw_union_overlap_mm2,uncovered_mm2:u.floor_area_mm2-u.raw_union_overlap_mm2,by_level,field_verified:false};
  assert.ok(Math.abs(result.uncovered_mm2)<1e-6,'Uncovered working door floor '+q.entity_id);
  if(q.entity_id==='kitchen-entry')assert.ok(by_level.every(q=>q.coplanar_overlap_mm2<1e-6),'Kitchen entrance coplanar finish overlap');
  if(q.entity_id==='bathroom-door-63')assert.ok(by_level.every(q=>q.coplanar_overlap_mm2<1e-6),'Bathroom entrance coplanar finish overlap');
  if(q.entity_id==='bathroom-door-63'){
   const step=view.working.surfaces.filter(s=>s.entity_id==='doorway-floor-bathroom-step').flatMap(s=>s.pts);
   assert.ok(step.length&&Math.abs(Math.max(...step.map(p=>p[2]))-Math.min(...step.map(p=>p[2]))-r.doorway_floor_policy.bathroom_drop_mm)<EPS,'Bathroom physical step height');
  }
  return result;
 });
}
report.doorway_floor_coverage=auditDoorwayFloorCoverage(db,view);
const reopenedFloorCoverage=auditDoorwayFloorCoverage(reopened,reopenedView);
for(const [i,row] of report.doorway_floor_coverage.entries()){
 const next=reopenedFloorCoverage[i];assert.equal(row.id,next.id);
 assert.ok(Math.abs(row.uncovered_mm2-next.uncovered_mm2)<1e-6,'Doorway coverage changes on reopen');
}
const missingLivingFinish={working:{...view.working,surfaces:view.working.surfaces.filter(s=>!s.entity_id.startsWith('shared-wood-floor-3-')||s.pts.every(p=>p[0]<4000))}};
assert.throws(()=>auditDoorwayFloorCoverage(db,missingLivingFinish),/Uncovered working door floor living-entry/);

report.corridor_entry_floor_level=verifyEntryFloorLevel(db,view);
assert.deepEqual(verifyEntryFloorLevel(reopened,reopenedView),report.corridor_entry_floor_level);
const raisedEntranceTile={working:{...view.working,surfaces:view.working.surfaces.map(q=>q.entity_id.startsWith('entrance-tile-floor-tile-')?{...q,pts:q.pts.map(p=>[p[0],p[1],p[2]+.8])}:q)}};
assert.throws(()=>verifyEntryFloorLevel(db,raisedEntranceTile),/Entrance tile\/parquet level conflict/);

// CORE-P61e: locate actual uncovered wall intervals at the upper room boundary.
// Lower sections of the ceiling outline are diagnostic, not room contours.
function inspectCorridorCeilingContacts(db,view){
 const r=db.records,a=r.corridor_ceiling_datum_audit,f=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===3).geometry.floor_id);
 const perimeter=ringEdges([{id:a.ceiling_id,rings:[a.perimeter_xy_mm,...f.rings.slice(1)]}]);
 const perimeter_mm=perimeter.reduce((n,e)=>n+length(e),0),Z=a.working_ceiling_world_z_mm;
 const slices=[view.working.architectural_plan.cut_height_mm,Z-100,Z-50,Z-.01].map(z=>{
  const edges=meshSection(view.working.surfaces,z).edges;
  const gaps=perimeter.flatMap(e=>coverage(e,edges).unmatched);
  const uncovered_mm=gaps.reduce((n,g)=>n+g.length_mm,0);
  assert.ok(uncovered_mm>=0&&uncovered_mm<=perimeter_mm+EPS,'Invalid corridor ceiling contact coverage');
  return {z_mm:z,uncovered_mm,matched_mm:perimeter_mm-uncovered_mm,gaps};
 });
 return {ceiling_id:a.ceiling_id,perimeter_mm,slices,field_verified:false};
}
report.corridor_ceiling_contacts=inspectCorridorCeilingContacts(db,view);
assert.deepEqual(inspectCorridorCeilingContacts(reopened,reopenedView),report.corridor_ceiling_contacts);


// CORE-P61f: compare actual emitted upper strips and existing derived
// elevations with their preserved physical source, not a copied height.
function verifyCorridorEntryUpperFaces(db,view){
 const r=db.records,a=r.corridor_ceiling_wall_contact_audit,Z=r.corridor_ceiling_datum_audit.working_ceiling_world_z_mm;
 const ids=["face-3435117","face-3435868","face-3435178","face-3435161","face-3435854","face-3439933","face-3439958","face-3436650","face-3438705","face-3438733","face-3436151","bedroom-entry-flush-right-return","bedroom-entry-flush-bath-return","face-3437265"];
 const vertices=id=>view.working.surfaces.filter(q=>q.entity_id===id).flatMap(q=>q.pts);
 const keys=pts=>[...new Set(pts.map(p=>p.join(',')))].sort();
 assert.deepEqual(a.contacts.map(q=>q.id),ids);
 for(const id of ids){
  const src=r.corridor_ceiling_wall_source[id],v=vertices(id);
  assert.ok(src?.length&&v.length,'Corridor entry upper face missing '+id);
  const sourceTop=Math.max(...src.flat().map(p=>p[2]));
  const expected=src.flat().map(p=>(id==='face-3437265'?p[2]===sourceTop:p[2]>Z-100&&p[2]<=Z)?[p[0],p[1],Z]:p);
  assert.deepEqual(keys(v),keys(expected),'Corridor entry upper face differs from common datum: '+id);
 }
 const specs=[['34',[ids[0],ids[1]],0],['75',[ids[0],ids[1]],0],['36',[ids[3]],0],['37',[ids[2]],1],['74',[ids[4]],1],...['205','206','292','300','294','115','116','229'].map(id=>[id,r.elevations.find(q=>q.id===id).geometry.faces.map(n=>'face-'+n),1])];
 const elevations=specs.map(([id,group,axis])=>{
  const v=group.flatMap(vertices),ext=k=>Math.max(...v.map(p=>p[k]))-Math.min(...v.map(p=>p[k])),g=r.elevations.find(q=>q.id===id).geometry;
  assert.ok(Math.abs(g.height-ext(2))<EPS&&Math.abs(g.width-ext(axis))<EPS,'Corridor elevation not derived from final mesh: '+id);
  return {id,height_mm:g.height,width_mm:g.width};
 });
 assert.equal(a.hidden_construction_verified,false);
 return {contacts:a.contacts,elevations};
}
report.corridor_entry_upper_faces=verifyCorridorEntryUpperFaces(db,view);
assert.deepEqual(verifyCorridorEntryUpperFaces(reopened,reopenedView),report.corridor_entry_upper_faces);
const loweredEntryUpperFace={working:{...view.working,surfaces:view.working.surfaces.map(q=>q.entity_id==='face-3435117'?{...q,pts:q.pts.map(p=>Math.abs(p[2]-db.records.corridor_ceiling_datum_audit.working_ceiling_world_z_mm)<EPS?[p[0],p[1],p[2]-2]:p)}:q)}};
assert.throws(()=>verifyCorridorEntryUpperFaces(db,loweredEntryUpperFace),/Corridor entry upper face differs/);

// CORE-P68: independently verify existing lintel, returns and cap.
function verifyEntranceUpperLintel(db,view){
 const r=db.records,d=r.corridor_ceiling_datum_audit,Z=d.working_ceiling_world_z_mm;
 const ids=['face-3439950','face-3438948','face-3439969','face-3439977'];
 const source=r.corridor_ceiling_wall_source,orig=source[ids[0]],oldZ=Math.max(...orig.flat().map(p=>p[2]));
 const keys=pts=>[...new Set(pts.map(p=>p.join(',')))].sort();
 for(const id of ids){
  const actual=view.working.surfaces.filter(q=>q.entity_id===id);
  assert.ok(actual.length===source[id].length,'Entrance lintel face count '+id);
  const expected=source[id].flat().map(p=>p[2]===oldZ?[p[0],p[1],Z]:p);
  assert.deepEqual(keys(actual.flatMap(q=>q.pts)),keys(expected),'Entrance lintel or aperture changed '+id);
 }
 const top=orig.flat().filter(p=>p[2]===oldZ),a=top.reduce((p,q)=>p[1]>q[1]?p:q).slice(0,2),b=top.reduce((p,q)=>p[1]<q[1]?p:q).slice(0,2);
 const edge={a,b},ceil=view.working.surfaces.filter(q=>q.entity_id===d.ceiling_id);
 assert.ok(ceil.length&&[a,b].every(p=>ceil.some(t=>t.pts.some(v=>dist(v,p)<EPS&&Math.abs(v[2]-Z)<EPS))),'Entrance ceiling lacks physical lintel nodes');
 const wall=meshSection(view.working.surfaces,Z-.01).edges.filter(q=>q.id===ids[0]);
 assert.ok(Math.abs(coverage(edge,wall).matched_mm-length(edge))<EPS,'Entrance upper lintel not in contact');
 const head=Math.min(...orig.flat().map(p=>p[2]));
 assert.equal(coverage(edge,meshSection(view.working.surfaces,head-.01).edges.filter(q=>q.id===ids[0])).matched_mm,0,'Entrance opening blocked');
 const signed=ring=>ring.reduce((n,p,i)=>n+cross(p,ring[(i+1)%ring.length]),0)/2;
 for(const [id,faceId,axis] of [['293',ids[0],1],['247',ids[1],0]]){
  const g=r.elevations.find(q=>q.id===id).geometry,ts=view.working.surfaces.filter(q=>q.entity_id===faceId).map(q=>q.pts),ps=ts.flat();
  assert.ok(Math.abs(g.width-(Math.max(...ps.map(p=>p[axis]))-Math.min(...ps.map(p=>p[axis]))))<EPS&&Math.abs(g.height-(Z-Math.min(...ps.map(p=>p[2]))))<EPS,'Entrance lintel elevation bounds');
  assert.ok(Math.abs(g.rings.flat().reduce((n,t)=>n+Math.abs(signed(t)),0)-ts.reduce((n,t)=>n+Math.abs(signed(t.map(p=>[p[axis],p[2]]))),0))<1e-5,'Entrance lintel elevation area');
  assert.equal(g.plane_offset,ps[0][axis===1?0:1]);
 }
 const join=d.entrance_header_boundary;
 assert.equal(join.field_verified,false);
 return {header_id:ids[0],length_mm:length(edge),opening_head_world_z_mm:head,old_top_world_z_mm:oldZ,new_top_world_z_mm:Z,unresolved_join_mm:join.unresolved_join_mm,ceiling_area_delta_m2:join.ceiling_area_delta_m2};
}
report.entrance_upper_lintel=verifyEntranceUpperLintel(db,view);
assert.deepEqual(verifyEntranceUpperLintel(reopened,reopenedView),report.entrance_upper_lintel);
const lowerLintel={working:{...view.working,surfaces:view.working.surfaces.map(q=>q.entity_id==='face-3439950'?{...q,pts:q.pts.map(p=>Math.abs(p[2]-db.records.corridor_ceiling_datum_audit.working_ceiling_world_z_mm)<EPS?[p[0],p[1],p[2]-2]:p)}:q)}};
assert.throws(()=>verifyEntranceUpperLintel(db,lowerLintel),/Entrance lintel or aperture changed/);

// CORE-P61g: independent projected area and aperture checks, not just bbox.
function verifyCorridorEastElevations(db,view){
 const r=db.records,ids=['205','206','292','300','294'];
 const signed=ring=>ring.reduce((n,p,i)=>{const q=ring[(i+1)%ring.length];return n+p[0]*q[1]-p[1]*q[0];},0)/2;
 const inside=(p,ring)=>ring.reduce((v,a,i)=>{const b=ring[(i+1)%ring.length];return (a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]?!v:v;},false);
 return ids.map(id=>{
  const g=r.elevations.find(q=>q.id===id).geometry,sourceIds=g.faces.map(n=>'face-'+n);
  const surfaces=view.working.surfaces.filter(q=>sourceIds.includes(q.entity_id));
  const project=p=>[p[1],p[2]],lo=Math.min(...surfaces.flatMap(q=>q.pts.map(p=>p[1])));
  const mesh=surfaces.reduce((n,q)=>n+Math.abs(signed(q.pts.map(project))),0);
  const rings=g.rings.flat(),outline=rings.reduce((n,q)=>n+Math.abs(signed(q)),0);
  assert.ok(Math.abs(mesh-outline)<1e-5,'Corridor east elevation area differs from emitted mesh '+id);
  if(id!=='294'){
   const header=surfaces.filter(q=>q.entity_id==='face-3439933'&&q.pts.every(p=>p[2]>=2047.070033-EPS));
   assert.ok(header.length,'Corridor east header missing');
   const pts=header.flatMap(q=>q.pts),mid=(Math.min(...pts.map(p=>p[1]))+Math.max(...pts.map(p=>p[1])))/2-lo;
   assert.ok(!rings.some(q=>inside([mid,1000],q))&&rings.some(q=>inside([mid,2300],q)),'Corridor east elevation door aperture lost '+id);
  }
  return {id,width_mm:g.width,height_mm:g.height,projected_area_mm2:outline};
 });
}
report.corridor_east_elevations=verifyCorridorEastElevations(db,view);
assert.deepEqual(verifyCorridorEastElevations(reopened,reopenedView),report.corridor_east_elevations);
const eastZ=db.records.corridor_ceiling_datum_audit.working_ceiling_world_z_mm;
const loweredEast={working:{...view.working,surfaces:view.working.surfaces.map(q=>q.entity_id==='face-3439933'?{...q,pts:q.pts.map(p=>Math.abs(p[2]-eastZ)<EPS?[p[0],p[1],p[2]-2]:p)}:q)}};
assert.throws(()=>verifyCorridorEntryUpperFaces(db,loweredEast),/Corridor entry upper face differs/);
assert.throws(()=>verifyCorridorEastElevations(db,loweredEast),/Corridor east elevation area differs/);

// CORE-P61h: verify west-facing wall projection and keep the opening head.
function verifyCorridorWestElevations(db,view){
 const r=db.records;
 const signed=ring=>ring.reduce((n,p,i)=>{const q=ring[(i+1)%ring.length];return n+p[0]*q[1]-p[1]*q[0];},0)/2;
 const inside=(p,ring)=>ring.reduce((v,a,i)=>{const b=ring[(i+1)%ring.length];return (a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]?!v:v;},false);
 return ['115','116','229'].map(id=>{
  const g=r.elevations.find(q=>q.id===id).geometry,sourceIds=g.faces.map(n=>'face-'+n);
  const surfaces=view.working.surfaces.filter(q=>sourceIds.includes(q.entity_id));
  const mesh=surfaces.reduce((n,q)=>n+Math.abs(signed(q.pts.map(p=>[p[1],p[2]]))),0);
  const rings=g.rings.flat(),outline=rings.reduce((n,q)=>n+Math.abs(signed(q)),0);
  assert.ok(Math.abs(mesh-outline)<1e-5,'Corridor west elevation area differs from emitted mesh '+id);
  if(id!=='229'){
   const header=surfaces.filter(q=>q.entity_id==='face-3436650'&&q.pts.every(p=>p[2]>=2119.318286-EPS));
   assert.ok(header.length,'Corridor west header missing');
   const pts=header.flatMap(q=>q.pts),maxY=Math.max(...surfaces.flatMap(q=>q.pts.map(p=>p[1]))),mid=maxY-(Math.min(...pts.map(p=>p[1]))+Math.max(...pts.map(p=>p[1])))/2;
   assert.ok(!rings.some(q=>inside([mid,1000],q))&&rings.some(q=>inside([mid,2300],q)),'Corridor west elevation opening lost '+id);
  }
  return {id,width_mm:g.width,height_mm:g.height,projected_area_mm2:outline};
 });
}
report.corridor_west_elevations=verifyCorridorWestElevations(db,view);
assert.deepEqual(verifyCorridorWestElevations(reopened,reopenedView),report.corridor_west_elevations);
const loweredWest={working:{...view.working,surfaces:view.working.surfaces.map(q=>q.entity_id==='face-3436650'?{...q,pts:q.pts.map(p=>Math.abs(p[2]-eastZ)<EPS?[p[0],p[1],p[2]-2]:p)}:q)}};
assert.throws(()=>verifyCorridorEntryUpperFaces(db,loweredWest),/Corridor entry upper face differs/);
assert.throws(()=>verifyCorridorWestElevations(db,loweredWest),/Corridor west elevation area differs/);

// CORE-P61i: independent emitted projection area and opening check.
function verifyOfficeHeaderElevation(db,view){
 const r=db.records,ids=['232','238','245','246'],suppressed=['face-3438863','face-3438929','face-3438935'];
 const signed=ring=>ring.reduce((n,p,i)=>{const q=ring[(i+1)%ring.length];return n+p[0]*q[1]-p[1]*q[0];},0)/2;
 const contains=(p,ring)=>ring.reduce((v,a,i)=>{const b=ring[(i+1)%ring.length];return (a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]?!v:v;},false);
 const active=view.working.surfaces;
 assert.ok(!active.some(q=>suppressed.includes(q.entity_id)),'Office suppressed archive face emitted');
 const wallIds=['face-3438733','office-corridor-retained-skin-left','office-corridor-retained-skin-right'];
 const wall=active.filter(q=>wallIds.includes(q.entity_id)),p=wall.flatMap(q=>q.pts),lo=Math.min(...p.map(p=>p[0])),hi=Math.max(...p.map(p=>p[0]));
 const z0=Math.min(...p.map(p=>p[2])),z1=Math.max(...p.map(p=>p[2]));
 const Z=r.corridor_ceiling_datum_audit.working_ceiling_world_z_mm;
 assert.ok(Math.abs(z1-Z)<EPS,'Office header upper contact missing');
 const opening=r.door_aperture_evidence.find(q=>q.entity_id==='office-detail-door'),xs=opening.plan_cut.ring.map(p=>p[0]),mid=(Math.min(...xs)+Math.max(...xs))/2-lo;
 return ids.map(id=>{
  const g=r.elevations.find(q=>q.id===id).geometry,groups=g.active_source_groups;
  assert.deepEqual(groups[0].ids,wallIds);
  assert.deepEqual(groups.map(q=>q.kind),['wall','jamb-left','jamb-right','trim-room-left','trim-room-right','trim-room-head']);
  assert.ok(Math.abs(g.width-(hi-lo))<EPS&&Math.abs(g.height-(z1-z0))<EPS,'Office elevation envelope mismatch');
  assert.ok(Math.abs(g.plane_offset-p[0][1])<EPS,'Office elevation plane mismatch');
  const areas=groups.map((q,i)=>{
   const meshes=active.filter(f=>q.ids.includes(f.entity_id));assert.ok(meshes.length&&!q.ids.some(id=>suppressed.includes(id)),'Office elevation active mesh missing');
   const y=Math.min(...meshes.flatMap(f=>f.pts.map(p=>p[1]))),front=meshes.filter(f=>f.pts.every(p=>Math.abs(p[1]-y)<EPS));
   const emitted=front.reduce((a,f)=>a+Math.abs(signed(f.pts.map(p=>[p[0]-lo,p[2]]))),0);
   const outline=g.rings[i].reduce((a,ring)=>a+Math.abs(signed(ring)),0);
   assert.ok(Math.abs(emitted-outline)<1e-5,'Office elevation projected area mismatch '+id+' '+q.kind);
   assert.ok(!g.rings[i].some(ring=>contains([mid,1000],ring)),'Office elevation blocks door opening '+id);
   return outline;
  });
  assert.ok(g.rings[0].some(ring=>contains([mid,2300],ring)),'Office elevation header absent');
  return {id,width_mm:g.width,height_mm:g.height,projected_component_areas_mm2:areas};
 });
}
report.office_header_elevation=verifyOfficeHeaderElevation(db,view);
assert.deepEqual(verifyOfficeHeaderElevation(reopened,reopenedView),report.office_header_elevation);
const loweredOffice={working:{...view.working,surfaces:view.working.surfaces.map(q=>q.entity_id==='face-3438733'?{...q,pts:q.pts.map(p=>Math.abs(p[2]-eastZ)<EPS?[p[0],p[1],p[2]-2]:p)}:q)}};
assert.throws(()=>verifyOfficeHeaderElevation(db,loweredOffice),/Office header upper contact missing/);

// CORE-P61j: compare each active projected layer with emitted triangles.
function verifyBedroomHallReturnElevations(db,view){
 const r=db.records,active=view.working.surfaces;
 const specs=[
  {ids:['22','93','96'],axis:0,groups:[['face-3436151','bedroom-entry-flush-right-return'],['face-3434834']]},
  {ids:['113','210','211'],axis:1,groups:[['bedroom-entry-flush-bath-return'],['face-3438292','face-3438299']]}
 ];
 const signed=ring=>ring.reduce((n,p,i)=>{const q=ring[(i+1)%ring.length];return n+p[0]*q[1]-p[1]*q[0];},0)/2;
 const contains=(p,ring)=>ring.reduce((v,a,i)=>{const b=ring[(i+1)%ring.length];return (a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]?!v:v;},false);
 assert.ok(!active.some(q=>['face-3436119','face-3436594'].includes(q.entity_id)),'Bedroom hall suppressed archive face emitted');
 const Z=r.corridor_ceiling_datum_audit.working_ceiling_world_z_mm;
 return specs.flatMap(s=>{
  const groups=s.groups.map(ids=>active.filter(q=>ids.includes(q.entity_id)));
  const pts=groups.flat().flatMap(q=>q.pts),hi=Math.max(...pts.map(p=>p[s.axis])),lo=Math.min(...pts.map(p=>p[s.axis]));
  const z0=Math.min(...pts.map(p=>p[2])),z1=Math.max(...pts.map(p=>p[2]));
  assert.ok(Math.abs(z1-Z)<EPS,'Bedroom hall upper contact missing');
  return s.ids.map(id=>{
   const g=r.elevations.find(q=>q.id===id).geometry;
   assert.deepEqual(g.active_source_groups.map(q=>q.ids),s.groups);
   assert.ok(Math.abs(g.width-(hi-lo))<EPS&&Math.abs(g.height-(z1-z0))<EPS,'Bedroom hall elevation extent '+id);
   const areas=groups.map((surfaces,i)=>{
    const p=surfaces.flatMap(q=>q.pts),axis=1-s.axis,planes=[Math.min(...p.map(p=>p[axis])),Math.max(...p.map(p=>p[axis]))];
    assert.deepEqual(g.active_source_groups[i].world_plane_range_mm,planes);
    const mesh=surfaces.reduce((n,q)=>n+Math.abs(signed(q.pts.map(p=>[hi-p[s.axis],p[2]]))),0);
    const outline=g.rings[i].reduce((n,q)=>n+Math.abs(signed(q)),0);
    assert.ok(Math.abs(mesh-outline)<1e-5,'Bedroom hall projected area mismatch '+id);
    return outline;
   });
   if(s.axis===0){
    const header=active.filter(q=>q.entity_id==='face-3436151').flatMap(q=>q.pts),mid=hi-(Math.min(...header.map(p=>p[0]))+Math.max(...header.map(p=>p[0])))/2;
    assert.ok(!g.rings.flat().some(q=>contains([mid,1000],q))&&g.rings[0].some(q=>contains([mid,2300],q)),'Bedroom hall opening lost '+id);
   }
   return {id,width_mm:g.width,height_mm:g.height,projected_component_areas_mm2:areas};
  });
 });
}
report.bedroom_hall_return_elevations=verifyBedroomHallReturnElevations(db,view);
assert.deepEqual(verifyBedroomHallReturnElevations(reopened,reopenedView),report.bedroom_hall_return_elevations);
const loweredBedroomHall={working:{...view.working,surfaces:view.working.surfaces.map(q=>q.entity_id==='bedroom-entry-flush-bath-return'?{...q,pts:q.pts.map(p=>Math.abs(p[2]-eastZ)<EPS?[p[0],p[1],p[2]-2]:p)}:q)}};
assert.throws(()=>verifyBedroomHallReturnElevations(db,loweredBedroomHall),/Bedroom hall upper contact missing/);

// CORE-P61k: the source opening head and its upper strip must not collapse.
function verifyCorridorFarElevation(db,view){
 const r=db.records,ids=['face-3437265','face-3438210'],surfaces=view.working.surfaces.filter(q=>ids.includes(q.entity_id));
 const header=surfaces.filter(q=>q.entity_id===ids[0]),pts=surfaces.flatMap(q=>q.pts),hi=Math.max(...pts.map(p=>p[0])),lo=Math.min(...pts.map(p=>p[0]));
 const Z=r.corridor_ceiling_datum_audit.working_ceiling_world_z_mm,src=r.corridor_ceiling_wall_source[ids[0]],srcTop=Math.max(...src.flat().map(p=>p[2]));
 const sourceStrip=src.filter(t=>t.every(p=>p[2]>srcTop-2)),bottom=Math.min(...sourceStrip.flat().map(p=>p[2]));
 const sx=sourceStrip.flat().map(p=>p[0]),mid=hi-(Math.min(...sx)+Math.max(...sx))/2;
 const signed=ring=>ring.reduce((n,p,i)=>{const q=ring[(i+1)%ring.length];return n+p[0]*q[1]-p[1]*q[0];},0)/2;
 const contains=(p,ring)=>ring.reduce((v,a,i)=>{const b=ring[(i+1)%ring.length];return (a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]?!v:v;},false);
 const activeStrip=header.filter(q=>q.pts.every(p=>p[2]>=bottom-EPS));
 assert.ok(activeStrip.length===sourceStrip.length&&activeStrip.every(q=>Math.abs(signed(q.pts.map(p=>[p[0],p[2]])))>EPS),'Corridor far upper strip collapsed');
 assert.ok(Math.abs(Math.min(...activeStrip.flatMap(q=>q.pts.map(p=>p[2])))-bottom)<EPS&&Math.abs(Math.max(...activeStrip.flatMap(q=>q.pts.map(p=>p[2])))-Z)<EPS,'Corridor far aperture head changed');
 return ['150','202'].map(id=>{
  const g=r.elevations.find(q=>q.id===id).geometry,rings=g.rings.flat();
  assert.deepEqual(g.active_source_ids,ids);
  assert.ok(Math.abs(g.width-(hi-lo))<EPS&&Math.abs(g.height-(Z-Math.min(...pts.map(p=>p[2]))))<EPS,'Corridor far elevation extent');
  const mesh=surfaces.reduce((n,q)=>n+Math.abs(signed(q.pts.map(p=>[hi-p[0],p[2]]))),0),outline=rings.reduce((n,q)=>n+Math.abs(signed(q)),0);
  assert.ok(Math.abs(mesh-outline)<1e-5,'Corridor far elevation projected area');
  assert.ok(!rings.some(q=>contains([mid,bottom-10],q))&&rings.some(q=>contains([mid,(bottom+Z)/2],q)),'Corridor far aperture lost');
  return {id,width_mm:g.width,height_mm:g.height,opening_head_world_z_mm:bottom,upper_strip_height_mm:Z-bottom,projected_area_mm2:outline};
 });
}
report.corridor_far_elevations=verifyCorridorFarElevation(db,view);
assert.deepEqual(verifyCorridorFarElevation(reopened,reopenedView),report.corridor_far_elevations);
const collapsedFar={working:{...view.working,surfaces:view.working.surfaces.map(q=>q.entity_id==='face-3437265'?{...q,pts:q.pts.map(p=>p[2]>eastZ-100?[p[0],p[1],eastZ]:p)}:q)}};
assert.throws(()=>verifyCorridorFarElevation(db,collapsedFar),/Corridor far upper strip collapsed/);

// CORE-P69: independently obtain the bath upper boundary from slices
// of the actual structural triangles. Retain the small unsupported join.
function bathUpperBoundary(db,view){
 const r=db.records,room=r.rooms.find(q=>q.id===2),f=r.floors.find(q=>q.id===room.geometry.floor_id),ring=f.rings[0].map(p=>p.slice()),Z=room.geometry.ceiling.world_z_mm;
 const a=r.bathroom_ceiling_boundary_audit;
 assert.ok(a?.perimeter_xy_mm?.length>=3,'Bathroom upper boundary audit missing');
 assert.equal(a.field_verified,false);
 const edges=meshSection(view.working.surfaces,Z).edges;
 const h=edges.filter(q=>q.id==='face-3436821').flatMap(q=>[q.a,q.b]);
 if(!h.length){assert.equal(a.status,'unresolved_source_section');return ring;}
 const lo=h.reduce((p,q)=>p[1]<q[1]?p:q),hi=h.reduce((p,q)=>p[1]>q[1]?p:q),X=lo[0];
 const get=(id,x)=>{
  const candidates=edges.filter(q=>q.id===id&&x>=Math.min(q.a[0],q.b[0])-EPS&&x<=Math.max(q.a[0],q.b[0])+EPS&&Math.abs(q.a[0]-q.b[0])>EPS);
  return candidates.map(q=>[x,q.a[1]+(q.b[1]-q.a[1])*(x-q.a[0])/(q.b[0]-q.a[0])])[0];
 };
 const from=get('face-3436946',ring[2][0]),p=get('face-3436946',X),right=get('face-3436583',ring[3][0]);
 assert.ok(from&&p&&right&&dist(from,ring[2])<EPS&&dist(right,ring[3])<EPS,'Bathroom upper source return missing');
 assert.ok(Math.abs(hi[0]-X)<EPS&&coverage({a:lo,b:hi},edges.filter(q=>q.id==='face-3436821')).matched_mm>=dist(lo,hi)-EPS,'Bathroom lintel upper source discontinuity');
 const closed=dist(ring[0],ring.at(-1))<EPS;if(closed)ring.pop();
 ring.splice(3,0,p,...(dist(p,lo)<EPS?[]:[lo]),hi);
 assert.equal(a.status,'derived_from_existing_upper_faces_unverified_join');
 assert.ok(ring.length===a.perimeter_xy_mm.length&&ring.every((p,i)=>dist(p,a.perimeter_xy_mm[i])<EPS),'Bathroom upper contour does not follow lintel');
 assert.ok(Math.abs(a.unresolved_join_mm-dist(p,lo))<EPS,'Bathroom join residual hidden');
 return ring;
}
const bathroomBoundary=bathUpperBoundary(db,view);
// Both physical ends of the lintel must meet the existing return meshes.
function verifyBathLintelJoin(db,view){
 const r=db.records,a=r.bathroom_ceiling_boundary_audit;
 assert.equal(a.lintel_join_derived,true);
 assert.ok(a.unresolved_join_mm<EPS,'Bathroom lintel ceiling junction not closed');
 const f=view.working.surfaces.filter(q=>q.entity_id==='face-3436821'),pts=f.flatMap(q=>q.pts),z=pts.map(q=>q[2]);
 const lower=Math.min(...z),upper=Math.max(...z);
 for(const level of [lower,(lower+upper)/2,upper]){
  const edges=meshSection(view.working.surfaces,level).edges;
  const h=edges.filter(q=>q.id==='face-3436821').flatMap(q=>[q.a,q.b]);
  assert.ok(h.length,'Missing lintel section');
  const lo=h.reduce((p,q)=>p[1]<q[1]?p:q),hi=h.reduce((p,q)=>p[1]>q[1]?p:q);
  for(const [point,id] of [[lo,'face-3436946'],[hi,'face-3436583']]){
   const candidates=edges.filter(q=>q.id===id);
   assert.ok(candidates.some(e=>pointSegment(point,e)<EPS),'Lintel does not intersect return '+id);
  }
 }
 const el=r.elevations.find(q=>q.id==='128'),width=Math.max(...pts.map(q=>q[1]))-Math.min(...pts.map(q=>q[1]));
 assert.ok(Math.abs(el.geometry.width-width)<EPS,'Lintel elevation width not derived from mesh');
}
verifyBathLintelJoin(db,view);
verifyBathLintelJoin(reopened,reopenedView);

// CORE-P81: the horizontal cap must share its three supported boundaries
// with actual active vertical surfaces, not just the audit metadata.
function verifyBathLintelCap(view){
 const surfaces=view.working.surfaces,cap=surfaces.filter(q=>q.entity_id==='face-3436827');
 assert.equal(cap.length,2,'Bathroom lintel cap must retain two triangles');
 const pts=cap.flatMap(q=>q.pts),z=pts[0][2],X=Math.min(...pts.map(q=>q[0])),U=Math.max(...pts.map(q=>q[0]));
 assert.ok(pts.every(q=>Math.abs(q[2]-z)<EPS),'Bathroom lintel cap is not horizontal');
 const corners=x=>pts.filter(p=>Math.abs(p[0]-x)<EPS).sort((a,b)=>a[1]-b[1]);
 const a=corners(X)[0],b=corners(U)[0],c=corners(U).at(-1),d=corners(X).at(-1);
 assert.ok(U>X&&d[1]>a[1]&&c[1]>b[1],'Bathroom lintel cap degenerate');
 const edges=meshSection(surfaces,z).edges;
 for(const [p,q,ids] of [[a,d,['face-3436821']],[a,b,['face-3436946']],[d,c,['face-3436583','face-3436618']]]){
  const edge={a:p.slice(0,2),b:q.slice(0,2)},source=edges.filter(e=>ids.includes(e.id));
  assert.ok(Math.abs(coverage(edge,source,EPS).matched_mm-length(edge))<EPS,'Bathroom lintel cap has unsupported edge '+ids.join('/'));
 }
}
verifyBathLintelCap(view);
verifyBathLintelCap(reopenedView);
const capYs=view.working.surfaces.filter(q=>q.entity_id==='face-3436827').flatMap(q=>q.pts.map(p=>p[1])),capMid=(Math.min(...capYs)+Math.max(...capYs))/2;
const brokenCap={working:{...view.working,surfaces:view.working.surfaces.map(q=>q.entity_id==='face-3436827'?{...q,pts:q.pts.map(p=>p[1]<capMid?[p[0],p[1]+.5,p[2]]:p)}:q)}};
assert.throws(()=>verifyBathLintelCap(brokenCap),/Bathroom lintel cap has unsupported edge/);

assert.deepEqual(bathUpperBoundary(reopened,reopenedView),bathroomBoundary);
const bathroomRow=db.records.rooms.find(q=>q.id===2),bathZ=bathroomRow.geometry.ceiling.world_z_mm;
const bathActive=view.working.surfaces.filter(q=>q.entity_id==='bathroom-derived-ceiling');
assert.ok(bathActive.length&&bathActive.every(q=>q.pts.every(p=>Math.abs(p[2]-bathZ)<EPS)));
const bathOldRing=db.records.floors.find(q=>q.id===bathroomRow.geometry.floor_id).rings[0];
const areaXY=ring=>Math.abs(ring.reduce((n,p,i)=>n+cross(p,ring[(i+1)%ring.length]),0))/2;
assert.ok(Math.abs(areaXY(bathroomBoundary)-areaXY(bathOldRing)-db.records.bathroom_ceiling_boundary_audit.ceiling_area_delta_m2*1e6)<1e-5,'Bathroom ceiling delta differs from source geometry');
const mutatedBath=JSON.parse(read('apartment-db.json')),mutatedBathView={};
mutatedBath.records.rooms.find(q=>q.id===2).ceiling_actual_mm=2480;
win.HomeTwinWorking.openDatabase(mutatedBathView,mutatedBath);
assert.equal(mutatedBath.records.rooms.find(q=>q.id===2).geometry.ceiling.height_mm,2480);
assert.ok(bathUpperBoundary(mutatedBath,mutatedBathView).length===bathroomBoundary.length,'Measured lowered ceiling fails to follow same physical section');
report.bathroom_upper_boundary={perimeter_xy_mm:bathroomBoundary,area_delta_m2:db.records.bathroom_ceiling_boundary_audit.ceiling_area_delta_m2,unresolved_join_mm:db.records.bathroom_ceiling_boundary_audit.unresolved_join_mm,field_verified:false};

// CORE-P63: equal summed areas are not evidence of equal footprints.
// Compare polygon union against the intended physical boundary, including
// real openings and the explicitly modelled upper/lower recess differences.
function verifyRoomFootprintCoverage(db,view){
 const r=db.records,active=view.working.surfaces,eps=1e-4; // mm² numerical integration tolerance
 const triArea=t=>Math.abs(cross(sub(t[1],t[0]),sub(t[2],t[0])))/2;
 const ringArea=ring=>Math.abs(ring.reduce((n,p,i)=>n+cross(p,ring[(i+1)%ring.length]),0))/2;
 const check=(id,rings,triangles)=>{
  assert.ok(triangles.length,'Missing footprint mesh '+id);
  const ts=triangles.map(t=>t.map(p=>p.slice(0,2)));
  const u=wallFloorUnionArea({id,rings},ts.map((t,i)=>({id:i,rings:[t]})),[]);
  const sum=ts.reduce((n,t)=>n+triArea(t),0),missing=Math.max(0,u.floor_area_mm2-u.raw_union_overlap_mm2),excess=Math.max(0,sum-u.raw_union_overlap_mm2);
  assert.ok(missing<eps&&excess<eps&&u.multiple_wall_coverage_mm2<eps,'Footprint mismatch '+id+': '+JSON.stringify({missing,excess,duplicate:u.multiple_wall_coverage_mm2}));
  return {id,reference_mm2:u.floor_area_mm2,missing_mm2:missing,excess_or_duplicate_mm2:excess,duplicate_inside_mm2:u.multiple_wall_coverage_mm2};
 };
 const clipEast=(ring,x)=>{
  const out=[];for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%ring.length],A=a[0]>=x,B=b[0]>=x;
   if(A)out.push(a);if(A!==B)out.push([x,a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])]);
  }
  return out;
 };
 return r.rooms.map(room=>{
  const f=r.floors.find(q=>q.id===room.geometry.floor_id);
  const base=r.architecture.find(q=>q.id==='floor-room-'+room.id)||r.architecture.find(q=>q.id==='face-'+f.id)||(room.id===4?r.architecture.find(q=>q.id==='working-face-0'&&q.kind==='floor'):null);
  assert.ok(base,'No structural floor for room '+room.id);
  const floor=check(base.id,f.rings,base.triangles);
  const c=r.architecture.find(q=>q.kind==='ceiling'&&q.room_id===room.id&&!q.render_suppressed_by);
  if(!c)return {room_id:room.id,floor,ceiling:null};
  let rings=f.rings.map(q=>q.map(p=>p.slice()));
  if(room.id===2)rings[0]=bathUpperBoundary(db,view);
  if(room.id===3)rings[0]=r.corridor_ceiling_datum_audit.perimeter_xy_mm;
  if(room.id===6){
   const west=r.architecture.find(q=>q.id==='face-3437686'),x=west.triangles[0][0][0];
   assert.ok(west.triangles.every(t=>t.every(p=>Math.abs(p[0]-x)<EPS)),'Shower west datum is not planar');
   rings=rings.map(q=>clipEast(q,x)).filter(q=>q.length>=3&&ringArea(q)>EPS);
  }
  for(const o of c.openings||[]){
   assert.ok(o.ring_mm?.length>=3,'Missing canonical ceiling aperture ring '+o.id);
   assert.ok(Math.abs(ringArea(o.ring_mm)-o.area_mm2)<eps,'Aperture area differs from ring '+o.id);
   rings.push(o.ring_mm.map(p=>p.slice(0,2)));
  }
  const ceiling=check(c.id,rings,active.filter(q=>q.entity_id===c.id).map(q=>q.pts));
  return {room_id:room.id,floor,ceiling};
 });
}
report.room_footprint_coverage=verifyRoomFootprintCoverage(db,view);
assert.deepEqual(verifyRoomFootprintCoverage(reopened,reopenedView),report.room_footprint_coverage);
// Translations conserve area but must not pass geometric equivalence.
const shiftedFootprint={...db,records:{...db.records,architecture:db.records.architecture.map(q=>q.id==='working-face-0'?{...q,triangles:q.triangles.map(t=>t.map(p=>[p[0]+1,p[1],p[2]]))}:q)}};
assert.throws(()=>verifyRoomFootprintCoverage(shiftedFootprint,view),/Footprint mismatch working-face-0/);
const shiftedBathCeiling={working:{...view.working,surfaces:view.working.surfaces.map(q=>q.entity_id==='bathroom-derived-ceiling'?{...q,pts:q.pts.map(p=>[p[0]+1,p[1],p[2]])}:q)}};
assert.throws(()=>verifyRoomFootprintCoverage(db,shiftedBathCeiling),/Footprint mismatch bathroom-derived-ceiling/);
const shiftedCeiling={working:{...view.working,surfaces:view.working.surfaces.map(q=>q.entity_id==='ceiling-room-5'?{...q,pts:q.pts.map(p=>[p[0]+1,p[1],p[2]])}:q)}};
assert.throws(()=>verifyRoomFootprintCoverage(db,shiftedCeiling),/Footprint mismatch ceiling-room-5/);
const missingOpeningRing={...db,records:{...db.records,architecture:db.records.architecture.map(q=>q.id==='ceiling-room-5'?{...q,openings:q.openings.map(({ring_mm,...o})=>o)}:q)}};
assert.throws(()=>verifyRoomFootprintCoverage(missingOpeningRing,view),/Missing canonical ceiling aperture ring/);

// CORE-P64: the visible parquet is a partition of the structural floor.
// Include lower tile grout and raised threshold as real separate levels in
// corridor coverage; do not treat their intentional vertical overlap as a
// coplanar collision. All active same-level cells must remain disjoint.
function verifyActiveWoodFloorCoverage(db,view){
 const r=db.records,eps=1e-4;
 const finish=r.floor_finishes.find(q=>q.id==='apartment-shared-wood-floor');
 assert.ok(finish?.room_ids?.length,'Missing shared wood finish scope');
 return r.rooms.filter(room=>finish.room_ids.includes(room.id)).map(room=>{
  const f=r.floors.find(q=>q.id===room.geometry.floor_id);
  const surfaces=view.working.surfaces.filter(q=>q.kind==='finish'&&(q.entity_id.startsWith('shared-wood-floor-'+room.id+'-')||(room.id===3&&q.entity_id.startsWith('entrance-tile-floor-'))));
  assert.ok(surfaces.length&&surfaces.every(q=>q.pts.every(p=>Math.abs(p[2]-q.pts[0][2])<EPS)),'Nonplanar or missing active finish '+room.id);
  const calc=ss=>wallFloorUnionArea(f,ss.map((q,i)=>({id:i,rings:[q.pts.map(p=>p.slice(0,2))]})),[]);
  const u=calc(surfaces),missing=u.floor_area_mm2-u.raw_union_overlap_mm2;
  assert.ok(Math.abs(missing)<eps,'Active floor finish gap room '+room.id+': '+missing);
  const levels=[...new Set(surfaces.map(q=>q.pts[0][2]))].sort((a,b)=>a-b).map(z=>{
   const v=calc(surfaces.filter(q=>q.pts[0][2]===z));
   assert.ok(v.multiple_wall_coverage_mm2<eps,'Active coplanar finish overlap room '+room.id);
   return {z_mm:z,coverage_mm2:v.raw_union_overlap_mm2,coplanar_overlap_mm2:v.multiple_wall_coverage_mm2};
  });
  return {room_id:room.id,triangle_count:surfaces.length,missing_mm2:missing,levels};
 });
}
report.active_wood_floor_coverage=verifyActiveWoodFloorCoverage(db,view);
const reopenedWoodCoverage=verifyActiveWoodFloorCoverage(reopened,reopenedView);
for(const [i,row] of report.active_wood_floor_coverage.entries()){
 const next=reopenedWoodCoverage[i];assert.equal(row.room_id,next.room_id);assert.equal(row.triangle_count,next.triangle_count);
 assert.ok(Math.abs(row.missing_mm2-next.missing_mm2)<1e-4,'Active wood coverage changes on reopen');
}
// F01 retriangulates thin fragments into neighboring same-material cells.
// Remove the smallest *actual* positive-area joint cell, rather than relying
// on an obsolete size range which now selects no triangles.
const jointArea=q=>Math.abs(cross(sub(q.pts[1],q.pts[0]),sub(q.pts[2],q.pts[0])))/2;
const jointCell=view.working.surfaces.filter(q=>q.entity_id==='shared-wood-floor-3-joints'&&jointArea(q)>1e-4).reduce((a,b)=>a==null||jointArea(b)<jointArea(a)?b:a,null);
assert.ok(jointCell,'Negative coverage fixture needs a real active corridor joint cell');
const droppedWoodCells={working:{...view.working,surfaces:view.working.surfaces.filter(q=>q!==jointCell)}};
assert.equal(droppedWoodCells.working.surfaces.length,view.working.surfaces.length-1,'Negative fixture must remove one active cell');
assert.throws(()=>verifyActiveWoodFloorCoverage(db,droppedWoodCells),/Active floor finish gap room 3/);

// CORE-P65: include the four rooms outside the shared parquet scope.
// Bathroom tile relief has a lower continuous base; kitchen entry and
// balcony sill are separate doorway entities, not part of clear floor.
function verifyRemainingActiveFloorCoverage(db,view){
 const r=db.records,eps=1e-4;
 const select={
  2:q=>q.entity_id==='floor-room-2'||q.entity_id.startsWith('bathroom-photo-floor-'),
  6:q=>q.entity_id==='face-3439688',
  7:q=>q.entity_id.startsWith('kitchen-checkerboard-')&&!q.entity_id.includes('-entry-')&&!q.entity_id.includes('-balcony-sill-'),
  8:q=>q.entity_id==='face-3439549'
 };
 return r.rooms.filter(room=>select[room.id]).map(room=>{
  const f=r.floors.find(q=>q.id===room.geometry.floor_id);
  const surfaces=view.working.surfaces.filter(select[room.id]);
  assert.ok(surfaces.length&&surfaces.every(q=>q.pts.every(p=>Math.abs(p[2]-q.pts[0][2])<EPS)),'Nonplanar or missing remaining floor '+room.id);
  const calc=ss=>wallFloorUnionArea(f,ss.map((q,i)=>({id:i,rings:[q.pts.map(p=>p.slice(0,2))]})),[]);
  const u=calc(surfaces),missing=u.floor_area_mm2-u.raw_union_overlap_mm2;
  assert.ok(Math.abs(missing)<eps,'Active remaining floor gap room '+room.id+': '+missing);
  const levels=[...new Set(surfaces.map(q=>q.pts[0][2]))].sort((a,b)=>a-b).map(z=>{
   const v=calc(surfaces.filter(q=>q.pts[0][2]===z));
   assert.ok(v.multiple_wall_coverage_mm2<eps,'Active remaining floor overlap room '+room.id);
   return {z_mm:z,coverage_mm2:v.raw_union_overlap_mm2,coplanar_overlap_mm2:v.multiple_wall_coverage_mm2};
  });
  return {room_id:room.id,triangle_count:surfaces.length,missing_mm2:missing,levels};
 });
}
report.remaining_active_floor_coverage=verifyRemainingActiveFloorCoverage(db,view);
const reopenedRemainingCoverage=verifyRemainingActiveFloorCoverage(reopened,reopenedView);
for(const [i,row] of report.remaining_active_floor_coverage.entries()){
 const next=reopenedRemainingCoverage[i];assert.equal(row.room_id,next.room_id);assert.equal(row.triangle_count,next.triangle_count);
 assert.ok(Math.abs(row.missing_mm2-next.missing_mm2)<1e-4,'Active remaining floor coverage changes on reopen');
}
const missingKitchenFinish={working:{...view.working,surfaces:view.working.surfaces.filter(q=>q.entity_id!=='kitchen-checkerboard-black')}};
assert.throws(()=>verifyRemainingActiveFloorCoverage(db,missingKitchenFinish),/Active remaining floor gap room 7/);
assert.deepEqual([...report.active_wood_floor_coverage,...report.remaining_active_floor_coverage].map(q=>q.room_id).sort((a,b)=>a-b),db.records.rooms.map(q=>q.id).sort((a,b)=>a-b),'Incomplete active floor coverage scope');

// CORE-P67 / C07: use the same independently validated physical ceiling
// outlines, not the floor perimeter blindly (upper hall recess, shower reveal).
// Keep structural contact, intentional full-height openings and nearby offset
// candidate faces separate. A missing line is not proof of missing masonry.
function inspectApartmentUpperContacts(db,view){
 const r=db.records,active=view.working.surfaces;
 const ward=r.rooms.find(q=>q.id===9),m=ward.measurement,[wx,wy,wz]=ward.working.anchor;
 const passage=m.opening_to_ceiling===true&&m.opening_height_mm===ward.working.height_mm?
  {a:[wx,wy+m.door_wall_to_opening_mm],b:[wx,wy+m.door_wall_to_opening_mm+m.opening_width_mm],z:wz+m.opening_height_mm,id:'wardrobe-full-height-passage'}:null;
 const clipEast=(ring,x)=>{
  const out=[];for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],A=a[0]>=x,B=b[0]>=x;
   if(A)out.push(a);if(A!==B)out.push([x,a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])]);}
  return out;
 };
 const ringArea=ring=>Math.abs(ring.reduce((n,p,i)=>n+cross(p,ring[(i+1)%ring.length]),0))/2;
 return r.rooms.map(room=>{
  const c=r.architecture.find(q=>q.kind==='ceiling'&&q.room_id===room.id&&!q.render_suppressed_by);
  if(!c)return {room_id:room.id,ceiling_id:null,status:'no_active_ceiling',field_verified:false};
  const f=r.floors.find(q=>q.id===room.geometry.floor_id);
  let rings=f.rings.map(q=>q.map(p=>p.slice()));
  if(room.id===2)rings[0]=bathUpperBoundary(db,view);
  if(room.id===3)rings[0]=r.corridor_ceiling_datum_audit.perimeter_xy_mm;
  if(room.id===6){
   const west=r.architecture.find(q=>q.id==='face-3437686'),x=west.triangles[0][0][0];
   rings=rings.map(q=>clipEast(q,x)).filter(q=>q.length>=3&&ringArea(q)>EPS);
  }
  // Internal luminaire/power cutouts are not room wall junctions; their
  // separate canonical rings are already checked by room_footprint_coverage.
  const ceiling=active.filter(q=>q.entity_id===c.id);
  assert.ok(ceiling.length,'Missing active room ceiling '+room.id);
  const Z=ceiling[0].pts[0][2],h=Z-.01;
  assert.ok(ceiling.every(q=>q.pts.every(p=>Math.abs(p[2]-Z)<EPS)),'Non-planar primary room ceiling '+room.id);
  const perimeter=ringEdges([{id:c.id,rings}]),perimeter_mm=perimeter.reduce((n,e)=>n+length(e),0);
  const walls=meshSection(active,h).edges;
  const opening=passage&&[5,9].includes(room.id)&&Math.abs(passage.z-Z)<EPS?passage:null;
  const gaps=perimeter.flatMap(e=>coverage(e,walls).unmatched).map(g=>{
   const intentional=opening?coverage(g,[opening]).matched_mm:0;
   return {...g,intentional_opening_mm:intentional,unexplained_mm:Math.max(0,g.length_mm-intentional)};
  });
  const uncovered_mm=gaps.reduce((n,g)=>n+g.length_mm,0),intentional_opening_mm=gaps.reduce((n,g)=>n+g.intentional_opening_mm,0);
  assert.ok(uncovered_mm>=0&&uncovered_mm<=perimeter_mm+EPS,'Invalid upper contact coverage '+room.id);
  const result={room_id:room.id,ceiling_id:c.id,z_mm:Z,slice_z_mm:h,perimeter_mm,uncovered_mm,intentional_opening_mm,
   unexplained_mm:Math.max(0,uncovered_mm-intentional_opening_mm),opening_expected_mm:opening?length(opening):0,
   opening_obstructed_mm:opening?coverage(opening,walls).matched_mm:0,gaps,field_verified:false};
  if(room.id===2){
   const hdr=walls.filter(e=>e.id==='face-3436821');
   const main=gaps.find(g=>g.length_mm>100&&Math.abs(g.a[0]-g.b[0])<EPS);
   if(hdr.length&&main){
    const dx=hdr[0].a[0]-main.a[0],translated={a:[main.a[0]+dx,main.a[1]],b:[main.b[0]+dx,main.b[1]]};
    result.offset_header_candidate={entity_id:'face-3436821',signed_x_offset_mm:dx,parallel_covered_mm:coverage(translated,hdr).matched_mm,source_status:'archive_geometry_not_field_verified'};
   }
  }
  return result;
 });
}
report.apartment_upper_contacts=inspectApartmentUpperContacts(db,view);
assert.deepEqual(inspectApartmentUpperContacts(reopened,reopenedView),report.apartment_upper_contacts);
assert.deepEqual(report.apartment_upper_contacts.map(q=>q.room_id).sort((a,b)=>a-b),db.records.rooms.map(q=>q.id).sort((a,b)=>a-b),'Incomplete ceiling contact scope');
const upperRow=(rows,id)=>rows.find(q=>q.room_id===id);

// CORE-P82: preserve the entire nondegenerate canonical shaft partition.
// Check actual GPU-input triangles by exact coordinates, not only total area.
function verifyShaftActivePartition(db,view){
 const id='wall-bathroom-corridor-shaft',source=db.records.architecture.find(q=>q.id===id);
 const actual=view.working.surfaces.filter(q=>q.entity_id===id).map(q=>q.pts);
 const key=t=>JSON.stringify(t.map(p=>JSON.stringify(p)).sort());
 const expectedKeys=source.triangles.map(key).sort(),actualKeys=actual.map(key).sort();
 assert.deepEqual(actualKeys,expectedKeys,'Canonical shaft partition lost from active surfaces');
 assert.equal(new Set(actualKeys).size,actual.length,'Duplicate active shaft triangle');
}
verifyShaftActivePartition(db,view);
verifyShaftActivePartition(reopened,reopenedView);
assert.ok(upperRow(report.apartment_upper_contacts,2).unexplained_mm<EPS,'Bathroom upper wall junction must remain complete');
const shaftArea=t=>{const u=t[1].map((x,i)=>x-t[0][i]),v=t[2].map((x,i)=>x-t[0][i]);return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);};
const missingShaftCells={working:{...view.working,surfaces:view.working.surfaces.filter(q=>q.entity_id!=='wall-bathroom-corridor-shaft'||shaftArea(q.pts)>=.02)}};
assert.throws(()=>verifyShaftActivePartition(db,missingShaftCells),/Canonical shaft partition lost/);
assert.ok(upperRow(inspectApartmentUpperContacts(db,missingShaftCells),2).unexplained_mm>EPS,'Upper contact audit must detect removed shaft cells');

for(const id of [5,9]){
 const a=upperRow(report.apartment_upper_contacts,id);
 assert.ok(Math.abs(a.opening_expected_mm-a.intentional_opening_mm)<EPS&&a.opening_obstructed_mm<EPS,'Full-height passage must be open on both room boundaries');
}
const noUpperPassageRule={...db,records:{...db.records,rooms:db.records.rooms.map(q=>q.id===9?{...q,measurement:{...q.measurement,opening_to_ceiling:false}}:q)}};
const noRuleContacts=inspectApartmentUpperContacts(noUpperPassageRule,view);
for(const id of [5,9]){
 assert.equal(upperRow(noRuleContacts,id).intentional_opening_mm,0);
 assert.ok(upperRow(noRuleContacts,id).unexplained_mm>=upperRow(report.apartment_upper_contacts,id).intentional_opening_mm-EPS,'Unconfirmed passage must not hide a gap');
}
const noKitchenUpperContacts=inspectApartmentUpperContacts(db,missingKitchenWestUpper);
assert.ok(upperRow(noKitchenUpperContacts,7).unexplained_mm>upperRow(report.apartment_upper_contacts,7).unexplained_mm+1,'Apartment upper contact diagnostic missed removed wall');
const wp=db.records.rooms.find(q=>q.id===9),[px,py,pz]=wp.working.anchor,pm=wp.measurement,y0=py+pm.door_wall_to_opening_mm,y1=y0+pm.opening_width_mm,Z=pz+pm.opening_height_mm;
const addedHeader={working:{...view.working,surfaces:[...view.working.surfaces,
 {kind:'wall',entity_id:'synthetic-blocked-passage',pts:[[px,y0,Z-10],[px,y1,Z-10],[px,y1,Z+10]]},
 {kind:'wall',entity_id:'synthetic-blocked-passage',pts:[[px,y0,Z-10],[px,y1,Z+10],[px,y0,Z+10]]}]}};
const blockedPassageContacts=inspectApartmentUpperContacts(db,addedHeader);
for(const id of [5,9])assert.ok(Math.abs(upperRow(blockedPassageContacts,id).opening_obstructed_mm-pm.opening_width_mm)<EPS,'Upper contact diagnostic missed blocked full-height passage');
// CORE-P71: compare the final canonical window sill solid with the
// actual elevation, independently of the projection's implementation.
function verifyFinalBathroomSillElevation(db){
 const r=db.records,o=r.photo_objects.find(q=>q.id===1022&&q.room===2),e=r.elevations.find(q=>q.id==='bathroom-elevation-window').geometry;
 const m=r.measurements.find(q=>q.room_id===2&&q.label==='Стена с окном'),a=m.a,b=m.b;
 const span=Math.hypot(b[0]-a[0],b[1]-a[1]),direction=[(b[0]-a[0])/span,(b[1]-a[1])/span];
 const projected=o.parts.flatMap(p=>[0,1].flatMap(i=>[0,1].flatMap(j=>[0,1].map(k=>[(p[0]+i*p[3]-a[0])*direction[0]+(p[1]+j*p[4]-a[1])*direction[1],p[2]+k*p[5]-a[2]]))));
 const expected=[Math.max(0,Math.min(...projected.map(p=>p[0]))),Math.min(span,Math.max(...projected.map(p=>p[0]))),Math.min(...projected.map(p=>p[1])),Math.max(...projected.map(p=>p[1]))];
 const rows=e.object_details.filter(q=>q.id===o.id);
 assert.equal(rows.length,1,'Final bathroom sill must have a single projected outline');
 const pts=rows[0].rings.flat(),actual=[Math.min(...pts.map(p=>p[0])),Math.max(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1])),Math.max(...pts.map(p=>p[1]))];
 assert.ok(actual.every((x,i)=>Math.abs(x-expected[i])<EPS),'Bathroom sill elevation diverges from final canonical solid');
 assert.ok(Math.abs(actual[3]-e.opening.bottom_mm)<EPS,'Bathroom sill elevation top differs from window bottom');
 return {entity_id:o.id,bounds_mm:actual,field_verified:false};
}
report.final_bathroom_sill_elevation=verifyFinalBathroomSillElevation(db);
assert.deepEqual(verifyFinalBathroomSillElevation(reopened),report.final_bathroom_sill_elevation);
const brokenSill=JSON.parse(JSON.stringify(db.records.elevations.find(q=>q.id==='bathroom-elevation-window')));
brokenSill.geometry.object_details.find(q=>q.id===1022).rings[0][0][1]-=5;
assert.throws(()=>verifyFinalBathroomSillElevation({...db,records:{...db.records,elevations:db.records.elevations.map(q=>q.id===brokenSill.id?brokenSill:q)}}),/diverges from final canonical solid/);
const anchor=state=>state.records.rooms.find(q=>q.id===9).working.anchor_reconciliation;
assert.deepEqual(anchor(reopened),anchor(db),'Wardrobe source anchor history must survive reopening');
report.wardrobe_anchor_reopen=anchor(db);
// CORE-P72: the emitted triangle sequence is stable as well as the
// geometric sets. The three regenerated living ceiling details formerly
// retained an old array position on reopen, shifting triangle/picking IDs.
assert.equal(reopenedView.working.surfaces.length,view.working.surfaces.length);
assert.ok(view.working.surfaces.every((s,i)=>JSON.stringify(s)===JSON.stringify(reopenedView.working.surfaces[i])),'Active surface sequence changes on reopen');
assert.deepEqual(view.working.rooms,reopenedView.working.rooms,'Working room records change on reopen');
const bedContacts=state=>state.records.bedroom_ceiling_contact_audit.wall_contacts;
assert.deepEqual(bedContacts(db),bedContacts(reopened),'Bedroom archived upper datum changes on reopen');
const floorProvenance=state=>{const f=state.records.architecture.find(q=>q.id==='floor-room-5');return [f.source_status,f.field_verified];};
assert.deepEqual(floorProvenance(db),floorProvenance(reopened),'Living floor derived facade provenance changes on reopen');
report.reopen_stable_geometry={surface_count:view.working.surfaces.length,room_count:Object.keys(view.working.rooms).length,bedroom_contact_count:bedContacts(db).length,living_floor_provenance:floorProvenance(db),field_verified:false};
// CORE-P73: dimension schedule and the other derived views are also
// reproduced from the same source, not only the active triangle sequence.
const serial=v=>JSON.parse(JSON.stringify(v));
assert.ok(JSON.stringify(db.derived_dimensions)===JSON.stringify(reopened.derived_dimensions),'Derived dimension schedule sequence changes on reopen');
assert.deepEqual(serial(db.records.measurements),serial(reopened.records.measurements),'Dimension annotation sequence changes on reopen');
for(const key of ['engineering','photo_layer','room_measurements'])assert.deepEqual(serial(view[key]),serial(reopenedView[key]),'Serialized view changes on reopen: '+key);
const cupboardDepthRows=db.records.measurements.filter(q=>[-98201,-98202].includes(q.id));
assert.equal(cupboardDepthRows.length,2);
assert.ok(cupboardDepthRows.every(q=>Math.abs(q.calculated_mm-q.observed_mm)<EPS),'Measured cupboard depth annotation not derived from endpoints');
report.reopen_stable_dimensions={count:db.derived_dimensions.length,annotation_count:db.records.measurements.length,field_verified:false};
// CORE-P74: source-datum history must survive reopening without
// reinterpreting a derived plane as a fresh source observation.
assert.deepEqual(reopened.records.living_right_wall_section_audit,db.records.living_right_wall_section_audit,'Living wall original datum lost on reopen');
assert.deepEqual(reopened.records.cupboard_front_return_audit,db.records.cupboard_front_return_audit,'Cupboard return source history lost on reopen');
for(const q of db.records.cupboard_front_return_audit)for(const interval of q.intervals){
 assert.ok(Math.abs(interval.restored_area_mm2-(interval.previous_front_y_mm-q.front_y_mm)*(interval.z_range_mm[1]-interval.z_range_mm[0]))<1e-8,'Cupboard source restoration area identity');
}
report.reopen_source_datum={wall:db.records.living_right_wall_section_audit,cupboard_returns:db.records.cupboard_front_return_audit,field_verified:false};

// Independently measure final drawing rings against the actual emitted mesh.
// These single-face groups must not silently return to archived bounds.
function verifyFinalSingleFaceElevations(db,view){
 const rows=[];
 for(const [id,n,axis,sign,legacyOffset,ringCount,reverse=false] of [
  ["12",3434520,1,-1,false,1],
  ["14",3434569,0,-1,false,1],
  ["20",3434647,0,-1,false,1],
  ["88",3436058,1,-1,false,1,true],
  ["90",3436091,1,1,false,1],
  ["216",3438369,1,-1,false,1,true],
  ["141",3437072,1,1,true,1],
  ["221",3438536,1,-1,false,1],
  ["222",3438566,1,-1,false,1],
  ["224",3438596,1,1,false,1],
  ["230",3438717,1,1,false,1],
  ["285",3439785,1,1,true,1],
  ["286",3439793,1,1,true,1],
  ["288",3439820,1,-1,true,1],
  ["291",3439901,1,-1,false,1],
  ["304",3440219,0,1,true,2],
  // Existing thin/below-floor wall bands: retain the legacy local
  // origin, but project actual final geometry (not the archived width).
  ["39",3435203,0,-1,true,1],
  ["76",3435874,1,-1,true,1,true],
  ["77",3435888,1,1,false,1],
  ["181",3437777,1,1,false,1],
  ["244",3438922,1,-1,false,1,true],
  ["249",3438983,1,-1,10,1,true],
  ["223",3438572,1,-1,true,1,true],
  ["284",3439776,1,1,true,1]
 ]){
  const g=view.engineering.wallgroups[id],source='face-'+n,ts=view.working.surfaces.filter(q=>q.entity_id===source).map(q=>q.pts);
  assert.ok(ts.length&&g?.active_source_ids?.length===1&&g.active_source_ids[0]===source,'Final elevation source '+id);
  const pts=ts.flat(),lo=Math.min(...pts.map(p=>p[axis])),hi=Math.max(...pts.map(p=>p[axis])),z=Math.min(...pts.map(p=>p[2])),Z=Math.max(...pts.map(p=>p[2])),plane=pts[0][1-axis];
  assert.ok(pts.every(p=>Math.abs(p[1-axis]-plane)<EPS),'Final elevation plane '+id);
  assert.ok(Math.abs(g.width-(hi-lo))<EPS&&Math.abs(g.height-(Z-z))<EPS&&Math.abs(g.plane_offset-sign*plane)<EPS,'Final elevation dimensions '+id);
  const projected=ts.map(t=>t.map(p=>[reverse?hi-p[axis]:p[axis]-lo,p[2]])),rings=g.rings[0];
  const polygonArea=r=>Math.abs(r.reduce((a,p,i)=>a+cross(p,r[(i+1)%r.length]),0))/2;
  const meshArea=projected.reduce((a,t)=>a+polygonArea(t),0),drawingArea=rings.reduce((a,t,i)=>a+(i?-1:1)*polygonArea(t),0);
  assert.ok(g.rings.length===1&&rings.length===ringCount&&Math.abs(meshArea-drawingArea)<1e-5,'Final elevation area/opening '+id);
  const edges=projected.flatMap(t=>t.map((a,i)=>({a,b:t[(i+1)%t.length]})));
  for(const ring of rings){
   assert.ok(dist(ring[0],ring.at(-1))<EPS,'Final elevation closure '+id);
   for(let i=1;i<ring.length;i++){const e={a:ring[i-1],b:ring[i]};assert.ok(Math.abs(coverage(e,edges,1e-6).matched_mm-length(e))<1e-5,'Final elevation boundary '+id);}
  }
  const f=db.records.faces.find(q=>q.id===n);
  const legacyOrigin=legacyOffset===true?g.width:typeof legacyOffset==='number'?g.width-legacyOffset:0;
  assert.deepEqual(f.loops,rings.map(ring=>ring.slice(0,-1).map(([u,h])=>[u-legacyOrigin,h])),'Final legacy projection '+id);
  rows.push({id,source,width_mm:g.width,height_mm:g.height,net_area_mm2:drawingArea,opening_count:rings.length-1,field_verified:false});
 }
 return rows;
}
// CORE-P88: the below-floor band has five source cells. They must
// have one winding and conserve the projected physical area, including
// the small end lying on the opposite side of the translated datum.
function verifyLivingBandEnd(db,view){
 const id='face-3438922',ss=view.working.surfaces.filter(f=>f.entity_id===id);
 const r=db.records,front=r.living_entrance_front_audit.front_y_mm;
 const signed=ss.map(f=>cross([f.pts[1][1]-f.pts[0][1],f.pts[1][2]-f.pts[0][2]],[f.pts[2][1]-f.pts[0][1],f.pts[2][2]-f.pts[0][2]]));
 assert.equal(ss.length,5,'Living band lost existing cells');
 assert.ok(signed.every(v=>v*signed[0]>0),'Living band inverted cell');
 const tip=Math.min(...ss.flatMap(f=>f.pts.map(p=>p[1])));
 assert.ok(tip<front&&front-tip<2,'Living band tip must precede shared datum');
 return {id,tip_mm:tip,front_mm:front,tip_offset_mm:tip-front,area_mm2:signed.reduce((n,v)=>n+Math.abs(v)/2,0),field_verified:false};
}
report.living_band_end=verifyLivingBandEnd(db,view);
assert.deepEqual(verifyLivingBandEnd(reopened,reopenedView),report.living_band_end);
const foldedBand={...view,working:{...view.working,surfaces:view.working.surfaces.map(f=>f.entity_id==='face-3438922'?{...f,pts:f.pts.map(p=>p[1]===report.living_band_end.tip_mm?[p[0],report.living_band_end.front_mm+1,p[2]]:p)}:f)}};
assert.throws(()=>verifyLivingBandEnd(db,foldedBand),/Living band inverted cell/);
report.final_single_face_elevations=verifyFinalSingleFaceElevations(db,view);
assert.deepEqual(verifyFinalSingleFaceElevations(reopened,reopenedView),report.final_single_face_elevations);
const staleElevation={...view,engineering:{...view.engineering,wallgroups:{...view.engineering.wallgroups,'230':{...view.engineering.wallgroups['230'],height:view.engineering.wallgroups['230'].height-49}}}};
assert.throws(()=>verifyFinalSingleFaceElevations(db,staleElevation),/Final elevation dimensions 230/);
const missingElevationSource={...view,working:{...view.working,surfaces:view.working.surfaces.filter(q=>q.entity_id!=='face-3434520')}};
assert.throws(()=>verifyFinalSingleFaceElevations(db,missingElevationSource),/Final elevation source 12/);
const filledElevationOpening={...view,engineering:{...view.engineering,wallgroups:{...view.engineering.wallgroups,'304':{...view.engineering.wallgroups['304'],rings:[[view.engineering.wallgroups['304'].rings[0][0]]]}}}};
assert.throws(()=>verifyFinalSingleFaceElevations(db,filledElevationOpening),/Final elevation area\/opening 304/);


 // CORE-P86: a translated return must not invert or double-cover its neighbor.
 function verifyBedroomPartitionSeam(db,view){
  const r=db.records,ids=['face-3436058','face-3438369'],active=ids.map(id=>view.working.surfaces.filter(f=>f.entity_id===id));
  const crossX=t=>(t[1][1]-t[0][1])*(t[2][2]-t[0][2])-(t[1][2]-t[0][2])*(t[2][1]-t[0][1]);
  const key=t=>t.map(p=>p.join(',')).sort().join(';');
  const source=ids.map(id=>r.architecture.find(q=>q.id===id));
  for(let i=0;i<ids.length;i++){
   assert.deepEqual(active[i].map(f=>key(f.pts)).sort(),source[i].triangles.map(key).sort(),'Bedroom partition missing canonical cell '+ids[i]);
   assert.ok(active[i].every(f=>crossX(f.pts)>0),'Bedroom partition inverted triangle '+ids[i]);
  }
  const pts=active.flat().flatMap(f=>f.pts),x=pts[0][0],back=r.bedroom_entry_depth_constraint.bedroom_y_mm;
  assert.ok(pts.every(p=>Math.abs(p[0]-x)<EPS),'Bedroom partition plane');
  const segment=r.segments.find(q=>q.id===3438369),bottom=active[1].flatMap(f=>f.pts).filter(p=>Math.abs(p[2]-Math.min(...pts.map(p=>p[2])))<EPS),low=Math.min(...bottom.map(p=>p[1])),high=Math.max(...bottom.map(p=>p[1]));
  assert.ok(Math.abs(segment.length-(high-low))<EPS&&segment.a[0]===x&&segment.b[0]===x&&segment.a[1]===high&&segment.b[1]===low,'Bedroom partition segment from actual base');
  const short=active[0].flatMap(f=>f.pts),near=Math.min(...short.map(p=>p[1]));
  assert.ok(Math.abs(near-high)<EPS&&Math.abs(Math.max(...short.map(p=>p[1]))-back)<EPS,'Bedroom partition shared bottom seam');
  const ring=r.walls.find(q=>q.id==='wall-section-10').rings[0];
  assert.ok(ring.some(p=>Math.abs(p[0]-x)<EPS&&Math.abs(p[1]-near)<EPS)&&ring.some(p=>Math.abs(p[0]-x)<EPS&&Math.abs(p[1]-back)<EPS),'Bedroom partition plan corner');
  // Both source faces together must cover the full ordered section exactly
  // once at independent heights; the tiny shared diagonal is not a gap.
  for(const z of [100,500,675.070033,1000,1500,2000,2500]){
   const edges=meshSection(active.flat(),z).edges;
   const intervals=edges.map(e=>[Math.min(e.a[1],e.b[1]),Math.max(e.a[1],e.b[1])]).sort((a,b)=>a[0]-b[0]);
   assert.ok(intervals.length&&Math.abs(intervals[0][0]-low)<EPS,'Bedroom partition section origin');
   let end=low;
   for(const [a,b] of intervals){assert.ok(Math.abs(a-end)<1e-6,'Bedroom partition overlapping/gapped section '+z);end=b;}
   assert.ok(Math.abs(end-back)<EPS,'Bedroom partition section end '+z);
  }
  return {x_mm:x,near_mm:near,back_mm:back,long_base_mm:high-low,active_triangles:active.map(a=>a.length),field_verified:false};
 }
 report.bedroom_partition_seam=verifyBedroomPartitionSeam(db,view);
 assert.deepEqual(verifyBedroomPartitionSeam(reopened,reopenedView),report.bedroom_partition_seam);
 const missingPartition={...view,working:{...view.working,surfaces:view.working.surfaces.filter(q=>q.entity_id!=='face-3436058')}};
 assert.throws(()=>verifyBedroomPartitionSeam(db,missingPartition),/Bedroom partition missing canonical cell/);
 const invertedPartition={...view,working:{...view.working,surfaces:view.working.surfaces.map(q=>q.entity_id==='face-3436058'?{...q,pts:[q.pts[0],q.pts[2],q.pts[1]]}:q)}};
 assert.throws(()=>verifyBedroomPartitionSeam(db,invertedPartition),/Bedroom partition inverted triangle/);

// CORE-P87: the original cap's exterior boundary must coincide with the
// long/short partition's upper edge, and derived collapsed cells must
// not survive as hidden canonical triangles.
function verifyBedroomPartitionCap(db,view){
 const r=db.records,id='face-3436072',cap=view.working.surfaces.filter(f=>f.entity_id===id);
 const side=view.working.surfaces.filter(f=>['face-3436058','face-3438369'].includes(f.entity_id));
 const pts=side.flatMap(f=>f.pts),x=pts[0][0],Z=Math.max(...pts.map(p=>p[2]));
 const top=pts.filter(p=>Math.abs(p[2]-Z)<.000002),lo=Math.min(...top.map(p=>p[1])),hi=r.bedroom_entry_depth_constraint.bedroom_y_mm;
 const flat=cap.flatMap(f=>f.pts);
 assert.equal(cap.length,6,'Bedroom cap active source count');
 assert.ok(flat.every(p=>p[0]<=x+EPS),'Bedroom cap protrudes beyond active exterior plane');
 // Match the source boundary at its actual vertices and line intervals.
 const edges=cap.flatMap(f=>f.pts.map((p,i)=>({a:p,b:f.pts[(i+1)%3]})));
 const outer=edges.filter(e=>[e.a,e.b].every(p=>Math.abs(p[0]-x)<EPS&&Math.abs(p[2]-Z)<.000002)).map(e=>({a:e.a.slice(0,2),b:e.b.slice(0,2)}));
 const upperNear=Math.min(...side.filter(f=>f.entity_id==='face-3436058').flatMap(f=>f.pts).map(p=>p[1]));
 assert.ok(outer.length===3&&Math.abs(coverage({a:[x,lo],b:[x,upperNear]},outer,EPS).matched_mm-(upperNear-lo))<EPS,'Bedroom cap upper edge has a gap');
 // The base and end return retain their physical nondegenerate cells;
 // compare canonical and active coordinate sets, not just counts.
 for(const [id,count] of [['face-3436053',1],['face-3436105',2],['face-3436072',6]]){
  const q=r.architecture.find(q=>q.id===id),active=view.working.surfaces.filter(f=>f.entity_id===id);
  const key=t=>t.map(p=>p.join(',')).sort().join(';');
  assert.equal(q.triangles.length,count,'Bedroom cap/return collapsed source cell '+id);
  assert.deepEqual(active.map(f=>key(f.pts)).sort(),q.triangles.map(key).sort(),'Bedroom cap/return missing active cell '+id);
 }
 const capArea=cap.reduce((n,f)=>n+Math.abs(cross(sub(f.pts[1],f.pts[0]),sub(f.pts[2],f.pts[0])))/2,0);
 return {source_id:id,exterior_plane_mm:x,covered_link_mm:upperNear-lo,cap_area_mm2:capArea,active_cells:cap.length,field_verified:false};
}
report.bedroom_partition_cap=verifyBedroomPartitionCap(db,view);
assert.deepEqual(verifyBedroomPartitionCap(reopened,reopenedView),report.bedroom_partition_cap);
const movedCap={...view,working:{...view.working,surfaces:view.working.surfaces.map(f=>f.entity_id==='face-3436072'?{...f,pts:f.pts.map(p=>[p[0]+1,p[1],p[2]])}:f)}};
assert.throws(()=>verifyBedroomPartitionCap(db,movedCap),/Bedroom cap protrudes/);
const missingCap={...view,working:{...view.working,surfaces:view.working.surfaces.filter(f=>f.entity_id!=='face-3436072')}};
assert.throws(()=>verifyBedroomPartitionCap(db,missingCap),/Bedroom cap active source count/);

console.error('APARTMENT_UPPER_CONTACTS '+JSON.stringify(report.apartment_upper_contacts.map(({gaps,...q})=>q)));

// A compact summary is also visible in CI logs when JSON stdout is redirected.
console.error('WALL_FLOOR_UNION '+JSON.stringify(report.wall_floor_union.map(({room_id,raw_union_overlap_mm2,net_union_overlap_mm2,multiple_wall_coverage_mm2,by_wall})=>({room_id,raw_union_overlap_mm2,net_union_overlap_mm2,multiple_wall_coverage_mm2,by_wall}))));
console.error('SECTION_COMPARISON '+JSON.stringify(report.plan));
console.error('SECTION_LARGEST_GAPS '+JSON.stringify(report.plan_edges.flatMap(e=>e.unmatched.map(g=>({...g,plan_candidate_ids:e.plan_candidate_ids,near_room_ids:e.near_room_ids,mesh_source_ids:e.mesh_source_ids}))).sort((a,b)=>b.length_mm-a.length_mm).slice(0,20)));
console.log(JSON.stringify(report,null,2));
