import test from 'node:test';
import assert from 'node:assert/strict';
import {createProject,validateProject,readLibrary,persist,setPlan,projectMarkdown,startplanMarkdown,sourceMarkdown,saveProduct,needsDetails} from '../model.js';
import {sectors,phaseName,requirementName} from '../catalog.js';
test('each sector creates a valid JSON project with the right heading',()=>{
 for(const key of Object.keys(sectors)){const p=createProject(key,'Testopleiding',2027);assert.equal(validateProject(JSON.parse(JSON.stringify(p))).name,'Testopleiding');assert.ok(projectMarkdown(p).includes(sectors[key].label));}
});
test('validation',()=>{assert.throws(()=>createProject('fake','Test',2027));assert.throws(()=>createProject('hbo','',2027));assert.throws(()=>createProject('hbo','Test',27));assert.throws(()=>validateProject({}));});
test('plan and product exports',()=>{let p=createProject('hbo','Test',2027);p=setPlan(p,'cursus',['toetsplan','unknown']);assert.deepEqual(p.planned.cursus,['toetsplan']);assert.match(startplanMarkdown(p,'Ontwerpvraag'),/Toetsplan/);p=saveProduct(p,'startplan','Startplan',startplanMarkdown(p,'Ontwerpvraag'));assert.equal(p.products.length,1);assert.match(sourceMarkdown({...p,sources:[{title:'Bron',url:'https://example.org'}]}),/Bron/);assert.equal(phaseName('opleiding','vo'),'Vakgebied');assert.equal(requirementName('Cursusdoelen','po'),'Themadoelen');});
test('migration and preservation',()=>{const raw={schemaVersion:1,id:'old',title:'Oud project',sector:'hbo',year:'',records:[{id:'one',title:'Doelen',level:'cursus',result:'Resultaat'}]};const values=new Map([['crcplnnr.library.v3',JSON.stringify({profiles:{allard:{projects:{old:raw}}}})]]);const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};let result=readLibrary(storage);assert.equal(result.projects.length,1);assert.equal(needsDetails(result.projects[0]),true);assert.match(result.projects[0].products[0].markdown,/Resultaat/);assert.deepEqual(result.projects[0].legacy,raw);persist(storage,result.projects,'old');result=readLibrary(storage);assert.equal(result.projects.length,1);assert.equal(result.activeId,'old');assert.ok(values.has('crcplnnr.library.v3'));});

import {requirementSections,requirementValue,setRequirement,savePhaseProduct,refreshPhaseProducts} from '../model.js';
test('concrete product selection presents common and specific requirements only for selected products',()=>{
 const empty=requirementSections('cursus',[]);assert.deepEqual(empty,{general:[],products:[]});
 const result=requirementSections('cursus',['toetsplan','toetsmatrijs']);
 assert.ok(result.general.includes('Cursusdoelen'));
 assert.ok(result.general.includes('Toetsvorm'));
 assert.ok(result.products.find(p=>p.id==='toetsmatrijs').specific.includes('Niveau en weging'));
 assert.ok(!result.general.includes('Aantal lessen'));
 assert.equal(new Set(result.general).size,result.general.length);
});
test('information is reused from earlier phase, local phase overrides do not change source',()=>{
 let p=createProject('hbo','Voorbeeld',2027);
 p=setRequirement(p,'opleiding','Landelijke doelen','Landelijke doelen tekst');
 p=setRequirement(p,'opleiding','Opleidingsdoelen','Doel A');
 assert.deepEqual(requirementValue(p,'cursus','Opleidingsdoelen'),{value:'Doel A',from:'opleiding'});
 p=setRequirement(p,'cursus','Opleidingsdoelen','Doel B');
 assert.equal(requirementValue(p,'cursus','Opleidingsdoelen').value,'Doel B');
 assert.equal(requirementValue(p,'opleiding','Opleidingsdoelen').value,'Doel A');
});
test('concrete product Markdown contains saved information and manual result; deselection retains results',()=>{
 let p=createProject('hbo','Voorbeeld',2027);
 p=setPlan(p,'cursus',['toetsplan']);
 p=setRequirement(p,'cursus','Cursusdoelen','Doel A');
 p=savePhaseProduct(p,'cursus','toetsplan','Mijn concept');
 assert.match(p.products[0].markdown,/Mijn concept/);
 assert.match(p.products[0].markdown,/Doel A/);
 p=refreshPhaseProducts(setRequirement(p,'cursus','Cursusdoelen','Doel B'));
 assert.match(p.products[0].markdown,/Doel B/);
 p=setPlan(p,'cursus',[]);
 assert.equal(p.products[0].result,'Mijn concept');
 assert.equal(validateProject(JSON.parse(JSON.stringify(p))).products[0].result,'Mijn concept');
});
test('earlier concrete products provide reusable source text',()=>{
 let p=createProject('hbo','Voorbeeld',2027);
 p=savePhaseProduct(p,'opleiding','opleidingsdoelen','De student analyseert een casus.');
 assert.equal(requirementValue(p,'cursus','Opleidingsdoelen').value,'De student analyseert een casus.');
});
