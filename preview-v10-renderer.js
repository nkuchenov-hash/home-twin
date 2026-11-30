/* Home Twin V10 — room-scale renderer. Generic code; no apartment data. */
(function(){
'use strict';
const legacyRender=window.renderTwin3D, legacyStop=window.stopTwin3D;
let serial=0, dispose=()=>{};
window.stopTwin3D=function(){++serial;dispose();dispose=()=>{};legacyStop?.()};
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const btn=(text,fn)=>{const e=node('button',text);e.type='button';e.onclick=fn;return e};
const finite=(x)=>Number.isFinite(x);
const delay=()=>new Promise(r=>requestAnimationFrame(r));
window.renderTwin3D=async function(work){
 const ticket=++serial;dispose();dispose=()=>{};
 const geom=window.twinGeometry,D=geom?.data,E=D?.engineering;
 const requested=window.twinPendingRoom;
 const office=D?.user_confirmations.rooms.find(r=>/кабинет/i.test(r.name));
 if(!office||!E?.room_geometry[String(office.id)]||(requested&&Number(requested)!==office.id)){return legacyRender(work)}
 window.twinPendingRoom=null;
 const room=E.room_geometry[String(office.id)], bounds=room.bounds, [x0,y0,floorX1,y1]=bounds;
 const sourceFaces=(D.root_faces_2018||[]).map(f=>{const points=f.loops.flat();return {f,min:[0,1,2].map(j=>Math.min(...points.map(p=>p[j]))),max:[0,1,2].map(j=>Math.max(...points.map(p=>p[j])))}}); 
 const rightFace=sourceFaces.filter(a=>Math.abs(a.f.normal[0])>.99&&a.max[0]-a.min[0]<2&&a.min[0]>=floorX1-30&&a.min[0]<floorX1+400&&a.min[1]<y0+150&&a.max[1]>y1-150&&a.max[2]-a.min[2]>1800).sort((a,b)=>a.min[0]-b.min[0])[0];
 const x1=rightFace?.min[0]??floorX1,cx=(x0+x1)/2,cy=(y0+y1)/2;
 const sourcePhoto=JSON.parse(document.getElementById('photo-data').textContent).find(p=>Number(p.id)===Number(office.id));
 const sourceFloor=E.floors.find(f=>f.id===room.floor_id), floorConflict=Math.abs(x1-floorX1)>30;
 const h=(office.ceiling_actual_mm||office.nominal_ceiling_mm||2550)/1000;
 const stage=node('div',null,'v10-stage'), bar=node('div',null,'v10-toolbar'), group=node('div',null,'v10-modes');
 const badge=node('div',null,'v10-heading');badge.append(node('b',office.name),node('small','Архитектурная сцена · V10.1 / сверка'));
 const message=node('div','Загрузка геометрии…','v10-loading');
 const details=node('aside',null,'v10-details');details.hidden=true;
 const status=node('div','Подготовка материалов и геометрии','v10-status');
 const canvas=node('canvas');canvas.className='v10-canvas';
 stage.append(canvas,message,details);bar.append(badge,group);work.replaceChildren(bar,stage,status);
 const css=node('style');
 css.textContent='.v10-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-shrink:0;flex-wrap:wrap;padding:6px 4px}.v10-heading b{display:block;font-size:23px;letter-spacing:-.7px}.v10-heading small{font-size:11px;color:#66736e}.v10-modes{display:flex;gap:5px;flex-wrap:wrap;align-items:center}.v10-modes button{font-size:13px;border-radius:8px;padding:8px 11px}.v10-modes button.active{background:#263b36;color:white;border-color:#263b36}.v10-stage{position:relative;flex:1;min-height:0;overflow:hidden;border:1px solid #e1e4df;border-radius:14px;background:#f2f1ed}#workspace.viewer-mode .v10-stage canvas.v10-canvas{display:block;width:100%!important;height:100%!important;min-height:0!important;border:0!important;touch-action:none}.v10-loading{position:absolute;inset:0;display:grid;place-items:center;background:#f4f3efdf;font-size:15px;pointer-events:none}.v10-loading[hidden],.v10-details[hidden]{display:none}.v10-details{position:absolute;right:14px;bottom:14px;padding:14px;width:min(280px,calc(100% - 28px));background:white;border:1px solid #e0e2db;border-radius:12px;box-shadow:0 10px 24px #19231b18;max-height:50%;overflow:auto}.v10-details h3{margin:0 0 7px;font-size:17px}.v10-details p{font-size:12px;color:#66736e}.v10-details button{font-size:12px}.v10-status{font-size:11px;color:#626e67;flex-shrink:0;line-height:1.5}.v10-stage:fullscreen{height:100dvh;width:100vw;border:0;border-radius:0}';
 work.append(css);
 const old=btn('Вся квартира · V9',()=>{++serial;dispose();dispose=()=>{};work.replaceChildren();legacyRender(work)});
 const plan=btn('План и размеры',()=>{window.twinNavigate('plan');const s=document.getElementById('roomfocus'),d=document.getElementById('dims');if(s){s.value=String(office.id);s.dispatchEvent(new Event('change'))}if(d&&!d.checked){d.checked=true;d.dispatchEvent(new Event('change'))}});
 const full=btn('На весь экран',()=>{if(document.fullscreenElement)document.exitFullscreen();else stage.requestFullscreen?.()});
 const cut=btn('Разрез',()=>setMode('cut')), inside=btn('Изнутри',()=>setMode('inside')), top=btn('Сверху',()=>setMode('top')), reset=btn('Сброс',()=>setMode(mode));
 const compare=btn('Сверить с фото',()=>{if(!sourcePhoto?.photos?.length)return;const d=node('dialog');d.style.cssText='max-width:min(95vw,1100px);max-height:92vh;border:0;border-radius:12px;padding:20px';const head=node('div');head.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:12px';head.append(node('b','Исходные фотографии · '+office.name),btn('Закрыть',()=>d.close()));const g=node('div');g.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px;margin-top:12px';for(const p of sourcePhoto.photos){const im=node('img');im.src=p.data;im.alt=p.name;im.style.cssText='width:100%;height:280px;object-fit:contain;background:#f2f1ed;border-radius:7px';g.append(im)}d.append(head,g);document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal()});
 group.append(cut,inside,top,reset,plan,compare,full,old);
 let renderer, scene, observer, camera, environment, pmrem, T, raf=0, mode='cut', destroyed=false, setMode=()=>{};
 let target, az=.8,elev=.83,zoom=1, walkYaw=Math.PI,walkPitch=-.05,walkPos, start=null,drag=null;
 const allocated=new Set(), mats=new Map(), renderables=[], textures=new Map();
 const track=o=>(allocated.add(o),o);
 dispose=()=>{destroyed=true;observer?.disconnect();if(raf)cancelAnimationFrame(raf);for(const r of allocated){try{r.dispose?.()}catch(_){}}try{renderer?.dispose();renderer?.forceContextLoss()}catch(_){}};
 const alive=()=>!destroyed&&ticket===serial;
 try{
  T=await import(new URL('vendor/three-r160.module.js',parent.location.href).href);if(!alive())return;
  renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  renderer.localClippingEnabled=true;
  scene=new T.Scene();scene.background=new T.Color('#f2f1ed');
  const W=(x1-x0)/1000,L=(y1-y0)/1000;
  const local=(x,y,z)=>[(x-cx)/1000,z/1000,-(y-cy)/1000];
  const clip=[new T.Plane(new T.Vector3(1,0,0),W/2+.24),new T.Plane(new T.Vector3(-1,0,0),W/2+.24),new T.Plane(new T.Vector3(0,0,1),L/2+.24),new T.Plane(new T.Vector3(0,0,-1),L/2+.24),new T.Plane(new T.Vector3(0,1,0),.15),new T.Plane(new T.Vector3(0,-1,0),h+.16)];
  const roomGroup=new T.Group();roomGroup.name='Room';scene.add(roomGroup);
  // A local, neutral lighting environment. It contains no external image or private data.
  pmrem=track(new T.PMREMGenerator(renderer));const studio=new T.Scene();studio.background=new T.Color('#dededb');
  function lightPanel(w,d,p,c,intensity){
   const mat=track(new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(intensity),side:T.DoubleSide}));
   const m=new T.Mesh(track(new T.PlaneGeometry(w,d)),mat);m.position.set(...p);m.lookAt(0,0,0);studio.add(m)
  }
  lightPanel(8,7,[-4,5,3],'#fff4e5',2.4);lightPanel(5,6,[4,3,-4],'#e8efff',1.3);lightPanel(9,9,[0,8,0],'#ffffff',1.6);
  environment=track(pmrem.fromScene(studio,.13));scene.environment=environment.texture;
  scene.add(new T.HemisphereLight('#f0f3ff','#a88f75',.95));
  const sunlight=new T.DirectionalLight('#fff0d9',2.6);
  sunlight.position.set(-W*1.4,h*2.1,-L*1.25);sunlight.target.position.set(0,.35,0);
  sunlight.castShadow=true;sunlight.shadow.mapSize.set(2048,2048);
  const span=Math.max(W,L)*.84;Object.assign(sunlight.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.1,far:Math.max(W,L)*4});
  sunlight.shadow.normalBias=.028;sunlight.shadow.bias=-.00005;scene.add(sunlight,sunlight.target);
  const fill=new T.DirectionalLight('#e5edff',.55);fill.position.set(W,4,-L);scene.add(fill);
  // Use only the existing, locally decrypted photographic swatches.
  const md=JSON.parse(document.getElementById('material-data').textContent);
  try{
   const atlas=new Image();atlas.src=md.atlas;await atlas.decode();if(!alive())return;
   const n=md.swatches.length,tile=atlas.naturalWidth/n;
   for(const s of md.swatches){const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');ctx.drawImage(atlas,s.index*tile,0,tile,atlas.naturalHeight,0,0,256,256);const tex=track(new T.CanvasTexture(c));tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());textures.set(s.material,tex)}
  }catch(e){console.warn('Home Twin V10: swatches unavailable',e)}
  function material(kind,color){
   const k=kind+'|'+(color||'');if(mats.has(k))return mats.get(k);
   let opt={color:0xffffff,roughness:.72,metalness:0,side:T.DoubleSide,clippingPlanes:clip,clipShadows:true};
   if(kind==='floor')Object.assign(opt,{color:0xffffff,map:textures.get('oak_floor')||null,bumpMap:textures.get('oak_floor')||null,bumpScale:.0018,roughness:.48});
   else if(kind==='wall')Object.assign(opt,{color:0xf2f0e9,roughness:.94});
   else if(kind==='glass')Object.assign(opt,{color:0xd9e8e7,transparent:true,opacity:.23,depthWrite:false,roughness:.15,metalness:.08});
   else if(kind==='sofa')Object.assign(opt,{color:textures.has('sofa_fabric')?0xffffff:0x48787d,map:textures.get('sofa_fabric')||null,bumpMap:textures.get('sofa_fabric')||null,bumpScale:.0005,roughness:.95});
   else if(kind==='desk')Object.assign(opt,{color:0xffffff,map:textures.get('oak_floor')||null,bumpMap:textures.get('oak_floor')||null,bumpScale:.0013,roughness:.55});
   else if(kind==='wood')Object.assign(opt,{color:textures.has('wood_panel')?0xffffff:0x95704e,map:textures.get('wood_panel')||null,bumpMap:textures.get('wood_panel')||null,bumpScale:.001,roughness:.64});
   else if(kind==='solid')Object.assign(opt,{color:new T.Color(color||'#bbb8ad')});
   else Object.assign(opt,{vertexColors:true,roughness:.68});
   const m=track(new T.MeshStandardMaterial(opt));mats.set(k,m);return m
  }
  const bmap=new Map(E.objects.map(o=>[o.id,o])), photos=D.photo_layer.objects.filter(o=>Number(o.room)===Number(office.id));
  const hidden=new Set(D.photo_layer.archive_hidden_in_preview), sofa=photos.find(o=>/диван|sofa/i.test(o.name));
  const intersects=(b)=>b&&b[0]&&b[1]&&b[1][0]>=x0-260&&b[0][0]<=x1+260&&b[1][1]>=y0-260&&b[0][1]<=y1+260&&b[1][2]>=-150&&b[0][2]<=h*1000+160;
  const oldSofa=null; // Actual photographs show a different silhouette; no substitution of obsolete model.
  const raw=await parent.homeTwinGeometry.load(D.mesh_release,(n,t)=>{if(alive())message.textContent='Геометрия · '+n+' / '+t});if(!alive())return;
  message.textContent='Сборка поверхностей кабинета…';await delay();
  const dec=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();if(!alive())return;
  const v=new DataView(dec);let ptr=0;const uint=()=>{const n=v.getUint32(ptr,true);ptr+=4;return n};
  const hl=uint(),count=uint(),meta=JSON.parse(new TextDecoder().decode(new Uint8Array(dec,ptr,hl)));ptr+=hl;
  const builders=new Map(), c=new T.Color(),seenTriangles=new Set();let tris=0,used=0,sofaTriangles=0,removedDuplicates=0;
  function sideFor(x,z){const d=[Math.abs(x+W/2),Math.abs(x-W/2),Math.abs(z+L/2),Math.abs(z-L/2)],i=d.indexOf(Math.min(...d));return d[i]<.48?['left','right','far','near'][i]:''}
  function objectSide(o){if(!o||!o.min||!o.max)return '';const [a,b]=o.min,[A,B]=o.max,thin=Math.min(A-a,B-b)<320;if(!thin)return '';return sideFor(((a+A)/2-cx)/1000,-((b+B)/2-cy)/1000)}
  function addTriangle(id,kind,side,above,p,rgba){
   const key=[id,kind,side,above?'1':'0'].join(':');let b=builders.get(key);if(!b){b={id,kind,side,above,p:[],c:[],uv:[]};builders.set(key,b)}
   const ax=p[3]-p[0],ay=p[4]-p[1],az=p[5]-p[2],bx=p[6]-p[0],by=p[7]-p[1],bz=p[8]-p[2],n=[ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx],an=n.map(Math.abs),axis=an.indexOf(Math.max(...an));
   c.setRGB(rgba[0]/255,rgba[1]/255,rgba[2]/255,T.SRGBColorSpace);
   for(const q of [0,1,2]){const x=p[q*3],y=p[q*3+1],z=p[q*3+2];b.p.push(x,y,z);b.c.push(c.r,c.g,c.b);const scale=kind==='floor'?.8:kind==='sofa'?.24:.42;b.uv.push((axis===0?z:x)/scale,(axis===1?z:y)/scale)}
  }
  for(let j=0;j<count;j++){
   const id=uint(),nv=uint(),nt=uint(),vo=ptr;ptr+=nv*12;const to=ptr;ptr+=nt*12;const co=ptr;ptr+=nt*4;tris+=nt;if(ptr>v.byteLength)throw Error('Повреждённая сетка');
   const object=bmap.get(id),replacement=false,sourceBounds=object&&[object.min,object.max],newBounds=null;
   // Only retain identifiable, photograph-supported archived meshes. Architecture is generated once below.
   if(id===0||!object||!(/monitor|mouse|g-board/i.test(object.name)))continue;
   if(id!==0&&!replacement&&(hidden.has(id)||(sourceBounds&&!intersects(sourceBounds))))continue;
   if(!nv||!nt)continue;const positions=new Float32Array(nv*3);
   for(let k=0;k<nv;k++){
    let p=geom.point([v.getInt32(vo+k*12,true)/10,v.getInt32(vo+k*12+4,true)/10,v.getInt32(vo+k*12+8,true)/10],id);
    if(replacement)p=p.map((q,a)=>newBounds[0][a]+(q-sourceBounds[0][a])/(sourceBounds[1][a]-sourceBounds[0][a]||1)*(newBounds[1][a]-newBounds[0][a]));
    if(object&&/monitor|mouse|g-board/i.test(object.name))p[0]+=(x1-x0)*.20;positions.set(local(...p),k*3)
   }
   for(let k=0;k<nt;k++){
    const p=[];for(let a=0;a<3;a++){const i=v.getUint32(to+k*12+a*4,true)*3;if(i+2>=positions.length)throw Error('Индекс вершины');p.push(positions[i],positions[i+1],positions[i+2])}
    if(Math.max(p[0],p[3],p[6])<-W/2-.24||Math.min(p[0],p[3],p[6])>W/2+.24||Math.max(p[2],p[5],p[8])<-L/2-.24||Math.min(p[2],p[5],p[8])>L/2+.24||Math.max(p[1],p[4],p[7])<-.15||Math.min(p[1],p[4],p[7])>h+.16)continue;
    const rgba=[v.getUint8(co+k*4),v.getUint8(co+k*4+1),v.getUint8(co+k*4+2),v.getUint8(co+k*4+3)];const triKey=id+':'+[0,3,6].map(j=>p.slice(j,j+3).map(v=>Math.round(v*100000)).join(',')).sort().join(';');if(seenTriangles.has(triKey)){removedDuplicates++;continue}seenTriangles.add(triKey);
    const mx=(p[0]+p[3]+p[6])/3,my=(p[1]+p[4]+p[7])/3,mz=(p[2]+p[5]+p[8])/3;
    const ax=p[3]-p[0],ay=p[4]-p[1],az=p[5]-p[2],bx=p[6]-p[0],by=p[7]-p[1],bz=p[8]-p[2];
    const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx,normal=Math.hypot(nx,ny,nz);if(normal<1e-10)continue;
    const horizontal=Math.abs(ny)/normal>.83, vertical=Math.abs(ny)/normal<.32;
    let kind=rgba[3]<245?'glass':'archive',side=id===0?'':objectSide(object),above=id===0?horizontal&&my>h-.25:!!(object&&object.min[2]>Math.max(1800,h*1000-430));
    if(id===0){if(horizontal&&my<.10&&my>-.10)kind='floor';else if(vertical&&rgba[3]>=245){side=sideFor(mx,mz);const blue=rgba[2]>rgba[0]*1.3&&rgba[2]>rgba[1]*1.1;kind=blue&&my>.6?'glass':'wall'}else if(horizontal&&my>h-.25)kind='wall';else if(vertical)side=sideFor(mx,mz)}
    if(replacement){kind=my<newBounds[0][2]/1000+.12?'archive':'sofa';if(kind==='archive'){rgba[0]=53;rgba[1]=56;rgba[2]=54}side='';above=false;sofaTriangles++}
    addTriangle(replacement?sofa.id:id,kind,side,above,p,rgba);used++
   }
   if(j%8===0){message.textContent='Сборка поверхностей · '+Math.round((j+1)*100/count)+'%';await delay();if(!alive())return}
  }
  if(ptr!==v.byteLength||tris!==meta.triangles)throw Error('Несогласованная геометрия');
  // Smooth the detailed upholstery across shared positions, not hard architectural edges.
  function smooth(g){
   const p=g.attributes.position.array,n=g.attributes.normal.array,acc=new Map();
   for(let i=0;i<p.length;i+=3){const k=[Math.round(p[i]*100000),Math.round(p[i+1]*100000),Math.round(p[i+2]*100000)].join(',');const a=acc.get(k)||[0,0,0];a[0]+=n[i];a[1]+=n[i+1];a[2]+=n[i+2];acc.set(k,a)}
   for(let i=0;i<p.length;i+=3){const k=[Math.round(p[i]*100000),Math.round(p[i+1]*100000),Math.round(p[i+2]*100000)].join(',');const a=acc.get(k),l=Math.hypot(...a);if(l>1e-7&&(a[0]*n[i]+a[1]*n[i+1]+a[2]*n[i+2])/l>.45){n[i]=a[0]/l;n[i+1]=a[1]/l;n[i+2]=a[2]/l}}g.attributes.normal.needsUpdate=true
  }
  function addMesh(g,mat,id,side='',above=false,name=''){
   const m=new T.Mesh(track(g),mat);m.userData={id,side,above};m.name=name||('Component '+id);m.castShadow=mat.transparent!==true;m.receiveShadow=true;roomGroup.add(m);renderables.push(m);return m
  }
  let floorCount=0;
  for(const b of builders.values()){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));g.computeVertexNormals();if(b.kind==='sofa')smooth(g);
   if(b.kind==='floor')floorCount+=b.p.length/9;
   addMesh(g,material(b.kind),b.id,b.side,b.above,(photos.find(o=>o.id===b.id)||bmap.get(b.id))?.name||b.kind)
  }
  builders.clear();

  // Render the envelope as one shell from inner wall planes and actual opening extents.
  // The incomplete SKP floor polygon remains untouched in the dimensional model.
  const floorLevel=.017,wallTop=h-.03;
  const decorMat=(kind,col)=>material(kind,col);
  function archBox(w,H,d,x,y,z,kind,side='',above=false,col){
   if(Math.min(w,H,d)<=.00001)return;
   const g=new T.BoxGeometry(w,H,d),uv=g.attributes.uv;
   if(kind==='floor')for(let i=0;i<uv.count;i++){const p=g.attributes.position;uv.setXY(i,p.getZ(i)/.78,p.getX(i)/.50)}
   const m=addMesh(g,decorMat(kind,col),0,side,above);m.position.set(x,y,z);return m
  }
  const floorMesh=archBox(W,.09,L,0,floorLevel-.045,0,'floor');
  floorMesh.userData.foundation=true;floorMesh.castShadow=false;
  // Match photos: two panes at side window, three at end window; exact SKP openings.
  const windows=E.windows.map(a=>{const p=a.rings.flat();return {a,min:[0,1].map(j=>Math.min(...p.map(v=>v[j]))),max:[0,1].map(j=>Math.max(...p.map(v=>v[j])))}}); 
  const sideWindow=windows.find(a=>Math.abs(a.max[0]-x0)<8&&a.min[1]>y0&&a.max[1]<y1);
  const endWindow=windows.find(a=>Math.abs(a.min[1]-y1)<8&&a.min[0]>x0&&a.max[0]<x1);
  const windowOpen=(a,axis)=>{
   if(!a)return null;const low=a.a.z/1000;
   const hi=sourceFaces.filter(f=>Math.abs(f.f.normal[2])>.98&&f.min[2]>2000&&f.min[2]<2600&&Math.abs(f.min[axis]-a.min[axis])<50&&Math.abs(f.max[axis]-a.max[axis])<50).sort((a,b)=>a.min[2]-b.min[2])[0];
   return {a:(a.min[axis]-(axis===0?cx:cy))/1000,b:(a.max[axis]-(axis===0?cx:cy))/1000,low,high:hi?hi.min[2]/1000:Math.min(wallTop-.1,low+1.52),depth:a.a.depth/1000}
  };
  const sw=windowOpen(sideWindow,1),fw=windowOpen(endWindow,0);
  const doorFace=sourceFaces.filter(a=>Math.abs(a.f.normal[1])>.98&&Math.abs(a.min[1]-y0)<12&&a.min[0]>cx&&a.max[0]<x1+8&&a.max[0]-a.min[0]>700&&a.max[0]-a.min[0]<1100&&a.max[2]>1900&&a.max[2]<2250&&a.min[2]<100).sort((a,b)=>b.max[2]-a.max[2])[0];
  const door=doorFace?{a:(doorFace.min[0]-cx)/1000,b:(doorFace.max[0]-cx)/1000,low:floorLevel,high:doorFace.max[2]/1000}:null;
  const sides=[{key:'left',len:L,depth:sw?.depth||.24,op:sw},{key:'right',len:L,depth:.10,op:null},{key:'far',len:W,depth:fw?.depth||.20,op:fw},{key:'near',len:W,depth:.10,op:door}];
  function wallPiece(side,u0,u1,v0,v1,kind='wall',col,depth=side.depth,offset=0){
   const d=u1-u0,H=v1-v0;if(d<=.00001||H<=.00001)return;const u=(u0+u1)/2,y=(v0+v1)/2;
   if(side.key==='left')return archBox(depth,H,d,-W/2-depth/2+offset,y,-u,kind,side.key,false,col);
   if(side.key==='right')return archBox(depth,H,d,W/2+depth/2-offset,y,-u,kind,side.key,false,col);
   if(side.key==='far')return archBox(d,H,depth,u,y,-L/2-depth/2+offset,kind,side.key,false,col);
   return archBox(d,H,depth,u,y,L/2+depth/2-offset,kind,side.key,false,col)
  }
  function windowFrame(side,o,n){
   const span=o.b-o.a,mid=(o.a+o.b)/2,th=.055,dep=.075,offset=side.depth*.45;
   const frame=(a,b,l,h)=>wallPiece(side,a,b,l,h,'solid','#e9e6de',dep,offset);
   frame(o.a,o.a+th,o.low,o.high);frame(o.b-th,o.b,o.low,o.high);frame(o.a+th,o.b-th,o.low,o.low+th);frame(o.a+th,o.b-th,o.high-th,o.high);
   for(let j=1;j<n;j++){const v=o.a+span*j/n;frame(v-th/2,v+th/2,o.low+th,o.high-th)}
   for(let j=0;j<n;j++){const a=o.a+span*j/n+th,b=o.a+span*(j+1)/n-th;if(b>a){const m=wallPiece(side,a,b,o.low+th,o.high-th,'glass',null,.012,offset+.015);if(m)m.castShadow=false}}
   wallPiece(side,o.a-.04,o.b+.04,o.low-.035,o.low,'solid','#eae6dc',side.depth+.07,.04);
  }
  for(const side of sides){const a=-side.len/2,b=side.len/2,o=side.op;
   if(o){wallPiece(side,a,o.a,floorLevel,wallTop);wallPiece(side,o.b,b,floorLevel,wallTop);wallPiece(side,o.a,o.b,floorLevel,o.low);wallPiece(side,o.a,o.b,o.high,wallTop)}
   else wallPiece(side,a,b,floorLevel,wallTop);
   if(side.key==='left'&&o)windowFrame(side,o,2);if(side.key==='far'&&o)windowFrame(side,o,3);
   if(side.key==='near'&&o){const f=.065;wallPiece(side,o.a-f,o.a,o.low,o.high+f,'solid','#78685a',.11,.04);wallPiece(side,o.b,o.b+f,o.low,o.high+f,'solid','#78685a',.11,.04);wallPiece(side,o.a,o.b,o.high,o.high+f,'solid','#78685a',.11,.04)}
   if(o&&side.key==='near'){wallPiece(side,a,o.a,floorLevel,.075,'solid','#795433',.025,.025);wallPiece(side,o.b,b,floorLevel,.075,'solid','#795433',.025,.025)}
   else wallPiece(side,a,b,floorLevel,.075,'solid','#795433',.025,.025)
  }
  const ceiling=archBox(W,.06,L,0,wallTop+.03,0,'wall','',true);ceiling.castShadow=false;
  // Procedural elements are restricted to the existing photo-estimate dimensions.
  function boxPart(o,q,kind='solid'){
   const [x,y,z,w,d,H,color]=q;if(![x,y,z,w,d,H].every(finite)||Math.min(w,d,H)<=0)return;
   const g=new T.BoxGeometry(w/1000,H/1000,d/1000);if(kind==='wood'||kind==='desk'){const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*Math.max(w,d)/420,uv.getY(i)*H/420)}
   const m=addMesh(g,material(kind,color),o.id,Math.min(w,d)<110&&z>500?sideFor((x+w/2-cx)/1000,-(y+d/2-cy)/1000):'',false,o.name);m.position.set(...local(x+w/2,y+d/2,z+H/2));return m
  }
  function radiator(o,q){const [x,y,z,w,d,H,color]=q,longX=w>=d,long=Math.max(w,d),n=Math.max(4,Math.round(long/60)),step=long/n;
   for(let i=0;i<n;i++){const p=longX?[x+i*step,y,z,step*.82,d,H,color]:[x,y+i*step,z,w,step*.82,H,color];boxPart(o,p)}
   for(const p of [.12,.87])boxPart(o,[x,y,z+H*p,w,d,H*.065,color])
  }
  function speaker(o,q){boxPart(o,q);const [x,y,z,w,d,H]=q;if(H<280||w<120||d<90)return;const r=Math.min(w*.32,H*.18)/1000;
   for(const k of [.31,.69]){const m=addMesh(new T.CylinderGeometry(r,r,.017,32),material('solid','#343a36'),o.id,'',false,o.name);m.rotation.x=Math.PI/2;m.position.set(...local(x+w/2,y+d+8,z+H*k));const core=addMesh(new T.CylinderGeometry(r*.65,r*.65,.021,32),material('solid','#1c2524'),o.id,'',false,o.name);core.rotation.x=Math.PI/2;core.position.copy(m.position);core.position.z-=.006}
  }
  
  // A soft cushion surface, rather than the obsolete Natuzzi or a hard cuboid.
  function cushion(o,q,soft=.20){
   const [x,y,z,w,d,H]=q,halves=[w/2000,H/2000,d/2000],r=Math.min(...halves)*soft,core=halves.map(v=>Math.max(.001,v-r));
   const g=new T.BoxGeometry(w/1000,H/1000,d/1000,16,16,16),p=g.attributes.position,uv=g.attributes.uv;
   for(let i=0;i<p.count;i++){let a=[p.getX(i),p.getY(i),p.getZ(i)];const c=a.map((t,j)=>Math.max(-core[j],Math.min(core[j],t)));const n=a.map((t,j)=>t-c[j]),l=Math.hypot(...n)||1;a=c.map((t,j)=>t+r*n[j]/l);
    // subtle upholstery crown, bounded by the source estimate
    p.setXYZ(i,...a);uv.setXY(i,uv.getX(i)*d/300,uv.getY(i)*H/300)
   }g.computeVertexNormals();smooth(g);
   const m=addMesh(g,material(o.cushionMaterial||'sofa',o.cushionColor),o.id,'',false,o.name);m.position.set(...local(x+w/2,y+d/2,z+H/2));return m
  }
  function photoCrop(p,box){return new Promise(async(resolve)=>{try{const im=new Image();im.src=p.data;await im.decode();const c=document.createElement('canvas'),[x,y,w,h]=box;c.width=512;c.height=Math.max(64,Math.round(512*h*im.naturalHeight/(w*im.naturalWidth)));c.getContext('2d').drawImage(im,x*im.naturalWidth,y*im.naturalHeight,w*im.naturalWidth,h*im.naturalHeight,0,0,c.width,c.height);const t=track(new T.CanvasTexture(c));t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());resolve(t)}catch(_){resolve(null)}})}
  // Use visible painted portions of the actual photographs, not flat placeholder colours.
  const artPhoto=sourcePhoto?.photos?.[4],artTextures=artPhoto?await Promise.all([photoCrop(artPhoto,[.324,.142,.224,.19]),photoCrop(artPhoto,[.565,.233,.158,.115])]):[];if(!alive())return;
  function art(o,q,i){boxPart(o,q);const [x,y,z,w,d,H]=q,t=artTextures[i];if(!t)return;const m=addMesh(new T.PlaneGeometry(d/1000,H/1000),track(new T.MeshStandardMaterial({map:t,roughness:.95,side:T.DoubleSide,clippingPlanes:clip,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})),o.id,'right',false,o.name);m.rotation.y=-Math.PI/2;m.position.set(...local(x-1,y+d/2,z+H/2));m.castShadow=false}
  for(const o of photos){
   if(o.id===sofa?.id){for(const q of o.parts){if(q[5]<105&&q[3]<100)boxPart(o,q);else cushion(o,q,q[5]>250?.55:.60)}continue}
   if(/картин/i.test(o.name)){o.parts.forEach((q,i)=>art(o,q,i));continue}
   const name=o.name.toLowerCase(),isRadiator=/радиатор/.test(name),isSpeaker=/акустик/.test(name),isWood=/деревян|стеллаж/.test(name),isPiano=/пианино/.test(name);
   for(const q of o.parts){if(isRadiator)radiator(o,q);else if(isSpeaker&&q[4]>60)speaker(o,q);else if(!(isSpeaker&&q[4]<=60))boxPart(o,q,isWood?'wood':o.id===sofa?.id?'sofa':'solid')}
   if(isPiano){const keys=o.parts.filter(q=>q[5]<25&&q[4]<60).sort((a,b)=>a[1]-b[1]);keys.forEach((q,i)=>{if([0,1,3,4,5].includes(i%7))boxPart(o,[q[0],q[1]+q[4]*.72,q[2]+q[5],q[3]*.63,q[4]*.53,13,'#242725'])})}
  }

  // Photo-derived workspace: dimensions are visual estimates, not engineering records.
  const extraVisual=new Map();const makeVisual=(id,name,kind,color)=>{const o={id,name,cushionMaterial:kind,cushionColor:color,visualOnly:true};extraVisual.set(id,o);return o};
  const desk=makeVisual(90001,'Стол под дальним окном'),gray=makeVisual(90002,'Светло-серое рабочее кресло','solid','#b9bab7'),black=makeVisual(90003,'Чёрное рабочее кресло','solid','#262b2c'),rug=makeVisual(90004,'Синий ковёр'),lamp=makeVisual(90005,'Подвесной светильник');
  const deskX=x0+(x1-x0)*.30,deskW=(x1-x0)*.66,deskY=y1-760;
  boxPart(desk,[deskX,deskY,735,deskW,700,34,'#b68b53'],'desk');
  for(const x of [deskX+80,deskX+deskW-130]){boxPart(desk,[x,deskY+55,17,50,50,718,'#25282b']);boxPart(desk,[x,deskY+590,17,50,50,718,'#25282b']);boxPart(desk,[x,deskY+55,80,50,585,40,'#25282b'])}
  // A low pile textile with geometric border; use a single mesh so the rug cannot fight the floor.
  const rc=document.createElement('canvas');rc.width=512;rc.height=512;const rr=rc.getContext('2d');rr.fillStyle='#414f64';rr.fillRect(0,0,512,512);rr.strokeStyle='#63728a';rr.lineWidth=7;for(let i=12;i<512;i+=64){for(let j=12;j<512;j+=64){rr.strokeRect(i,j,43,43);rr.beginPath();rr.moveTo(i+10,j+10);rr.lineTo(i+33,j+10);rr.lineTo(i+33,j+33);rr.stroke()}}rr.strokeStyle='#3b4658';rr.lineWidth=18;rr.strokeRect(10,10,492,492);
  const rt=track(new T.CanvasTexture(rc));rt.colorSpace=T.SRGBColorSpace;rt.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());const rm=track(new T.MeshStandardMaterial({map:rt,roughness:1,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,clippingPlanes:clip}));
  const rugMesh=addMesh(new T.PlaneGeometry(deskW/1000,(1500)/1000),rm,rug.id,'',false,rug.name);rugMesh.rotation.x=-Math.PI/2;rugMesh.position.set(...local(deskX+deskW/2,y1-1040,24));rugMesh.castShadow=false;
  function cyl(o,rad,top,height,x,y,z,color,rotation){const m=addMesh(new T.CylinderGeometry(rad/1000,top/1000,height/1000,24),material('solid',color),o.id,'',false,o.name);m.position.set(...local(x,y,z));if(rotation)m.rotation.set(...rotation);return m}
  function rod(o,a,b,r,color){const aa=new T.Vector3(...local(...a)),bb=new T.Vector3(...local(...b)),v=bb.clone().sub(aa);const m=addMesh(new T.CylinderGeometry(r/1000,r/1000,v.length(),12),material('solid',color),o.id,'',false,o.name);m.position.copy(aa.add(bb).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return m}
  function chair(o,x,y,w,high){const seat=450,depth=w*.88;const q=[x-w/2,y-depth/2,seat,w,depth,100,o.cushionColor];cushion(o,q,.95);const back=cushion(o,[x-w/2,y-depth/2-26,seat+65,w,90,high?630:390,o.cushionColor],.82);back.rotation.x=-.14;
   cyl(o,26,34,400,x,y,220,'#292d2f');for(let i=0;i<5;i++){const a=i*Math.PI*2/5,ex=x+Math.sin(a)*w*.55,ey=y+Math.cos(a)*w*.55;rod(o,[x,y,110],[ex,ey,72],15,'#272b2c');cyl(o,35,35,44,ex,ey,48,'#292b2c',[Math.PI/2,0,0])}
   if(high)for(const sg of [-1,1]){const xx=x+sg*w*.47;rod(o,[xx,y-100,525],[xx,y-100,690],15,'#898c8b');rod(o,[xx,y-150,690],[xx,y+160,690],25,'#222728')}
  }
  chair(gray,deskX+deskW*.23,deskY-360,485,false);chair(black,deskX+deskW*.73,deskY-385,550,true);
  // Ceiling wire cage visible only in interior view.
  const lampZ=wallTop*1000-330,lampX=cx,lampY=cy;rod(lamp,[lampX,lampY,wallTop*1000],[lampX,lampY,lampZ+110],8,'#3f403d').userData.above=true;
  const wireMaterial=material('solid','#50504b');for(let j=0;j<20;j++){const a=j*Math.PI*2/20,points=[];for(let k=0;k<=18;k++){const t=k/18,r=42+145*Math.sin(Math.PI*t*.83);points.push(new T.Vector3(...local(lampX+r*Math.cos(a),lampY+r*Math.sin(a),lampZ+110-300*t)))}const m=addMesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),18,.003,5,false),wireMaterial,lamp.id,'',true,lamp.name)}
  const bulb=addMesh(new T.SphereGeometry(.055,24,16),track(new T.MeshStandardMaterial({color:0xfff8e6,emissive:0xffe6bd,emissiveIntensity:1.6,roughness:.45})),lamp.id,'',true,lamp.name);bulb.position.set(...local(lampX,lampY,lampZ-40));bulb.castShadow=false;
  // Actual exterior photograph, cropped to visible parts of the glazing; clearly photographic, not exterior geometry.
  async function glazingView(side,o,photo,crops){
   if(!o||!photo)return;const n=crops.length,span=(o.b-o.a)/n;
   for(let j=0;j<n;j++){const t=await photoCrop(photo,crops[j]);if(!alive()||!t)continue;const mat=track(new T.MeshBasicMaterial({map:t,color:0xffffff,side:T.DoubleSide,clippingPlanes:clip}));const m=addMesh(new T.PlaneGeometry(Math.max(.02,span-.11),Math.max(.05,o.high-o.low-.11)),mat,0,side,false);m.castShadow=false;m.receiveShadow=false;const u=o.a+(j+.5)*span,y=(o.low+o.high)/2;if(side==='left'){m.rotation.y=Math.PI/2;m.position.set(-W/2-.16,y,-u)}else m.position.set(u,y,-L/2-.135)}
  }
  await glazingView('left',sw,sourcePhoto?.photos?.[1],[[.289,.165,.161,.245],[.50,.245,.11,.17]]);
  await glazingView('far',fw,sourcePhoto?.photos?.[0],[[.345,.20,.108,.13],[.50,.194,.134,.12],[.682,.195,.133,.11]]);
  if(!alive())return;
  // Local floor contact shadows: soft approximation tied to the existing object footprints.
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
  const sc=shadowCanvas.getContext('2d'),grad=sc.createRadialGradient(64,64,5,64,64,63);grad.addColorStop(0,'rgba(0,0,0,.60)');grad.addColorStop(.52,'rgba(0,0,0,.35)');grad.addColorStop(1,'rgba(0,0,0,0)');sc.fillStyle=grad;sc.fillRect(0,0,128,128);
  const contact=track(new T.CanvasTexture(shadowCanvas)),contactMat=track(new T.MeshBasicMaterial({map:contact,transparent:true,opacity:.22,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,clippingPlanes:clip}));
  for(const o of photos){const b=o.preview_bounds;if(!b||b[0][2]>140||b[1][2]<250)continue;const w=(b[1][0]-b[0][0])/1000,d=(b[1][1]-b[0][1])/1000;if(w<.15||d<.15)continue;const g=track(new T.PlaneGeometry(w+.44,d+.44)),m=new T.Mesh(g,contactMat);m.rotation.x=-Math.PI/2;m.position.set(...local((b[0][0]+b[1][0])/2,(b[0][1]+b[1][1])/2,23));m.renderOrder=1;roomGroup.add(m)}
  const baseGround=new T.Mesh(track(new T.PlaneGeometry(200,200)),track(new T.ShadowMaterial({opacity:.16})));baseGround.rotation.x=-Math.PI/2;baseGround.position.y=-.095;baseGround.receiveShadow=true;scene.add(baseGround);
  const ortho=new T.OrthographicCamera(-1,1,1,-1,.05,60),persp=new T.PerspectiveCamera(64,1,.04,60);
  target=new T.Vector3(0,h*.38,0);walkPos=new T.Vector3(-W*.31,Math.min(1.58,h*.68),L*.36);
  setMode=function(m){if(!renderer||!T||!target||!walkPos)return;mode=m;zoom=1;target.set(0,h*.37,0);az=.78;elev=.83;walkYaw=Math.PI;walkPitch=-.045;walkPos.set(-W*.31,Math.min(1.58,h*.68),L*.36);for(const [el,k] of [[cut,'cut'],[inside,'inside'],[top,'top']])el.classList.toggle('active',k===mode);schedule()}
  function schedule(){if(!alive()||raf)return;raf=requestAnimationFrame(()=>{raf=0;draw()})}
  function draw(){
   if(!alive())return;const w=Math.max(1,stage.clientWidth),hh=Math.max(1,stage.clientHeight),aspect=w/hh;if(renderer.domElement.width!==Math.floor(w*renderer.getPixelRatio())||renderer.domElement.height!==Math.floor(hh*renderer.getPixelRatio()))renderer.setSize(w,hh,false);
   if(mode==='inside'){camera=persp;persp.aspect=aspect;persp.fov=Math.max(30,Math.min(95,65*zoom));persp.updateProjectionMatrix();persp.position.copy(walkPos);persp.lookAt(walkPos.clone().add(new T.Vector3(Math.sin(walkYaw)*Math.cos(walkPitch),Math.sin(walkPitch),Math.cos(walkYaw)*Math.cos(walkPitch))))}
   else{camera=ortho;const a=mode==='top'?0:az,e=mode==='top'?Math.PI/2-.001:elev,dist=12;ortho.position.copy(target).add(new T.Vector3(Math.sin(a)*Math.cos(e)*dist,Math.sin(e)*dist,Math.cos(a)*Math.cos(e)*dist));ortho.up.set(0,1,0);ortho.lookAt(target);ortho.updateMatrixWorld();
    // Fit all eight corners in actual camera coordinates; robust on wide and narrow displays.
    let maxX=0,maxY=0;for(const x of [-W/2-.30,W/2+.30])for(const y of [-.12,h+.08])for(const z of [-L/2-.30,L/2+.30]){const p=new T.Vector3(x+target.x,y+target.y-h*.37,z+target.z).applyMatrix4(ortho.matrixWorldInverse);maxX=Math.max(maxX,Math.abs(p.x));maxY=Math.max(maxY,Math.abs(p.y))}
    const half=Math.max(maxY,maxX/aspect)*1.12*zoom;ortho.left=-half*aspect;ortho.right=half*aspect;ortho.top=half;ortho.bottom=-half;ortho.updateProjectionMatrix()
   }
   const sideX=camera.position.x<target.x?'left':'right',sideZ=camera.position.z<target.z?'far':'near';
   for(const m of renderables){const d=m.userData;m.visible=mode==='inside'?true:!d.above&&((mode==='top'?!d.side:d.side!==sideX&&d.side!==sideZ)||d.foundation)}
   baseGround.visible=mode!=='inside';const shadowState=[mode,sideX,sideZ].join('|');if(shadowState!==draw.shadowState){renderer.shadowMap.needsUpdate=true;draw.shadowState=shadowState}renderer.render(scene,camera)
  }
  function inspect(id){details.replaceChildren();const po=photos.find(o=>o.id===id),o=po||extraVisual.get(id)||bmap.get(id);details.hidden=!o;if(!o)return;details.append(node('h3',o.name),node('p',po||o.visualOnly?'Визуальная реконструкция по фото; размеры не проверены.':'Исходная геометрия SketchUp; актуальность не подтверждена.'));if(!o.visualOnly)details.append(btn('Паспорт объекта',()=>window.twinPassport?.(o,!!po)));details.append(btn('Закрыть',()=>details.hidden=true))}
  const ray=new T.Raycaster(),mouse=new T.Vector2();
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=start=[e.clientX,e.clientY];canvas.style.cursor='grabbing'};
  canvas.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];drag=[e.clientX,e.clientY];if(mode==='inside'){walkYaw-=dx*.005;walkPitch=Math.max(-1.35,Math.min(1.35,walkPitch-dy*.005))}
   else if(e.shiftKey||mode==='top'){const scale=Math.max(W,L)*zoom/stage.clientHeight;const right=new T.Vector3(1,0,0).applyQuaternion(camera.quaternion),up=new T.Vector3(0,1,0).applyQuaternion(camera.quaternion);target.addScaledVector(right,-dx*scale);target.addScaledVector(up,dy*scale)}
   else{az-=dx*.007;elev=Math.max(.24,Math.min(1.48,elev+dy*.007))}schedule()};
  canvas.onpointerup=e=>{if(start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<4&&camera){const r=canvas.getBoundingClientRect();mouse.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height*2-1));ray.setFromCamera(mouse,camera);const hit=ray.intersectObjects(renderables.filter(m=>m.visible&&m.userData.id>0&&m.material.transparent!==true),false)[0];inspect(hit?.object.userData.id)}drag=start=null;canvas.style.cursor='grab'};
  canvas.onpointercancel=()=>{drag=start=null;canvas.style.cursor='grab'};
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(.48,Math.min(2.4,zoom*Math.exp(e.deltaY*.001)));schedule()},{passive:false});
  canvas.tabIndex=0;canvas.addEventListener('keydown',e=>{if(mode!=='inside'||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'].includes(e.key))return;e.preventDefault();const f=new T.Vector3(Math.sin(walkYaw),0,Math.cos(walkYaw)),r=new T.Vector3(Math.cos(walkYaw),0,-Math.sin(walkYaw));walkPos.addScaledVector(['ArrowUp','w'].includes(e.key)?f:['ArrowDown','s'].includes(e.key)?f:['ArrowLeft','a'].includes(e.key)?r:r,['ArrowDown','s','ArrowLeft','a'].includes(e.key)?-.12:.12);walkPos.x=Math.max(-W/2+.18,Math.min(W/2-.18,walkPos.x));walkPos.z=Math.max(-L/2+.18,Math.min(L/2-.18,walkPos.z));schedule()});
  observer=new ResizeObserver(schedule);observer.observe(stage);canvas.style.cursor='grab';
  message.hidden=true;status.textContent='V10.1 · '+(sourcePhoto?.photos.length||0)+' фото · '+(floorConflict?'Обнаружено расхождение контура пола и плоскости правой стены: '+Math.round(x1-floorX1)+' мм. Визуальный пол восстановлен по стенам; план и обмеры не изменены. ':'План и обмеры сохранены. ')+'Мебель, текстуры и неподтверждённые толщины — визуальная реконструкция. Разрез: вращение, колесо; изнутри: стрелки / WASD.';
  canvas.dataset.ready='true';setMode('cut');
  // Local export hook for future Blender/Cycles workflow; no upload or network.
  window.homeTwinV10Scene=()=>alive()?{scene:roomGroup,renderer,room,stats:{triangles:used,sofaTriangles,removedDuplicates,floorConflict}}:null;
 }catch(e){if(!alive())return;console.error('Home Twin V10',e);message.textContent='Не удалось открыть опытную сцену: '+e.message;status.textContent='Можно вернуться к исходному просмотру V9.'}
};
})();