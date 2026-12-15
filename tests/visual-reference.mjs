import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {PNG} from 'pngjs';

export function compareAligned(actual,reference,roi){
 assert.equal(actual.width,reference.width,'Reference width differs');
 assert.equal(actual.height,reference.height,'Reference height differs');
 const [x,y,w,h]=roi||[0,0,actual.width,actual.height];
 assert.ok([x,y,w,h].every(Number.isInteger)&&x>=0&&y>=0&&w>=3&&h>=3&&x+w<=actual.width&&y+h<=actual.height,'Invalid comparison region');
 let difference=0,edgeDifference=0,edgeCount=0,count=0;
 const luminance=(im,xx,yy)=>{const k=(yy*im.width+xx)*4;return .2126*im.data[k]+.7152*im.data[k+1]+.0722*im.data[k+2];};
 for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
  const k=(j*actual.width+i)*4;
  for(let c=0;c<3;c++){difference+=Math.abs(actual.data[k+c]-reference.data[k+c]);count++;}
  if(i<x+w-1&&j<y+h-1){
   for(const [dx,dy] of [[1,0],[0,1]]){const a=Math.abs(luminance(actual,i+dx,j+dy)-luminance(actual,i,j)),b=Math.abs(luminance(reference,i+dx,j+dy)-luminance(reference,i,j));edgeDifference+=Math.abs(a-b);edgeCount++;}
  }
 }
 return {rgbMAE:difference/count/255,edgeMAE:edgeDifference/edgeCount/255,pixels:w*h};
}
export function checkReference({actualPath,referencePath,view}){
 assert.ok(view.approved===true&&typeof view.source==='string'&&view.source.trim(),'Reference must be approved and traceable');
 for(const k of ['maxRgbMAE','maxEdgeMAE'])assert.ok(Number.isFinite(view[k])&&view[k]>=0&&view[k]<1,'Explicit reference tolerance required: '+k);
 const actual=PNG.sync.read(fs.readFileSync(actualPath)),reference=PNG.sync.read(fs.readFileSync(referencePath)),metrics=compareAligned(actual,reference,view.roi);
 return {...metrics,passed:metrics.rgbMAE<=view.maxRgbMAE&&metrics.edgeMAE<=view.maxEdgeMAE};
}
export function within(root,relative){
 assert.ok(typeof relative==='string'&&relative.endsWith('.png'),'PNG path required');
 const p=path.resolve(root,relative);assert.ok(p.startsWith(path.resolve(root)+path.sep),'Path outside reference directory');return p;
}
