import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,productLocation,productName,requirementName} from '../catalog.js';
import {createProject,savePhaseProduct,saveSource,sourceProduct,productAvailable,productPreparation,refreshPhaseProducts,getPhaseProduct,sourceEntries} from '../model.js';
import {buildProductPrompt} from '../prompts.js';
import {productGuidance} from '../guidance.js';
const make=()=>createProject('hbo','Studie','2026',{type:'bachelor'});

test('institution and programme have separate, recognisably named vision and mission products',()=>{
 for(const [id,phase,name] of [['visie','instelling','Visie instelling'],['missie','instelling','Missie instelling'],['visie-opleiding','opleiding','Visie opleiding'],['missie-opleiding','opleiding','Missie opleiding']]){
  const loc=productLocation(id);
  assert.equal(loc.phase,phase);assert.equal(productName(loc.item,'hbo'),name);
  assert.ok(productGuidance(id,'hbo').definition);
  assert.match(buildProductPrompt(make(),phase,id).prompt,new RegExp('Volledige prompt '+name));
 }
 assert.equal(productName(productLocation('visie-opleiding').item,'po'),'Visie leergebied');
 assert.equal(productName(productLocation('missie-opleiding').item,'vo'),'Missie vakgebied');
 assert.equal(requirementName('Visie opleiding indien beschikbaar','po'),'Visie leergebied indien beschikbaar');
 assert.equal(requirementName('Onderwijsvisie','hbo'),'Visie instelling');
 assert.equal(catalog.opleiding[0].id,'visie-opleiding');
});
test('existing institution outcomes stay independent and are reused as available programme prerequisites',()=>{
 let p=make();
 p=savePhaseProduct(p,'instelling','visie','# Visie\n\nInstellingsvisie uniek\n\n## Onderbouwing Visie\n\nOnderbouwing.');
 const originalId=getPhaseProduct(p,'instelling','visie').id;
 p=refreshPhaseProducts(p);
 assert.equal(getPhaseProduct(p,'instelling','visie').id,originalId);
 assert.match(getPhaseProduct(p,'instelling','visie').result,/^# Visie instelling\n/);
 assert.match(getPhaseProduct(p,'instelling','visie').result,/## Onderbouwing Visie instelling\n/);
 p=savePhaseProduct(p,'instelling','missie','Instellingsmissie uniek');
 assert.equal(productAvailable(p,'instelling','visie'),true);
 assert.equal(productAvailable(p,'opleiding','visie-opleiding'),false);
 const vision=productPreparation(p,'opleiding','visie-opleiding');
 assert.ok(vision.products.some(g=>g.key==='Visie instelling indien beschikbaar'&&g.complete&&g.optional));
 const mission=productPreparation(p,'opleiding','missie-opleiding');
 assert.ok(mission.products.some(g=>g.key==='Missie instelling indien beschikbaar'&&g.complete&&g.optional));
 assert.match(buildProductPrompt(p,'opleiding','visie-opleiding').prompt,/Instellingsvisie uniek/);
 assert.match(buildProductPrompt(p,'opleiding','missie-opleiding').prompt,/Instellingsmissie uniek/);
 p=savePhaseProduct(p,'opleiding','visie-opleiding','Opleidingsvisie uniek');
 p=savePhaseProduct(p,'opleiding','missie-opleiding','Opleidingsmissie uniek');
 assert.equal(productAvailable(p,'opleiding','visie-opleiding'),true);
 assert.equal(getPhaseProduct(p,'instelling','visie').id,originalId);
 for(const id of ['profiel','opleidingsdoelen','programma']){
  const prompt=buildProductPrompt(p,'opleiding',id).prompt;
  assert.match(prompt,/Opleidingsvisie uniek/);assert.match(prompt,/Opleidingsmissie uniek/);
 }
 assert.equal(sourceEntries(p).filter(s=>s.kind==='Product').length,4);
});
test('a classified existing programme vision is a distinct product source',()=>{
 let p=saveSource(make(),'opleiding',{title:'Bestaande visie opleiding',productId:'visie-opleiding',content:'Lokale onderwijsprincipes'});
 assert.equal(sourceProduct(p,p.sources[0]).label,'Visie opleiding');
 assert.equal(productAvailable(p,'opleiding','visie-opleiding'),true);
 assert.equal(productAvailable(p,'instelling','visie'),false);
 assert.match(buildProductPrompt(p,'opleiding','profiel').prompt,/Lokale onderwijsprincipes/);
});
