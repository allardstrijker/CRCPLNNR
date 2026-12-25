import {groupCourses,markdownTree,resultSections} from './course-view.js?v=27';
import {readProjectBackup,writeProjectBackup,newestSnapshot} from './project-storage.js?v=27';
import {requirementGuidance} from './requirements.js?v=27';
import {programmeOptions,requiresProgramme,programmeDetails,programmeYears,programmeSummary,programmeSource} from './programme.js?v=27';
import {safeSourceUrl,onlineEligible,onlineRecord,sourceStatus,needsSourceRetrieval,discoveryRecord,hasDiscoveredContent,onlineContentAvailable,sourceTitleFromUrl} from './sources.js?v=27';
import {markdownToHtml,markdownToProse,normalizeMarkdown,formatProductMarkdown} from './markdown.js?v=27';
import {promptOverride,savePrompt,buildProductPrompt,SYSTEM_INSTRUCTION,composeProductResult,getFollowup,saveFollowup,getProductWarnings,saveProductWarnings} from './prompts.js?v=27';
import {readGeminiSettings,saveGeminiSettings,removeGeminiKey,generateWithGemini,readOnlineSource,readDocumentFile,MAX_SOURCE_BYTES,MODELS} from './gemini.js?v=27';
import {readSearchKey,saveSearchKey,retrieveSource} from './discovery.js?v=27';
import {productGuidance} from './guidance.js?v=27';
import {sectors,phases,catalog,phaseName,productName,requirementName,productLocation,productDependencies} from './catalog.js?v=27';
import {STORAGE_KEY,readLibrary,persist,createProject,updateDetails,validateProject,needsDetails,projectTitle,projectMarkdown,sourceMarkdown,saveProduct,filename,uid,now,requirementValue,setRequirement,migrateProductInputs,savePhaseProduct,refreshPhaseProducts,saveSource,updateSourceOnline,updateSourceDiscovery,sourceSearchContext,sourceProducts,copyProjectSources,sourceEntryMarkdown,removeSource,editLegacyProduct,sourceEntries,availableProductSources,getProductSources,setProductSources,registerExport,exportContent,courseScoped,selectedCourse,phaseKey,getPhaseProduct,saveCourse,addCourses,readCourseProposal,adoptCourseProposal,selectCourse,courseOverview,courseRecordMarkdown,yearPlanMarkdown,migrateCourseScopes,productPreparation,productAvailable,productSourceKeys,getSourceRoles,assignSourceRole,chooseProductSource,saveSourceForProduct} from './model.js?v=27';
const $=id=>document.getElementById(id);
const main=$('main'), top=$('top-actions');
let storage;try{storage=window.localStorage}catch{storage={getItem:()=>null,setItem:()=>{throw Error('Opslag niet beschikbaar')}};}
let startupStorage=storage;
try{
 const backup=await readProjectBackup();
 let local=null;try{local=JSON.parse(storage.getItem(STORAGE_KEY)||'null');}catch{}
 const newest=newestSnapshot(local,backup);
 if(newest&&newest!==local)startupStorage={getItem:k=>k===STORAGE_KEY?JSON.stringify(newest):storage.getItem(k)};
}catch{}
let library=readLibrary(startupStorage), projects=library.projects, active=null, screen='home', phase='start', draft=null, timer;
const opened=new Map();
let sourceDraft=null,legacyDraft=null,courseDraft=null;
let gemini=readGeminiSettings(storage),searchKey=readSearchKey(storage);
const generationJobs=new Map(),generatedDrafts=new Map();
function el(tag,props={},...children){
 const node=document.createElement(tag);
 for(const [key,value] of Object.entries(props)){
  if(key==='class')node.className=value;
  else if(key.startsWith('on'))node.addEventListener(key.slice(2),value);
  else if(key==='checked'||key==='disabled'||key==='required'||key==='open')node[key]=value;
  else if(value!==undefined&&value!==null)node.setAttribute(key,value);
 }
 for(const child of children.flat(Infinity))if(child!==null&&child!==undefined)node.append(child instanceof Node?child:document.createTextNode(String(child)));
 return node;
}
const p=(s,cls)=>el('p',cls?{class:cls}:{},s);
const h=(n,s)=>el('h'+n,{},s);
const btn=(label,fn,kind='')=>el('button',{class:'btn '+kind,type:'button',onclick:fn},label);
const actions=(...children)=>el('div',{class:'actions'},children);
const card=(...children)=>el('section',{class:'card'},children);
const header=(title,desc)=>el('div',{class:'heading'},h(1,title),p(desc));
function notify(message){clearTimeout(timer);const n=$('announcement');n.textContent=message;n.hidden=false;timer=setTimeout(()=>n.hidden=true,5500);}
let lastStorageTime=0;
function store(show=false){
 const savedAt=lastStorageTime=Math.max(Date.now(),lastStorageTime+1),snapshot={projects,activeId:active?.id||null,savedAt};
 let local=false;
 try{persist(storage,projects,snapshot.activeId,savedAt);local=true;if(show)notify('Project opgeslagen op dit apparaat.');}catch{}
 // If the smaller localStorage store is full, the larger IndexedDB copy is
 // authoritative on the next visit. Confirm actual transaction completion.
 writeProjectBackup(snapshot).then(()=>{if(!local&&lastStorageTime===savedAt)notify('Project opgeslagen in de uitgebreide browseropslag.');}).catch(()=>{if(!local&&lastStorageTime===savedAt)notify('Opslaan in de browser is niet gelukt. Sla je projectbestand op.');});
 if(!local)notify('Broninhoud beschikbaar. De uitgebreide browseropslag wordt bijgewerkt.');
 return local;
}
function refreshProducts(project){
 let q=refreshPhaseProducts(migrateCourseScopes(migrateProductInputs(project)));
 if(sourceEntries(q).length||q.products.some(x=>x.type==='sources'))q=saveProduct(q,'sources','Bronnen',sourceMarkdown(q));
 return q;
}
function replaceProject(project,show=false){active=project;projects=projects.map(x=>x.id===project.id?project:x);syncProductAvailability();return store(show);}
function updateStoredProject(project){if(active?.id===project.id)return replaceProject(project);projects=projects.map(x=>x.id===project.id?project:x);return store();}
const projectNeedsDetails=project=>needsDetails(project)||(requiresProgramme(project.sector)&&!programmeDetails(project.sector,project.programme));
const projectDraft=project=>({sector:project.sector,name:project.name,year:project.year,programmeType:project.programme?.type||'',programmeCredits:project.programme?.type==='master'?project.programme.credits:60});
function openProject(project){opened.clear();sourceDraft=null;legacyDraft=null;courseDraft=null;active=project;phase='landelijk';if(projectNeedsDetails(project)){draft=projectDraft(project);screen='edit';}else{screen='workspace';replaceProject(refreshProducts({...active,activePhase:'landelijk'}));}render(true);}
function goHome(){sourceDraft=null;legacyDraft=null;courseDraft=null;active=null;screen='home';draft=null;store();render(true);}
function download(content,name,type){
 const url=URL.createObjectURL(new Blob([content],{type})),a=el('a',{href:url,download:name});
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function projectExport(){
 const registration=registerExport(active,'project',exportContent(active));
 replaceProject(registration.project);
 return {name:filename(active,'Projectbestand','json',registration.info),data:JSON.stringify(active,null,2)};
}
function downloadProject(){const {name,data}=projectExport();download(data,name,'application/json');notify('Projectbestand aangeboden om op te slaan.');}
function downloadMarkdown(title,markdown,key='document:'+title.toLowerCase()){
 markdown=markdownToProse(markdown);
 const registration=registerExport(active,key,markdown);
 replaceProject(registration.project);
 download(markdown,filename(active,title,'md',registration.info),'text/markdown;charset=utf-8');
 notify(title+' aangeboden om als Markdown op te slaan.');
}
async function shareProject(){
 const {name,data}=projectExport();
 const file=new File([data],name,{type:'application/json'});
 if(navigator.canShare?.({files:[file]})&&navigator.share){
  try{await navigator.share({files:[file],title:projectTitle(active)});notify('Deelmenu geopend.');return;}catch(e){if(e.name==='AbortError')return;}
 }
 download(data,name,'application/json');notify('Projectbestand aangeboden om op te slaan. Deel het via e-mail of je eigen cloudopslag.');
}
function importPicker(){$('import-file').click();}
$('import-file').addEventListener('change',async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
  if(file.size>MAX_SOURCE_BYTES)throw Error('Kies een projectbestand van maximaal 50 MB.');
  let project=validateProject(JSON.parse(await file.text()));
  const same=projects.find(x=>x.id===project.id);
  if(same&&JSON.stringify(same)===JSON.stringify(project)){openProject(same);notify('Dit project stond al op dit apparaat.');return;}
  if(same)project={...project,id:uid(),updatedAt:now()};
  projects.push(project);openProject(project);const saved=store();if(saved)notify(same?'Project geopend als aparte kopie.':'Project geïmporteerd en lokaal opgeslagen.');
 }catch(err){notify('Import niet gelukt: '+err.message);}
});
function storagePanel(inProject=false){
 return el('aside',{class:'storage'},h(2,'Opslaan en delen'),
 p('Projecten worden bewaard in deze browser op dit apparaat. Er is geen synchronisatie met GitHub of andere apparaten.'),
 p('Sla het projectbestand op voor een reservekopie, of deel dit bestand. Open het projectbestand op een ander apparaat om verder te werken. Producten zijn afzonderlijk beschikbaar als Markdown.'),
 inProject?actions(btn('Projectbestand opslaan',downloadProject,'secondary'),btn('Deel project',shareProject,'secondary')):actions(btn('Importeer projectbestand',importPicker,'secondary')));
}
function home(){
 const root=el('div',{class:'start'},header('Projecten','Start een curriculumproject of werk verder aan een bestaand project.'));
 if(library.warnings.length)root.append(el('div',{class:'notice'},library.warnings.join(' ')));
 root.append(el('div',{class:'start-grid'},
  el('button',{class:'choice-card primary-choice',type:'button',onclick:()=>{draft={sector:'',name:'',year:String(new Date().getFullYear()),programmeType:'',programmeCredits:60};screen='new';render(true);}},h(2,'Nieuw project'),p('Kies een sector, een opleiding of vakgebied en een jaar.'),el('span',{class:'action'},'Start project')),
  el('button',{class:'choice-card',type:'button',onclick:()=>{screen='list';render(true);}},h(2,'Verder met project'),p(projects.length?'Open een lokaal opgeslagen project of importeer een projectbestand.':'Open een eerder opgeslagen projectbestand.'),el('span',{class:'action'},'Open project'))));
 if(projects.length){const latest=[...projects].sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)))[0];root.append(card(h(2,'Laatst bewerkt'),el('div',{class:'project-list'},projectRow(latest))));}
 root.append(storagePanel());return root;
}
function projectRow(project){
 return el('div',{class:'project-item'},el('div',{},h(3,projectTitle(project)),p((sectors[project.sector]?.name||'Sector onbekend')+' · '+(project.year||'Jaar aanvullen'),'project-meta')),btn('Open',()=>openProject(project),'secondary'));
}
function list(){
 const root=el('div',{class:'start'},header('Verder met project','Kies een project dat op dit apparaat is opgeslagen.'),card(h(2,'Lokale projecten'),projects.length?el('div',{class:'project-list'},[...projects].sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt))).map(projectRow)):p('Er staan nog geen projecten in deze browser.','muted')));
 root.append(actions(btn('Terug',goHome,'secondary')),storagePanel());return root;
}
function field(label,id,attrs={},hint){
 const control=el(attrs.tag||'input',{...attrs,tag:undefined,id,name:id});
 return {control,box:el('div',{class:'field'},el('label',{for:id},label),control,hint?p(hint,'helper'):null)};
}
function programmeFields(){
 const options=programmeOptions(draft.sector);
 if(!options.length)return null;
 const summary=el('div',{class:'programme-summary','aria-live':'polite'});
 function updateSummary(){
  const programme=programmeDetails(draft.sector,{type:draft.programmeType,credits:draft.programmeCredits});
  summary.replaceChildren();
  if(programme)summary.append(el('dl',{class:'data-list'},dataItem('Totale studielast',programme.credits+' EC ('+programme.studyHours.toLocaleString('nl-NL')+' studieuren)'),dataItem('Nominale studieduur',programmeYears(programme.nominalYears)+' (voltijd)')),p('Bij deeltijd of duaal kan de werkelijke studieduur afwijken.','helper'),el('a',{href:programmeSource,target:'_blank',rel:'noopener noreferrer'},'Studielast en studieduur volgens Rijksoverheid'));
 }
 const type=field('Opleidingstype','programme-type',{tag:'select',required:true,onchange:e=>{draft.programmeType=e.target.value;render();$('programme-type')?.focus();}});
 type.control.append(el('option',{value:''},'Kies opleidingstype'),...options.map(o=>el('option',{value:o.type},o.label)));
 type.control.value=draft.programmeType||'';
 const credits=draft.programmeType==='master'?field('Totale studielast (EC)','programme-credits',{type:'number',min:60,step:1,required:true,inputmode:'numeric',value:draft.programmeCredits,placeholder:'Bijv. 60, 90 of 120',oninput:e=>{draft.programmeCredits=e.target.value;updateSummary();}},'Controleer de studielast van deze master. Deze is minimaal 60 EC en verschilt per opleiding.'):null;
 updateSummary();
 return el('div',{class:'programme-fields'},type.box,credits?.box,summary);
}
function sourceCopyPanel(){
 const donors=projects.filter(p=>p.sector===draft.sector).map(project=>({project,entries:sourceEntries(project)})).filter(d=>d.entries.length);
 if(!donors.length)return el('section',{class:'source-copy'},h(3,'Bronnen overnemen'),p('Er zijn nog geen opgeslagen bronnen in andere projecten van deze sector.','helper'));
 const selected=draft.sourceSelections||(draft.sourceSelections=[]);
 const summary=el('summary',{},'Bronnen overnemen ('+selected.length+' gekozen)');
 const has=(id,ref)=>selected.some(s=>s.projectId===id&&s.ref===ref);
 const update=(id,ref,checked)=>{
  const at=selected.findIndex(s=>s.projectId===id&&s.ref===ref);
  if(checked&&at<0)selected.push({projectId:id,ref});
  if(!checked&&at>=0)selected.splice(at,1);
  summary.textContent='Bronnen overnemen ('+selected.length+' gekozen)';
 };
 return el('details',{class:'source-copy',open:selected.length>0},summary,
  p('Kies bronnen en opgeslagen producten uit andere projecten in dezelfde sector. Je maakt een onafhankelijke kopie. Controleer of de inhoud ook voor deze opleiding en dit jaar geldt.','helper'),
  donors.map(({project,entries})=>el('details',{class:'source-copy-project',open:entries.some(e=>has(project.id,e.ref))},el('summary',{},project.name+' ('+project.year+') · '+entries.length+' bronnen'),el('div',{class:'source-copy-list'},entries.map(e=>el('label',{class:'source-copy-option'},el('input',{type:'checkbox',checked:has(project.id,e.ref),onchange:event=>update(project.id,e.ref,event.target.checked)}),el('span',{},e.title)))))),
  el('label',{class:'source-copy-option'},el('input',{type:'checkbox',checked:!!draft.copyProductLinks,onchange:e=>draft.copyProductLinks=e.target.checked}),el('span',{},'Neem ook de productkoppelingen over')),
  p('Standaard worden bronnen algemene bronnen. Cursusgebonden koppelingen worden niet overgenomen.','helper'));
}
function detailForm(){
 const editing=screen==='edit',s=sectors[draft.sector],root=el('div',{class:'start form-card'},header(editing?'Projectgegevens aanpassen':'Nieuw project',editing?'Controleer de gegevens van dit project.':'Kies eerst de sector.'));
 const form=el('form',{class:'card',onsubmit:e=>{
  e.preventDefault();try{
   const programme=programmeDetails(draft.sector,{type:draft.programmeType,credits:draft.programmeCredits});
   if(requiresProgramme(draft.sector)&&!programme)throw Error('Kies een opleidingstype en controleer de studielast.');
   let project=editing?refreshProducts(updateDetails(active,draft.sector,draft.name,draft.year,programme)):createProject(draft.sector,draft.name,draft.year,programme);
   if(!editing)project=refreshProducts(copyProjectSources(project,projects,draft.sourceSelections||[],{copyProductLinks:!!draft.copyProductLinks}));
   project={...project,activePhase:editing?phase:'landelijk'};
   if(editing)replaceProject(project,true);else{projects.push(project);active=project;store(true);}
   if(!editing)phase='landelijk';screen='workspace';draft=null;render(true);
  }catch(err){notify(err.message);}
 }});
 const sectorsField=el('fieldset',{},el('legend',{},'Sector'),el('div',{class:'sector-grid'},Object.entries(sectors).map(([id,sector])=>el('label',{class:'sector-option'},el('input',{type:'radio',name:'sector',value:id,checked:draft.sector===id,onchange:()=>{if(draft.sector!==id){draft.programmeType='';draft.programmeCredits=60;draft.sourceSelections=[];draft.copyProductLinks=false;}draft.sector=id;render();main.querySelector('input[name=sector][value='+id+']')?.focus();}}),sector.name,el('small',{},sector.full)))));
 form.append(sectorsField);
 if(s){
  const name=field(s.label,'project-name',{type:'text',required:true,maxlength:160,placeholder:s.example,value:draft.name,oninput:e=>draft.name=e.target.value});
  const yr=field('Jaar','project-year',{type:'text',required:true,inputmode:'numeric',pattern:'[1-9][0-9]{3}',maxlength:4,placeholder:'Bijv. 2027',value:draft.year,oninput:e=>draft.year=e.target.value},'Het jaar waarop dit curriculumproject betrekking heeft.');
  form.append(name.box,programmeFields()||document.createDocumentFragment(),yr.box);
  if(!editing)form.append(sourceCopyPanel());
 }
 const cancel=()=>{if(editing&&!projectNeedsDetails(active)){screen='workspace';draft=null;render(true);}else goHome();};
 form.append(el('div',{class:'form-actions'},btn('Terug',cancel,'secondary'),s?el('button',{class:'btn',type:'submit'},editing?'Opslaan':'Start project'):null));
 root.append(form);return root;
}
function setPhase(id){opened.clear();phase=id;sourceDraft=null;legacyDraft=null;courseDraft=null;replaceProject({...active,activePhase:id});render(true);}
function nextPhase(id){
 const dialog=el('dialog',{class:'gemini-dialog','aria-labelledby':'next-save-title'},h(2,'Project opslaan?'),p('Wil je vóór de volgende fase het projectbestand opslaan? Je gegevens worden ook automatisch bewaard in deze browser.'),sourceDraft||legacyDraft||courseDraft?p('Je hebt nog een niet opgeslagen bewerking. Kies Annuleren om deze eerst op te slaan.','notice'):null,actions(
  btn('Projectbestand opslaan en verder',()=>{dialog.close();downloadProject();setPhase(id);}),
  btn('Verder zonder projectbestand op te slaan',()=>{dialog.close();setPhase(id);},'secondary'),
  btn('Annuleren',()=>dialog.close(),'secondary')));
 dialog.querySelector('h2').id='next-save-title';
 document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
}
function nav(){
 return el('aside',{class:'sidebar'},h(2,'Fasen'),el('nav',{class:'phase-nav','aria-label':'Fasen'}, phases.map(item=>el('button',{type:'button','aria-current':phase===item.id?'step':null,onclick:()=>setPhase(item.id)},phaseName(item.id,active.sector)))));
}
function mobileNav(){
 return el('div',{class:'mobile-phase'},el('label',{for:'phase-select'},'Fase'),el('select',{id:'phase-select',onchange:e=>setPhase(e.target.value)},phases.map(item=>{const o=el('option',{value:item.id},phaseName(item.id,active.sector));o.selected=item.id===phase;return o;})));
}
function editDetails(){screen='edit';draft=projectDraft(active);render(true);}
function disclosure(title,key,content,defaultOpen=false,cls=''){
 const section=el('details',{class:'section-disclosure '+cls,open:opened.has(key)?opened.get(key):defaultOpen,ontoggle:e=>{if(e.target.isConnected)opened.set(key,e.target.open);}},
  el('summary',{},el('span',{},title),el('span',{class:'toggle-text','aria-hidden':'true'})),el('div',{class:'section-body'},content));
 return section;
}
// The action is a separate button, so running or editing never also toggles
// the section. Native buttons expose expanded state and work with keyboard/touch.
function actionDisclosure(title,key,content,{id,controls=[],cls='',onOpen=null}={}){
 const initiallyOpen=opened.get(key)===true;
 const body=el('div',{class:'section-body',id:id+'-body'});body.append(...content.filter(Boolean));body.hidden=!initiallyOpen;
 const state=el('span',{class:'product-section-state','aria-hidden':'true'},initiallyOpen?'Sluit':'Open');
 const toggle=el('button',{class:'product-section-toggle',type:'button','aria-expanded':String(initiallyOpen),'aria-controls':body.id,onclick:()=>{
  const isOpen=body.hidden;body.hidden=!isOpen;opened.set(key,isOpen);panel.dataset.expanded=String(isOpen);
  toggle.setAttribute('aria-expanded',String(isOpen));state.textContent=isOpen?'Sluit':'Open';if(isOpen)onOpen?.();
 }},el('span',{},title),state);
 const panel=el('section',{id,class:'section-disclosure product-action-section '+cls,'data-expanded':String(initiallyOpen)},el('div',{class:'product-section-header'},toggle,controls.length?el('div',{class:'product-section-actions'},controls):null),body);
 return panel;
}
function revealProductSources(item,focusId=null){
 const panel=document.getElementById('source-section-'+item.id);
 if(panel?.dataset.expanded==='false')panel.querySelector('.product-section-toggle')?.click();
 (focusId?document.getElementById(focusId):panel)?.scrollIntoView({block:'center'});
}
// Each product has an independent, initially collapsed explanation.
function productHelp(id,title,key,extraClass=''){
 const guide=productGuidance(id,active.sector);
 if(!guide)return null;
 const helpKey=active.id+':help:'+key;
 const rows=[
  ['Definitie',guide.definition],['Doel',guide.purpose],['Doelgroep',guide.audience],
  ['Waar',guide.where],['Hoe gebruiken',guide.how]
 ];
 const content=el('div',{class:'product-help-body'},
  el('dl',{class:'guidance-fields'},rows.map(([label,value])=>el('div',{},el('dt',{},label),el('dd',{},value)))),
  el('section',{class:'guidance-terms'},h(3,'Begrippen'),el('dl',{},guide.terms.map(term=>el('div',{},el('dt',{},term.label),el('dd',{},term.definition))))),
  el('section',{class:'guidance-format'},h(3,'Format'),p(guide.format)),
  el('section',{class:'guidance-example'},h(3,'Voorbeeld (illustratief)'),p(guide.example)),
  guide.references.length?el('section',{class:'guidance-references'},h(3,'Bronnen'),el('ul',{},guide.references.map(ref=>el('li',{},el('a',{href:ref.url,target:'_blank',rel:'noopener noreferrer'},ref.name)))),p('Controleer de toepasselijke versie, geldigheid en status.','helper')):null);
 return el('details',{class:'product-help '+extraClass,open:opened.get(helpKey)===true,ontoggle:e=>{if(e.target.isConnected)opened.set(helpKey,e.target.open);}},el('summary',{},title),content);
}
function sourceLink(url){
 const safe=safeSourceUrl(url);
 return safe?el('a',{href:safe,target:'_blank',rel:'noopener noreferrer',class:'source-url'},url):null;
}
function statusBlock(entry){
 const entryStatus=sourceStatus(entry),record=onlineRecord(entry);
 return el('div',{class:'source-status'},p(entryStatus,'source-state '+(record?.status==='read'||hasDiscoveredContent(entry)||entry.kind==='Product'?'source-ok':entry.url?'source-pending':'')),record?.detail?p(record.detail,'helper'):null,record?.lastAttempt?.detail?p(record.lastAttempt.detail,'helper'):null,record?.checkedAt?p('Opgehaald of gecontroleerd: '+new Date(record.checkedAt).toLocaleString('nl-NL'),'helper'):null,record?.lastAttempt?p('Laatste poging: '+new Date(record.lastAttempt.checkedAt).toLocaleString('nl-NL')+'; eerdere inhoud blijft bewaard.','helper'):null,record?.retrievedUrl&&record.retrievedUrl!==safeSourceUrl(entry.url)?el('p',{},'Opgehaald via ',sourceLink(record.retrievedUrl)):null);
}
function discoveryPreview(entry){
 const r=discoveryRecord(entry);if(!r)return null;
 return el('details',{class:'source-preview','data-discovery-preview':''},el('summary',{},'Online gevonden bronnen'),
  p('Zoekopdracht: '+r.query,'helper'),r.message?p(r.message,'helper'):null,
  r.documents.length?r.documents.map(d=>el('section',{class:'source-detail'},
   h(4,d.title),el('p',{},sourceLink(d.url)),p((d.match==='title-match'?'Titel komt overeen; controleer document en versie.':'Aanvullende gevonden bron; controleer de toepasselijkheid.')+' '+(d.notes?'Bronnotities opgeslagen.':'Inhoud niet opgehaald.'),'helper'),
   d.metadata?p(d.metadata,'helper'):null,d.detail?p(d.detail,'helper'):null,d.notes?el('details',{class:'source-preview'},el('summary',{},'Opgeslagen bronnotities'),formattedResult(d.notes)):null)):p('Geen documenten gevonden.','helper'));
}
function sourceCard(entry,buttons){
 return el('details',{class:'source-card compact-source','data-source-ref':entry.ref},el('summary',{},entry.title),el('div',{class:'source-detail'},
  entry.productLabel?p('Bestaande producten: '+entry.productLabel,'helper'):null,entry.importedFrom?p('Overgenomen uit '+entry.importedFrom.projectName+' ('+entry.importedFrom.projectYear+')','helper'):null,entry.url?el('p',{},sourceLink(entry.url)||entry.url):null,statusBlock(entry),
  entry.note?el('details',{class:'source-preview'},el('summary',{},'Eerdere brontoelichting'),p(entry.note,'helper')):null,
  entry.content?el('details',{class:'source-preview'},el('summary',{},'Opgeslagen broninhoud'),formattedResult(entry.content)):null,
  onlineContentAvailable(entry)?el('details',{class:'source-preview','data-online-preview':''},el('summary',{},entry.online.method==='direct'?'Opgehaalde brontekst':'Online bronnotities'),formattedResult(entry.online.notes)):null,
  discoveryPreview(entry),actions(buttons)));
}
function openSourceDraft(item,source=null,role=null,resume=null){
 const roles=source?getSourceRoles(active,phase,item.id,'source:'+source.id):[];
 if(role&&!roles.includes(role))roles.push(role);
 const group=role?productDependencies(phase,item).find(g=>g.key===role):null;
 const defaultProduct=group?.ids.length===1?group.ids[0]:item.id==='landelijk-opleidingsprofiel'?item.id:null;
 const defaultLocation=productLocation(defaultProduct);
 const defaultCourse=defaultLocation&&courseScoped(defaultLocation.phase)?active.activeCourseId:null;
 sourceDraft={...(source?{...source,phase:source.phase||phase}:{id:null,productId:defaultProduct,productCourseId:defaultCourse,title:'',url:'',note:'',content:'',phase,autoRead:true,online:null}),itemId:item.id,roles,role,resume};
 sourceDraft.productLinks=source?sourceProducts(active,source).map(t=>({productId:t.id,productCourseId:t.courseId})):defaultProduct&&(!defaultLocation||!courseScoped(defaultLocation.phase)||defaultCourse)?[{productId:defaultProduct,productCourseId:defaultCourse}]:[];
 // Canonical list is edited independently of the legacy alias fields.
 delete sourceDraft.productId;delete sourceDraft.productCourseId;
 legacyDraft=null;
 opened.set(active.id+':'+phaseKey(active,phase)+':product:'+item.id,true);
 opened.set(active.id+':'+phaseKey(active,phase)+':sources:'+item.id,true);
 render();document.getElementById('source-title')?.focus({preventScroll:true});document.getElementById('source-form')?.scrollIntoView({block:'nearest'});
}
function sourceForm(item){
 const editing=Boolean(sourceDraft.id),d=sourceDraft;
 const title=field('Titel','source-title',{type:'text',required:true,placeholder:'Bijv. Beleidsdocument onderwijs',oninput:e=>{d.title=e.target.value;refreshStatus();}});
 const linksView=el('div',{class:'source-link-list','aria-live':'polite'});
 let pendingProduct='',pendingCourse=null;
 const productField=field('Product koppelen','source-product',{tag:'select',onchange:e=>{pendingProduct=e.target.value;pendingCourse=null;refreshProductCourse();refreshStatus();}});
 productField.control.append(el('option',{value:''},'Kies een product'));
 for(const step of phases){
  const items=catalog[step.id]||[];
  if(!items.length||(courseScoped(step.id)&&!(active.courses||[]).length))continue;
  productField.control.append(el('optgroup',{label:phaseName(step.id,active.sector)},items.map(p=>el('option',{value:p.id},productName(p,active.sector)))));
 }
 const courseField=field(sectors[active.sector].course,'source-product-course',{tag:'select',onchange:e=>{pendingCourse=e.target.value||null;refreshStatus();}});
 const addLink=btn('Koppel product',()=>{
  if(!pendingProduct)return;
  const target=productLocation(pendingProduct),courseId=courseScoped(target.phase)?pendingCourse:null;
  if(courseScoped(target.phase)&&!courseId)return;
  if(!d.productLinks.some(l=>l.productId===pendingProduct&&l.productCourseId===courseId))d.productLinks.push({productId:pendingProduct,productCourseId:courseId});
  pendingProduct='';pendingCourse=null;productField.control.value='';refreshProductCourse();renderLinks();refreshStatus();
 },'secondary');
 function renderLinks(){
  const targets=sourceProducts(active,d);
  linksView.replaceChildren(...(targets.length?targets.map(t=>el('div',{class:'source-link-item'},el('span',{},t.title),btn('Verwijder koppeling',()=>{d.productLinks=d.productLinks.filter(l=>l.productId!==t.id||(l.productCourseId||null)!==t.courseId);renderLinks();refreshStatus();},'secondary'))):[p('Algemene bron: nog geen product gekoppeld.','helper')]));
 }
 function refreshProductCourse(){
  const target=productLocation(pendingProduct),scoped=target&&courseScoped(target.phase);
  courseField.box.hidden=!scoped;
  if(scoped){
   const courses=active.courses||[];
   if(!courses.some(c=>c.id===pendingCourse))pendingCourse=courses.some(c=>c.id===active.activeCourseId)?active.activeCourseId:courses.length===1?courses[0].id:null;
   courseField.control.replaceChildren(el('option',{value:''},'Kies '+sectors[active.sector].course.toLowerCase()),...courses.map(c=>el('option',{value:c.id},c.code+' '+c.name)));
   courseField.control.value=pendingCourse||'';
  }else pendingCourse=null;
  title.control.placeholder=target?'Bijv. '+productName(target.item,active.sector)+' '+active.name:'Bijv. Strategische agenda onderwijs';
 }
 refreshProductCourse();renderLinks();
 const productLinksPanel=el('section',{class:'source-product-links'},h(4,'Producten in deze bron'),p('Koppel alle producten die dit document daadwerkelijk bevat. Je kunt meerdere producten koppelen of de bron algemeen laten.','helper'),linksView,productField.box,courseField.box,actions(addLink));
 const url=field('URL (optioneel)','source-url',{type:'url',placeholder:'https://voorbeeld.nl/document.pdf',oninput:e=>{d.url=e.target.value;refreshStatus();}});
 for(const [f,k] of [[title,'title'],[url,'url']])f.control.value=d[k]||'';
 const status=el('div',{class:'source-live',role:'status','aria-live':'polite'}),onlineOptions=el('div',{class:'source-online-options'});
 const auto=el('input',{type:'checkbox',id:'source-auto',checked:d.autoRead!==false,onchange:e=>d.autoRead=e.target.checked});
 const submit=el('button',{class:'btn',type:'submit'},editing?'Opslaan':'Toevoegen');
 let reading=false;
 function saveDraft(select=true){
  const saved=saveSourceForProduct(active,phase,item.id,d,{select});
  d.id=saved.source.id;d.online=saved.source.online;d.discovery=saved.source.discovery;
  replaceProject(refreshProducts(saved.project));
  return saved.source;
 }
 function revealSource(id){
  const card=[...(document.getElementById('sources-'+item.id)?.querySelectorAll('[data-source-ref]')||[])].find(e=>e.dataset.sourceRef==='source:'+id);
  if(card){card.open=true;const preview=card.querySelector('[data-discovery-preview]')||card.querySelector('[data-online-preview]')||card.querySelector('.source-preview');if(preview)preview.open=true;card.scrollIntoView({block:'nearest'});}
 }
 const readButton=btn('Online zoeken, inlezen en opslaan',async()=>{
  if(!gemini.key&&!onlineEligible(d.url)){geminiSettings();return;}
  if(reading)return;
  if(!d.title.trim()&&onlineEligible(d.url)){d.title=sourceTitleFromUrl(d.url);title.control.value=d.title;}
  if(!d.title.trim())return;
  let source;try{source=saveDraft(true);}catch(err){notify(err.message);return;}
  const projectId=active.id,id=source.id,context=sourceSearchContext(active,phase,item.id,source);
  reading=true;refreshStatus();
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),300000);
  let result,readError='',stored=false;
  const apply=(online,discovery)=>{
   const current=projects.find(p=>p.id===projectId);if(!current)return;
   let updated=online?updateSourceOnline(current,id,source.url,online):current;
   if(discovery)updated=updateSourceDiscovery(updated,id,discovery);
   if(updated!==current)stored=updateStoredProject(refreshProducts(updated));
  };
  try{result=await retrieveSource({source,context,key:gemini.key,model:gemini.model,searchKey,signal:controller.signal,force:true,onOnline:online=>apply(online,null),onDiscovery:found=>apply(null,found)});apply(result.online,result.discovery);}
  catch(err){readError=err.name==='AbortError'?'Tijdslimiet bereikt bij online zoeken en inlezen.':err.message;}
  finally{clearTimeout(timeout);reading=false;}
  const current=projects.find(p=>p.id===projectId)?.sources.find(s=>s.id===id);
  if(sourceDraft===d&&active?.id===projectId){
   d.online=current?.online;d.discovery=current?.discovery;
   if(current&&(onlineContentAvailable(current)||hasDiscoveredContent(current))){
    sourceDraft=null;render();revealSource(id);
    notify(stored?'Broninhoud opgeslagen in het projectbestand.':'Broninhoud beschikbaar. Deze wordt opgeslagen in de uitgebreide browseropslag.');
    if(d.resume)generationPreparation(item,d.resume.followup);
   }else{render();notify(readError||current?.online?.detail||current?.discovery?.message||'Geen passende inhoud opgehaald. Controleer de gevonden links of voeg een bronbestand of URL toe.');}
  }
 },'secondary');
 const fileInput=el('input',{type:'file',id:'source-file',accept:'.pdf,.txt,.md,.markdown,.csv,.html,.htm,.xml,application/pdf,text/plain',onchange:()=>refreshStatus()});
 const fileButton=btn('Bestand inlezen en opslaan',async()=>{
  const file=fileInput.files?.[0];if(!file||reading)return;
  if(/\.pdf$/i.test(file.name)&&!gemini.key){geminiSettings();return;}
  if(file.size>MAX_SOURCE_BYTES){notify('Kies een bronbestand van maximaal 50 MB.');return;}
  if(!d.title.trim()){d.title=file.name;title.control.value=d.title;}
  let source;try{source=saveDraft(true);}catch(err){notify(err.message);return;}
  const projectId=active.id,id=source.id,controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),300000);
  reading=true;refreshStatus();
  try{
   const result=await readDocumentFile({key:gemini.key,model:gemini.model,bytes:await file.arrayBuffer(),mimeType:file.type,name:file.name,signal:controller.signal});
   const current=projects.find(p=>p.id===projectId),existing=current?.sources.find(s=>s.id===id);
   if(!existing)return;
   // Preserve the supplied text; append the file content instead of overwriting.
   const annotation='Ingelezen bestand: '+file.name+'. '+(result.method==='direct'?'Uitgelezen brontekst.':'Afgeleide bronnotities uit de pdf; controleer de bronpassages.')+(result.truncated?' De tekst is begrensd.':'');
   const next=saveSource(current,existing.phase,{...existing,note:existing.note?.includes(annotation)?existing.note:[existing.note,annotation].filter(Boolean).join('\n'),content:existing.content?.includes(result.notes)?existing.content:[existing.content,result.notes].filter(Boolean).join('\n\n')},id);
   const stored=updateStoredProject(refreshProducts(next));
   if(sourceDraft===d&&active?.id===projectId){sourceDraft=null;render();revealSource(id);notify(stored?'Bestandsinhoud opgeslagen in het projectbestand.':'Inhoud beschikbaar. Deze wordt opgeslagen in de uitgebreide browseropslag.');if(d.resume)generationPreparation(item,d.resume.followup);}
  }catch(err){if(sourceDraft===d)notify(err.name==='AbortError'?'Tijdslimiet bereikt bij inlezen.':err.message);}
  finally{clearTimeout(timeout);reading=false;if(sourceDraft===d)refreshStatus();}
 },'secondary');
 function refreshStatus(){
  const link=sourceLink(d.url),valid=onlineEligible(d.url),scopeMissing=!!pendingProduct;
  status.replaceChildren(...[link?el('p',{},link):null,reading?p('Bron wordt online gezocht en ingelezen…','helper'):statusBlock(d)].filter(Boolean));
  const saved=onlineRecord(d);if(!reading&&onlineContentAvailable(d))status.append(el('details',{class:'source-preview'},el('summary',{},saved.method==='direct'?'Opgeslagen brontekst':'Opgeslagen bronnotities'),formattedResult(saved.notes)));
  const found=discoveryPreview(d);if(!reading&&found)status.append(found);
  auto.disabled=reading;readButton.disabled=scopeMissing||(!valid&&!d.title.trim())||reading||(!valid&&!!d.content?.trim());readButton.textContent=valid?'Online inlezen en opslaan':'Zoek online op titel en sla op';submit.disabled=reading||scopeMissing;fileInput.disabled=reading;fileButton.disabled=scopeMissing||reading||!fileInput.files?.length;for(const f of [title,url,productField,courseField])f.control.disabled=reading;addLink.disabled=reading||!pendingProduct||(!courseField.box.hidden&&!pendingCourse);for(const button of linksView.querySelectorAll('button'))button.disabled=reading;
 }
 onlineOptions.append(el('label',{class:'source-auto'},auto,'Automatisch zoeken en inlezen bij genereren'),p('Een titel is voldoende om online te zoeken. De opleiding, het opleidingstype, de productcontext sturen de zoekopdracht. De gevonden links en opgehaalde bronnotities worden opgeslagen in het projectbestand. De online zoekfunctie gebruikt je bestaande API sleutel. Een aparte zoeksleutel is optioneel. Als online zoeken niet lukt, probeert de applicatie openbare publicatiegegevens en sectorportalen. De zoekopdracht en broninhoud kunnen naar externe diensten worden verzonden; gebruik geen vertrouwelijke gegevens. Zoekopdrachten kunnen kosten met zich meebrengen.','helper'),readButton);
 refreshStatus();
 return el('form',{id:'source-form',class:'source-form',onsubmit:e=>{
  e.preventDefault();if(reading)return;
  if(fileInput.files?.length){fileButton.click();return;}
  if(d.autoRead!==false&&(gemini.key||onlineEligible(d.url))&&!fileInput.files?.length&&needsSourceRetrieval(d)&&!onlineRecord(d)&&!discoveryRecord(d)){readButton.click();return;}
  try{
   const saved=saveSourceForProduct(active,phase,item.id,d,{select:!editing||Boolean(d.roles.length)});
   sourceDraft=null;replaceProject(refreshProducts(saved.project),true);render();notify('Bron opgeslagen voor '+productName(item,active.sector)+'.');if(d.resume)generationPreparation(item,d.resume.followup);
  }catch(err){notify(err.message);}
 }},h(3,editing?'Bron bewerken':'Bron toevoegen'),d.role?el('div',{},p(sourceQuestion(d.role),'helper'),guidanceBlock(d.role)):null,title.box,productLinksPanel,url.box,status,onlineOptions,el('div',{class:'source-online-options'},el('label',{for:'source-file'},'Bronbestand (optioneel)'),fileInput,p('Kies een pdf of tekstbestand van maximaal 50 MB. De opgeslagen broninhoud kan bij grote documenten begrensd zijn. Voor een pdf worden de bestandsgegevens naar de AI dienst verzonden. Tekstbestanden worden lokaal gelezen.','helper'),fileButton),p('De broninhoud wordt uit het bronbestand of de online bron opgehaald en opgeslagen.','helper'),actions(submit,btn('Annuleren',()=>{sourceDraft=null;render();},'secondary')));

}
function editProductSource(product,item){
 sourceDraft=null;
 if(product.type==='legacy'){
  legacyDraft={id:product.id,title:product.title,markdown:product.markdown,itemId:item?.id};if(item)opened.set(active.id+':'+phaseKey(active,phase)+':sources:'+item.id,true);render();document.getElementById('legacy-title')?.focus();return;
 }
 phase=product.phase;
 if(product.courseId)replaceProject(selectCourse(active,product.courseId));
 const scope=active.id+':'+phaseKey(active,phase);
 opened.set(scope+':product:'+product.catalogId,true);
 opened.set(scope+':saved:'+product.catalogId,true);
 opened.set(scope+':resultedit:'+product.catalogId,true);
 replaceProject({...active,activePhase:phase});
 render(true);document.getElementById('result-view-'+product.catalogId)?.scrollIntoView({block:'center'});
}
function legacyForm(){
 const title=field('Titel','legacy-title',{type:'text',required:true,oninput:e=>legacyDraft.title=e.target.value});title.control.value=legacyDraft.title;
 const content=field('Productresultaat','legacy-content',{tag:'textarea',rows:8,oninput:e=>legacyDraft.markdown=e.target.value});content.control.value=legacyDraft.markdown;
 return el('form',{class:'source-form',onsubmit:e=>{e.preventDefault();try{replaceProject(refreshProducts(editLegacyProduct(active,legacyDraft.id,legacyDraft.title,legacyDraft.markdown)),true);legacyDraft=null;render();}catch(err){notify(err.message);}}},
  h(3,'Overgenomen product bewerken'),title.box,content.box,actions(el('button',{class:'btn',type:'submit'},'Opslaan'),btn('Annuleren',()=>{legacyDraft=null;render();},'secondary')));
}
function dataItem(label,value){return el('div',{},el('dt',{},label),el('dd',{},value));}
function projectData(){
 const s=sectors[active.sector];
 const programme=programmeDetails(active.sector,active.programme);
 return el('dl',{class:'data-list'},dataItem(s.label,active.name),dataItem('Sector',s.name),dataItem('Jaar',active.year),...(programme?[dataItem('Opleidingstype',programme.label),dataItem('Totale studielast',programme.credits+' EC ('+programme.studyHours.toLocaleString('nl-NL')+' studieuren)'),dataItem('Nominale studieduur',programmeYears(programme.nominalYears)+' (voltijd)')]:[]));
}
function syncSourcePanels(){
 const scope=active.id+':'+phaseKey(active,phase);
 for(const panel of document.querySelectorAll('[data-product-source-picker]')){
  const item=catalog[phase]?.find(p=>p.id===panel.dataset.productSourcePicker);
  if(!item)continue;
  const openDetails=[...panel.querySelectorAll('.compact-source[open]')].map(d=>d.id);
  const fresh=productSourceSelector(item,scope);
  panel.replaceWith(fresh);for(const id of openDetails)document.getElementById(id)?.setAttribute('open','');
 }
}
function startContent(){
 const base=card(el('div',{class:'card-title'},productHelp('project-details','Projectgegevens','project-details','start-help'),btn('Bewerken',editDetails,'secondary')),projectData(),programmeDetails(active.sector,active.programme)?el('a',{href:programmeSource,target:'_blank',rel:'noopener noreferrer'},'Studielast en studieduur volgens Rijksoverheid'):null,el('div',{class:'export-row'},btn('Markdown opslaan',()=>downloadMarkdown('Projectgegevens',projectMarkdown(active),'project-details'),'secondary')));
 return [base,storagePanel(true)];
}
function sourceQuestion(key){return requirementGuidance(key,active.sector).question;}
function guidanceBlock(key){
 const g=requirementGuidance(key,active.sector);
 return el('div',{class:'requirement-help'},p(g.explanation,'helper'),p('Voorbeeld: '+g.example,'helper'));
}
function requirementField(key,id,onChange=null,question=false){
 const value=requirementValue(active,phase,key),guide=requirementGuidance(key,active.sector),label=guide.label;
 const course=courseScoped(phase)?selectedCourse(active):null,courseField=course?{Cursusnaam:'name',Leerjaar:'year',Omvang:'load'}[key]:null;
 const control=field((question?guide.question:label)+(guide.optional?' (optioneel)':''),id,{type:'text',placeholder:'Bijv. '+guide.example,oninput:e=>{
  const current=selectedCourse(active);
  if(courseField==='name'&&!e.target.value.trim())return;
  const updated=courseField&&current?saveCourse(active,{...current,[courseField]:e.target.value},current.id):setRequirement(active,phase,key,e.target.value);
  replaceProject(refreshProducts(updated));
  for(const other of document.querySelectorAll('[data-requirement-key]'))if(other!==e.target&&other.dataset.requirementKey===key)other.value=e.target.value;
  syncPromptPreviews();onChange?.();
  if(value.from&&value.from!==phase){const hint=document.getElementById(id+'-origin');if(hint)hint.textContent='Opgeslagen in deze fase.';}
 }});
 control.control.value=value.value;control.control.dataset.requirementKey=key;
 const help=guidanceBlock(key);help.id=id+'-help';control.box.insertBefore(help,control.control);control.control.setAttribute('aria-describedby',help.id);
 if(value.from&&value.from!==phase)control.box.append(el('p',{id:id+'-origin',class:'helper'},'Overgenomen uit '+phaseName(value.from,active.sector)+'. Je kunt dit hier aanpassen.'));
 if(courseField)control.box.append(p('Wordt opgeslagen bij de gekozen '+sectors[active.sector].course.toLowerCase()+'.','helper'));
 return control.box;
}
function openCanonicalResult(id,courseId=null,edit=true){
 const location=productLocation(id);if(!location)return;
 if(courseId)replaceProject(selectCourse(active,courseId));
 const target=location.phase,scope=active.id+':'+phaseKey(active,target);
 if(target!==phase||courseId)opened.clear();
 sourceDraft=null;legacyDraft=null;phase=target;
 opened.set(scope+':product:'+id,true);
 if(edit){opened.set(scope+':saved:'+id,true);opened.set(scope+':resultedit:'+id,true);}
 replaceProject({...active,activePhase:target});render(true);
 const editor=edit?document.getElementById('result-'+id):document.getElementById('product-'+id);
 editor?.scrollIntoView({block:'center'});if(edit)editor?.focus({preventScroll:true});
}
function requirementState(group){
 if(group.fromLegacy)return 'Eerder vastgelegde informatie beschikbaar';
 if(group.complete)return 'Product beschikbaar';
 if(group.existingProvided)return 'Bestaand product beschikbaar als bron';
 if(group.state==='available')return group.inferred?'Bron gekozen; controleer of de inhoud aansluit':group.members?'Bron beschikbaar; product nog niet uitgewerkt':'Bron beschikbaar';
 if(group.state==='pending')return 'Bron wordt online gezocht of ingelezen';
 return group.optional?'Optioneel, nog niet beschikbaar':'Nog niet beschikbaar';
}
function sourceRequirementRows(item,prep,close=null,resume=null){
 const add=key=>{close?.();openSourceDraft(item,null,key,resume);};
 return [
  ...prep.products.map(group=>el('div',{class:'prerequisite-row'},
   el('strong',{},group.label+(group.optional?' (optioneel)':'')),
   p(requirementState(group),'helper'),
   group.state!=='available'?guidanceBlock(group.key):null,
   group.mode==='any'?p('Een van deze producten volstaat.','helper'):null,
   group.matches.length?p('Aangeleverd: '+group.matches.map(s=>s.title).join(', '),'helper'):null,
   group.members.map(d=>el('div',{class:'prerequisite-member'},el('span',{},d.title+(d.value?' (beschikbaar)':d.sourceState==='available'?' (bestaande bron beschikbaar)':d.sourceState==='pending'?' (bron wordt ingelezen)':' (ontbreekt)')),btn('Open',()=>{close?.();openCanonicalResult(d.id,d.courseId,false);},'secondary'))),
   group.state!=='available'?btn('Bron voor '+group.label.toLowerCase()+' toevoegen',()=>add(group.key),'secondary'):null)),
  ...prep.sources.map(group=>el('div',{class:'prerequisite-row'},
   el('strong',{},group.label+(group.optional?' (optioneel)':'')),p(requirementState(group),'helper'),
   group.matches.length?p(group.matches.map(s=>s.title).join(', '),'helper'):null,
   group.state!=='available'||group.key==='Interdisciplinaire onderdelen'?p(sourceQuestion(group.key),'helper'):null,
   group.state!=='available'?guidanceBlock(group.key):null,
   group.state==='missing'?actions(btn('Bron toevoegen',()=>add(group.key),'secondary')):null))
 ];
}
function productSourceSelector(item,scope){
 const prep=productPreparation(active,phase,item.id),refs=new Set(prep.selected.map(s=>s.ref));
 const existingRefs=new Set(prep.existingSources.map(s=>s.ref));
 const candidates=[...prep.available].sort((a,b)=>Number(existingRefs.has(b.ref))-Number(existingRefs.has(a.ref)));
 const overview=['cursusverdeling','programma','toetsprogramma','ontwikkelopdracht','dossier','leerlijnen','dekking-landelijk'].includes(item.id)&&(active.courses||[]).length;
 const selector=el('section',{class:'visible-sources','data-product-source-picker':item.id,id:'sources-'+item.id},
  item.id==='opleidingsplan'&&active.sector==='hbo'?el('p',{class:'helper'},'Zoek het toepasselijke landelijke opleidingsprofiel in de ',el('a',{href:'https://www.vereniginghogescholen.nl/profielenbank',target:'_blank',rel:'noopener noreferrer'},'Profielenbank van de Vereniging Hogescholen'),'. Voeg het specifieke profiel toe als bron.'):null,
  p('Voeg een bestaand product toe als bron, of kies de bronnen waarmee je een nieuwe uitwerking wilt maken. Voorwaardelijke producten zijn al geselecteerd.','helper'),
  prep.existingSources.some(s=>s.usability==='available')?p('Bestaand product beschikbaar: '+productName(item,active.sector)+'. Je hoeft dit niet opnieuw te genereren.','source-state source-ok'):prep.existingSources.length?p('Bestaand product geregistreerd: '+productName(item,active.sector)+'. De inhoud moet nog worden aangevuld of opgehaald.','helper'):null,
  prep.derived.length?p('Inhoudelijke informatie wordt afgeleid uit de gekozen bronnen en producten.','helper'):null,
  prep.derived.some(i=>i.key==='Interdisciplinaire onderdelen')?p('Welke interdisciplinaire onderdelen zijn afgesproken? Voeg een bron met de gemaakte afspraken toe.','helper'):null,
  overview?el('p',{class:'helper'},'Cursusoverzicht wordt automatisch gebruikt.'):null,
  candidates.length?el('div',{class:'contextual-source-list'},candidates.map((entry,i)=>{
   const source=entry.kind==='Bron'?active.sources.find(s=>'source:'+s.id===entry.ref):null;
   const prod=entry.kind==='Product'?active.products.find(p=>'product:'+p.id===entry.ref):null;
   const fixed=prep.selected.some(s=>s.ref===entry.ref&&s.automatic),checked=refs.has(entry.ref),id='source-choice-'+phase+'-'+item.id+'-'+i;
   const buttons=source?[btn('Bewerken',()=>openSourceDraft(item,source),'secondary'),entry.productLabel&&prep.available.some(e=>e.ref===entry.ref&&(e.content?.trim()||onlineContentAvailable(e)||hasDiscoveredContent(e)))?btn('Markdown opslaan',()=>downloadMarkdown(entry.title,sourceEntryMarkdown(active,entry),'source:'+source.id),'secondary'):null,btn('Verwijderen',()=>{
    if(!window.confirm('Deze bron verwijderen uit het hele project en alle productrelaties?'))return;
    if(sourceDraft?.id===source.id)sourceDraft=null;
    replaceProject(refreshProducts(removeSource(active,source.id)),true);render();
   },'secondary')]:prod?[btn('Open product',()=>editProductSource(prod,item),'secondary'),btn('Markdown opslaan',()=>downloadMarkdown(courseProductTitle(prod),prod.markdown,'product:'+prod.id),'secondary')]:[];
   const details=sourceCard(entry,buttons);
   details.id='source-detail-'+item.id+'-'+i;
   return el('div',{class:'contextual-source',title:fixed?'Voorwaardelijk: wordt automatisch gebruikt':null},
    el('input',{id,type:'checkbox','aria-label':'Gebruik '+entry.title,checked,disabled:!!fixed,onchange:e=>{
     const updated=chooseProductSource(active,phase,item.id,entry.ref,e.target.checked);
     replaceProject(refreshProducts(updated),true);syncSourcePanels();syncPromptPreviews();document.getElementById(id)?.focus({preventScroll:true});
    }}),details,fixed?el('small',{class:'source-fixed'},existingRefs.has(entry.ref)?'Bestaand product':'Voorwaardelijk'):null);
  })):p('Nog geen bronnen of uitgewerkte producten beschikbaar.','helper'),
  actions(btn('Bron toevoegen',()=>openSourceDraft(item),'secondary')),
  sourceDraft?.itemId===item.id?sourceForm(item):null,legacyDraft?.itemId===item.id?legacyForm():null
 );
 return selector;
}

function geminiSettings(){
 const previous=$('gemini-settings');if(previous)previous.remove();
 const hasKey=Boolean(gemini.key);
 const dialog=el('dialog',{id:'gemini-settings',class:'gemini-dialog','aria-labelledby':'gemini-title'});
 const password=field('API sleutel','gemini-key',{type:'password',autocomplete:'off',spellcheck:'false',placeholder:hasKey?'Voer een nieuwe sleutel in om te wijzigen':'Plak je eigen API sleutel',required:!hasKey});
 const searchPassword=field('Zoeksleutel (optioneel)','web-search-key',{type:'password',autocomplete:'off',spellcheck:'false',placeholder:searchKey?'Opgeslagen; vul een nieuwe sleutel in om te wijzigen':'Plak een eigen zoeksleutel'});
 const select=el('select',{id:'gemini-model',name:'gemini-model'},MODELS.map(m=>{const o=el('option',{value:m.id},m.label);o.selected=m.id===gemini.model;return o;}));
 const error=el('p',{class:'notice',role:'alert',hidden:'hidden'});
 const close=()=>dialog.close();
 const form=el('form',{onsubmit:e=>{
  e.preventDefault();try{
   gemini=saveGeminiSettings(storage,password.control.value.trim()||gemini.key,select.value);
   if(searchPassword.control.value.trim())searchKey=saveSearchKey(storage,searchPassword.control.value);
   password.control.value='';searchPassword.control.value='';close();render();notify('AI instellingen lokaal opgeslagen.');
  }catch(err){error.textContent=err.message;error.hidden=false;}
 }},el('h2',{id:'gemini-title'},'AI instellingen'),
 p(hasKey?'Je eigen sleutel is opgeslagen in deze browser.':'Vul je eigen API sleutel in om producten te genereren.'),
 password.box,el('div',{class:'field'},el('label',{for:'gemini-model'},'Model'),select),
 p('De sleutel blijft in de lokale browseropslag op dit apparaat; niet in projecten, opgeslagen bestanden of GitHub. Browseropslag is niet versleuteld. Gebruik alleen een eigen, beperkte sleutel op een vertrouwd apparaat.','helper'),
 p('Bij genereren worden de prompt, relevante projectgegevens en gekozen bronnen naar de AI dienst van Google verzonden. Gebruik geen persoonsgegevens of vertrouwelijke informatie. Gebruik kan kosten meebrengen.','helper'),
 el('p',{},el('a',{href:'https://aistudio.google.com/apikey',target:'_blank',rel:'noopener noreferrer'},'Sleutel maken in Google AI Studio')),
 h(3,'Online bronnen zoeken'),searchPassword.box,p('Online zoeken gebruikt standaard je bestaande API sleutel. Je kunt daarnaast een eigen Tavily zoeksleutel instellen. Sleutels blijven in deze browser, buiten je projectbestand. Alleen de brontitel en relevante zoekcontext worden naar de zoekdienst gestuurd.','helper'),el('p',{},el('a',{href:'https://app.tavily.com/',target:'_blank',rel:'noopener noreferrer'},'Zoeksleutel maken')),searchKey?btn('Zoeksleutel verwijderen',()=>{try{searchKey=saveSearchKey(storage,'');close();render();notify('Zoeksleutel verwijderd.');}catch(err){error.textContent=err.message;error.hidden=false;}},'secondary'):null,
 error,actions(el('button',{class:'btn',type:'submit'},'Opslaan'),btn('Sluiten',close,'secondary'),hasKey?btn('Sleutel verwijderen',()=>{
  try{removeGeminiKey(storage);gemini={...gemini,key:''};close();render();notify('API sleutel verwijderd uit deze browser.');}
  catch{error.textContent='Verwijderen uit de browseropslag is niet gelukt.';error.hidden=false;}
 },'secondary'):null));
 dialog.append(form);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();password.control.focus();
}

const generationKey=(projectId,phaseId,itemId,courseId=active?.activeCourseId)=>projectId+':'+phaseId+':'+itemId+(courseScoped(phaseId)&&courseId?':'+courseId:'');
function promptSnapshot(item,followup='',afterRead=false){
 const key=generationKey(active.id,phase,item.id);
 const latest=generatedDrafts.get(key)?.text??getPhaseProduct(active,phase,item.id)?.result??'';
 const built=buildProductPrompt(active,phase,item.id,{afterRead,...(followup?{followup,currentResult:latest}:{})});
 return {...built,full:SYSTEM_INSTRUCTION+'\n\n'+built.prompt};
}
function linkedText(value){
 const pieces=[];let end=0;
 for(const match of String(value).matchAll(/https?:\/\/[^\s<>"\])]+/g)){
  const url=match[0].replace(/[.,;:!?]+$/,'');pieces.push(String(value).slice(end,match.index),sourceLink(url)||url);end=match.index+url.length;
 }
 pieces.push(String(value).slice(end));return pieces;
}
function warningBox(title,warnings){
 if(!warnings?.length)return null;
 return el('aside',{class:'product-warnings',role:'note'},h(4,title),el('ul',{},[...new Set(warnings)].map(w=>el('li',{},linkedText(w)))));
}
function formattedResult(markdown,id){
 const view=el('div',{class:'formatted-result',id});
 updateFormatted(view,markdown);return view;
}
function foldNode(title,content,kind='section'){
 return el('details',{class:'fold-node fold-'+kind,'data-fold':''},el('summary',{},el('span',{},title),el('span',{class:'toggle-text','aria-hidden':'true'})),el('div',{class:'fold-body'},content));
}
function foldTree(nodes,label){
 const content=el('div',{class:'fold-tree'},nodes);
 const toggle=btn('Alles uitklappen',()=>{
  const all=[...content.querySelectorAll('details[data-fold]')];
  const open=all.some(d=>!d.open);
  for(const d of all)d.open=open;
  update();
 },'secondary');
 toggle.setAttribute('aria-label','Alles uitklappen: '+label);
 function update(){
  const all=[...content.querySelectorAll('details[data-fold]')],expanded=all.length>0&&all.every(d=>d.open);
  toggle.textContent=expanded?'Alles inklappen':'Alles uitklappen';
  toggle.setAttribute('aria-label',toggle.textContent+': '+label);
 }
 content.addEventListener('toggle',update,true);
 return el('div',{class:'fold-overview'},actions(toggle),content);
}
function courseGroups(groups,renderCourse){
 return groups.map(year=>foldNode(year.label+' ('+year.periods.reduce((n,period)=>n+period.courses.length,0)+')',
  year.periods.map(period=>foldNode(period.label+' ('+period.courses.length+')',period.courses.map(renderCourse),'period')),'year'));
}
function resultNodes(sections,registered){
 return sections.flatMap(section=>{
  if(section.type==='courses')return courseGroups(section.groups,course=>foldNode(course.code+' '+course.name,[
   course.node.body.some(line=>line.trim())?formattedResult(course.node.body.join('\n')):null,
   resultNodes(resultSections(course.node,registered,{year:course.year,period:course.period}),registered)
  ],'course'));
  return foldNode(section.title.replace(/\*\*/g,''),[
   section.body.trim()?formattedResult(section.body):null,
   resultNodes(section.children,registered)
  ]);
 });
}
function productResult(markdown,id,title){
 const view=el('div',{class:'formatted-result product-result',id,'data-result-title':title});
 updateFormatted(view,markdown);return view;
}
function updateFormatted(view,markdown){
 if(!String(markdown||'').trim()){view.replaceChildren(p('Nog geen resultaat.','helper'));return;}
 if(!view.dataset.resultTitle){view.innerHTML=markdownToHtml(formatProductMarkdown(markdown,{headings:false}));return;}
 const tree=markdownTree(formatProductMarkdown(markdown)),registered=active?.courses||[];
 const root=!tree.body.some(line=>line.trim())&&tree.children.length===1&&tree.children[0].title.toLowerCase()===view.dataset.resultTitle.toLowerCase()?tree.children[0]:tree;
 const nodes=[root.body.some(line=>line.trim())?foldNode('Producttekst',formattedResult(root.body.join('\n'))):null,...resultNodes(resultSections(root,registered),registered)].filter(Boolean);
 view.replaceChildren(nodes.length?foldTree(nodes,view.dataset.resultTitle):p('Nog geen resultaat.','helper'));
}
function registeredCourseTree(courses,kind='year',controls=null){
 return foldTree(courseGroups(groupCourses(courses),course=>foldNode(course.code+' '+course.name+(course.load?' · '+course.load:''),[
  formattedResult(courseRecordMarkdown(active,course,kind)),controls?.(course)
 ],'course')),'cursusoverzicht');
}
function syncPromptPreviews(){
 if(screen!=='workspace'||!active)return;
 for(const panel of document.querySelectorAll('[data-prompt-panel]')){
  if(panel.dataset.expanded!=='true')continue;
  const item=catalog[phase]?.find(p=>p.id===panel.dataset.promptPanel);if(!item)continue;
  const snapshot=promptSnapshot(item);
  const summary=panel.querySelector('[data-prompt-summary]');
  if(summary)summary.textContent=(snapshot.missing.length?'Nog niet beschikbaar: '+snapshot.missing.join(', ')+'. Je kunt op basis van beschikbare informatie een voorlopige uitwerking genereren.':'De gevraagde informatie is beschikbaar of wordt nog online opgezocht.')+' Geselecteerde bronnen: '+snapshot.sourceCount+'. Gebruikte producten: '+snapshot.dependencyCount+'.';
  const notice=panel.querySelector('[data-source-warnings]');
  if(notice)notice.replaceChildren(...[warningBox('Bronwaarschuwingen '+productName(item,active.sector),snapshot.warnings)].filter(Boolean));
  const inspect=panel.querySelector('[data-full-prompt]');
  if(inspect)inspect.textContent=snapshot.full;
 }
}
async function copyPrompt(item,followup=''){
 try{await navigator.clipboard.writeText(promptSnapshot(item,followup).full);notify('Volledige prompt gekopieerd.');}
 catch{notify('Kopiëren is niet gelukt. Open de volledige prompt en selecteer de tekst.');}
}
function generationPreparation(item,followup='',{afterRead=false}={}){
 if(sourceDraft?.itemId===item.id||legacyDraft?.itemId===item.id){
  notify('Sla de bronbewerking op of annuleer deze voordat je genereert.');revealProductSources(item,sourceDraft?'source-form':null);return;
 }
 const previous=$('generation-preparation');if(previous)previous.remove();
 const name=productName(item,active.sector),dialog=el('dialog',{id:'generation-preparation',class:'gemini-dialog preparation-dialog','aria-labelledby':'preparation-title'});
 const close=()=>dialog.close(),summary=el('div',{class:'preparation-summary','aria-live':'polite'}),footer=el('div',{class:'actions preparation-actions'});
 const prep=productPreparation(active,phase,item.id,{afterRead});
 const missingInput=prep.inputs.filter(i=>!i.available&&!i.optional);
 const update=()=>{
  const latest=productPreparation(active,phase,item.id,{afterRead});
  const missingSources=latest.missing.filter(x=>x.type!=='input');
  const needsOfficial=item.id==='landelijk-opleidingsprofiel'&&latest.sources.some(g=>g.key==='Officieel landelijk profiel'&&g.state==='missing');
  summary.replaceChildren(...[
   latest.missing.length?p('Nog niet beschikbaar: '+latest.missing.map(x=>x.label).join(', ')+'.','notice'):p('De gevraagde informatie is beschikbaar of kan online worden gezocht of ingelezen.','helper'),
   needsOfficial?p('Voeg eerst het bestaande officiële document toe. De applicatie kan dit document samenvatten, maar maakt geen nieuw officieel document.','helper'):missingSources.length?p('Wil je de ontbrekende bronnen of producten nog toevoegen? Je kunt ook bewust verdergaan met de beschikbare informatie.','helper'):null,
   latest.selected.some(s=>s.usability==='pending')?p('Deze bronnen worden vóór generatie online gezocht of ingelezen: '+latest.selected.filter(s=>s.usability==='pending').map(s=>s.title).join(', ')+'.','helper'):null].filter(Boolean));
  footer.replaceChildren(...[
   latest.missing.some(x=>x.type!=='input')?btn('Bronnen kiezen of toevoegen',()=>{close();revealProductSources(item);},'secondary'):null,
   needsOfficial?null:btn(followup?'Vervolgprompt uitvoeren':latest.missing.length?'Uitvoeren met beschikbare informatie':'Prompt uitvoeren',()=>{
    const accepted=productPreparation(active,phase,item.id,{afterRead}).missing.map(x=>x.type+':'+x.key);
    close();generateProduct(item,followup,{afterRead,accepted});
   }),btn('Annuleren',close,'secondary')].filter(Boolean));
 };
 dialog.append(...[el('h2',{id:'preparation-title'},'Voorbereiding '+name),
  p(item.id==='landelijk-opleidingsprofiel'?'Controleer de bestaande officiële bron voordat je een samenvatting maakt.':'Controleer de informatie en bronnen voordat je dit product genereert.'),
  afterRead?p('Een of meer online bronnen konden niet worden gevonden of ingelezen. Vul de bron aan of ga bewust verder.','notice'):null,
  prep.products.length||prep.sources.length?el('section',{class:'preparation-section'},h(3,'Vereiste bronnen en producten'),sourceRequirementRows(item,prep,close,{followup})):p('Er zijn geen specifieke voorwaardelijke bronnen vereist.','helper'),
  prep.derived.length?p('Wordt afgeleid uit bronnen en producten: '+prep.derived.map(i=>i.label).join(', ')+'.','helper'):null,
  prep.selected.length?el('section',{class:'preparation-section'},h(3,'Geselecteerde bronnen'),el('ul',{},prep.selected.map(s=>el('li',{},s.title+' · '+(s.usability==='available'?'Inhoud beschikbaar':s.usability==='pending'?'Wordt online gezocht of ingelezen':'Inhoud ontbreekt'))))):null,
  missingInput.length?el('section',{class:'preparation-section'},h(3,'Praktische gegevens'),missingInput.map((input,i)=>requirementField(input.key,'prep-'+item.id+'-'+i,update,true))):null,
  prep.inputs.some(i=>i.optional&&!i.available)?el('details',{class:'preparation-existing'},el('summary',{},'Optionele informatie'),prep.inputs.filter(i=>i.optional&&!i.available).map((input,i)=>requirementField(input.key,'prep-optional-'+item.id+'-'+i,update,true))):null,
  prep.inputs.some(i=>i.available)?el('details',{class:'preparation-existing'},el('summary',{},'Reeds beschikbare informatie'),prep.inputs.filter(i=>i.available).map((input,i)=>requirementField(input.key,'prep-existing-'+item.id+'-'+i,update,true))):null,
  summary,p('De gekozen informatie en bronnen worden pas na bevestiging naar de AI dienst verzonden. Gebruik geen persoonsgegevens of vertrouwelijke informatie.','helper'),footer].filter(Boolean));
 update();document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
}
async function generateProduct(item,followup='',{afterRead=false,accepted=[]}={}){
 if(!gemini.key){geminiSettings();return;}
 const projectId=active.id,phaseId=phase,courseId=active.activeCourseId,key=generationKey(projectId,phaseId,item.id,courseId);
 const stillHere=()=>active?.id===projectId&&phase===phaseId&&(!courseScoped(phaseId)||active.activeCourseId===courseId);
 if(generationJobs.has(key))return;
 let snapshot=promptSnapshot(item,followup,afterRead); const controller=new AbortController(),model=gemini.model,apiKey=gemini.key;
 let generationProject=active;const prior=generatedDrafts.get(key)?.text??getPhaseProduct(active,phase,item.id)?.result??'';
 const name=productName(item,active.sector);
 if(!snapshot.data||!snapshot.prompt.trim())return;
 generationJobs.set(key,{controller,model,followup:!!followup});
 if(followup)opened.set(projectId+':'+phaseKey(generationProject,phaseId)+':followup:'+item.id,true);
 
 render();
 const timeout=setTimeout(()=>controller.abort(),600000);
 let received=false;
 try{
  const selected=afterRead?[]:availableProductSources(generationProject,phaseId,item.id).filter(s=>getProductSources(generationProject,phaseId,item.id).includes(s.ref)&&s.kind==='Bron'&&needsSourceRetrieval(s));
  if(selected.length){
   notify('Geselecteerde bronnen worden online gezocht en ingelezen…');
   for(const source of selected){
    if(controller.signal.aborted)throw new DOMException('Gestopt','AbortError');
    const id=source.ref.slice(7),context=sourceSearchContext(generationProject,phaseId,item.id,source);
    const apply=(online,discovery)=>{
     const update=p=>{let q=online?updateSourceOnline(p,id,source.url,online):p;if(discovery)q=updateSourceDiscovery(q,id,discovery);return q;};
     generationProject=update(generationProject);
     const current=projects.find(p=>p.id===projectId);if(current)updateStoredProject(refreshProducts(update(current)));
    };
    const result=await retrieveSource({source,context,key:apiKey,model,searchKey,signal:controller.signal,onOnline:online=>apply(online,null),onDiscovery:found=>apply(null,found)});
    apply(result.online,result.discovery);
   }
   const built=buildProductPrompt(generationProject,phaseId,item.id,{afterRead:true,...(followup?{followup,currentResult:prior}:{})});
   snapshot={...built,full:SYSTEM_INSTRUCTION+'\n\n'+built.prompt};
  }
  const checked=productPreparation(generationProject,phaseId,item.id,{afterRead:true});
  if((item.id==='landelijk-opleidingsprofiel'&&checked.sources.some(g=>g.key==='Officieel landelijk profiel'&&g.state!=='available'))||checked.missing.some(x=>!accepted.includes(x.type+':'+x.key))){
   if(stillHere()){generationJobs.delete(key);render();generationPreparation(item,followup,{afterRead:true});}
   return;
  }
  const result=await generateWithGemini({key:apiKey,model,prompt:snapshot.prompt,systemInstruction:SYSTEM_INSTRUCTION,signal:controller.signal});
  const formatted=composeProductResult(item.id==='landelijk-opleidingsprofiel'?'Samenvatting '+name:name,result,[...snapshot.warnings,...checked.missing.map(x=>'Niet aangeleverd: '+x.label+'. Controleer de uitwerking voordat je deze overneemt.')]);
  const latest=generatedDrafts.get(key);
  // A new response only replaces the previous draft after successful parsing.
  generatedDrafts.set(key,{...formatted,model,prompt:snapshot.prompt,followup,previousDraft:latest?{text:latest.text,warnings:latest.warnings,partial:latest.partial,prompt:latest.prompt,followup:latest.followup,model:latest.model,createdAt:latest.createdAt}:null,createdAt:now()});
  received=true;
  const current=projects.find(p=>p.id===projectId);
  const existing=current&&getPhaseProduct(current,phaseId,item.id,courseId)?.result?.trim();
  if(current&&!existing&&!formatted.partial&&formatted.text.trim()){
   // Save the first complete generated concept as a regular, reusable result.
   // Preserve the currently selected course when a background generation completes.
   const target=courseScoped(phaseId)?{...current,activeCourseId:courseId}:current;
   const saved=refreshProducts(saveProductWarnings(savePhaseProduct(target,phaseId,item.id,formatted.text),phaseId,item.id,formatted.warnings));
   const updated={...saved,activeCourseId:current.activeCourseId};
   generatedDrafts.delete(key);
   if(active?.id===projectId)replaceProject(updated);else{projects=projects.map(p=>p.id===projectId?updated:p);store();}
   opened.set(projectId+':'+phaseKey(target,phaseId)+':saved:'+item.id,true);
   if(stillHere())notify((item.id==='landelijk-opleidingsprofiel'?'Samenvatting '+name:name)+' opgeslagen als uitwerking en beschikbaar als bron.');
  }else if(stillHere())notify(name+' gegenereerd. Controleer en neem het resultaat over.');

 }catch(err){
  if(stillHere())notify(err.name==='AbortError'?'Generatie gestopt of tijdslimiet bereikt.':err.message);
 }finally{
  clearTimeout(timeout);generationJobs.delete(key);
  if(screen==='workspace'&&stillHere()){
   if(received){const scope=projectId+':'+phaseKey(active,phaseId,courseId);opened.set(scope+':product:'+item.id,true);opened.set(scope+':saved:'+item.id,true);}
   render();
   if(received)(document.getElementById('generated-view-'+item.id)||document.getElementById('result-view-'+item.id))?.scrollIntoView({block:'start'});
  }
 }
}
function promptPanel(item,scope){
 const name=productName(item,active.sector),key=generationKey(active.id,phase,item.id),job=generationJobs.get(key);
 const run=el('button',{type:'button',class:'btn',disabled:!!job,onclick:()=>generationPreparation(item)},job&&!job.followup?'Uitwerken…':'Prompt uitvoeren');
 run.setAttribute('aria-label',job&&!job.followup?'Prompt wordt uitgevoerd: '+name:'Prompt uitvoeren: '+name);
 const panel=actionDisclosure('Prompt '+name,scope+':fullprompt:'+item.id,[
  el('p',{class:'helper','data-prompt-summary':''},''),
  el('pre',{class:'full-prompt-text','data-full-prompt':''},''),
  actions(btn('Kopieer volledige prompt',()=>copyPrompt(item),'secondary'),promptOverride(active,phase,item.id)!==null?btn('Herstel standaardopdracht',()=>{replaceProject(savePrompt(active,phase,item.id,null));render();},'secondary'):null),
  el('div',{'data-source-warnings':''}),
  p('De prompt en geselecteerde bronnen worden naar de AI dienst verzonden. Gebruik geen persoonsgegevens of vertrouwelijke informatie. Gebruik kan kosten meebrengen.','helper')
 ],{id:'prompt-section-'+item.id,controls:[run,...(job?[btn('Stop',()=>job.controller.abort(),'secondary')]:[])],cls:'product-prompt-disclosure',onOpen:syncPromptPreviews});
 panel.dataset.promptPanel=item.id;
 return panel;
}
function editResult(name,id,value,view,onChange,key){
 const editor=field(name,id,{tag:'textarea',rows:10,placeholder:'Schrijf of plak '+name.toLowerCase()+'. Markdown is toegestaan.',oninput:e=>{
  updateFormatted(view,e.target.value);onChange(e.target.value);
 }});
 editor.control.value=value||'';
 const box=el('div',{class:'result-editor'},editor.box,actions(btn('Bewerking sluiten',()=>{opened.set(key,false);box.hidden=true;},'secondary')));
 box.hidden=opened.get(key)!==true;
 return box;
}
function draftResultPanel(item,scope){
 const name=productName(item,active.sector),key=generationKey(active.id,phase,item.id);
 const generated=generatedDrafts.get(key),job=generationJobs.get(key);
 if(!generated)return null;
 const existing=getPhaseProduct(active,phase,item.id)?.result||'';
 const view=productResult(generated.text,'generated-view-'+item.id,name);
 return el('section',{class:'generated-product'},h(3,item.id==='landelijk-opleidingsprofiel'?'Samenvatting '+name:'Gegenereerd '+name),view,
  editResult('gegenereerd '+name,'draft-'+item.id,generated.text,view,value=>generated.text=formatProductMarkdown(value),scope+':draftedit:'+item.id),
  warningBox('Waarschuwingen '+name,[...generated.warnings,...(generated.partial?['De uitvoerlimiet is bereikt. Controleer of het product volledig is.']:[])]),
  actions(
   el('button',{class:'btn',type:'button',disabled:!!job,onclick:()=>{
    if(!generated.text.trim()){notify('Het resultaat is leeg.');return;}
    if(existing&&!window.confirm('Wil je de opgeslagen uitwerking vervangen door deze uitwerking?'))return;
    const updated=savePhaseProduct(active,phase,item.id,generated.text);
    replaceProject(refreshProducts(saveProductWarnings(updated,phase,item.id,generated.warnings)),true);
    generatedDrafts.delete(key);opened.set(scope+':saved:'+item.id,true);render();notify(name+' opgeslagen en beschikbaar als productbron.');
   }},existing?'Vervang uitwerking':'Neem over als uitwerking'),
   generated.previousDraft&&!job?btn('Vorige uitwerking',()=>{
    generatedDrafts.set(key,{...generated.previousDraft,previousDraft:null});render();
   },'secondary'):null,
   !job?btn('Verwerp uitwerking',()=>{generatedDrafts.delete(key);render();},'secondary'):null
  ),p('Neem het product over om het op te slaan en als bron te gebruiken.','helper'));
}
function courseProposalPanel(item){
 if(item.id!=='cursusverdeling'||active.sector!=='hbo')return null;
 const section=el('section',{class:'source-online-options'},h(4,'Cursussen overnemen'),p('Neem het opgeslagen voorstel pas over nadat je de indeling en EC hebt gecontroleerd. De cursuslijst wordt niet automatisch gewijzigd.','helper'));
 section.hidden=!getPhaseProduct(active,'opleiding',item.id)?.result?.trim();section.dataset.courseProposal='';
 section.append(actions(btn('Controleer en neem cursussen over',()=>{
  try{
   const stored=getPhaseProduct(active,'opleiding',item.id);
   if(!stored?.result?.trim())throw Error('Sla eerst het Cursusprogramma op.');
   const rows=readCourseProposal(active,stored.result);
   if(active.courses?.length)throw Error('Er zijn al cursussen geregistreerd. Bewerk of voeg de onderdelen handmatig toe in Cursussen en jaarplanning.');
   if(!window.confirm('Wil je '+rows.length+' voorgestelde cursussen overnemen in de cursuslijst?'))return;
   replaceProject(refreshProducts(adoptCourseProposal(active,stored.result)),true);render();notify(rows.length+' cursussen overgenomen in de jaarplanning.');
  }catch(err){notify(err.message);}
 },'secondary')));
 return section;
}
function savedResultPanel(item,scope){
 const name=productName(item,active.sector);
 const stored=getPhaseProduct(active,phase,item.id);
 const existingSources=productPreparation(active,phase,item.id).existingSources.filter(s=>s.usability==='available');
 const view=productResult(stored?.result||'','result-view-'+item.id,name);
 const showEditor=!!stored?.result?.trim()||!existingSources.length||opened.get(scope+':resultedit:'+item.id)===true;
 const courseNumber=selectedCourse(active)?.code.slice(1)||'1';
 const codes={'landelijke-doelen':'LaD1, LaD2','opleidingsplan':'O1, SO1.1, OD1','cursusdoelen':'CD'+courseNumber+'.1, CD'+courseNumber+'.2','lesdoelen':'LD'+courseNumber+'.1, LD'+courseNumber+'.2','persoonlijke-doelen':'PD1, PD2'};

 return el('section',{class:'saved-product'},generatedDrafts.has(generationKey(active.id,phase,item.id))&&stored?.result?.trim()?h(3,'Opgeslagen uitwerking'):null,!stored?.result?.trim()&&existingSources.length?p('Bestaand product beschikbaar onder Bronnen voor '+name+'. Een aparte uitwerking is niet nodig.','helper'):p('Hier staat de opgeslagen uitwerking van '+name.toLowerCase()+'.','helper'),
  !stored?.result?.trim()&&existingSources.length?actions(existingSources.map(s=>btn('Sla op: '+s.title,()=>downloadMarkdown(name+' '+s.title,sourceEntryMarkdown(active,s),s.ref),'secondary'))):null,showEditor&&codes[item.id]?p('Gebruik vaste codes, bijvoorbeeld '+codes[item.id]+'. Houd oorspronkelijke broncodes apart.','helper'):null,showEditor?view:null,
  showEditor?editResult(name,'result-'+item.id,stored?.result||'',view,value=>{
   replaceProject(refreshProducts(savePhaseProduct(active,phase,item.id,value)));syncSourcePanels();syncPromptPreviews();
   const follow=document.querySelector('[data-followup-for="'+item.id+'"]');
   if(follow)follow.hidden=!value.trim()&&!generatedDrafts.has(generationKey(active.id,phase,item.id));
   if(item.id==='cursusverdeling'){const proposal=document.querySelector('[data-course-proposal]');if(proposal)proposal.hidden=!value.trim();}
  },scope+':resultedit:'+item.id):null,
  warningBox('Waarschuwingen bij '+name,getProductWarnings(active,phase,item.id)),
  courseProposalPanel(item),
  showEditor?actions(btn('Markdown opslaan',()=>{
   const saved=getPhaseProduct(active,phase,item.id);
   if(!saved?.result?.trim()){notify('Werk eerst '+name+' uit.');return;}
   // Recalculate old exports using the current product-only format.
   replaceProject(refreshProducts(savePhaseProduct(active,phase,item.id,saved.result)));
   const product=getPhaseProduct(active,phase,item.id);
   downloadMarkdown(courseProductTitle(product),product.markdown,'product:'+product.id);
  },'secondary')):null
 );
}
function followupPanel(item,scope){
 const name=productName(item,active.sector),key=generationKey(active.id,phase,item.id);
 const job=generationJobs.get(key),generated=generatedDrafts.get(key);
 const result=generated?.text??getPhaseProduct(active,phase,item.id)?.result??'';
 const editor=field('Vervolgprompt '+name,'followup-'+item.id,{tag:'textarea',rows:4,placeholder:'Bijv. Licht de keuzes beter toe, maak de formulering concreter of pas de uitwerking aan op basis van een gekozen bron.',oninput:e=>{
  replaceProject(saveFollowup(active,phase,item.id,e.target.value));
  run.disabled=!!job||!e.target.value.trim();
  if(full.open)full.querySelector('pre').textContent=promptSnapshot(item,e.target.value).full;
 }});
 editor.control.value=getFollowup(active,phase,item.id);
 const full=el('details',{class:'full-prompt',ontoggle:e=>{if(e.target.open&&e.target.isConnected)e.target.querySelector('pre').textContent=promptSnapshot(item,editor.control.value).full;}},el('summary',{},'Volledige vervolgprompt '+name+' bekijken'),el('pre',{},''));
 const run=el('button',{class:'btn',type:'button',disabled:!!job||!editor.control.value.trim(),onclick:()=>generationPreparation(item,editor.control.value.trim())},job?.followup?'Uitwerken…':'Voer vervolgprompt uit');
 const panel=disclosure('Vervolgprompt '+name,scope+':followup:'+item.id,[
  p('De vervolgprompt bouwt voort op '+(generated?'de laatst gegenereerde uitwerking':'het opgeslagen resultaat')+' en gebruikt de actuele productgegevens en gekozen bronnen.','helper'),
  editor.box,full,actions(run,job?btn('Stop',()=>job.controller.abort(),'secondary'):btn('Kopieer vervolgprompt',()=>copyPrompt(item,editor.control.value.trim()),'secondary'))
 ],false,'product-prompt-disclosure');
 panel.dataset.followupFor=item.id;panel.hidden=!result.trim();return panel;
}
function workPanel(item,scope){
 const name=productName(item,active.sector),key=generationKey(active.id,phase,item.id),draft=generatedDrafts.get(key);
 const edit=btn('Bewerken',()=>{
  if(!generatedDrafts.has(key)){openCanonicalResult(item.id);return;}
  opened.set(scope+':saved:'+item.id,true);opened.set(scope+':draftedit:'+item.id,true);
  render();const editor=document.getElementById('draft-'+item.id);editor?.scrollIntoView({block:'center'});editor?.focus({preventScroll:true});
 },'secondary');
 edit.setAttribute('aria-label','Bewerken: '+name);
 const stored=getPhaseProduct(active,phase,item.id)?.result?.trim();
 return actionDisclosure('Uitwerking',scope+':saved:'+item.id,[
  draftResultPanel(item,scope),
  !draft||stored||opened.get(scope+':resultedit:'+item.id)===true?savedResultPanel(item,scope):null,
  draft&&stored?actions(btn('Bewerk opgeslagen uitwerking',()=>openCanonicalResult(item.id),'secondary')):null,
  followupPanel(item,scope)
 ],{id:'work-section-'+item.id,controls:[edit],cls:'product-source-disclosure product-work-section'});
}
function syncProductAvailability(){
 if(!active)return;
 for(const mark of document.querySelectorAll('[data-product-availability]')){
  mark.hidden=!productAvailable(active,phase,mark.dataset.productAvailability);
 }
}
function phaseProduct(item,scope){
 const name=productName(item,active.sector),key=scope+':product:'+item.id;
 const help=productHelp(item.id,name,scope+':selected:'+item.id,'row-help');
 const mark=el('span',{class:'product-available','data-product-availability':item.id,role:'img','aria-label':'Product beschikbaar',title:'Product beschikbaar'},'✓');
 mark.hidden=!productAvailable(active,phase,item.id);
 const initiallyOpen=opened.get(key)===true;
 const body=el('div',{class:'section-body',id:'product-body-'+item.id});body.hidden=!initiallyOpen;
 const toggle=el('button',{class:'btn secondary product-open',type:'button','aria-expanded':String(initiallyOpen),'aria-controls':body.id,onclick:()=>{
  const isOpen=body.hidden;body.hidden=!isOpen;opened.set(key,isOpen);toggle.textContent=isOpen?'Sluit':'Open';toggle.setAttribute('aria-expanded',String(isOpen));if(isOpen){populate();syncPromptPreviews();}
 }},initiallyOpen?'Sluit':'Open');
 const section=el('section',{class:'section-disclosure product-disclosure product-shell',id:'product-'+item.id},el('div',{class:'product-shell-header'},help,mark,toggle),body);
 function populate(){
  if(body.childElementCount)return;
  if(courseScoped(phase)&&!selectedCourse(active)){
   body.append(p('Kies of voeg eerst een '+sectors[active.sector].course.toLowerCase()+' toe om dit product uit te werken.','helper'));return;
  }
  const prep=productPreparation(active,phase,item.id);
  const nodes=[actionDisclosure('Bronnen voor '+name,scope+':sources:'+item.id,[productSourceSelector(item,scope)],{id:'source-section-'+item.id,cls:'product-source-disclosure product-sources-section'}),
   prep.inputs.length?disclosure('Praktische gegevens voor '+name,scope+':required:'+item.id,prep.inputs.map((input,i)=>requirementField(input.key,'req-'+item.id+'-'+i,null,true)),false,'product-source-disclosure'):null,
   ['cursusverdeling','programma','toetsprogramma','ontwikkelopdracht','dossier','leerlijnen','dekking-landelijk'].includes(item.id)&&(active.courses||[]).length?disclosure('Cursusoverzicht '+name,scope+':course-overview:'+item.id,[
    registeredCourseTree(courseOverview(active),item.id==='toetsprogramma'?'assessment':item.id==='programma'?'programme':'year'),
    actions(btn('Overzicht opslaan',()=>downloadMarkdown('Cursusoverzicht '+name,yearPlanMarkdown(active,item.id==='toetsprogramma'?'assessment':item.id==='programma'?'programme':'year'),'course-overview:'+item.id),'secondary'))
   ],false):null,
   promptPanel(item,scope),workPanel(item,scope)];
  body.append(...nodes.filter(Boolean));
 }
 if(initiallyOpen)populate();
 return section;
}

function courseProductTitle(product){
 const c=(active.courses||[]).find(c=>c.id===product.courseId);
 return product.title+(c?' '+c.code+' '+c.name:'');
}
function courseForm(){
 const d=courseDraft,label=sectors[active.sector].course;
 const fields=[
  ['Naam '+label.toLowerCase(),'name','Bijv. Inleiding in het vakgebied',true],
  ['Leerjaar','year','Bijv. 1'],
  ['Periode','period','Bijv. Kwartiel 2 of Semester 1'],
  ['Omvang','load',['hbo','wo'].includes(active.sector)?'Bijv. 5 EC':'Bijv. 40 uur'],
  ['Toetsmoment','assessment','Bijv. Einde van kwartaal 2'],
  [requirementName('Opleidingsdoelen',active.sector)+' (codes)','goals','Bijv. OD1, OD3'],
  ['Oorspronkelijke code','originalCode','Bijv. de bestaande cursuscode'],
  ['Subonderwerpen','subtopics','Bijv. SO1.1, SO2.1'],
  ['Strategische thema’s','themes','Bijv. duurzaamheid en innovatie'],
  ...((active.sector==='hbo')?[['ZelCom','zelcom','Bijv. Laag, Midden of Hoog']]:[]),
  ['Interdisciplinaire onderdelen','interdisciplinary','Bijv. gezamenlijk project']
 ].map(([label,key,placeholder,required])=>field(label,'course-'+key,{type:'text',required:!!required,placeholder,value:d[key]||'',oninput:e=>d[key]=e.target.value}));
 return el('form',{class:'source-form',onsubmit:e=>{
  e.preventDefault();try{replaceProject(refreshProducts(saveCourse(active,d,d.id)),true);courseDraft=null;render();}catch(err){notify(err.message);}
 }},h(3,d.id?label+' bewerken':label+' toevoegen'),d.id?p('Vaste code: '+d.code,'helper'):null,fields.map(f=>f.box),actions(el('button',{class:'btn',type:'submit'},'Opslaan'),btn('Annuleren',()=>{courseDraft=null;render();},'secondary')));
}
function courseManager(){
 const label=sectors[active.sector].course,plural=label==='Thema'?'Thema’s':label==='Vak'?'Vakken':label==='Module'?'Modules':'Cursussen',courses=courseOverview(active),chosen=selectedCourse(active);
 const choose=el('select',{id:'course-select',onchange:e=>{courseDraft=null;sourceDraft=null;legacyDraft=null;opened.clear();opened.set(active.id+':course-manager:'+phase,true);replaceProject(selectCourse(active,e.target.value));render();}},el('option',{value:''},'Kies '+label.toLowerCase()),groupCourses(courses).flatMap(year=>year.periods.map(period=>el('optgroup',{label:year.label+' · '+period.label},period.courses.map(c=>el('option',{value:c.id},c.code+' · '+c.name))))));
 choose.value=chosen?.id||'';
 const openForm=(c=null)=>{courseDraft=c?{...c}:{name:'',year:'',period:'',load:'',assessment:'',goals:'',originalCode:''};opened.set(active.id+':course-manager:'+phase,true);render();$('course-name')?.focus();};
 const editButtons=actions(btn(label+' toevoegen',()=>openForm()),chosen?btn(label+' bewerken',()=>openForm(chosen),'secondary'):null);
 const bulk=field('Namen of tabel uit spreadsheet','course-bulk',{tag:'textarea',rows:5,placeholder:'Eén naam per regel, of plak cellen uit een spreadsheet.'});
 const bulkForm=el('details',{class:'product-source-disclosure'},el('summary',{},'Meerdere '+plural.toLowerCase()+' toevoegen'),
  el('form',{class:'source-form',onsubmit:e=>{e.preventDefault();try{replaceProject(refreshProducts(addCourses(active,bulk.control.value)),true);render();}catch(err){notify(err.message);}}},
   p('Plak zonder kopregel. Kolomvolgorde: naam, leerjaar, periode, omvang, toetsmoment, opleidingsdoelcodes, oorspronkelijke code. Alleen de naam is verplicht.','helper'),
   bulk.box,el('button',{class:'btn',type:'submit'},'Toevoegen')));

 return disclosure(phase==='opleiding'?plural+' en jaarplanning':label+' kiezen'+(chosen?' · '+chosen.code+' '+chosen.name:''),active.id+':course-manager:'+phase,[
  p('Elke '+label.toLowerCase()+' heeft een vaste code en eigen producten. De gegevens worden hergebruikt in de programma’s en jaarplanning.','helper'),
  courses.length?el('div',{class:'field'},el('label',{for:'course-select'},label),choose):null,
  editButtons,courseDraft?courseForm():null,phase==='opleiding'?bulkForm:null,
  phase==='opleiding'&&courses.length?el('section',{},h(3,'Jaarplanning'),registeredCourseTree(courses,'year',c=>actions(btn(label+' bewerken',()=>openForm(c),'secondary'))),actions(btn('Jaarplanning opslaan',()=>downloadMarkdown('Jaarplanning',yearPlanMarkdown(active),'year-plan'),'secondary'))):null,
  phase==='opleiding'&&courses.length?p('Alle '+plural.toLowerCase()+' staan automatisch in de prompt voor het '+productName(catalog.opleiding.find(p=>p.id==='programma'),active.sector).toLowerCase()+' en '+productName(catalog.opleiding.find(p=>p.id==='toetsprogramma'),active.sector).toLowerCase()+'.','helper'):null
 ],false);
}
function futureContent(){
 const options=catalog[phase]||[],scope=active.id+':'+phaseKey(active,phase);
 const list=el('div',{class:'phase-product-list'},options.map(item=>phaseProduct(item,scope)));
 const toggle=btn('Alles uitklappen',()=>{
  const buttons=[...list.querySelectorAll('.product-open')],open=buttons.some(b=>b.getAttribute('aria-expanded')!=='true');
  for(const button of buttons)if((button.getAttribute('aria-expanded')==='true')!==open)button.click();
  update();
 },'secondary');
 function update(){
  const buttons=[...list.querySelectorAll('.product-open')],expanded=buttons.length>0&&buttons.every(b=>b.getAttribute('aria-expanded')==='true');
  toggle.textContent=expanded?'Alles inklappen':'Alles uitklappen';
  toggle.setAttribute('aria-label',toggle.textContent+': producten');
 }
 list.addEventListener('click',()=>update());update();
 return [(phase==='opleiding'||courseScoped(phase))?courseManager():null,
  el('section',{class:'phase-products'},el('div',{class:'phase-product-heading'},h(2,'Producten'),options.length?toggle:null),list)];
}

function phaseNavigation(index,position){
 const previous=el('button',{class:'btn secondary',type:'button',disabled:index===0,onclick:()=>setPhase(phases[index-1].id)},'Vorige');
 const next=el('button',{class:'btn',type:'button',disabled:index===phases.length-1,onclick:()=>nextPhase(phases[index+1].id)},'Volgende');
 return el('nav',{class:'phase-foot phase-navigation '+position,'aria-label':'Fasenavigatie '+(position==='above'?'boven':'onder')},previous,next);
}
function workspace(){
 const i=phases.findIndex(x=>x.id===phase);
 const content=el('div',{},el('div',{class:'project-header'},el('div',{},h(1,active.name),p([sectors[active.sector].name,active.year,active.programme?programmeSummary(active.programme):null].filter(Boolean).join(' · '),'meta')),phase!=='start'?actions(btn('Projectgegevens',editDetails,'secondary'),btn('Projectbestand opslaan',downloadProject,'secondary')):null),mobileNav(),el('div',{class:'phase-heading'},h(2,phaseName(phase,active.sector)),p(phases[i].description)),phaseNavigation(i,'above'),phase==='start'?startContent():futureContent(),phaseNavigation(i,'below'));
 return el('div',{class:'workspace'},nav(),content);
}
function render(scroll=false){
 top.replaceChildren();top.append(el('button',{class:'top-link',type:'button',onclick:geminiSettings},gemini.key?'AI instellingen':'API sleutel'));if(screen!=='home')top.append(el('button',{class:'top-link',type:'button',onclick:goHome},'Projecten'));
 main.replaceChildren(screen==='home'?home():screen==='list'?list():screen==='new'||screen==='edit'?detailForm():workspace());
 syncPromptPreviews();
 if(scroll){window.scrollTo(0,0);main.focus({preventScroll:true});}
}
$('home').addEventListener('click',goHome);
render();
if('serviceWorker' in navigator)navigator.serviceWorker.getRegistration().then(reg=>{if(reg)reg.update().catch(()=>{});}).catch(()=>{});
