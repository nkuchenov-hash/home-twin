/* Generic encrypted office update loader. No measurements or update key stored here. */
window.HomeOffice={
 async load(key,entry){
  const dec=new TextDecoder(),enc=new TextEncoder(),store='home-twin-office-v1:'+entry;
  const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
  const b64=a=>btoa(String.fromCharCode(...new Uint8Array(a)));
  const valid=d=>d?.version===1&&typeof d.revision==='string'&&[['plan',4],['door',5],['end',14],['side',5]].every(([k,n])=>Array.isArray(d[k])&&d[k].length===n&&d[k].every(x=>Number.isFinite(x)&&x>0))&&Math.abs(d.door[0]+d.door[1]+d.door[3]-d.plan[0])<.001&&Math.abs(d.end[0]+d.end[1]+d.end[2]-d.plan[1])<.001;
  let d=null,activated=false,error='';
  const token=new URLSearchParams(location.hash.slice(1)).get('office');
  if(token){try{const r=await fetch(new URL('office-update-v1.enc.json',location.href),{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);const p=await r.json();const k=await crypto.subtle.importKey('raw',bytes(token),'AES-GCM',false,['decrypt']);d=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(p.iv)},k,bytes(p.body))));if(!valid(d))throw Error('Размерная цепь не замкнута');const iv=crypto.getRandomValues(new Uint8Array(12));localStorage.setItem(store,JSON.stringify({iv:b64(iv),body:b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(d))))}));history.replaceState(null,'',location.pathname+location.search);activated=true;}catch(e){d=null;error='Обновление кабинета не установлено: '+e.message;}}
  if(!d){try{const p=JSON.parse(localStorage.getItem(store)||'null');if(p){const saved=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(p.iv)},key,bytes(p.body))));if(valid(saved))d=saved;}}catch(e){error=error||'Не удалось прочитать сохранённый обмер кабинета.';}}
  return {d,activated,error};
 },
 patch(html,state){
  if(!state.d)return html;
  const replace=(a,b)=>{if(!html.includes(a))throw Error('Несовместимая версия интерфейса');html=html.replace(a,b);};
  replace("const sections=[['plan'","const sections=[['office','Кабинет · обмеры','Актуальный рабочий чертёж',[]],['plan'");
  replace("const glyph={plan:","const glyph={office:'M3 3h18v18H3z M3 9h18 M15 9v12',plan:");
  replace("if(active==='three'){window.renderTwin3D(work);return;}","if(active==='office'){window.renderOfficeSheet(work);return;}if(active==='three'){window.renderTwin3D(work);return;}");
  replace("function showPlan(id){window.twinNavigate('plan');","function showPlan(id){if(Number(id)===4){window.twinNavigate('office');return;}window.twinNavigate('plan');");
  replace("function show3D(id){window.twinPendingRoom=id;","function show3D(id){if(Number(id)===4){window.officeInitialTab='axon';window.twinNavigate('office');return;}window.twinPendingRoom=id;");
  const src=new URL('office-sheet.js',location.href).href;
  const data=JSON.stringify(state.d).replace(/</g,'\\u003c');
  const boot='<script type="application/json" id="office-revision-data">'+data+'</script><script src="'+src+'"></script><script>window.installOfficeRevision('+JSON.stringify(state.activated)+');</script>';
  return html.replace('</body>',boot+'</body>');
 }
};