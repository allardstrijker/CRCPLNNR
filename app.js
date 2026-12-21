import {sectors,phases,catalog,phaseName,productName,requirementName} from './catalog.js';
import {readLibrary,persist,createProject,updateDetails,validateProject,needsDetails,projectTitle,projectMarkdown,startplanMarkdown,sourceMarkdown,saveProduct,setPlan,filename,uid,now} from './model.js';
const $=id=>document.getElementById(id);
const main=$('main'), top=$('top-actions');
let storage;try{storage=window.localStorage}catch{storage={getItem:()=>null,setItem:()=>{throw Error('Opslag niet beschikbaar')}};}
let library=readLibrary(storage), projects=library.projects, active=null, screen='home', phase='start', editor=null, draft=null, timer;
function el(tag,props={},...children){
 const node=document.createElement(tag);
 for(const [key,value] of Object.entries(props)){
  if(key==='class')node.className=value;
  else if(key.startsWith('on'))node.addEventListener(key.slice(2),value);
  else if(key==='checked'||key==='disabled'||key==='required')node[key]=value;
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
function store(show=false){
 try{persist(storage,projects,active?.id||null);if(show)notify('Project opgeslagen op dit apparaat.');return true;}
 catch{notify('Opslaan in de browser is niet gelukt. Download je project als JSON.');return false;}
}
function refreshProducts(project){
 let q=project;
 if(q.context?.designQuestion)q=saveProduct(q,'startplan','Startplan',startplanMarkdown(q,q.context.designQuestion));
 if(q.sources.length||q.products.some(x=>x.type==='sources'))q=saveProduct(q,'sources','Bronnenregister',sourceMarkdown(q));
 return q;
}
function replaceProject(project,show=false){active=project;projects=projects.map(x=>x.id===project.id?project:x);return store(show);}
function openProject(project){active=project;phase=project.activePhase||'start';editor=null;if(needsDetails(project)){draft={sector:project.sector,name:project.name,year:project.year};screen='edit';}else{screen='workspace';store();}render(true);}
function goHome(){active=null;screen='home';editor=null;draft=null;store();render(true);}
function download(content,name,type){
 const url=URL.createObjectURL(new Blob([content],{type})),a=el('a',{href:url,download:name});
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function downloadProject(){download(JSON.stringify(active,null,2),filename(active,'Project','json'),'application/json');notify('Project geëxporteerd als JSON.');}
function downloadMarkdown(title,markdown){download(markdown,filename(active,title,'md'),'text/markdown;charset=utf-8');notify(title+' geëxporteerd als Markdown.');}
async function shareProject(){
 const name=filename(active,'Project','json'),data=JSON.stringify(active,null,2);
 const file=new File([data],name,{type:'application/json'});
 if(navigator.canShare?.({files:[file]})&&navigator.share){
  try{await navigator.share({files:[file],title:projectTitle(active)});notify('Deelmenu geopend.');return;}catch(e){if(e.name==='AbortError')return;}
 }
 downloadProject();notify('JSON gedownload. Deel het bestand via e-mail of je eigen cloudopslag.');
}
function importPicker(){$('import-file').click();}
$('import-file').addEventListener('change',async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
  if(file.size>20*1024*1024)throw Error('Kies een JSON bestand kleiner dan 20 MB.');
  let project=validateProject(JSON.parse(await file.text()));
  const same=projects.find(x=>x.id===project.id);
  if(same&&JSON.stringify(same)===JSON.stringify(project)){openProject(same);notify('Dit project stond al op dit apparaat.');return;}
  if(same)project={...project,id:uid(),updatedAt:now()};
  projects.push(project);openProject(project);const saved=store();if(saved)notify(same?'Project geopend als aparte kopie.':'Project geïmporteerd en lokaal opgeslagen.');
 }catch(err){notify('Import niet gelukt: '+err.message);}
});
function storagePanel(inProject=false){
 return el('aside',{class:'storage'},h(2,'Opslaan en delen'),
 p('Projecten worden als JSON bewaard in deze browser op dit apparaat. Er is geen synchronisatie met GitHub of andere apparaten.'),
 p('Download je project als JSON voor een reservekopie, of deel dit bestand. Open het JSON bestand op een ander apparaat om verder te werken. Producten zijn afzonderlijk beschikbaar als Markdown.'),
 inProject?actions(btn('Download JSON',downloadProject,'secondary'),btn('Deel project',shareProject,'secondary')):actions(btn('Importeer JSON',importPicker,'secondary')));
}
function home(){
 const root=el('div',{class:'start'},header('Projecten','Start een curriculumproject of werk verder aan een bestaand project.'));
 if(library.warnings.length)root.append(el('div',{class:'notice'},library.warnings.join(' ')));
 root.append(el('div',{class:'start-grid'},
  el('button',{class:'choice-card primary-choice',type:'button',onclick:()=>{draft={sector:'',name:'',year:String(new Date().getFullYear())};screen='new';render(true);}},h(2,'Nieuw project'),p('Kies een sector, een opleiding of vakgebied en een jaar.'),el('span',{class:'action'},'Start project')),
  el('button',{class:'choice-card',type:'button',onclick:()=>{screen='list';render(true);}},h(2,'Verder met project'),p(projects.length?'Open een lokaal opgeslagen project of importeer een JSON bestand.':'Open een eerder geëxporteerd JSON bestand.'),el('span',{class:'action'},'Open project'))));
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
function detailForm(){
 const editing=screen==='edit',s=sectors[draft.sector],root=el('div',{class:'start form-card'},header(editing?'Projectgegevens aanpassen':'Nieuw project',editing?'Controleer de gegevens van dit project.':'Kies eerst de sector.'));
 const form=el('form',{class:'card',onsubmit:e=>{
  e.preventDefault();try{
   const project=editing?refreshProducts(updateDetails(active,draft.sector,draft.name,draft.year)):createProject(draft.sector,draft.name,draft.year);
   if(editing)replaceProject(project,true);else{projects.push(project);active=project;store(true);}
   phase='start';screen='workspace';editor=null;draft=null;render(true);
  }catch(err){notify(err.message);}
 }});
 const sectorsField=el('fieldset',{},el('legend',{},'Sector'),el('div',{class:'sector-grid'},Object.entries(sectors).map(([id,sector])=>el('label',{class:'sector-option'},el('input',{type:'radio',name:'sector',value:id,checked:draft.sector===id,onchange:()=>{draft.sector=id;render();main.querySelector('input[name=sector][value='+id+']')?.focus();}}),sector.name,el('small',{},sector.full)))));
 form.append(sectorsField);
 if(s){
  const name=field(s.label,'project-name',{type:'text',required:true,maxlength:160,placeholder:s.example,value:draft.name,oninput:e=>draft.name=e.target.value});
  const yr=field('Jaar','project-year',{type:'text',required:true,inputmode:'numeric',pattern:'[1-9][0-9]{3}',maxlength:4,placeholder:'Bijv. 2027',value:draft.year,oninput:e=>draft.year=e.target.value},'Het jaar waarop dit curriculumproject betrekking heeft.');
  form.append(name.box,yr.box);
 }
 const cancel=()=>{if(editing&&!needsDetails(active)){screen='workspace';draft=null;render(true);}else goHome();};
 form.append(el('div',{class:'form-actions'},btn('Terug',cancel,'secondary'),s?el('button',{class:'btn',type:'submit'},editing?'Opslaan':'Start project'):null));
 root.append(form);return root;
}
function setPhase(id){phase=id;editor=null;replaceProject({...active,activePhase:id});render(true);}
function nav(){
 return el('aside',{class:'sidebar'},h(2,'Fasen'),el('nav',{class:'phase-nav','aria-label':'Fasen'}, phases.map(item=>el('button',{type:'button','aria-current':phase===item.id?'step':null,onclick:()=>setPhase(item.id)},phaseName(item.id,active.sector)))));
}
function mobileNav(){
 return el('div',{class:'mobile-phase'},el('label',{for:'phase-select'},'Fase'),el('select',{id:'phase-select',onchange:e=>setPhase(e.target.value)},phases.map(item=>{const o=el('option',{value:item.id},phaseName(item.id,active.sector));o.selected=item.id===phase;return o;})));
}
function editDetails(){screen='edit';draft={sector:active.sector,name:active.name,year:active.year};render(true);}
function productRow(title,description,buttons){return el('div',{class:'product-row'},el('div',{},h(3,title),p(description,'helper')),actions(buttons));}
function productCard(type,title,description){
 const result=active.products.find(x=>x.type===type);
 return productRow(title,description,[btn(result?'Bewerken':'Ontwikkelen',()=>{editor=type;render();document.getElementById('product-editor')?.scrollIntoView({block:'nearest'});},'secondary'),result?btn('Markdown',()=>downloadMarkdown(result.title,result.markdown),'secondary'):null]);
}
function startEditor(){
 const section=card();section.id='product-editor';
 if(editor==='startplan'){
  section.append(h(2,'Startplan'));
  const question=field('Ontwerpvraag','design-question',{tag:'textarea',required:true,placeholder:'Bijv. Hoe bouwen we AI vaardigheid op in het eerste leerjaar?'});
  question.control.value=active.context?.designQuestion||'';
  section.append(el('form',{onsubmit:e=>{e.preventDefault();const q=question.control.value.trim();if(!q){notify('Vul de ontwerpvraag in.');return;}const next={...active,context:{...active.context,designQuestion:q}};replaceProject(refreshProducts(next),true);editor=null;render();}},question.box,actions(el('button',{class:'btn',type:'submit'},'Opslaan'),btn('Annuleren',()=>{editor=null;render();},'secondary'))));
 }else if(editor==='sources'){
  section.append(h(2,'Bronnenregister'),p('Voeg een bron toe. De inhoud en juistheid worden in dit concept niet automatisch gecontroleerd.','helper'));
  if(active.sources.length)section.append(el('div',{class:'product-list'},active.sources.map(s=>productRow(s.title,s.url||s.note||'Aangeleverd',btn('Verwijder',()=>{const next={...active,sources:active.sources.filter(x=>x.id!==s.id)};replaceProject(saveProduct(next,'sources','Bronnenregister',sourceMarkdown(next)),true);render();},'secondary')))));
  const title=field('Titel','source-title',{type:'text',required:true,placeholder:'Bijv. Landelijk opleidingsprofiel'});
  const url=field('URL (optioneel)','source-url',{type:'url',placeholder:'https://voorbeeld.nl'});
  const note=field('Toelichting (optioneel)','source-note',{tag:'textarea',placeholder:'Bijv. Geldt voor cohort 2027'});
  section.append(el('form',{onsubmit:e=>{e.preventDefault();if(!title.control.value.trim()){notify('Vul de titel van de bron in.');return;}const next={...active,sources:[...active.sources,{id:uid(),title:title.control.value.trim(),url:url.control.value.trim(),note:note.control.value.trim(),status:'aangeleverd'}]};replaceProject(refreshProducts(next),true);render();}},title.box,url.box,note.box,actions(el('button',{class:'btn',type:'submit'},'Bron toevoegen'),btn('Gereed',()=>{editor=null;render();},'secondary'))));
 }
 return section;
}
function dataItem(label,value){return el('div',{},el('dt',{},label),el('dd',{},value));}
function startContent(){
 const s=sectors[active.sector];
 const base=card(el('div',{class:'card-title'},h(2,'Projectgegevens'),btn('Bewerken',editDetails,'secondary')),el('dl',{class:'data-list'},dataItem(s.label,active.name),dataItem('Sector',s.name),dataItem('Jaar',active.year)),el('div',{class:'export-row'},btn('Markdown',()=>downloadMarkdown('Projectgegevens',projectMarkdown(active)),'secondary')));
 const products=card(h(2,'Producten'),p('Kies wat je in deze fase wilt vastleggen.','helper'),el('div',{class:'product-list',style:'margin-top:14px'},productCard('startplan','Startplan','Ontwerpvraag en gekozen producten.'),productCard('sources','Bronnenregister','Bronnen die je in latere fasen kunt hergebruiken.')));
 const old=active.products.filter(x=>!['startplan','sources'].includes(x.type));
 return [base,products,editor?startEditor():null,old.length?card(h(2,'Overgenomen producten'),el('div',{class:'product-list',style:'margin-top:14px'},old.map(x=>productRow(x.title,'Opgeslagen product',btn('Markdown',()=>downloadMarkdown(x.title,x.markdown),'secondary'))))):null,storagePanel(true)];
}
function futureContent(){
 const options=catalog[phase]||[], selected=active.planned[phase]||[];
 const list=el('div',{class:'product-options'},options.map(item=>el('label',{class:'product-option'},el('input',{type:'checkbox',checked:selected.includes(item.id),onchange:e=>{
  const current=active.planned[phase]||[],updated=e.target.checked?[...current,item.id]:current.filter(id=>id!==item.id);
  replaceProject(refreshProducts(setPlan(active,phase,updated)),true);render();
 }}),productName(item,active.sector))));
 return [card(h(2,'Producten'),p('Kies de producten die je later wilt ontwikkelen. Je keuzes worden opgeslagen.'),list,selected.length?el('div',{class:'requirements'},h(2,'Vereiste informatie'),selected.map(id=>{const item=options.find(x=>x.id===id);return el('section',{style:'margin-top:14px'},h(3,productName(item,active.sector)),el('ul',{},item.requirements.map(x=>el('li',{},requirementName(x,active.sector)))));}),p('Sector, '+sectors[active.sector].label.toLowerCase()+' en jaar worden uit de projectgegevens hergebruikt.','helper')):null),el('div',{class:'notice'},'Concept: in deze fase kun je producten selecteren en de vereiste informatie bekijken. Invoeren en ontwikkelen volgt in een volgende versie.')];
}
function workspace(){
 const i=phases.findIndex(x=>x.id===phase);
 const content=el('div',{},el('div',{class:'project-header'},el('div',{},h(1,active.name),p(sectors[active.sector].name+' · '+active.year,'meta')),phase!=='start'?actions(btn('Download JSON',downloadProject,'secondary')):null),mobileNav(),el('div',{class:'phase-heading'},h(2,phaseName(phase,active.sector)),p(phases[i].description)),phase==='start'?startContent():futureContent(),el('div',{class:'phase-foot'},i>0?btn('Vorige',()=>setPhase(phases[i-1].id),'secondary'):el('span'),i<phases.length-1?btn('Volgende',()=>setPhase(phases[i+1].id)):null));
 return el('div',{class:'workspace'},nav(),content);
}
function render(scroll=false){
 top.replaceChildren();if(screen!=='home')top.append(el('button',{class:'top-link',type:'button',onclick:goHome},'Projecten'));
 main.replaceChildren(screen==='home'?home():screen==='list'?list():screen==='new'||screen==='edit'?detailForm():workspace());
 if(scroll){window.scrollTo(0,0);main.focus({preventScroll:true});}
}
$('home').addEventListener('click',goHome);
render();
if('serviceWorker' in navigator)navigator.serviceWorker.getRegistration().then(reg=>{if(reg)reg.update().catch(()=>{});}).catch(()=>{});
