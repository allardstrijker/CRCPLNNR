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
 project=savePhaseProduct(project,'opleiding','opleidingsplan',table);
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

import {formatProductMarkdown} from '../markdown.js';
import {markdownTree, resultSections} from '../course-view.js';
test('legacy compact national goals are repaired into meaningful headings and one paragraph per field',()=>{
 const original='De TM-professional maakt accuraat en creatief gebruik van (nieuwe) informatietechnologie.';
 const raw='# Landelijke doelen\n\n**Code:** LaD1 **Oorspronkelijke code:** Leeruitkomst 1 **Oorspronkelijke benaming:** Leeruitkomst (Digital skills) **Oorspronkelijke tekst:** '+original+' **Bron:** (LOTM, 2024, p. 19, 44) **Versie:** 2024 **Relevantie:** Digitale vaardigheden.\n\n**Code:** LaD2 **Oorspronkelijke benaming:** Leeruitkomst (Sustainable skills) **Oorspronkelijke tekst:** Tweede doel.\n\n## Referenties Landelijke doelen\n\nLOTM. (2024). *Profiel*.';
 const formatted=formatProductMarkdown(raw);
 assert.match(formatted,/## LaD1 Digital skills\n\n\*\*Code:\*\* LaD1\n\n\*\*Oorspronkelijke code:\*\* Leeruitkomst 1/);
 assert.ok(formatted.includes('**Oorspronkelijke tekst:** '+original+'\n\n**Bron:** (LOTM, 2024, p. 19, 44)'));
 assert.match(formatted,/\n\n## LaD2 Sustainable skills\n\n/);
 assert.equal(formatProductMarkdown(formatted),formatted);
 assert.match(markdownToHtml(formatted),/<p><strong>Code:<\/strong> LaD1<\/p><p><strong>Oorspronkelijke code:<\/strong>/);
 const tree=markdownTree(formatted);
 assert.deepEqual(resultSections(tree.children[0]).map(x=>x.title),['LaD1 Digital skills','LaD2 Sustainable skills','Referenties Landelijke doelen']);
 let p=createProject('hbo','Toerisme',2026);
 p=savePhaseProduct(p,'landelijk','landelijke-doelen',raw);
 assert.equal(p.products[0].result,formatted);
 assert.equal(refreshPhaseProducts(p).products[0].result,formatted);
});
test('all product types support repeated named fields, existing headings, and code-field variants',()=>{
 const raw='# Beoordeling\n\n**Criterium**: Onderbouwen **Prestatie:** Met bronnen\n\n**Criterium:** Uitvoeren **Prestatie:** Zelfstandig';
 const formatted=formatProductMarkdown(raw);
 assert.match(formatted,/## Onderbouwen\n\n\*\*Criterium:\*\* Onderbouwen\n\n\*\*Prestatie:\*\* Met bronnen/);
 assert.match(formatted,/## Uitvoeren\n\n/);
 assert.equal(formatProductMarkdown(formatted),formatted);
 const coded=formatProductMarkdown('# Doelen\n\n## LD1.1\n\n**Code:** LD1.1 **Doel:** Toepassen van kennis\n\n**Code:** LD1.2 **Doel:** Evalueren van bewijs');
 assert.match(coded,/## LD1\.1 Toepassen van kennis/);
 assert.match(coded,/## LD1\.2 Evalueren van bewijs/);
 assert.equal(formatProductMarkdown(coded),coded);
 assert.match(formatProductMarkdown('**OD1:** Ontwerpen van een oplossing'),/## OD1 Ontwerpen van een oplossing/);
 assert.doesNotMatch(formatProductMarkdown('**Code:** LaD1 **Doel:** A',{headings:false}),/^#/m);
});
test('formatting preserves code fences, quotes, inline code and reference text',()=>{
 const raw='Een normale zin met **nadruk:** een voorbeeld.\n\n```md\n**Code:** LaD1 **Doel:** Voorbeeld\n```\n\n> **Code:** LaD2 **Doel:** Citaat\n\nReferentie. (2026). *Titel*. https://example.org/';
 assert.equal(formatProductMarkdown(raw),raw);
});
