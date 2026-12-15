// Owner supplied chair mesh: source geometry and single canonical placement.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
const db=JSON.parse(read('apartment-db.json')),win={};
new Function('window',read('working-model.js').toString())(win);
const source=db.survey.photo_surveys.find(q=>q.room_id===4).objects.find(q=>q.id===1017);
const spec=source.external_mesh,mesh=JSON.parse(read(spec.indexed_path));
assert.equal(createHash('sha256').update(read(spec.model_path)).digest('hex'),spec.source_sha256);
assert.equal(mesh.triangle_count,106240);assert.equal(mesh.vertex_count,68215);
assert.equal(mesh.source_blob_sha,spec.source_blob_sha);
const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];let triangles=0;
for(const g of mesh.groups){const p=Buffer.from(g.positions,'base64'),n=Buffer.from(g.normals,'base64'),idx=Buffer.from(g.indices,'base64');
assert.equal(p.length,g.vertex_count*12);assert.equal(n.length,p.length);assert.equal(idx.length,g.triangle_count*6);
for(let i=0;i<idx.length;i+=2)assert.ok(idx.readUInt16LE(i)<g.vertex_count);
for(let i=0;i<p.length;i+=4){const v=p.readFloatLE(i),a=i/4%3;assert.ok(Number.isFinite(v));low[a]=Math.min(low[a],v);high[a]=Math.max(high[a],v);}
triangles+=g.triangle_count;}
assert.equal(triangles,mesh.triangle_count);
const D={};win.HomeTwinWorking.openDatabase(D,db);
const chairs=D.photo_layer.objects.filter(o=>o.id===14017);assert.equal(chairs.length,1);const o=chairs[0];assert.equal(o.external_mesh.source_blob_sha,spec.source_blob_sha);
for(let k=0;k<3;k++){assert.ok(Math.abs(high[k]-low[k]-spec.source_dimensions_mm[k])<.01);assert.ok(Math.abs(o.preview_bounds[1][k]-o.preview_bounds[0][k]-spec.source_dimensions_mm[k])<.01);}
assert.equal(o.geometry_status,'owner_supplied_product_mesh_position_unverified');assert.equal(o.actual_dimensions_mm,null);assert.ok(o.plan_rings.length>0);
console.log('METTA source, decoded triangles, dimensions, canonical ID and plan projection verified');
