import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const root=new URL('../',import.meta.url),read=n=>fs.readFileSync(new URL(n,root),'utf8');
const database=JSON.parse(read('apartment-db.json'));
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1000,height:800},deviceScaleFactor:1});
const livePage=await browser.newPage({viewport:{width:1000,height:800},deviceScaleFactor:1});
const errors=[],diagnostics=[];for(const p of [page,livePage]){p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(['error','warning'].includes(m.type()))diagnostics.push(m.text().slice(0,500))});p.on('requestfailed',q=>diagnostics.push(q.url().split('?')[0]+' '+q.failure()?.errorText));}
const canonicalOnly=process.env.HOME_TWIN_CANONICAL_ONLY==='1';
const password=canonicalOnly?null:process.env.HOME_TWIN_PASSWORD;
const live='https://nkuchenov-hash.github.io/home-twin/';
try {
 let liveFrame=null,liveFailure=null;
 fs.mkdirSync('inspection-output',{recursive:true});
 if(password){try{
  await livePage.goto(live+'?inspection='+Date.now(),{waitUntil:'domcontentloaded'});
  await livePage.locator('#password').fill(password);await livePage.locator('#unlock button').click();
  const iframe=livePage.locator('iframe[title="Home Twin"]');await iframe.waitFor({timeout:60000});
  liveFrame=await (await iframe.elementHandle()).contentFrame();
  await liveFrame.waitForFunction(()=>typeof window.twinNavigate==='function',undefined,{timeout:120000});
  // Observe the actual overview renderer before the first-person renderer takes over.
  await liveFrame.evaluate(()=>{
   const seen=new Set(),sources=[];
   Object.defineProperty(window,'__overviewShaderSources',{value:sources});
   for(const C of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){
    if(!C||!Object.hasOwn(C.prototype,'shaderSource'))continue;
    const original=C.prototype.shaderSource;
    C.prototype.shaderSource=function(shader,source){if(!seen.has(source)){seen.add(source);sources.push(source)}return original.call(this,shader,source)};
   }
  });
  await liveFrame.evaluate(()=>window.twinNavigate('three'));
  await liveFrame.waitForFunction(()=>!!window.homeTwinInspection||!!window.homeTwinInspectionError,undefined,{timeout:120000});
  const initError=await liveFrame.evaluate(()=>window.homeTwinInspectionError||null);if(initError)throw Error(initError);
  // Capture the real default and room overview BEFORE invoking the walk camera.
  await liveFrame.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await liveFrame.locator('canvas.ht3-canvas').screenshot({path:'inspection-output/live-overview-default.png'});
  const shaderSources=await liveFrame.evaluate(()=>window.__overviewShaderSources||[]);
  fs.writeFileSync('inspection-output/overview-shaders.json',JSON.stringify(shaderSources,null,2));
  console.log('OVERVIEW_SHADER_DIAGNOSTICS '+JSON.stringify(shaderSources.map(source=>source.split(';').filter(line=>/discard|clip|cut|height|uniform/i.test(line)).map(line=>line.slice(0,350)))));
  for(const id of [1,2,4,5,6,7]){
   await liveFrame.evaluate(id=>{window.homeTwinInspection.selectRoom(id);return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))},id);
   await liveFrame.locator('canvas.ht3-canvas').screenshot({path:'inspection-output/live-overview-room-'+id+'.png'});
  }
  const livePose=await liveFrame.evaluate(()=>{const r=window.twinGeometry.database.records,room=r.rooms.find(x=>x.id===2),p=r.floors.find(x=>x.id===room.geometry.floor_id).rings[0],a=p[0],b=p[1],L=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/L,ny=(b[0]-a[0])/L,z=room.geometry.ceiling.world_z_mm-room.geometry.ceiling.height_mm;return {pos:[(a[0]+b[0])/2+nx*950,(a[1]+b[1])/2+ny*950,z+1500],yaw:Math.atan2(-ny,-nx),pitch:0,fov:57}});await liveFrame.evaluate(p=>window.homeTwinInspection.camera(p),livePose);fs.mkdirSync('inspection-output',{recursive:true});await liveFrame.locator('canvas.ht3-canvas').screenshot({path:'inspection-output/bath-wall-live.png'});console.log('LIVE_UI: unlocked actual published viewer and captured bathroom');
 }catch(e){liveFailure=String(e);console.error('LIVE_UI_FAILED '+liveFailure);await livePage.screenshot({path:'inspection-output/live-failure.png'}).catch(()=>{});}
 }else liveFailure='HOME_TWIN_PASSWORD secret not configured';
 // The fallback exercises the existing production camera and real canonical database,
 // not a hand-built synthetic tile sample or a second persistent model.
 await page.setContent('<canvas id="scene" style="width:1000px;height:800px;display:block"></canvas><div id="tools"><select id="rooms"><option value="2">Ванная</option></select></div>');
 await page.addScriptTag({path:fileURLToPath(new URL('working-model.js',root))});
 await page.addScriptTag({path:fileURLToPath(new URL('walk-camera.js',root))});
 const result=await page.evaluate(db=>{
  const D={},geom=HomeTwinWorking.openDatabase(D,db),r=geom.database.records;
  const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2',{preserveDrawingBuffer:true,antialias:false});if(!gl)throw Error('WebGL2 required');
  const batches=[],groups=new Map();
  for(const f of D.working.surfaces){const key=JSON.stringify([HomeTwinWalk.surfaceGroup(f)||'main',(f.color?.[3]??255)<255]);if(!groups.has(key))groups.set(key,[]);for(let k=1;k+1<f.pts.length;k++)for(const p of [f.pts[0],f.pts[k],f.pts[k+1]])groups.get(key).push({p,c:f.color})}
  for(const [key,verts] of groups){const [walkGroup,transparent]=JSON.parse(key);const arr=new ArrayBuffer(verts.length*16),f=new Float32Array(arr),b=new Uint8Array(arr);verts.forEach((v,k)=>{f.set(v.p,k*4);b.set(v.c,k*16+12)});const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,arr,gl.STATIC_DRAW);batches.push({id:0,buf,n:verts.length,t:transparent,canonical:true,walkGroup})}
  const camera=HomeTwinWalk.mount({canvas,gl,batches,records:r,geometry:D.engineering.room_geometry,roomsel:document.querySelector('select'),tools:document.querySelector('#tools'),hidden:new Set(),schedule:()=>{},resetLighting:()=>{}});
  const room=r.rooms.find(x=>x.id===2),p=r.floors.find(x=>x.id===room.geometry.floor_id).rings[0];
  const A=p[0],B=p[1],L=Math.hypot(B[0]-A[0],B[1]-A[1]),tx=(B[0]-A[0])/L,ty=(B[1]-A[1])/L,nx=-ty,ny=tx;
  const z=room.geometry.ceiling.world_z_mm-room.geometry.ceiling.height_mm;
  const pose={pos:[(A[0]+B[0])/2+nx*950,(A[1]+B[1])/2+ny*950,z+1500],yaw:Math.atan2(-ny,-nx),pitch:0,fov:57};
  window.inspectCanonicalDoor=()=>{const s=room.geometry.openings.find(q=>q.kind==='door').swing,h=s.hinge_world_xy_mm,f=s.free_edge_closed_world_xy_mm;return camera.inspect({pos:[h[0]-1150,(h[1]+f[1])/2,z+1100],yaw:0,pitch:0,fov:65})};
  const pixelSnapshot=()=>{const p=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,p);return p};
  const difference=(a,b)=>{let changed=0;for(let i=0;i<a.length;i+=4)if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>18)changed++;return changed/(a.length/4)};
  const chosen=new Map();
  window.inspectDoorPose=(id,open)=>{
   const d=HomeTwinWalk.doorsFromRecords(r).find(x=>x.id===id)||(id==='bathroom-door-63'?HomeTwinWalk.bathroomDoor(r):null);if(!d)throw Error('No canonical door '+id);
   const mid=d.hinge.map((x,i)=>(x+d.closed[i])/2),u=d.closed.map((x,i)=>(x-d.hinge[i])/d.length),n=[-u[1],u[0]],room=r.rooms.find(x=>x.id===({'living-entry':5,'office-detail-door':4,'bathroom-door-63':2,'bedroom-entry':1,'shower-entry':6,'kitchen-entry':7})[id]),nav=HomeTwinWalk.navigation(r);
   const z=room.geometry.ceiling?.world_z_mm-room.geometry.ceiling?.height_mm,base=Number.isFinite(z)?z:(room.geometry.ceiling_plane_z_mm-room.geometry.archive_ceiling_height_mm);
   if(!chosen.has(id)){
    const candidates=[1,-1].flatMap(sign=>[1000,1300,1600,800].flatMap(dist=>[0,-300,300].map(offset=>[mid[0]+sign*n[0]*dist+u[0]*offset,mid[1]+sign*n[1]*dist+u[1]*offset]))).filter(p=>nav.valid(...p));
    let best=null;
    for(const p of candidates){const pose={pos:[...p,(Number.isFinite(base)?base:-25)+1100],yaw:Math.atan2(mid[1]-p[1],mid[0]-p[0]),pitch:0,fov:72};camera.inspect(pose);camera.inspectDoor(id,false);const closed=pixelSnapshot();camera.inspectDoor(id,true);const score=difference(closed,pixelSnapshot());if(!best||score>best.score)best={pose,score};}
    if(!best||best.score<.025)throw Error('Door not visibly moving in any accessible camera pose: '+id+' '+JSON.stringify(best));
    chosen.set(id,best);
   }
   const best=chosen.get(id);camera.inspect(best.pose);return {...camera.inspectDoor(id,open),camera:best.pose,changed_pixel_fraction:best.score};
  };
  const state=camera.inspect(pose),pixels=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  const runs=(axis,fixed)=>{let ranges=[],start=-1,N=axis==='x'?canvas.width:canvas.height;for(let i=0;i<N;i++){const x=axis==='x'?i:fixed,y=axis==='x'?fixed:i,j=4*(y*canvas.width+x),dark=Math.max(pixels[j],pixels[j+1],pixels[j+2])<110;if(dark&&start<0)start=i;if(!dark&&start>=0){ranges.push([start,i-1]);start=-1}}return ranges.filter(q=>q[1]-q[0]<10).map(q=>(q[0]+q[1])/2)};
  const hs=runs('x',Math.round(canvas.height*.52)),vs=runs('y',Math.round(canvas.width*.52));
  const medianPitch=a=>{const d=a.slice(1).map((v,i)=>v-a[i]).filter(v=>v>20).sort((a,b)=>a-b);return d.length?d[Math.floor(d.length/2)]:null};
  const horizontal=medianPitch(hs),vertical=medianPitch(vs);
  return {state,pose,horizontal,vertical,ratio:horizontal&&vertical?horizontal/vertical:null,expected:183/118,lines:{hs,vs},revision:db.revision};
 },database);
 console.log('CANONICAL_WEBGL_PIXEL_MEASUREMENT '+JSON.stringify(result));
 fs.mkdirSync('inspection-output',{recursive:true});
 await page.locator('canvas').screenshot({path:'inspection-output/bath-wall-canonical.png'});
 fs.writeFileSync('inspection-output/report.json',JSON.stringify({result,errors,diagnostics,liveChecked:!!liveFrame&&!liveFailure,liveFailure},null,2));
 // A tightly cropped non-personal tile sample also travels via CI logs for automated image retrieval.
 const shot=await page.screenshot({clip:{x:310,y:220,width:380,height:340},type:'jpeg',quality:70});
 console.log('TILE_CROP_JPEG_BASE64 '+shot.toString('base64'));
 assert.equal(result.state.glError,0);
 assert.ok(result.horizontal&&result.vertical,'No measurable grout grid in actual WebGL pixels');
 assert.ok(Math.abs(result.ratio-result.expected)<.08,'Rendered tile ratio differs from measured module: '+JSON.stringify(result));
 // Capture all door states before reporting any live failure.
 const doorState=await page.evaluate(()=>window.inspectCanonicalDoor());
 assert.equal(doorState.glError,0);
 await page.locator('canvas').screenshot({path:'inspection-output/bath-door-canonical.png'});
 console.log('BATH_DOOR_CANONICAL_CAMERA '+JSON.stringify(doorState));

 for(const id of ['bathroom-door-63','living-entry','office-detail-door','bedroom-entry','shower-entry','kitchen-entry'])for(const open of [false,true]){const state=await page.evaluate(({id,open})=>window.inspectDoorPose(id,open),{id,open});assert.equal(state.glError,0);assert.ok(state.batches>0,'Missing moving surfaces '+id);assert.ok(state.changed_pixel_fraction>=.025,'Door not visible '+id);await page.locator('canvas').screenshot({path:`inspection-output/${id}-${open?'open':'closed'}.png`});console.log('DOOR '+JSON.stringify(state));if(liveFrame&&!liveFailure){const liveDoor=await liveFrame.evaluate(({id,open,pose})=>{window.homeTwinInspection.camera(pose);return window.homeTwinInspection.door(id,open)},{id,open,pose:state.camera});assert.equal(liveDoor.glError,0);assert.ok(liveDoor.batches>0);await liveFrame.locator('canvas.ht3-canvas').screenshot({path:`inspection-output/live-${id}-${open?'open':'closed'}.png`});}}
 // Return through the same actual UI button the owner uses; do not render a substitute scene.
 if(liveFrame&&!liveFailure){
  await liveFrame.getByRole('button',{name:'Обзор',exact:true}).click();
  for(const id of [1,2,4,5,6,7]){
   await liveFrame.evaluate(id=>{window.homeTwinInspection.selectRoom(id);return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))},id);
   await liveFrame.locator('canvas.ht3-canvas').screenshot({path:'inspection-output/live-overview-return-room-'+id+'.png'});
  }
  console.log('LIVE_OVERVIEW: captured overview before and after walk mode');
 }
 assert.deepEqual(errors,[]);if(!canonicalOnly)assert.equal(liveFailure,null,'Published viewer verification failed: '+JSON.stringify({liveFailure,diagnostics}));else console.log('CANONICAL_ONLY: published viewer not checked; separate live-release-gate tests checkout');
 console.log('PASS production camera + actual canonical geometry pixel proportions');
}finally{await browser.close()}
