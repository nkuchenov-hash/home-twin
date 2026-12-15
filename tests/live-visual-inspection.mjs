import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
const root=fileURLToPath(new URL('../',import.meta.url));
const out=path.join(root,'live-inspection-output');
fs.mkdirSync(out,{recursive:true});
const db=JSON.parse(fs.readFileSync(path.join(root,'apartment-db.json'),'utf8'));
const report={revision:db.revision,commit:process.env.GITHUB_SHA||null,liveChecked:false,checks:[],errors:[],photoMatch:'not-verified',referenceBaseline:'not-verified'};
let browser,server,page,frame;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'};
function record(name,detail){report.checks.push({name,detail});}
function medianPitch(a){const d=a.slice(1).map((v,i)=>v-a[i]).filter(v=>v>20).sort((a,b)=>a-b);return d.length?d[Math.floor(d.length/2)]:null;}
try{
 const password=process.env.HOME_TWIN_PASSWORD;
 assert.ok(password,'BLOCKED: HOME_TWIN_PASSWORD is not configured; encrypted production interface cannot be opened. No fallback is accepted.');
 server=http.createServer((req,res)=>{try{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const rel=pathname==='/'?'index.html':pathname.replace(/^\\/+/,''),file=path.resolve(root,rel);
  if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
 }catch{res.writeHead(404);res.end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url=process.env.HOME_TWIN_INSPECTION_URL||('http://127.0.0.1:'+server.address().port+'/');
 report.url=url;
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
 page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.locator('#password').fill(password);await page.locator('#unlock button').click();
 const iframe=page.locator('iframe[title="Home Twin"]');await iframe.waitFor({timeout:60000});
 frame=await (await iframe.elementHandle()).contentFrame();assert.ok(frame);
 await frame.waitForFunction(()=>typeof window.twinNavigate==='function',{timeout:60000});
 await frame.evaluate(()=>window.twinNavigate('three'));
 await frame.waitForFunction(()=>!!window.homeTwinInspection,{timeout:60000});
 const api=await frame.evaluate(()=>({geometry:window.homeTwinInspection.geometry(),methods:Object.keys(window.homeTwinInspection)}));
 assert.equal(api.geometry.revision,db.revision,'Viewer revision differs from checkout');
 for(const method of ['camera','selectRoom','meshes','pixels','hide','distance'])assert.ok(api.methods.includes(method),'Missing production inspector method '+method);
 const canvas=frame.locator('canvas.ht3-canvas');await canvas.waitFor({state:'visible'});
 await frame.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const roomList=await frame.evaluate(()=>{const r=window.twinGeometry.database.records;return r.rooms.flatMap(room=>{const p=r.floors.find(x=>x.id===room.geometry?.floor_id)?.rings?.[0],c=room.geometry?.ceiling;if(!p||!c)return[];const a=p[0],b=p[1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!L)return[];const nx=-(b[1]-a[1])/L,ny=(b[0]-a[0])/L,z=c.world_z_mm-c.height_mm;return [{id:room.id,name:room.name,pose:{pos:[(a[0]+b[0])/2+nx*950,(a[1]+b[1])/2+ny*950,z+1500],yaw:Math.atan2(-ny,-nx),pitch:0,fov:57}}];});});
 assert.ok(roomList.length>=5,'Expected actual apartment rooms');
 for(const room of roomList){
  const result=await frame.evaluate(({id,pose})=>{const a=window.homeTwinInspection;a.selectRoom(id);return {state:a.camera(pose),selected:a.geometry().room};},room);
  assert.equal(String(result.selected),String(room.id));assert.equal(result.state.glError,0);assert.ok(result.state.batches>0);
  await canvas.screenshot({path:path.join(out,'room-'+room.id+'.png')});
  record('room-'+room.id,result);
 }
 const bath=roomList.find(x=>Number(x.id)===2);assert.ok(bath);
 const measured=await frame.evaluate(({id,pose})=>{const a=window.homeTwinInspection;a.selectRoom(id);const state=a.camera({...pose,orthoHeight:1500});return {state,pixels:a.pixels()};},bath);
 assert.equal(measured.state.glError,0);assert.equal(measured.state.pose.orthoHeight,1500);
 await canvas.screenshot({path:path.join(out,'bath-orthographic.png')});
 const horizontal=medianPitch(measured.pixels.lines.hs),vertical=medianPitch(measured.pixels.lines.vs),ratio=horizontal&&vertical?horizontal/vertical:null;
 record('bath-tile-pixels',{horizontal,vertical,ratio,expected:183/118,pose:measured.state.pose});
 const meshes=await frame.evaluate(()=>window.homeTwinInspection.meshes());
 assert.ok(meshes.length>0&&meshes.every(m=>m.dimensionsMm.every(Number.isFinite)));
 fs.writeFileSync(path.join(out,'render-meshes.json'),JSON.stringify(meshes,null,2));
 const visible=meshes.find(m=>m.visible&&Number(m.id)>=1000&&Number(m.id)<900000);
 assert.ok(visible,'No addressable furniture/fixture mesh found');
 const toggle=await frame.evaluate(id=>{const a=window.homeTwinInspection;try{return {hidden:a.hide(id,true),visibleAfterHide:a.meshes(id).some(x=>x.visible),restored:a.hide(id,false)===false};}finally{a.hide(id,false);}},visible.id);
 assert.deepEqual(toggle,{hidden:true,visibleAfterHide:false,restored:true});record('mesh-hide-restore',{id:visible.id,...toggle});
 assert.equal(await frame.evaluate(()=>window.homeTwinInspection.distance([0,0,0],[180,115,0])),Math.hypot(180,115));
 record('distance-mm','3D point distance');
 report.liveChecked=true;
 assert.ok(horizontal&&vertical,'No measurable grout grid on production canvas');
 assert.ok(Math.abs(ratio-183/118)<.08,'Production tile ratio differs from measured module');
 assert.deepEqual(report.errors,[]);
 report.geometryGate='passed';
 // An automatic geometry pass is not approval of uncalibrated photo appearance.
 const reference=path.join(root,'inspection-references','manifest.json');
 if(!fs.existsSync(reference))throw Error('BLOCKED: no approved photographic reference manifest; cannot certify appearance or publish');
 const manifest=JSON.parse(fs.readFileSync(reference,'utf8'));
 assert.ok(Array.isArray(manifest.views)&&manifest.views.length,'No approved reference views');
 // A registered reference must be explicitly processed; a manifest alone is not approval.
 throw Error('BLOCKED: reference comparison engine and calibrated reference views still required');
}catch(e){
 report.failure=e.message;console.error(e.message);
 if(frame)await frame.locator('canvas.ht3-canvas').screenshot({path:path.join(out,'failure.png'),timeout:3000}).catch(()=>{});
 process.exitCode=1;
}finally{
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
 console.log('INSPECTION '+JSON.stringify({revision:report.revision,liveChecked:report.liveChecked,geometryGate:report.geometryGate||'not-passed',photoMatch:report.photoMatch,failure:report.failure||null}));
 if(browser)await browser.close();if(server)await new Promise(resolve=>server.close(resolve));
}
