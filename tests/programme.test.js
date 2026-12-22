import test from 'node:test';
import assert from 'node:assert/strict';
import {programmeOptions,programmeDetails,programmeYears} from '../programme.js';
import {createProject,updateDetails,validateProject,projectMarkdown,productPreparation,savePhaseProduct} from '../model.js';
import {buildProductPrompt} from '../prompts.js';

test('HBO degree types imply official nominal study load and duration',()=>{
 assert.deepEqual(programmeOptions('hbo').map(o=>o.type),['ad','bachelor','master']);
 assert.deepEqual(programmeDetails('hbo',{type:'ad',credits:999}),{type:'ad',label:'Associate degree (AD)',credits:120,nominalYears:2,studyHours:3360});
 assert.deepEqual(programmeDetails('hbo',{type:'bachelor'}),{type:'bachelor',label:'Bachelor',credits:240,nominalYears:4,studyHours:6720});
 for(const credits of [60,90,120,180]){
  const p=programmeDetails('hbo',{type:'master',credits});
  assert.equal(p.credits,credits);assert.equal(p.nominalYears,credits/60);assert.equal(p.studyHours,credits*28);
 }
 assert.equal(programmeYears(1.5),'1,5 jaar');
 assert.equal(programmeDetails('hbo',{type:'master',credits:''}),null);
 assert.equal(programmeDetails('hbo',{type:'master',credits:59}),null);
 assert.equal(programmeDetails('hbo',{type:'master',credits:'invalid'}),null);
 assert.equal(programmeDetails('wo',{type:'ad'}),null);
 assert.equal(programmeDetails('wo',{type:'bachelor'}).credits,180);
 assert.deepEqual(programmeOptions('mbo'),[]);
});
test('programme data is saved once, exported, and editable without losing products',()=>{
 let p=createProject('hbo','Voorbeeldopleiding',2027,{type:'master',credits:90});
 p=savePhaseProduct(p,'instelling','visie','Mijn visie');
 assert.deepEqual(validateProject(JSON.parse(JSON.stringify(p))).programme,p.programme);
 assert.match(projectMarkdown(p),/Master/);assert.match(projectMarkdown(p),/90 EC/);assert.match(projectMarkdown(p),/1,5 jaar/);
 p=updateDetails(p,'hbo',p.name,p.year,{type:'bachelor'});
 assert.equal(p.programme.credits,240);assert.equal(p.products[0].result,'Mijn visie');
 assert.equal(updateDetails(p,'vo',p.name,p.year).programme,null);
 const old=createProject('hbo','Oud',2026);
 delete old.programme;
 assert.equal(validateProject(old).programme,null);
});
test('prompts reuse programme metadata and omit redundant questions',()=>{
 const p=createProject('hbo','Voorbeeldopleiding',2027,{type:'ad'});
 for(const [phase,id] of [['supra','internationale-kaders'],['opleiding','profiel'],['opleiding','opleidingsdoelen'],['opleiding','programma'],['opleiding','toetsprogramma']]){
  const prep=productPreparation(p,phase,id);
  assert.ok(!prep.inputs.some(i=>['Doelgroep en niveau','Beoogd eindniveau'].includes(i.key)));
  const {data,prompt}=buildProductPrompt(p,phase,id);
  assert.equal(data.opleidingstype,'Associate degree (AD)');
  assert.equal(data.totaleStudielastEC,120);assert.equal(data.nominaleStudieduurJaar,2);
  assert.equal(data.studiebelastingUren,3360);
  assert.ok(!data.vereisteInformatie.some(i=>['Doelgroep en niveau','Beoogd eindniveau'].includes(i.naam)));
  assert.match(prompt,/nominale voltijdstudieduur/i);
 }
 const po=createProject('po','Taal',2027);
 assert.ok(!productPreparation(po,'supra','internationale-kaders').inputs.some(i=>i.key==='Doelgroep en niveau'));
 assert.equal(buildProductPrompt(po,'opleiding','profiel').data.opleidingstype,undefined);
});
