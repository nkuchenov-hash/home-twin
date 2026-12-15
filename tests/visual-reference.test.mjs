import assert from 'node:assert/strict';
import {PNG} from 'pngjs';
import {compareAligned} from './visual-reference.mjs';
const a=new PNG({width:8,height:8}),b=new PNG({width:8,height:8});
a.data.fill(255);b.data.fill(255);
assert.deepEqual(compareAligned(a,b),{rgbMAE:0,edgeMAE:0,pixels:64});
for(let y=0;y<8;y++)for(let x=0;x<4;x++){let k=(y*8+x)*4;b.data[k]=b.data[k+1]=b.data[k+2]=0;}
const m=compareAligned(a,b);assert.equal(m.rgbMAE,.5);assert.ok(m.edgeMAE>0);
assert.throws(()=>compareAligned(a,b,[0,0,9,8]));
console.log('PASS aligned image comparison, changed pixels, edge differences, invalid region');
