import fs from 'node:fs';
import {PNG} from 'pngjs';
const reference=JSON.parse(fs.readFileSync(new URL('../inspection-references/bath-tile-profile.json',import.meta.url),'utf8'));
export function compareBathTileProfile(file,pose){
 const im=PNG.sync.read(fs.readFileSync(file));
 if(im.width!==reference.viewport[0]||im.height!==reference.viewport[1]||[...pose.pos,pose.yaw,pose.pitch,pose.fov,pose.orthoHeight].some((v,i)=>Math.abs(v-[...reference.pose.pos,reference.pose.yaw,reference.pose.pitch,reference.pose.fov,reference.pose.orthoHeight][i])>1e-4))return {status:'not-comparable',reason:'Viewport or calibrated orthographic pose changed'};
 const [x,y,w,h]=reference.renderCrop,[W,H]=reference.sampleSize;
 const px=(i,j,c)=>{const xx=x+(i+.5)*w/W-.5,yy=y+(j+.5)*h/H-.5;const x0=Math.floor(xx),y0=Math.floor(yy),fx=xx-x0,fy=yy-y0;const at=(a,b)=>im.data[(b*im.width+a)*4+c];return (at(x0,y0)*(1-fx)+at(x0+1,y0)*fx)*(1-fy)+(at(x0,y0+1)*(1-fx)+at(x0+1,y0+1)*fx)*fy;};
 const luma=(i,j)=>.2126*px(i,j,0)+.7152*px(i,j,1)+.0722*px(i,j,2);
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length,median=a=>{a.sort((x,y)=>x-y);return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;};
 const range=(a,b)=>Array.from({length:b-a},(_,i)=>a+i),round=v=>Math.round(v*10)/10;
 const rgb=[0,1,2].map(c=>round(median(range(25,95).flatMap(j=>range(40,144).map(i=>px(i,j,c))))));
 const vertical=reference.verticalIndices.map(j=>round(mean(range(40,144).map(i=>luma(i,j))))),horizontal=reference.horizontalIndices.map(i=>round(mean(range(25,95).map(j=>luma(i,j)))));
 const mae=(a,b)=>round(mean(a.map((x,i)=>Math.abs(x-b[i]))));
 return {status:'diagnostic-only',source:reference.source,referenceCenterRgb:reference.centerRgb,renderCenterRgb:rgb,verticalProfileMAE:mae(vertical,reference.verticalLuma),horizontalProfileMAE:mae(horizontal,reference.horizontalLuma),vertical,horizontal,referenceVertical:reference.verticalLuma,referenceHorizontal:reference.horizontalLuma,limitations:reference.notes};
}
