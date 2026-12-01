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
 if(!near(e.inner_door_edges_plan_x_mm[1]-e.inner_door_edges_plan_x_mm[0],e.inner_span_mm)||!near(w.sill_edges_mm[1]-w.sill_edges_mm[0],w.sill_length_mm)||!near(w.inner_wall_to_frame_mm+w.sill_projection_mm,w.frame_to_front_edge_mm)||!near(r.axis_x_mm[1]-r.axis_x_mm[0],r.diameter_mm+r.clear_gap_mm)||!near(s.provisional_edges_plan_y_mm[1]-s.provisional_edges_plan_y_mm[0],s.width_mm))throw Error('Размерная цепь не замкнута');
 if(e.outer_trim_edges_plan_x_mm[0]<0||e.outer_trim_edges_plan_x_mm[1]>p.near_width_mm||w.sill_edges_mm[0]<0||w.sill_edges_mm[1]>p.far_width_mm||s.provisional_edges_plan_y_mm[0]<0||s.provisional_edges_plan_y_mm[1]>p.length_mm)throw Error('Элемент вне стены');
 return g;
}
window.homeTwinOfficeValidate=validate;
const css=h('style');css.textContent='.office-ui{max-width:1450px;margin:auto;padding:12px 0}.office-ui .office-bar{display:flex;flex-wrap:wrap;gap:7px;align-items:center;margin:10px 0}.office-ui .office-bar label{display:flex;align-items:center;gap:5px;font-size:13px}.office-ui .office-notice{background:#f7f3e7;padding:12px;border-radius:8px;font-size:13px}.office-ui .office-sheet{background:white;border:1px solid #d6ddd4;border-radius:10px;margin:12px 0;padding:12px;overflow:auto}.office-ui .office-sheet svg{display:block;width:100%;height:auto;max-height:70vh;min-height:240px}.office-ui .office-table{border-collapse:collapse;width:100%;font-size:13px}.office-ui .office-table td,.office-ui .office-table th{border-bottom:1px solid #e3e7e0;text-align:left;padding:7px}.office-ui .office-table td:nth-child(2){font-variant-numeric:tabular-nums;white-space:nowrap}.office-ui .office-tag{font-size:12px;font-weight:600}.office-ui .office-sheet p{color:#69786f;font-size:12px}.office-ui .office-legend{display:flex;gap:18px;flex-wrap:wrap;font-size:12px}.office-ui .office-bar button.active{background:#254b3b;color:white}@media print{body{display:block!important}body>*:not(#workspace){display:none!important}#workspace{display:block!important;margin:0!important;padding:0!important}.office-ui .office-bar{display:none!important}.office-ui .office-sheet{break-inside:avoid;page-break-after:always}.office-ui .office-sheet svg{max-height:85vh}}';D.head.append(css);
const COLORS={measured:'#175c46',archive:'#61788c',unknown:'#b26b27',ink:'#26352f',fill:'#f1f3ed',glass:'#c4dce6'};
let geometry=null,active='plan',dimensions=true,furniture=false,all=false,work=null;
const titles=[['plan','План'],['end','Торцевая стена'],['entrance','Дверная стена'],['side','Боковая стена'],['right','Правая стена'],['enddetail','Торцевое окно · узел'],['sidedetail','Боковое окно · узел'],['pipes','Трубы · узел'],['register','Ведомость']];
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
function sheet(id,g){const p=g.plan,e=g.entrance,w=g.end_window,s=g.side_window,r=g.pipes,H=p.nominal_ceiling_mm,L=p.length_mm,A=p.near_width_mm,B=p.far_width_mm,ew=w.display_only_niche_edges_mm,fw=w.display_only_frame_edges_mm,sy=s.provisional_edges_plan_y_mm;
 const card=h('article',null,'office-sheet');card.append(h('h3',titles.find(t=>t[0]===id)[1]));let c;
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
  for(const x of r.axis_x_mm)c.circle(x,-100,r.diameter_mm/2,'#bfc4c1',COLORS.unknown);
  c.text(B/2,L*.48,'Кабинет',COLORS.ink,'middle',110);c.text(B/2,L*.48+150,'Рабочий контур · ≈'+p.area_m2.toFixed(2)+' м²',COLORS.unknown,'middle',70);
  c.dim([0,0],[B,0],-700);c.dim([0,L],[A,L],550);c.dim([0,0],[0,L],-650,true,'archive');c.dim([0,L-sy[1]],[0,L-sy[0]],-380,true,'archive');
  c.dim([w.sill_edges_mm[0],0],[w.sill_edges_mm[1],0],-430);
  if(furniture&&window.twinGeometry?.data?.photo_layer){const raw=window.twinGeometry.data;const a=raw.engineering.room_geometry['4'].bounds;for(const o of raw.photo_layer.objects.filter(o=>o.room===4)){const [lo,hi]=o.preview_bounds;if(o.id===1009)continue;const x=lo[0]-a[0],y=L-(hi[1]-a[1]);c.rect(x,y,hi[0]-lo[0],hi[1]-lo[1],'#dedbd0',COLORS.unknown,'5 4');c.text(x+(hi[0]-lo[0])/2,y+80,o.name.split(' ').slice(0,2).join(' '),COLORS.unknown,'middle',55)}}
  return add([['Дверная стена',A,W],['Торцевая стена',B,W],['Длина',L,S],['Площадь',p.area_m2.toFixed(3)+' м²',P]],'Контур условно совмещён по левой стене. Толщины стен, точная прямоугольность и осевой отступ труб не установлены; трубы на плане условны.');
 }
 if(['end','entrance','side','right'].includes(id)){
  const width=id==='end'?B:id==='entrance'?A:L;
  c=chart('-760 -850 '+(width+1520)+' '+(H+1640));c.rect(0,0,width,H);c.dim([0,H],[width,H],520,false,id==='side'||id==='right'?'archive':'measured');c.dim([0,0],[0,H],-480,true,'archive','≈ '+H);
  if(id==='end'){
   frame(c,fw[0],fw[1],w.archive_sill_z_mm,w.archive_head_z_mm,3);
   c.rect(w.sill_edges_mm[0],H-w.archive_sill_z_mm-15,w.sill_length_mm,30,'white',COLORS.measured);
   for(const x of r.axis_x_mm)c.rect(x-r.diameter_mm/2,0,r.diameter_mm,H,'#bfc4c1',COLORS.unknown,'4 3');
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
 if(!work)return;work.replaceChildren();const root=h('div',null,'office-ui');root.append(h('h2','Кабинет · рабочий чертёж'),h('div','Обмеры имеют приоритет. Неподтверждённые параметры не считаются точными.','office-notice'));work.append(root);
 const importBtn=b('Импорт базы кабинета',()=>input.click()),input=h('input');input.type='file';input.accept='.json,application/json';input.hidden=true;
 input.onchange=async()=>{try{const file=input.files[0];if(!file||file.size>1000000)throw Error('Неверный файл');const g=validate(JSON.parse(await file.text()));if(parent.homeTwinOfficeStore)await parent.homeTwinOfficeStore.save(g);geometry=g;render()}catch(err){alert('База не импортирована: '+err.message)}};
 const bar=h('div',null,'office-bar');bar.append(importBtn,input,b('К плану квартиры',()=>window.twinNavigate('plan')));root.append(bar);
 if(!geometry){root.append(h('p','Актуальная база пока не загружена на этом устройстве. Импортируйте готовый JSON из приватного репозитория. Данные не отправляются на сервер.'));const link=h('a','Получить базу в приватном репозитории');link.href='https://github.com/nkuchenov-hash/home-control/blob/main/visualization/office-working-geometry.json';link.target='_blank';link.rel='noopener';root.append(link);return}
 for(const [id,title] of titles){const el=b(title,()=>{active=id;all=false;render()});el.classList.toggle('active',!all&&active===id);bar.append(el)}
 const toggle=(label,val,cb)=>{const l=h('label'),i=h('input');i.type='checkbox';i.checked=val;i.onchange=()=>{cb(i.checked);render()};l.append(i,D.createTextNode(label));return l};
 bar.append(toggle('Размеры',dimensions,x=>dimensions=x),toggle('Мебель ≈',furniture,x=>furniture=x),toggle('Все листы',all,x=>all=x),b('Печать',()=>{all=true;render();setTimeout(()=>window.print(),100)}));
 const legend=h('div',null,'office-legend');for(const [k,t] of [['measured','Обмер'],['archive','Архив / номинал'],['unknown','Условно / неизвестно']]){const e=h('span','● '+t);e.style.color=COLORS[k];legend.append(e)}root.append(legend);
 for(const id of all?titles.map(t=>t[0]):[active])root.append(sheet(id,geometry));
}
async function install(initial){
 if(window.homeTwinOfficeInstalled)return;window.homeTwinOfficeInstalled=true;
 if(initial)geometry=validate(initial);else if(parent.homeTwinOfficeStore)try{const g=await parent.homeTwinOfficeStore.load();if(g)geometry=validate(g)}catch(err){console.warn('Office data load',err)}
 const nav=D.getElementById('nav');const panel=D.getElementById('workspace');if(!nav||!panel||!window.twinNavigate)throw Error('Home Twin navigation unavailable');
 const btn=b('Кабинет · чертёж',()=>{window.twinNavigate('measurements');work=panel;D.querySelector('header h1').textContent='Кабинет';for(const el of nav.querySelectorAll('button[data-page]'))el.classList.remove('active');btn.classList.add('active');render()});btn.dataset.page='office';nav.insertBefore(btn,nav.querySelector('.foot'));
 const focus=D.getElementById('roomfocus');if(focus){const open=b('Детальный чертёж кабинета',()=>btn.click());focus.insertAdjacentElement('afterend',open);open.hidden=focus.value!=='4';focus.addEventListener('change',()=>{open.hidden=focus.value!=='4'})}
 const orig=window.renderTwinMeasurements;window.renderTwinMeasurements=panel=>{orig(panel);const c=h('article',null,'record');c.append(h('h3','Кабинет · актуальные обмеры'),h('p',geometry?'Рабочая база доступна.':'Требуется импорт актуальной базы.'),b('Открыть чертёж',()=>btn.click()));panel.prepend(c)};
 const tag=D.querySelector('header .pill');if(tag)tag.textContent='Рабочая модель · V12 / архив 3D';
 window.homeTwinOpenOffice=()=>btn.click();
}
window.homeTwinInstallOffice=install;
})();