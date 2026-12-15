import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const root=new URL('../',import.meta.url),read=n=>fs.readFileSync(new URL(n,root),'utf8');
const database=JSON.parse(read('apartment-db.json'));
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1000,height:800},deviceScaleFactor:1});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const password=process.env.HOME_TWIN_PASSWORD;
const live='https://nkuchenov-hash.github.io/home-twin/';
try {
 await page.goto(live+'?inspection='+Date.now(),{waitUntil:'domcontentloaded'});
 let liveFrame=null;
 if(password){
  await page.locator('#password').fill(password);await page.locator('#unlock button').click();
  const iframe=page.locator('iframe[title="Home Twin"]');await iframe.waitFor({timeout:60000});
  liveFrame=await (await iframe.elementHandle()).contentFrame();
  await liveFrame.waitForFunction(()=>typeof window.twinNavigate==='function',{timeout:60000});
  await liveFrame.evaluate(()=>window.twinNavigate('three'));
  await liveFrame.waitForFunction(()=>!!window.homeTwinInspection,{timeout:60000});
  const livePose=await liveFrame.evaluate(()=>{const r=window.twinGeometry.database.records,room=r.rooms.find(x=>x.id===2),p=r.floors.find(x=>x.id===room.geometry.floor_id).rings[0],a=p[0],b=p[1],L=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/L,ny=(b[0]-a[0])/L,z=room.geometry.ceiling.world_z_mm-room.geometry.ceiling.height_mm;return {pos:[(a[0]+b[0])/2+nx*950,(a[1]+b[1])/2+ny*950,z+1500],yaw:Math.atan2(-ny,-nx),pitch:0,fov:57}});await liveFrame.evaluate(p=>window.homeTwinInspection.camera(p),livePose);fs.mkdirSync('inspection-output',{recursive:true});await liveFrame.locator('canvas.ht3-canvas').screenshot({path:'inspection-output/bath-wall-live.png'});console.log('LIVE_UI: unlocked actual published viewer and captured bathroom');
 }else console.log('LIVE_UI_BLOCKED: HOME_TWIN_PASSWORD secret not configured; login page checked only');
 // The fallback exercises the existing production camera and real canonical database,
 // not a hand-built synthetic tile sample or a second persistent model.
 await page.setContent('<canvas id="scene" style="width:1000px;height:800px;display:block"></canvas><div id="tools"><select id="rooms"><option value="2">Ванная</option></select></div>');
 await page.addScriptTag({path:fileURLToPath(new URL('working-model.js',root))});
 await page.addScriptTag({path:fileURLToPath(new URL('walk-camera.js',root))});
 const result=await page.evaluate(db=>{
  const D={},geom=HomeTwinWorking.openDatabase(D,db),r=geom.database.records;
  const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2',{preserveDrawingBuffer:true,antialias:false});if(!gl)throw Error('WebGL2 required');
  const batches=[],groups=new Map();
  for(const f of D.working.surfaces){const key=HomeTwinWalk.surfaceGroup(f)||'main';if(!groups.has(key))groups.set(key,[]);for(let k=1;k+1<f.pts.length;k++)for(const p of [f.pts[0],f.pts[k],f.pts[k+1]])groups.get(key).push({p,c:f.color})}
  for(const [walkGroup,verts] of groups){const arr=new ArrayBuffer(verts.length*16),f=new Float32Array(arr),b=new Uint8Array(arr);verts.forEach((v,k)=>{f.set(v.p,k*4);b.set(v.c,k*16+12)});const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,arr,gl.STATIC_DRAW);batches.push({id:0,buf,n:verts.length,t:false,canonical:true,walkGroup})}
  const camera=HomeTwinWalk.mount({canvas,gl,batches,records:r,geometry:D.engineering.room_geometry,roomsel:document.querySelector('select'),tools:document.querySelector('#tools'),hidden:new Set(),schedule:()=>{},resetLighting:()=>{}});
  const room=r.rooms.find(x=>x.id===2),p=r.floors.find(x=>x.id===room.geometry.floor_id).rings[0];
  const A=p[0],B=p[1],L=Math.hypot(B[0]-A[0],B[1]-A[1]),tx=(B[0]-A[0])/L,ty=(B[1]-A[1])/L,nx=-ty,ny=tx;
  const z=room.geometry.ceiling.world_z_mm-room.geometry.ceiling.height_mm;
  const pose={pos:[(A[0]+B[0])/2+nx*950,(A[1]+B[1])/2+ny*950,z+1500],yaw:Math.atan2(-ny,-nx),pitch:0,fov:57};
  window.inspectCanonicalOrtho=()=>{const state=camera.inspect({...pose,orthoHeight:1500}),p1=camera.pickPixel(canvas.width*.42,canvas.height*.52),p2=camera.pickPixel(canvas.width*.58,canvas.height*.52);return {state,p1,p2,expectedMm:canvas.width*.16*1500/canvas.height,pixels:camera.inspectPixels()};};
  window.inspectCanonicalDoor=()=>{const s=room.geometry.openings.find(q=>q.kind==='door').swing,h=s.hinge_world_xy_mm,f=s.free_edge_closed_world_xy_mm;return camera.inspect({pos:[h[0]-1150,(h[1]+f[1])/2,z+1100],yaw:0,pitch:0,fov:65})};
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
 fs.writeFileSync('inspection-output/report.json',JSON.stringify({result,errors,liveChecked:!!liveFrame},null,2));
 // A tightly cropped non-personal tile sample also travels via CI logs for automated image retrieval.
 const shot=await page.screenshot({clip:{x:310,y:220,width:380,height:340},type:'jpeg',quality:70});
 // Do not publish image bytes to job logs.
 assert.equal(result.state.glError,0);
 assert.ok(result.horizontal&&result.vertical,'No measurable grout grid in actual WebGL pixels');
 assert.ok(Math.abs(result.ratio-result.expected)<.08,'Rendered tile ratio differs from measured module: '+JSON.stringify(result));
 assert.deepEqual(errors,[]);
 const doorState=await page.evaluate(()=>window.inspectCanonicalDoor());
 assert.equal(doorState.glError,0);
 await page.locator('canvas').screenshot({path:'inspection-output/bath-door-canonical.png'});
 console.log('BATH_DOOR_CANONICAL_CAMERA '+JSON.stringify(doorState));

 const ortho=await page.evaluate(()=>window.inspectCanonicalOrtho());
 assert.equal(ortho.state.glError,0);
 assert.equal(ortho.state.pose.orthoHeight,1500);
 assert.ok(ortho.p1&&ortho.p2,'Orthographic ruler must hit actual triangles');
 const distance=Math.hypot(...ortho.p1.pointMm.map((v,i)=>v-ortho.p2.pointMm[i]));
 assert.ok(Math.abs(distance-ortho.expectedMm)<2,'Orthographic ruler differs from known projected distance: '+distance);
 assert.ok(ortho.pixels.lines.hs.length>=3&&ortho.pixels.lines.vs.length>=3,'Orthographic render grout grid missing');
 await page.locator('canvas').screenshot({path:'inspection-output/bath-wall-orthographic.png'});
 fs.writeFileSync('inspection-output/orthographic-ruler.json',JSON.stringify({...ortho,distanceMm:distance},null,2));
 console.log('PASS orthographic projection and actual surface ruler '+JSON.stringify({distanceMm:distance,expectedMm:ortho.expectedMm}));
 console.log('PASS production camera + actual canonical geometry pixel proportions');
}finally{await browser.close()}
