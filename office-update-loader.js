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
  // Keep the existing navigation and section names. A room is a selection, not a page.
  replace("roomsel.onchange=()=>{const r=", "roomsel.onchange=()=>{if(roomsel.value==='4'&&window.homeTwinOpenOffice){window.homeTwinOpenOffice('model');return;}const r=");
  replace("text(svg,x,14500-y,r.name,{'font-size':r.id===5?200:225,'font-weight':600,fill:'#354857','text-anchor':'middle','pointer-events':'none',stroke:'#fff','stroke-width':40,'paint-order':'stroke'});","const label=text(svg,x,14500-y,r.name,{'font-size':r.id===5?200:225,'font-weight':600,fill:'#354857','text-anchor':'middle','pointer-events':'auto',stroke:'#fff','stroke-width':40,'paint-order':'stroke',tabindex:'0',role:'button','aria-label':'Открыть помещение: '+r.name});label.style.cursor='pointer';const openRoom=()=>{if(measuring)return;$('roomfocus').value=String(r.id);$('roomfocus').onchange()};label.addEventListener('click',openRoom);label.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();openRoom()}});");
  const src=new URL('office-workspace.js?v=13.2',location.href).href;
  const data=JSON.stringify(state.d).replace(/</g,'\\u003c');
  const boot='<script type="application/json" id="office-working-data">'+data+'</script><script src="'+src+'"></script><script>window.homeTwinInstallOffice(JSON.parse(document.getElementById("office-working-data").textContent));</script>';
  const i=html.lastIndexOf('</body>');if(i<0)throw Error('Некорректный HTML');return html.slice(0,i)+boot+html.slice(i);
 }
};