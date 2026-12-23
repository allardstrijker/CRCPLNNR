import test from 'node:test';
import assert from 'node:assert/strict';
import {markdownToHtml} from '../markdown.js';
test('Markdown headings, paragraphs, APA italics, links, lists and tables render as safe HTML',()=>{
 const html=markdownToHtml('# Missie\n\n**Kernbelofte** met *bronnen*.\n\n- Actie\n- Resultaat\n\n| Doel | Bewijs |\n| --- | --- |\n| A | B |\n\nOrganisatie. (2026). *Onderwijsvisie*. [Bron](https://example.org/)');
 assert.match(html,/<h2>Missie<\/h2>/);assert.match(html,/<strong>Kernbelofte<\/strong>/);assert.match(html,/<em>Onderwijsvisie<\/em>/);
 assert.match(html,/<ul><li>Actie<\/li>/);assert.match(html,/<table>/);assert.match(html,/<td>A<\/td>/);assert.match(html,/href="https:\/\/example.org\//);
});
test('untrusted Markdown cannot execute HTML or javascript URLs',()=>{
 const html=markdownToHtml('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[Klik](javascript:alert(1))\n\n[Link](https://example.org/"onmouseover="alert)');
 assert.doesNotMatch(html,/<script|<img|href="javascript:|href="[^"]*"onmouseover=/);
 assert.match(html,/&lt;script&gt;/);assert.match(html,/javascript:alert/);
});

import {markdownToProse} from '../markdown.js';
import {createProject,savePhaseProduct,refreshPhaseProducts,yearPlanMarkdown,saveCourse} from '../model.js';
import {composeProductResult} from '../prompts.js';
test('tables become paragraphs preserving fields, row order, codes, URLs, extra and empty cells',()=>{
 const md='# Doelen\n\n| Code | Doel | Gewicht | Bron |\n| --- | --- | ---: | --- |\n| OD1 | Doel A<br>Toelichting | 25% | [Bron](https://example.org/) | extra informatie |\n| OD2 | A \\| B | | bron 2 |\n\nVolgende tekst.\n\n```md\n| a | b |\n| --- | --- |\n```';
 const converted=markdownToProse(md);
 assert.match(converted,/\*\*Code:\*\* OD1/);
 for(const value of ['Doel A; Toelichting','25%','https://example.org/','extra informatie','OD2','A | B','Niet ingevuld','bron 2','Volgende tekst.'])assert.ok(converted.includes(value),value);
 assert.ok(converted.indexOf('OD1')<converted.indexOf('OD2'));assert.ok(converted.includes('```md\n| a | b |'));
 assert.equal(markdownToProse(converted),converted);
 assert.doesNotMatch(markdownToHtml(converted),/<table>/);
});
test('saved and generated products and year plan use prose',()=>{
 const table='| Code | Doel |\n| --- | --- |\n| OD1 | Ontwerpdoel |';
 let project=createProject('hbo','Studie',2026);
 project=savePhaseProduct(project,'opleiding','opleidingsdoelen',table);
 assert.match(project.products[0].result,/\*\*Code:\*\* OD1/);
 assert.doesNotMatch(project.products[0].markdown,/\| ---/);
 const legacy={...project,products:[{...project.products[0],result:table,markdown:table}]};
 assert.match(refreshPhaseProducts(legacy).products[0].result,/Ontwerpdoel/);
 assert.doesNotMatch(refreshPhaseProducts(legacy).products[0].markdown,/\| ---/);
 const generated=composeProductResult('Doelen',{product:table,onderbouwing:table,referenties:'',waarschuwingen:[]});
 assert.match(generated.text,/\*\*Doel:\*\* Ontwerpdoel/);assert.doesNotMatch(generated.text,/\| ---/);
 project=saveCourse(project,{name:'Onderwijsontwikkeling',year:'1',period:'2',load:'5 EC',goals:'OD1',assessment:'Week 8'});
 const plan=yearPlanMarkdown(project);for(const v of ['Onderwijsontwikkeling','5 EC','OD1','Week 8'])assert.ok(plan.includes(v));assert.doesNotMatch(plan,/\| ---/);
});
