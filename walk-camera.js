/* First-person camera on existing shared WebGL buffers; no new model. */
(function homeTwinWalkModule(global){
 "use strict";
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const pointIn=(x,y,r)=>{let inside=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside};
 const inRings=(x,y,rings)=>rings.reduce((v,r)=>v!==pointIn(x,y,r),false);
 function distSeg(x,y,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)}
 function navigation(records){
  const floors=records.floors||[],walls=[...(records.walls||[]),...(records.uncertain_walls||[])].filter(w=>w.rings?.length);
  // Thresholds are derived from the same measured/archive door and floor records.
  const passages=[],room=id=>records.rooms.find(r=>r.id===id),floor=id=>floors.find(f=>f.id===room(id)?.geometry?.floor_id);
  const office=room(4),door=office?.working?.door?.inner,officeY=office?.geometry?.bounds?.[1];
  if(door&&Number.isFinite(officeY)&&floor(3)){const points=floor(3).rings.flat().filter(p=>p[0]>=door[0]-20&&p[0]<=door[1]+20&&p[1]<officeY&&p[1]>officeY-350);if(points.length)passages.push([door[0],Math.max(...points.map(p=>p[1]))-15,door[1],officeY+20]);}
  const kitchen=room(7),balcony=room(8),ka=kitchen?.geometry?.bounds,ba=balcony?.geometry?.bounds;
  if(ka&&ba&&ba[1]>ka[3]&&ba[1]-ka[3]<600){const low=ka[3],high=ba[1],wins=(records.windows||[]).filter(w=>w.z>200&&w.rings?.some(r=>r.some(p=>p[1]>=low-5&&p[1]<=high+5)));if(wins.length){const left=Math.max(...wins.flatMap(w=>w.rings.flat().map(p=>p[0]))),rightEdges=walls.flatMap(w=>w.rings.flat().filter(p=>p[0]>left&&p[1]>=low-5&&p[1]<=high+5).map(p=>p[0])).sort((a,b)=>a-b),right=rightEdges[0];if(right-left>=500&&right-left<=1400&&!walls.some(w=>inRings((left+right)/2,(low+high)/2,w.rings)))passages.push([left,low-15,right,high+15]);}}
  function open(x,y){if(passages.some(([a,b,c,d])=>x>a&&x<c&&y>b&&y<d))return true;if(walls.some(w=>inRings(x,y,w.rings)))return false;if(floors.some(f=>inRings(x,y,f.rings)))return true;
   // Surveyed floor polygons can stop at the edge of a doorway. Permit short gaps only outside wall sections.
   return floors.some(f=>f.rings.some(r=>r.some((a,i)=>distSeg(x,y,a,r[(i+1)%r.length])<=110)))}
  function valid(x,y){return [[0,0],[105,0],[-105,0],[0,105],[0,-105],[74,74],[-74,74],[74,-74],[-74,-74]].every(([a,b])=>open(x+a,y+b))}
  function move(p,dx,dy){const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/45));for(let i=0;i<steps;i++){let x=p[0]+dx/steps,y=p[1]+dy/steps;if(valid(x,p[1]))p[0]=x;if(valid(p[0],y))p[1]=y}return p}
  function spawn(id){const r=records.rooms.find(r=>String(r.id)===String(id))||records.rooms.find(r=>r.id===3)||records.rooms[0];const f=floors.find(f=>f.id===r.geometry?.floor_id),b=r.geometry?.bounds;if(!b)return null;const p=r.label_xy_mm||[(b[0]+b[2])/2,(b[1]+b[3])/2];let best=null,bd=Infinity;for(let x=b[0]+110;x<b[2]-100;x+=120)for(let y=b[1]+110;y<b[3]-100;y+=120){if(f&&!inRings(x,y,f.rings)||!valid(x,y))continue;const d=Math.hypot(x-p[0],y-p[1]);if(d<bd){best=[x,y];bd=d}}return best}
  return {valid,move,spawn}
 }
 function entrance(records,nav){const r=records.rooms.find(r=>r.id===3),m=r?.measurement?.upper_entrance_recess,a=m?.design_candidate?.anchor;if(!a||!m.width_mm)return null;const x=a.world_x_left-m.width_mm/2;for(let d=1500;d>=800;d-=25){const y=a.world_y_back+d;if(nav.valid(x,y))return {pos:[x,y,a.world_z_floor+1600],yaw:-Math.PI/2,pitch:Math.atan2(m.ceiling_z_calculated_mm/2-1600,d),fov:Math.min(105,Math.max(76,2*Math.atan((1600+150)/d)*180/Math.PI))}}return null}
 function axes(yaw,pitch){return {f:[Math.cos(yaw)*Math.cos(pitch),Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch)],r:[Math.sin(yaw),-Math.cos(yaw),0],u:[-Math.cos(yaw)*Math.sin(pitch),-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch)]}}
 const captured=new WeakMap(),programAttrs=new WeakMap();
 function pointer(gl,index,size,type,normalized,stride,offset){
  gl.vertexAttribPointer(index,size,type,normalized,stride,offset);
  const buffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING),program=gl.getParameter(gl.CURRENT_PROGRAM);
  if(!buffer||!program)return;
  let names=programAttrs.get(program);if(!names){names=new Map();for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_ATTRIBUTES);i++){const a=gl.getActiveAttrib(program,i);if(a)names.set(gl.getAttribLocation(program,a.name),a.name)}programAttrs.set(program,names)}
  const name=(names.get(index)||'').toLowerCase(),a={size,type,normalized,stride,offset,name};
  let m=captured.get(buffer);if(!m){m={};captured.set(buffer,m)}
  if(/color|colour|rgba|rgb|^c$|^ac$|^a_c$|^col$/.test(name)||(type===gl.UNSIGNED_BYTE&&size>=3))m.color=a;
  else if(/position|pos|^p$|^ap$|^a_p$/.test(name)||(type===gl.FLOAT&&size===3&&offset===0))m.position=a;
  else if(size===4&&!m.color)m.color=a;
 }
 function layout(gl,b,bytes){
  const m=captured.get(b.buf);
  if(m?.position&&m?.color)return {b,p:m.position,c:m.color};
  // Canonical surface batches explicitly use float XYZ and packed RGBA.
  if(b.canonical||b.project||bytes===b.n*16)return {b,p:{size:3,type:gl.FLOAT,normalized:false,stride:16,offset:0},c:{size:4,type:gl.UNSIGNED_BYTE,normalized:true,stride:16,offset:12}};
  return null;
 }
 function mount({canvas,gl,batches,records,geometry,roomsel,tools,hidden,schedule,resetLighting,overviewButtons=[]}){
  const doc=canvas.ownerDocument,w=doc.defaultView,nav=navigation(records),keys=new Set(),listeners=[],pose={pos:[0,0,1600],yaw:-Math.PI/2,pitch:0,fov:70};let active=false,frame=0,last=0,dirty=true,drag=null,program=null,vao=null,layouts=[],disconnected=false;
  const btn=doc.createElement('button'),hint=doc.createElement('div');btn.type='button';btn.setAttribute('aria-pressed','false');btn.textContent='От первого лица';hint.hidden=true;hint.style.cssText='font-size:12px;line-height:1.4;color:#53616a;padding:3px 0';hint.textContent='WASD — идти · мышь — смотреть · Esc — освободить курсор';tools.prepend(btn,hint);
  const is2=typeof gl.createVertexArray==='function',ext=is2?null:gl.getExtension('OES_vertex_array_object'),bindVAO=v=>is2?gl.bindVertexArray(v):ext.bindVertexArrayOES(v),vaoParam=is2?gl.VERTEX_ARRAY_BINDING:ext?.VERTEX_ARRAY_BINDING_OES;
  function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(msg)}return s}
  function setup(){if(program)return;if(!is2&&!ext)throw Error('Браузер не поддерживает VAO');const old=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
   try{layouts=batches.filter(b=>b.buf&&b.n>0).map(b=>{gl.bindBuffer(gl.ARRAY_BUFFER,b.buf);const bytes=gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE);return layout(gl,b,bytes)}).filter(Boolean)}finally{gl.bindBuffer(gl.ARRAY_BUFFER,old)}
   if(layouts.length!==batches.filter(b=>b.buf&&b.n>0).length)throw Error('Не удалось определить формат всех объектов; вернитесь к обзору');
   const vs=shader(gl.VERTEX_SHADER,(is2?'#version 300 es\n':'')+(is2?'in vec3 p;in vec4 c;out vec4 col;out vec3 world;':'attribute vec3 p;attribute vec4 c;varying vec4 col;varying vec3 world;')+'uniform vec3 eye,f,r,u;uniform vec2 scale;void main(){vec3 v=p-eye;float z=dot(v,f);gl_Position=vec4(dot(v,r)*scale.x,dot(v,u)*scale.y,z*1.01005025-201.005025,z);col=c;world=p;}');
   const deriv=is2||gl.getExtension('OES_standard_derivatives');
   const fs=shader(gl.FRAGMENT_SHADER,(is2?'#version 300 es\n':deriv?'#extension GL_OES_standard_derivatives : enable\n':'')+'precision highp float;'+(is2?'in vec4 col;in vec3 world;out vec4 result;':'varying vec4 col;varying vec3 world;')+'void main(){float light=1.0;'+(deriv?'vec3 n=normalize(cross(dFdx(world),dFdy(world)));light=0.76+0.24*abs(dot(n,normalize(vec3(.4,.6,1.0))));':'')+(is2?'result':'gl_FragColor')+'=vec4(col.rgb*light,col.a);}');
   const p=gl.createProgram();gl.attachShader(p,vs);gl.attachShader(p,fs);gl.bindAttribLocation(p,0,'p');gl.bindAttribLocation(p,1,'c');gl.linkProgram(p);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(p,gl.LINK_STATUS)){const msg=gl.getProgramInfoLog(p);gl.deleteProgram(p);throw Error(msg)}program=p;vao=is2?gl.createVertexArray():ext.createVertexArrayOES();
  }
  function draw(){const width=Math.max(1,Math.round(canvas.clientWidth*Math.min(w.devicePixelRatio||1,2))),height=Math.max(1,Math.round(canvas.clientHeight*Math.min(w.devicePixelRatio||1,2)));if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;
   const old={framebuffer:gl.getParameter(gl.FRAMEBUFFER_BINDING),program:gl.getParameter(gl.CURRENT_PROGRAM),buffer:gl.getParameter(gl.ARRAY_BUFFER_BINDING),vao:gl.getParameter(vaoParam),viewport:gl.getParameter(gl.VIEWPORT),clear:gl.getParameter(gl.COLOR_CLEAR_VALUE),depth:gl.getParameter(gl.DEPTH_WRITEMASK),df:gl.getParameter(gl.DEPTH_FUNC),mask:gl.getParameter(gl.COLOR_WRITEMASK),src:gl.getParameter(gl.BLEND_SRC_RGB),dst:gl.getParameter(gl.BLEND_DST_RGB),srcA:gl.getParameter(gl.BLEND_SRC_ALPHA),dstA:gl.getParameter(gl.BLEND_DST_ALPHA),caps:[gl.DEPTH_TEST,gl.CULL_FACE,gl.BLEND,gl.SCISSOR_TEST].map(k=>[k,gl.isEnabled(k)])};
   try{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(program);bindVAO(vao);gl.viewport(0,0,width,height);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.BLEND);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.colorMask(true,true,true,true);gl.clearColor(.91,.91,.9,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);const a=axes(pose.yaw,pose.pitch),s=1/Math.tan(pose.fov*Math.PI/360);for(const [name,v] of Object.entries({eye:pose.pos,...a}))gl.uniform3fv(gl.getUniformLocation(program,name),v);gl.uniform2f(gl.getUniformLocation(program,'scale'),s/(width/height),s);
   gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);for(const transparent of [false,true]){if(transparent){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)}for(const {b,p,c} of layouts){if(!!b.t!==transparent||hidden.has(String(b.id))||b.project)continue;gl.bindBuffer(gl.ARRAY_BUFFER,b.buf);gl.vertexAttribPointer(0,p.size,p.type,p.normalized,p.stride,p.offset);gl.vertexAttribPointer(1,c.size,c.type,c.normalized,c.stride,c.offset);gl.drawArrays(gl.TRIANGLES,0,b.n)}}
   }finally{gl.bindFramebuffer(gl.FRAMEBUFFER,old.framebuffer);bindVAO(old.vao);gl.useProgram(old.program);gl.bindBuffer(gl.ARRAY_BUFFER,old.buffer);gl.viewport(...old.viewport);gl.clearColor(...old.clear);gl.depthMask(old.depth);gl.depthFunc(old.df);gl.colorMask(...old.mask);gl.blendFuncSeparate(old.src,old.dst,old.srcA,old.dstA);for(const [k,on] of old.caps)on?gl.enable(k):gl.disable(k)}
  }
  function tick(t){frame=0;if(!active||!canvas.isConnected)return;if(!canvas.getClientRects().length){stop();return}const dt=last?Math.min(.05,(t-last)/1000):0;last=t;const f=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')),r=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));if(f||r){const n=Math.hypot(f,r),d=1250*dt/n;nav.move(pose.pos,(Math.cos(pose.yaw)*f+Math.sin(pose.yaw)*r)*d,(Math.sin(pose.yaw)*f-Math.cos(pose.yaw)*r)*d)}
   try{if(dirty||f||r){dirty=false;draw()}}catch(e){stop();hint.hidden=false;hint.textContent='Режим прогулки: '+e.message;return}if(keys.size)frame=w.requestAnimationFrame(tick);else last=0}
  function request(){dirty=true;if(active&&!frame)frame=w.requestAnimationFrame(tick)}
  function setRoom(id){const p=nav.spawn(id);if(!p)return false;const room=records.rooms.find(r=>String(r.id)===String(id))||records.rooms.find(r=>r.id===3),g=geometry?.[String(room?.id)],floor=Number.isFinite(g?.ceiling_plane_z_mm)&&Number.isFinite(g?.archive_ceiling_height_mm)?g.ceiling_plane_z_mm-g.archive_ceiling_height_mm:-24.929967;Object.assign(pose,{pos:[...p,floor+1600],yaw:-Math.PI/2,pitch:0,fov:70});return true}
  function start(){if(disconnected)return;try{setup();if(!active&&!setRoom(roomsel.value))throw Error('Не найдена свободная точка в комнате');resetLighting();active=true;last=0;btn.textContent='Обзор';btn.setAttribute('aria-pressed','true');hint.hidden=false;hint.textContent='WASD — идти · мышь — смотреть · Esc — освободить курсор';canvas.tabIndex=0;canvas.focus();request()}catch(e){hint.hidden=false;hint.textContent='Режим прогулки: '+e.message}}
  function stop(){if(!active)return;active=false;keys.clear();drag=null;if(frame)w.cancelAnimationFrame(frame);frame=0;if(doc.pointerLockElement===canvas)doc.exitPointerLock();btn.textContent='От первого лица';btn.setAttribute('aria-pressed','false');hint.hidden=true;schedule()}
  function on(el,type,fn,opts=true){el.addEventListener(type,fn,opts);listeners.push(()=>el.removeEventListener(type,fn,opts))}
  const eat=e=>{e.preventDefault();e.stopImmediatePropagation()},look=(dx,dy)=>{pose.yaw-=dx*.003;pose.pitch=clamp(pose.pitch-dy*.003,-1.45,1.45);request()};
  btn.onclick=()=>active?stop():start();for(const b of overviewButtons)on(b,'click',()=>{if(active)stop()});on(roomsel,'change',()=>{if(active&&setRoom(roomsel.value))request()},false);
  on(w,'keydown',e=>{if(!active)return;if(e.code==='Escape'){keys.clear();return}if(!/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code)||/INPUT|SELECT|TEXTAREA/.test(e.target?.tagName||''))return;eat(e);keys.add(e.code);request()});
  on(w,'keyup',e=>{if(active&&keys.has(e.code)){eat(e);keys.delete(e.code)}});on(w,'blur',()=>{keys.clear();drag=null});on(doc,'visibilitychange',()=>{keys.clear();drag=null});
  on(w,'pointerdown',e=>{if(!active||e.target!==canvas)return;eat(e);canvas.focus();if(e.button===0){drag=[e.clientX,e.clientY];try{const p=canvas.requestPointerLock?.();p?.catch?.(()=>{})}catch(_){}}else if(e.button===1)drag=[e.clientX,e.clientY]});
  on(w,'pointermove',e=>{if(!active)return;if(doc.pointerLockElement===canvas){eat(e);look(e.movementX,e.movementY)}else if(drag){eat(e);look(e.clientX-drag[0],e.clientY-drag[1]);drag=[e.clientX,e.clientY]}});
  for(const type of ['pointerup','pointercancel','click','dblclick','auxclick','contextmenu'])on(w,type,e=>{if(active&&(e.target===canvas||drag)){eat(e);if(type==='pointerup'||type==='pointercancel')drag=null}});
  on(w,'wheel',e=>{if(active&&e.target===canvas){eat(e);pose.fov=clamp(pose.fov+Math.sign(e.deltaY)*3,45,105);request()}},{capture:true,passive:false});
  on(doc,'pointerlockchange',()=>{keys.clear();drag=null},false);
  const resize=new ResizeObserver(()=>request());resize.observe(canvas);const observer=new MutationObserver(()=>{if(!canvas.isConnected){disconnected=true;stop();observer.disconnect();resize.disconnect();listeners.forEach(f=>f());if(program)gl.deleteProgram(program);if(vao){if(is2)gl.deleteVertexArray(vao);else ext.deleteVertexArrayOES(vao)}}});observer.observe(doc.body,{childList:true,subtree:true});
  return {get active(){return active},request,stop};
 }
 const api={mount,navigation,entrance,axes,pointer,layout};if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.HomeTwinWalk=api;
})(typeof window!=='undefined'?window:globalThis);
