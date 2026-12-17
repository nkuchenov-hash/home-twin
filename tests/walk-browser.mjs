import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
const db=JSON.parse(fs.readFileSync(new URL('../apartment-db.json',import.meta.url),'utf8'));
const bed=db.records.photo_objects.find(o=>o.id===1001);
assert.ok(bed,'Canonical bedroom bed required');
const actualColor=bed.parts.map(p=>p[6]).filter(c=>/^#[0-9a-f]{6}$/i.test(c)).map(c=>c.slice(1).match(/../g).map(s=>parseInt(s,16))).sort((a,b)=>(b[0]+b[1]-b[2])-(a[0]+a[1]-a[2]))[0];
assert.ok(actualColor);
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:800,height:600}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setContent('<!doctype html><canvas id="scene" width="640" height="480" style="width:640px;height:480px;display:block"></canvas><div id="tools"><select id="rooms"><option value="3">Test room</option></select></div>');
 await page.addScriptTag({path:fileURLToPath(new URL('../walk-camera.js',import.meta.url))});
 await page.addScriptTag({path:fileURLToPath(new URL('../office-update-loader.js',import.meta.url))});
 await page.evaluate(({actualColor})=>{
  const canvas=document.getElementById('scene'),gl=canvas.getContext('webgl2',{preserveDrawingBuffer:true,antialias:false});if(!gl)throw Error('WebGL2 unavailable');
  const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
  const sofa=HomeOffice.sofaMaterialSource(),swatch=gl.createProgram();
  gl.attachShader(swatch,shader(gl.VERTEX_SHADER,'#version 300 es\nvoid main(){gl_Position=vec4(0.,0.,0.,1.);gl_PointSize=1.;}'));
  gl.attachShader(swatch,shader(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;'+sofa.glsl+'out vec4 result;void main(){vec4 c=htSofaSample(vec2(-.5,0.));result=vec4(c.rgb,c.a*.5+.5);}'));
  gl.linkProgram(swatch);
  if(!gl.getProgramParameter(swatch,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(swatch));
  gl.useProgram(swatch);
  const oldUnit=gl.getParameter(gl.ACTIVE_TEXTURE);
  const restore=HomeOffice.bindSofaSwatches(sofa.pixels)(gl,swatch);
  gl.drawArrays(gl.POINTS,0,1);
  const pixel=new Uint8Array(4);
  gl.readPixels(319,239,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
  restore();
  if(gl.getParameter(gl.ACTIVE_TEXTURE)!==oldUnit)throw Error('Sofa texture changed the active texture unit');
  const expected=sofa.pixels.slice(0,4).map((v,i)=>(v+sofa.pixels[60+i])/2);
  expected[3]=expected[3]*.5+.5;
  if(gl.getError()||expected.some((v,i)=>Math.abs(pixel[i]-Math.round(v*255))>1))throw Error('Sofa texture changed photo samples or wrap interpolation');
  gl.deleteProgram(swatch);
  const pvc=gl.createProgram(),pvcSource=HomeOffice.pvcMaterialSource();
  gl.attachShader(pvc,shader(gl.VERTEX_SHADER,'#version 300 es\nvoid main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}'));
  gl.attachShader(pvc,shader(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;'+pvcSource+'out vec4 result;void main(){vec3 p=vec3(gl_FragCoord.xy*.09,0.);vec3 n=gl_FragCoord.x<320.?vec3(0.,0.,1.):vec3(0.,1.,0.);result=vec4(htPvcFinish(vec3(.86),p,n,vec3(0.,0.,1.)),1.);}'));
  gl.linkProgram(pvc);if(!gl.getProgramParameter(pvc,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pvc));
  gl.useProgram(pvc);gl.viewport(0,0,640,480);gl.drawArrays(gl.TRIANGLES,0,3);
  const pvcPixels=new Uint8Array(64*64*4),edge=new Uint8Array(4);gl.readPixels(20,20,64,64,gl.RGBA,gl.UNSIGNED_BYTE,pvcPixels);gl.readPixels(400,50,1,1,gl.RGBA,gl.UNSIGNED_BYTE,edge);
  const vals=Array.from(pvcPixels.filter((_,i)=>i%4===0));if(new Set(vals).size<3||Math.max(...vals)-Math.min(...vals)>18||Math.abs(vals[0]-edge[0])<8||gl.getError())throw Error('PVC grain or satin response missing / excessive');
  gl.deleteProgram(pvc);
  const p=gl.createProgram();
  gl.attachShader(p,shader(gl.VERTEX_SHADER,'#version 300 es\nin vec3 aPosition;in vec4 aColor;in vec3 aNormal;out vec4 col;void main(){gl_Position=vec4((aPosition+aNormal*.001)/4000.0,1.0);col=aColor;}'));
  gl.attachShader(p,shader(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;in vec4 col;out vec4 result;void main(){result=col;}'));
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);
  const position=gl.getAttribLocation(p,'aPosition'),color=gl.getAttribLocation(p,'aColor'),normal=gl.getAttribLocation(p,'aNormal');
  const batches=[];
  function wall(x,X,rgb,format){
   const positions=[[x,1000,700],[X,1000,700],[X,1000,2500],[x,1000,700],[X,1000,2500],[x,1000,2500]];
   const stride=format==='packed'?28:36,raw=new ArrayBuffer(positions.length*stride),view=new DataView(raw),bytes=new Uint8Array(raw);
   positions.forEach((v,i)=>{const base=i*stride;v.forEach((a,j)=>view.setFloat32(base+j*4,a,true));if(format==='packed'){bytes.set([...rgb,255],base+12);[0,1,0].forEach((a,j)=>view.setFloat32(base+16+j*4,a,true));}else{[0,1,0].forEach((a,j)=>view.setFloat32(base+12+j*4,a,true));rgb.forEach((a,j)=>view.setFloat32(base+24+j*4,a/255,true));}});
   const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,raw,gl.STATIC_DRAW);
   HomeTwinWalk.pointer(gl,position,3,gl.FLOAT,false,stride,0);
   HomeTwinWalk.pointer(gl,color,format==='packed'?4:3,format==='packed'?gl.UNSIGNED_BYTE:gl.FLOAT,format==='packed',stride,format==='packed'?12:24);
   HomeTwinWalk.pointer(gl,normal,3,gl.FLOAT,false,stride,format==='packed'?16:12);
   batches.push({id:batches.length+100,buf,n:positions.length,t:false});
  }
  wall(1100,2020,actualColor,'packed');wall(2040,3000,[66,170,235],'float');
  const ring=[[0,0],[4000,0],[4000,4000],[0,4000],[0,0]],records={rooms:[{id:3,label_xy_mm:[2000,2000],geometry:{floor_id:1,bounds:[0,0,4000,4000]}}],floors:[{id:1,rings:[ring]}],walls:[],uncertain_walls:[],objects:[],photo_objects:[],plan_features:[]};
  const controls=document.getElementById('tools'),roomsel=document.getElementById('rooms');
  const controller=HomeTwinWalk.mount({canvas,gl,batches,records,geometry:{},roomsel,tools:controls,hidden:new Set(),schedule:()=>{},resetLighting:()=>{}});
  window.walkTest={gl,controller,actualColor};controls.querySelector('button').click();
 },{actualColor});
 await page.waitForFunction(()=>window.walkTest.controller.active);
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const result=await page.evaluate(()=>{const {gl,actualColor,controller}=window.walkTest;const at=(x,y)=>{const a=new Uint8Array(4);gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,a);return [...a]};return {packed:at(480,240),float:at(160,240),actualColor,active:controller.active,error:gl.getError()}});
 const shade=.76+.24*.6/Math.hypot(.4,.6,1);
 for(const [name,target] of [['packed',actualColor],['float',[66,170,235]]])for(let i=0;i<3;i++)assert.ok(Math.abs(result[name][i]-target[i]*shade)<12,name+' color mismatch '+JSON.stringify(result));
 assert.equal(result.error,0);assert.deepEqual(errors,[]);
 const captures=await page.evaluate(()=>{
  const {controller}=window.walkTest,pose={pos:[2000,2000,1600],yaw:-Math.PI/2,pitch:0,fov:70};
  controller.inspect(pose);
  const existing=controller.captureFrame({reuseRenderedFrame:true});
  const redrawn=controller.captureFrame();
  return {identical:existing.png===redrawn.png,png:existing.png.startsWith('data:image/png;base64,')};
 });
 assert.deepEqual(captures,{identical:true,png:true},'Synchronous capture must preserve the rendered WebGL frame');

 // Drive the real keyboard handlers with deterministic animation timestamps.
 const movement=await page.evaluate(()=>{
  const {controller}=window.walkTest,oldRAF=window.requestAnimationFrame,oldCancel=window.cancelAnimationFrame;
  const pending=new Map();let seq=0,time=1000;
  window.requestAnimationFrame=fn=>{pending.set(++seq,fn);return seq};
  window.cancelAnimationFrame=id=>pending.delete(id);
  const event=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true,cancelable:true}));
  const step=()=>{time+=40;const callbacks=[...pending.values()];pending.clear();callbacks.forEach(fn=>fn(time))};
  const pos=()=>controller.captureFrame({reuseRenderedFrame:true}).pose.pos[1];
  try{
   controller.inspect({pos:[2000,3000,1600],yaw:-Math.PI/2,pitch:0,fov:70});
   event('keydown','KeyW');step();let y=pos();step();const walk=y-pos();
   event('keydown','ShiftLeft');y=pos();step();const run=y-pos();
   event('keydown','ShiftRight');event('keyup','ShiftLeft');y=pos();step();const right=y-pos();
   event('keyup','ShiftRight');y=pos();step();const released=y-pos();
   window.dispatchEvent(new Event('blur'));y=pos();step();const blurred=y-pos();
   return {walk,run,right,released,blurred};
  }finally{window.requestAnimationFrame=oldRAF;window.cancelAnimationFrame=oldCancel;}
 });
 for(const [key,expected] of Object.entries({walk:50,run:120,right:120,released:50,blurred:0}))assert.ok(Math.abs(movement[key]-expected)<.01,key+' movement: '+JSON.stringify(movement));
 // The actual ruler button and canvas pointer events, not just the diagnostic API.
 await page.evaluate(()=>window.walkTest.controller.inspect({pos:[2000,2000,1600],yaw:-Math.PI/2,pitch:0,fov:70,orthoHeight:2400}));
 await page.getByRole('button',{name:'Рулетка',exact:true}).click();
 const box=await page.locator('#scene').boundingBox();
 await page.mouse.move(box.x+500-5,box.y+420-4);
 await page.waitForFunction(()=>document.querySelector('output').textContent.includes('Угол'));
 await page.mouse.click(box.x+500-5,box.y+420-4);
 await page.mouse.move(box.x+316+4,box.y+420-4);
 await page.waitForFunction(()=>document.querySelector('output').textContent.includes('920 мм'));
 assert.equal(await page.locator('[data-home-twin-tape] line').evaluate(el=>el.style.display!=='none'),true);
 await page.mouse.click(box.x+316+4,box.y+420-4);
 await page.mouse.move(box.x+400,box.y+300);
 await page.waitForFunction(()=>document.querySelector('output').textContent.includes('920 мм'));
 assert.equal(await page.locator('[data-home-twin-tape] line').evaluate(el=>el.style.display!=='none'),true);
 await page.keyboard.press('Escape');
 assert.equal(await page.locator('[data-home-twin-tape]').isVisible(),false);
 await page.getByRole('button',{name:'Рулетка',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Рулетка',exact:true}).getAttribute('aria-pressed'),'false');
 assert.deepEqual(errors,[]);
 console.log('PASS tape button, vertex snapping, live preview, exact 920 mm, completed line, Escape');
 await page.getByRole('button',{name:'Обзор',exact:true}).click();
 assert.equal(await page.evaluate(()=>window.walkTest.controller.active),false);
 console.log('PASS actual WebGL pixels, packed and float attributes, overview switch',JSON.stringify(result));
} finally {await browser.close()}
