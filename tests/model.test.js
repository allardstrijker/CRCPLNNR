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
 assert.ok(!result.general.includes('Cursusdoelen'));
 assert.ok(!result.general.includes('Toetsvorm'));
 assert.ok(result.products.find(p=>p.id==='toetsplan').dependencies.some(d=>d.ids.includes('cursusdoelen')));
 assert.ok(result.products.find(p=>p.id==='toetsmatrijs').specific.includes('Niveau en weging'));
 assert.ok(!result.general.includes('Aantal lessen'));
 assert.equal(new Set(result.general).size,result.general.length);
});
test('product requirements use the same canonical result in every phase',()=>{
 let p=createProject('hbo','Voorbeeld',2027);
 p=setRequirement(p,'opleiding','Landelijke doelen','Landelijke doelen tekst');
 p=setRequirement(p,'opleiding','Opleidingsdoelen','Doel A');
 assert.deepEqual(requirementValue(p,'cursus','Opleidingsdoelen'),{value:'Doel A',from:'opleiding'});
 p=setRequirement(p,'cursus','Opleidingsdoelen','Doel B');
 assert.equal(requirementValue(p,'cursus','Opleidingsdoelen').value,'Doel B');
 assert.equal(requirementValue(p,'opleiding','Opleidingsdoelen').value,'Doel B');
 assert.equal(p.products.filter(x=>x.catalogId==='opleidingsdoelen').length,1);
});
test('concrete Markdown exports contain product only; project information and results are retained',()=>{
 let p=createProject('hbo','Voorbeeld',2027);
 p=setPlan(p,'cursus',['toetsplan']);
 p=setRequirement(p,'cursus','Cursusdoelen','Doel A');
 p=savePhaseProduct(p,'cursus','toetsplan','Mijn concept');
 assert.match(p.products.find(x=>x.catalogId==='toetsplan').markdown,/Mijn concept/);
 assert.doesNotMatch(p.products.find(x=>x.catalogId==='toetsplan').markdown,/Doel A/);assert.equal(requirementValue(p,'cursus','Cursusdoelen').value,'Doel A');
 p=refreshPhaseProducts(setRequirement(p,'cursus','Cursusdoelen','Doel B'));
 assert.doesNotMatch(p.products.find(x=>x.catalogId==='toetsplan').markdown,/Doel B/);assert.equal(requirementValue(p,'cursus','Cursusdoelen').value,'Doel B');
 p=setPlan(p,'cursus',[]);
 assert.equal(p.products.find(x=>x.catalogId==='toetsplan').result,'Mijn concept');
 assert.equal(validateProject(JSON.parse(JSON.stringify(p))).products.find(x=>x.catalogId==='toetsplan').result,'Mijn concept');
});
test('earlier concrete products provide reusable source text',()=>{
 let p=createProject('hbo','Voorbeeld',2027);
 p=savePhaseProduct(p,'opleiding','opleidingsdoelen','De student analyseert een casus.');
 assert.equal(requirementValue(p,'cursus','Opleidingsdoelen').value,'De student analyseert een casus.');
});

import {saveSource,removeSource,editLegacyProduct,sourceEntries,availableProductSources,getProductSources,setProductSources,registerExport,exportContent,filename,versionDate} from '../model.js';
test('date and sector aware filenames, stable versions and safe names',()=>{
 let p=createProject('hbo','IB',2026);
 const date=versionDate(new Date('2026-12-21T18:30:00Z'));
 assert.equal(date,'2026-12-21');
 const first=registerExport(p,'project-details',projectMarkdown(p),date);
 assert.equal(filename(first.project,'Projectgegevens','md',first.info),'2026-12-21 HBO IB 2026 projectgegevens v01.md');
 const unchanged=registerExport(first.project,'project-details',projectMarkdown(first.project),'2026-12-22');
 assert.equal(unchanged.info.version,1);assert.equal(unchanged.info.date,date);
 const changed=registerExport(unchanged.project,'project-details','Gewijzigde inhoud','2026-12-22');
 assert.equal(changed.info.version,2);assert.equal(changed.info.date,'2026-12-22');
 assert.equal(filename(changed.project,'Toetsplan','md',changed.info),'2026-12-22 HBO IB 2026 toetsplan v02.md');
 const json1=registerExport(changed.project,'project',exportContent(changed.project),date);
 const json2=registerExport(json1.project,'project',exportContent(json1.project),date);
 assert.equal(json2.info.version,1);assert.ok(!filename({...p,name:'IB / A: B'},'Project','json').includes('/'));
});
test('source created in a later phase can be edited without losing references',()=>{
 let p=createProject('hbo','IB',2026);
 p=saveSource(p,'opleiding',{title:'Beroepsprofiel',url:'https://voorbeeld.nl',note:'2026',content:'Oorspronkelijke passage'});
 const id=p.sources[0].id,ref='source:'+id;
 assert.equal(p.sources[0].phase,'opleiding');
 p=setProductSources(p,'cursus','toetsplan',[ref]);
 p=savePhaseProduct(p,'cursus','toetsplan','Concept toetsplan');
 assert.doesNotMatch(p.products.find(x=>x.catalogId==='toetsplan').markdown,/Oorspronkelijke passage/);assert.match(sourceMarkdown(p),/Oorspronkelijke passage/);
 p=refreshPhaseProducts(saveSource(p,'cursus',{title:'Gewijzigd beroepsprofiel',url:'https://voorbeeld.nl/nieuw',note:'2027',content:'Nieuwe passage'},id));
 assert.equal(p.sources[0].id,id);assert.equal(p.sources[0].phase,'opleiding');
 assert.deepEqual(getProductSources(p,'cursus','toetsplan'),[ref]);
 const md=p.products.find(x=>x.catalogId==='toetsplan').markdown;
 assert.doesNotMatch(md,/Gewijzigd beroepsprofiel|Nieuwe passage|Oorspronkelijke passage/);assert.match(sourceMarkdown(p),/Nieuwe passage/);
 p=refreshPhaseProducts(removeSource(p,id));assert.deepEqual(getProductSources(p,'cursus','toetsplan'),[]);assert.doesNotMatch(p.products.find(x=>x.catalogId==='toetsplan').markdown,/Nieuwe passage/);
});
test('generated or manual product results become selectable sources, excluding future results and cycles',()=>{
 let p=createProject('hbo','IB',2026);
 p=savePhaseProduct(p,'opleiding','opleidingsdoelen','Doel A');
 p=savePhaseProduct(p,'cursus','toetsplan','Toetsplan A');
 p=savePhaseProduct(p,'cursus','toetsmatrijs','Toetsmatrijs A');
 const goals=p.products.find(x=>x.catalogId==='opleidingsdoelen'),plan=p.products.find(x=>x.catalogId==='toetsplan'),matrix=p.products.find(x=>x.catalogId==='toetsmatrijs');
 assert.ok(sourceEntries(p).some(x=>x.ref==='product:'+goals.id));
 assert.ok(!availableProductSources(p,'opleiding','opleidingsdoelen').some(x=>x.ref==='product:'+plan.id));
 assert.ok(!availableProductSources(p,'cursus','toetsplan').some(x=>x.ref==='product:'+plan.id));
 p=setProductSources(p,'cursus','toetsplan',['product:'+goals.id,'product:'+matrix.id]);
 assert.ok(!availableProductSources(p,'cursus','toetsmatrijs').some(x=>x.ref==='product:'+plan.id));
 p=refreshPhaseProducts(p);assert.doesNotMatch(p.products.find(x=>x.id===plan.id).markdown,/Toetsmatrijs A/);assert.match(sourceMarkdown(p),/Toetsmatrijs A/);
 p=refreshPhaseProducts(savePhaseProduct(p,'opleiding','opleidingsdoelen','Doel B'));
 assert.doesNotMatch(p.products.find(x=>x.id===plan.id).markdown,/Doel B/);
 assert.match(sourceMarkdown(p),/Doel B/);
 const restored=validateProject(JSON.parse(JSON.stringify(p)));assert.deepEqual(getProductSources(restored,'cursus','toetsplan'),['product:'+goals.id,'product:'+matrix.id]);
});
test('legacy products can be edited and reused',()=>{
 const raw={schemaVersion:1,id:'old',title:'Oud project',sector:'hbo',year:'2026',records:[{id:'one',title:'Doelen',level:'opleiding',result:'Resultaat'}]};
 let p=validateProject(raw);p=editLegacyProduct(p,'one','Bijgewerkte doelen','Nieuwe inhoud');
 assert.equal(sourceEntries(p)[0].title,'Bijgewerkte doelen');
 p=setProductSources(p,'cursus','toetsplan',['product:one']);p=savePhaseProduct(p,'cursus','toetsplan','Concept');
 assert.doesNotMatch(p.products.find(x=>x.catalogId==='toetsplan').markdown,/Nieuwe inhoud/);assert.match(sourceMarkdown(p),/Nieuwe inhoud/);
});
