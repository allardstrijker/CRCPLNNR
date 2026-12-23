import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,sectors} from '../catalog.js';
import {productGuidance,guidanceProductIds} from '../guidance.js';

const ids=['project-details','sources',...Object.values(catalog).flat().map(x=>x.id)];
test('every one of the 57 product and start guidance records covers all five sectors',()=>{
 assert.equal(ids.length,57);
 assert.deepEqual(new Set(guidanceProductIds),new Set(ids));
 for(const id of ids){
  const exampleSet=new Set();
  for(const sector of Object.keys(sectors)){
   const content=productGuidance(id,sector);
   for(const key of ['definition','purpose','audience','where','how','format','example']){
    assert.ok(typeof content[key]==='string'&&content[key].trim().length>8,id+' '+sector+' '+key);
    assert.ok(!content[key].includes('{{'),id+' '+sector+' '+key);
   }
   assert.ok(content.terms.length>=2,id+' '+sector+' terms');
   for(const term of content.terms){assert.ok(term.label.trim());assert.ok(term.definition.trim());}
   for(const ref of content.references)assert.equal(new URL(ref.url).protocol,'https:');
   exampleSet.add(content.example);
  }
  assert.equal(exampleSet.size,5,id+' example should be sector specific');
 }
});
test('sector names, source terms, and audiences reflect educational context',()=>{
 assert.match(productGuidance('landelijke-doelen','po').definition,/kerndoelen/);
 assert.match(productGuidance('landelijke-doelen','vo').definition,/eindtermen/);
 assert.match(productGuidance('landelijke-doelen','mbo').definition,/kwalificatievereisten/);
 assert.ok(productGuidance('landelijke-doelen','mbo').terms.some(t=>t.label==='Kwalificatiedossier'));
 assert.ok(productGuidance('landelijke-doelen','hbo').terms.some(t=>t.label==='Landelijk opleidingsprofiel'));
 assert.ok(productGuidance('landelijke-doelen','wo').terms.some(t=>t.label==='Domeinspecifiek referentiekader'));
 assert.match(productGuidance('lesplan','po').audience,/leerkracht/);
 assert.match(productGuidance('lesplan','vo').audience,/vakdocent/);
 assert.match(productGuidance('toetsvorm','mbo').example,/praktijksimulatie/);
 assert.match(productGuidance('toetsvorm','hbo').example,/casustoets/);
 assert.match(productGuidance('toetsvorm','wo').example,/onderzoeksopdracht/);
 assert.match(productGuidance('profiel','hbo').definition,/de opleiding/);
});

test('definitions and glossary are independent of illustrative courses, topics and situations',()=>{
 const illustrative=/Facility Management|Mbo Verpleegkunde|Psychologie|Geschiedenis|Rekenen en wiskunde|breuken|propedeuse|havo 3|patiëntoverdracht|verduurzamingsadvies|gebouwcasus|onderzoeksinterpretatie|\b[57] EC\b|\bvoorbeeld(?:en)?\b|\bbijvoorbeeld\b|\bzoals\b/i;
 for(const id of ids)for(const sector of Object.keys(sectors)){
  const guidance=productGuidance(id,sector);
  for(const definition of [guidance.definition,...guidance.terms.map(term=>term.definition)])assert.doesNotMatch(definition,illustrative,id+' '+sector+' '+definition);
 }
 assert.equal(productGuidance('vakanalyse','hbo').definition,'Een systematische analyse van de kennis, vaardigheden, attitude en toepassingssituaties die relevant zijn voor de opleiding.');
 assert.match(productGuidance('vakanalyse','po').definition,/het leergebied/);
 assert.match(productGuidance('vakanalyse','vo').definition,/het vakgebied/);
});
