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
export async function openLighting(work,D,scheme){
 const L=D.working.living_lighting;
 if(!L?.photometry)throw Error('Нет параметров проекта освещения');
 const g=D.engineering.room_geometry[String(L.room_id)],f=D.engineering.floors.find(q=>q.id===g.floor_id),ring=f.rings[0];
 const [x0,y0,x1,y1]=g.bounds,cx=(x0+x1)/2,cy=(y0+y1)/2,z0=g.ceiling_plane_z_mm-g.archive_ceiling_height_mm;
 const T=await import('./vendor/three-r160.module.js');
 if(!work.isConnected)return;
 const el=(tag,txt)=>{const a=document.createElement(tag);if(txt)a.textContent=txt;return a};
 const dialog=el('dialog'),bar=el('div'),canvas=el('canvas'),status=el('div'),close=el('button','Закрыть'),save=el('button','PNG'),select=el('select'),day=el('input'),dayLabel=el('label','Дневной свет ');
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
 bar.append(dayLabel,save,close);layout.append(bar,canvas,status);dialog.append(layout);work.append(dialog);dialog.showModal();
 let renderer,scene,camera,observer,removed=false,frame=0,lightGroup;
 const disposables=new Set(),track=v=>(disposables.add(v),v),local=p=>[(p[0]-cx)/1000,(p[2]-z0)/1000,-(p[1]-cy)/1000];
 let cleanup=()=>{};function finish(){if(removed)return;removed=true;cleanup();dialog.remove()}
 close.onclick=()=>dialog.close();dialog.addEventListener('close',finish,{once:true});
 try {
 renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 scene=new T.Scene();scene.background=new T.Color('#171b19');
 camera=new T.PerspectiveCamera(67,1,.04,35);
 const h=(g.ceiling_plane_z_mm-z0)/1000;
 const nearRoom=p=>p[0]>=x0-400&&p[0]<=x1+400&&p[1]>=y0-450&&p[1]<=y1+450&&p[2]>=z0-100&&p[2]<=g.ceiling_plane_z_mm+120;
 // Canonical surface positions, opening geometry and colors; never reconstruct a rectangular shell.
 const batches=new Map();
 function addFace(face){const p=face.pts;if(!p?.length)return;const b=[0,1,2].map(k=>[Math.min(...p.map(v=>v[k])),Math.max(...p.map(v=>v[k]))]);
  if(b[0][1]<x0-400||b[0][0]>x1+400||b[1][1]<y0-450||b[1][0]>y1+450||b[2][1]<z0-100||b[2][0]>g.ceiling_plane_z_mm+120)return;
  const c=face.color||[210,210,210,255],key=c.join(',')+':'+face.kind;if(!batches.has(key))batches.set(key,{c,kind:face.kind,v:[]});const v=batches.get(key).v;for(let i=1;i+1<p.length;i++)for(const q of [p[0],p[i],p[i+1]])v.push(...local(q));
 }
 for(const s of D.working.surfaces)addFace(s);
 for(const b of batches.values()){const geom=track(new T.BufferGeometry());geom.setAttribute('position',new T.Float32BufferAttribute(b.v,3));geom.computeVertexNormals();const glass=b.kind==='glass',mat=track(new T.MeshStandardMaterial({color:new T.Color('rgb('+b.c.slice(0,3).join(',')+')'),roughness:glass?.15:.85,side:T.DoubleSide,transparent:glass,opacity:glass?.22:1,depthWrite:!glass})),mesh=new T.Mesh(geom,mat);mesh.castShadow=!glass;mesh.receiveShadow=true;scene.add(mesh)}
 for(const o of D.photo_layer.objects.filter(q=>q.room===L.room_id)){for(const p of o.parts||[]){const [x,y,z,w,l,h,c]=p;if(!nearRoom([x+w/2,y+l/2,z+h/2]))continue;
   const geo=track(new T.BoxGeometry(w/1000,h/1000,l/1000)),mat=track(new T.MeshStandardMaterial({color:new T.Color(c),roughness:.92})),m=new T.Mesh(geo,mat);m.position.set(...local([x+w/2,y+l/2,z+h/2]));m.castShadow=true;m.receiveShadow=true;scene.add(m)}}
 const windowFill=new T.DirectionalLight('#e4efff',1.8);windowFill.position.set(...local([(x0+x1)/2,y1+2000,z0+3200]));windowFill.target.position.set(...local([(x0+x1)/2,y1-1800,z0+500]));windowFill.castShadow=true;windowFill.shadow.mapSize.set(1024,1024);Object.assign(windowFill.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.1,far:15});scene.add(windowFill,windowFill.target);
 const dayAmbient=new T.HemisphereLight('#edf4ff','#7c7163',.25);scene.add(dayAmbient);
 const indirect=new T.AmbientLight('#ffecd9',.04);scene.add(indirect);
 const levels=()=>Object.fromEntries(Object.entries(sliders).map(([id,a])=>[id,Number(a.inp.value)/100]));
 let lights=[],fixtureList=[];
 function clearProject(){if(!lightGroup)return;scene.remove(lightGroup);lightGroup.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}if(o.isLight)o.shadow?.map?.dispose()});lights=[]}
 function updateScheme(){clearProject();lightGroup=new T.Group();scene.add(lightGroup);const design=L.designs[select.value];fixtureList=[...design.fixtures,...L.supplementary_fixtures];
  for(const [a,b] of design.segments){const aa=local([...a,L.z-18]),bb=local([...b,L.z-18]),v=new T.Vector3(...bb).sub(new T.Vector3(...aa)),m=new T.Mesh(new T.BoxGeometry(v.length(),.036,.04),new T.MeshStandardMaterial({color:design.white?'#deded9':'#252525',roughness:.8}));m.position.set(...aa).addScaledVector(v,.5);m.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),v.normalize());lightGroup.add(m)}
  for(const f of fixtureList){const {peak,half}=beamModel(f),angle=Math.min(Math.PI*.495,half*1.65),light=new T.SpotLight('#ffd6ad',peak,0,angle,.48,2);
   light.position.set(...local([f.x,f.y,f.z]));light.target.position.set(...local(f.target_mm));light.castShadow=true;light.shadow.mapSize.set(512,512);light.shadow.bias=-.00015;light.shadow.normalBias=.012;light.shadow.camera.near=.04;light.shadow.camera.far=9;lightGroup.add(light,light.target);
   const body=new T.Mesh(f.type==='diffuse'?new T.BoxGeometry(.054,.05,.32):new T.CylinderGeometry(.036,.036,.10,18),new T.MeshStandardMaterial({color:f.group==='entry'?'#ddd':design.white?'#ddd':'#222'}));body.position.copy(light.position);body.position.y+=f.type==='diffuse'?.03:.05;if(f.type==='diffuse'&&Math.abs(f.axis?.[0]||0)>.5)body.rotation.y=Math.PI/2;body.castShadow=true;lightGroup.add(body);lights.push({f,light,peak});
  }
  updateLights();
 }
 function updateLights(){const v=levels();for(const [id,a] of Object.entries(sliders))a.n.textContent=a.inp.value+'%';for(const a of lights){a.light.intensity=a.peak*(v[a.f.group]??1);a.light.visible=a.light.intensity>0}windowFill.visible=dayAmbient.visible=day.checked;
  const total=fixtureList.reduce((s,f)=>s+f.flux_lm*(v[f.group]??1),0);indirect.intensity=total/100000;
  const z=z0+L.photometry.calculation_plane_height_mm,stats=sampleIlluminance(fixtureList,ring,z,v),main=sampleIlluminance(fixtureList,L.region,z,v);
  status.textContent='Расчёт прямого света на 0,8 м: основная зона '+Math.round(main.average)+' лк, вся гостиная '+Math.round(stats.average)+' лк · '+Math.round(total)+' лм. Без учёта отражений и перекрытий; тени в 3D приблизительные. Дневной свет и цветопередача не калиброваны. ЛКМ — смотреть, зажатое колесо / прокрутка / WASD — перемещение.';
  renderer.shadowMap.needsUpdate=true;schedule();
 }
 let pos=new T.Vector3(...local([x0+550,y1-1500,z0+1600])),yaw=Math.PI/2,pitch=-.06,drag=null;
 function schedule(){if(removed||frame)return;frame=requestAnimationFrame(()=>{frame=0;if(removed)return;const w=Math.max(1,canvas.clientWidth),hh=Math.max(1,canvas.clientHeight);renderer.setSize(w,hh,false);camera.aspect=w/hh;camera.updateProjectionMatrix();camera.position.copy(pos);camera.lookAt(pos.clone().add(new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))));renderer.render(scene,camera)})}
 function within(x,z){const px=x*1000+cx,py=cy-z*1000;let hit=false;for(let i=0,k=ring.length-1;i<ring.length;k=i++){const a=ring[i],b=ring[k];if((a[1]>py)!==(b[1]>py)&&px<(b[0]-a[0])*(py-a[1])/(b[1]-a[1])+a[0])hit=!hit}return hit}function move(dx,dz){const x=Math.max((x0-cx)/1000+.2,Math.min((x1-cx)/1000-.2,pos.x+dx)),z=Math.max(-(y1-cy)/1000+.2,Math.min(-(y0-cy)/1000-.2,pos.z+dz));if(within(x,pos.z))pos.x=x;if(within(pos.x,z))pos.z=z;schedule()}
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,e.button];canvas.focus()};canvas.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];if(drag[2]===1||drag[2]===2)move((-Math.cos(yaw)*dx+Math.sin(yaw)*dy)*.004,(Math.sin(yaw)*dx+Math.cos(yaw)*dy)*.004);else{yaw-=dx*.006;pitch=Math.max(-1.35,Math.min(1.35,pitch-dy*.006));schedule()}drag[0]=e.clientX;drag[1]=e.clientY};canvas.onpointerup=canvas.onpointercancel=()=>{drag=null};canvas.oncontextmenu=e=>e.preventDefault();
 canvas.addEventListener('wheel',e=>{e.preventDefault();move(-Math.sin(yaw)*e.deltaY*.002,-Math.cos(yaw)*e.deltaY*.002)},{passive:false});canvas.tabIndex=0;
 canvas.onkeydown=e=>{const key=e.key.toLowerCase(),a=['w','arrowup'].includes(key)?1:['s','arrowdown'].includes(key)?-1:0,b=['d','arrowright'].includes(key)?1:['a','arrowleft'].includes(key)?-1:0;if(a||b){e.preventDefault();move((Math.sin(yaw)*a+Math.cos(yaw)*b)*.14,(Math.cos(yaw)*a-Math.sin(yaw)*b)*.14)}};
 select.onchange=updateScheme;day.onchange=updateLights;for(const a of Object.values(sliders))a.inp.oninput=updateLights;
 save.onclick=()=>{const link=el('a');link.download='home-twin-lighting.png';link.href=canvas.toDataURL('image/png');link.click()};
 observer=new ResizeObserver(schedule);observer.observe(canvas);const mo=new MutationObserver(()=>{if(!dialog.isConnected)finish()});mo.observe(work,{childList:true});
 cleanup=()=>{if(frame)cancelAnimationFrame(frame);observer?.disconnect();mo.disconnect();clearProject();windowFill.shadow.map?.dispose();for(const d of disposables)d.dispose?.();renderer.dispose()};
 updateScheme();canvas.focus();
 } catch(error){renderer?.dispose();status.textContent='Не удалось открыть световой режим: '+error.message;throw error}
}
