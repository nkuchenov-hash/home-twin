import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
const out='published-door-output';fs.mkdirSync(out,{recursive:true});
const base='https://nkuchenov-hash.github.io/home-twin/';
const expected=['bathroom-door-63','bedroom-entry','entrance-main-door','kitchen-entry','living-entry','office-detail-door','shower-entry','balcony-door-2'].sort();
assert.ok(process.env.HOME_TWIN_PASSWORD,'Missing existing viewer password secret');
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
try {
 await page.goto(base+'?door-check='+Date.now(),{waitUntil:'domcontentloaded'});
 await page.locator('#password').fill(process.env.HOME_TWIN_PASSWORD);
 await page.locator('#unlock button').click();
 const iframe=page.locator('iframe[title="Home Twin"]');await iframe.waitFor({timeout:90000});
 const frame=await (await iframe.elementHandle()).contentFrame();
 const nav=frame.locator('#nav').getByText(/План|Чертёж|Чертеж/i,{exact:false}).first();await nav.click({timeout:60000});
 await frame.locator('#plan [data-door-id]').first().waitFor({state:'visible',timeout:60000});
 const result=await frame.evaluate(()=>{
  const root=document.querySelector('#plan'), features=window.twinGeometry.data.working.plan_features;
  return {doors:[...root.querySelectorAll('[data-door-id]')].map(e=>{
   const b=e.getBoundingClientRect(),s=getComputedStyle(e);
   return {id:e.getAttribute('data-door-id'),visible:b.width>0&&b.height>0&&s.visibility!=='hidden'&&s.display!=='none',arcs:e.querySelectorAll('path[d*=" A"]').length};
  }), kitchen:features.find(f=>f.entity_id==='kitchen-entry'&&f.kind==='door_opening_symbol')?.swing?.status, entrance:features.find(f=>f.entity_id==='entrance-main-door'&&f.kind==='door_opening_symbol')?.swing?.status};
 });
 fs.writeFileSync(out+'/report.json',JSON.stringify(result,null,2));console.log('PUBLISHED_DOORS',JSON.stringify(result));
 await page.screenshot({path:out+'/plan.png',animations:'disabled',timeout:30000});
 assert.deepEqual(result.doors.map(d=>d.id).sort(),expected);
 assert.ok(result.doors.every(d=>d.visible),'Hidden door');
 assert.equal(result.kitchen,'owner_confirmed_inward_right_schematic_angle');
 assert.equal(result.entrance,'owner_confirmed_outward_right_schematic_angle');
 for(const id of ['kitchen-entry','entrance-main-door'])assert.ok(result.doors.find(d=>d.id===id).arcs>0,'Missing swing arc '+id);
 console.log('PASS: all eight published doors and confirmed entrance/kitchen swings');
} finally { await browser.close(); }
