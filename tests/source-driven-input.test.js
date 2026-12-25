import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalog,inputRequirements,derivedInputRequirements} from '../catalog.js';
import {createProject,productPreparation,setRequirement,saveSource,saveSourceForProduct} from '../model.js';
import {buildProductPrompt} from '../prompts.js';

test('content is derived for all products rather than requesting narrative input',()=>{
 for(const item of Object.values(catalog).flat()){
  for(const key of inputRequirements(item))assert.ok(['Cursusnaam','Leerjaar','Leerjaren','Omvang','Lesduur en locatie','Toetsduur','Aantal lessen','Beschikbare tijd','Groepsgrootte','Tijd','Cohort of geldigheidsjaar'].includes(key),item.id+': '+key);
 }
 let p=createProject('hbo','Studie',2027,{type:'bachelor'});
 p=setRequirement(p,'instelling','Kernwaarden','Een eerder vastgelegde waarde');
 const item=catalog.instelling.find(i=>i.id==='visie');
 assert.ok(derivedInputRequirements(item).includes('Kernwaarden'));
 const {data,prompt}=buildProductPrompt(p,'instelling','visie');
 assert.ok(!data.vereisteInformatie.some(i=>i.naam==='Kernwaarden'));
 assert.ok(data.afTeLeidenInformatie.some(i=>i.naam==='Kernwaarden'&&i.eerderVastgelegd==='Een eerder vastgelegde waarde'));
 assert.match(prompt,/Leid afTeLeidenInformatie zelfstandig af/);
});

test('evidence requirements are source driven and selectable',()=>{
 let p=createProject('hbo','Studie',2027,{type:'bachelor'});
 let prep=productPreparation(p,'opleiding','cursusverdeling');
 assert.ok(prep.missing.some(m=>m.type==='source'&&m.key==='Interdisciplinaire onderdelen'));
 assert.ok(!prep.inputs.some(i=>i.key==='Interdisciplinaire onderdelen'));
 const saved=saveSourceForProduct(p,'opleiding','cursusverdeling',{title:'Afspraken',content:'Gezamenlijk project',roles:['Interdisciplinaire onderdelen']});
 prep=productPreparation(saved.project,'opleiding','cursusverdeling');
 assert.ok(prep.sources.some(s=>s.key==='Interdisciplinaire onderdelen'&&s.state==='available'));
 assert.match(buildProductPrompt(saved.project,'opleiding','cursusverdeling').prompt,/Gezamenlijk project/);
});

test('source metadata edits preserve previously stored content and note',()=>{
 let p=createProject('hbo','Studie',2027);
 p=saveSource(p,'landelijk',{title:'Bron',url:'',note:'Oude toelichting',content:'Oude inhoud'});
 const id=p.sources[0].id;
 p=saveSource(p,'landelijk',{title:'Nieuwe titel',url:''},id);
 assert.equal(p.sources[0].note,'Oude toelichting');
 assert.equal(p.sources[0].content,'Oude inhoud');
});

test('source form has no narrative entry; result and followup editing remain',()=>{
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.doesNotMatch(app,/source-note|source-content|Antwoord geven/);
 const sourceForm=app.split('function sourceForm(item)')[1].split('function legacyForm')[0];
 assert.doesNotMatch(sourceForm,/tag:'textarea'/);
 assert.match(app,/Vervolgprompt /);
 assert.match(app,/Productresultaat/);
 const style=readFileSync(new URL('../app.css',import.meta.url),'utf8');
 for(const color of ['#d32b10','#ef8245','#ad260f','#fff0e8','#dfcec6'])assert.ok(style.includes(color),color);
});
