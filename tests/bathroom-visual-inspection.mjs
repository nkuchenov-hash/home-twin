import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
const root=path.resolve(fileURLToPath(new URL('../',import.meta.url)));
const out=path.join(root,'bathroom-inspection-output');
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

 // Compute the expected dimensions from the same checked-out source, not a
 // screenshot, frozen hardcoded dimensions or a second model.
 const w={},expectedView={};
 new Function('window',fs.readFileSync(path.join(root,'working-model.js'),'utf8'))(w);
 w.HomeTwinWorking.openDatabase(expectedView,db);
 const r=db.records,bath=r.rooms.find(q=>q.id===2),z=bath.geometry.ceiling.world_z_mm-bath.geometry.ceiling.height_mm;
 const fixture=id=>r.photo_objects.find(q=>q.id===id);
 const expectedSlab=fixture(1020).parts[0],seat=fixture(1018).parts[2];
 const expectedDiag=expectedView.working.bathroom_seated_adult_diagnostic;
 assert.deepEqual(expectedDiag.contacts,[]);
 assert.equal(expectedDiag.estimated_forward_clearance_needed_mm,0);
 stage='bathroom GPU mesh and published source verification';
 const actual=await frame.evaluate(()=>{
  const a=window.homeTwinInspection,g=window.twinGeometry;
  a.selectRoom(2);
  const rec=g.database.records;
  const ids=[1015,1018,1020,1031,1032,190018];
  return {parts:Object.fromEntries(ids.filter(id=>id!==190018).map(id=>[id,rec.photo_objects.find(q=>q.id===id)?.parts])),
   diagnostic:g.data.working.bathroom_seated_adult_diagnostic,
   meshes:Object.fromEntries(ids.map(id=>[id,a.meshes(id)]))};
 });
 for(const id of [1015,1018,1020,1031,1032]){
  assert.deepEqual(actual.parts[id],fixture(id).parts,'Live viewer has different derived fixture parts '+id);
 }
 assert.deepEqual(actual.diagnostic.contacts,[]);
 assert.equal(actual.diagnostic.estimated_forward_clearance_needed_mm,0);
 for(const id of [1015,1018,1020,1031,1032,190018]){
  const m=actual.meshes[id];assert.ok(m.length&&m.some(q=>q.visible&&q.vertices>0),'Missing visible GPU mesh '+id);
 }
 const meshBounds=id=>[0,1,2].map(j=>[Math.min(...actual.meshes[id].map(q=>q.min[j])),Math.max(...actual.meshes[id].map(q=>q.max[j]))]);
 const b=meshBounds(1020);
 for(let j=0;j<3;j++){
  assert.ok(Math.abs(b[j][0]-expectedSlab[j])<1,'GPU countertop lower boundary differs on axis '+j);
  assert.ok(Math.abs(b[j][1]-expectedSlab[j]-expectedSlab[j+3])<1,'GPU countertop upper boundary differs on axis '+j);
 }
 record('bathroom-source-and-gpu',{countertopDepthMm:b[1][1]-b[1][0],countertopTopMm:b[2][1]-z,countertopThicknessMm:b[2][1]-b[2][0],meshes:actual.meshes,diagnostic:actual.diagnostic});
 const canvas=frame.locator('canvas.ht3-canvas');await canvas.waitFor({state:'visible'});
 await canvas.evaluate(e=>{const scale=Math.min(1,900/e.clientWidth,650/e.clientHeight);if(scale<1){e.style.setProperty('width',Math.round(e.clientWidth*scale)+'px','important');e.style.setProperty('height',Math.round(e.clientHeight*scale)+'px','important');}});
 await frame.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const centerX=seat[0]+seat[3]/2,front=expectedSlab[1];
 // Positions are diagnostic camera settings only. Aim at canonical model
 // fixtures, use two oblique perspectives and an overhead comparison.
 const views=[
  {name:'front',pos:[centerX+340,front-850,z+1550],target:[centerX+300,front,z+725],fov:82},
  {name:'side',pos:[centerX+650,front-700,z+1450],target:[centerX,front-100,z+660],fov:82},
  {name:'above',pos:[centerX+360,front-550,z+2200],target:[centerX+220,front-70,z+450],fov:82}
 ];
 for(const {name,pos,target,fov} of views){
  const [dx,dy,dz]=target.map((n,j)=>n-pos[j]);
  const pose={pos,yaw:Math.atan2(dy,dx),pitch:Math.atan2(dz,Math.hypot(dx,dy)),fov};
  for(const seated of [true,false]){
   stage='bathroom '+name+(seated?' seated':' fixtures');
   const shot=await frame.evaluate(({pose,seated})=>{
    const a=window.homeTwinInspection;a.hide(190018,!seated);
    const state=a.camera(pose),visibility=a.meshes(190018).some(q=>q.visible);
    return {state,visibility,capture:a.capture({reuseRenderedFrame:true})};
   },{pose,seated});
   assert.equal(shot.state.glError,0);assert.equal(shot.visibility,seated);
   const nameP='bathroom-'+name+(seated?'-seated':'-fixtures')+'.png';
   assert.ok(shot.capture.png.startsWith('data:image/png;base64,'));
   const bytes=Buffer.from(shot.capture.png.split(',')[1],'base64');
   assert.ok(bytes.length>1000);
   fs.writeFileSync(path.join(out,nameP),bytes);
   record(nameP,{pose:shot.capture.pose,width:shot.capture.width,height:shot.capture.height,manikinVisible:shot.visibility});
  }
 }
 await frame.evaluate(()=>window.homeTwinInspection.hide(190018,false));
 report.liveChecked=!!process.env.HOME_TWIN_INSPECTION_URL;
 report.geometryGate='bathroom-gpu-passed';
 report.photoMatch='manual-photo-review-required';
 console.log('BATHROOM_GPU_VERIFIED '+JSON.stringify({depth_mm:b[1][1]-b[1][0],contacts:actual.diagnostic.contacts.length,live:report.liveChecked}));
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
