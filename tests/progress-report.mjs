// Read-only progress report. The strict geometry gate remains authoritative.
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>readFileSync(join(root,p),'utf8');
const pct=(n,d)=>d?Number((100*n/d).toFixed(4)):null;
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
const plans=[
 ['master','HOME_TWIN_MASTER_PLAN.md','[A-O]\\d{2}',168,4],
 ['kitchen','KITCHEN_REALISM_PLAN.md','K\\d{2}',16,4],
 ['shower','SHOWER_REALISM_PLAN.md','SH-\\d{2}',18,3],
 ['bedroom','BEDROOM_REALISM_PLAN.md','BR-\\d{2}',18,4],
 ['living','LIVING_ROOM_CORRIDOR_REPAIR_PLAN.md','[A-F]\\d{2}',26,4]
];
function parsePlan([name,path,pattern,count,perTask]){
 const s=read(path);
 const tasks=[...s.matchAll(new RegExp('^- \\[([ x~])\\] (?:~~)?('+pattern+')\\b','gm'))].map(m=>({id:m[2],status:m[1]}));
 assert(tasks.length===count&&new Set(tasks.map(x=>x.id)).size===count,'Unexpected original task denominator '+name);
 let credits={};
 if(name==='kitchen'){
  for(const m of s.matchAll(/^\| (K\d{2}) \| (\d+)\/4 \|/gm)) {assert(!(m[1] in credits),'Duplicate kitchen progress '+m[1]);credits[m[1]]=Number(m[2]);}
 }else if(name==='shower'){
  for(const m of s.matchAll(/^\| (SH-\d{2}) \|[^\n]*\| (\d+) \| (\d+) \|$/gm)) {assert(!(m[1] in credits),'Duplicate shower progress '+m[1]);credits[m[1]]=Number(m[3]);}
 }else{
  const match=s.match(/<!-- PROGRESS-V2-STAGES (\{[^\n]+\}) -->/);
  assert(match,'Missing stages '+name);credits=JSON.parse(match[1]);
 }
 const fixed=name==='kitchen'||name==='shower';
 if(fixed)assert(Object.keys(credits).length===count,'Incomplete fixed ledger '+name);
 const ids=new Set(tasks.map(x=>x.id));for(const [id,v] of Object.entries(credits))assert(ids.has(id)&&Number.isInteger(v)&&v>=0&&v<=perTask,'Invalid credit '+name+'/'+id);
 const detail=tasks.map(x=>({...x,credit:fixed?credits[x.id]:(x.status==='x'?perTask:(credits[x.id]||0))}));
 for(const x of detail){assert(x.status!=='x'||x.credit===perTask,'Accepted task missing credits '+name+'/'+x.id);if(!fixed&&x.status!=='x')assert(x.credit<perTask,'Open task cannot have acceptance credit '+name+'/'+x.id);}
 const achieved=detail.reduce((n,x)=>n+x.credit,0),accepted=detail.filter(x=>x.status==='x').length;
 return {name,path,implementation:{achieved,total:count*perTask,percent:pct(achieved,count*perTask),kind:fixed?'fixed_outcomes':'documented_minimum'},acceptance:{accepted,total:count,percent:pct(accepted,count)},tasks:detail};
}
const reports=plans.map(parsePlan);
const run=spawnSync(process.execPath,[join(root,'tests/database-consistency.mjs'),'--progress-json'],{encoding:'utf8',maxBuffer:16*1024*1024});
const line=(run.stdout||'').split('\n').find(x=>x.startsWith('GEOMETRY_PROGRESS '));
const geometry=line?JSON.parse(line.slice('GEOMETRY_PROGRESS '.length)):{complete:false,reason:(run.stderr||run.error?.message||'No complete geometry output').slice(0,4000)};
if(geometry.complete)geometry.percent=pct(geometry.passed,geometry.total);
const result={schema:2,plans:reports,geometry,strictExitCode:run.status??1,visual:{global:'not_fully_evaluated',rule:'see HOME_TWIN_PROGRESS.md; compare original references and exact model SHA; browser success is not photo match'}};
const at=process.argv.indexOf('--compare');
if(at!==-1){
 assert(process.argv[at+1],'--compare requires previous report JSON');
 const old=JSON.parse(readFileSync(process.argv[at+1],'utf8'));
 result.comparison={plans:reports.map(p=>{const q=old.plans.find(x=>x.name===p.name);assert(q&&q.implementation.total===p.implementation.total,'Changed implementation denominator '+p.name);assert(q.tasks.length===p.tasks.length&&p.tasks.every(x=>q.tasks.some(y=>y.id===x.id)),'Changed original task IDs '+p.name);return {name:p.name,from:q.implementation.achieved,to:p.implementation.achieved,total:p.implementation.total,deltaPP:pct(p.implementation.achieved-q.implementation.achieved,p.implementation.total),changed:p.tasks.filter(x=>x.credit!==q.tasks.find(y=>y.id===x.id)?.credit).map(x=>x.id)};})};
 if(old.geometry?.complete&&geometry.complete){
  const before=new Map(old.geometry.checks.map(q=>[q.id,q])),after=new Map(geometry.checks.map(q=>[q.id,q]));
  const common=[],changedCriteria=[],added=[],removed=[];
  for(const q of geometry.checks){const p=before.get(q.id);if(!p)added.push(q.id);else if(p.expected!==q.expected||p.tolerance!==q.tolerance||p.unit!==q.unit)changedCriteria.push(q.id);else common.push({id:q.id,unit:q.unit,before:p.actual,after:q.actual,expected:q.expected,residualBefore:p.residual,residualAfter:q.residual,passBefore:p.pass,passAfter:q.pass});}
  for(const id of before.keys())if(!after.has(id))removed.push(id);
  const a=common.filter(q=>q.passBefore).length,b=common.filter(q=>q.passAfter).length;
  result.comparison.geometry={common:common.length,passedBefore:a,passedAfter:b,deltaPP:pct(b-a,common.length),fixed:common.filter(q=>!q.passBefore&&q.passAfter).map(q=>q.id),regressed:common.filter(q=>q.passBefore&&!q.passAfter).map(q=>q.id),added,removed,changedCriteria,changedValues:common.filter(q=>Math.abs(q.before-q.after)>1e-8)};
 }else result.comparison.geometry={available:false,reason:'Incomplete numeric audit in one or both revisions'};
}
console.log(JSON.stringify(result,null,2));
process.exitCode=run.status??1;
