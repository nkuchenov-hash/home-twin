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
