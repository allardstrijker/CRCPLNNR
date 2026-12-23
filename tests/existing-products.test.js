import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,productName} from '../catalog.js';
import {createProject,saveSource,saveSourceForProduct,sourceEntries,sourceProduct,sourceSearchContext,sourceEntryMarkdown,sourceMarkdown,savePhaseProduct,productPreparation,getProductSources,canonicalProduct,removeSource,validateProject,saveCourse,selectCourse,updateSourceOnline,setProductSources} from '../model.js';
import {buildProductPrompt} from '../prompts.js';
const make=(sector='mbo')=>createProject(sector,'Onderwijsproject','2026',sector==='hbo'?{type:'bachelor'}:null);
const ref=s=>'source:'+s.id;
test('existing MBO qualification dossier is one source, not a generated product, and is automatically reused',()=>{
 const {project:p,source:s}=saveSourceForProduct(make(),'landelijk','landelijk-opleidingsprofiel',{title:'Kwalificatiedossier 2026',productId:'landelijk-opleidingsprofiel',content:'Kerntaak B1-K1 en werkproces B1-K1-W1'});
 assert.equal(p.sources.length,1);assert.equal(canonicalProduct(p,'landelijk-opleidingsprofiel'),null);
 assert.equal(sourceProduct(p,s).label,'Kwalificatiedossier');
 const profile=productPreparation(p,'landelijk','landelijk-opleidingsprofiel');
 assert.equal(profile.existingSources[0].usability,'available');assert.equal(profile.sources[0].state,'available');
 const goals=productPreparation(p,'landelijk','landelijke-doelen');
 assert.ok(goals.selected.some(x=>x.ref===ref(s)&&x.automatic));
 assert.equal(goals.sources[0].state,'available');
 assert.ok(goals.products.some(x=>x.existingProvided&&x.state==='available'));
 const data=buildProductPrompt(p,'landelijk','landelijke-doelen').data;
 assert.equal(data.geselecteerdeBronnen[0].type,'Bestaand product');
 assert.equal(data.geselecteerdeBronnen[0].bestaandProduct,'Kwalificatiedossier');
 assert.match(data.geselecteerdeBronnen[0].inhoud,/B1-K1-W1/);
 assert.equal(data.productvereisten[0].bestaandProductAlsBron,true);assert.equal(data.gebruikteProducten.length,0);
 assert.match(sourceEntryMarkdown(p,sourceEntries(p)[0]),/\*\*Product:\*\* Kwalificatiedossier/);
 const restored=validateProject(JSON.parse(JSON.stringify(p)));
 assert.equal(sourceProduct(restored,restored.sources[0]).id,'landelijk-opleidingsprofiel');
 assert.match(sourceMarkdown(restored),/B1-K1-W1/);
});
test('existing products can be specified from any phase and do not satisfy unrelated needs',()=>{
 let p=make('hbo');
 const saved=saveSourceForProduct(p,'opleiding','programma',{title:'Visiedocument',productId:'visie',content:'Visie van de instelling.'});
 p=saved.project;
 assert.equal(productPreparation(p,'opleiding','programma').products[0].state,'missing');
 assert.ok(productPreparation(p,'instelling','visie').existingSources.length===1);
 assert.ok(getProductSources(p,'instelling','strategie').includes(ref(saved.source)));
 assert.equal(productPreparation(p,'instelling','strategie').products.find(g=>g.key==='Visie en missie').state,'missing');
 p=saveSource(p,'instelling',{title:'Missiedocument',productId:'missie',content:'De missie.'});
 assert.equal(productPreparation(p,'instelling','strategie').products.find(g=>g.key==='Visie en missie').state,'available');
});
test('a generated product and an existing source can coexist without replacing the original',()=>{
 let p=saveSource(make('hbo'),'instelling',{title:'Bestaande visie',productId:'visie',content:'Origineel'});
 const id=p.sources[0].id;
 p=savePhaseProduct(p,'instelling','visie','Nieuwe lokale uitwerking');
 assert.equal(p.sources[0].content,'Origineel');assert.equal(canonicalProduct(p,'visie').result,'Nieuwe lokale uitwerking');
 const prep=productPreparation(p,'instelling','strategie');
 assert.equal(prep.selected.filter(s=>s.productId==='visie'||s.catalogId==='visie').length,2);
 const prompt=buildProductPrompt(p,'instelling','strategie').data;
 assert.match(prompt.gebruikteProducten[0].inhoud,/Nieuwe lokale uitwerking/);
 assert.ok(prompt.geselecteerdeBronnen.some(s=>s.inhoud==='Origineel'));
 p=saveSource(p,'instelling',{...p.sources[0],productId:'missie'},id);
 assert.equal(sourceProduct(p,p.sources[0]).id,'missie');
 assert.equal(p.sources[0].content,'Origineel');
 p=saveSource(p,'instelling',{...p.sources[0],productId:null},id);
 assert.equal(sourceProduct(p,p.sources[0]),null);
 assert.equal(p.sources[0].content,'Origineel');
 p=removeSource(p,id);assert.equal(p.sources.length,0);assert.equal(canonicalProduct(p,'visie').result,'Nieuwe lokale uitwerking');
});
test('existing course products are scoped to the correct course',()=>{
 let p=saveCourse(make('hbo'),{name:'Cursus A',year:'1'});const a=p.activeCourseId;
 assert.throws(()=>saveSource(p,'cursus',{title:'Doelen A',productId:'cursusdoelen',content:'CD1.1'}),/Kies de cursus/);
 p=saveSource(p,'cursus',{title:'Doelen A',productId:'cursusdoelen',productCourseId:a,content:'CD1.1'});
 const s=p.sources[0];assert.match(sourceProduct(p,s).title,/C1 Cursus A/);
 assert.ok(getProductSources(p,'cursus','toetsvorm').includes(ref(s)));
 assert.equal(productPreparation(p,'cursus','toetsvorm').products[0].state,'available');
 p=saveCourse(p,{name:'Cursus B',year:'2'});
 assert.ok(!getProductSources(p,'cursus','toetsvorm').includes(ref(s)));
 assert.equal(productPreparation(p,'cursus','toetsvorm').products[0].state,'missing');
 // Even when manually selected for inspiration, it is not the existing product for B.
 p=setProductSources(p,'cursus','toetsvorm',[ref(s)]);
 assert.equal(productPreparation(p,'cursus','toetsvorm').products[0].state,'missing');
 p=selectCourse(p,a);assert.equal(productPreparation(p,'cursus','toetsvorm').products[0].state,'available');
 const context=sourceSearchContext(p,'cursus','toetsvorm',s);
 assert.equal(context.product,'Cursusdoelen');assert.equal(context.gebruiktVoor,'Toetsvorm');assert.equal(context.cursus,'Cursus A');
});
test('classified URL or title remains pending until source content is available',()=>{
 let p=saveSource(make(),'landelijk',{title:'Kwalificatiedossier',productId:'landelijk-opleidingsprofiel',url:'https://example.org/dossier.pdf'});
 assert.equal(productPreparation(p,'landelijk','landelijke-doelen').sources[0].state,'pending');
 assert.equal(productPreparation(p,'landelijk','landelijke-doelen',{afterRead:true}).sources[0].state,'missing');
 p=updateSourceOnline(p,p.sources[0].id,p.sources[0].url,{url:p.sources[0].url,status:'read',method:'direct',notes:'Werkprocessen',checkedAt:'2026-12-23'});
 assert.equal(productPreparation(p,'landelijk','landelijke-doelen',{afterRead:true}).sources[0].state,'available');
 assert.equal(canonicalProduct(p,'landelijk-opleidingsprofiel'),null);
});
test('every catalogue product is classifiable with sector-specific name',()=>{
 for(const sector of ['po','vo','mbo','hbo','wo']){
  let p=saveCourse(make(sector),{name:'Testonderdeel'});const cid=p.activeCourseId;
  for(const [phase,items] of Object.entries(catalog)){
   for(const item of items){
    const classified=saveSource(p,'start',{title:'Document',productId:item.id,productCourseId:cid,content:'Inhoud'});
    const s=classified.sources.at(-1);
    assert.equal(sourceProduct(classified,s).label,productName(item,sector));
    assert.ok(getProductSources(classified,phase,item.id).includes(ref(s)));
   }
  }
 }
});
