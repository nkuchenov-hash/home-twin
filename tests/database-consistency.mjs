// Apartment-wide consistency audit: measured values are constraints, not suggestions.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const db=JSON.parse(read('apartment-db.json')),win={};
new Function('window',read('working-model.js'))(win);
win.HomeTwinWorking.openDatabase({},db);
const r=db.records,p=db.meta.consistency_policy,issues=[];
const report=(id,actual,expected,tol,unit)=>{assert.ok(Number.isFinite(actual)&&Number.isFinite(expected),'Non-finite constraint: '+id);const residual=Math.abs(actual-expected);if(residual>tol)issues.push({id,actual,expected,residual,unit});};
const area=ring=>Math.abs(ring.reduce((s,a,i)=>{const b=ring[(i+1)%ring.length];return s+a[0]*b[1]-a[1]*b[0]},0))/2e6;
const spanAt=(ring,x)=>{const y=ring.slice(0,-1).flatMap((a,i)=>{const b=ring[i+1];return (a[0]<=x&&b[0]>x||b[0]<=x&&a[0]>x)?[a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])]:[]}).sort((a,b)=>a-b);assert.equal(y.length,2,'Ambiguous entrance cross-section');return y[1]-y[0]};
for(const k of ['rooms','floors','walls','objects','photo_objects','architecture','measurements']){const ids=r[k].map(o=>o.id);assert.ok(ids.every(id=>id!=null),'Missing stable ID: '+k);assert.equal(new Set(ids).size,ids.length,'Duplicate ID: '+k)}
// A source CAD edge ID can legitimately split into multiple segments at openings.
const segmentKeys=r.segments.map(q=>JSON.stringify([q.id,...[q.a,q.b].sort()]));
assert.equal(new Set(segmentKeys).size,segmentKeys.length,'Duplicate physical segment with same source and endpoints');
for(const room of r.rooms){const f=r.floors.find(q=>q.id===room.geometry?.floor_id);assert.ok(f?.rings?.length,'Missing room floor: '+room.id);for(const ring of f.rings){assert.ok(ring.length>=4&&ring.every(pt=>pt.length===2&&pt.every(Number.isFinite)),'Invalid floor ring: '+room.id);assert.ok(Math.hypot(ring[0][0]-ring.at(-1)[0],ring[0][1]-ring.at(-1)[1])<.001,'Open floor ring: '+room.id)}const actual=f.rings.reduce((a,q,i)=>a+(i?-1:1)*area(q),0);assert.ok(actual>0,'Invalid floor area: '+room.id);report('floor-area-'+room.id,actual,f.area,p.area_tolerance_m2,'m2');report('room-clear-area-'+room.id,actual,room.geometry.area_type==='external_envelope'?room.geometry.clear_floor_area_m2:room.geometry.area_m2,p.area_tolerance_m2,'m2')}
for(const d of r.measurements.filter(q=>q.observed_mm!=null)){const actual=Math.hypot(...d.a.map((v,j)=>v-d.b[j]));report('dimension-'+d.id,actual,d.observed_mm,p.linear_tolerance_mm,'mm')}
const e=db.survey.photo_surveys.find(q=>q.feature_id==='apartment-entrance-zone'),m=e.owner_measurements_mm,f=r.floor_finishes.find(q=>q.id==='entrance-wood-look-tile'),room=r.rooms.find(q=>q.id===3),floor=r.floors.find(q=>q.id===room.geometry.floor_id);
const c=win.HomeTwinWorking.entryConstraints(db),expected=c.width;
report('entry-cut-position',f.working_transition_x_mm,c.cut,p.linear_tolerance_mm,'mm');
report('entry-survey-cut-position',e.floor.transition.working_world_x_mm,c.cut,p.linear_tolerance_mm,'mm');
for(const [id,width] of [['34',room.measurement.upper_entrance_recess.width_mm],['75',room.measurement.upper_entrance_recess.width_mm],['37',room.measurement.upper_entrance_recess.recess_depth_right_mm]])report('entry-elevation-'+id,r.elevations.find(q=>q.id===id).geometry.width,width,p.linear_tolerance_mm,'mm');
for(const [id,width] of [[3435117,room.measurement.upper_entrance_recess.width_mm],[3435178,room.measurement.upper_entrance_recess.recess_depth_right_mm]])report('entry-plan-segment-'+id,r.segments.find(q=>q.id===id).length,width,p.linear_tolerance_mm,'mm');
report('entry-survey-wall-width',e.floor.entry_clear_width_mm,expected,p.linear_tolerance_mm,'mm');
report('entry-finish-wall-width',f.transition_wall_width_mm,expected,p.linear_tolerance_mm,'mm');
report('entry-room-wall-width',room.measurement.entrance_zone.entry_width_mm,expected,p.linear_tolerance_mm,'mm');
report('entry-transition-wall-width',c.actual,expected,p.linear_tolerance_mm,'mm');
const a=room.measurement.upper_entrance_recess;
report('entry-recess-width',a.design_candidate.anchor.world_x_left-Math.min(...floor.rings[0].filter(q=>Math.abs(q[1]-a.design_candidate.anchor.world_y_back)<.01).map(q=>q[0])),a.width_mm,p.linear_tolerance_mm,'mm');
for(const room of r.rooms)for(const conflict of room.working?.dimension_audit?.conflicts||[]){issues.push({id:'room-audit-'+room.id+'-'+JSON.stringify(conflict),residual:Infinity,unit:'mm'})}
const known=new Map(p.known_conflicts.map(q=>[q.id,q]));for(const q of issues){console.log('OPEN',JSON.stringify(q));const k=known.get(q.id);assert.ok(k,'New contradiction: '+q.id);assert.ok(q.unit==='mm'&&q.residual<=k.maximum_residual_mm+0.001,'Worsened contradiction: '+q.id)}
for(const k of known.keys())assert.ok(issues.some(q=>q.id===k),'Resolved exception must be removed: '+k);
// Known conflicts are diagnostics, never a successful release check.
const diagnosticOnly=process.argv.includes('--allow-known-conflicts');
assert.ok(!(diagnosticOnly&&process.argv.includes('--strict')),'Conflicting audit modes');
if(!diagnosticOnly)assert.equal(issues.length,0,'Apartment is not fully reconciled');
console.log('Consistency audit: '+r.rooms.length+' rooms, '+r.measurements.filter(q=>q.observed_mm!=null).length+' coordinate measurements, '+issues.length+' explicitly open contradiction(s).');
