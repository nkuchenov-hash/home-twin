/* Generic Home Twin office drawing workspace. No private dimensions in this file. */
(()=>{'use strict';
const NS='http://www.w3.org/2000/svg',D=document;
const h=(tag,txt,cl)=>{const e=D.createElement(tag);if(txt!=null)e.textContent=txt;if(cl)e.className=cl;return e};
const b=(txt,fn)=>{const e=h('button',txt);e.type='button';e.onclick=fn;return e};
const n=v=>typeof v==='number'&&Number.isFinite(v);
const near=(a,b,t=.01)=>Math.abs(a-b)<t;
function validate(g){
 if(g?.schema!==1||g.room_id!==4||g.unit!=='mm'||!g.plan||!g.entrance||!g.end_window||!g.side_window||!g.pipes)throw Error('Неверная схема базы');
 const p=g.plan,e=g.entrance,w=g.end_window,s=g.side_window,r=g.pipes;
 const arr=(x,len)=>Array.isArray(x)&&x.length===len&&x.every(n);
 for(const x of [p.near_width_mm,p.far_width_mm,p.length_mm,p.nominal_ceiling_mm,e.inner_span_mm,e.trim_width_mm,e.archived_inner_face_height_mm,w.sill_length_mm,w.inner_wall_to_frame_mm,w.sill_projection_mm,w.frame_width_mm,w.wall_plane_niche_width_mm,w.archive_sill_z_mm,w.archive_head_z_mm,s.reveal_mm,s.clearance_from_end_mm,s.width_mm,s.archive_sill_z_mm,s.archive_head_z_mm,r.diameter_mm,r.clear_gap_mm,r.sill_gap_mm])if(!n(x)||x<=0||x>50000)throw Error('Недопустимый размер');
 for(const a of [e.inner_door_edges_plan_x_mm,e.outer_trim_edges_plan_x_mm,w.sill_edges_mm,w.side_overhang_mm,w.display_only_niche_edges_mm,w.display_only_frame_edges_mm,s.provisional_edges_plan_y_mm,r.axis_x_mm])if(!arr(a,2))throw Error('Неверная привязка');
 if(!Array.isArray(p.inner_contour_mm)||p.inner_contour_mm.length!==4||!p.inner_contour_mm.every(a=>arr(a,2)))throw Error('Контур');
 const contour=[[0,0],[p.near_width_mm,0],[p.far_width_mm,p.length_mm],[0,p.length_mm]];if(!p.inner_contour_mm.every((v,i)=>v.every((x,j)=>near(x,contour[i][j]))))throw Error('Контур не согласован с размерами');
 if(!near(e.inner_door_edges_plan_x_mm[0]-e.outer_trim_edges_plan_x_mm[0],e.trim_width_mm)||!near(e.outer_trim_edges_plan_x_mm[1]-e.inner_door_edges_plan_x_mm[1],e.trim_width_mm)||!near(w.display_only_niche_edges_mm[1]-w.display_only_niche_edges_mm[0],w.wall_plane_niche_width_mm)||!near(w.display_only_frame_edges_mm[1]-w.display_only_frame_edges_mm[0],w.frame_width_mm)||!near(r.axis_x_mm[0]-w.sill_edges_mm[1]-r.diameter_mm/2,r.sill_gap_mm)||!near(p.length_mm-s.provisional_edges_plan_y_mm[1],s.clearance_from_end_mm))throw Error('Привязки не согласованы');
 if(!near(e.inner_door_edges_plan_x_mm[1]-e.inner_door_edges_plan_x_mm[0],e.inner_span_mm)||!near(w.sill_edges_mm[1]-w.sill_edges_mm[0],w.sill_length_mm)||!near(w.inner_wall_to_frame_mm+w.sill_projection_mm,w.frame_to_front_edge_mm)||!near(r.axis_x_mm[1]-r.axis_x_mm[0],r.diameter_mm+r.clear_gap_mm)||!near(s.provisional_edges_plan_y_mm[1]-s.provisional_edges_plan_y_mm[0],s.width_mm))throw Error('Размерная цепь не замкнута');
 if(e.outer_trim_edges_plan_x_mm[0]<0||e.outer_trim_edges_plan_x_mm[1]>p.near_width_mm||w.sill_edges_mm[0]<0||w.sill_edges_mm[1]>p.far_width_mm||s.provisional_edges_plan_y_mm[0]<0||s.provisional_edges_plan_y_mm[1]>p.length_mm)throw Error('Элемент вне стены');
 return g;
}
window.homeTwinOfficeValidate=validate;
const css=h('style');css.textContent='.office-ui{max-width:1450px;margin:auto;padding:12px 0}.office-ui .office-bar{display:flex;flex-wrap:wrap;gap:7px;align-items:center;margin:10px 0}.office-ui .office-bar label{display:flex;align-items:center;gap:5px;font-size:13px}.office-ui .office-notice{background:#f7f3e7;padding:12px;border-radius:8px;font-size:13px}.office-ui .office-sheet{background:white;border:1px solid #d6ddd4;border-radius:10px;margin:12px 0;padding:12px;overflow:auto}.office-ui .office-sheet svg{display:block;width:100%;height:auto;max-height:70vh;min-height:240px}.office-ui .office-table{border-collapse:collapse;width:100%;font-size:13px}.office-ui .office-table td,.office-ui .office-table th{border-bottom:1px solid #e3e7e0;text-align:left;padding:7px}.office-ui .office-table td:nth-child(2){font-variant-numeric:tabular-nums;white-space:nowrap}.office-ui .office-tag{font-size:12px;font-weight:600}.office-ui .office-sheet p{color:#69786f;font-size:12px}.office-ui .office-legend{display:flex;gap:18px;flex-wrap:wrap;font-size:12px}.office-ui .office-bar button.active{background:#254b3b;color:white}@media print{body{display:block!important}body>*:not(#workspace){display:none!important}#workspace{display:block!important;margin:0!important;padding:0!important}.office-ui .office-bar{display:none!important}.office-ui .office-sheet{break-inside:avoid;page-break-after:always}.office-ui .office-sheet svg{max-height:85vh}}';D.head.append(css);
const COLORS={measured:'#175c46',archive:'#61788c',unknown:'#b26b27',ink:'#26352f',fill:'#f1f3ed',glass:'#c4dce6'};
let geometry=null,active='plan',dimensions=true,furniture=false,all=false,work=null;
const titles=[['plan','План'],['end','Торцевая стена'],['entrance','Дверная стена'],['side','Боковая стена'],['right','Правая стена'],['enddetail','Торцевое окно · узел'],['sidedetail','Боковое окно · узел'],['pipes','Трубы · узел'],['register','Ведомость'],['model','3D · рабочая геометрия']];
function chart(view,W,H){
 const svg=D.createElementNS(NS,'svg');svg.setAttribute('viewBox',view);svg.setAttribute('role','img');svg.setAttribute('aria-label','Чертёж кабинета');
 const el=(tag,a,txt)=>{const o=D.createElementNS(NS,tag);for(const [k,v] of Object.entries(a))o.setAttribute(k,String(v));if(txt!=null)o.textContent=txt;svg.append(o);return o};
 const line=(x,y,u,v,c=COLORS.ink,dash='')=>el('line',{x1:x,y1:y,x2:u,y2:v,stroke:c,'stroke-width':1.3,'vector-effect':'non-scaling-stroke',...(dash?{'stroke-dasharray':dash}:{})});
 const rect=(x,y,w,h,fill=COLORS.fill,c=COLORS.ink,dash='')=>el('rect',{x,y,width:w,height:h,fill,stroke:c,'stroke-width':1.1,'vector-effect':'non-scaling-stroke',...(dash?{'stroke-dasharray':dash}:{})});
 const poly=(a,fill='none',c=COLORS.ink,dash='')=>el('polygon',{points:a.map(p=>p.join(',')).join(' '),fill,stroke:c,'stroke-width':1.4,'vector-effect':'non-scaling-stroke',...(dash?{'stroke-dasharray':dash}:{})});
 const text=(x,y,t,c=COLORS.ink,anchor='middle',size=65)=>el('text',{x,y,fill:c,'font-size':size,'font-family':'system-ui,sans-serif','text-anchor':anchor,stroke:'white','stroke-width':size*.065,'paint-order':'stroke', 'stroke-linejoin':'round'},t);
 const circle=(x,y,r,fill,c=COLORS.ink)=>el('circle',{cx:x,cy:y,r,fill,stroke:c,'stroke-width':1.2,'vector-effect':'non-scaling-stroke'});
 function dim(a,b,offset,vertical=false,status='measured',label=null){if(!dimensions)return;const c=COLORS[status],x=a[0],y=a[1],u=b[0],v=b[1];const tick=30;if(vertical){const xx=x+offset;line(x,y,xx,y,c);line(u,v,xx,v,c);line(xx,y,xx,v,c);line(xx-tick,y-tick,xx+tick,y+tick,c);line(xx-tick,v-tick,xx+tick,v+tick,c);const t=text(xx-30,(y+v)/2,label??String(Math.round(Math.abs(v-y)*10)/10),c,'middle',65);t.setAttribute('transform','rotate(-90 '+(xx-30)+' '+((y+v)/2)+')')}else{const yy=y+offset;line(x,y,x,yy,c);line(u,v,u,yy,c);line(x,yy,u,yy,c);line(x-tick,yy+tick,x+tick,yy-tick,c);line(u-tick,yy+tick,u+tick,yy-tick,c);text((x+u)/2,yy-28,label??String(Math.round(Math.abs(u-x)*10)/10),c)}}
 return {svg,line,rect,poly,text,circle,dim};
}
function table(rows){const t=h('table',null,'office-table'),head=h('tr');for(const s of ['Параметр','мм / значение','Источник'])head.append(h('th',s));t.append(head);for(const [k,v,s] of rows){const tr=h('tr');tr.append(h('td',k),h('td',v==null?'Не измерено':String(v)),h('td',s));t.append(tr)}return t}
function measuredModel(g){
 const p=g.plan,e=g.entrance,w=g.end_window,s=g.side_window,r=g.pipes;
 const A=p.near_width_mm,B=p.far_width_mm,L=p.length_mm,H=p.finished_ceiling_mm??p.nominal_ceiling_mm;
 const card=h('div'),tools=h('div',null,'office-bar'),stage=D.createElementNS(NS,'svg');
 stage.setAttribute('viewBox','0 0 1000 680');stage.setAttribute('role','img');stage.setAttribute('aria-label','Интерактивная пространственная геометрия кабинета');stage.setAttribute('tabindex','0');stage.style.cssText='touch-action:none;cursor:grab;min-height:320px;background:#fafbf8;border-radius:9px';
 let az=-.86,el=.62,zoom=1,cut=true,drag=null;
 const faces=[],norm={near:[0,-1],far:[0,1],left:[-1,0],right:[1,0]};
 const add=(pts,color,side='',kind='wall')=>{if(pts.length<3||!pts.flat().every(Number.isFinite))throw Error('Некорректная геометрия 3D');faces.push({pts,color,side,kind})};
 const floor=p.inner_contour_mm.map(([x,y])=>[x,y,0]);add(floor,'#e1ddce','','floor');
 const wall=(side,from,to,lo,hi,color='#e6e9e3',kind='wall')=>{if(to<=from||hi<=lo)return;const xy=t=>side==='near'?[t,0]:side==='far'?[t,L]:side==='left'?[0,t]:[A+(B-A)*t/L,t];add([[...xy(from),lo],[...xy(to),lo],[...xy(to),hi],[...xy(from),hi]],color,side,kind)};
 const opening=(side,width,a,b,z0,z1)=>{wall(side,0,a,0,H);wall(side,b,width,0,H);wall(side,a,b,0,z0);wall(side,a,b,z1,H)};
 const da=e.inner_door_edges_plan_x_mm,dh=e.actual_height_mm??e.archived_inner_face_height_mm;
 opening('near',A,da[0],da[1],0,dh);wall('near',e.outer_trim_edges_plan_x_mm[0],da[0],0,dh,'#c7af94','trim');wall('near',da[1],e.outer_trim_edges_plan_x_mm[1],0,dh,'#c7af94','trim');
 const [na,nb]=w.display_only_niche_edges_mm,[fa,fb]=w.display_only_frame_edges_mm,z0=w.archive_sill_z_mm,z1=w.archive_head_z_mm,fy=L+w.inner_wall_to_frame_mm;
 opening('far',B,na,nb,z0,z1);
 add([[na,L,z0],[fa,fy,z0],[fa,fy,z1],[na,L,z1]],'#e0ddd4','far','conditional');
 add([[nb,L,z0],[fb,fy,z0],[fb,fy,z1],[nb,L,z1]],'#e0ddd4','far','conditional');
 add([[na,L,z1],[nb,L,z1],[fb,fy,z1],[fa,fy,z1]],'#e0ddd4','far','conditional');
 add([[fa,fy,z0],[fb,fy,z0],[fb,fy,z1],[fa,fy,z1]],'#b9d9e7','far','glass');
 add([[w.sill_edges_mm[0],L-w.sill_projection_mm,z0],[w.sill_edges_mm[1],L-w.sill_projection_mm,z0],[w.sill_edges_mm[1],fy,z0],[w.sill_edges_mm[0],fy,z0]],'#f8faf6','far','conditional');
 const [sa,sb]=s.provisional_edges_plan_y_mm,sz0=s.archive_sill_z_mm,sz1=s.archive_head_z_mm,sx=-s.reveal_mm;
 opening('left',L,sa,sb,sz0,sz1);
 add([[0,sa,sz0],[sx,sa,sz0],[sx,sa,sz1],[0,sa,sz1]],'#e0ddd4','left','conditional');
 add([[0,sb,sz0],[sx,sb,sz0],[sx,sb,sz1],[0,sb,sz1]],'#e0ddd4','left','conditional');
 add([[0,sa,sz1],[0,sb,sz1],[sx,sb,sz1],[sx,sa,sz1]],'#e0ddd4','left','conditional');
 add([[sx,sa,sz0],[sx,sb,sz0],[sx,sb,sz1],[sx,sa,sz1]],'#b9d9e7','left','glass');
 wall('right',0,L,0,H);
 // Never invent a pipe axis depth, vertical run, wall thickness or furniture size.
 function draw(){
  stage.replaceChildren();const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
  const project=([x,y,z])=>{x-=A/2;y-=L/2;z-=H/2;const d=x*ca+y*sa;return [-x*sa+y*ca,d*se-z*ce,d*ce+z*se]};
  const allPoints=faces.flatMap(f=>f.pts.map(project)),xs=allPoints.map(v=>v[0]),ys=allPoints.map(v=>v[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const scale=Math.min(860/(maxX-minX||1),560/(maxY-minY||1))*zoom,cx=(minX+maxX)/2,cy=(minY+maxY)/2;
  const visible=faces.filter(f=>!cut||!norm[f.side]||norm[f.side][0]*ca+norm[f.side][1]*sa<=.05).map(f=>({...f,q:f.pts.map(project)})).sort((a,b)=>a.q.reduce((t,v)=>t+v[2],0)/a.q.length-b.q.reduce((t,v)=>t+v[2],0)/b.q.length);
  for(const f of visible){const poly=D.createElementNS(NS,'polygon');poly.setAttribute('points',f.q.map(q=>[500+(q[0]-cx)*scale,340+(q[1]-cy)*scale].join(',')).join(' '));poly.setAttribute('fill',f.color);poly.setAttribute('stroke',f.kind==='glass'?'#61788c':f.kind==='conditional'?'#b26b27':'#53665b');poly.setAttribute('stroke-width',f.kind==='floor'?'1.8':'1.2');poly.setAttribute('stroke-linejoin','round');if(f.kind==='conditional'||f.kind==='glass')poly.setAttribute('stroke-dasharray','5 3');stage.append(poly)}
  if(dimensions){const label=D.createElementNS(NS,'text');label.setAttribute('x','20');label.setAttribute('y','32');label.setAttribute('fill','#175c46');label.setAttribute('font-size','17');label.textContent='У входа '+A+' · у окна '+B+' · длина '+L+' (SKP) · мм';stage.append(label)}
 }
 const reset=()=>{az=-.86;el=.62;zoom=1;cut=true;cutbox.checked=true;draw()};
 const cutbox=h('input');cutbox.type='checkbox';cutbox.checked=true;cutbox.onchange=()=>{cut=cutbox.checked;draw()};const label=h('label');label.append(cutbox,D.createTextNode('Разрез · скрывать ближние стены'));
 tools.append(b('Исходный ракурс',reset),b('Сверху',()=>{el=Math.PI/2-.001;draw()}),b('↶',()=>{az-=Math.PI/4;draw()}),b('↷',()=>{az+=Math.PI/4;draw()}),b('−',()=>{zoom=Math.max(.6,zoom/1.2);draw()}),b('+',()=>{zoom=Math.min(2.5,zoom*1.2);draw()}),label);
 stage.addEventListener('pointerdown',ev=>{drag=[ev.clientX,ev.clientY];stage.setPointerCapture?.(ev.pointerId);stage.style.cursor='grabbing'});
 stage.addEventListener('pointermove',ev=>{if(!drag)return;az+=(ev.clientX-drag[0])*.009;el=Math.max(.05,Math.min(Math.PI/2-.001,el+(ev.clientY-drag[1])*.007));drag=[ev.clientX,ev.clientY];draw()});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(name,()=>{drag=null;stage.style.cursor='grab'});
 stage.addEventListener('wheel',ev=>{ev.preventDefault();zoom=Math.max(.6,Math.min(2.5,zoom*Math.exp(-ev.deltaY*.001)));draw()},{passive:false});
 stage.addEventListener('keydown',ev=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(ev.key))return;ev.preventDefault();if(ev.key==='ArrowLeft')az-=.15;if(ev.key==='ArrowRight')az+=.15;if(ev.key==='ArrowUp')el=Math.min(Math.PI/2-.001,el+.1);if(ev.key==='ArrowDown')el=Math.max(.05,el-.1);draw()});
 card.append(tools,stage,h('p','Пространственная модель из той же базы, что и 2D-листы. Вращение мышью или пальцем, масштаб колесом. Высоты и длина — архив / номинал; толщины стен не заданы. Трубы без глубины и высоты, мебель без точных обмеров намеренно не смоделированы. Это рабочая геометрия, не фотореалистичный SketchUp.'));
 draw();return card;
}
function sheet(id,g){const p=g.plan,e=g.entrance,w=g.end_window,s=g.side_window,r=g.pipes,H=p.nominal_ceiling_mm,L=p.length_mm,A=p.near_width_mm,B=p.far_width_mm,ew=w.display_only_niche_edges_mm,fw=w.display_only_frame_edges_mm,sy=s.provisional_edges_plan_y_mm;
 const card=h('article',null,'office-sheet');card.append(h('h3',titles.find(t=>t[0]===id)[1]));let c;
 if(id==='model'){card.append(measuredModel(g));return card;}
 const W='Обмер',S='SKP / архив',U='Не измерено',P='Расчёт / условно';
 const add=(rows,notice)=>{if(c)card.append(c.svg);if(rows?.length)card.append(table(rows));if(notice)card.append(h('p',notice));return card};
 const frame=(C,a,b,lo,hi,n)=>{C.rect(a,H-hi,b-a,hi-lo,COLORS.glass,COLORS.archive,'5 3');for(let i=1;i<n;i++)C.line(a+(b-a)*i/n,H-hi,a+(b-a)*i/n,H-lo,COLORS.archive,'5 3')};
 if(id==='plan'){
  c=chart('-1050 -1100 '+(Math.max(A,B)+2100)+' '+(L+2000));
  const xy=g.plan.inner_contour_mm.map(([x,y])=>[x,L-y]);c.poly(xy,'#fbfcf8');
  // Interior lines only; never imply unknown outside wall thickness.
  c.line(0,L,e.outer_trim_edges_plan_x_mm[0],L);c.line(e.outer_trim_edges_plan_x_mm[1],L,A,L);
  c.rect(e.outer_trim_edges_plan_x_mm[0],L-35,e.outer_trim_edges_plan_x_mm[1]-e.outer_trim_edges_plan_x_mm[0],35,'#c9b29a',COLORS.measured);
  c.line(...[e.inner_door_edges_plan_x_mm[0],L,e.inner_door_edges_plan_x_mm[1],L],COLORS.measured);
  c.rect(w.sill_edges_mm[0],0,w.sill_length_mm,w.sill_projection_mm,'#e1e9e9',COLORS.measured);
  c.poly([[ew[0],0],[fw[0],-w.inner_wall_to_frame_mm],[fw[1],-w.inner_wall_to_frame_mm],[ew[1],0]],COLORS.glass,COLORS.unknown,'5 3');
  c.rect(-s.reveal_mm,L-sy[1],s.reveal_mm,sy[1]-sy[0],COLORS.glass,COLORS.archive,'5 3');
  if(n(r.axis_y_mm))for(const x of r.axis_x_mm)c.circle(x,L-r.axis_y_mm,r.diameter_mm/2,'#bfc4c1',COLORS.unknown);
  c.text(B/2,L*.48,'Кабинет',COLORS.ink,'middle',110);c.text(B/2,L*.48+150,'Рабочий контур · ≈'+p.area_m2.toFixed(2)+' м²',COLORS.unknown,'middle',70);
  c.dim([0,0],[B,0],-700);c.dim([0,L],[A,L],550);c.dim([0,0],[0,L],-650,true,'archive');c.dim([0,L-sy[1]],[0,L-sy[0]],-380,true,'archive');
  c.dim([w.sill_edges_mm[0],0],[w.sill_edges_mm[1],0],-430);
  if(furniture&&window.twinGeometry?.data?.photo_layer){const raw=window.twinGeometry.data;const a=raw.engineering.room_geometry['4'].bounds;for(const o of raw.photo_layer.objects.filter(o=>o.room===4)){const [lo,hi]=o.preview_bounds;if(o.id===1009)continue;const x=lo[0]-a[0],y=L-(hi[1]-a[1]);c.rect(x,y,hi[0]-lo[0],hi[1]-lo[1],'#dedbd0',COLORS.unknown,'5 4');c.text(x+(hi[0]-lo[0])/2,y+80,o.name.split(' ').slice(0,2).join(' '),COLORS.unknown,'middle',55)}}
  return add([['Дверная стена',A,W],['Торцевая стена',B,W],['Длина',L,S],['Площадь',p.area_m2.toFixed(3)+' м²',P]],'Контур условно совмещён по левой стене. Толщины стен, точная прямоугольность и осевой отступ труб не установлены; трубы показаны только на отдельном узле.');
 }
 if(['end','entrance','side','right'].includes(id)){
  const width=id==='end'?B:id==='entrance'?A:L;
  c=chart('-760 -850 '+(width+1520)+' '+(H+1640));c.rect(0,0,width,H);c.dim([0,H],[width,H],520,false,id==='side'||id==='right'?'archive':'measured');c.dim([0,0],[0,H],-480,true,'archive','≈ '+H);
  if(id==='end'){
   frame(c,fw[0],fw[1],w.archive_sill_z_mm,w.archive_head_z_mm,3);
   c.rect(w.sill_edges_mm[0],H-w.archive_sill_z_mm-15,w.sill_length_mm,30,'white',COLORS.measured);
   if(Array.isArray(r.z_extent_mm)&&r.z_extent_mm.length===2)for(const x of r.axis_x_mm)c.rect(x-r.diameter_mm/2,H-r.z_extent_mm[1],r.diameter_mm,r.z_extent_mm[1]-r.z_extent_mm[0],'#bfc4c1',COLORS.unknown,'4 3');
   c.dim([0,H],[w.sill_edges_mm[0],H],260);c.dim([w.sill_edges_mm[0],H],[w.sill_edges_mm[1],H],260);c.dim([w.sill_edges_mm[1],H],[B,H],260);c.dim([fw[0],0],[fw[1],0],-240,false,'measured',String(w.frame_width_mm));c.dim([B,H-w.archive_sill_z_mm],[B,H],400,true,'archive','≈ '+w.archive_sill_z_mm);
   return add([['Оконный блок',w.frame_width_mm,W],['Ниша у стены',w.wall_plane_niche_width_mm,W],['Подоконник',w.sill_length_mm,W],['Глубина откоса',w.inner_wall_to_frame_mm,W],['Высота подоконника',w.archive_sill_z_mm,S],['Верх проёма',w.archive_head_z_mm,S],['Радиатор / точная высота труб',null,U]],'Высоты, вертикальные деления блока и положения по центру ниши показаны условно. Трубы: горизонтальные привязки по обмерам при трактовке просветов между краями.');
  }
  if(id==='entrance'){
   const inner=e.inner_door_edges_plan_x_mm.map(x=>A-x).reverse(),outer=e.outer_trim_edges_plan_x_mm.map(x=>A-x).reverse(),dh=e.actual_height_mm||e.archived_inner_face_height_mm;
   c.rect(outer[0],H-dh-e.trim_width_mm,outer[1]-outer[0],dh+e.trim_width_mm,'#c7af94',COLORS.measured);c.rect(inner[0],H-dh,inner[1]-inner[0],dh,'#e2d3bd',COLORS.archive,'5 3');
   for(const [a,b] of [[0,inner[0]],[inner[0],inner[1]],[inner[1],A]])c.dim([a,0],[b,0],-220);
   c.dim([outer[0],H],[inner[0],H],210,false,'measured',String(e.trim_width_mm));c.dim([inner[1],H],[outer[1],H],210,false,'measured',String(e.trim_width_mm));c.dim([A,H-dh],[A,H],350,true,'archive','≈ '+Math.round(dh));
   return add([['Малый простенок без наличника',outer[0],W],['Между внутренними краями наличников',e.inner_span_mm,W],['Наличник',e.trim_width_mm,W],['Большой простенок без наличника',A-outer[1],W],['Высота двери',e.actual_height_mm,U]],'Вид из кабинета на выход: дверь слева. Высота условная из SKP; направление открывания неизвестно.');
  }
  if(id==='side'){
   // View from inside toward left wall: entrance at left, end window wall at right.
   frame(c,sy[0],sy[1],s.archive_sill_z_mm,s.archive_head_z_mm,2);c.dim([0,H],[sy[0],H],230,false,'archive');c.dim([sy[0],H],[sy[1],H],230,false,'archive');c.dim([sy[1],H],[L,H],230,false,'measured','≈ '+s.clearance_from_end_mm);
   return add([['От окна до торцевого угла',s.clearance_from_end_mm,'Приблизительный обмер'],['Ширина проёма',s.width_mm,S],['Глубина откоса',s.reveal_mm,W],['Подоконник',null,U],['Высоты проёма',null,U]],'Вид из комнаты на левую стену: торец справа. Вертикальные размеры окна и ширина проёма архивные.');
  }
  if(furniture&&window.twinGeometry?.data?.photo_layer){const raw=window.twinGeometry.data,a=raw.engineering.room_geometry['4'].bounds;for(const o of raw.photo_layer.objects.filter(o=>o.id===1008||o.id===1009)){const [lo,hi]=o.preview_bounds;const x=L-(hi[1]-a[1]);c.rect(x,H-hi[2],hi[1]-lo[1],hi[2]-lo[2],'#ddd9d2',COLORS.unknown,'5 3');c.text(x+(hi[1]-lo[1])/2,H-hi[2]+100,o.name,COLORS.unknown,'middle',65)}}
  c.text(L/2,H/2,'Привязки мебели и розеток не подтверждены',COLORS.unknown,'middle',85);return add([['Длина',L,S],['Высота',H,'Номинал'],['Толщина перегородки',null,U]],'Вид на правую стену. Торцевая стена слева, дверь справа.');
 }
 if(id==='enddetail'){
  const depth=w.inner_wall_to_frame_mm,proj=w.sill_projection_mm,sl=w.sill_length_mm,over=w.side_overhang_mm,mid=sl/2,nn=w.wall_plane_niche_width_mm,ff=w.frame_width_mm;
  c=chart('-550 -550 '+(sl+1100)+' '+(depth+proj+1050));const na=mid-nn/2,nb=mid+nn/2,fa=mid-ff/2,fb=mid+ff/2;
  c.poly([[na,0],[fa,-depth],[fb,-depth],[nb,0]],'#eef4f7',COLORS.unknown,'5 3');c.rect(fa,-depth,ff,32,COLORS.glass,COLORS.measured);c.rect(0,0,sl,proj,'#fff',COLORS.measured);c.line(-430,0,na,0);c.line(nb,0,sl+430,0);
  c.line(0,0,0,proj,COLORS.measured);c.line(sl,0,sl,proj,COLORS.unknown);c.dim([0,proj],[sl,proj],250);c.dim([na,0],[nb,0],135,false,'measured',String(nn));c.dim([fa,-depth],[fb,-depth],-120,false,'measured',String(ff));c.dim([sl,-depth],[sl,0],330,true,'measured',String(depth));c.dim([sl,0],[sl,proj],330,true,'measured',String(proj));
  return add([['Ниша у стены',nn,W],['Оконный блок',ff,W],['Левый выступ / заглушка',over[0]+' / есть',W],['Правый выступ / заглушка',over[1]+' / нет',W],['Передний край',sl,W],['От рамы до края',w.frame_to_front_edge_mm,P],['Ширина ниши у рамы',null,U],['Полная толщина стены',null,U]],'Узел сверху. Сужение подтверждено, точный наклон каждого откоса и положение блока по ширине неизвестны. 4,5 мм между двумя методами обмера не используются для выдумывания геометрии.');
 }
 if(id==='sidedetail'){
  c=chart('-600 -650 '+(s.width_mm+1200)+' '+(s.reveal_mm+1300));c.rect(0,-s.reveal_mm,s.width_mm,32,COLORS.glass,COLORS.archive,'5 3');c.line(0,0,0,-s.reveal_mm,COLORS.archive,'5 3');c.line(s.width_mm,0,s.width_mm,-s.reveal_mm,COLORS.archive,'5 3');c.line(-450,0,0,0);c.line(s.width_mm,0,s.width_mm+450,0);c.dim([s.width_mm,-s.reveal_mm],[s.width_mm,0],320,true,'measured');c.dim([0,0],[s.width_mm,0],250,false,'archive');return add([['Глубина до рамы',s.reveal_mm,W],['Ширина',s.width_mm,S],['Длина / выступ подоконника',null,U],['Толщина стены',null,U]],'Подоконник не нарисован: его фактическая геометрия неизвестна.');
 }
 if(id==='pipes'){
  const a=w.sill_edges_mm[1],span=B-a,rr=r.diameter_mm/2,x=r.axis_x_mm.map(v=>v-a);
  c=chart('-50 -85 '+(span+100)+' 205');c.line(0,0,0,60);c.line(span,0,span,60);for(const q of x)c.circle(q,30,rr,'#bbc3c0',COLORS.unknown);if(dimensions){for(const [a,b,v] of [[0,x[0]-rr,r.sill_gap_mm],[x[0]-rr,x[0]+rr,r.diameter_mm],[x[0]+rr,x[1]-rr,r.clear_gap_mm],[x[1]-rr,x[1]+rr,r.diameter_mm],[x[1]+rr,span,span-x[1]-rr]]){c.line(a,70,b,70,COLORS.measured);c.line(a,64,a,76,COLORS.measured);c.line(b,64,b,76,COLORS.measured);c.text((a+b)/2,87,Math.round(v*10)/10,COLORS.measured,'middle',11)}}c.text(0,-10,'Край подоконника',COLORS.ink,'start',12);c.text(span,-10,'Угол',COLORS.ink,'end',12);
  return add([['Диаметр',r.diameter_mm,W],['Между трубами',r.clear_gap_mm,W],['Между осями',r.diameter_mm+r.clear_gap_mm,P],['До угла',span-x[1]-rr,P],['Отступ осей от стены',null,U]],'Сечение условное по глубине: оси по горизонтальной цепочке, диаметры приняты одинаковыми.');
 }
 return add([['Ширина у входа',A,W],['Ширина у окна',B,W],['Длина',L,S],['Потолок',H,'Номинал'],['Ниша торца',w.wall_plane_niche_width_mm,W],['Блок торца',w.frame_width_mm,W],['Подоконник',w.sill_length_mm,W],['Откос торца',w.inner_wall_to_frame_mm,W],['Откос сбоку',s.reveal_mm,W],['Дверь',e.inner_span_mm,W],['Толщина внешних стен',null,U],['Габариты мебели',null,U]],'Архив не заменён выдуманными значениями. Источник рабочей геометрии: '+g.revision+'.');
}
function render(){
 if(!work)return;work.replaceChildren();const root=h('div',null,'office-ui');root.append(h('h2','Кабинет'));work.append(root);
 const bar=h('div',null,'office-bar');root.append(bar);if(work.id==='workspace'){const select=h('select');select.setAttribute('aria-label','Помещение');for(const opt of D.getElementById('roomfocus').options){const o=h('option',opt.textContent);o.value=opt.value;select.append(o)}select.value='4';select.onchange=()=>{window.twinPendingRoom=select.value||null;window.twinNavigate('three')};bar.append(select,b('План кабинета',()=>window.homeTwinOpenOffice('plan')))}else{bar.append(b('3D-модель',()=>window.homeTwinOpenOffice('model')))}
 if(!geometry){root.append(h('p','Актуальная зашифрованная база не загрузилась. Перезагрузите страницу.'));return}
 const source=h('details');source.append(h('summary','Источники размеров'),h('p','Обмеры имеют приоритет. Синим обозначен SKP, охрой — условные или неизвестные параметры. Ревизия: '+geometry.revision));root.append(source);
 for(const [id,title] of titles.filter(t=>work.id==='workspace'?t[0]==='model':t[0]!=='model')){const el=b(title,()=>{active=id;all=false;render()});el.classList.toggle('active',!all&&active===id);bar.append(el)}
 const toggle=(label,val,cb)=>{const l=h('label'),i=h('input');i.type='checkbox';i.checked=val;i.onchange=()=>{cb(i.checked);render()};l.append(i,D.createTextNode(label));return l};
 bar.append(toggle('Размеры',dimensions,x=>dimensions=x));if(work.id!=='workspace')bar.append(toggle('Мебель ≈',furniture,x=>furniture=x),toggle('Все листы',all,x=>all=x),b('Печать',()=>{all=true;render();setTimeout(()=>window.print(),100)}));
 const legend=h('div',null,'office-legend');for(const [k,t] of [['measured','Обмер'],['archive','Архив / номинал'],['unknown','Условно / неизвестно']]){const e=h('span','● '+t);e.style.color=COLORS[k];legend.append(e)}root.append(legend);
 for(const id of all?titles.filter(t=>t[0]!=='model').map(t=>t[0]):[active])root.append(sheet(id,geometry));
}
function install(initial){
 if(window.homeTwinOfficeInstalled)return;
 geometry=validate(initial);const nav=D.getElementById('nav'),panel=D.getElementById('workspace'),focus=D.getElementById('roomfocus'),main=D.querySelector('main');
 if(!nav||!panel||!focus||!main||!window.twinNavigate)throw Error('Home Twin navigation unavailable');
 const section=main.querySelector('section'),mount=h('div');mount.id='room-drawing';mount.hidden=true;section.append(mount);
 const integrationStyle=h('style');integrationStyle.textContent='main.room-drawing-active{grid-template-columns:minmax(0,1fr)!important}main.room-drawing-active>aside,main.room-drawing-active>section>:not(.tools):not(#room-drawing){display:none!important}main.room-drawing-active .tools>:not(#roomfocus):not(#reset){display:none!important}#room-drawing[hidden]{display:none!important}#room-drawing .office-ui{padding:0}#workspace.room-model-active{overflow:auto;display:block!important}#workspace.room-model-active[hidden]{display:none!important}@media print{body:has(main.room-drawing-active:not([hidden]))>main{display:block!important;grid-column:auto!important}body:has(main.room-drawing-active:not([hidden]))>#workspace{display:none!important}main.room-drawing-active>section{padding:0}main.room-drawing-active .tools{display:none!important}}';D.head.append(integrationStyle);
 const oldFocus=focus.onchange;
 focus.onchange=function(ev){
  const isOffice=focus.value==='4';
  main.classList.toggle('room-drawing-active',isOffice);mount.hidden=!isOffice;
  if(isOffice){work=mount;active=window.officeInitialTab||'plan';window.officeInitialTab=null;all=false;render();return}
  mount.replaceChildren();if(typeof oldFocus==='function')oldFocus.call(focus,ev);
 };
 const original3D=window.renderTwin3D;
 window.renderTwin3D=function(target){
  if(Number(window.twinPendingRoom)===4){
   window.twinPendingRoom=null;target.classList.add('room-model-active');work=target;active='model';all=false;render();return;
  }
  target.classList.remove('room-model-active');return original3D(target);
 };
 const open=(tab='plan')=>{
  if(tab==='model'){window.twinPendingRoom=4;window.twinNavigate('three');return}
  window.twinNavigate('plan');focus.value='4';window.officeInitialTab=tab;focus.onchange();
 };
 window.homeTwinOpenOffice=open;
 // Existing room passport and 3D navigation use the same selectors.
 const orig=window.renderTwinMeasurements;if(typeof orig==='function')window.renderTwinMeasurements=target=>{orig(target);const c=h('article',null,'record');c.append(h('h3','Кабинет'),h('p','Актуальная база обмеров'),b('План и развёртки',()=>open()),b('3D-модель',()=>open('model')));target.prepend(c)};
 const tag=D.querySelector('header .pill');if(tag)tag.textContent='Рабочая модель';
 window.homeTwinOfficeInstalled=true;
}
window.homeTwinInstallOffice=install;
})();