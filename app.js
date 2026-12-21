import {sectors,phases,catalog,phaseName,productName,requirementName} from './catalog.js?v=5';
import {readLibrary,persist,createProject,updateDetails,validateProject,needsDetails,projectTitle,projectMarkdown,sourceMarkdown,saveProduct,setPlan,filename,uid,now,requirementValue,setRequirement,requirementSections,savePhaseProduct,refreshPhaseProducts} from './model.js?v=5';
const $=id=>document.getElementById(id);
const main=$('main'), top=$('top-actions');
let storage;try{storage=window.localStorage}catch{storage={getItem:()=>null,setItem:()=>{throw Error('Opslag niet beschikbaar')}};}
let library=readLibrary(storage), projects=library.projects, active=null, screen='home', phase='start', draft=null, timer;
const opened=new Map();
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
function store(show=false){
 try{persist(storage,projects,active?.id||null);if(show)notify('Project opgeslagen op dit apparaat.');return true;}
 catch{notify('Opslaan in de browser is niet gelukt. Download je project als JSON.');return false;}
}
function refreshProducts(project){
 let q=project;
 if(q.sources.length||q.products.some(x=>x.type==='sources'))q=saveProduct(q,'sources','Bronnenregister',sourceMarkdown(q));
 return refreshPhaseProducts(q);
}
function replaceProject(project,show=false){active=project;projects=projects.map(x=>x.id===project.id?project:x);return store(show);}
function openProject(project){active=project;phase=project.activePhase||'start';if(needsDetails(project)){draft={sector:project.sector,name:project.name,year:project.year};screen='edit';}else{screen='workspace';store();}render(true);}
function goHome(){active=null;screen='home';draft=null;store();render(true);}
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
   phase='start';screen='workspace';draft=null;render(true);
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
function setPhase(id){phase=id;replaceProject({...active,activePhase:id});render(true);}
function nav(){
 return el('aside',{class:'sidebar'},h(2,'Fasen'),el('nav',{class:'phase-nav','aria-label':'Fasen'}, phases.map(item=>el('button',{type:'button','aria-current':phase===item.id?'step':null,onclick:()=>setPhase(item.id)},phaseName(item.id,active.sector)))));
}
function mobileNav(){
 return el('div',{class:'mobile-phase'},el('label',{for:'phase-select'},'Fase'),el('select',{id:'phase-select',onchange:e=>setPhase(e.target.value)},phases.map(item=>{const o=el('option',{value:item.id},phaseName(item.id,active.sector));o.selected=item.id===phase;return o;})));
}
function editDetails(){screen='edit';draft={sector:active.sector,name:active.name,year:active.year};render(true);}
function productRow(title,description,buttons){return el('div',{class:'product-row'},el('div',{},h(3,title),p(description,'helper')),actions(buttons));}
function disclosure(title,key,content,defaultOpen=false,cls=''){
 const section=el('details',{class:'section-disclosure '+cls,open:opened.has(key)?opened.get(key):defaultOpen,ontoggle:e=>{if(e.target.isConnected)opened.set(key,e.target.open);}},
  el('summary',{},el('span',{},title),el('span',{class:'toggle-text','aria-hidden':'true'})),el('div',{class:'section-body'},content));
 return section;
}
function sourceEditor(){
 const current=active.products.find(x=>x.type==='sources');
 const title=field('Titel','source-title',{type:'text',required:true,placeholder:'Bijv. Landelijk opleidingsprofiel'});
 const url=field('URL (optioneel)','source-url',{type:'url',placeholder:'https://voorbeeld.nl'});
 const note=field('Toelichting (optioneel)','source-note',{tag:'textarea',placeholder:'Bijv. Geldt voor cohort 2027'});
 return [
  active.sources.length?el('div',{class:'product-list'},active.sources.map(s=>productRow(s.title,s.url||s.note||'Aangeleverd',btn('Verwijder',()=>{const next={...active,sources:active.sources.filter(x=>x.id!==s.id)};replaceProject(refreshProducts(next),true);render();},'secondary')))):null,
  el('form',{onsubmit:e=>{e.preventDefault();if(!title.control.value.trim()){notify('Vul de titel van de bron in.');return;}const next={...active,sources:[...active.sources,{id:uid(),title:title.control.value.trim(),url:url.control.value.trim(),note:note.control.value.trim(),status:'aangeleverd'}]};replaceProject(refreshProducts(next),true);render();}},
    title.box,url.box,note.box,actions(el('button',{class:'btn',type:'submit'},'Bron toevoegen'),current?btn('Download Markdown',()=>downloadMarkdown(current.title,current.markdown),'secondary'):null)),
  p('Bronnen worden opgeslagen in het project. De inhoud wordt niet automatisch gecontroleerd.','helper')
 ];
}
function dataItem(label,value){return el('div',{},el('dt',{},label),el('dd',{},value));}
function projectData(){
 const s=sectors[active.sector];
 return el('dl',{class:'data-list'},dataItem(s.label,active.name),dataItem('Sector',s.name),dataItem('Jaar',active.year));
}
function startContent(){
 const base=card(el('div',{class:'card-title'},h(2,'Projectgegevens'),btn('Bewerken',editDetails,'secondary')),projectData(),el('div',{class:'export-row'},btn('Download Markdown',()=>downloadMarkdown('Projectgegevens',projectMarkdown(active)),'secondary')));
 const old=active.products.filter(x=>x.type==='legacy');
 return [base,disclosure('Bronnenregister',active.id+':sources',sourceEditor()),old.length?disclosure('Overgenomen producten',active.id+':legacy',el('div',{class:'product-list'},old.map(x=>productRow(x.title,'Opgeslagen product',btn('Download Markdown',()=>downloadMarkdown(x.title,x.markdown),'secondary'))))):null,storagePanel(true)];
}
const examples={
 'Strategische thema’s':'Bijv. digitale geletterdheid, duurzaamheid',
 'Landelijke doelen':'Bijv. de relevante doelen uit het landelijke profiel',
 'Opleidingsdoelen':'Bijv. de student verantwoordt gemaakte beroepskeuzes',
 'Cursusdoelen':'Bijv. de student beoordeelt de betrouwbaarheid van informatie',
 'Cursusnaam':'Bijv. Digitale geletterdheid en AI',
 'Leerjaar':'Bijv. leerjaar 2',
 'Toetsbeleid':'Bijv. toetsing is individueel en criteriumgericht',
 'Cohort of geldigheidsjaar':'Bijv. 2027',
 'Doelgroep':'Bijv. studenten in het eerste leerjaar',
 'Omvang':'Bijv. 5 EC of 40 lesuren',
 'Lesdoelen':'Bijv. de leerling legt twee oorzaken uit',
 'Voorkennis':'Bijv. de basisbegrippen zijn eerder behandeld',
 'Tijd en middelen':'Bijv. 50 minuten, laptop en casus',
 'Relevante bronnen':'Bijv. een landelijk profiel met titel en URL',
 'Bronnenregister':'Bijv. titel, URL en versie van de bron',
 'Toetsvorm':'Bijv. casustoets',
 'Toetscontext':'Bijv. digitaal en individueel',
 'Afnamecontext':'Bijv. BYOD, 90 minuten, individueel',
 'Doelgroep en niveau':'Bijv. studenten in leerjaar 1 op propedeuseniveau',
 'Cursusdoelen of opleidingsdoelen':'Bijv. de student past een beroepsrichtlijn toe',
 'Niveau en weging':'Bijv. Knows How, 30 procent',
 'Ontwerpvraag':'Bijv. hoe bouwen we kritisch denken op?',
 'Gekozen werkvorm':'Bijv. debat in kleine groepen',
 'Onderwerpen':'Bijv. privacy, informatievaardigheden',
 'Toetsmatrijs':'Bijv. doel, niveau, aantal items en weging',
 'Geselecteerde kaders':'Bijv. DigComp 2.2',
 'Relevante landelijke bronnen':'Bijv. titel en URL van het landelijke opleidingsprofiel',
 'Officiële doeltekst en bron':'Bijv. citeer het relevante kerndoel met zijn bronverwijzing',
 'Vak of beroepscontext':'Bijv. zorgverlening in een multidisciplinair team',
 'Kernwaarden':'Bijv. toegankelijkheid en professionele autonomie',
 'Toekomstbeeld':'Bijv. studenten werken zelfstandig en verantwoord met digitale middelen',
 'Organisatiedoel':'Bijv. toegankelijk onderwijs bieden',
 'Looptijd en middelen':'Bijv. 2027 tot 2030, ontwikkeluren voor docenten',
 'Onderwijsvisie':'Bijv. leren vindt plaats in authentieke beroepssituaties',
 'Lokale afspraken':'Bijv. een vast toetsmoment per onderwijsperiode',
 'Afbakening':'Bijv. digitale informatievaardigheden in het eerste leerjaar',
 'Bronpassages':'Bijv. de relevante passage uit een landelijk profiel',
 'Onderwerpen en subonderwerpen':'Bijv. AI geletterdheid, privacy en bronkritiek',
 'Beoogd eindniveau':'Bijv. zelfstandig handelen op het niveau van een startbekwame professional',
 'Leerjaren':'Bijv. leerjaar 1 tot en met 4',
 'Beginsituatie':'Bijv. basiskennis aanwezig, beperkte praktijkervaring',
 'Programma':'Bijv. vier onderwijsperiodes met elk drie cursussen',
 'Bestaande regeling':'Bijv. de OER van studiejaar 2026/2027',
 'Cohort':'Bijv. instroom september 2027',
 'Lokale regels':'Bijv. afspraken over aanwezigheid en herkansing',
 'Beschikbare producten':'Bijv. opleidingsprofiel, leerlijnen en toetsprogramma',
 'Bestaande cursusdoelen':'Bijv. de student analyseert een beroepssituatie',
 'Vakinhoud en bronnen':'Bijv. beroepsrichtlijn en vakliteratuur',
 'Bewijs en criteria':'Bijv. een adviesrapport met criteria voor onderbouwing',
 'Leerstof':'Bijv. hoofdstuk 3 over methodisch handelen',
 'Toetsduur':'Bijv. 90 minuten',
 'Toets':'Bijv. de oorspronkelijke casustoets',
 'Herkansingsafspraken':'Bijv. een vergelijkbare nieuwe casus',
 'Toetsinstrumenten':'Bijv. toetsmatrijs, toetsvragen en beoordelingsformulier',
 'Uitvoeringsafspraken':'Bijv. surveillanteninstructie en beschikbare hulpmiddelen',
 'Omvang en planning':'Bijv. acht weken met twee contacturen per week',
 'Aantal lessen':'Bijv. zes bijeenkomsten',
 'Beschikbare tijd':'Bijv. 120 minuten per week',
 'Inhoud':'Bijv. bronbeoordeling en argumentatie',
 'Lesonderwerp':'Bijv. herkennen van misleidende informatie',
 'Lesduur en locatie':'Bijv. 50 minuten in een leslokaal',
 'KVA':'Bijv. kennis van bronnen, vaardigheid in beoordelen, kritische attitude',
 'Succescriteria':'Bijv. twee bronnen vergelijken en de keuze onderbouwen',
 'Leeractiviteit':'Bijv. groepsopdracht met peerfeedback',
 'Bronmateriaal':'Bijv. een praktijkcasus en een voorbeeldrapport',
 'Lesplan':'Bijv. lesdoelen, introductie, oefening en afsluiting',
 'Feedback':'Bijv. observaties en verbeterpunten van medestudenten',
 'Lesdoel of cursusdoel':'Bijv. de deelnemer onderbouwt een keuze',
 'Lesdoel':'Bijv. de leerling formuleert een onderbouwde mening',
 'Groepsgrootte':'Bijv. 24 deelnemers',
 'Tijd':'Bijv. 30 minuten',
 'Toepassingscontext':'Bijv. een realistische cliëntsituatie'
};
function requirementField(key,id){
 const value=requirementValue(active,phase,key);
 const label=requirementName(key,active.sector);
 const short=['Cursusnaam','Leerjaar','Cohort of geldigheidsjaar','Omvang','Lesduur en locatie','Toetsduur','Aantal lessen'].includes(key);
 const control=field(label,id,{tag:short?'input':'textarea',type:short?'text':undefined,rows:short?undefined:3,placeholder:requirementName(examples[key]||'Bijv. de relevante '+label.toLowerCase()+' voor dit product',active.sector),oninput:e=>{
  replaceProject(refreshProducts(setRequirement(active,phase,key,e.target.value)));
  if(value.from&&value.from!==phase){const hint=document.getElementById(id+'-origin');if(hint)hint.textContent='Opgeslagen in deze fase.';}
 }});
 control.control.value=value.value;
 if(value.from&&value.from!==phase)control.box.append(el('p',{id:id+'-origin',class:'helper'},'Overgenomen uit '+phaseName(value.from,active.sector)+'. Je kunt dit hier aanpassen.'));
 return control.box;
}
function phaseProduct(item,general,scope){
 const name=productName(item,active.sector),stored=active.products.find(x=>x.phase===phase&&x.catalogId===item.id);
 const shared=item.requirements.filter(key=>general.includes(key));
 const result=field('Resultaat','result-'+item.id,{tag:'textarea',rows:5,placeholder:'Schrijf of plak de uitwerking als Markdown.',oninput:e=>replaceProject(refreshProducts(savePhaseProduct(active,phase,item.id,e.target.value)))});
 result.control.value=stored?.result||'';
 return disclosure(name,scope+':product:'+item.id,[
  shared.length?el('div',{class:'product-reference'},h(3,'Uit algemene informatie'),p(shared.map(key=>requirementName(key,active.sector)).join(' · '),'helper')):null,
  item.specific.length?el('section',{},h(3,'Vereiste informatie'),item.specific.map((key,i)=>requirementField(key,'req-'+item.id+'-'+i))):null,
  result.box,
  actions(btn('Download Markdown',()=>{
   // Export the current requirements and manually saved result as a concept.
   replaceProject(refreshProducts(savePhaseProduct(active,phase,item.id,result.control.value)));
   const saved=active.products.find(x=>x.phase===phase&&x.catalogId===item.id);
   downloadMarkdown(saved.title,saved.markdown);
  },'secondary'))
 ],false,'product-disclosure');
}
function futureContent(){
 const options=catalog[phase]||[],selected=active.planned[phase]||[],scope=active.id+':'+phase;
 const {general,products}=requirementSections(phase,selected);
 const generalSection=disclosure('Algemene informatie',scope+':general',[
  projectData(),
  general.length?el('section',{class:'general-inputs'},h(3,'Vereiste informatie'),p('Vul dit eenmaal in voor de gekozen producten.','helper'),general.map((key,i)=>requirementField(key,'general-'+i))):null
 ],true);
 const picks=disclosure('Producten kiezen',scope+':choices',el('fieldset',{class:'product-options'},el('legend',{},'Kies een of meer producten.'),options.map(item=>el('label',{class:'product-option'},el('input',{id:'choice-'+item.id,type:'checkbox',checked:selected.includes(item.id),onchange:e=>{
  const current=active.planned[phase]||[],updated=e.target.checked?[...current,item.id]:current.filter(id=>id!==item.id);
  if(e.target.checked){opened.set(scope+':general',true);opened.set(scope+':product:'+item.id,true);}
  replaceProject(refreshProducts(setPlan(active,phase,updated)),true);render();
  document.getElementById('choice-'+item.id)?.focus({preventScroll:true});
 }}),productName(item,active.sector)))),true);
 return [generalSection,picks,products.length?el('section',{class:'phase-products'},h(2,'Gekozen producten'),products.map(item=>phaseProduct(item,general,scope)),p('De invoer en resultaten worden automatisch in dit project opgeslagen. Resultaten worden handmatig uitgewerkt.','helper')):null];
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
