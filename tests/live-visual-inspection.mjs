import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {checkReference,within} from './visual-reference.mjs';
import {compareBathTileProfile} from './bath-tile-photo-profile.mjs';
const root=path.resolve(fileURLToPath(new URL('../',import.meta.url)));
const out=path.join(root,'live-inspection-output');
fs.mkdirSync(out,{recursive:true});
const db=JSON.parse(fs.readFileSync(path.join(root,'apartment-db.json'),'utf8'));
const report={revision:db.revision,commit:process.env.GITHUB_SHA||null,liveChecked:false,checks:[],errors:[],photoMatch:'not-verified',referenceBaseline:'not-verified'};
let browser,server,page,frame;
let stage='startup';
report.browserEvents=[];
const note=(type,message)=>{report.browserEvents.push({stage,type,message:String(message).slice(0,800)});if(report.browserEvents.length>100)report.browserEvents.shift();};
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'};
function saveReport(){fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));}
function record(name,detail){
 report.checks.push({name,detail});
 saveReport();
 console.log('INSPECTION_CHECK '+name);
}
function medianPitch(a){const d=a.slice(1).map((v,i)=>v-a[i]).filter(v=>v>20).sort((a,b)=>a-b);return d.length?d[Math.floor(d.length/2)]:null;}
try{
 const password=process.env.HOME_TWIN_PASSWORD;
 assert.ok(password,'BLOCKED: HOME_TWIN_PASSWORD is not configured; encrypted production interface cannot be opened. No fallback is accepted.');
 server=http.createServer((req,res)=>{try{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const rel=pathname==='/'?'index.html':pathname.slice(1),file=path.resolve(root,rel);
  if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
 }catch{res.writeHead(404);res.end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url=process.env.HOME_TWIN_INSPECTION_URL||('http://127.0.0.1:'+server.address().port+'/');
 report.url=url;
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
 page.on('pageerror',e=>{report.errors.push(e.message);note('pageerror',e.message);});
 page.on('console',m=>{
  if(['warning','error'].includes(m.type()))note(m.type(),m.text());
  if(m.text().startsWith('INSPECTION_TIMING '))console.log(m.text());
 });
 page.on('requestfailed',q=>note('requestfailed',new URL(q.url()).pathname+' '+q.failure()?.errorText));
 page.on('response',q=>{if(q.status()>=400)note('http',q.status()+' '+new URL(q.url()).pathname);});
 stage='login page';
 await page.goto(url,{waitUntil:'domcontentloaded'});
 stage='unlock';
 await page.locator('#password').fill(password);await page.locator('#unlock button').click();
 const iframe=page.locator('iframe[title="Home Twin"]');await iframe.waitFor({timeout:60000});
 frame=await (await iframe.elementHandle()).contentFrame();assert.ok(frame);
 stage='iframe initialization';
 await frame.waitForLoadState('domcontentloaded',{timeout:90000});
 const state=()=>frame.evaluate(()=>({ready:document.readyState,nav:typeof window.twinNavigate,working:typeof window.HomeTwinWorking,geometry:!!window.twinGeometry,walk:typeof window.HomeTwinWalk,inspection:!!window.homeTwinInspection,controls:[...document.querySelectorAll('#nav button,#nav a')].map(e=>({label:e.textContent.trim().slice(0,70),title:e.title,aria:e.getAttribute('aria-label')})),canvases:document.querySelectorAll('canvas').length}));
 report.initialState=await state();
 stage='inspect architectural drawing';
 const planNav=frame.locator('#nav').getByText(/План|Чертёж|Чертеж/i,{exact:false}).first();
 if(await planNav.isVisible()){
  await planNav.click();
  const plan=frame.locator('#plan');await plan.waitFor({state:'visible',timeout:30000});
  const summary=await frame.evaluate(()=>{
   const root=document.querySelector('#plan'),p=window.twinGeometry.data.working.architectural_plan;
   const boundary=root.querySelector('[data-layer="canonical-wall-boundary"]');
   const doors=[...root.querySelectorAll('[data-door-id]')].map(e=>e.getAttribute('data-door-id'));
   return {edges:boundary?.querySelectorAll('line').length||0,expectedEdges:p.wall_boundary.length,doors,roomLabels:root.querySelectorAll('.room-label').length,dimensions:root.querySelectorAll('.dim-number').length,expectedDimensions:2+p.room_dimensions.filter(d=>d.overview_eligible!==false).length,dimensionRooms:[...new Set(p.room_dimensions.filter(d=>d.overview_eligible!==false).map(d=>d.room_id))].length,viewBox:root.getAttribute('viewBox')};
  });
  assert.equal(summary.edges,summary.expectedEdges,'Rendered wall edge count differs from canonical cut');
  assert.equal(new Set(summary.doors).size,8,'Missing/duplicated door in rendered drawing');
  assert.equal(summary.roomLabels,9);
  assert.equal(summary.dimensions,summary.expectedDimensions,'Rendered dimensions must match the canonical dimension set');
  assert.equal(summary.dimensionRooms,9,'A room lacks a valid main dimension');
  // The plan continuously refreshes its SVG bounds; an element screenshot may wait indefinitely for stability.
  // Capture the actual viewport and verify all door symbols are visible before recording success.
  const visibleDoors=await frame.evaluate(()=>[...document.querySelectorAll('#plan [data-door-id]')].map(e=>{
   const box=e.getBoundingClientRect(),style=getComputedStyle(e);
   return {id:e.getAttribute('data-door-id'),width:box.width,height:box.height,visible:style.visibility!=='hidden'&&style.display!=='none'&&box.width>0&&box.height>0};
  }));
  assert.ok(visibleDoors.every(d=>d.visible),'Hidden or zero-size door: '+JSON.stringify(visibleDoors));
  summary.visibleDoors=visibleDoors;
  assert.equal(visibleDoors.length,8,'Unexpected duplicate door symbols');
  // Capture Chromium's actual composited viewport without Playwright's
  // animation/scroll stabilization, which stalls while the WebGL loop runs.
  const cdp=await page.context().newCDPSession(page);
  let screenshotDeadline;
  try{
   const shot=await Promise.race([
    cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false}),
    new Promise((_,reject)=>{screenshotDeadline=setTimeout(()=>reject(Error('Architectural plan compositor capture timed out')),30000);})
   ]);
   const bytes=Buffer.from(shot.data,'base64');
   assert.ok(bytes.length>1000&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),'Invalid browser plan PNG');
   fs.writeFileSync(path.join(out,'architectural-plan.png'),bytes);
   summary.captureMethod='chromium-compositor';
  }finally{clearTimeout(screenshotDeadline);await cdp.detach();}
  record('architectural-plan',summary);
 }else throw Error('Architectural plan navigation not found');
 stage='open 3D view';
 const nav=frame.locator('#nav').getByText(/3D|3Д|Трёхмерная/i,{exact:false}).first();
 if(await nav.isVisible())await nav.click();
 else if(await frame.evaluate(()=>typeof window.twinNavigate==='function'))await frame.evaluate(()=>window.twinNavigate('three'));
 else throw Error('3D navigation not found: '+JSON.stringify(await state()));
 stage='wait for production inspector';
 await frame.waitForFunction(()=>!!window.homeTwinInspection,undefined,{timeout:120000});
 report.initializedState=await state();
 stage='inspect production scene';
 const api=await frame.evaluate(()=>({geometry:window.homeTwinInspection.geometry(),methods:Object.keys(window.homeTwinInspection)}));
 assert.equal(api.geometry.revision,db.revision,'Viewer revision differs from checkout');
 for(const method of ['camera','selectRoom','meshes','pixels','capture','pick','materials','overview','hide','distance'])assert.ok(api.methods.includes(method),'Missing production inspector method '+method);
 report.interfaceOpened=true;
 if(process.env.HOME_TWIN_KITCHEN_ONLY==='1'){
  report.scope='kitchen-material-only';stage='K03 focused live kitchen floor';
  const canvas=frame.locator('canvas.ht3-canvas');await canvas.waitFor({state:'visible'});
  await canvas.evaluate(el=>{el.style.setProperty('width','640px','important');el.style.setProperty('height','480px','important');});
  await frame.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const q=await frame.evaluate(()=>{
   const a=window.homeTwinInspection,g=window.twinGeometry,r=g.database.records,room=r.rooms.find(x=>x.id===7),f=r.floor_finishes.find(x=>x.id==='kitchen-checkerboard-floor'),[x,y,X,Y]=room.geometry.bounds;
   const source=r.architecture.find(x=>x.id==='face-'+room.geometry.floor_id),z=source.triangles[0][0][2],node=document.getElementById('ht-kitchen-tile-pixels');
   if(!node)throw Error('Missing loaded kitchen atlas');
   const s=JSON.parse(node.textContent);a.selectRoom(7);
   const p={pos:[(x+X)/2,(y+Y)/2,z+1700],yaw:0,pitch:-Math.PI/2,fov:65,orthoHeight:1300},state=a.camera(p);
   const groups=a.meshes(0).filter(m=>m.group?.startsWith('kitchen-tile-')),viewport=a.viewport(),hits=[];
   for(let i=1;i<9;i++)for(let j=1;j<7;j++){const hit=a.pick(viewport.width*i/9,viewport.height*j/7);if(hit?.group?.startsWith('kitchen-tile-'))hits.push(hit.group);}
   const on=a.capture({reuseRenderedFrame:true});
   const renderer=window.htWoodFloor,bind=renderer.bind;
   let off,restored;try{renderer.bind=(gl,program,group)=>bind(gl,program,/^kitchen-tile-(black|white)$/.test(group)?null:group);const offState=a.camera(p);if(offState.glError)throw Error('Fallback WebGL error');off=a.capture({reuseRenderedFrame:true});}finally{renderer.bind=bind;const restore=a.camera(p);if(restore.glError)throw Error('Texture restore WebGL error');restored=a.capture({reuseRenderedFrame:true});}
   const view=a.camera({pos:[(x+X)/2,y+900,z+1450],yaw:Math.PI/2,pitch:-.23,fov:80}),perspective=a.capture({reuseRenderedFrame:true});
   return {state,view,source:{material:s.material,width:s.width,height:s.height,grid:s.grid,joint:s.joint,byteLength:atob(s.data_b64).length},groups,hits,on,off,restored,perspective,canonicalGrid:f.runtime_texture_grid};
  });
  assert.equal(q.state.glError,0);assert.equal(q.view.glError,0);assert.equal(q.source.material,'kitchen-floor-photo-atlas-20261216-r1');
  assert.deepEqual([q.source.width,q.source.height,q.source.byteLength],[128,256,128*256*4]);
  assert.deepEqual(q.source.grid,q.canonicalGrid.grid_mm);assert.equal(q.source.joint[3],3);
  assert.deepEqual(new Set(q.groups.filter(m=>m.visible&&m.vertices>0).map(m=>m.group)),new Set(['kitchen-tile-black','kitchen-tile-white','kitchen-tile-joints']));
  assert.ok(q.hits.includes('kitchen-tile-black')&&q.hits.includes('kitchen-tile-white'),'Camera did not see both tile materials');
  const {PNG}=await import('pngjs'),png=c=>Buffer.from(c.png.split(',')[1],'base64'),on=PNG.sync.read(png(q.on)),off=PNG.sync.read(png(q.off)),restored=PNG.sync.read(png(q.restored));
  assert.deepEqual([on.width,on.height],[off.width,off.height]);let changed=0,restoredResidual=0;
  for(let i=0;i<on.data.length;i+=4){if(Math.max(...[0,1,2].map(j=>Math.abs(on.data[i+j]-off.data[i+j])))>=3)changed++;if(Math.max(...[0,1,2].map(j=>Math.abs(on.data[i+j]-restored.data[i+j])))>=3)restoredResidual++;}
  assert.ok(changed>on.width*on.height*.02,'Photo raster did not change actual GPU pixels');assert.ok(restoredResidual<on.width*on.height*.005,'Texture restoration did not reproduce GPU frame');
  for(const name of ['on','off','restored','perspective'])fs.writeFileSync(path.join(out,'kitchen-'+name+'.png'),png(q[name]));
  await frame.evaluate(()=>window.homeTwinInspection.overview(7));await frame.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await canvas.screenshot({path:path.join(out,'kitchen-overview.png'),timeout:30000});
  record('kitchen-floor-material-focused',{source:q.source,groups:q.groups,hits:q.hits,changedPixels:changed,restoredResidual,pixels:on.width*on.height});
  if(db.records.wall_finishes.some(f=>f.id==='kitchen-sink-wall-graphite')){
   stage='K05 actual kitchen wall finish views';
   const wall=await frame.evaluate(()=>{
    const a=window.homeTwinInspection,r=window.twinGeometry.database.records,room=r.rooms.find(x=>x.id===7),[x,y,X,Y]=room.geometry.bounds,z=r.architecture.find(q=>q.id==='face-'+room.geometry.floor_id).triangles[0][0][2];
    a.selectRoom(7);
    const groups=a.meshes(0).filter(m=>m.group?.startsWith('kitchen-wall-'));
    const views=[
     ['cooking',{pos:[x+1150,y+1780,z+1500],yaw:0,pitch:.03,fov:78}],
     ['sink',{pos:[x+2770,y+2450,z+1500],yaw:-Math.PI/2,pitch:.04,fov:75}],
     ['dining',{pos:[x+2650,y+1780,z+1450],yaw:Math.PI,pitch:0,fov:78}],
     ['window',{pos:[x+1900,y+850,z+1450],yaw:Math.PI/2,pitch:0,fov:78}]
    ].map(([name,pose])=>{const state=a.camera(pose);return {name,state,capture:a.capture({reuseRenderedFrame:true})};});
    return {groups,views};
   });
   const expected=['kitchen-wall-cooking-tile','kitchen-wall-cooking-grout','kitchen-wall-sink-wall-graphite','kitchen-wall-dining-wall-gray','kitchen-wall-window-wall-light','kitchen-wall-entry-wall-gray'];
   assert.deepEqual(new Set(wall.groups.filter(g=>g.visible&&g.vertices>0).map(g=>g.group)),new Set(expected));
   for(const g of wall.groups){const f=db.records.wall_finishes.find(f=>g.group==='kitchen-wall-'+f.id.slice(8)||f.id==='kitchen-cooking-wall-tile'&&g.group.startsWith('kitchen-wall-cooking-'));assert.ok(f);const color=g.group.endsWith('-grout')?f.grout_rgba:f.tile_rgba??f.working_rgba;assert.ok(g.sampleVertexColors.includes(color.slice(0,3).join(',')),'Wrong wall GPU palette '+g.group);}
   for(const v of wall.views){assert.equal(v.state.glError,0);fs.writeFileSync(path.join(out,'kitchen-wall-'+v.name+'.png'),png(v.capture));}
   record('kitchen-wall-finishes-focused',{groups:wall.groups,views:wall.views.map(v=>({name:v.name,state:v.state}))});
  }
  if(db.records.kitchen_geometry_audit?.cabinet_reconstruction){
   stage='K06 actual cabinet buffers and views';
   const k=await frame.evaluate(()=>{
    const a=window.homeTwinInspection,r=window.twinGeometry.database.records,s=r.kitchen_geometry_audit.cabinet_reconstruction,[x,y]=r.rooms.find(q=>q.id===7).geometry.bounds,z=r.architecture.find(q=>q.id==='face-3440128').triangles[0][0][2];
    a.selectRoom(7);
    const views=[['cooking',{pos:[x+1150,y+1780,z+1500],yaw:0,pitch:-.27,fov:78}],['sink',{pos:[x+2770,y+2450,z+1500],yaw:-Math.PI/2,pitch:-.25,fov:75}],['cooking-upper',{pos:[x+1150,y+1780,z+1500],yaw:0,pitch:.10,fov:88}],['sink-upper',{pos:[x+2770,y+2450,z+1500],yaw:-Math.PI/2,pitch:.10,fov:88}]].map(([name,pose])=>{const state=a.camera(pose);return {name,state,capture:a.capture({reuseRenderedFrame:true})};});
    const units=s.modules.map(m=>({id:17000+m.archive_id,archive_id:m.archive_id,meshes:a.meshes(17000+m.archive_id),archive:a.meshes(m.archive_id)}));
    const worktop=s.worktop_reconstruction?{id:s.worktop_reconstruction.id,meshes:a.meshes(s.worktop_reconstruction.id),bounds:r.photo_objects.find(o=>o.id===s.worktop_reconstruction.id)?.preview_bounds,texture:window.htWoodFloor?.worktopSource,bindCount:window.htWoodFloor?.worktopBindCount,uvGrid:s.runtime_audit.worktop_datums.worktop_texture_grid}:null;
    const ids=s.worktop_reconstruction?.working_appliance_profile?[s.worktop_reconstruction.working_appliance_profile.cooking.id,s.worktop_reconstruction.working_appliance_profile.sink.id,...(s.worktop_reconstruction.working_appliance_profile.sink.faucets||[]).map(x=>x.id)]:[],appliances=ids.map(id=>({id,meshes:a.meshes(id),bounds:r.photo_objects.find(o=>o.id===id)?.preview_bounds}));
    const major=r.kitchen_geometry_audit.major_appliances_reconstruction,upper=r.kitchen_geometry_audit.upper_storage_reconstruction,entry=r.kitchen_geometry_audit.entry_accessories_reconstruction,extraIds=[...(entry?.runtime_audit?.ids||[]),...(major?[major.oven.id,major.microwave.id,major.hood.id,major.duct.id]:[]),...(upper?[upper.cabinet.id,...upper.shelves.map(q=>q.id)]:[])],extra=extraIds.map(id=>({id,meshes:a.meshes(id),bounds:r.photo_objects.find(o=>o.id===id)?.preview_bounds}));
    return {views,units,keep:s.retained_archive_ids.map(id=>({id,meshes:a.meshes(id)})),worktop,appliances,extra};
   });
   const p=db.records.kitchen_geometry_audit.cabinet_reconstruction.working_profile;
   for(const u of k.units){const visible=u.meshes.filter(m=>m.visible&&m.vertices>0);assert.ok(visible.length,'Missing cabinet GPU mesh '+u.id);assert.ok(!u.archive.some(m=>m.visible&&m.vertices>0),'Duplicate archive '+u.archive_id);const actual=new Set(visible.flatMap(m=>m.sampleVertexColors));for(const field of ['front_rgba','body_rgba','plinth_rgba','handle_rgba'])assert.ok(actual.has(p[field].slice(0,3).join(',')),'Wrong cabinet GPU palette '+u.id+'/'+field+': '+[...actual]);}
   for(const u of k.keep)assert.ok(u.meshes.some(m=>m.visible&&m.vertices>0),'Missing retained cabinet/oven '+u.id);
   assert.equal(k.units.length,8,'K06 eight physical cabinet/oven meshes');const separate=db.records.kitchen_geometry_audit.major_appliances_reconstruction;const oven=separate?k.extra.find(u=>u.id===separate.oven.id):k.units.find(u=>u.archive_id===91);const ovenColors=new Set(oven.meshes.filter(m=>m.visible).flatMap(m=>m.sampleVertexColors));assert.ok(ovenColors.has(p.oven_glass_rgba.slice(0,3).join(',')),'Missing oven glass GPU palette');
   if(separate){const old=k.units.find(u=>u.archive_id===91);assert.ok(!old.meshes.filter(m=>m.visible).flatMap(m=>m.sampleVertexColors).includes(p.oven_glass_rgba.slice(0,3).join(',')),'Duplicate oven glass in cabinet');}
   if(db.records.kitchen_geometry_audit.cabinet_reconstruction.worktop_reconstruction){const wt=k.worktop,visible=wt?.meshes.filter(m=>m.visible&&m.vertices>0)||[];assert.equal(visible.length,1,'K07 one actual visible GPU mesh');const mesh=visible[0];assert.ok(mesh.vertices>1000,'K07 sampled top geometry');assert.ok(new Set(mesh.sampleVertexColors).size>10,'K07 photo-derived fallback colors in GPU');if(db.records.kitchen_geometry_audit.cabinet_reconstruction.worktop_reconstruction.material.texture_asset){const mat=db.records.kitchen_geometry_audit.cabinet_reconstruction.worktop_reconstruction.material;assert.equal(wt.texture?.material,mat.texture_id,'K07 actual loaded material');assert.deepEqual([wt.texture.width,wt.texture.height],mat.texture_resolution_px);assert.deepEqual(wt.texture.grid,wt.uvGrid.grid_mm);assert.deepEqual(wt.texture.joint.slice(0,2),wt.uvGrid.z_range_mm);assert.ok(wt.bindCount>0,'K07 actual draw calls bound photo texture');assert.equal(mesh.materialMode,'photo-albedo texture (working scale)');}for(let i=0;i<3;i++){assert.ok(Math.abs(mesh.min[i]-wt.bounds[0][i])<.01,'K07 GPU lower bound '+i);assert.ok(Math.abs(mesh.max[i]-wt.bounds[1][i])<.01,'K07 GPU upper bound '+i);}}
   for(const obj of k.appliances){const visible=obj.meshes.filter(m=>m.visible&&m.vertices>0);assert.equal(visible.length,1,'K07 unique appliance GPU mesh '+obj.id);assert.ok(visible[0].vertices>30,'K07 appliance GPU vertices '+obj.id);for(let i=0;i<3;i++){assert.ok(Math.abs(visible[0].min[i]-obj.bounds[0][i])<.01,'K07 appliance GPU min '+obj.id+'/'+i);assert.ok(Math.abs(visible[0].max[i]-obj.bounds[1][i])<.01,'K07 appliance GPU max '+obj.id+'/'+i);}}
   for(const obj of k.extra){const visible=obj.meshes.filter(m=>m.visible&&m.vertices>0);assert.equal(visible.length,1,'K08/K09 unique visible GPU mesh '+obj.id);assert.ok(visible[0].vertices>30&&obj.bounds,'K08/K09 geometry '+obj.id);for(let i=0;i<3;i++){assert.ok(Math.abs(visible[0].min[i]-obj.bounds[0][i])<.05,'K08/K09 GPU min '+obj.id+'/'+i);assert.ok(Math.abs(visible[0].max[i]-obj.bounds[1][i])<.05,'K08/K09 GPU max '+obj.id+'/'+i);}}
   for(const v of k.views){assert.equal(v.state.glError,0);fs.writeFileSync(path.join(out,'kitchen-cabinets-'+v.name+'.png'),png(v.capture));}
   record('kitchen-cabinetry-focused',{units:k.units,keep:k.keep,worktop:k.worktop,appliances:k.appliances,extra:k.extra,views:k.views.map(v=>({name:v.name,state:v.state}))});
  }
  if(db.records.kitchen_geometry_audit?.window_zone_reconstruction){
   stage='K12 actual window-zone buffers and photo-directed view';
   const k=await frame.evaluate(()=>{
    const a=window.homeTwinInspection,r=window.twinGeometry.database.records,p=r.kitchen_geometry_audit.window_zone_reconstruction;
    a.selectRoom(7);
    const [x,y,X,Y]=r.rooms.find(q=>q.id===7).geometry.bounds,z=r.architecture.find(q=>q.id==='face-3440128').triangles[0][0][2];
    const objects=p.runtime_audit.ids.map(id=>({id,meshes:a.meshes(id),bounds:r.photo_objects.find(q=>q.id===id).preview_bounds}));
    const state=a.camera({pos:[x+1110,y+1150,z+1450],yaw:Math.PI/2,pitch:-.02,fov:78});
    return {objects,archive:a.meshes(p.sill.archive_id),state,capture:a.capture({reuseRenderedFrame:true})};
   });
   assert.equal(k.state.glError,0);assert.ok(!k.archive.some(m=>m.visible&&m.vertices>0),'K12 duplicate old sill');
   for(const o of k.objects){const meshes=o.meshes.filter(m=>m.visible&&m.vertices>0);assert.equal(meshes.length,1,'K12 unique visible mesh '+o.id);const m=meshes[0];for(let i=0;i<3;i++){assert.ok(Math.abs(m.min[i]-o.bounds[0][i])<.1,'K12 GPU min '+o.id+'/'+i);assert.ok(Math.abs(m.max[i]-o.bounds[1][i])<.1,'K12 GPU max '+o.id+'/'+i);}}
   assert.ok(k.objects[0].meshes.some(m=>m.visible&&m.vertices>500&&new Set(m.sampleVertexColors).size>3),'K12 wood colors emitted');
   fs.writeFileSync(path.join(out,'kitchen-window-zone.png'),png(k.capture));record('kitchen-window-zone',{objects:k.objects,archive:k.archive,state:k.state});
  }
  report.liveChecked=true;report.geometryGate='not-evaluated-kitchen-material-only';report.photoMatch='not-verified';
 }else{
 stage='verify owner-removed office archive geometry';
 const officeArchive=await frame.evaluate(()=>{const a=window.homeTwinInspection;a.selectRoom('4');return {archive:a.meshes(22),piano:a.meshes(1010),shelf:a.meshes(1014),removed:[1011,1013,14021,14022].flatMap(id=>a.meshes(id))};});
 const cutoff=db.meta.archive_triangle_exclusions.find(q=>q.asset_id===22).min_world_mm;
 assert.ok(officeArchive.archive.length&&officeArchive.archive.every(m=>m.max[1]<cutoff+.01),'Obsolete entrance-side archive vertices remain in office: '+JSON.stringify(officeArchive.archive));
 assert.ok(officeArchive.piano.some(m=>m.visible),'Synthesizer not visible');
 assert.ok(officeArchive.shelf.some(m=>m.visible),'Restored measured office shelf not visible');
 assert.equal(officeArchive.removed.length,0,'Removed office objects have WebGL buffers');
 record('office-archive-shelf-exclusion',officeArchive);

 stage='inspect production scene';
 const canvas=frame.locator('canvas.ht3-canvas');await canvas.waitFor({state:'visible'});
 const reference=path.join(root,'inspection-references','manifest.json');
 if(!fs.existsSync(reference)){
  // Uncalibrated coverage uses a smaller viewport on the software renderer.
  // Reference comparisons retain the full viewport and its calibrated crops.
  const dimensions=await canvas.evaluate(element=>{
   const original=[element.clientWidth,element.clientHeight];
   const scale=Math.min(1,640/original[0],480/original[1]);
   if(scale<1){
    element.style.setProperty('width',Math.round(original[0]*scale)+'px','important');
    element.style.setProperty('height',Math.round(original[1]*scale)+'px','important');
   }
   return {original,actual:[element.clientWidth,element.clientHeight]};
  });
  assert.ok(dimensions.actual.every(n=>n>0),'Empty WebGL coverage viewport');
  record('coverage-viewport',dimensions);
 }
 await frame.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 function saveCapture(name,capture){assert.ok(capture.png.startsWith('data:image/png;base64,'),'Expected real GPU PNG');fs.writeFileSync(path.join(out,name),Buffer.from(capture.png.split(',')[1],'base64'));return {width:capture.width,height:capture.height,pose:capture.pose};}
 // Capture the office sofa before the exhaustive all-room inspection.
 stage='office sofa pillow reference views';
 const officeSofa=db.records.photo_objects.find(o=>o.id===1008&&Number(o.room)===4);
 assert.ok(officeSofa,'Office sofa missing from canonical database');
 const [lo,hi]=officeSofa.preview_bounds,cy=(lo[1]+hi[1])/2;
 const sofaViews=[
  {name:'front',pose:{pos:[lo[0]-1400,cy,lo[2]+1340],yaw:0,pitch:-.36,fov:78}},
  {name:'side',pose:{pos:[lo[0]-850,lo[1]-550,lo[2]+1250],yaw:.65,pitch:-.31,fov:75}}
 ];
 for(const {name,pose} of sofaViews){
  stage='office sofa '+name;
  console.log('INSPECTION_STAGE '+stage);
  const shot=await frame.evaluate(p=>{
   const a=window.homeTwinInspection,start=performance.now();
   a.selectRoom(4);
   const state=a.camera(p),rendered=performance.now();
   console.log('INSPECTION_TIMING sofa camera '+Math.round(rendered-start)+' ms');
   const capture=a.capture({reuseRenderedFrame:true});
   console.log('INSPECTION_TIMING sofa readback '+Math.round(performance.now()-rendered)+' ms');
   return {state,capture};
  },pose);
  assert.equal(shot.state.glError,0);
  record('office-sofa-'+name,saveCapture('office-sofa-'+name+'.png',shot.capture));
 }
 stage='inspect all rooms';
 const roomList=await frame.evaluate(()=>{
  const g=window.twinGeometry,r=g.database.records;
  const inside=(p,ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
  return r.rooms.map(room=>{
   const floor=r.floors.find(x=>String(x.id)===String(room.geometry?.floor_id)),ring=floor?.rings?.[0];
   if(!ring||ring.length<3)throw Error('Missing floor contour for '+room.id);
   const area=ring.reduce((sum,a,i)=>{const b=ring[(i+1)%ring.length];return sum+a[0]*b[1]-b[0]*a[1];},0),sign=Math.sign(area);
   const edges=ring.map((a,i)=>{const b=ring[(i+1)%ring.length];return {a,b,L:Math.hypot(b[0]-a[0],b[1]-a[1]),i};}).filter(e=>e.L>100);
   if(Number(room.id)!==2)edges.sort((a,b)=>b.L-a.L);
   const c=room.geometry?.ceiling,eng=g.data?.engineering?.room_geometry?.[String(room.id)],zg=room.geometry;
   const levels=[[c?.world_z_mm,c?.height_mm],[eng?.ceiling_plane_z_mm,eng?.archive_ceiling_height_mm],[zg?.ceiling_plane_z_mm,zg?.archive_ceiling_height_mm]];
   const pair=levels.find(a=>a.every(Number.isFinite)),z=pair?pair[0]-pair[1]:-24.929967;
   const bb=room.geometry.bounds,valid=p=>inside(p,ring)&&!floor.rings.slice(1).some(q=>inside(p,q));
   const candidates=[];for(let i=1;i<12;i++)for(let j=1;j<12;j++){const p=[bb[0]+(bb[2]-bb[0])*i/12,bb[1]+(bb[3]-bb[1])*j/12];if(!valid(p))continue;const clearance=Math.min(...edges.map(({a,b,L})=>{const t=Math.max(0,Math.min(1,((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/(L*L)));return Math.hypot(p[0]-a[0]-t*(b[0]-a[0]),p[1]-a[1]-t*(b[1]-a[1]));}));candidates.push({p,clearance});}
   candidates.sort((a,b)=>b.clearance-a.clearance);const center=candidates[0]?.p;
   for(const {a,b,L,i} of edges){const nx=sign*-(b[1]-a[1])/L,ny=sign*(b[0]-a[0])/L;
    for(const d of [950,700,450,250]){const p=[(a[0]+b[0])/2+nx*d,(a[1]+b[1])/2+ny*d];if(valid(p)){
     const towardCenter=center?center.map((value,axis)=>value-p[axis]):[nx,ny];
     const inward=Math.hypot(...towardCenter)>100?Math.atan2(towardCenter[1],towardCenter[0]):Math.atan2(ny,nx);
     return {id:room.id,name:room.name,edge:i,floorZSource:pair?'geometry':'archive walk default',
      pose:{pos:[...p,z+1500],yaw:Math.atan2(-ny,-nx),pitch:0,fov:57},
      primaryPose:{pos:[...p,z+1450],yaw:inward,pitch:-.13,fov:78},
      views:[0,1,2,3].map(k=>({pos:[...(center||p),z+1450],yaw:Math.atan2(-ny,-nx)+Math.PI*k/2,pitch:-.12,fov:85}))};
    }}
   }
   throw Error('No interior camera pose for room '+room.id);
  });
 });
 assert.deepEqual(roomList.map(r=>String(r.id)).sort(),db.records.rooms.map(r=>String(r.id)).sort(),'Incomplete room coverage');
 record('room-coverage',roomList.map(({id,name,edge,floorZSource})=>({id,name,edge,floorZSource})));
 for(const room of roomList){
  stage='room '+room.id+' '+room.name;
  console.log('INSPECTION_STAGE '+stage);
  const result=await frame.evaluate(({id,primaryPose})=>{const a=window.homeTwinInspection;a.selectRoom(id);return {state:a.camera(primaryPose),selected:a.geometry().room,capture:a.capture({reuseRenderedFrame:true})};},room);
  assert.equal(String(result.selected),String(room.id));assert.equal(result.state.glError,0);assert.ok(result.state.batches>0);
  const primary=saveCapture('room-'+room.id+'.png',result.capture),views=[];
  for(const [i,pose] of room.views.entries()){const v=await frame.evaluate(p=>{const a=window.homeTwinInspection;const s=a.camera(p);if(s.glError)throw Error('WebGL camera error');return a.capture({reuseRenderedFrame:true});},pose);views.push(saveCapture('room-'+room.id+'-view-'+i+'.png',v));}
  for(const [index,view] of views.entries())assert.ok(view.width>0&&view.height>0,'Missing room '+room.id+' view '+index);
  record('room-'+room.id,{state:result.state,selected:result.selected,primary,views});
  await frame.evaluate(id=>window.homeTwinInspection.overview(id),room.id);
  await frame.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await canvas.screenshot({timeout:30000,path:path.join(out,'room-'+room.id+'-overview.png')});
  record('room-'+room.id+'-overview',{captured:true});
 }

 // K03: check the real photo atlas and both tile draw groups before other rooms' material assertions.
 stage='kitchen floor photo material';
 const kitchen=roomList.find(x=>Number(x.id)===7);assert.ok(kitchen);
 const kitchenMaterial=await frame.evaluate(({id,primaryPose})=>{
  const a=window.homeTwinInspection;a.selectRoom(id);const state=a.camera(primaryPose),node=document.getElementById('ht-kitchen-tile-pixels'),s=node?JSON.parse(node.textContent):null;
  return {state,source:s?{material:s.material,width:s.width,height:s.height,grid:s.grid,joint:s.joint,variants:s.variants,byteLength:atob(s.data_b64).length}:null,groups:a.meshes(0).filter(m=>m.group?.startsWith('kitchen-tile-')),capture:a.capture({reuseRenderedFrame:true})};
 },kitchen);
 assert.equal(kitchenMaterial.state.glError,0);assert.ok(kitchenMaterial.source,'Missing kitchen floor raster');
 assert.equal(kitchenMaterial.source.material,'kitchen-floor-photo-atlas-20261216-r1');
 assert.deepEqual([kitchenMaterial.source.width,kitchenMaterial.source.height,kitchenMaterial.source.byteLength],[128,256,128*256*4]);
 assert.deepEqual(kitchenMaterial.source.grid.slice(2),[318,318]);assert.equal(kitchenMaterial.source.joint[3],3);
 assert.deepEqual(new Set(kitchenMaterial.groups.filter(m=>m.visible&&m.vertices>0).map(m=>m.group)),new Set(['kitchen-tile-black','kitchen-tile-white','kitchen-tile-joints']));
 const kitchenCapture=saveCapture('kitchen-floor-photo-preview.png',kitchenMaterial.capture);
 record('kitchen-floor-material',{state:kitchenMaterial.state,source:kitchenMaterial.source,groups:kitchenMaterial.groups,capture:kitchenCapture});
 await frame.evaluate(id=>window.homeTwinInspection.overview(id),kitchen.id);await frame.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 await canvas.screenshot({timeout:30000,path:path.join(out,'kitchen-floor-photo-overview.png')});
 // SH-14: verify the actual loaded texture payload and the rendered room-6
 // batches before accepting the overview/walk images. No synthetic image.
 stage='shower stone material and actual room views';
 const shower=roomList.find(x=>Number(x.id)===6);assert.ok(shower);
 const showerMaterial=await frame.evaluate(({id,primaryPose})=>{
  const a=window.homeTwinInspection;a.selectRoom(id);
  const state=a.camera(primaryPose),node=document.getElementById('ht-shower-stone-pixels');
  const source=node?JSON.parse(node.textContent):null;
  const groups=a.meshes(0).filter(m=>m.group?.startsWith('shower-stone-'));
  return {state,source:source?{material:source.material,width:source.width,height:source.height,variants:source.variants,grids:source.grids,joints:source.joints,byteLength:atob(source.data_b64).length}:null,groups,capture:a.capture({reuseRenderedFrame:true})};
 },shower);
 assert.equal(showerMaterial.state.glError,0,'Shower textured WebGL rendering error');
 assert.ok(showerMaterial.source,'Missing loaded shower stone raster');
 assert.equal(showerMaterial.source.material,'shower-stone-photo-20261216-r1');
 assert.equal(showerMaterial.source.width,512);assert.equal(showerMaterial.source.height,1024);
 assert.equal(showerMaterial.source.variants,2);assert.equal(showerMaterial.source.byteLength,512*1024*4);
 for(const mode of [10,11,12]){assert.deepEqual(showerMaterial.source.grids[mode].slice(2),[601,601]);assert.equal(showerMaterial.source.joints[mode][3],3);}
 assert.deepEqual(new Set(showerMaterial.groups.filter(m=>m.visible&&m.vertices>0).map(m=>m.group)),new Set(['shower-stone-floor','shower-stone-wall-x','shower-stone-wall-y']));
 const showerCapture=saveCapture('shower-stone-photo-preview.png',showerMaterial.capture);
 record('shower-stone-material',{state:showerMaterial.state,source:showerMaterial.source,groups:showerMaterial.groups,capture:showerCapture});
 // SH-Q08: real WebGL draw and separate loaded wood texture, not just metadata.
 const shWood=await frame.evaluate(({id,primaryPose})=>{const a=window.homeTwinInspection;a.selectRoom(id);const state=a.camera(primaryPose),r=window.twinGeometry.database.records;return {state,texture:window.htWoodFloor?.showerWorktopSource,bindCount:window.htWoodFloor?.showerWorktopBindCount,mesh:a.meshes(16002),archive:a.meshes(82),grid:r.shower_vanity_worktop_audit.texture_grid,bounds:r.photo_objects.find(o=>o.id===16002).preview_bounds,capture:a.capture({reuseRenderedFrame:true})};},shower);
 assert.equal(shWood.state.glError,0);assert.equal(shWood.texture?.material,'shower-vanity-wood-photo-20261217-r1');assert.deepEqual([shWood.texture.width,shWood.texture.height],[256,128]);assert.deepEqual(shWood.texture.grid,shWood.grid.grid_mm);assert.deepEqual(shWood.texture.joint,[...shWood.grid.z_range_mm,...shWood.grid.extent_mm]);assert.ok(shWood.bindCount>0,'Shower worktop texture bound in actual draw');const shActive=shWood.mesh.filter(q=>q.visible&&q.vertices>0);assert.equal(shActive.length,1);assert.equal(shActive[0].materialMode,'photo-albedo texture (working scale)');assert.ok(!shWood.archive.some(q=>q.visible&&q.vertices>0),'Old shower worktop must not draw');for(let i=0;i<3;i++){assert.ok(Math.abs(shActive[0].min[i]-shWood.bounds[0][i])<.01);assert.ok(Math.abs(shActive[0].max[i]-shWood.bounds[1][i])<.01);}
 const shWoodCapture=saveCapture('shower-vanity-wood-preview.png',shWood.capture);record('shower-vanity-wood',{...shWood,capture:shWoodCapture});await frame.evaluate(id=>window.homeTwinInspection.overview(id),shower.id);await frame.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await canvas.screenshot({timeout:30000,path:path.join(out,'shower-vanity-wood-overview.png')});
 // SH-11: actual reflected camera passes for the existing rectangular archive mirror.
 const mirrorResult=await frame.evaluate(id=>{
  const a=window.homeTwinInspection,r=window.twinGeometry.database.records,m=r.objects.find(q=>q.id===8),rt=window.htBathMirror;
  a.selectRoom(id);
  const x=(m.min[0]+m.max[0])/2,z=(m.min[2]+m.max[2])/2,y=m.max[1]+850,pose={pos:[x,y,z],yaw:3*Math.PI/2,pitch:0,fov:80};
  const selected=rt.select(r,{position:pose.pos,view:'walk'}),overview=rt.select(r,{roomId:id,eyeY:1,view:'overview'}),reverse=rt.select(r,{roomId:id,eyeY:-1}),bath=rt.select(r,{roomId:2,eyeY:-1});
  const first=a.camera(pose),pass=rt.lastRender,capture=a.capture({reuseRenderedFrame:true});
  const second=a.camera({...pose,pos:[x+120,y,z]}),next=rt.lastRender,capture2=a.capture({reuseRenderedFrame:true});
  return {selected,overview,reverse,bath,first,second,pass,next,capture,capture2,mesh:a.meshes(8)};
 },shower.id);
 assert.equal(mirrorResult.selected?.id,8);assert.equal(mirrorResult.selected.side,1);assert.equal(mirrorResult.overview?.id,8);assert.equal(mirrorResult.reverse,null);assert.equal(mirrorResult.bath?.id,1016);assert.equal(mirrorResult.bath.side,-1);
 assert.equal(mirrorResult.first.glError,0);assert.equal(mirrorResult.second.glError,0);assert.equal(mirrorResult.pass?.id,8);assert.equal(mirrorResult.pass.view,'walk');assert.equal(mirrorResult.next.id,8);assert.equal(mirrorResult.next.plane,mirrorResult.selected.plane);assert.ok(mirrorResult.next.serial>mirrorResult.pass.serial,'A second actual reflected camera pass must execute');assert.ok(mirrorResult.mesh.some(q=>q.visible&&q.vertices>0));
 const mirrorCapture=saveCapture('shower-mirror-reflection.png',mirrorResult.capture),mirrorCapture2=saveCapture('shower-mirror-reflection-shift.png',mirrorResult.capture2);record('shower-mirror-reflection',{...mirrorResult,capture:mirrorCapture,capture2:mirrorCapture2});
 // SH-V01: full photo-composition views, distinct from technical mirror crops.
 // Original photos 03/07 show two entire assemblies, not just wall texture.
 // Preserve the portrait aspect ratio and derive camera candidates from active
 // room/fixture geometry. These are uncalibrated candidates, not photo acceptance.
 stage='shower owner-rejected appearance: full assembly views';
 const photoCanvasStyle=await canvas.evaluate(e=>e.getAttribute('style'));
 let photoViews;
 try{
  // Select before resizing; the viewer layout may refresh on room selection.
  await frame.evaluate(id=>window.homeTwinInspection.selectRoom(id),shower.id);
  await canvas.evaluate(e=>{
   for(const [key,value] of Object.entries({width:'432px',height:'768px','min-width':'432px','max-width':'432px','min-height':'768px','max-height':'768px',flex:'none'}))e.style.setProperty(key,value,'important');
  });
  const layout=await canvas.evaluate(e=>({css:[e.clientWidth,e.clientHeight],buffer:[e.width,e.height],viewport:window.homeTwinInspection.viewport()}));
  record('shower-photo-portrait-layout-before-render',layout);
  // Wait for CSS layout and actual camera viewport to agree, not a cropped PNG.
  await frame.waitForFunction(()=>{
   const e=document.querySelector('canvas.ht3-canvas'),v=window.homeTwinInspection.viewport();
   return e.clientWidth===432&&e.clientHeight===768&&Math.abs(v.width/v.height-9/16)<.02;
  },undefined,{timeout:15000,polling:'raf'});
  photoViews=await frame.evaluate(()=>{
   const a=window.homeTwinInspection,r=window.twinGeometry.database.records,room=r.rooms.find(q=>q.id===6),g=room.geometry;
   const audit=g.shower_contour_audit,[x,X]=audit.length.planes_mm,[y,Y]=audit.width.planes_mm,z=g.ceiling.world_z_mm-g.ceiling.height_mm;
   const o=id=>r.objects.find(q=>q.id===id),cabinet=r.photo_objects.find(q=>q.id===16001),slab=r.photo_objects.find(q=>q.id===16002);
   const [s,S]=slab.preview_bounds,[c,C]=cabinet.preview_bounds,m=o(8),bowl1=o(5),bowl2=o(83),cabin=o(3);
   const center=q=>q.min.map((v,k)=>(v+q.max[k])/2);
   const pose=(pos,target,fov)=>{const [dx,dy,dz]=target.map((v,k)=>v-pos[k]);return {pos,yaw:Math.atan2(dy,dx),pitch:Math.atan2(dz,Math.hypot(dx,dy)),fov};};
   const configs=[
    {name:'shower-photo-03-composition',source:'shower-photo-03',
     pose:pose([x+(X-x)*.57,Y-160,z+1550],[(s[0]+S[0])/2,y+180,z+1250],100),
     landmarks:[['sink-5',center(bowl1)],['sink-83',center(bowl2)],['mirror-upper-edge',[(m.min[0]+m.max[0])/2,m.max[1],m.max[2]]],['cabinet-lower-front',[(c[0]+C[0])/2,C[1],c[2]]],['worktop-cabin-end',[S[0],S[1],S[2]]],['worktop-entry-end',[s[0],S[1],S[2]]]]},
    {name:'shower-photo-07-composition',source:'shower-photo-07',
     pose:pose([x+400,y+(Y-y)*.62,z+1500],[(cabin.min[0]+cabin.max[0])/2,(cabin.min[1]+cabin.max[1])/2,z+1050],100),
     landmarks:[['cabin-upper-center',[(cabin.min[0]+cabin.max[0])/2,(cabin.min[1]+cabin.max[1])/2,cabin.max[2]]],['cabin-lower-center',[(cabin.min[0]+cabin.max[0])/2,(cabin.min[1]+cabin.max[1])/2,cabin.min[2]]],['cabin-side-tray',[(cabin.min[0]+cabin.max[0])/2,cabin.max[1],cabin.min[2]]]]}
   ];
   return configs.map(q=>{
    const state=a.camera(q.pose),v=a.viewport(),aspect=v.width/v.height;
    const {pos,yaw,pitch,fov}=q.pose,F=[Math.cos(yaw)*Math.cos(pitch),Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch)],R=[Math.sin(yaw),-Math.cos(yaw),0],U=[-Math.cos(yaw)*Math.sin(pitch),-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch)],t=Math.tan(fov*Math.PI/360);
    const points=q.landmarks.map(([id,p])=>{const d=p.map((n,k)=>n-pos[k]),dot=q=>q.reduce((n,v,k)=>n+v*d[k],0),depth=dot(F);return {id,depth,ndc:[dot(R)/(depth*t*aspect),dot(U)/(depth*t)]};});
    return {name:q.name,source:q.source,state,pose:q.pose,aspect,landmarks:points,photoMatch:'owner-rejected-current-model-candidate-view-not-calibrated',capture:a.capture({reuseRenderedFrame:true})};
   });
  });
 }finally{
  await canvas.evaluate((e,s)=>{if(s===null)e.removeAttribute('style');else e.setAttribute('style',s);},photoCanvasStyle);
  await frame.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 }
 // Preserve both actual GPU images even if the composition gate fails.
 for(const q of photoViews){
  const capture=saveCapture(q.name+'.png',q.capture),png=fs.readFileSync(path.join(out,q.name+'.png'));
  q.pngSize=[png.readUInt32BE(16),png.readUInt32BE(20)];
  record(q.name,{...q,capture});
 }
 for(const q of photoViews){
  assert.equal(q.state.glError,0,'Photo-composition camera WebGL error');
  assert.ok(Math.abs(q.aspect-9/16)<.02,'Reference portrait viewport mismatch: '+q.aspect);
  assert.ok(Math.abs(q.pngSize[0]/q.pngSize[1]-9/16)<.02,'Reference portrait GPU PNG mismatch: '+q.pngSize.join('x'));
  assert.ok(q.landmarks.every(p=>p.depth>0&&p.ndc.every(v=>Number.isFinite(v)&&Math.abs(v)<1)),'Photo-composition landmark outside image: '+q.name+' '+JSON.stringify(q.landmarks));
 }
 report.showerPhotoAcceptance='owner-rejected-2026-12-17';
 const bath=roomList.find(x=>Number(x.id)===2);assert.ok(bath);
 const atlas=await frame.evaluate(id=>{const a=window.homeTwinInspection;a.overview(id);return a.materials();},bath.id);
 await frame.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 await canvas.screenshot({timeout:30000,path:path.join(out,'bath-overview-materials.png')});
 fs.writeFileSync(path.join(out,'materials.json'),JSON.stringify(atlas,null,2));
 record('material-inspector',{swatches:atlas.swatches.length,atlasPresent:atlas.atlasPresent,mode:atlas.mode});
 const measured=await frame.evaluate(({id,pose})=>{const a=window.homeTwinInspection;a.selectRoom(id);const state=a.camera({...pose,orthoHeight:1500});return {state,pixels:a.pixels(),capture:a.capture({reuseRenderedFrame:true})};},bath);
 assert.equal(measured.state.glError,0);assert.equal(measured.state.pose.orthoHeight,1500);
 saveCapture('bath-orthographic.png',measured.capture);
 const horizontal=medianPitch(measured.pixels.lines.hs),vertical=medianPitch(measured.pixels.lines.vs),ratio=horizontal&&vertical?horizontal/vertical:null;
 const stepMm=[horizontal*1500/measured.pixels.height,vertical*1500/measured.pixels.height];
 record('bath-tile-pixels',{horizontal,vertical,ratio,stepMm,expectedStepMm:[183,118],expected:183/118,pose:measured.state.pose});
 report.bathTilePhotoProfile=compareBathTileProfile(path.join(out,'bath-orthographic.png'),measured.state.pose);
 record('bath-tile-photo-profile',report.bathTilePhotoProfile);
 console.log('BATH_TILE_PHOTO_PROFILE '+JSON.stringify(report.bathTilePhotoProfile));
 const meshes=await frame.evaluate(()=>window.homeTwinInspection.meshes());
 assert.ok(meshes.length>0&&meshes.every(m=>m.dimensionsMm.every(Number.isFinite)));
 fs.writeFileSync(path.join(out,'render-meshes.json'),JSON.stringify(meshes,null,2));
 const shToiletRule=JSON.parse(fs.readFileSync(new URL('../apartment-db.json',import.meta.url),'utf8')).records.objects.find(o=>o.id===4)?.archive_material_color_overrides?.[0];
 const fixtureAudit=await frame.evaluate(()=>window.twinGeometry.database.records.shower_fixture_photo_audit??null);
 if(fixtureAudit){for(const f of fixtureAudit.fixtures){const active=meshes.filter(m=>Number(m.id)===f.id&&m.visible&&m.vertices>0);assert.equal(active.length,1,'One current fixture GPU batch '+f.id);assert.equal(active[0].group,'shower-fixture-'+f.id);for(let j=0;j<3;j++){assert.ok(Math.abs(active[0].min[j]-f.geometry_bounds_mm[0][j])<.02,'SH-11 active lower bound '+f.id);assert.ok(Math.abs(active[0].max[j]-f.geometry_bounds_mm[1][j])<.02,'SH-11 active upper bound '+f.id);}}record('shower-fixtures-photo-assembly',{ids:fixtureAudit.replaced_archive_ids,photoMatch:'not-verified',mirrorClips:fixtureAudit.mirror_clips.length});}
 else if(shToiletRule){const active=meshes.filter(m=>Number(m.id)===4&&m.visible&&m.vertices>0),colors=new Set(active.flatMap(m=>m.sampleVertexColors));assert.ok(active.length,'Missing shower toilet mesh');assert.ok(colors.has(shToiletRule.working_rgb.join(',')),'Missing white toilet seat/lid GPU palette');assert.ok(!colors.has(shToiletRule.archive_rgb.join(',')),'Archive brown toilet seat/lid still visible');assert.ok(colors.has('205,207,200'),'Shower toilet ceramic palette changed');record('shower-toilet-seat-material',{id:4,colors:[...colors],vertices:active.reduce((a,m)=>a+m.vertices,0),photoMatch:'not-verified'});}
 const shGlassRule=JSON.parse(fs.readFileSync(new URL('../apartment-db.json',import.meta.url),'utf8')).records.objects.find(o=>o.id===3)?.archive_material_color_overrides?.[0];
 const cabinProfile=JSON.parse(fs.readFileSync(new URL('../apartment-db.json',import.meta.url),'utf8')).records.objects.find(o=>o.id===3)?.cabin_photo_profile?.enclosure_photo_profile;
 if(cabinProfile){const active=meshes.filter(m=>Number(m.id)===3&&m.visible&&m.vertices>0);assert.equal(active.length,2,'One opaque and one transparent canonical cabin batch');assert.ok(active.every(m=>m.group==='shower-cabin'),'Archive cabin duplicates canonical geometry');const colors=new Set(active.flatMap(m=>m.sampleVertexColors));assert.ok(colors.has(cabinProfile.working_glass_rgba.slice(0,3).join(',')),'Missing actual clear glass GPU palette');assert.ok(colors.has('44,45,43'),'Missing actual round rain shower spray plate');assert.ok(colors.has('187,193,196'),'Missing metal hardware');record('shower-cabin-photo-assembly',{id:3,groups:active,photoMatch:'not-verified',actualOpeningMechanism:null});}
 else if(shGlassRule){const active=meshes.filter(m=>Number(m.id)===3&&m.visible&&m.vertices>0),colors=new Set(active.flatMap(m=>m.sampleVertexColors));assert.ok(active.length,'Missing shower cabin mesh');assert.ok(colors.has(shGlassRule.working_rgb.join(',')),'Missing neutral glass GPU palette');assert.ok(!colors.has(shGlassRule.archive_rgb.join(',')),'Archive cyan glass still visible');assert.ok(colors.has('207,198,237'),'Other transparent cabin material changed');record('shower-cabin-glass-tint',{id:3,colors:[...colors],vertices:active.reduce((a,m)=>a+m.vertices,0),photoMatch:'not-verified'});}
 const visible=meshes.find(m=>m.visible&&Number(m.id)>=1000&&Number(m.id)<900000);
 assert.ok(visible,'No addressable furniture/fixture mesh found');
 const toggle=await frame.evaluate(id=>{const a=window.homeTwinInspection;try{return {hidden:a.hide(id,true),visibleAfterHide:a.meshes(id).some(x=>x.visible),restored:a.hide(id,false)===false};}finally{a.hide(id,false);}},visible.id);
 assert.deepEqual(toggle,{hidden:true,visibleAfterHide:false,restored:true});record('mesh-hide-restore',{id:visible.id,...toggle});
 assert.equal(await frame.evaluate(()=>window.homeTwinInspection.distance([0,0,0],[180,115,0])),Math.hypot(180,115));
 record('distance-mm','3D point distance');
 const hits=await frame.evaluate(()=>{const a=window.homeTwinInspection,v=a.viewport();return [a.pick(v.width*.45,v.height*.5),a.pick(v.width*.55,v.height*.5)];});
 assert.ok(hits.every(x=>x&&x.pointMm.every(Number.isFinite)),'No actual surface under ruler points');
 record('surface-ruler',{hits,distanceMm:Math.hypot(...hits[0].pointMm.map((x,i)=>x-hits[1].pointMm[i]))});
 report.liveChecked=true;
 assert.ok(horizontal&&vertical,'No measurable grout grid on production canvas');
 assert.ok(Math.abs(ratio-183/118)<.08,'Production tile ratio differs from measured module');
 assert.ok(stepMm.every((v,i)=>Math.abs(v-[183,118][i])<=2),'Absolute tile module differs by more than 2 mm');
 assert.deepEqual(report.errors,[]);
 report.geometryGate='passed';
 // An automatic geometry pass is not approval of uncalibrated photo appearance.
 if(!fs.existsSync(reference)){report.photoMatch='not-verified';report.referenceBaseline='not-verified';console.log('PHOTO_DIAGNOSTIC: no approved calibrated references; photo fidelity unverified');}else{
 const manifest=JSON.parse(fs.readFileSync(reference,'utf8'));
 assert.ok(Array.isArray(manifest.views)&&manifest.views.length,'No approved reference views');
 const results=[];
 for(const view of manifest.views){
  assert.ok(['photo','baseline'].includes(view.kind),'Invalid reference kind');
  assert.ok(roomList.some(r=>String(r.id)===String(view.roomId)),'Unknown room for reference');
  assert.ok(/^[a-zA-Z0-9_-]+$/.test(view.id),'Invalid reference id');
  assert.ok(view.pose&&view.pose.pos,'Explicit calibrated camera pose required');
  assert.ok(!results.some(r=>r.id===view.id),'Duplicate reference id');
  const captured=await frame.evaluate(({roomId,pose})=>{const a=window.homeTwinInspection;a.selectRoom(roomId);const s=a.camera(pose);if(s.glError)throw Error('WebGL error');return a.capture({reuseRenderedFrame:true});},view);
  const actualPath=path.join(out,'reference-'+view.id+'.png');
  saveCapture('reference-'+view.id+'.png',captured);
  const metrics=checkReference({actualPath,referencePath:within(path.dirname(reference),view.file),view});
  results.push({id:view.id,kind:view.kind,roomId:view.roomId,source:view.source,...metrics});
 }
 report.referenceResults=results;
 const complete=kind=>roomList.every(room=>results.some(x=>x.kind===kind&&String(x.roomId)===String(room.id)&&x.passed))&&results.filter(x=>x.kind===kind).every(x=>x.passed);
 report.photoMatch=complete('photo')?'passed':'failed-or-incomplete';
 report.referenceBaseline=complete('baseline')?'passed':'failed-or-incomplete';
 if(report.photoMatch!=='passed'||report.referenceBaseline!=='passed')console.warn('PHOTO_DIAGNOSTIC: incomplete appearance comparison, not a geometry release blocker');
 }
 }
}catch(e){
 report.failure=e.message;report.failureStage=stage;console.error('INSPECTION_STAGE '+stage+' '+e.message);
 if(frame)report.failureState=await frame.evaluate(()=>({ready:document.readyState,nav:typeof window.twinNavigate,working:typeof window.HomeTwinWorking,geometry:!!window.twinGeometry,walk:typeof window.HomeTwinWalk,inspection:!!window.homeTwinInspection,canvases:document.querySelectorAll('canvas').length,controls:[...document.querySelectorAll('#nav button,#nav a')].map(e=>e.textContent.trim().slice(0,70))})).catch(()=>null);
 console.log('INSPECTION_DIAGNOSTICS '+JSON.stringify({stage,initial:report.initialState,failure:report.failureState,events:report.browserEvents}));
 if(frame)await frame.locator('canvas').first().screenshot({path:path.join(out,'failure.png'),timeout:3000}).catch(()=>{});
 if(page)await page.screenshot({path:path.join(out,'failure-interface.png'),timeout:5000}).catch(()=>{});
 process.exitCode=1;
}finally{
 saveReport();
 console.log('INSPECTION '+JSON.stringify({revision:report.revision,liveChecked:report.liveChecked,geometryGate:report.geometryGate||'not-passed',photoMatch:report.photoMatch,failure:report.failure||null}));
 if(browser)await browser.close();if(server)await new Promise(resolve=>server.close(resolve));
}
