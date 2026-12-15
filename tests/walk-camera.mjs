import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {navigation,entrance,axes}=require('../walk-camera.js');
const records=JSON.parse(fs.readFileSync(new URL('../apartment-db.json',import.meta.url),'utf8')).records;
const nav=navigation(records),preset=entrance(records,nav);
assert.ok(preset&&nav.valid(...preset.pos.slice(0,2)));
const anchor=records.rooms.find(r=>r.id===3).measurement.upper_entrance_recess.design_candidate.anchor;
assert.equal(preset.pos[2]-anchor.world_z_floor,1600);
assert.ok(Math.abs(axes(preset.yaw,0).f[1]+1)<1e-8);
const p=preset.pos.slice();nav.move(p,0,-3000);
assert.ok(p[1]>anchor.world_y_back+100,'Camera must stop before entrance wall');
for(const room of records.rooms)assert.ok(nav.spawn(room.id),'No free spawn: '+room.name);
const step=150,s=preset.pos.map(v=>Math.round(v/step)),queue=[[s[0],s[1]]],seen=new Set([s[0]+','+s[1]]),cache=new Map();
const valid=(x,y)=>{const k=x+','+y;if(!cache.has(k))cache.set(k,nav.valid(x*step,y*step));return cache.get(k)};
for(let i=0;i<queue.length;i++){const [x,y]=queue[i];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=x+dx,b=y+dy,k=a+','+b;if(a<0||b<0||a>80||b>100||seen.has(k)||!valid(a,b))continue;seen.add(k);queue.push([a,b])}}
for(const room of records.rooms){const p=nav.spawn(room.id);assert.ok(queue.some(([x,y])=>Math.hypot(x*step-p[0],y*step-p[1])<250),'No route to '+room.name)}
console.log('First-person navigation: entrance pose, wall stop, all rooms reachable');
