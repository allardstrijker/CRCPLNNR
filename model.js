import {groupCourses} from './course-view.js?v=27';
import {optionalInformation} from './requirements.js?v=27';
import {programmeDetails,programmeYears,programmeSource} from './programme.js?v=27';
import {normalizeMarkdown,markdownToProse,formatProductMarkdown} from './markdown.js?v=27';
import {safeSourceUrl,onlineRecord,sourceStatus,needsOnlineRead,needsSourceSearch,discoveryRecord,discoverySignature,hasDiscoveredContent,onlineContentAvailable} from './sources.js?v=27';
import {sectors, phases, catalog, productName, phaseName, requirementName, productRequirements, sourceRequirements, productLocation, inputRequirements, derivedInputRequirements, evidenceRequirementKeys, productDependencies, requiredProductIds} from './catalog.js?v=27';
export const STORAGE_KEY='crcplnnr.projects.v4';
const clean=x=>typeof x==='string'?x.trim():'';
export const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
export const now=()=>new Date().toISOString();
export const validYear=x=>/^[1-9][0-9]{3}$/.test(String(x));
export function validateDetails(sector,name,year){
 if(!Object.hasOwn(sectors,sector))throw Error('Kies een sector.');
 if(!clean(name)||clean(name).length>160)throw Error('Vul een naam in van maximaal 160 tekens.');
 if(!validYear(year))throw Error('Vul een jaartal met vier cijfers in.');
 return {sector,name:clean(name),year:String(year)};
}
export function createProject(sector,name,year,programme=null){
 return {schemaVersion:2,id:uid(),...validateDetails(sector,name,year),programme:programmeDetails(sector,programme),createdAt:now(),updatedAt:now(),activePhase:'landelijk',planned:{},courses:[],activeCourseId:null,products:[],context:{},sources:[],goals:[],relationships:[]};
}
export function updateDetails(project,sector,name,year,programme=sector===project.sector?project.programme:null){return {...project,...validateDetails(sector,name,year),programme:programmeDetails(sector,programme),updatedAt:now()}}
export function projectTitle(project){return project.name||'Naamloos project'}
// Release 0.16.0: the existing national-coverage product is now an
// education-level product. Keep its stable product ID and source references.
export function migrateMovedProducts(project){
 const id='dekking-landelijk',from='landelijk',to='opleiding',oldScope=from+':'+id,newScope=to+':'+id;
 const context={...project.context},planned={...project.planned};
 const history=[];
 let changed=false;
 if(Array.isArray(planned[from])&&planned[from].includes(id)){
  planned[from]=planned[from].filter(x=>x!==id);
  planned[to]=[...new Set([...(Array.isArray(planned[to])?planned[to]:[]),id])];changed=true;
 }
 const requirements=context.phaseInputs||{},key='Bestaande ontwerpstructuur';
 if(Object.hasOwn(requirements[from]||{},key)){
  const old={...requirements[from]},next={...requirements[to]};
  if(!clean(next[key]))next[key]=old[key];
  else if(old[key]!==next[key])history.push({field:'phaseInputs',key,value:old[key]});
  delete old[key];context.phaseInputs={...requirements,[from]:old,[to]:next};changed=true;
 }
 for(const field of ['productSources','productSourceRoles','productPrompts','productFollowups','productWarnings']){
  const values=context[field]||{};
  if(!Object.hasOwn(values,oldScope))continue;
  const old=values[oldScope],current=values[newScope],next={...values};delete next[oldScope];
  if(current===undefined)next[newScope]=old;
  else if(field==='productSources'||field==='productWarnings')next[newScope]=[...new Set([...(Array.isArray(current)?current:[]),...(Array.isArray(old)?old:[])])];
  else if(field==='productSourceRoles'){
   next[newScope]={...old,...current};
   for(const role of Object.keys(old||{}))next[newScope][role]=[...new Set([...(Array.isArray(current?.[role])?current[role]:[]),...(Array.isArray(old[role])?old[role]:[])])];
  }else if(!clean(current))next[newScope]=old;
  else if(old!==current)history.push({field,key:oldScope,value:old});
  context[field]=next;changed=true;
 }
 const originals=(project.products||[]).filter(p=>p.phase===from&&p.catalogId===id);
 let products=project.products;
 if(originals.length){
  const current=(products||[]).find(p=>p.phase===to&&p.catalogId===id);
  const primary=current&&clean(current.result)?current:originals.find(p=>clean(p.result))||current||originals[0];
  products=products.map(p=>{
   if(p.catalogId!==id||![from,to].includes(p.phase))return p;
   if(p===primary)return {...p,phase:to};
   // A conflicting imported copy remains an independent, editable product;
   // retain its original ID, full Markdown and references rather than delete it.
   const {catalogId,courseId,...copy}=p;
   return {...copy,type:'legacy',phase:to,title:'Eerdere '+p.title};
  });changed=true;
 }
 if(history.length)context.movedProductHistory=[...(Array.isArray(context.movedProductHistory)?context.movedProductHistory:[]),...history];
 return changed?{...project,context,planned,products}:project;
}
// Keep former separate product documents and all original references as editable
// legacy products. Only a complete set can seed a combined plan automatically.
const formerPlanIds=['onderwerpen','subonderwerpen','opleidingsdoelen'];
export function migrateEducationPlan(project){
 const old=(project.products||[]).filter(p=>p.phase==='opleiding'&&formerPlanIds.includes(p.catalogId));
 const context={...project.context},planned={...project.planned},scope='opleiding:opleidingsplan';
 const refs=new Set(context.productSources?.[scope]||[]);
 const history=[];
 let changed=old.length>0;
 const sourceLinks=(Array.isArray(project.sources)?project.sources:[]).map(source=>{
  const original=rawSourceLinks(source),removed=original.filter(l=>formerPlanIds.includes(l?.productId));
  if(!removed.length)return source;
  changed=true;refs.add('source:'+source.id);
  const links=original.filter(l=>!formerPlanIds.includes(l?.productId));
  return {...source,legacyProductLinks:[...(source.legacyProductLinks||[]),...removed],productLinks:links,productId:links[0]?.productId||null,productCourseId:links[0]?.productCourseId||null};
 });
 for(const field of ['productSources','productSourceRoles','productPrompts','productFollowups','productWarnings']){
  const values={...context[field]};
  for(const id of formerPlanIds){
   const key='opleiding:'+id;
   if(!Object.hasOwn(values,key))continue;
   const value=values[key];changed=true;delete values[key];
   history.push({field,key,value});
   if(field==='productSources')for(const ref of value||[])refs.add(ref);
  }
  if(context[field])context[field]=values;
 }
 if(Array.isArray(planned.opleiding)&&planned.opleiding.some(id=>formerPlanIds.includes(id))){
  changed=true;planned.opleiding=[...new Set(planned.opleiding.map(id=>formerPlanIds.includes(id)?'opleidingsplan':id))];
 }
 for(const p of old)if(clean(p.result)||clean(p.markdown))refs.add('product:'+p.id);
 if(!changed)return project;
 context.productSources={...context.productSources,[scope]:[...refs]};
 if(history.length)context.educationPlanHistory=[...(context.educationPlanHistory||[]),...history];
 const products=(project.products||[]).map(p=>{
  if(!old.includes(p))return p;
  const {catalogId,...copy}=p;
  return {...copy,type:'legacy',legacyCatalogId:catalogId,title:'Eerder '+p.title};
 });
 let next={...project,context,planned,products,sources:sourceLinks};
 if(!getPhaseProduct(next,'opleiding','opleidingsplan')&&formerPlanIds.every(id=>old.some(p=>p.catalogId===id&&clean(p.result)))){
  const title=productName(productLocation('opleidingsplan').item,project.sector);
  const result='# '+title+'\n\n'+formerPlanIds.map(id=>{
   const product=old.find(p=>p.catalogId===id&&clean(p.result));
   return '## '+product.title+'\n\n'+product.result.replace(/^#{1,5} /gm,match=>'#'+match);
  }).join('\n\n');
  next=savePhaseProduct(next,'opleiding','opleidingsplan',result);
 }
 return next;
}
export function validateProject(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Dit projectbestand bevat geen geldig CRCPLNNR project.');
 if(raw.schemaVersion===1) return migrateLegacy(raw);
 if(raw.schemaVersion!==2||typeof raw.id!=='string'||!raw.id||!Array.isArray(raw.products))throw Error('Dit projectbestandsformaat wordt niet ondersteund.');
 raw=migrateEducationPlan(migrateMovedProducts(raw));
 // Incomplete migrated projects may be completed on opening.
 if(!raw.legacy)validateDetails(raw.sector,raw.name,raw.year);
 else if(!clean(raw.name))throw Error('Projectnaam ontbreekt.');
 for(const prod of raw.products){if(!prod||typeof prod.id!=='string'||typeof prod.type!=='string'||typeof prod.title!=='string'||typeof prod.markdown!=='string')throw Error('Een product in het bestand heeft een ongeldig formaat.')}
 const validPhases=phases.map(x=>x.id);const planned={};
 const courses=Array.isArray(raw.courses)?raw.courses:[],courseIds=new Set(),courseCodes=new Set();
 for(const c of courses){
  if(!c||typeof c.id!=='string'||!c.id||courseIds.has(c.id)||typeof c.code!=='string'||!/^C[1-9]\d*$/.test(c.code)||courseCodes.has(c.code)||!clean(c.name))throw Error('Een cursus heeft ongeldige of dubbele gegevens.');
  courseIds.add(c.id);courseCodes.add(c.code);
 }
 const cleanCourses=courses.map(c=>({...c,year:clean(c.year),period:clean(c.period),load:clean(c.load),assessment:clean(c.assessment),goals:clean(c.goals),originalCode:clean(c.originalCode),subtopics:clean(c.subtopics),themes:clean(c.themes),zelcom:clean(c.zelcom),interdisciplinary:clean(c.interdisciplinary)}));
 if(raw.planned&&typeof raw.planned==='object')for(const [id,items] of Object.entries(raw.planned)){if(validPhases.includes(id.split(':')[0])&&Array.isArray(items))planned[id]=items.filter(x=>catalog[id.split(':')[0]]?.some(p=>p.id===x));}
 return migrateProductInputs({...raw,programme:programmeDetails(raw.sector,raw.programme),courses:cleanCourses,activeCourseId:courseIds.has(raw.activeCourseId)?raw.activeCourseId:null,planned,activePhase:validPhases.includes(raw.activePhase)?raw.activePhase:'landelijk',context:raw.context&&typeof raw.context==='object'?raw.context:{},sources:Array.isArray(raw.sources)?raw.sources.filter(s=>s&&typeof s.id==='string'&&typeof s.title==='string'):[],goals:Array.isArray(raw.goals)?raw.goals:[],relationships:Array.isArray(raw.relationships)?raw.relationships:[]});
}
export function migrateLegacy(raw){
 if(raw.schemaVersion!==1||typeof raw.id!=='string'||!raw.id||!clean(raw.title)||!Array.isArray(raw.records))throw Error('Dit oudere project kan niet worden geopend.');
 let name=clean(raw.programmeName)||clean(raw.title),sector=clean(raw.sector),year=validYear(raw.year)?String(raw.year):'';
 const products=raw.records.filter(r=>r&&typeof r==='object'&&[r.result,r.goals,r.sources,r.context,r.courseGoals,r.programmeGoals].some(v=>clean(v))).map((r,i)=>{
  const title=clean(r.title)||'Geïmporteerd product';
  const fields=[['Context',r.context],['Doelen',r.goals],['Opleidingsdoelen',r.programmeGoals],['Cursusdoelen',r.courseGoals],['Cursusnaam',r.courseName],['Leerjaar',r.learningYear],['Bronnen',r.sources],['Resultaat',r.result],['Review',r.review]];
  return {id:clean(r.id)||'legacy-'+i,type:'legacy',phase:phases.some(x=>x.id===r.level)?r.level:'start',title,markdown:'# '+title+'\n\n'+fields.filter(([,v])=>clean(v)).map(([k,v])=>'## '+k+'\n\n'+v).join('\n\n')+'\n',status:clean(r.status)||'concept',updatedAt:clean(r.updated)||now()};
 });
 return {schemaVersion:2,id:raw.id,name,sector,year,createdAt:now(),updatedAt:now(),activePhase:'landelijk',planned:{},products,context:{legacyContext:clean(raw.context),strategicThemes:clean(raw.strategicThemes)},sources:[],goals:Array.isArray(raw.goalRegistry)?raw.goalRegistry:[],relationships:[],legacy:raw};
}
export function needsDetails(project){try{validateDetails(project.sector,project.name,project.year);return false}catch{return true}}
export function readLibrary(storage){
 const projects=new Map();const warnings=[];
 const read=key=>{try{const s=storage.getItem(key);return s?JSON.parse(s):null}catch{warnings.push('Een opgeslagen projectbestand kon niet worden gelezen.');return null}};
 const saved=read(STORAGE_KEY);
 if(saved&&Array.isArray(saved.projects))for(const raw of saved.projects){try{const project=validateProject(raw);projects.set(project.id,project)}catch{warnings.push('Een opgeslagen project kon niet worden geopend.');}}
 const old=read('crcplnnr.library.v3');
 if(old?.profiles&&typeof old.profiles==='object')for(const profile of Object.values(old.profiles))for(const raw of Object.values(profile?.projects||{})){try{if(!projects.has(raw.id)){const project=migrateLegacy(raw);projects.set(project.id,project)}}catch{warnings.push('Een ouder project kon niet worden overgenomen.');}}
 const single=read('crcplnnr.project.v1');
 if(single&&!projects.has(single.id))try{const project=migrateLegacy(single);projects.set(project.id,project)}catch{warnings.push('Een ouder project kon niet worden overgenomen.');}
 return {projects:[...projects.values()],activeId:saved?.activeId||null,warnings};
}
export function persist(storage,projects,activeId,savedAt=Date.now()){storage.setItem(STORAGE_KEY,JSON.stringify({projects,activeId,savedAt}));}
export const courseScoped=phase=>['cursus','les','werkvorm'].includes(phase);
export const selectedCourse=project=>(project.courses||[]).find(c=>c.id===project.activeCourseId)||null;
export const phaseKey=(project,phase,courseId=project.activeCourseId)=>phase+(courseScoped(phase)&&courseId?':'+courseId:'');
export const productKey=(project,phase,id,courseId=project.activeCourseId)=>phase+':'+id+(courseScoped(phase)&&courseId?':'+courseId:'');
export const getPlan=(project,phase)=>project.planned[phaseKey(project,phase)]||[];
export const getPhaseProduct=(project,phase,id,courseId=project.activeCourseId)=>project.products.find(p=>p.phase===phase&&p.catalogId===id&&(!courseScoped(phase)||(p.courseId||null)===(courseId||null)))||null;
export function saveCourse(project,data,id=null){
 const name=clean(data.name);if(!name)throw Error('Vul de naam in.');
 const courses=project.courses||[],old=courses.find(c=>c.id===id);
 const nextCode=Math.max(0,...courses.map(c=>Number(/^C(\d+)$/.exec(c.code)?.[1])||0))+1;
 const course={id:old?.id||uid(),code:old?.code||'C'+nextCode,name,year:clean(data.year),period:clean(data.period),load:clean(data.load),assessment:clean(data.assessment),goals:clean(data.goals),originalCode:clean(data.originalCode),subtopics:clean(data.subtopics??old?.subtopics),themes:clean(data.themes??old?.themes),zelcom:clean(data.zelcom??old?.zelcom),interdisciplinary:clean(data.interdisciplinary??old?.interdisciplinary)};
 return {...project,courses:old?courses.map(c=>c.id===id?course:c):[...courses,course],activeCourseId:course.id,updatedAt:now()};
}
export function addCourses(project,text){
 const lines=String(text||'').trim().split(/\r?\n/).filter(line=>line.trim());
 if(!lines.length)throw Error('Voeg minimaal één naam toe.');
 let next=project;
 for(const line of lines){
  const [name,year,period,load,assessment,goals,originalCode]=line.split('\t').map(clean);
  if(!name)throw Error('Iedere regel moet met een naam beginnen.');
  next=saveCourse(next,{name,year,period,load,assessment,goals,originalCode});
 }
 return next;
}
// The proposal is read from the saved Markdown, never applied automatically.
export function readCourseProposal(project,text){
 const programme=programmeDetails(project.sector,project.programme);
 if(project.sector!=='hbo'||!programme)throw Error('Kies eerst het HBO opleidingstype en de totale studielast.');
 const lines=String(text||'').split(/\r?\n/),rows=[],seen=new Set();
 const fields={'leerjaar':'year','periode':'period','ec':'load','subonderwerpen':'subtopics','strategische thema’s':'themes',"strategische thema's":'themes','opleidingsdoelen':'goals','zelcom':'zelcom','interdisciplinaire onderdelen':'interdisciplinary','toetsmoment':'assessment'};
 let current=null;
 for(const line of lines){
  const heading=line.match(/^###\s+(C[1-9]\d*)[.:]?\s+(.+?)\s*$/);
  if(heading){
   if(seen.has(heading[1]))throw Error('Dubbele cursuscode '+heading[1]+'.');
   seen.add(heading[1]);current={code:heading[1],name:heading[2].replace(/\*\*/g,'')};rows.push(current);continue;
  }
  if(/^#{1,2}\s/.test(line)){current=null;continue;}
  if(!current)continue;
  const field=line.trim().replace(/\*\*/g,'').match(/^([^:]+):\s*(.+)$/);
  if(field&&fields[field[1].toLowerCase()])current[fields[field[1].toLowerCase()]]=field[2].trim();
 }
 if(!rows.length)throw Error('Geen cursusblokken gevonden. Gebruik het format met een kop zoals ### C1 Cursustitel en de afzonderlijke labels.');
 const totals={};
 for(const c of rows){
  const ec=Number(String(c.load||'').replace(/\s*EC$/i,'').replace(',','.')),year=Number(c.year);
  if(!Number.isFinite(ec)||ec<5||ec>30||!Number.isInteger(year)||year<1||year>Math.ceil(programme.nominalYears)||!c.period||!c.subtopics||!c.themes||!c.goals||!c.zelcom||!c.interdisciplinary||!c.assessment)throw Error('Controleer de verplichte velden, het leerjaar en de omvang van 5 tot 30 EC bij '+c.code+'.');
  totals[year]=(totals[year]||0)+ec;c.load=ec+' EC';c.year=String(year);
 }
 for(let y=1;y<=Math.ceil(programme.nominalYears);y++){
  const expected=Math.min(60,programme.credits-60*(y-1));
  if(Math.abs((totals[y]||0)-expected)>1e-8)throw Error('Leerjaar '+y+' telt '+(totals[y]||0)+' EC; verwacht '+expected+' EC. Pas het voorstel aan.');
 }
 return rows.sort((a,b)=>Number(a.code.slice(1))-Number(b.code.slice(1)));
}
export function adoptCourseProposal(project,text){
 const rows=readCourseProposal(project,text),existing=project.courses||[];
 // Avoid overwriting saved courses or accidentally creating two course lists.
 if(existing.length)throw Error('Er zijn al cursussen geregistreerd. Bewerk of voeg cursussen handmatig toe; bestaande cursussen worden niet vervangen.');
 const courses=rows.map(({code,...data})=>({...data,id:uid(),code,originalCode:''}));
 return {...project,courses,activeCourseId:courses[0]?.id||null,updatedAt:now()};
}
export function selectCourse(project,id){return {...project,activeCourseId:(project.courses||[]).some(c=>c.id===id)?id:null,updatedAt:now()};}
export function courseOverview(project){
 return [...(project.courses||[])].sort((a,b)=>a.year.localeCompare(b.year,'nl',{numeric:true})||a.period.localeCompare(b.period,'nl',{numeric:true})||a.code.localeCompare(b.code,'nl',{numeric:true})).map(c=>({...c,producten:project.products.filter(p=>p.courseId===c.id&&clean(p.result)).map(p=>({id:p.catalogId,titel:p.title,inhoud:p.result}))}));
}
export function courseRecordMarkdown(project,course,kind='year'){
 const label=sectors[project.sector]?.course||'Cursus';
 const cols=[['Leerjaar','year'],['Periode','period'],['Code','code'],[label,'name'],['Oorspronkelijke code','originalCode'],['Omvang','load'],['Doelcodes','goals'],['Toetsmoment','assessment'],['Subonderwerpen','subtopics'],['Strategische thema’s','themes'],['ZelCom','zelcom'],['Interdisciplinaire onderdelen','interdisciplinary']];
 const filtered=kind==='assessment'?cols.filter(([,k])=>k!=='load'):kind==='programme'?cols.filter(([,k])=>k!=='assessment'):cols;
 return filtered.map(([key,field])=>'**'+key+':** '+(String(course[field]||'').trim()||'Niet ingevuld')).join('\n\n');
}
export function yearPlanMarkdown(project,kind='year'){
 const title=kind==='assessment'?'Cursusoverzicht toetsprogramma':kind==='programme'?'Cursusoverzicht opleidingsprogramma':'Jaarplanning';
 const lines=['# '+title];
 for(const year of groupCourses(courseOverview(project))){
  lines.push('## '+year.label);
  for(const period of year.periods){
   lines.push('### '+period.label);
   for(const course of period.courses)lines.push('#### '+course.code+' '+course.name,courseRecordMarkdown(project,course,kind));
  }
 }
 return lines.join('\n\n')+'\n';
}
// Move existing single-course records into a distinct course without dropping content.
export function migrateCourseScopes(project){
 let q={...project,courses:Array.isArray(project.courses)?project.courses:[],activeCourseId:project.activeCourseId||null};
 const inputs=q.context?.phaseInputs||{};
 const legacy=q.products.some(p=>courseScoped(p.phase)&&p.catalogId&&!p.courseId)||Object.keys(q.planned||{}).some(k=>courseScoped(k))||Object.keys(inputs).some(k=>courseScoped(k))||['productSources','productSourceRoles','productPrompts','productFollowups','productWarnings'].some(field=>Object.keys(q.context?.[field]||{}).some(key=>key.split(':').length===2&&courseScoped(key.split(':')[0])));
 if(!legacy){if(!q.courses.length&&clean(inputs.opleiding?.Cursusnaam))return saveCourse(q,{name:inputs.opleiding.Cursusnaam,year:inputs.opleiding.Leerjaar,load:inputs.opleiding.Omvang});return q;}
 const old={...inputs.opleiding,...inputs.les,...inputs.cursus};
 q=saveCourse(q,{name:clean(old.Cursusnaam)||'Overgenomen '+(sectors[q.sector]?.course||'cursus').toLowerCase(),year:clean(old.Leerjaar),load:clean(old.Omvang)});
 const id=q.activeCourseId,planned={...q.planned},context={...q.context};
 for(const ph of ['cursus','les','werkvorm'])if(Object.hasOwn(planned,ph)){planned[ph+':'+id]=[...new Set([...(planned[ph+':'+id]||[]),...planned[ph]])];delete planned[ph];}
 for(const field of ['phaseInputs','productSources','productSourceRoles','productPrompts','productFollowups','productWarnings']){
  const values={...context[field]};
  for(const [key,value] of Object.entries(values)){
   const parts=key.split(':');if(!courseScoped(parts[0])||parts.length!==(field==='phaseInputs'?1:2))continue;
   const dest=key+':'+id;if(!Object.hasOwn(values,dest))values[dest]=value;delete values[key];
  }
  context[field]=values;
 }
 return {...q,planned,context,products:q.products.map(p=>courseScoped(p.phase)&&p.catalogId&&!p.courseId?{...p,courseId:id}:p)};
}
export function setPlan(project,phase,items){
 const allowed=catalog[phase]||[];
 const chosen=Array.from(new Set(items.filter(id=>allowed.some(x=>x.id===id))));
 return {...project,planned:{...project.planned,[phaseKey(project,phase)]:chosen},activePhase:phase,updatedAt:now()};
}
export function projectMarkdown(project){
 const programme=programmeDetails(project.sector,project.programme);
 return '# Projectgegevens\n\n**'+(sectors[project.sector]?.label||'Opleiding')+':** '+project.name+'\n\n**Sector:** '+(sectors[project.sector]?.name||project.sector)+'\n\n**Jaar:** '+(project.year||'Niet ingevuld')+'\n'+(programme?'\n**Opleidingstype:** '+programme.label+'\n\n**Totale studielast:** '+programme.credits+' EC ('+programme.studyHours.toLocaleString('nl-NL')+' studieuren)\n\n**Nominale studieduur:** '+programmeYears(programme.nominalYears)+' (voltijd)\n\nBron: [Rijksoverheid, onderwijstijd hoger onderwijs]('+programmeSource+').\n':'');
}
export function startplanMarkdown(project,goal){
 const selections=Object.entries(project.planned).filter(([,ids])=>ids.length).map(([id,ids])=>'**'+phaseName(id.split(':')[0],project.sector)+'**\n\n'+ids.map(key=>'* '+productName(catalog[id.split(':')[0]].find(x=>x.id===key),project.sector)).join('\n')).join('\n\n');
 return '# Startplan\n\n'+projectMarkdown(project).replace('# Projectgegevens\n\n','')+'\n## Ontwerpvraag\n\n'+goal+'\n\n## Gekozen producten\n\n'+(selections||'Nog niet gekozen.')+'\n';
}
// The shared register contains supplied sources and completed product content.
const phaseIndex=id=>phases.findIndex(x=>x.id===id);
// The source's product identity is not the same as a selection for another product.
function rawSourceLinks(source){
 return Array.isArray(source?.productLinks)?source.productLinks:source?.productId?[{productId:source.productId,productCourseId:source.productCourseId||null}]:[];
}
export function sourceProducts(project,source){
 const targets=new Map();
 for(const link of rawSourceLinks(source)){
  const location=productLocation(link?.productId);
  if(!location)continue;
  const course=courseScoped(location.phase)?(project.courses||[]).find(c=>c.id===link.productCourseId):null;
  if(courseScoped(location.phase)&&!course)continue;
  const label=productName(location.item,project.sector),id=location.item.id,courseId=course?.id||null;
  targets.set(id+':'+(courseId||''),{id,phase:location.phase,courseId,label,title:label+(course?' · '+course.code+' '+course.name:'')});
 }
 return [...targets.values()];
}
export function sourceProduct(project,source){return sourceProducts(project,source)[0]||null;}
function sourceRepresents(project,source,id,courseId){
 return sourceProducts(project,source).some(target=>target.id===id&&(!courseScoped(target.phase)||target.courseId===courseId));
}
export function automaticSourceRefs(project,phase,id,courseId=project.activeCourseId){
 const item=catalog[phase]?.find(p=>p.id===id);
 if(!item)return [];
 const dependencies=dependencyResults(project,phase,item,courseId);
 return project.sources.filter(s=>s.requiredFor?.includes(id)||sourceRepresents(project,s,id,courseId)||dependencies.some(d=>sourceRepresents(project,s,d.id,d.courseId))).map(s=>'source:'+s.id);
}
export function saveSource(project,phase,data,id=null){
 const title=clean(data.title);
 if(!title)throw Error('Vul de titel van de bron in.');
 const old=id?project.sources.find(s=>s.id===id):null;
 if(id&&!old)throw Error('Deze bron bestaat niet meer.');
 const url=clean(data.url);
 if(url){let parsed;try{parsed=new URL(url)}catch{throw Error('Vul een geldige URL in.');}if(!safeSourceUrl(url))throw Error('Gebruik een HTTP of HTTPS URL zonder inloggegevens.');}
 const source={...old,id:old?.id||uid(),title,url,requiredFor:Array.isArray(data.requiredFor)?[...new Set(data.requiredFor.filter(x=>productLocation(x)))]:old?.requiredFor||[],note:Object.hasOwn(data,'note')?clean(data.note):old?.note||'',content:typeof data.content==='string'?data.content:old?.content||'',phase:old?.phase||phase,autoRead:data.autoRead!==false,online:onlineRecord({...data,url})||onlineRecord({...old,url})||null,status:old?.status||'aangeleverd',createdAt:old?.createdAt||now(),updatedAt:now()};
 // Keep reading legacy single-link project files and callers.
 const legacyChanged=old&&data.productLinks===old.productLinks&&Object.hasOwn(data,'productId')&&(data.productId!==old.productId||data.productCourseId!==old.productCourseId);
 const requested=Array.isArray(data.productLinks)&&!legacyChanged?data.productLinks:Object.hasOwn(data,'productId')?(data.productId?[{productId:data.productId,productCourseId:data.productCourseId??old?.productCourseId}]:[]):rawSourceLinks(old);
 const links=new Map();
 for(const link of requested){
  const location=productLocation(link?.productId);
  if(!location)throw Error('Kies een geldig product bij deze bron.');
  const productCourseId=courseScoped(location.phase)?link.productCourseId:null;
  if(courseScoped(location.phase)&&!(project.courses||[]).some(c=>c.id===productCourseId))throw Error('Kies de '+sectors[project.sector].course.toLowerCase()+' waarop dit bestaande product betrekking heeft.');
  links.set(link.productId+':'+(productCourseId||''),{productId:link.productId,productCourseId});
 }
 source.productLinks=[...links.values()];
 source.productId=source.productLinks[0]?.productId||null;
 source.productCourseId=source.productLinks[0]?.productCourseId||null;
 if(data.importedFrom)source.importedFrom=JSON.parse(JSON.stringify(data.importedFrom));
 source.discovery=discoveryRecord({...source,discovery:data.discovery||old?.discovery});
 return {...project,sources:old?project.sources.map(s=>s.id===old.id?source:s):[...project.sources,source],updatedAt:now()};
}
export function updateSourceOnline(project,id,url,online){
 const source=project.sources.find(s=>s.id===id);
 if(!source||safeSourceUrl(source.url)!==safeSourceUrl(url))return project;
 const incoming=onlineRecord({url:source.url,online});
 if(!incoming)return project;
 const previous=onlineRecord(source);
 // A failed reread must never discard already retrieved, usable content.
 const record=previous?.status==='read'&&incoming.status!=='read'?{...previous,lastAttempt:{status:incoming.status,checkedAt:incoming.checkedAt,detail:incoming.detail||''}}:incoming;
 return {...project,sources:project.sources.map(s=>s.id===id?{...s,online:record,updatedAt:now()}:s),updatedAt:now()};
}
export function sourceSearchContext(project,phase,itemId,source){
 const sector=sectors[project.sector],programme=programmeDetails(project.sector,project.programme),item=catalog[phase]?.find(p=>p.id===itemId),targets=sourceProducts(project,source),target=targets.find(t=>t.id===itemId&&(!t.courseId||t.courseId===project.activeCourseId))||targets[0],course=target?(project.courses||[]).find(c=>c.id===target.courseId):courseScoped(phase)?selectedCourse(project):null;
 return {sector:sector?.name||project.sector,onderwijssector:sector?.full||'',opleiding:project.name,jaar:project.year,opleidingstype:programme?.label||'',studielast:programme?programme.credits+' EC':'',fase:phaseName(target?.phase||phase,project.sector),product:target?.label||(item?productName(item,project.sector):''),producten:targets.map(t=>t.title),...(target&&target.id!==itemId?{gebruiktVoor:item?productName(item,project.sector):''}:{}),cursus:course?.name||'',leerjaar:course?.year||'',bronvereisten:getSourceRoles(project,phase,itemId,source.ref||'source:'+source.id).map(k=>requirementName(k,project.sector))};

}
export function updateSourceDiscovery(project,id,result){
 const source=project.sources.find(s=>s.id===id);if(!source||!result||result.signature!==discoverySignature(source))return project;
 const incoming=discoveryRecord({...source,discovery:result});if(!incoming)return project;
 const previous=discoveryRecord(source);
 const record=previous?.status==='found'&&incoming.status!=='found'?{...previous,lastAttempt:{status:incoming.status,checkedAt:incoming.checkedAt}}:incoming;
 return {...project,sources:project.sources.map(s=>s.id===id?{...s,discovery:record,updatedAt:now()}:s),updatedAt:now()};
}
export function saveSourceForProduct(project,phase,itemId,data,{select=true}={}){
 let next=saveSource(project,data.phase||phase,data,data.id||null);
 const id=data.id||next.sources.at(-1).id,ref='source:'+id;
 if(select||!data.id||data.roles?.length)next=chooseProductSource(next,phase,itemId,ref,true);
 for(const key of data.roles||[])next=assignSourceRole(next,phase,itemId,ref,key,true);
 return {project:next,source:next.sources.find(s=>s.id===id)};
}
export function removeSource(project,id){
 const links=project.context?.productSources||{};
 const productSources=Object.fromEntries(Object.entries(links).map(([key,refs])=>[key,Array.isArray(refs)?refs.filter(ref=>ref!=='source:'+id):[]]));
 const productSourceRoles=Object.fromEntries(Object.entries(project.context?.productSourceRoles||{}).map(([scope,roles])=>[scope,Object.fromEntries(Object.entries(roles||{}).map(([key,refs])=>[key,Array.isArray(refs)?refs.filter(ref=>ref!=='source:'+id):[]]))]));
 return {...project,sources:project.sources.filter(s=>s.id!==id),context:{...project.context,productSources,productSourceRoles},updatedAt:now()};
}
export function editLegacyProduct(project,id,title,markdown){
 if(!clean(title))throw Error('Vul de titel van het product in.');
 return {...project,products:project.products.map(prod=>prod.id===id&&prod.type==='legacy'?{...prod,title:clean(title),markdown:String(markdown),updatedAt:now()}:prod),updatedAt:now()};
}
export function sourceEntries(project){
 const external=project.sources.map(s=>{
  const targets=sourceProducts(project,s),target=targets[0];
  return {ref:'source:'+s.id,title:s.title,requiredFor:s.requiredFor||[],kind:'Bron',phase:target?.phase||s.phase||'start',productId:target?.id||null,productCourseId:target?.courseId||null,productLinks:targets.map(t=>({productId:t.id,productCourseId:t.courseId})),productLabels:targets.map(t=>t.title),productLabel:targets.map(t=>t.title).join(', ')||null,importedFrom:s.importedFrom||null,url:s.url||'',note:s.note||'',content:s.content||'',autoRead:s.autoRead!==false,online:onlineRecord(s),discovery:discoveryRecord(s),updatedAt:s.updatedAt||''};
 });
 const internal=project.products.filter(p=>(p.type==='phase-product'&&clean(p.result))||(p.type==='legacy'&&clean(p.markdown))).map(p=>({ref:'product:'+p.id,title:p.title+((project.courses||[]).find(c=>c.id===p.courseId)?' · '+(project.courses||[]).find(c=>c.id===p.courseId).code+' '+(project.courses||[]).find(c=>c.id===p.courseId).name:''),kind:'Product',courseId:p.courseId,phase:p.phase||'start',catalogId:p.catalogId,content:p.type==='legacy'?p.markdown:p.result,updatedAt:p.updatedAt||''}));
 return [...external,...internal];
}
// Copy only deliberately selected sources from projects in the same sector.
export function copyProjectSources(project,projects,selections,{copyProductLinks=false}={}){
 let next=project;
 const seen=new Set();
 for(const selection of selections||[]){
  const donor=projects.find(p=>p.id===selection.projectId&&p.id!==project.id&&p.sector===project.sector);
  if(!donor)continue;
  const key=donor.id+':'+selection.ref;
  if(seen.has(key))continue;
  const entry=sourceEntries(donor).find(e=>e.ref===selection.ref);
  if(!entry)continue;
  seen.add(key);
  const old=entry.kind==='Bron'?donor.sources.find(s=>'source:'+s.id===entry.ref):null;
  const candidates=old?sourceProducts(donor,old).map(t=>({productId:t.id,productCourseId:t.courseId})):entry.catalogId?[{productId:entry.catalogId,productCourseId:entry.courseId||null}]:[];
  const productLinks=copyProductLinks?candidates.filter(l=>productLocation(l.productId)&&!courseScoped(productLocation(l.productId).phase)):[];
  const importedFrom={projectId:donor.id,projectName:donor.name,projectYear:donor.year,sourceRef:entry.ref,importedAt:now()};
  const data=JSON.parse(JSON.stringify({title:entry.title,url:entry.url||'',note:entry.note||'',content:entry.content||'',autoRead:old?old.autoRead!==false:false,online:entry.online||null,discovery:entry.discovery||null,productLinks,importedFrom}));
  next=saveSource(next,old?.phase||entry.phase||'landelijk',data);
 }
 return next;
}
export function getProductSources(project,phase,catalogId,courseId=project.activeCourseId){
 const refs=project.context?.productSources?.[productKey(project,phase,catalogId,courseId)];
 return [...new Set([...(Array.isArray(refs)?refs.filter(ref=>typeof ref==='string'):[]),...automaticSourceRefs(project,phase,catalogId,courseId)])];
}
function hasSourcePath(project,entry,goal,visited=new Set()){
 if(entry.kind!=='Product'||!entry.catalogId)return false;
 const key=productKey(project,entry.phase,entry.catalogId,entry.courseId);
 if(key===goal)return true;
 if(visited.has(key))return false;
 visited.add(key);
 const item=catalog[entry.phase]?.find(p=>p.id===entry.catalogId);
 if(item)for(const d of dependencyResults(project,entry.phase,item,entry.courseId)){
  if(productKey(project,d.phase,d.id,d.courseId)===goal)return true;
  const next=sourceEntries(project).find(s=>s.ref===d.ref);
  if(next&&hasSourcePath(project,next,goal,visited))return true;
 }
 for(const ref of getProductSources(project,entry.phase,entry.catalogId,entry.courseId)){
  const next=sourceEntries(project).find(s=>s.ref===ref);
  if(next&&hasSourcePath(project,next,goal,visited))return true;
 }
 return false;
}
export function availableProductSources(project,phase,catalogId){
 const goal=productKey(project,phase,catalogId);
 return sourceEntries(project).filter(entry=>entry.kind==='Bron'||(phaseIndex(entry.phase)<=phaseIndex(phase)&&(!courseScoped(phase)||!entry.courseId||entry.courseId===project.activeCourseId)&&!hasSourcePath(project,entry,goal)));
}
export function setProductSources(project,phase,catalogId,refs){
 if(!catalog[phase]?.some(p=>p.id===catalogId))throw Error('Onbekend product.');
 const allowed=new Set(availableProductSources(project,phase,catalogId).map(s=>s.ref));
 const mandatory=new Set(automaticSourceRefs(project,phase,catalogId));
 const selected=[...new Set(refs.filter(ref=>allowed.has(ref)&&!mandatory.has(ref)))];
 const scope=productKey(project,phase,catalogId);
 const productSources={...project.context?.productSources,[scope]:selected};
 const retained=new Set([...selected,...mandatory]);
 const previousRoles=project.context?.productSourceRoles||{};
 const productSourceRoles={...previousRoles,[scope]:Object.fromEntries(Object.entries(previousRoles[scope]||{}).map(([key,refs])=>[key,Array.isArray(refs)?refs.filter(ref=>retained.has(ref)):[]]))};
 return {...project,context:{...project.context,productSources,productSourceRoles},updatedAt:now()};
}
// A single user selection makes a source a candidate for the entire product;
// clear obsolete empty role restrictions from the earlier two-step interface.
export function chooseProductSource(project,phase,id,ref,checked){
 const current=getProductSources(project,phase,id);
 const next=setProductSources(project,phase,id,checked?[...current,ref]:current.filter(r=>r!==ref));
 if(!checked)return next;
 const scope=productKey(next,phase,id),all=next.context?.productSourceRoles||{};
 const roles=Object.fromEntries(Object.entries(all[scope]||{}).filter(([,refs])=>Array.isArray(refs)&&refs.length));
 return {...next,context:{...next.context,productSourceRoles:{...all,[scope]:roles}}};
}
// A source can be attached to a particular prerequisite without creating a duplicate product.
export function productSourceKeys(phase,item){
 return [...new Set([...item.requirements.filter(key=>sourceRequirements.has(key)),...derivedInputRequirements(item).filter(key=>evidenceRequirementKeys.has(key)),...productDependencies(phase,item).map(group=>group.key)])];
}
export function getSourceRoles(project,phase,id,ref){
 const roles=project.context?.productSourceRoles?.[productKey(project,phase,id)]||{};
 return Object.entries(roles).filter(([,refs])=>Array.isArray(refs)&&refs.includes(ref)).map(([key])=>key);
}
export function assignSourceRole(project,phase,id,ref,key,enabled=true){
 const item=catalog[phase]?.find(p=>p.id===id);
 if(!item||!productSourceKeys(phase,item).includes(key))throw Error('Onbekende bronvereiste.');
 if(!availableProductSources(project,phase,id).some(s=>s.ref===ref))throw Error('Deze bron is niet beschikbaar.');
 const next=enabled?setProductSources(project,phase,id,[...getProductSources(project,phase,id),ref]):project;
 const scope=productKey(next,phase,id),all=next.context?.productSourceRoles||{},own=all[scope]||{},refs=Array.isArray(own[key])?own[key]:[];
 return {...next,context:{...next.context,productSourceRoles:{...all,[scope]:{...own,[key]:enabled?[...new Set([...refs,ref])]:refs.filter(r=>r!==ref)}}},updatedAt:now()};
}
export function sourceUsability(entry,{afterRead=false}={}){
 if(clean(entry.content)||onlineContentAvailable(entry)||hasDiscoveredContent(entry))return 'available';
 if(!afterRead&&(needsOnlineRead(entry)||needsSourceSearch(entry)))return 'pending';
 return 'missing';
}
// A saved result or a usable source explicitly classified as this product is
// available. An arbitrary supporting source or a title alone is not enough.
export function productAvailable(project,phase,id,courseId=project.activeCourseId){
 if(productLocation(id)?.phase!==phase||(courseScoped(phase)&&!(project.courses||[]).some(c=>c.id===courseId)))return false;
 if(clean(getPhaseProduct(project,phase,id,courseId)?.result))return true;
 return (project.sources||[]).some(source=>sourceRepresents(project,source,id,courseId)&&sourceUsability(source,{afterRead:true})==='available');
}
// The same preparation report powers the interface and the full prompt.
export function productPreparation(project,phase,id,{afterRead=false}={}){
 const item=catalog[phase]?.find(p=>p.id===id);
 if(!item)throw Error('Onbekend product.');
 const course=courseScoped(phase)?selectedCourse(project):null;
 const inputs=inputRequirements(item).filter(key=>!(key==='Beoogd eindniveau'&&programmeDetails(project.sector,project.programme))).map(key=>{
  const v=requirementValue(project,phase,key);
  const courseField=course?{Cursusnaam:'name',Leerjaar:'year',Omvang:'load'}[key]||null:null;
  return {key,label:requirementName(key,project.sector),value:v.value,from:v.from,courseField,optional:optionalInformation(key),available:!!clean(v.value)};
 });
 const derived=derivedInputRequirements(item).map(key=>{
  const v=requirementValue(project,phase,key);
  return {key,label:requirementName(key,project.sector),value:v.value,from:v.from,optional:optionalInformation(key),available:!!clean(v.value),requiresEvidence:evidenceRequirementKeys.has(key)};
 });
 const deps=dependencyResults(project,phase,item),autoRefs=new Set(deps.filter(d=>d.value&&d.ref).map(d=>d.ref));
 const linkedRefs=new Set(automaticSourceRefs(project,phase,id));
 const refs=new Set([...getProductSources(project,phase,id),...autoRefs]);
 const available=availableProductSources(project,phase,id);
 const selected=available.filter(s=>refs.has(s.ref)).map(s=>({...s,automatic:autoRefs.has(s.ref)||linkedRefs.has(s.ref),roles:getSourceRoles(project,phase,id,s.ref),usability:sourceUsability(s,{afterRead})}));
 const explicit=item.requirements.filter(key=>sourceRequirements.has(key));
 const groups=productDependencies(phase,item);
 const sourceState=matches=>matches.some(s=>s.usability==='available')?'available':matches.some(s=>s.usability==='pending')?'pending':'missing';
 const roleMap=project.context?.productSourceRoles?.[productKey(project,phase,id)]||{};
 const ownSources=selected.filter(s=>sourceRepresents(project,s,id,project.activeCourseId));
 const candidateMatches=key=>{
  const assigned=selected.filter(s=>s.roles.includes(key));
  if(assigned.length||Object.hasOwn(roleMap,key))return {matches:assigned,inferred:false};
  const matches=selected.filter(s=>!autoRefs.has(s.ref)&&!s.roles.length&&!s.productLinks?.length);
  return {matches,inferred:matches.length>0};
 };
 const unique=list=>[...new Map(list.map(s=>[s.ref,s])).values()];
 const sources=explicit.map(key=>{
  const candidate=candidateMatches(key);
  // A classified national profile may supply original qualification goals.
  // It is a candidate, not an assertion that all official text is complete.
  const relevant=key==='Officieel landelijk profiel'?ownSources:key==='Officiële doeltekst en bron'?selected.filter(s=>['landelijk-opleidingsprofiel','landelijke-doelen'].some(id=>sourceRepresents(project,s,id,null))):ownSources;
  const matches=unique([...relevant,...candidate.matches]);
  return {key,label:requirementName(key,project.sector),matches,inferred:candidate.inferred||relevant.length>0,state:sourceState(matches),optional:false};
 });
 for(const i of derived.filter(i=>i.requiresEvidence)){
  const assigned=selected.filter(s=>s.roles.includes(i.key));
  const matches=assigned.length||Object.hasOwn(roleMap,i.key)?assigned:selected;
  sources.push({key:i.key,label:i.label,matches,inferred:!assigned.length&&matches.length>0,state:i.available?'available':sourceState(matches),optional:i.optional,fromLegacy:i.available,derived:true});
 }
 const products=groups.map(group=>{
  const members=deps.filter(d=>group.ids.includes(d.id)).map(d=>{
   const existingSources=selected.filter(s=>sourceRepresents(project,s,d.id,d.courseId));
   return {...d,existingSources,sourceState:sourceState(existingSources)};
  });
  const complete=group.mode==='any'?members.some(d=>d.value):members.length>0&&members.every(d=>d.value);
  const states=members.map(d=>d.value?'available':d.sourceState);
  const typedState=group.mode==='any'?(states.includes('available')?'available':states.includes('pending')?'pending':'missing'):(states.length&&states.every(s=>s==='available')?'available':states.length&&!states.includes('missing')?'pending':'missing');
  const candidate=complete?{matches:[],inferred:false}:group.key==='Landelijk opleidingsprofiel'?{matches:selected.filter(s=>s.roles.includes(group.key)),inferred:false}:candidateMatches(group.key);
  const typed=members.flatMap(d=>d.existingSources);
  const matches=unique([...typed,...candidate.matches]);
  const fallback=sourceState(candidate.matches.filter(s=>!members.some(d=>sourceRepresents(project,s,d.id,d.courseId))));
  const state=complete||typedState==='available'||fallback==='available'?'available':typedState==='pending'||fallback==='pending'?'pending':'missing';
  return {key:group.key,label:requirementName(group.key,project.sector),members,mode:group.mode,optional:group.optional,complete,matches,inferred:candidate.inferred,state,existingProvided:typedState==='available'&&!complete};
 });
 const missingGroups=[...sources.filter(s=>!s.optional&&s.state==='missing'),...products.filter(g=>!g.optional&&g.state==='missing')];
 const represented=new Set(missingGroups.filter(g=>!g.inferred).flatMap(g=>g.matches.map(s=>s.ref)));
 const missing=[...inputs.filter(i=>!i.available&&!i.optional).map(i=>({type:'input',key:i.key,label:i.label})),...sources.filter(s=>!s.optional&&s.state==='missing').map(s=>({type:'source',key:s.key,label:s.label})),...products.filter(g=>!g.optional&&g.state==='missing').map(g=>({type:'product',key:g.key,label:g.label})),...selected.filter(s=>s.usability==='missing'&&!represented.has(s.ref)).map(s=>({type:'selectedSource',key:s.ref,label:'Inhoud van '+s.title}))];
 const pending=[...sources,...products].filter(g=>g.state==='pending');
 return {inputs,derived,products,sources,available,selected,missing,pending,existingSources:ownSources};
}
export function selectedSourceEntries(project,phase,catalogId){
 const refs=getProductSources(project,phase,catalogId);
 return sourceEntries(project).filter(s=>refs.includes(s.ref));
}
export function sourceEntryMarkdown(project,entry){
 return '### '+entry.title+'\n\n**Type:** '+(entry.productLabel?'Bestaand product':entry.kind)+'\n\n'+(entry.productLabel?(entry.productLinks?.length>1?'**Producten:** ':'**Product:** ')+entry.productLabel+'\n\n':'')+'**Fase:** '+phaseName(entry.phase,project.sector)+'\n\n'+
 (entry.importedFrom?'**Overgenomen uit project:** '+entry.importedFrom.projectName+' ('+entry.importedFrom.projectYear+')\n\n':'')+(entry.url?'**URL:** '+entry.url+'\n\n':'')+(entry.note?'**Toelichting:** '+entry.note+'\n\n':'')+
 ('**Status:** '+sourceStatus(entry)+'\n\n')+
 (entry.online?.status==='read'?'**'+(entry.online.method==='direct'?'Opgehaalde brontekst':'Online bronnotities')+':**\n\n'+markdownToProse(entry.online.notes)+'\n\n':'')+
 (entry.discovery?'**Online zoekinformatie:** '+entry.discovery.query+'\n\n'+entry.discovery.documents.map(d=>'**'+d.title+'**\n\n'+d.url+'\n\n'+(d.match==='title-match'?'Titel komt overeen; controleer document en versie.':'Aanvullende gevonden bron; controleer toepasbaarheid.')+'\n\nOpgehaald of gecontroleerd: '+(d.checkedAt||entry.discovery.checkedAt)+'\n\n'+(d.notes?markdownToProse(d.notes):'Inhoud niet opgehaald.')+'\n\n').join(''):'')+
 (entry.content?entry.content+'\n\n':'');
}
export function sourceMarkdown(project){
 const entries=sourceEntries(project);
 return '# Bronnen\n\n'+projectMarkdown(project).replace('# Projectgegevens\n\n','')+'\n'+
 (entries.length?entries.map(s=>sourceEntryMarkdown(project,s)).join('\n'):'Nog geen bronnen toegevoegd.\n');
}
export function saveProduct(project,type,title,markdown){
 const old=project.products.find(x=>x.type===type);
 if(old?.title===title&&old?.markdown===markdown)return project;
 const product={id:old?.id||uid(),type,phase:'start',title,markdown,status:'concept',updatedAt:now()};
 return {...project,products:[...project.products.filter(x=>x.type!==type),product],updatedAt:now()};
}
// Context fields remain distinct from product results. Product dependencies
// always read the current canonical product, even across phases.
const inputGroup = key => ['Cursusnaam','Leerjaar','Toetsbeleid','Beginsituatie','Doelgroep','Doelgroep en niveau','Omvang','Cohort','Cohort of geldigheidsjaar','Tijd en middelen'].includes(key);
export function canonicalProduct(project,id,courseId=project.activeCourseId){
 const location=productLocation(id);if(!location)return null;
 return getPhaseProduct(project,location.phase,id,courseId);
}
export function dependencyResults(project,phase,item,courseId=project.activeCourseId){
 return requiredProductIds(phase,item).flatMap(id=>{
  const location=productLocation(id),scoped=courseScoped(location.phase);
  const scopes=scoped&&!courseScoped(phase)&&(project.courses||[]).length?project.courses.map(c=>c.id):[courseId];
  return scopes.map(cid=>{
   const product=canonicalProduct(project,id,cid),course=scoped?(project.courses||[]).find(c=>c.id===cid):null;
   return {id,phase:location.phase,courseId:scoped?cid:null,title:productName(location.item,project.sector)+(course?' · '+course.code+' '+course.name:''),value:clean(product?.result),ref:product?'product:'+product.id:null};
  });
 });
}
export function requirementValue(project,phase,key){
 const dependency=Object.hasOwn(productRequirements,key)?productRequirements[key]:null;
 if(dependency){
  const available=dependency.ids.map(id=>({location:productLocation(id),product:canonicalProduct(project,id)})).filter(({location,product})=>location&&phaseIndex(location.phase)<=phaseIndex(phase)&&clean(product?.result));
  return {value:available.map(({product})=>product.result).join('\n\n'),from:available.length?available[0].location.phase:null};
 }
 if(sourceRequirements.has(key))return {value:project.sources.map(s=>s.title).join('\n'),from:project.sources.length?'start':null};
 const course=courseScoped(phase)?selectedCourse(project):null;
 if(course&&['Cursusnaam','Leerjaar','Omvang'].includes(key))return {value:course[{Cursusnaam:'name',Leerjaar:'year',Omvang:'load'}[key]]||'',from:phase};
 const saved=project.context?.phaseInputs||{};
 const own=saved[phaseKey(project,phase)];
 if(own&&Object.hasOwn(own,key)&&typeof own[key]==='string')return {value:own[key],from:phase};
 if(inputGroup(key)){
  const index=phases.findIndex(x=>x.id===phase);
  for(const previous of phases.slice(0,index).reverse()){
   const value=saved[phaseKey(project,previous.id)]?.[key];
   if(typeof value==='string'&&value.trim())return {value,from:previous.id};
  }
 }
 if(key==='Ontwerpvraag'&&clean(project.context?.designQuestion))return {value:project.context.designQuestion,from:'start'};
 return {value:'',from:null};
}
export function setRequirement(project,phase,key,value){
 if(!catalog[phase]?.some(x=>x.requirements.includes(key)))throw Error('Onbekende informatievereiste.');
 const dependency=Object.hasOwn(productRequirements,key)?productRequirements[key]:null;
 if(dependency){
  if(dependency.ids.length!==1)throw Error('Vul de afzonderlijke producten in.');
  const id=dependency.ids[0],location=productLocation(id);
  if(phaseIndex(location.phase)>phaseIndex(phase))throw Error('Dit product hoort bij een volgende fase.');
  return savePhaseProduct(project,location.phase,id,String(value));
 }
 if(sourceRequirements.has(key))throw Error('Voeg de informatie toe bij Bronnen.');
 const inputs=project.context?.phaseInputs||{};
 return {...project,context:{...project.context,phaseInputs:{...inputs,[phaseKey(project,phase)]:{...inputs[phaseKey(project,phase)],[key]:String(value)}}},updatedAt:now()};
}
export function requirementSections(phase,selected,project=null){
 const options=catalog[phase]||[], chosen=options.filter(p=>selected.includes(p.id));
 const common=new Set(['Doelgroep en niveau','Cursusnaam','Leerjaar','Toetsbeleid','Cohort of geldigheidsjaar','Doelgroep','Omvang','Voorkennis','Tijd en middelen']);
 const requirements=item=>inputRequirements(item).filter(k=>!(project&&courseScoped(phase)&&selectedCourse(project)&&['Cursusnaam','Leerjaar','Omvang'].includes(k))&&!(k==='Beoogd eindniveau'&&project&&programmeDetails(project.sector,project.programme)));
 const all=[...new Set(chosen.flatMap(requirements))];
 const general=all.filter(key=>common.has(key)||options.filter(p=>inputRequirements(p).includes(key)).length>1);
 return {general,products:chosen.map(product=>({...product,requirements:requirements(product),specific:requirements(product).filter(key=>!general.includes(key)),dependencies:productDependencies(phase,product)}))};
}
// On import/open, migrate old duplicate inputs once. Unambiguous text can seed
// an empty canonical product. Never replace an existing product or guess how
// a combined field should be split; retain different values as project sources.
export function migrateProductInputs(project){
 if(!sectors[project.sector])return project;
 const inputs=project.context?.phaseInputs||{},retained={},legacy=[],groups=new Map();
 for(const [phase,fields] of Object.entries(inputs)){
  if(!fields||typeof fields!=='object')continue;
  if(phase.includes(':')){retained[phase]=fields;continue;}
  retained[phase]={};
  for(const [key,value] of Object.entries(fields)){
   const dependency=Object.hasOwn(productRequirements,key)?productRequirements[key]:null,isSource=sourceRequirements.has(key);
   if(!dependency&&!isSource){retained[phase][key]=value;continue;}
   if(!clean(value))continue;
   const record={phase,key,value:String(value)};
   legacy.push(record);
   if(dependency?.ids.length===1){
    const id=dependency.ids[0];
    if(id==='opleidingsplan'&&key!=='Opleidingsplan')continue;
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id).push(record);
   }
  }
 }
 if(!legacy.length)return project;
 let next={...project,context:{...project.context,phaseInputs:retained,legacyProductInputs:[...(Array.isArray(project.context?.legacyProductInputs)?project.context.legacyProductInputs:[]),...legacy]}};
 const consumed=new Set();
 for(const [id,records] of groups){
  const location=productLocation(id),existing=canonicalProduct(next,id);
  const values=[...new Set(records.map(r=>r.value.trim()))];
  if(!clean(existing?.result)&&values.length===1){
   next=savePhaseProduct(next,location.phase,id,records[0].value);
   next={...next,planned:{...next.planned,[location.phase]:[...new Set([...(next.planned[location.phase]||[]),id])]}};
   records.forEach(r=>consumed.add(r));
  }else if(clean(existing?.result)){
   records.filter(r=>r.value.trim()===existing.result.trim()).forEach(r=>consumed.add(r));
  }
 }
 for(const r of legacy){
  if(consumed.has(r))continue;
  const title='Overgenomen invoer: '+requirementName(r.key,project.sector)+' ('+phaseName(r.phase,project.sector)+')';
  if(next.sources.some(s=>s.title===title&&s.content===r.value))continue;
  const singleUrl=safeSourceUrl(r.value.trim()),isUrl=Boolean(singleUrl)&&!/[\s]/.test(r.value.trim());
  next=saveSource(next,r.phase,{title,url:isUrl?singleUrl:'',content:isUrl?'':r.value,note:'Eerdere invoer; controleer en gebruik als bron. Bestaande productresultaten zijn niet gewijzigd.',autoRead:false});
  const ref='source:'+next.sources.at(-1).id;
  if(productRequirements[r.key]?.ids.includes('opleidingsplan'))next=chooseProductSource(next,'opleiding','opleidingsplan',ref,true);
  if(sourceRequirements.has(r.key))for(const item of catalog[r.phase]||[]){
   if(!item.requirements.includes(r.key))continue;
   next=assignSourceRole(next,r.phase,item.id,ref,r.key);
  }
 }
 return next;
}
export function productMarkdown(project,phase,item,result){
 const text=formatProductMarkdown(result).trim();
 const title=productName(item,project.sector);
 // Markdown export is the publishable product. Fields, sources and warnings are kept in JSON.
 return (text.startsWith('# ')?text:'# '+title+(text?'\n\n'+text:''))+'\n';
}
export function savePhaseProduct(project,phase,itemId,result){
 const item=catalog[phase]?.find(x=>x.id===itemId);
 if(!item)throw Error('Onbekend product.');
 const old=getPhaseProduct(project,phase,itemId);
 result=formatProductMarkdown(result);
 const title=productName(item,project.sector);
 const markdown=productMarkdown(project,phase,item,String(result));
 if(old?.title===title&&old?.result===String(result)&&old?.markdown===markdown)return project;
 const product={id:old?.id||uid(),type:'phase-product',phase,...(courseScoped(phase)&&project.activeCourseId?{courseId:project.activeCourseId}:{}),catalogId:itemId,title,result:String(result),markdown,status:'concept',updatedAt:now()};
 return {...project,products:[...project.products.filter(x=>x!==old),product],updatedAt:now()};
}
export function refreshPhaseProducts(project){
 return {...project,products:project.products.map(prod=>{
  const item=catalog[prod.phase]?.find(x=>x.id===prod.catalogId);
  if(!item||typeof prod.result!=='string')return prod;
  const title=productName(item,project.sector);
  let result=formatProductMarkdown(prod.result);
  if(prod.phase==='instelling'&&['visie','missie'].includes(prod.catalogId)){
   const old=prod.catalogId==='visie'?'Visie':'Missie';
   result=result.replace(new RegExp('^(# '+old+'|## (?:Onderbouwing|Referenties) '+old+')(?=\\s*$)','gm'),heading=>heading.slice(0,-old.length)+title);
  }
  const markdown=productMarkdown(project,prod.phase,item,result);
  return title===prod.title&&markdown===prod.markdown&&result===prod.result?prod:{...prod,title,result,markdown,updatedAt:now()};
 })};
}
// Version dates and revision numbers remain stable for unchanged exports.
export function versionDate(date=new Date()){
 return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Amsterdam',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
}
function fingerprint(text){
 let a=2166136261,b=0x9e3779b9;
 for(let i=0;i<text.length;i++){a=Math.imul(a^text.charCodeAt(i),16777619);b=Math.imul(b^text.charCodeAt(i),0x85ebca6b);}
 return text.length+':'+(a>>>0).toString(16)+':'+(b>>>0).toString(16);
}
export function exportContent(project){
 const {exportVersions,...content}=project;
 return JSON.stringify(content,null,2);
}
export function registerExport(project,key,content,date=versionDate()){
 const previous=project.exportVersions?.[key],hash=fingerprint(content);
 if(previous?.hash===hash&&Number.isInteger(previous.version)&&previous.version>0&&/^\d{4}-\d{2}-\d{2}$/.test(previous.date))return {project,info:previous};
 const info={date,version:Number.isInteger(previous?.version)&&previous.version>0?previous.version+1:1,hash};
 return {project:{...project,exportVersions:{...project.exportVersions,[key]:info}},info};
}
export function filename(project,title,extension,info={date:versionDate(),version:1}){
 const safe=value=>String(value??'').replace(/[<>:"/\\|?*\x00-\x1f]/g,' ').replace(/\s+/g,' ').trim().replace(/\.+$/,'');
 const sector=sectors[project.sector]?.name||safe(project.sector).toUpperCase();
 const name=safe(project.name).slice(0,100),label=safe(title).toLocaleLowerCase('nl-NL').slice(0,75);
 return [info.date,sector,name,project.year,label,'v'+String(info.version).padStart(2,'0')].filter(Boolean).join(' ')+'.'+extension;
}
