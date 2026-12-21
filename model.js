import {sectors, phases, catalog, productName, phaseName, requirementName} from './catalog.js?v=5';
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
 return {...raw,planned,activePhase:validPhases.includes(raw.activePhase)?raw.activePhase:'start',context:raw.context&&typeof raw.context==='object'?raw.context:{},sources:Array.isArray(raw.sources)?raw.sources:[],goals:Array.isArray(raw.goals)?raw.goals:[],relationships:Array.isArray(raw.relationships)?raw.relationships:[]};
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
export function sourceMarkdown(project){
 return '# Bronnenregister\n\n'+projectMarkdown(project).replace('# Projectgegevens\n\n','')+'\n'+project.sources.map(s=>'## '+s.title+'\n\n'+(s.url?'**URL:** '+s.url+'\n\n':'')+(s.note?'**Toelichting:** '+s.note+'\n\n':'')+'**Status:** Aangeleverd, niet gecontroleerd.').join('\n\n')+'\n';
}
export function saveProduct(project,type,title,markdown){
 const old=project.products.find(x=>x.type===type);
 const product={id:old?.id||uid(),type,phase:'start',title,markdown,status:'concept',updatedAt:now()};
 return {...project,products:[...project.products.filter(x=>x.type!==type),product],updatedAt:now()};
}
// Inputs are saved per phase. Earlier matching information can be edited locally
// without changing the source phase or applying it to unrelated project contexts.
const inputGroup = key => ['Landelijke doelen','Strategische thema’s','Opleidingsdoelen','Cursusdoelen','Cursusnaam','Leerjaar','Toetsbeleid','Relevante bronnen','Bronnenregister','Toetsvorm','Toetsplan','Toetsmatrijs','Lesdoelen','Onderwerpen','Beginsituatie','KVA'].includes(key);
export function requirementValue(project,phase,key){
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
 const matchingProductId={'Landelijke doelen':'landelijke-doelen','Opleidingsdoelen':'opleidingsdoelen','Cursusdoelen':'cursusdoelen','Strategische thema’s':'themas','Toetsplan':'toetsplan','Toetsvorm':'toetsvorm','Toetsmatrijs':'toetsmatrijs','Lesdoelen':'lesdoelen','Leerlijnen':'leerlijnen','Onderwerpen':'onderwerpen'}[key];
 if(matchingProductId){
  const prod=project.products.find(x=>x.catalogId===matchingProductId&&typeof x.result==='string'&&x.result.trim()&&phases.findIndex(y=>y.id===x.phase)<=phases.findIndex(y=>y.id===phase));
  if(prod)return {value:prod.result,from:prod.phase};
 }
 if(['Bronnenregister','Relevante bronnen'].includes(key)&&project.sources.length)return {value:project.sources.map(s=>s.title+(s.url?' | '+s.url:'')).join('\n'),from:'start'};
 if(key==='Ontwerpvraag'&&clean(project.context?.designQuestion))return {value:project.context.designQuestion,from:'start'};
 return {value:'',from:null};
}
export function setRequirement(project,phase,key,value){
 if(!catalog[phase]?.some(x=>x.requirements.includes(key)))throw Error('Onbekende informatievereiste.');
 const inputs=project.context?.phaseInputs||{};
 return {...project,context:{...project.context,phaseInputs:{...inputs,[phase]:{...inputs[phase],[key]:String(value)}}},updatedAt:now()};
}
export function requirementSections(phase,selected){
 const options=catalog[phase]||[], chosen=options.filter(p=>selected.includes(p.id));
 const common=new Set(['Doelgroep en niveau','Landelijke doelen','Strategische thema’s','Opleidingsdoelen','Cursusdoelen','Cursusnaam','Leerjaar','Toetsbeleid','Cohort of geldigheidsjaar','Doelgroep','Omvang','Lesdoelen','Voorkennis','Tijd en middelen','Relevante bronnen','Bronnenregister']);
 const all=[...new Set(chosen.flatMap(p=>p.requirements))];
 const general=all.filter(key=>common.has(key)||options.filter(p=>p.requirements.includes(key)).length>1);
 return {general,products:chosen.map(product=>({...product,specific:product.requirements.filter(key=>!general.includes(key))}))};
}
export function productMarkdown(project,phase,item,result){
 const info=item.requirements.map(key=>{const {value}=requirementValue(project,phase,key);return '**'+requirementName(key,project.sector)+':**\n\n'+(value.trim()||'Nog niet ingevuld.');}).join('\n\n');
 return '# '+productName(item,project.sector)+'\n\n'+projectMarkdown(project).replace('# Projectgegevens\n\n','')+'\n## Vereiste informatie\n\n'+info+'\n\n## Resultaat\n\n'+(result.trim()||'Nog niet uitgewerkt.')+'\n';
}
export function savePhaseProduct(project,phase,itemId,result){
 const item=catalog[phase]?.find(x=>x.id===itemId);
 if(!item)throw Error('Onbekend product.');
 const old=project.products.find(x=>x.phase===phase&&x.catalogId===itemId);
 const title=productName(item,project.sector);
 const product={id:old?.id||uid(),type:'phase-product',phase,catalogId:itemId,title,result:String(result),markdown:productMarkdown(project,phase,item,String(result)),status:'concept',updatedAt:now()};
 return {...project,products:[...project.products.filter(x=>x!==old),product],updatedAt:now()};
}
export function refreshPhaseProducts(project){
 return {...project,products:project.products.map(prod=>{
  const item=catalog[prod.phase]?.find(x=>x.id===prod.catalogId);
  return item&&typeof prod.result==='string'?{...prod,title:productName(item,project.sector),markdown:productMarkdown(project,prod.phase,item,prod.result)}:prod;
 })};
}
export function filename(project,title,extension){return [project.name,project.year,title].filter(Boolean).join('_').replace(/[^\p{L}\p{N}_]+/gu,'_').slice(0,130)+'.'+extension;}
