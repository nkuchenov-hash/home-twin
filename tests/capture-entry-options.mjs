import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const password=process.env.HOME_TWIN_PASSWORD;
assert.ok(password,'Missing Home Twin access secret');
fs.mkdirSync('entry-screenshots',{recursive:true});
try{
 for(const id of ['A','B','C']){
  const page=await browser.newPage({viewport:{width:1050,height:1050},deviceScaleFactor:1});
  await page.goto('https://nkuchenov-hash.github.io/home-twin/?entryProject='+id+'&capture='+Date.now(),{waitUntil:'domcontentloaded'});
  await page.locator('#password').fill(password);await page.locator('#unlock button').click();
  const iframe=page.locator('iframe[title="Home Twin"]');await iframe.waitFor({timeout:60000});
  const frame=await (await iframe.elementHandle()).contentFrame();
  await frame.waitForFunction(()=>typeof window.twinNavigate==='function',undefined,{timeout:120000});
  await frame.evaluate(()=>window.twinNavigate('three'));
  await frame.waitForFunction(()=>!!window.homeTwinInspection||!!window.homeTwinInspectionError,undefined,{timeout:120000});
  const state=await frame.evaluate(id=>{
   if(window.homeTwinInspectionError)throw Error(window.homeTwinInspectionError);
   const r=window.twinGeometry.database.records,u=r.rooms.find(o=>o.id===3).measurement.upper_entrance_recess;
   if(u.furniture_design.active_catalog_view!==id)throw Error('Incorrect active furniture variant: '+u.furniture_design.active_catalog_view);
   const a=u.design_candidate.anchor,pose={pos:[a.world_x_left-805,a.world_y_back+1660,a.world_z_floor+1050],yaw:-Math.PI/2,pitch:0,fov:72};
   return {id,pose,state:window.homeTwinInspection.camera(pose)};
  },id);
  await frame.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await frame.locator('canvas.ht3-canvas').screenshot({path:'entry-screenshots/variant-'+id+'.png'});
  console.log('CAPTURE '+JSON.stringify(state));
  await page.close();
 }
}finally{await browser.close()}
