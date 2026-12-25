import test from 'node:test';
import assert from 'node:assert/strict';
import {groupCourses,periodGroup,markdownTree,resultSections} from '../course-view.js';
import {createProject,saveCourse,yearPlanMarkdown} from '../model.js';

test('years and quarters are chronological, with one entry per course',()=>{
 const rows=[
  {code:'C9',year:'2',period:'Q4'},
  {code:'C2',year:'Leerjaar 1',period:'kwartaal 2'},
  {code:'C1',year:'1',period:'K1'},
  {code:'C3',year:'Jaar 1',period:'Semester 1'},
  {code:'C4',year:'1',period:'Kwartiel 1 t/m 3'},
  {code:'C5',year:'1',period:'Kwartiel 1 en 3'},
  {code:'C6',year:'1',period:''},
  {code:'C7',year:'',period:'Kwartiel 1'},
 ];
 const years=groupCourses(rows);
 assert.deepEqual(years.map(y=>y.label),['Leerjaar 1','Leerjaar 2','Leerjaar niet ingevuld']);
 assert.equal(years[0].periods[0].label,'Kwartiel 1');
 assert.ok(years[0].periods.some(p=>p.label==='Semester 1'));
 assert.ok(years[0].periods.some(p=>p.label==='Kwartiel 1 t/m 3'));
 assert.ok(years[0].periods.some(p=>p.label==='Kwartiel 1 en 3'));
 assert.equal(years[0].periods.at(-1).label,'Periode niet ingevuld');
 assert.deepEqual(years.flatMap(y=>y.periods.flatMap(p=>p.courses.map(c=>c.code))).sort(),rows.map(c=>c.code).sort());
 assert.equal(periodGroup('Semester 2').label,'Semester 2');
});

test('course proposal is grouped before adoption and retains all content and references',()=>{
 const root=markdownTree('# Cursusprogramma\n\nInleiding\n\n### C2 Ontwerp\n\n**Leerjaar:** 2\n\n**Periode:** Kwartiel 2\n\nInhoud ontwerp\n\n### C1 Analyse\n\n**Leerjaar:** 1\n\n**Periode:** Semester 1\n\nInhoud analyse\n\n## Onderbouwing Cursusprogramma\n\nToelichting\n\n## Referenties Cursusprogramma\n\nAuteur (2026). Bron.');
 const product=root.children[0],parts=resultSections(product);
 assert.match(product.body.join('\n'),/Inleiding/);
 assert.equal(parts[0].type,'courses');
 assert.deepEqual(parts[0].groups.map(g=>g.label),['Leerjaar 1','Leerjaar 2']);
 const first=parts[0].groups[0].periods[0].courses[0];
 assert.equal(first.code,'C1');assert.equal(first.period,'Semester 1');
 assert.match(first.node.body.join('\n'),/Inhoud analyse/);
 assert.equal(parts[1].title,'Onderbouwing Cursusprogramma');
 assert.match(parts[1].body,/Toelichting/);
 assert.match(parts[2].body,/Auteur/);
});

test('existing year and quarter headings become a single hierarchy with correct context',()=>{
 const root=markdownTree('## Leerjaar 2\n\n### Kwartiel 3\n\n#### C4 Beroepsproduct\n\nInhoud\n\n## Leerjaar 1\n\n### Kwartiel 1\n\n#### C1 Introductie\n\nInhoud 2');
 const parts=resultSections(root);
 assert.equal(parts.length,1);
 assert.deepEqual(parts[0].groups.map(g=>g.label),['Leerjaar 1','Leerjaar 2']);
 assert.equal(parts[0].groups[1].periods[0].label,'Kwartiel 3');
 assert.equal(parts[0].groups[1].periods[0].courses[0].code,'C4');
});

test('registered course supplies missing scheduling context, explicit period wins, no unrelated inference',()=>{
 const root=markdownTree('### C1 Analyse\n\n**Semester:** 2\n\n### C2 Ongepland\n\nInhoud');
 const parts=resultSections(root,[{code:'C1',year:'1',period:'Kwartiel 1'}]);
 assert.equal(parts[0].groups[0].periods[0].label,'Semester 2');
 assert.equal(parts[0].groups[1].label,'Leerjaar niet ingevuld');
 assert.equal(parts[0].groups[1].periods[0].label,'Periode niet ingevuld');
});

test('generic sections and fenced Markdown retain their original content',()=>{
 const root=markdownTree('## Missie\n\nTekst\n\n```md\n### C1 Voorbeeld\n```\n\n## Onderbouwing\n\nMotivering');
 const parts=resultSections(root);
 assert.deepEqual(parts.map(p=>p.title),['Missie','Onderbouwing']);
 assert.match(parts[0].body,/### C1 Voorbeeld/);
 assert.match(parts[1].body,/Motivering/);
});

test('Markdown export uses the same year, period and course hierarchy',()=>{
 let p=createProject('hbo','Studie',2027);
 p=saveCourse(p,{name:'Ontwerp',year:'2',period:'Q3',load:'5 EC',assessment:'Week 8'});
 p=saveCourse(p,{name:'Analyse',year:'1',period:'K1',load:'5 EC'});
 const markdown=yearPlanMarkdown(p);
 assert.match(markdown,/## Leerjaar 1\n\n### Kwartiel 1\n\n#### C2 Analyse/);
 assert.match(markdown,/## Leerjaar 2\n\n### Kwartiel 3\n\n#### C1 Ontwerp/);
 assert.match(markdown,/Week 8/);
 assert.match(markdown,/5 EC/);
});
