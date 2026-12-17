import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
const out='published-door-output';fs.mkdirSync(out,{recursive:true});
const base='https://nkuchenov-hash.github.io/home-twin/';
const expected=['bathroom-door-63','bedroom-entry','entrance-main-door','kitchen-entry','living-entry','office-detail-door','shower-entry','balcony-door-2'].sort();
assert.ok(process.env.HOME_TWIN_PASSWORD,'Missing existing viewer password secret');
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
try {
 // Verify the exact deployed inputs, not merely a working page from an
 // earlier revision. A bounded retry accommodates GitHub Pages propagation.
 const assets=['index.html','working-model.js','office-update-loader.js','apartment-db.json','walk-camera.js'];
 const entryURL=new URL(base);
 const assetName=url=>{
  const u=new URL(url);
  if(u.origin!==entryURL.origin)return null;
  if(u.pathname===entryURL.pathname)return 'index.html';
  return assets.find(n=>u.pathname===entryURL.pathname+n)??null;
 };
 // Check both the entry document and the actual same-origin runtime assets.
 assert.equal(assetName(base+'?door-check=1'),'index.html');
 assert.equal(assetName(base+'index.html?x=1'),'index.html');
 assert.equal(assetName(base+'working-model.js?x=1'),'working-model.js');
 assert.equal(assetName('https://example.invalid/home-twin/working-model.js'),null);
 assert.equal(assetName(base+'other/working-model.js'),null);
 const hash=b=>createHash('sha256').update(b).digest('hex');
 const expectedHashes=Object.fromEntries(assets.map(n=>[n,hash(fs.readFileSync(n))]));
 const publication={commit:process.env.GITHUB_SHA||null,expectedHashes,attempts:[],browserHashes:null,status:'checking'};
 const savePublication=()=>fs.writeFileSync(out+'/publication-version.json',JSON.stringify(publication,null,2));
 savePublication();
 let deployed={};
 for(let attempt=0;attempt<12;attempt++){
  deployed=Object.fromEntries(await Promise.all(assets.map(async n=>{
   try{
    const response=await page.request.get(base+(n==='index.html'?'':n)+'?release-check='+Date.now(),{headers:{'Cache-Control':'no-cache'},timeout:20000});
    return [n,response.ok()?hash(await response.body()):'HTTP '+response.status()];
   }catch(error){return [n,'REQUEST ERROR: '+String(error.message).slice(0,200)];}
  })));
  publication.attempts.push({attempt:attempt+1,hashes:deployed,mismatched:assets.filter(n=>deployed[n]!==expectedHashes[n])});
  savePublication();
  if(assets.every(n=>deployed[n]===expectedHashes[n]))break;
  if(attempt<11)await new Promise(r=>setTimeout(r,10000));
 }
 publication.status=assets.every(n=>deployed[n]===expectedHashes[n])?'preflight-matched':'preflight-mismatch';
 savePublication();
 assert.deepEqual(deployed,expectedHashes,'Published assets do not match checkout');
 const loaded={};
 page.on('response',response=>{
  const n=assetName(response.url());
  if(n&&response.ok())loaded[n]=response.body().then(hash).catch(error=>'BODY ERROR: '+String(error.message).slice(0,200));
 });
 await page.goto(base+'?door-check='+Date.now(),{waitUntil:'domcontentloaded'});
 await page.locator('#password').fill(process.env.HOME_TWIN_PASSWORD);
 await page.locator('#unlock button').click();
 const iframe=page.locator('iframe[title="Home Twin"]');await iframe.waitFor({timeout:90000});
 const frame=await (await iframe.elementHandle()).contentFrame();
 const nav=frame.locator('#nav').getByText(/План|Чертёж|Чертеж/i,{exact:false}).first();await nav.click({timeout:60000});
 await frame.locator('#plan [data-door-id]').first().waitFor({state:'visible',timeout:60000});
 const rail=frame.locator('#plan [data-layer="canonical-overhead-edges"] [data-source-entity="face-3439531"]');
 await rail.waitFor({state:'attached',timeout:30000});
 const railing=await rail.evaluate(line=>{
  const style=getComputedStyle(line),rect=line.getBoundingClientRect();
  return {length:line.getTotalLength(),width:rect.width,stroke:style.stroke,strokeWidth:style.strokeWidth,
   visible:style.display!=='none'&&style.visibility==='visible'};
 });
 assert.ok(railing.length>0&&railing.width>0&&railing.visible&&railing.stroke!=='none'&&parseFloat(railing.strokeWidth)>0,
  'The published balcony railing is missing from the drawing');
 // Verify the canonical stop polygons against active 3D surfaces and source observations.
 const measuredStops=await frame.evaluate(()=>{
  const {data}=window.twinGeometry;
  return data.working.plan_features.filter(f=>f.kind==='door_opening_symbol'&&f.stop_section?.length&&f.aperture_evidence?.frame_body_span).map(f=>{
   const root=document.querySelector('[data-door-id="'+f.entity_id+'"]'),axis=f.aperture_evidence.axis;
   const stops=[...root.querySelectorAll('[data-door-part="stop"]')].map(e=>({entity_id:e.getAttribute('data-source-entity'),points:e.getAttribute('points').trim().split(/\s+/).map(s=>s.split(',').map(Number)),visible:getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility==='visible'}));
   const mesh=stops.map(q=>data.working.surfaces.filter(s=>s.entity_id===q.entity_id).flatMap(s=>s.pts));
   const bounds=p=>[0,1].map(j=>[Math.min(...p.map(v=>v[j])),Math.max(...p.map(v=>v[j]))]);
   const clear=f.aperture_evidence.clear_passage;
   return {id:f.entity_id,axis,stops,meshBounds:mesh.map(bounds),svgBounds:stops.map(s=>bounds(s.points)),expected:f.stop_section,body:f.aperture_evidence.frame_body_span,clear,observed:clear.actual_minimum_width_mm??clear.observed_width_mm};
  });
 });
 for(const id of ['bathroom-door-63','shower-entry'])assert.ok(measuredStops.some(q=>q.id===id),'Missing measured stop section '+id);
 for(const q of measuredStops){
  assert.equal(q.stops.length,2);
  assert.ok(q.stops.every(s=>s.visible));
  assert.deepEqual(q.stops.map(s=>({entity_id:s.entity_id,points:s.points})),q.expected);
  assert.deepEqual(q.svgBounds,q.meshBounds);
  const ranges=q.svgBounds.map(b=>b[q.axis]).sort((a,b)=>a[0]-b[0]);
  assert.ok(Math.abs(ranges[1][0]-ranges[0][1]-q.observed)<1e-8);
  assert.equal(q.clear.width_mm,q.observed);
  assert.ok(q.body.calculated_mm>q.clear.width_mm);
  await frame.locator('#plan [data-door-id="'+q.id+'"]').press('Enter');
  await frame.locator('#objectinfo').getByText('Чистый проход (обмер)',{exact:true}).waitFor({state:'visible'});
  const rows=await frame.locator('#objectinfo .property-row').allTextContents();
  assert.ok(rows.some(s=>s.includes('Чистый проход (обмер)')&&s.includes(String(q.observed)+' мм')));
  assert.ok(rows.some(s=>s.includes('Между корпусами (геометрия)')&&s.includes(String(Math.round(q.body.calculated_mm*10)/10).replace('.',',')+' мм')));
  await page.screenshot({path:out+'/'+q.id+'-stop-plan.png',animations:'disabled',timeout:30000});
 }
 const result=await frame.evaluate(()=>{
  const root=document.querySelector('#plan'), features=window.twinGeometry.data.working.plan_features;
  return {doors:[...root.querySelectorAll('[data-door-id]')].map(e=>{
   const b=e.getBoundingClientRect(),s=getComputedStyle(e);
   return {id:e.getAttribute('data-door-id'),visible:b.width>0&&b.height>0&&s.visibility!=='hidden'&&s.display!=='none',arcs:e.querySelectorAll('path[d*=" A"]').length,openLeaves:e.querySelectorAll('[data-door-part="open-leaf"]').length,closedLeaves:e.querySelectorAll('[data-door-part="closed-leaf"]').length,jambs:e.querySelectorAll('[data-door-part="jamb"]').length};
  }), kitchen:features.find(f=>f.entity_id==='kitchen-entry'&&f.kind==='door_opening_symbol')?.swing?.status, entrance:features.find(f=>f.entity_id==='entrance-main-door'&&f.kind==='door_opening_symbol')?.swing?.status};
 });
 result.measuredStops=measuredStops;
 fs.writeFileSync(out+'/door-report.json',JSON.stringify(result,null,2));
 await page.screenshot({path:out+'/door-plan.png',animations:'disabled',timeout:30000});
 result.clearDimensions=await frame.evaluate(()=>window.twinGeometry.data.working.architectural_plan.room_dimensions.filter(d=>[1,2,5,6,7,8].includes(d.room_id)).map(d=>({room_id:d.room_id,kind:d.dimension_kind,offset:d.display_offset_mm})));
 assert.equal(result.clearDimensions.length,12);
 assert.ok(result.clearDimensions.every(d=>d.kind==='actual_floor_cross_section'&&d.offset===0),'Published clear room sections do not match the corrected model');
 const skirting=await frame.evaluate(()=>{
  const r=window.twinGeometry.database.records,c=r.living_wardrobe_geometry_audit.entry_cupboard;
  const pts=r.photo_objects.find(q=>q.id===13101).plan_rings.flat(),x=Math.min(...pts.map(p=>p[0])),X=Math.max(...pts.map(p=>p[0])),y=c.working_closed_frame_plane_y_mm;
  const runs=r.architecture.filter(q=>['entrance-photo-baseboards','common-baseboard-3'].includes(q.id)).flatMap(q=>q.runs);
  return runs.filter(q=>Math.abs(q.a[1]-y)<.1&&Math.abs(q.b[1]-y)<.1).map(q=>Math.min(Math.max(q.a[0],q.b[0]),X)-Math.max(Math.min(q.a[0],q.b[0]),x));
 });
 assert.ok(skirting.length&&skirting.every(v=>v<.1),'Published skirting crosses cupboard doors');
 result.cupboardSkirtingOverlap=skirting;
 await page.screenshot({path:out+'/plan.png',animations:'disabled',timeout:30000});
 assert.deepEqual(result.doors.map(d=>d.id).sort(),expected);
 assert.ok(result.doors.every(d=>d.visible),'Hidden door');
 for(const d of result.doors){assert.equal(d.jambs,2,'Door must have two frame jambs: '+d.id);assert.equal(d.openLeaves+d.closedLeaves,1,'Door must have exactly one leaf: '+d.id);assert.equal(d.arcs,d.openLeaves,'Only swinging doors have an arc: '+d.id);if(d.id!=='balcony-door-2')assert.equal(d.openLeaves,1,'Swing door must not show a closed duplicate: '+d.id);}
 assert.equal(result.kitchen,'owner_confirmed_inward_right_schematic_angle');
 assert.equal(result.entrance,'owner_confirmed_outward_right_schematic_angle');
 for(const id of ['kitchen-entry','entrance-main-door'])assert.ok(result.doors.find(d=>d.id===id).arcs>0,'Missing swing arc '+id);
 const wardrobe=await frame.evaluate(()=>{
  const {data,database}=window.twinGeometry,r=database.records;
  const room=r.rooms.find(q=>q.id===9),corner=r.architecture.find(q=>q.id==='face-3439785');
  const reference=r.living_wardrobe_geometry_audit.wardrobe_length_reference,start=reference.corner_world_xy_mm[1],sideYs=corner.triangles.flat().map(p=>p[1]);
  const living=r.rooms.find(q=>q.id===5),floor=r.floors.find(q=>q.id===living.geometry.floor_id),north=Math.max(...floor.rings.flat().map(p=>p[1]));
  const plan=data.working.architectural_plan;
  const far=plan.wall_sections.find(w=>w.id==='unverified-section-3');
  const farY=Math.max(...far.rings.flat().map(p=>p[1]));
  const dimension=plan.room_dimensions.find(d=>d.id===-9201);
  const ceiling=data.working.surfaces.filter(s=>s.entity_id==='ceiling-room-9').flatMap(s=>s.pts);
  return {length:farY-start,mainDepth:north-farY,referenceOnSide:start>=Math.min(...sideYs)-.01&&start<=Math.max(...sideYs)+.01,referenceVerified:reference.physical_corner_verified,dimension:dimension.length_mm,clearLength:room.geometry.cabinet_reconstruction.internal_length_model_mm,
   ceilingMatchesFarInside:Math.abs(Math.max(...ceiling.map(p=>p[1]))-Math.min(...far.rings.flat().map(p=>p[1])))<.001};
 });
 assert.ok(Math.abs(wardrobe.length-2635)<.001);
 assert.ok(Math.abs(wardrobe.mainDepth-3657)<.001,'Published physical living depth must be 3657');
 assert.ok(wardrobe.referenceOnSide&&wardrobe.referenceVerified===false,'Provisional datum must remain explicitly unverified');
 assert.equal(wardrobe.dimension,2635);
 assert.ok(wardrobe.clearLength>1950&&wardrobe.ceilingMatchesFarInside);
 result.wardrobe=wardrobe;
 await frame.locator('#roomfocus').selectOption('9');
 for(const length of ['1240','780','615','2635','1610']){
  await frame.locator('#plan .dim-number').filter({hasText:new RegExp('^'+length+'$')}).first().waitFor({state:'visible',timeout:30000});
 }
 await page.screenshot({path:out+'/wardrobe-plan.png',animations:'disabled',timeout:30000});
 await page.screenshot({path:out+'/zone-5-wardrobe-plan.png',animations:'disabled',timeout:30000});
 // Focused evidence for zone 7 using the existing canonical plan.
 await frame.locator('#roomfocus').selectOption('5');
 await frame.locator('#plan [data-layer="canonical-wall-boundary"]').waitFor({state:'visible',timeout:30000});
 await page.screenshot({path:out+'/zone-7-living-plan.png',animations:'disabled',timeout:30000});
 await page.screenshot({path:out+'/zone-1-living-plan.png',animations:'disabled',timeout:30000});
 await page.screenshot({path:out+'/zone-6-living-plan.png',animations:'disabled',timeout:30000});
 await page.screenshot({path:out+'/zone-8-living-plan.png',animations:'disabled',timeout:30000});

 const threeNav=frame.locator('#nav').getByText(/3D|3Д|Трёхмерная/i,{exact:false}).first();
 await threeNav.click({timeout:60000});
 await frame.waitForFunction(()=>typeof window.homeTwinInspection?.door==='function',undefined,{timeout:120000});
 const kitchen=await frame.evaluate(()=>{
  const id='kitchen-entry',api=window.homeTwinInspection;
  const {swing}=window.twinGeometry.data.working.plan_features.find(f=>f.entity_id===id&&f.kind==='door_opening_symbol');
  const closed=api.door(id,false),open=api.door(id,true);
  api.door(id,false);
  return {closed,open,expectedClosed:swing.points[1],expectedOpen:swing.points[2]};
 });
 for(const [state,expected] of [[kitchen.closed,kitchen.expectedClosed],[kitchen.open,kitchen.expectedOpen]]){
  assert.equal(state.glError,0);
  assert.ok(state.batches>0,'Kitchen leaf has no movable 3D surfaces');
  assert.ok(Math.hypot(...state.endpoint.map((v,i)=>v-expected[i]))<.01,'Kitchen leaf disagrees with the published plan');
 }
 result.kitchenMotion=kitchen;
 // Living door has an open-base mesh, unlike the closed-base kitchen leaf.
 // Exercise both WebGL states and preserve the unresolved collision evidence.
 const livingMotion=await frame.evaluate(()=>{
  const id='living-entry',api=window.homeTwinInspection;
  const r=window.twinGeometry.database.records;
  const {swing}=r.plan_features.find(f=>f.entity_id===id&&f.kind==='door_opening_symbol');
  const closed=api.door(id,false),open=api.door(id,true);
  return {closed,open,expectedClosed:swing.points[1],expectedOpen:swing.points[2],collision:r.living_door_swing_audit};
 });
 for(const [state,expected] of [[livingMotion.closed,livingMotion.expectedClosed],[livingMotion.open,livingMotion.expectedOpen]]){
  assert.equal(state.glError,0);
  assert.ok(state.batches>0,'Living leaf has no movable 3D surfaces');
  assert.ok(Math.hypot(...state.endpoint.map((v,i)=>v-expected[i]))<.01,'Living leaf disagrees with the published plan');
 }
 assert.ok(livingMotion.collision&&livingMotion.collision.field_verified===false,'Missing living door clearance diagnostic');
 result.livingMotion=livingMotion;
 // The unlocked production WebGL scene can take longer to capture on
 // software-rendered CI. Keep the actual screenshot mandatory and bounded.
 await page.screenshot({path:out+'/living-door-open.png',animations:'disabled',timeout:120000});

 // Zone 5: actual cupboard/wardrobe context. Both cameras stay in
 // the clean floor and furniture remains present. A covered contact is
 // recorded as occluded, not misreported as a verified visible surface.
 result.zone5=await frame.evaluate(()=>{
  const a=window.homeTwinInspection,r=window.twinGeometry.database.records,j=r.wardrobe_right_contact_audit,x=j.x_mm,Y=j.y_mm[1],z=j.z_mm[0],front=r.living_entrance_front_audit.front_y_mm;
  const views=[
   {room:9,name:'wardrobe-right-return',pos:[x-780,Y+1450,z+1400],target:[x,Y+100,z+1250],fov:96},
   {room:3,name:'corridor-cupboard-right',pos:[x-1200,front-1200,z+1400],target:[x-50,front,z+1250],fov:85}
  ];
  const inside=(p,ring)=>{let hit=false;for(let i=0,k=ring.length-1;i<ring.length;k=i++){const A=ring[i],B=ring[k];if((A[1]>p[1])!==(B[1]>p[1])&&p[0]<(B[0]-A[0])*(p[1]-A[1])/(B[1]-A[1])+A[0])hit=!hit;}return hit;};
  return views.map(v=>{
   const f=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===v.room).geometry.floor_id);
   if(!f.rings.reduce((hit,ring)=>hit!==inside(v.pos,ring),false))throw Error('Zone 5 camera outside clean floor '+v.name);
   a.selectRoom(v.room);
   const dx=v.target[0]-v.pos[0],dy=v.target[1]-v.pos[1],dz=v.target[2]-v.pos[2],d=Math.hypot(dx,dy);
   const state=a.camera({pos:v.pos,yaw:Math.atan2(dy,dx),pitch:Math.atan2(dz,d),fov:v.fov});
   const capture=a.capture({reuseRenderedFrame:true}),viewport=a.viewport();
   const center=a.pick(Math.floor(viewport.width/2),Math.floor(viewport.height/2));
   return {name:v.name,target:v.target,center,state,capture,verticalCoverageMm:2*d*Math.tan(v.fov*Math.PI/360),targetHitDistanceMm:center?Math.hypot(...center.pointMm.map((p,i)=>p-v.target[i])):null};
  });
 });
 for(const v of result.zone5){
  assert.equal(v.state.glError,0);
  assert.ok(v.state.batches>0&&v.capture.png.startsWith('data:image/png;base64,'));
  assert.ok(v.verticalCoverageMm>2550,'Zone 5 view lacks full height: '+v.name);
  fs.writeFileSync(out+'/zone-5-'+v.name+'.png',Buffer.from(v.capture.png.split(',')[1],'base64'));
  v.capture={width:v.capture.width,height:v.capture.height,pose:v.capture.pose};
  assert.ok(v.center&&v.center.pointMm.every(Number.isFinite),'Zone 5 missing diagnostic center ray '+v.name);
 }

 // C05: the two actual new upper strips, not the nearby furniture.
 // A high inspection camera is necessary for the side above the doorway.
 // Do not change visibility or remove furniture to obtain either shot.
 result.zone5Upper=await frame.evaluate(()=>{
  const inspection=window.homeTwinInspection,r=window.twinGeometry.database.records,a=r.large_cupboard_outer_height_audit;
  const makeViews=function(a){
 const z=a.archive_top_z_mm+a.extension_mm/2,side=a.faces.find(f=>f.id==='face-3439785'),front=a.faces.find(f=>f.id==='entry-cupboard-left-front-upper-return');
 if(!side||!front||!(a.extension_mm>0))throw Error('Zone 5 upper geometry sources missing');
 const middle=f=>(f.span_mm[0]+f.span_mm[1])/2;
 const S=[side.plane_mm,middle(side),z],F=[middle(front),front.plane_mm,z];
 const h=a.hall_header,H=[middle(h),h.plane_mm,z];
 return [
  {name:'outer-side-upper',entity:side.id,target:S,pos:[S[0]-600,S[1]-500,a.ceiling_z_mm-60],fov:55},
  {name:'front-return-upper',entity:front.id,target:F,pos:[F[0]-600,F[1]-1100,a.floor_z_mm+1600],fov:55},
  {name:'hall-header-upper',entity:h.id,target:H,pos:[h.span_mm[0]+400,h.plane_mm-700,a.floor_z_mm+1600],fov:55}
 ];
};
  const views=makeViews(a),floor=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===3).geometry.floor_id);
  const inside=(p,ring)=>{let hit=false;for(let i=0,k=ring.length-1;i<ring.length;k=i++){const A=ring[i],B=ring[k];if((A[1]>p[1])!==(B[1]>p[1])&&p[0]<(B[0]-A[0])*(p[1]-A[1])/(B[1]-A[1])+A[0])hit=!hit;}return hit;};
  return views.map(v=>{
   if(!floor.rings.reduce((h,ring)=>h!==inside(v.pos,ring),false)||v.pos[2]<=a.floor_z_mm||v.pos[2]>=a.ceiling_z_mm)throw Error('C05 upper camera outside corridor '+v.name);
   inspection.selectRoom(3);
   const dx=v.target[0]-v.pos[0],dy=v.target[1]-v.pos[1],dz=v.target[2]-v.pos[2];
   const state=inspection.camera({pos:v.pos,yaw:Math.atan2(dy,dx),pitch:Math.atan2(dz,Math.hypot(dx,dy)),fov:v.fov});
   const capture=inspection.capture({reuseRenderedFrame:true}),viewport=inspection.viewport(),center=inspection.pick(Math.floor(viewport.width/2),Math.floor(viewport.height/2));
   return {...v,state,capture,center,targetHitDistanceMm:center?Math.hypot(...center.pointMm.map((p,i)=>p-v.target[i])):null,stripZ:[a.archive_top_z_mm,a.ceiling_z_mm]};
  });
 });
 for(const v of result.zone5Upper){
  assert.equal(v.state.glError,0);
  assert.ok(v.state.batches>0&&v.capture.png.startsWith('data:image/png;base64,'));
  fs.writeFileSync(out+'/zone-5-'+v.name+'.png',Buffer.from(v.capture.png.split(',')[1],'base64'));
  v.capture={width:v.capture.width,height:v.capture.height,pose:v.capture.pose};
  if(v.name==='outer-side-upper'){
   // Preserve the exact old camera for visual comparison. The repaired
   // hall header must now intercept its ray before the side behind it.
   const h=await frame.evaluate(()=>window.twinGeometry.database.records.large_cupboard_outer_height_audit.hall_header);
   const p=v.center?.pointMm,d=v.target.map((x,j)=>x-v.pos[j]),t=(h.plane_mm-v.pos[1])/d[1],expected=v.pos.map((x,j)=>x+t*d[j]);
   assert.ok(t>0&&t<1&&p&&Math.hypot(...p.map((x,j)=>x-expected[j]))<2&&Math.abs(p[1]-h.plane_mm)<.002&&p[0]>h.span_mm[0]&&p[0]<h.span_mm[1]&&p[2]>h.z_mm[0]&&p[2]<h.z_mm[1],'C05 repaired header must occlude old camera ray '+JSON.stringify(v.center));
   v.expectedOcclusion={entity:h.id,expected,actual:p};
  }else{
  assert.ok(v.center&&v.targetHitDistanceMm<8&&v.center.pointMm[2]>v.stripZ[0]&&v.center.pointMm[2]<v.stripZ[1],'C05 upper strip occluded or missing '+v.name+': '+JSON.stringify(v.center));
  }
 }

 // C05: reproduce the four previously green gap pixels by projecting
 // physical points just above the old header top into the original camera.
 // Check actual GPU intersection and actual rendered pixel color.
 result.zone5HeaderSeam=await frame.evaluate(async view=>{
  const inspection=window.homeTwinInspection,a=window.twinGeometry.database.records.large_cupboard_outer_height_audit,h=a.hall_header;
  if(!h)throw Error('C05 hall header audit missing');
  inspection.selectRoom(3);
  // Diagnostic state includes orthoHeight:0 for perspective; omit it when replaying.
  const {pos,yaw,pitch,fov}=view.state.pose,pose={pos,yaw,pitch,fov},state=inspection.camera(pose),capture=inspection.capture({reuseRenderedFrame:true});
  const im=new Image();im.src=capture.png;await im.decode();
  const canvas=document.createElement('canvas');canvas.width=im.width;canvas.height=im.height;
  const ctx=canvas.getContext('2d');ctx.drawImage(im,0,0);
  // Exact original pixels, with unchanged camera and viewport.
  if(canvas.width!==1028||canvas.height!==1000)throw Error('C05 historical pixel viewport changed');
  const probes=[[20,490],[80,490],[150,495],[230,495]].map(([x,y])=>{
   const hit=inspection.pick(x,y),rgb=Array.from(ctx.getImageData(x,y,1,1).data).slice(0,3);
   return {x,y,hit,rgb};
  });
  return {state,header:h,probes};
 },result.zone5Upper.find(v=>v.name==='outer-side-upper'));
 assert.equal(result.zone5HeaderSeam.state.glError,0);
 for(const q of result.zone5HeaderSeam.probes){
  const h=result.zone5HeaderSeam.header,p=q.hit?.pointMm;
  assert.ok(p&&Math.abs(p[1]-h.plane_mm)<.002&&p[0]>h.span_mm[0]&&p[0]<h.span_mm[1]&&p[2]>h.z_mm[0]&&p[2]<h.z_mm[1],'C05 hall header ray still sees through old gap: '+JSON.stringify(q));
  assert.ok(Math.min(...q.rgb)>100&&Math.max(...q.rgb)-Math.min(...q.rgb)<16,'C05 hall header pixel still green/dark: '+JSON.stringify(q));
 }

 // Zone 8: inspect the two finished sides of the common partition
 // and the corridor return in the actual published scene.
 result.zone8=await frame.evaluate(()=>{
  const a=window.homeTwinInspection,r=window.twinGeometry.database.records,j=r.north_facade_junction_audit;
  const pts=r.architecture.find(q=>q.id===j.id).triangles.flat(),x=Math.min(...pts.map(p=>p[0])),X=Math.max(...pts.map(p=>p[0])),y=Math.min(...pts.map(p=>p[1])),z=Math.min(...pts.map(p=>p[2]));
  const near=r.office_living_partition_audit.common_near_y_mm;
  const views=[
   {room:4,name:'office-north-return',pos:[x-1600,y-1350,z+1400],target:[x,y-50,z+1250],fov:76},
   {room:5,name:'living-north-return',pos:[X+1750,y-1400,z+1400],target:[X,y-50,z+1250],fov:72},
   {room:3,name:'corridor-office-return',pos:[x-500,near-1700,z+1400],target:[x-25,near,z+1250],fov:82}
  ];
  const inside=(p,ring)=>{let hit=false;for(let i=0,k=ring.length-1;i<ring.length;k=i++){const A=ring[i],B=ring[k];if((A[1]>p[1])!==(B[1]>p[1])&&p[0]<(B[0]-A[0])*(p[1]-A[1])/(B[1]-A[1])+A[0])hit=!hit;}return hit;};
  return views.map(v=>{
   const f=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===v.room).geometry.floor_id);
   if(!f.rings.reduce((hit,ring)=>hit!==inside(v.pos,ring),false))throw Error('Zone 8 camera outside clean floor '+v.name);
   a.selectRoom(v.room);
   const dx=v.target[0]-v.pos[0],dy=v.target[1]-v.pos[1],dz=v.target[2]-v.pos[2],d=Math.hypot(dx,dy);
   const state=a.camera({pos:v.pos,yaw:Math.atan2(dy,dx),pitch:Math.atan2(dz,d),fov:v.fov});
   const capture=a.capture({reuseRenderedFrame:true}),viewport=a.viewport();
   const center=a.pick(Math.floor(viewport.width/2),Math.floor(viewport.height/2));
   return {name:v.name,target:v.target,center,state,capture,verticalCoverageMm:2*d*Math.tan(v.fov*Math.PI/360)};
  });
 });
 for(const v of result.zone8){
  assert.equal(v.state.glError,0);
  assert.ok(v.state.batches>0&&v.capture.png.startsWith('data:image/png;base64,'));
  assert.ok(v.verticalCoverageMm>2550,'Zone 8 view lacks full height: '+v.name);
  fs.writeFileSync(out+'/zone-8-'+v.name+'.png',Buffer.from(v.capture.png.split(',')[1],'base64'));
  v.capture={width:v.capture.width,height:v.capture.height,pose:v.capture.pose};
  assert.ok(v.center&&v.center.pointMm.every(Number.isFinite),'Zone 8 missing diagnostic center ray '+v.name);
 }

 // The old partition cap edge was visible as a dotted light line below
 // the new ceiling. Compare the projected edge against the same flat
 // painted wall six pixels lower, not against the actual cornice.
 const northShot=fs.readFileSync(out+'/zone-8-living-north-return.png').toString('base64');
 result.zone8CapDiagnostic=await frame.evaluate(async png=>{
  const r=window.twinGeometry.database.records,cap=r.architecture.find(q=>q.id==='face-3437857').living_height_partition_cap;
  if(!cap)return {applicable:false};
  const image=new Image();image.src='data:image/png;base64,'+png;await image.decode();
  if(image.width!==1028||image.height!==1000)throw Error('Zone 8 cap regression reference viewport');
  const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
  const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
  const data=ctx.getImageData(0,0,image.width,image.height).data;
  const rgb=(x,y,k)=>data[4*(y*image.width+x)+k];
  let glintColumns=0;
  // Fixed camera from actual published north-return evidence.
  for(let x=280;x<520;x++){
   const y=Math.round((101.9+42)/(526.6-165.6)*(x-165.6)-42);
   let bright=false;for(let j=Math.max(0,y-2);j<=y+2;j++)if([0,1,2].some(k=>rgb(x,j,k)>rgb(x,y+6,k)+4))bright=true;
   if(bright)glintColumns++;
  }
  if(glintColumns)throw Error('Zone 8 buried partition cap edge glints: '+glintColumns);
  return {applicable:true,source_id:'face-3437857',glintColumns,referenceBeforeColumns:104};
 },northShot);

 // Zone 6: actual full-height views of the small cupboard pier from
 // corridor and living room. Never remove furniture or other real objects.
 result.zone6=await frame.evaluate(()=>{
  const a=window.homeTwinInspection,r=window.twinGeometry.database.records,j=r.living_corner_junction_audit.left_cupboard;
  const [x,X]=j.x_mm,[y,Y]=j.y_mm,mid=(x+X)/2,front=r.living_entrance_front_audit.front_y_mm;
  const z=Math.min(...r.architecture.find(q=>q.id==='face-3439833').triangles.flat().map(p=>p[2]));
  const views=[
   {room:3,name:'corridor-pier',pos:[mid+150,front-1240,z+1400],target:[mid,front,z+1250],fov:96},
   {room:5,name:'living-return',pos:[mid-400,Y+1800,z+1400],target:[mid,Y,z+1250],fov:75}
  ];
  const inside=(p,ring)=>{let hit=false;for(let i=0,k=ring.length-1;i<ring.length;k=i++){const A=ring[i],B=ring[k];if((A[1]>p[1])!==(B[1]>p[1])&&p[0]<(B[0]-A[0])*(p[1]-A[1])/(B[1]-A[1])+A[0])hit=!hit;}return hit;};
  return views.map(v=>{
   const f=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===v.room).geometry.floor_id);
   if(!f.rings.reduce((hit,ring)=>hit!==inside(v.pos,ring),false))throw Error('Zone 6 camera outside clean floor '+v.name);
   a.selectRoom(v.room);
   const dx=v.target[0]-v.pos[0],dy=v.target[1]-v.pos[1],dz=v.target[2]-v.pos[2],d=Math.hypot(dx,dy);
   const state=a.camera({pos:v.pos,yaw:Math.atan2(dy,dx),pitch:Math.atan2(dz,d),fov:v.fov});
   const capture=a.capture({reuseRenderedFrame:true}),viewport=a.viewport();
   const center=a.pick(Math.floor(viewport.width/2),Math.floor(viewport.height/2));
   return {name:v.name,target:v.target,center,state,capture,verticalCoverageMm:2*d*Math.tan(v.fov*Math.PI/360)};
  });
 });
 for(const v of result.zone6){
  assert.equal(v.state.glError,0);
  assert.ok(v.state.batches>0&&v.capture.png.startsWith('data:image/png;base64,'));
  assert.ok(v.verticalCoverageMm>2550,'Zone 6 view lacks full height: '+v.name);
  fs.writeFileSync(out+'/zone-6-'+v.name+'.png',Buffer.from(v.capture.png.split(',')[1],'base64'));
  v.capture={width:v.capture.width,height:v.capture.height,pose:v.capture.pose};
  // Keep the actual hit for manual occlusion assessment; require a valid ray.
  assert.ok(v.center&&v.center.pointMm.every(Number.isFinite),'Zone 6 missing diagnostic center ray '+v.name);
 }

 // Zone 1: actual published WebGL, from both adjoining rooms. Poses are
 // diagnostics derived from the two existing clean floor polygons.
 result.zone1=await frame.evaluate(()=>{
  const a=window.homeTwinInspection,r=window.twinGeometry.database.records,n=r.living_corner_junction_audit.north;
  const face=r.architecture.find(q=>q.id==='face-3434656'),pts=face.triangles.flat(),bx=pts[0][0],z=Math.min(...pts.map(p=>p[2]));
  const living=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===5).geometry.floor_id),lx=Math.max(...living.rings.flat().map(p=>p[0])),ly=Math.max(...living.rings.flat().map(p=>p[1]));
  const views=[
   {room:5,name:'living-corner',pos:[lx-1500,ly-1700,z+1400],target:[lx,ly-100,z+1250],fov:70},
   {room:8,name:'balcony-return',pos:[bx+1700,n.balcony_return_end_y_mm-700,z+1400],target:[bx,n.balcony_return_end_y_mm-160,z+1250],fov:85}
  ];
  const inside=(p,ring)=>{let hit=false;for(let i=0,k=ring.length-1;i<ring.length;k=i++){const A=ring[i],B=ring[k];if((A[1]>p[1])!==(B[1]>p[1])&&p[0]<(B[0]-A[0])*(p[1]-A[1])/(B[1]-A[1])+A[0])hit=!hit;}return hit;};
  return views.map(v=>{
   const f=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===v.room).geometry.floor_id);
   if(!f.rings.reduce((hit,ring)=>hit!==inside(v.pos,ring),false))throw Error('Zone 1 camera outside clean floor '+v.name);
   a.selectRoom(v.room);
   const dx=v.target[0]-v.pos[0],dy=v.target[1]-v.pos[1],dz=v.target[2]-v.pos[2],d=Math.hypot(dx,dy);
   const state=a.camera({pos:v.pos,yaw:Math.atan2(dy,dx),pitch:Math.atan2(dz,d),fov:v.fov});
   const capture=a.capture({reuseRenderedFrame:true}),viewport=a.viewport();
   const center=a.pick(Math.floor(viewport.width/2),Math.floor(viewport.height/2));
   return {name:v.name,target:v.target,center,state,capture,verticalCoverageMm:2*d*Math.tan(v.fov*Math.PI/360)};
  });
 });
 for(const v of result.zone1){
  assert.equal(v.state.glError,0);
  assert.ok(v.state.batches>0&&v.capture.png.startsWith('data:image/png;base64,'));
  assert.ok(v.verticalCoverageMm>2550,'Zone 1 view lacks full height: '+v.name);
  fs.writeFileSync(out+'/zone-1-'+v.name+'.png',Buffer.from(v.capture.png.split(',')[1],'base64'));
  v.capture={width:v.capture.width,height:v.capture.height,pose:v.capture.pose};
  assert.ok(v.center&&Math.hypot(...v.center.pointMm.map((p,i)=>p-v.target[i]))<100,'Zone 1 target occluded or camera missed: '+v.name+' '+JSON.stringify(v.center));
 }

 // Capture full-height context for zone 7, rather than a close-up of
 // an isolated vertical seam. Camera poses are diagnostics, not surveys.
 result.zone7=await frame.evaluate(()=>{
  const a=window.homeTwinInspection,r=window.twinGeometry.database.records;
  const c=r.living_straight_corner_audit,x=c.new_inside_x_mm,y=c.range_y_mm[0],mid=(c.range_y_mm[0]+c.range_y_mm[1])/2;
  const floor=r.architecture.find(q=>q.id==='floor-room-5'),z=floor.triangles[0][0][2];
  const inside=(p,ring)=>{let hit=false;for(let i=0,k=ring.length-1;i<ring.length;k=i++){const A=ring[i],B=ring[k];if((A[1]>p[1])!==(B[1]>p[1])&&p[0]<(B[0]-A[0])*(p[1]-A[1])/(B[1]-A[1])+A[0])hit=!hit;}return hit;};
  const views=[
   {room:5,name:'living-context',pos:[x+1600,y+2300,z+1400],target:[x,mid,z+1250],fov:60},
   {room:5,name:'living-oblique',pos:[x+1250,y+1800,z+1400],target:[x,mid,z+1250],fov:75},
   {room:3,name:'corridor-context',pos:[x-700,y-1200,z+1400],target:[x-170,mid-40,z+1250],fov:95}
  ];
  return views.map(v=>{
   const f=r.floors.find(q=>q.id===r.rooms.find(q=>q.id===v.room).geometry.floor_id);
   if(!f.rings.reduce((hit,ring)=>hit!==inside(v.pos,ring),false))throw Error('Zone 7 camera outside clear floor: '+v.name);
   a.selectRoom(v.room);
   const dx=v.target[0]-v.pos[0],dy=v.target[1]-v.pos[1],dz=v.target[2]-v.pos[2],d=Math.hypot(dx,dy);
   const pose={pos:v.pos,yaw:Math.atan2(dy,dx),pitch:Math.atan2(dz,d),fov:v.fov};
   const state=a.camera(pose),capture=a.capture({reuseRenderedFrame:true}),viewport=a.viewport();
   const center=a.pick(Math.floor(viewport.width/2),Math.floor(viewport.height/2));
   return {room:v.room,name:v.name,target:v.target,center,verticalCoverageMm:2*d*Math.tan(v.fov*Math.PI/360),state,capture};
  });
 });
 for(const v of result.zone7){
  assert.equal(v.state.glError,0);
  assert.ok(v.state.batches>0&&v.capture.png.startsWith('data:image/png;base64,'));
  assert.ok(v.verticalCoverageMm>2550,'Zone 7 view lacks full-height context: '+v.name);
  fs.writeFileSync(out+'/zone-7-'+v.name+'.png',Buffer.from(v.capture.png.split(',')[1],'base64'));
  v.capture={width:v.capture.width,height:v.capture.height,pose:v.capture.pose};
  assert.ok(v.center&&Math.hypot(...v.center.pointMm.map((p,i)=>p-v.target[i]))<100,'Zone 7 target occluded or camera missed the corner: '+v.name+' '+JSON.stringify(v.center));
 }

 // Zone 7: reversible A/B test of contact facets in the actual WebGL draw.
 // Do not change the database, CPU geometry, GPU buffers or production viewer.
 const diagnostic=await frame.evaluate(async()=>{
  const a=window.homeTwinInspection,g=window.twinGeometry,r=g.database.records;
  const ids=['face-3438668','face-3439083','face-3439089','face-3439077'];
  const key=pts=>pts.map(p=>p.map(Math.fround).join(',')).sort().join(';');
  const targets=new Map(r.architecture.filter(s=>ids.includes(s.id)).flatMap(s=>s.triangles.map(pts=>[key(pts),s.id])));
  if(targets.size!==5)throw Error('Zone 7 diagnostic: unexpected source facets '+targets.size);
  const c=r.living_straight_corner_audit,x=c.new_inside_x_mm,y=c.range_y_mm[0],mid=(y+c.range_y_mm[1])/2;
  const z=r.architecture.find(q=>q.id==='floor-room-5').triangles[0][0][2],pos=[x+1600,y+2300,z+1400],target=[x,mid,z+1250];
  const dx=target[0]-pos[0],dy=target[1]-pos[1],dz=target[2]-pos[2];
  a.selectRoom(5);a.camera({pos,yaw:Math.atan2(dy,dx),pitch:Math.atan2(dz,Math.hypot(dx,dy)),fov:60});
  const baseline=a.capture({reuseRenderedFrame:true});
  const canvas=document.querySelector('canvas.ht3-canvas'),gl=canvas.getContext('webgl2');
  if(!gl)throw Error('Zone 7 diagnostic requires WebGL2');
  const original=gl.drawArrays,seen=new Map(),cache=new Map();
  gl.drawArrays=function(mode,first,count){
   if(mode!==gl.TRIANGLES||first!==0||count<3||count%3!==0||gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_TYPE)!==gl.FLOAT||gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE)!==16||gl.getVertexAttribOffset(0,gl.VERTEX_ATTRIB_ARRAY_POINTER)!==0)return original.call(this,mode,first,count);
   const buffer=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING);
   if(buffer!==gl.getParameter(gl.ARRAY_BUFFER_BINDING))return original.call(this,mode,first,count);
   let skip=cache.get(buffer);
   if(!skip){
    skip=[];const raw=new ArrayBuffer(count*16);gl.getBufferSubData(gl.ARRAY_BUFFER,0,new Uint8Array(raw));
    const v=new Float32Array(raw);
    for(let i=0;i<count;i+=3){
     const pts=[i,i+1,i+2].map(j=>[v[j*4],v[j*4+1],v[j*4+2]]);
     const id=targets.get(key(pts));if(id)skip.push({i,id});
    }
    cache.set(buffer,skip);
   }
   let start=0;
   for(const {i,id} of skip){
    if(i>start)original.call(this,mode,start,i-start);
    start=i+3;seen.set(id,(seen.get(id)||0)+1);
   }
   if(start<count)original.call(this,mode,start,count-start);
  };
  let variant;
  try{variant=a.capture();}finally{gl.drawArrays=original;}
  const restored=a.capture();
  if(restored.png!==baseline.png)throw Error('Zone 7 diagnostic did not restore baseline');
  const hits=Object.fromEntries(seen);
  if(Object.keys(hits).length)throw Error('Zone 7 internal archive contacts reached GPU: '+JSON.stringify(hits));
  async function pixels(frame){
   const image=new Image();image.src=frame.png;await image.decode();
   const c=document.createElement('canvas');c.width=frame.width;c.height=frame.height;
   const ctx=c.getContext('2d');ctx.drawImage(image,0,0);return ctx.getImageData(0,0,c.width,c.height).data;
  }
  const b=await pixels(baseline),v=await pixels(variant);let changedPixels=0,minX=Infinity,minY=Infinity,maxX=-1,maxY=-1;
  for(let i=0;i<b.length;i+=4){if(b[i]===v[i]&&b[i+1]===v[i+1]&&b[i+2]===v[i+2]&&b[i+3]===v[i+3])continue;changedPixels++;const x=(i/4)%baseline.width,y=Math.floor(i/4/baseline.width);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
  if(changedPixels)throw Error('Zone 7 excluding internal contacts still changes pixels');
  // Reference camera and viewport from the causal A/B experiment.
  if(baseline.width!==1028||baseline.height!==1000)throw Error('Zone 7 pixel regression needs the reference viewport');
  let seamPixels=0;
  for(let y=150;y<750;y++)for(let x=535;x<568;x++){
   const j=4*(y*baseline.width+x),ref=4*(y*baseline.width+550);
   if([0,1,2].some(k=>Math.abs(b[j+k]-b[ref+k])>2))seamPixels++;
  }
  for(let y=860;y<889;y++)for(let x=555;x<565;x++){
   const j=4*(y*baseline.width+x),ref=4*(y*baseline.width+565);
   if([0,1,2].some(k=>Math.abs(b[j+k]-b[ref+k])>2))seamPixels++;
  }
  if(seamPixels)throw Error('Zone 7 visible seam pixels: '+seamPixels);
  let edgeGlints=0;
  for(let y=150;y<820;y++)for(let x=485;x<492;x++){
   const j=4*(y*baseline.width+x),l=4*(y*baseline.width+480),r=4*(y*baseline.width+495);
   if([0,1,2].some(k=>b[j+k]>Math.max(b[l+k],b[r+k])+2))edgeGlints++;
  }
  if(edgeGlints)throw Error('Zone 7 perpendicular edge glints: '+edgeGlints);
  return {hits,sourceIds:ids,baseline:baseline.png,variant:variant.png,restored:true,changedPixels,seamPixels,edgeGlints,changedBounds:changedPixels?[minX,minY,maxX,maxY]:null};
 });
 for(const key of ['baseline','variant']){
  fs.writeFileSync(out+'/zone-7-contact-'+key+'.png',Buffer.from(diagnostic[key].split(',')[1],'base64'));
  delete diagnostic[key];
 }
 result.zone7ContactDiagnostic=diagnostic;
 result.balconyRailing=railing;
 const browserHashes=Object.fromEntries(await Promise.all(assets.map(async n=>[n,loaded[n]?await loaded[n]:'not loaded'])));
 publication.browserHashes=browserHashes;
 publication.status=assets.every(n=>browserHashes[n]===expectedHashes[n])?'browser-matched':'browser-mismatch';
 savePublication();
 assert.deepEqual(browserHashes,expectedHashes,'Browser actually loaded a different revision');
 result.assetSha256=browserHashes;
 result.commit=process.env.GITHUB_SHA||null;
 fs.writeFileSync(out+'/report.json',JSON.stringify(result,null,2));
 console.log('PUBLISHED_DOORS',JSON.stringify(result));
 console.log('PASS: all eight published doors, confirmed entrance/kitchen plan swings and kitchen WebGL rotation');
} finally { await browser.close(); }
