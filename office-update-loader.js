/* Home Twin V13. Loads authenticated geometry with the existing unlock key. No private values or credentials. */
window.HomeOffice={
 async load(key,entry){
  try{
   const r=await fetch(new URL('office-v2.enc.json',location.href),{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);
   const p=await r.json();if(p.version!==2||typeof p.iv!=='string'||typeof p.body!=='string'||p.body.length>200000)throw Error('Неверный формат ревизии');
   const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
   const d=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(p.iv)},key,bytes(p.body))));
   if(d.schema!==1||d.room_id!==4||d.unit!=='mm'||!d.plan||!d.entrance||!d.end_window||!d.side_window||!d.pipes)throw Error('Неверная схема базы');
   return {d,activated:true,error:''};
  }catch(e){return {d:null,activated:false,error:'Актуальная база кабинета не подключена: '+e.message};}
 },
 patch(html,state){
  if(!state.d)return html;
  const replace=(a,b)=>{if(!html.includes(a))throw Error('Несовместимая версия интерфейса: '+a.slice(0,40));html=html.replace(a,b);};
  replace("const sections=[['plan'","const sections=[['office','Кабинет · обмеры','Рабочая геометрия кабинета',[]],['plan'");
  replace("const glyph={plan:","const glyph={office:'M3 3h18v18H3z M7 3v18 M3 9h18',plan:");
  replace("function renderPage(){work.replaceChildren();","function renderPage(){work.replaceChildren();if(active==='office'){window.renderOfficeWorkspace(work);return;}");
  replace("function showPlan(id){window.twinNavigate('plan');","function showPlan(id){if(Number(id)===4){window.officeInitialTab='plan';window.twinNavigate('office');return;}window.twinNavigate('plan');");
  replace("function show3D(id){window.twinPendingRoom=id;","function show3D(id){if(Number(id)===4){window.officeInitialTab='model';window.twinNavigate('office');return;}window.twinPendingRoom=id;");
  html=html.replace("['plan','План квартиры','План и развёртки стен'","['plan','План квартиры · архив','Исходный план SketchUp; актуальные обмеры кабинета в отдельном разделе'");
  html=html.replace("['three','3D-модель',","['three','3D квартиры · архив',");
  const src=new URL('office-workspace.js?v=13.1',location.href).href;
  const data=JSON.stringify(state.d).replace(/</g,'\\u003c');
  const boot='<script type="application/json" id="office-working-data">'+data+'</script><script src="'+src+'"></script><script>window.homeTwinInstallOffice(JSON.parse(document.getElementById("office-working-data").textContent));</script>';
  const i=html.lastIndexOf('</body>');if(i<0)throw Error('Некорректный HTML');return html.slice(0,i)+boot+html.slice(i);
 }
};