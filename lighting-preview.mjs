/* Home Twin: optional light preview of the SAME canonical scene. No second apartment model. */
export function beamModel(f) {
 const half=Math.max(2,Math.min(89,f.beam_angle_deg/2))*Math.PI/180;
 const n=Math.log(.5)/Math.log(Math.cos(half));
 return {n,peak:f.flux_lm*(n+1)/(2*Math.PI),half};
}
export function directLux(f,p,level=1){
 const v=[p[0]-f.x,p[1]-f.y,p[2]-f.z],d=Math.hypot(...v)/1000;
 if(d<.01||v[2]>=0)return 0;
 const a=f.target_mm.map((q,i)=>q-[f.x,f.y,f.z][i]),len=Math.hypot(...a),vl=d*1000;
 const c=Math.max(0,a.reduce((s,x,i)=>s+x*v[i],0)/(len*vl));
 const {n,peak}=beamModel(f);
 return Math.max(0,level)*peak*Math.pow(c,n)*(-v[2]/vl)/(d*d);
}
export function sampleIlluminance(fixtures,ring,z,levels={},step=200){
 const bounds=[0,1].map(k=>[Math.min(...ring.map(p=>p[k])),Math.max(...ring.map(p=>p[k]))]);
 function inside(x,y){let v=false;for(let i=0,k=ring.length-1;i<ring.length;k=i++){const a=ring[i],b=ring[k];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])v=!v;}return v}
 const samples=[];for(let x=bounds[0][0]+step/2;x<bounds[0][1];x+=step)for(let y=bounds[1][0]+step/2;y<bounds[1][1];y+=step)if(inside(x,y))samples.push(fixtures.reduce((s,f)=>s+directLux(f,[x,y,z],levels[f.group]??1),0));
 return {count:samples.length,average:samples.length?samples.reduce((a,b)=>a+b,0)/samples.length:0,min:samples.length?Math.min(...samples):0,max:samples.length?Math.max(...samples):0};
}
export function entryLightingProject(survey){
 const p=survey?.lighting?.led_project;
 if(!p?.enabled)return null;
 const a=p.world_start_mm,b=p.world_end_mm,count=8,flux=p.length_mm/1000*p.assumed_flux_lm_per_m;
 const fixtures=Array.from({length:count},(_,i)=>{const t=(i+.5)/count,[x,y,z]=a.map((v,j)=>v+(b[j]-v)*t);return {type:'diffuse',group:'strip',x,y,z:z-5,axis:[1,0,0],target_mm:[x,y-80,z-1000],beam_angle_deg:110,flux_lm:flux/count}});
 const a0=survey.design_candidate.anchor,X=a0.world_x_left,Y=a0.world_y_back,Z=a0.world_z_floor;
 return {room_id:3,z:Z+survey.ceiling_z_calculated_mm,region:[[X-survey.width_mm,Y],[X,Y],[X,Y+1350],[X-survey.width_mm,Y+1350]],designs:{strip:{name:'Подсветка под шкафчиком',fixtures,segments:[]}},photometry:{groups:[{id:'strip',name:'Лента'}],default_brightness_percent:100,recommended_scheme:'strip',calculation_plane_height_mm:800},globe:survey.lighting.globe_preview,anchor:a0};
}
export async function openLighting(work,D,scheme,roomId=5){
 const entry=Number(roomId)===3,survey=D.room_measurements?.['3']?.upper_entrance_recess;
 const L=entry?entryLightingProject(survey):D.working.living_lighting;
 if(!L?.photometry)throw Error('Нет параметров проекта освещения');
 const room=D.engineering.room_geometry[String(L.room_id)],f=D.engineering.floors.find(q=>q.id===room.floor_id),ring=f.rings[0];
 const g=entry?{...room,bounds:[Math.min(...L.region.map(p=>p[0])),Math.min(...L.region.map(p=>p[1])),Math.max(...L.region.map(p=>p[0])),Math.max(...L.region.map(p=>p[1]))],ceiling_plane_z_mm:L.z,archive_ceiling_height_mm:survey.ceiling_z_calculated_mm}:room;
 const [x0,y0,x1,y1]=g.bounds,cx=(x0+x1)/2,cy=(y0+y1)/2,z0=g.ceiling_plane_z_mm-g.archive_ceiling_height_mm;
 const T=await import('./vendor/three-r160.module.js');
 if(!work.isConnected)return;
 const el=(tag,txt)=>{const a=document.createElement(tag);if(txt)a.textContent=txt;return a};
 const dialog=el('dialog'),bar=el('div'),canvas=el('canvas'),status=el('div'),close=el('button','Закрыть'),save=el('button','PNG'),select=el('select'),day=el('input'),dayLabel=el('label',entry?'Общий свет ':'Дневной свет ');
 dialog.setAttribute('aria-label','Освещение — расчётный 3D-режим');
 dialog.style.cssText='width:min(1200px,96vw);height:92dvh;max-height:92dvh;max-width:96vw;padding:10px;border:1px solid #ccc;border-radius:10px;background:#fff;color:#222;overflow:hidden';
 const layout=el('div');layout.style.cssText='height:100%;display:flex;flex-direction:column;gap:8px;min-height:0';
 bar.style.cssText='display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:12px;flex:none';
 canvas.style.cssText='display:block;width:100%;flex:1;min-height:0;touch-action:none;background:#171b19';
 status.style.cssText='font-size:11px;line-height:1.35;color:#555;flex:none';
 for(const [id,p] of Object.entries(L.designs)){const a=el('option',p.name);a.value=id;select.append(a)}
 select.value=L.designs[scheme]?scheme:L.photometry.recommended_scheme;
 select.setAttribute('aria-label','Схема освещения');day.type='checkbox';dayLabel.append(day);
 const sliders={};bar.append(select);
 for(const group of L.photometry.groups){const lab=el('label',group.name+' '),inp=el('input');inp.type='range';inp.min='0';inp.max='100';inp.step='5';inp.value=String(L.photometry.default_group_brightness_percent?.[group.id]??L.photometry.default_brightness_percent);inp.style.width='75px';const n=el('span',inp.value+'%');lab.append(inp,n);sliders[group.id]={inp,n};bar.append(lab)}
 const planButton=el('button','Потолок снизу'),interiorButton=el('button','Вид из комнаты');planButton.hidden=true;interiorButton.hidden=entry;let ceilingMode=!entry;bar.append(dayLabel,planButton,interiorButton,save,close);layout.append(bar,canvas,status);dialog.append(layout);work.append(dialog);dialog.showModal();
 let renderer,scene,camera,observer,removed=false,frame=0,lightGroup;
 const disposables=new Set(),track=v=>(disposables.add(v),v),local=p=>[(p[0]-cx)/1000,(p[2]-z0)/1000,-(p[1]-cy)/1000];
 let cleanup=()=>{};function finish(){if(removed)return;removed=true;cleanup();dialog.remove()}
 close.onclick=()=>dialog.close();dialog.addEventListener('close',finish,{once:true});
 try {
 renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.72;
 // Disable unstable self-shadowing in the interactive preview; accurate shadows are calculated by Cycles.
 renderer.shadowMap.enabled=false;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 scene=new T.Scene();scene.background=new T.Color('#171b19');
 camera=new T.PerspectiveCamera(67,1,.04,35);const ceilingCamera=new T.OrthographicCamera(-1,1,1,-1,.01,20);ceilingCamera.layers.set(1);ceilingCamera.position.set(0,-2,0);ceilingCamera.up.set(0,0,-1);ceilingCamera.lookAt(0,1,0);
 const h=(g.ceiling_plane_z_mm-z0)/1000;
 const nearRoom=p=>p[0]>=x0-400&&p[0]<=x1+400&&p[1]>=y0-450&&p[1]<=y1+450&&p[2]>=z0-100&&p[2]<=g.ceiling_plane_z_mm+120;
 // Canonical surface positions, opening geometry and colors; never reconstruct a rectangular shell.
 const batches=new Map();
 function addFace(face){const p=face.pts;if(!p?.length)return;const b=[0,1,2].map(k=>[Math.min(...p.map(v=>v[k])),Math.max(...p.map(v=>v[k]))]);
  if(b[0][1]<x0-400||b[0][0]>x1+400||b[1][1]<y0-450||b[1][0]>y1+450||b[2][1]<z0-100||b[2][0]>g.ceiling_plane_z_mm+120)return;
  const c=face.color||[210,210,210,255],key=c.join(',')+':'+face.kind;if(!batches.has(key))batches.set(key,{c,kind:face.kind,v:[]});const v=batches.get(key).v;for(let i=1;i+1<p.length;i++)for(const q of [p[0],p[i],p[i+1]])v.push(...local(q));
 }
 for(const s of D.working.surfaces)addFace(s);
 // The inspection camera uses the actual canonical ceiling triangles, on its own visibility layer.
 const actualCeiling=D.working.surfaces.filter(s=>s.entity_id==='ceiling-room-'+L.room_id);
 if(!entry&&!actualCeiling.length)throw Error('Поверхность потолка гостиной отсутствует в общей базе');
 function ceilingFace(face,onlyInspection){const vertices=[];for(let i=1;i+1<face.pts.length;i++)for(const p of [face.pts[0],face.pts[i],face.pts[i+1]])vertices.push(...local(p));const geo=track(new T.BufferGeometry());geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();const mat=track(new T.MeshStandardMaterial({color:new T.Color('rgb('+face.color.slice(0,3).join(',')+')'),roughness:.88,side:T.DoubleSide}));const m=new T.Mesh(geo,mat);if(onlyInspection)m.layers.set(1);else m.layers.enable(1);scene.add(m)}
 for(const face of actualCeiling)ceilingFace(face,true);
 // Green decorative perimeter is the existing model's finish, not a drawn outline.
 for(const face of L.ceiling||[]){if(face.color.slice(0,3).every(c=>c<100)&&!face.pts.every(p=>Math.abs(p[2]-L.z)<.01))ceilingFace(face,false)}
 const inspectionAmbient=new T.AmbientLight('#ffffff',1.7);inspectionAmbient.layers.set(1);scene.add(inspectionAmbient);
 const inspectionKey=new T.DirectionalLight('#fff4e6',2.1);inspectionKey.position.set(-2,-3,2);inspectionKey.layers.set(1);scene.add(inspectionKey);
 for(const b of batches.values()){const geom=track(new T.BufferGeometry());geom.setAttribute('position',new T.Float32BufferAttribute(b.v,3));geom.computeVertexNormals();const glass=b.kind==='glass',mat=track(new T.MeshStandardMaterial({color:new T.Color('rgb('+b.c.slice(0,3).join(',')+')'),roughness:glass?.15:.85,side:T.DoubleSide,transparent:glass,opacity:glass?.22:1,depthWrite:!glass})),mesh=new T.Mesh(geom,mat);mesh.castShadow=!glass;mesh.receiveShadow=true;scene.add(mesh)}
 for(const o of D.photo_layer.objects.filter(q=>q.room===L.room_id&&!window.htHiddenFurnitureIds?.has(String(q.id)))){for(const p of o.parts||[]){const [x,y,z,w,l,h,c]=p;if(!nearRoom([x+w/2,y+l/2,z+h/2]))continue;
   const profile=p[7];let geo;if(profile&&/upholstery/.test(profile.shape||'')){const W=w/1000,H=h/1000,Ln=l/1000,R=Math.min((profile.radius_mm||25)/1000,W*.23,H*.23,Ln*.23);const sh=new T.Shape();sh.moveTo(-W/2+R,-H/2);sh.lineTo(W/2-R,-H/2);sh.quadraticCurveTo(W/2,-H/2,W/2,-H/2+R);sh.lineTo(W/2,H/2-R);sh.quadraticCurveTo(W/2,H/2,W/2-R,H/2);sh.lineTo(-W/2+R,H/2);sh.quadraticCurveTo(-W/2,H/2,-W/2,H/2-R);sh.lineTo(-W/2,-H/2+R);sh.quadraticCurveTo(-W/2,-H/2,-W/2+R,-H/2);geo=track(new T.ExtrudeGeometry(sh,{depth:Math.max(.001,Ln-2*R),bevelEnabled:true,bevelSize:R*.35,bevelThickness:R,bevelSegments:3,curveSegments:6,steps:1}));geo.translate(0,0,-Ln/2+R);geo.computeVertexNormals()}else if(profile?.shape==='louver_slat')geo=track(new T.BoxGeometry(w/1000,profile.blade_width_mm/1000,profile.blade_thickness_mm/1000));else if(profile?.shape==='ellipsoid')geo=track(new T.SphereGeometry(1,24,16));else geo=track(new T.BoxGeometry(w/1000,h/1000,l/1000));const mat=track(new T.MeshStandardMaterial({color:new T.Color(c),roughness:.92})),m=new T.Mesh(geo,mat);m.position.set(...local([x+w/2,y+l/2,z+h/2]));if(profile?.shape==='louver_slat')m.rotation.x=profile.angle_deg*Math.PI/180;else if(profile?.shape==='ellipsoid')m.scale.set(w/2000,h/2000,l/2000);m.castShadow=true;m.receiveShadow=true;scene.add(m)}}
 const windowFill=new T.DirectionalLight('#e4efff',.75);windowFill.position.set(...local([(x0+x1)/2,y1+2000,z0+3200]));windowFill.target.position.set(...local([(x0+x1)/2,y1-1800,z0+500]));windowFill.castShadow=true;windowFill.shadow.mapSize.set(1024,1024);Object.assign(windowFill.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.1,far:15});scene.add(windowFill,windowFill.target);
 const dayAmbient=new T.HemisphereLight('#edf4ff','#7c7163',.25);scene.add(dayAmbient);const globe=entry&&L.globe?new T.PointLight('#fff0df',50,0,2):null;if(globe){globe.position.set(...local([L.anchor.world_x_left-L.globe.center_x_mm,L.anchor.world_y_back+L.globe.center_depth_mm,z0+L.globe.center_z_mm]));scene.add(globe);day.checked=true;}
 // Approximate diffuse bounce, explicitly not a global illumination solver.
 const indirect=new T.AmbientLight('#ffecd9',0);scene.add(indirect);
 const bounce=new T.HemisphereLight('#fff0dd','#dfbd98',0);scene.add(bounce);
 const levels=()=>Object.fromEntries(Object.entries(sliders).map(([id,a])=>[id,Number(a.inp.value)/100]));
 let lights=[],fixtureList=[];
 function clearProject(){if(!lightGroup)return;scene.remove(lightGroup);lightGroup.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}if(o.isLight)o.shadow?.map?.dispose()});lights=[]}
 planButton.onclick=()=>{ceilingMode=true;planButton.hidden=true;interiorButton.hidden=false;updateLights()};interiorButton.onclick=()=>{ceilingMode=false;planButton.hidden=false;interiorButton.hidden=true;updateLights();canvas.focus()};
 function updateScheme(){clearProject();lightGroup=new T.Group();scene.add(lightGroup);const design=L.designs[select.value];fixtureList=entry&&window.htHiddenFurnitureIds?.has(String(survey.lighting.led_project.attached_object_id))?[]:[...design.fixtures,...(L.supplementary_fixtures||[])];if(design.canopy){const c=design.canopy,m=new T.Mesh(new T.BoxGeometry(c.width_mm/1000,c.height_mm/1000,c.depth_mm/1000),new T.MeshStandardMaterial({color:new T.Color('rgb('+c.finish.slice(0,3).join(',')+')'),roughness:.7}));m.position.set(...local([...c.center_mm,L.z-c.height_mm/2]));lightGroup.add(m)}
  for(const [a,b] of design.segments){const aa=local([...a,L.z-18]),bb=local([...b,L.z-18]),v=new T.Vector3(...bb).sub(new T.Vector3(...aa)),m=new T.Mesh(new T.BoxGeometry(v.length(),.036,.04),new T.MeshStandardMaterial({color:design.white?'#deded9':'#252525',roughness:.8}));m.position.set(...aa).addScaledVector(v,.5);m.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),v.normalize());lightGroup.add(m)}
  for(const f of fixtureList){const {peak,half}=beamModel(f),angle=Math.min(Math.PI*.495,half*1.65),light=new T.SpotLight('#ffd6ad',entry?peak:peak*.012,0,angle,.48,2);
   light.position.set(...local([f.x,f.y,f.z]));light.target.position.set(...local(f.target_mm));light.castShadow=true;light.shadow.mapSize.set(512,512);light.shadow.bias=-.00015;light.shadow.normalBias=.012;light.shadow.camera.near=.04;light.shadow.camera.far=9;lightGroup.add(light,light.target);
   if(entry){lights.push({f,light,peak,lens:null});continue}const diffuse=f.type==='diffuse',axis=new T.Vector3().subVectors(light.target.position,light.position).normalize();const body=new T.Mesh(diffuse?new T.BoxGeometry(.054,.05,.32):new T.CylinderGeometry(.038,.038,.10,24),new T.MeshStandardMaterial({color:f.group==='entry'||design.white?'#ddd':'#252525',roughness:.65}));body.position.copy(light.position).addScaledVector(axis,diffuse?-.026:-.052);if(diffuse){if(Math.abs(f.axis?.[0]||0)>.5)body.rotation.y=Math.PI/2}else{body.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),axis)}body.castShadow=false;lightGroup.add(body);const lens=new T.Mesh(diffuse?new T.BoxGeometry(.045,.003,.302):new T.CylinderGeometry(.033,.033,.004,24),new T.MeshStandardMaterial({color:'#e3dbca',emissive:'#ffe4bf',emissiveIntensity:0,roughness:.55}));lens.position.copy(light.position).addScaledVector(axis,.003);lens.quaternion.copy(body.quaternion);lightGroup.add(lens);light.position.addScaledVector(axis,.012);lights.push({f,light,peak,lens});
  }
  // Same physical meshes in both camera views; no alternate schematic.
  lightGroup.traverse(o=>{if(o.isMesh)o.layers.enable(1)});
  updateLights();
 }
 function updateLights(){const v=levels();for(const [id,a] of Object.entries(sliders))a.n.textContent=a.inp.value+'%';for(const a of lights){a.light.intensity=a.peak*(entry?1:.012)*(v[a.f.group]??1);a.light.visible=a.light.intensity>0;if(a.lens)a.lens.material.emissiveIntensity=1.8*(v[a.f.group]??1)}windowFill.visible=!entry&&day.checked;dayAmbient.visible=day.checked;if(globe)globe.visible=day.checked;
  const total=fixtureList.reduce((s,f)=>s+f.flux_lm*(v[f.group]??1),0);indirect.intensity=Math.min(.24,total/9500);bounce.intensity=Math.min(.40,total/6000);
  const z=z0+L.photometry.calculation_plane_height_mm,stats=sampleIlluminance(fixtureList,ring,z,v),main=sampleIlluminance(fixtureList,L.region,z,v);
  status.textContent=entry?'Прихожая · лента '+Math.round(total)+' лм (проектная оценка), 3000 К · общий свет условный. ЛКМ — смотреть, зажатое колесо / WASD — перемещение.':ceilingMode?'Потолок снизу · '+Math.round(x1-x0)+' × '+Math.round(y1-y0)+' мм (габарит контура) · все детали в одном масштабе. Вывод питания пока приблизительный. Цвет и размеры чашки — проектные.':'Расчёт прямого света на 0,8 м: основная зона '+Math.round(main.average)+' лк, вся гостиная '+Math.round(stats.average)+' лк · '+Math.round(total)+' лм. Люксы — прямой расчёт, без отражений. Экранная яркость условная, интерактивные тени отключены во избежание полос; точные тени — Cycles. Вывод питания пока приблизительный. ЛКМ — смотреть, зажатое колесо / прокрутка / WASD — перемещение.';
  renderer.shadowMap.needsUpdate=true;schedule();
 }
 const bx=Math.min(...L.region.map(p=>p[0])),by=Math.min(...L.region.map(p=>p[1])),bX=Math.max(...L.region.map(p=>p[0])),bY=Math.max(...L.region.map(p=>p[1]));let pos=new T.Vector3(...local(entry?[(bx+bX)/2,by+1080,z0+1550]:[bx+(bX-bx)*.25,by+350,z0+1550])),yaw=entry?0:Math.PI-.23,pitch=entry?0:.20,drag=null;
 function schedule(){if(removed||frame)return;frame=requestAnimationFrame(()=>{frame=0;if(removed)return;const w=Math.max(1,canvas.clientWidth),hh=Math.max(1,canvas.clientHeight);renderer.setSize(w,hh,false);if(ceilingMode){const halfW=(x1-x0)/2000+.22,halfH=(y1-y0)/2000+.22,aspect=w/hh,fitH=Math.max(halfH,halfW/aspect),fitW=fitH*aspect;ceilingCamera.left=-fitW;ceilingCamera.right=fitW;ceilingCamera.top=fitH;ceilingCamera.bottom=-fitH;ceilingCamera.updateProjectionMatrix();renderer.setClearColor('#e5e3dd');scene.background=new T.Color('#e5e3dd');renderer.toneMappingExposure=1;renderer.render(scene,ceilingCamera)}else{scene.background=new T.Color('#171b19');renderer.toneMappingExposure=.72;camera.aspect=w/hh;camera.updateProjectionMatrix();camera.position.copy(pos);camera.lookAt(pos.clone().add(new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))));renderer.render(scene,camera)}})}
 function within(x,z){const px=x*1000+cx,py=cy-z*1000;let hit=false;for(let i=0,k=ring.length-1;i<ring.length;k=i++){const a=ring[i],b=ring[k];if((a[1]>py)!==(b[1]>py)&&px<(b[0]-a[0])*(py-a[1])/(b[1]-a[1])+a[0])hit=!hit}return hit}function move(dx,dz){const x=Math.max((x0-cx)/1000+.2,Math.min((x1-cx)/1000-.2,pos.x+dx)),z=Math.max(-(y1-cy)/1000+.2,Math.min(-(y0-cy)/1000-.2,pos.z+dz));if(within(x,pos.z))pos.x=x;if(within(pos.x,z))pos.z=z;schedule()}
 canvas.onpointerdown=e=>{if(ceilingMode)return;canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,e.button];canvas.focus()};canvas.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];if(drag[2]===1||drag[2]===2)move((-Math.cos(yaw)*dx+Math.sin(yaw)*dy)*.004,(Math.sin(yaw)*dx+Math.cos(yaw)*dy)*.004);else{yaw-=dx*.006;pitch=Math.max(-1.35,Math.min(1.35,pitch-dy*.006));schedule()}drag[0]=e.clientX;drag[1]=e.clientY};canvas.onpointerup=canvas.onpointercancel=()=>{drag=null};canvas.oncontextmenu=e=>e.preventDefault();
 canvas.addEventListener('wheel',e=>{if(ceilingMode)return;e.preventDefault();move(-Math.sin(yaw)*e.deltaY*.002,-Math.cos(yaw)*e.deltaY*.002)},{passive:false});canvas.tabIndex=0;
 canvas.onkeydown=e=>{if(ceilingMode)return;const key=e.key.toLowerCase(),a=['w','arrowup'].includes(key)?1:['s','arrowdown'].includes(key)?-1:0,b=['d','arrowright'].includes(key)?1:['a','arrowleft'].includes(key)?-1:0;if(a||b){e.preventDefault();move((Math.sin(yaw)*a+Math.cos(yaw)*b)*.14,(Math.cos(yaw)*a-Math.sin(yaw)*b)*.14)}};
 select.onchange=updateScheme;day.onchange=updateLights;for(const a of Object.values(sliders))a.inp.oninput=updateLights;
 save.onclick=()=>{const link=el('a');link.download=ceilingMode?'home-twin-ceiling-'+select.value+'.png':'home-twin-lighting.png';link.href=canvas.toDataURL('image/png');link.click()};
 observer=new ResizeObserver(schedule);observer.observe(canvas);const mo=new MutationObserver(()=>{if(!dialog.isConnected)finish()});mo.observe(work,{childList:true});
 cleanup=()=>{if(frame)cancelAnimationFrame(frame);observer?.disconnect();mo.disconnect();clearProject();windowFill.shadow.map?.dispose();for(const d of disposables)d.dispose?.();renderer.dispose()};
 updateScheme();canvas.focus();
 } catch(error){renderer?.dispose();status.textContent='Не удалось открыть световой режим: '+error.message;throw error}
}
