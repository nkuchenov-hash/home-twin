import fs from 'node:fs';
const path='office-update-loader.js';let s=fs.readFileSync(path,'utf8');
const mark='   const db=await r.json();';
if(!s.includes(mark))throw Error('Home Twin database loader changed');
const hook=`
   // Choose a non-destructive design option from the same canonical apartment.
   const entryChoice=new URL(location.href).searchParams.get('entryProject');
   if(['A','B','C'].includes(entryChoice)){
    const u=db.records.rooms.find(q=>q.id===3)?.measurement?.upper_entrance_recess;
    const variant=u?.furniture_design?.catalog_design_options?.variants.find(q=>q.id===entryChoice);
    if(variant){
     const a=u.design_candidate.anchor,world=q=>[a.world_x_left-q.x-q.w,a.world_y_back+q.y,a.world_z_floor+q.z,q.w,q.dep,q.h,q.color,...(q.profile?[q.profile]:[])];
     const shoe=db.records.photo_objects.find(q=>q.id===13130),cab=db.records.photo_objects.find(q=>q.id===13120);
     const exclude=new Set(['Электрощиток','Окно счетчика','Замок','Роутер (условно)','Антенна (условно)']);
     if(shoe&&cab){
      shoe.parts=variant.parts.map(world);shoe.name='Обувница — вариант '+variant.id+': '+variant.name;
      const x0=a.world_x_left-variant.extent_mm.x[1],x1=a.world_x_left-variant.extent_mm.x[0],y0=a.world_y_back+15,y1=a.world_y_back+300,z=a.world_z_floor;
      shoe.preview_bounds=[[x0,y0,z],[x1,y1,z+540]];shoe.design_dimensions_mm=[variant.width,285,540];
      shoe.plan_rings=[[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]]];
      cab.parts=variant.upper_parts.filter(q=>!exclude.has(q.name)).map(world);
      u.design_candidate.local_parts=variant.upper_parts;u.furniture_design.active_catalog_view=entryChoice;
      u.furniture_design.active_catalog_view_status='temporary comparison, no change to as-is measurements';
     }
    }
   }
`;
if(!s.includes('const entryChoice=new URL(location.href)')){s=s.replace(mark,mark+hook);fs.writeFileSync(path,s);}
