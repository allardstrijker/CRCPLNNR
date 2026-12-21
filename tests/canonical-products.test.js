import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,sectors,productRequirements,sourceRequirements,productDependencies,productLocation,inputRequirements,requiredProductIds,productName} from '../catalog.js';
import {createProject,savePhaseProduct,requirementSections,validateProject,canonicalProduct,dependencyResults,saveSource,setProductSources,sourceEntries,availableProductSources} from '../model.js';
import {buildProductPrompt} from '../prompts.js';
test('all phases exclude product aliases and source fields from editable requirements and contain no self dependencies',()=>{
 for(const sector of Object.keys(sectors))for(const [phase,items] of Object.entries(catalog)){
  const section=requirementSections(phase,items.map(i=>i.id));
  const fields=[...section.general,...section.products.flatMap(p=>p.specific)];
  assert.equal(new Set(fields).size,fields.length);
  for(const field of fields){assert.ok(!Object.hasOwn(productRequirements,field),field);assert.ok(!sourceRequirements.has(field),field);}
  for(const item of items)for(const id of requiredProductIds(phase,item)){assert.notEqual(id,item.id);assert.ok(productLocation(id));}
  for(const p of section.products)assert.ok(inputRequirements(catalog[phase].find(i=>i.id===p.id)).every(k=>fields.includes(k)));
 }
});
test('strategy and themes use current vision and mission once, even alongside explicitly selected sources',()=>{
 let p=createProject('hbo','IB','2027');
 p=savePhaseProduct(p,'instelling','visie','VISIE-UNIEK');
 p=savePhaseProduct(p,'instelling','missie','MISSIE-UNIEK');
 const refs=sourceEntries(p).map(s=>s.ref);
 p=setProductSources(p,'instelling','strategie',refs);
 for(const id of ['strategie','themas']){
  const snap=buildProductPrompt(p,'instelling',id);
  assert.equal(snap.data.gebruikteProducten.length,2);
  assert.equal(snap.prompt.split('VISIE-UNIEK').length,2);
  assert.equal(snap.prompt.split('MISSIE-UNIEK').length,2);
  assert.ok(!snap.data.vereisteInformatie.some(i=>/Visie|Missie/.test(i.naam)));
 }
 p=savePhaseProduct(p,'instelling','visie','VISIE-AANGEPAST');
 const changed=buildProductPrompt(p,'instelling','strategie');
 assert.match(changed.prompt,/VISIE-AANGEPAST/);assert.doesNotMatch(changed.prompt,/VISIE-UNIEK/);
 assert.equal(p.products.filter(x=>x.catalogId==='visie').length,1);
});
test('manual or generated saved product can feed later phases without being selected as a source',()=>{
 let p=createProject('vo','Biologie','2027');
 p=savePhaseProduct(p,'opleiding','opleidingsdoelen','UNIEK-VAKDOEL');
 const snapshot=buildProductPrompt(p,'cursus','cursusdoelen');
 assert.equal(snapshot.data.gebruikteProducten[0].titel,'Vakdoelen');
 assert.equal(snapshot.data.gebruikteProducten[0].inhoud,'UNIEK-VAKDOEL');
 assert.equal(snapshot.sourceCount,0);
 assert.ok(!snapshot.missing.includes('Vakdoelen'));
 assert.deepEqual(productDependencies('cursus',catalog.cursus.find(i=>i.id==='cursusdoelen')).map(d=>d.ids),[['opleidingsdoelen']]);
});
test('legacy inputs migrate losslessly without overwriting results or guessing ambiguous content',()=>{
 let p=createProject('hbo','IB','2027');
 p=savePhaseProduct(p,'instelling','visie','Bestaande visie');
 p={...p,context:{phaseInputs:{instelling:{Onderwijsvisie:'Andere visie', 'Visie en missie':'Gemengde oude tekst',Organisatiedoel:'Onze opdracht'},cursus:{Cursusdoelen:'Oude cursusdoelen','Bestaande cursusdoelen':'Oude cursusdoelen',Cursusnaam:'IB 1'}}}};
 p=validateProject(JSON.parse(JSON.stringify(p)));
 assert.equal(canonicalProduct(p,'visie').result,'Bestaande visie');
 assert.equal(canonicalProduct(p,'cursusdoelen').result,'Oude cursusdoelen');
 assert.ok(p.planned.cursus.includes('cursusdoelen'));
 assert.ok(p.sources.some(s=>s.content==='Andere visie'));
 assert.ok(p.sources.some(s=>s.content==='Gemengde oude tekst'));
 assert.ok(p.sources.some(s=>s.content==='Onze opdracht'));
 assert.equal(p.context.phaseInputs.cursus.Cursusnaam,'IB 1');
 assert.equal(p.context.legacyProductInputs.length,5);
 assert.equal(validateProject(JSON.parse(JSON.stringify(p))).sources.length,p.sources.length);
});
test('automatic product dependencies prevent circular manual source selection',()=>{
 let p=createProject('hbo','IB','2027');
 p=savePhaseProduct(p,'instelling','visie','Visie');
 p=savePhaseProduct(p,'instelling','strategie','Strategie');
 assert.ok(!availableProductSources(p,'instelling','visie').some(s=>s.catalogId==='strategie'));
});
