import {safeSourceUrl,onlineRecord,sourceStatus} from './sources.js?v=12';
import {sectors, phases, catalog, productName, phaseName, requirementName, productRequirements, sourceRequirements, productLocation, inputRequirements, productDependencies, requiredProductIds} from './catalog.js?v=12';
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
export function createProject(sector,name,year){
 return {schemaVersion:2,id:uid(),...validateDetails(sector,name,year),createdAt:now(),updatedAt:now(),activePhase:'start',planned:{},products:[],context:{},sources:[],goals:[],relationships:[]};
}
export function updateDetails(project,sector,name,year){return {...project,...validateDetails(sector,name,year),updatedAt:now()}}
export function projectTitle(project){return project.name||'Naamloos project'}
export function validateProject(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Dit JSON bestand bevat geen geldig CRCPLNNR project.');
 if(raw.schemaVersion===1) return migrateLegacy(raw);
 if(raw.schemaVersion!==2||typeof raw.id!=='string'||!raw.id||!Array.isArray(raw.products))throw Error('Dit JSON formaat wordt niet ondersteund.');
 // Incomplete migrated projects may be completed on opening.
 if(!raw.legacy)validateDetails(raw.sector,raw.name,raw.year);
 else if(!clean(raw.name))throw Error('Projectnaam ontbreekt.');
 for(const prod of raw.products){if(!prod||typeof prod.id!=='string'||typeof prod.type!=='string'||typeof prod.title!=='string'||typeof prod.markdown!=='string')throw Error('Een product in het bestand heeft een ongeldig formaat.')}
 const validPhases=phases.map(x=>x.id);const planned={};
 if(raw.planned&&typeof raw.planned==='object')for(const [id,items] of Object.entries(raw.planned)){if(validPhases.includes(id)&&Array.isArray(items))planned[id]=items.filter(x=>catalog[id]?.some(p=>p.id===x));}
 return migrateProductInputs({...raw,planned,activePhase:validPhases.includes(raw.activePhase)?raw.activePhase:'start',context:raw.context&&typeof raw.context==='object'?raw.context:{},sources:Array.isArray(raw.sources)?raw.sources.filter(s=>s&&typeof s.id==='string'&&typeof s.title==='string'):[],goals:Array.isArray(raw.goals)?raw.goals:[],relationships:Array.isArray(raw.relationships)?raw.relationships:[]});
}
export function migrateLegacy(raw){
 if(raw.schemaVersion!==1||typeof raw.id!=='string'||!raw.id||!clean(raw.title)||!Array.isArray(raw.records))throw Error('Dit oudere project kan niet worden geopend.');
 let name=clean(raw.programmeName)||clean(raw.title),sector=clean(raw.sector),year=validYear(raw.year)?String(raw.year):'';
 const products=raw.records.filter(r=>r&&typeof r==='object'&&[r.result,r.goals,r.sources,r.context,r.courseGoals,r.programmeGoals].some(v=>clean(v))).map((r,i)=>{
  const title=clean(r.title)||'Geïmporteerd product';
  const fields=[['Context',r.context],['Doelen',r.goals],['Opleidingsdoelen',r.programmeGoals],['Cursusdoelen',r.courseGoals],['Cursusnaam',r.courseName],['Leerjaar',r.learningYear],['Bronnen',r.sources],['Resultaat',r.result],['Review',r.review]];
  return {id:clean(r.id)||'legacy-'+i,type:'legacy',phase:phases.some(x=>x.id===r.level)?r.level:'start',title,markdown:'# '+title+'\n\n'+fields.filter(([,v])=>clean(v)).map(([k,v])=>'## '+k+'\n\n'+v).join('\n\n')+'\n',status:clean(r.status)||'concept',updatedAt:clean(r.updated)||now()};
 });
 return {schemaVersion:2,id:raw.id,name,sector,year,createdAt:now(),updatedAt:now(),activePhase:'start',planned:{},products,context:{legacyContext:clean(raw.context),strategicThemes:clean(raw.strategicThemes)},sources:[],goals:Array.isArray(raw.goalRegistry)?raw.goalRegistry:[],relationships:[],legacy:raw};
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
export function persist(storage,projects,activeId){storage.setItem(STORAGE_KEY,JSON.stringify({projects,activeId}));}
export function setPlan(project,phase,items){
 const allowed=catalog[phase]||[];
 const chosen=Array.from(new Set(items.filter(id=>allowed.some(x=>x.id===id))));
 return {...project,planned:{...project.planned,[phase]:chosen},activePhase:phase,updatedAt:now()};
}
export function projectMarkdown(project){
 return '# Projectgegevens\n\n**'+(sectors[project.sector]?.label||'Opleiding')+':** '+project.name+'\n\n**Sector:** '+(sectors[project.sector]?.name||project.sector)+'\n\n**Jaar:** '+(project.year||'Niet ingevuld')+'\n';
}
export function startplanMarkdown(project,goal){
 const selections=Object.entries(project.planned).filter(([,ids])=>ids.length).map(([id,ids])=>'**'+phaseName(id,project.sector)+'**\n\n'+ids.map(key=>'* '+productName(catalog[id].find(x=>x.id===key),project.sector)).join('\n')).join('\n\n');
 return '# Startplan\n\n'+projectMarkdown(project).replace('# Projectgegevens\n\n','')+'\n## Ontwerpvraag\n\n'+goal+'\n\n## Gekozen producten\n\n'+(selections||'Nog niet gekozen.')+'\n';
}
// The shared register contains supplied sources and completed product content.
const phaseIndex=id=>phases.findIndex(x=>x.id===id);
export function saveSource(project,phase,data,id=null){
 const title=clean(data.title);
 if(!title)throw Error('Vul de titel van de bron in.');
 const old=id?project.sources.find(s=>s.id===id):null;
 if(id&&!old)throw Error('Deze bron bestaat niet meer.');
 const url=clean(data.url);
 if(url){let parsed;try{parsed=new URL(url)}catch{throw Error('Vul een geldige URL in.');}if(!safeSourceUrl(url))throw Error('Gebruik een HTTP of HTTPS URL zonder inloggegevens.');}
 const source={...old,id:old?.id||uid(),title,url,note:clean(data.note),content:typeof data.content==='string'?data.content:'',phase:old?.phase||phase,autoRead:data.autoRead!==false,online:onlineRecord({...data,url})||onlineRecord({...old,url})||null,status:old?.status||'aangeleverd',createdAt:old?.createdAt||now(),updatedAt:now()};
 return {...project,sources:old?project.sources.map(s=>s.id===old.id?source:s):[...project.sources,source],updatedAt:now()};
}
export function updateSourceOnline(project,id,url,online){
 const source=project.sources.find(s=>s.id===id);
 if(!source||safeSourceUrl(source.url)!==safeSourceUrl(url))return project;
 return {...project,sources:project.sources.map(s=>s.id===id?{...s,online,updatedAt:now()}:s),updatedAt:now()};
}
export function removeSource(project,id){
 const links=project.context?.productSources||{};
 const productSources=Object.fromEntries(Object.entries(links).map(([key,refs])=>[key,Array.isArray(refs)?refs.filter(ref=>ref!=='source:'+id):[]]));
 return {...project,sources:project.sources.filter(s=>s.id!==id),context:{...project.context,productSources},updatedAt:now()};
}
export function editLegacyProduct(project,id,title,markdown){
 if(!clean(title))throw Error('Vul de titel van het product in.');
 return {...project,products:project.products.map(prod=>prod.id===id&&prod.type==='legacy'?{...prod,title:clean(title),markdown:String(markdown),updatedAt:now()}:prod),updatedAt:now()};
}
export function sourceEntries(project){
 const external=project.sources.map(s=>({ref:'source:'+s.id,title:s.title,kind:'Bron',phase:s.phase||'start',url:s.url||'',note:s.note||'',content:s.content||'',autoRead:s.autoRead!==false,online:onlineRecord(s),updatedAt:s.updatedAt||''}));
 const internal=project.products.filter(p=>(p.type==='phase-product'&&clean(p.result))||(p.type==='legacy'&&clean(p.markdown))).map(p=>({ref:'product:'+p.id,title:p.title,kind:'Product',phase:p.phase||'start',catalogId:p.catalogId,content:p.type==='legacy'?p.markdown:p.result,updatedAt:p.updatedAt||''}));
 return [...external,...internal];
}
const productKey=(phase,catalogId)=>phase+':'+catalogId;
export function getProductSources(project,phase,catalogId){
 const refs=project.context?.productSources?.[productKey(phase,catalogId)];
 return Array.isArray(refs)?refs.filter(ref=>typeof ref==='string'):[];
}
function hasSourcePath(project,entry,goal,visited=new Set()){
 if(entry.kind!=='Product'||!entry.catalogId)return false;
 const key=productKey(entry.phase,entry.catalogId);
 if(key===goal)return true;
 if(visited.has(key))return false;
 visited.add(key);
 const item=catalog[entry.phase]?.find(p=>p.id===entry.catalogId);
 if(item)for(const d of dependencyResults(project,entry.phase,item)){
  if(d.phase+':'+d.id===goal)return true;
  const next=sourceEntries(project).find(s=>s.ref===d.ref);
  if(next&&hasSourcePath(project,next,goal,visited))return true;
 }
 for(const ref of getProductSources(project,entry.phase,entry.catalogId)){
  const next=sourceEntries(project).find(s=>s.ref===ref);
  if(next&&hasSourcePath(project,next,goal,visited))return true;
 }
 return false;
}
export function availableProductSources(project,phase,catalogId){
 const goal=productKey(phase,catalogId);
 return sourceEntries(project).filter(entry=>entry.kind==='Bron'||(phaseIndex(entry.phase)<=phaseIndex(phase)&&!hasSourcePath(project,entry,goal)));
}
export function setProductSources(project,phase,catalogId,refs){
 if(!catalog[phase]?.some(p=>p.id===catalogId))throw Error('Onbekend product.');
 const allowed=new Set(availableProductSources(project,phase,catalogId).map(s=>s.ref));
 const selected=[...new Set(refs.filter(ref=>allowed.has(ref)))];
 const productSources={...project.context?.productSources,[productKey(phase,catalogId)]:selected};
 return {...project,context:{...project.context,productSources},updatedAt:now()};
}
export function selectedSourceEntries(project,phase,catalogId){
 const refs=getProductSources(project,phase,catalogId);
 return sourceEntries(project).filter(s=>refs.includes(s.ref));
}
function sourceEntryMarkdown(project,entry){
 return '### '+entry.title+'\n\n**Type:** '+entry.kind+'\n\n**Fase:** '+phaseName(entry.phase,project.sector)+'\n\n'+
 (entry.url?'**URL:** '+entry.url+'\n\n':'')+(entry.note?'**Toelichting:** '+entry.note+'\n\n':'')+
 ('**Status:** '+sourceStatus(entry)+'\n\n')+
 (entry.online?.status==='read'?'**Online bronnotities:**\n\n'+entry.online.notes+'\n\n':'')+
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
export function canonicalProduct(project,id){
 const location=productLocation(id);if(!location)return null;
 return project.products.find(p=>p.type==='phase-product'&&p.phase===location.phase&&p.catalogId===id)||null;
}
export function dependencyResults(project,phase,item){
 return requiredProductIds(phase,item).map(id=>{
  const location=productLocation(id),product=canonicalProduct(project,id);
  return {id,phase:location.phase,title:productName(location.item,project.sector),value:clean(product?.result),ref:product?'product:'+product.id:null};
 });
}
export function requirementValue(project,phase,key){
 const dependency=Object.hasOwn(productRequirements,key)?productRequirements[key]:null;
 if(dependency){
  const available=dependency.ids.map(id=>({location:productLocation(id),product:canonicalProduct(project,id)})).filter(({location,product})=>location&&phaseIndex(location.phase)<=phaseIndex(phase)&&clean(product?.result));
  return {value:available.map(({product})=>product.result).join('\n\n'),from:available.length?available[0].location.phase:null};
 }
 if(sourceRequirements.has(key))return {value:project.sources.map(s=>s.title).join('\n'),from:project.sources.length?'start':null};
 const saved=project.context?.phaseInputs||{};
 const own=saved[phase];
 if(own&&Object.hasOwn(own,key)&&typeof own[key]==='string')return {value:own[key],from:phase};
 if(inputGroup(key)){
  const index=phases.findIndex(x=>x.id===phase);
  for(const previous of phases.slice(0,index).reverse()){
   const value=saved[previous.id]?.[key];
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
 return {...project,context:{...project.context,phaseInputs:{...inputs,[phase]:{...inputs[phase],[key]:String(value)}}},updatedAt:now()};
}
export function requirementSections(phase,selected){
 const options=catalog[phase]||[], chosen=options.filter(p=>selected.includes(p.id));
 const common=new Set(['Doelgroep en niveau','Cursusnaam','Leerjaar','Toetsbeleid','Cohort of geldigheidsjaar','Doelgroep','Omvang','Voorkennis','Tijd en middelen']);
 const all=[...new Set(chosen.flatMap(inputRequirements))];
 const general=all.filter(key=>common.has(key)||options.filter(p=>inputRequirements(p).includes(key)).length>1);
 return {general,products:chosen.map(product=>({...product,requirements:inputRequirements(product),specific:inputRequirements(product).filter(key=>!general.includes(key)),dependencies:productDependencies(phase,product)}))};
}
// On import/open, migrate old duplicate inputs once. Unambiguous text can seed
// an empty canonical product. Never replace an existing product or guess how
// a combined field should be split; retain different values as project sources.
export function migrateProductInputs(project){
 if(!sectors[project.sector])return project;
 const inputs=project.context?.phaseInputs||{},retained={},legacy=[],groups=new Map();
 for(const [phase,fields] of Object.entries(inputs)){
  if(!fields||typeof fields!=='object')continue;
  retained[phase]={};
  for(const [key,value] of Object.entries(fields)){
   const dependency=Object.hasOwn(productRequirements,key)?productRequirements[key]:null,isSource=sourceRequirements.has(key);
   if(!dependency&&!isSource){retained[phase][key]=value;continue;}
   if(!clean(value))continue;
   const record={phase,key,value:String(value)};
   legacy.push(record);
   if(dependency?.ids.length===1){
    const id=dependency.ids[0];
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
  if(sourceRequirements.has(r.key))for(const item of catalog[r.phase]||[]){
   if(!item.requirements.includes(r.key))continue;
   next=setProductSources(next,r.phase,item.id,[...getProductSources(next,r.phase,item.id),ref]);
  }
 }
 return next;
}
export function productMarkdown(project,phase,item,result){
 const text=String(result??'').trim();
 const title=productName(item,project.sector);
 // Markdown export is the publishable product. Fields, sources and warnings are kept in JSON.
 return (text.startsWith('# ')?text:'# '+title+(text?'\n\n'+text:''))+'\n';
}
export function savePhaseProduct(project,phase,itemId,result){
 const item=catalog[phase]?.find(x=>x.id===itemId);
 if(!item)throw Error('Onbekend product.');
 const old=project.products.find(x=>x.phase===phase&&x.catalogId===itemId);
 const title=productName(item,project.sector);
 const markdown=productMarkdown(project,phase,item,String(result));
 if(old?.title===title&&old?.result===String(result)&&old?.markdown===markdown)return project;
 const product={id:old?.id||uid(),type:'phase-product',phase,catalogId:itemId,title,result:String(result),markdown,status:'concept',updatedAt:now()};
 return {...project,products:[...project.products.filter(x=>x!==old),product],updatedAt:now()};
}
export function refreshPhaseProducts(project){
 return {...project,products:project.products.map(prod=>{
  const item=catalog[prod.phase]?.find(x=>x.id===prod.catalogId);
  if(!item||typeof prod.result!=='string')return prod;
  const title=productName(item,project.sector),markdown=productMarkdown(project,prod.phase,item,prod.result);
  return title===prod.title&&markdown===prod.markdown?prod:{...prod,title,markdown,updatedAt:now()};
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
