import test from 'node:test';
import assert from 'node:assert/strict';
import {createProject,saveCourse,addCourses,selectCourse,savePhaseProduct,getPhaseProduct,setPlan,getPlan,courseOverview,yearPlanMarkdown,migrateCourseScopes,validateProject,setRequirement,requirementSections,availableProductSources,getProductSources,saveSource,setProductSources} from '../model.js';
import {buildProductPrompt,saveFollowup,getFollowup,composeProductResult} from '../prompts.js';
import {normalizeMarkdown,markdownToHtml} from '../markdown.js';
import {catalog,inputRequirements} from '../catalog.js';

test('courses have stable identities, independent products and plans; JSON roundtrips',()=>{
 let p=createProject('hbo','Studie',2026);
 p=saveCourse(p,{name:'Analyse',year:'1',period:'2',load:'5 EC',goals:'OD1',assessment:'Week 8'});
 const first=p.activeCourseId;
 p=setPlan(p,'cursus',['cursusdoelen']);
 p=savePhaseProduct(p,'cursus','cursusdoelen','| Code | Doel |\n| --- | --- |\n| CD1.1 | Analyseert |');
 p=saveFollowup(p,'cursus','cursusdoelen','Behouden');
 p=saveCourse(p,{name:'Ontwerp',year:'2',load:'10 EC'});
 const second=p.activeCourseId;
 assert.deepEqual(getPlan(p,'cursus'),[]);
 assert.equal(getPhaseProduct(p,'cursus','cursusdoelen'),null);
 assert.equal(getFollowup(p,'cursus','cursusdoelen'),'');
 p=savePhaseProduct(p,'cursus','cursusdoelen','CD2.1 Ontwerpt');
 p=setPlan(p,'cursus',['toetsplan']);
 assert.equal(buildProductPrompt(p,'cursus','toetsplan').data.cursus.code,'C2');
 assert.match(buildProductPrompt(p,'cursus','toetsplan').data.gebruikteProducten[0].inhoud,/CD2.1/);
 assert.equal(availableProductSources(p,'cursus','toetsplan').some(s=>s.courseId===first),false);
 p=selectCourse(validateProject(JSON.parse(JSON.stringify(p))),first);
 assert.deepEqual(getPlan(p,'cursus'),['cursusdoelen']);
 assert.match(getPhaseProduct(p,'cursus','cursusdoelen').result,/CD1.1/);
 assert.equal(getFollowup(p,'cursus','cursusdoelen'),'Behouden');
 p=saveCourse(p,{...p.courses[0],name:'Analyse gewijzigd'},first);
 assert.equal(p.courses[0].code,'C1');assert.equal(p.courses[1].id,second);
 assert.equal(courseOverview(p).length,2);
 for(const id of ['programma','toetsprogramma','ontwikkelopdracht']){
  const data=buildProductPrompt(p,'opleiding',id).data;
  assert.deepEqual(data.cursusoverzicht.map(c=>c.code),['C1','C2']);
  assert.ok(!data.vereisteInformatie.some(i=>i.naam==='Cursusnaam'));
 }
 assert.match(yearPlanMarkdown(p),/Analyse gewijzigd/);
 assert.match(yearPlanMarkdown(p,'assessment'),/Week 8/);
 assert.match(yearPlanMarkdown(p,'programme'),/10 EC/);
 assert.ok(!requirementSections('cursus',['cursusbeschrijving'],p).general.includes('Cursusnaam'));
});
test('older single-course records migrate without losing results or links',()=>{
 let p=createProject('hbo','Studie',2026);
 p=setRequirement(p,'cursus','Cursusnaam','Bestaande cursus');
 p=setRequirement(p,'cursus','Leerjaar','2');
 p=setPlan(p,'cursus',['cursusdoelen']);
 p=savePhaseProduct(p,'cursus','cursusdoelen','Bestaand doel');
 p=saveSource(p,'start',{title:'Bestaande bron',content:'Brontekst'});
 p=setProductSources(p,'cursus','cursusdoelen',['source:'+p.sources[0].id]);
 p=saveFollowup(p,'cursus','cursusdoelen','Bestaande prompt');
 p=migrateCourseScopes(p);
 assert.equal(p.courses[0].name,'Bestaande cursus');
 assert.equal(p.courses[0].year,'2');
 assert.equal(getPhaseProduct(p,'cursus','cursusdoelen').result,'Bestaand doel');
 assert.equal(getFollowup(p,'cursus','cursusdoelen'),'Bestaande prompt');
 assert.equal(getProductSources(p,'cursus','cursusdoelen').length,1);
 assert.deepEqual(migrateCourseScopes(p),p);
});
test('required sources are preselected while optional sources remain optional',()=>{
 let p=createProject('hbo','Studie',2026);
 p=saveSource(p,'start',{title:'Kader',content:'Tekst',requiredFor:['landelijke-doelen']});
 p=saveSource(p,'start',{title:'Aanvullend',content:'Extra'});
 const ref='source:'+p.sources[0].id;
 assert.deepEqual(getProductSources(p,'landelijk','landelijke-doelen'),[ref]);
 assert.equal(availableProductSources(p,'landelijk','landelijke-doelen').length,2);
 assert.equal(buildProductPrompt(p,'landelijk','landelijke-doelen').data.geselecteerdeBronnen[0].titel,'Kader');
 assert.equal(buildProductPrompt(p,'landelijk','landelijke-kaders').sourceCount,0);
 p=setProductSources(p,'landelijk','landelijke-doelen',[]);
 assert.deepEqual(getProductSources(p,'landelijk','landelijke-doelen'),[ref]);
});
test('scope-appropriate requirements and fixed prompt sections',()=>{
 const p=createProject('hbo','Studie',2026);
 for(const item of catalog.landelijk)assert.ok(!inputRequirements(item).some(k=>/cohort|geldigheidsjaar/i.test(k)));
 const result=buildProductPrompt(p,'landelijk','landelijke-doelen');
 for(const section of ['Start en bevestiging','Vereiste informatie','Terminologie','Controle tijdens de uitvoering','Context','Jouw rol','Doelgroep','Globale instructie','Beperkingen','Jouw taak','Uitvoerformaat','Schrijfstijl','Verantwoording en afronding'])assert.ok(result.prompt.includes('## '+section));
 for(const code of ['LaD1','OD1','CD1.1','LD1.1','Oorspronkelijke code'])assert.ok(result.prompt.includes(code));
});
test('bulk course addition generates unique codes and preserves empty optional fields',()=>{
 const p=addCourses(createProject('vo','Wiskunde',2026),'Analyse\t1\t2\t30 uur\nMeetkunde\nStatistiek\t2');
 assert.deepEqual(p.courses.map(c=>c.code),['C1','C2','C3']);
 assert.equal(p.courses[1].year,'');assert.equal(p.courses[0].load,'30 uur');
});
test('legacy HTML breaks convert to Markdown without breaking a table or code',()=>{
 const raw='Regel 1<br>Regel 2\n\n| Doel | Inhoud |\n| --- | --- |\n| CD1.1 | A<br />B &lt;br&gt; C |\n\n`<br>`\n\n```html\n<br>\n```';
 const normalized=normalizeMarkdown(raw);
 assert.match(normalized,/Regel 1  \nRegel 2/);
 assert.match(normalized,/A; B; C/);
 assert.match(normalized,/`<br>`/);
 assert.match(markdownToHtml(raw),/Regel 1<br>Regel 2/);
 assert.match(markdownToHtml(raw),/<td>A; B; C<\/td>/);
 const out=composeProductResult('Doelen',{product:'Een<br>twee',onderbouwing:'A<br />B',referenties:''});
 assert.doesNotMatch(out.text,/<br/i);
});
