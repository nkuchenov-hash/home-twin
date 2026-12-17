import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),win={};
new Function('window',read('working-model.js'))(win);
const raw=read('apartment-db.json');
function open(edit){const d=JSON.parse(raw),v={};edit?.(d);win.HomeTwinWorking.openDatabase(v,d);return {d,v};}
const a=open(),b=open(d=>delete d.records.kitchen_geometry_audit.window_zone_reconstruction),r=a.d.records,src=r.kitchen_geometry_audit.window_zone_reconstruction,ids=[17150,17151,17152],by=id=>r.photo_objects.find(q=>q.id===id),sill=by(17150),rad=by(17151),pipes=by(17152);
const eq=(a,b)=>assert.deepEqual(a,b),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
for(const key of ['architecture','walls','floors','windows','measurements'])eq(r[key],b.d.records[key]);
eq(a.d.survey,b.d.survey);eq(a.v.working.surfaces,b.v.working.surfaces);eq(a.v.working.architectural_plan,b.v.working.architectural_plan);
eq(r.photo_objects.filter(q=>!ids.includes(q.id)),b.d.records.photo_objects);
for(const id of ids){const o=by(id);assert.ok(o&&o.field_verified===false&&o.actual_dimensions_mm===null);assert.equal(win.HomeTwinWorking.drawingProjectionRole(o,'plan'),'outline');assert.equal(win.HomeTwinWorking.drawingProjectionRole(o,'elevation'),'outline');assert.ok(o.plan_rings.every(r=>JSON.stringify(r[0])===JSON.stringify(r.at(-1))));assert.equal(a.v.photo_layer.objects.filter(q=>q.id===id).length,1);assert.equal(r.elevations.find(q=>q.geometry?.faces?.includes(3440219)).geometry.object_details.filter(q=>q.id===id).length,1);}
const archive=r.objects.find(q=>q.id===76),frame=r.objects.find(q=>q.id===69),support=r.architecture.find(q=>q.id==='face-3439242').triangles.flat(),board=sill.parts[0];
assert.equal(archive.render_suppressed_by,17150);assert.ok(a.d.meta.skip_asset_ids.includes(76));
near(board[0],Math.min(...support.map(q=>q[0])));near(board[0]+board[3],Math.max(...support.map(q=>q[0])));near(board[1],archive.min[1]);near(board[1]+board[4],frame.min[1]);near(board[2],support[0][2]);near(board[5],archive.max[2]-archive.min[2]);
assert.equal(rad.part_roles.filter(q=>q==='pressed_vertical_rib').length,20);assert.equal(pipes.parts.length,2);assert.ok(pipes.parts.every(q=>q[7].shape==='cylinder'&&q[7].axis==='z'));assert.equal(pipes.hidden_routing,null);
assert.ok(rad.preview_bounds[1][2]<sill.preview_bounds[0][2]&&rad.preview_bounds[1][1]===support[0][1]);
const m=sill.window_sill_shell.material;assert.equal(m.sample_indices_hex.length,m.sample_resolution[0]*m.sample_resolution[1]);assert.equal(m.source_ref,'K-material-03');assert.equal(m.grain_axis,'world_x');
const source=read('office-update-loader.js'),start=source.indexOf('function meshFixture(q,o,i){'),end=source.indexOf('\\n if(o.dining_top_material',start);
assert.ok(start>=0&&end>start);const body=source.slice(start,end).replaceAll('\\n','\n')+'}';
const rgb=s=>[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16),255];
const mesh=new Function('rgb','partVertices',body+';return meshFixture;')(rgb,()=>[]),verts=mesh(board,sill,0);
assert.ok(verts.length>500&&new Set(verts.map(v=>v[6].join(','))).size>10,'K12 source grain emitted');
assert.ok(verts.every(v=>v.slice(0,3).every((x,j)=>x>=sill.preview_bounds[0][j]-1e-6&&x<=sill.preview_bounds[1][j]+1e-6)));
const next=open(d=>{d.records.kitchen_geometry_audit.window_zone_reconstruction.radiator.height_mm+=10;});
near(next.d.records.photo_objects.find(q=>q.id===17151).preview_bounds[1][2]-rad.preview_bounds[1][2],10);
const before=JSON.stringify(a.v.photo_layer.objects.filter(q=>ids.includes(q.id)));win.HomeTwinWorking.openDatabase(a.v,a.d);assert.equal(JSON.stringify(a.v.photo_layer.objects.filter(q=>ids.includes(q.id))),before);
console.log('K12: canonical board/frame, photo texture mesh, radiator and visible pipes, shared projections, mutation, isolation and reopen PASS');
