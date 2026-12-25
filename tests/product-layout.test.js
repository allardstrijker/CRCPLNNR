import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');

test('each catalogue product uses the same initially collapsed source, prompt and work sections',()=>{
 const phase=app.split('function phaseProduct(item,scope)')[1].split('function courseProductTitle')[0];
 assert.match(phase,/actionDisclosure\('Bronnen voor '\+name,scope\+':sources:'/);
 assert.match(phase,/promptPanel\(item,scope\),workPanel\(item,scope\)/);
 assert.doesNotMatch(phase,/disclosure\('Resultaat '/);
 const disclosure=app.split('function actionDisclosure(')[1].split('function revealProductSources')[0];
 assert.match(disclosure,/opened\.get\(key\)===true/);
 assert.match(disclosure,/body\.hidden=!initiallyOpen/);
 assert.match(disclosure,/aria-expanded/);
 assert.match(disclosure,/product-section-actions/);
});

test('prompt execution and editing are separately actionable in their own section headers',()=>{
 const prompt=app.split('function promptPanel(item,scope)')[1].split('function editResult')[0];
 assert.match(prompt,/Prompt uitvoeren/);
 assert.match(prompt,/onclick:\(\)=>generationPreparation\(item\)/);
 assert.match(prompt,/actionDisclosure\('Prompt '\+name/);
 assert.match(prompt,/controls:\[run/);
 assert.match(prompt,/onOpen:syncPromptPreviews/);
 const work=app.split('function workPanel(item,scope)')[1].split('function syncProductAvailability')[0];
 assert.match(work,/actionDisclosure\('Uitwerking'/);
 assert.match(work,/btn\('Bewerken'/);
 assert.match(work,/openCanonicalResult\(item.id\)/);
 assert.match(work,/controls:\[edit\]/);
 assert.match(work,/draftResultPanel\(item,scope\)/);
 assert.match(work,/savedResultPanel\(item,scope\)/);
 assert.match(work,/followupPanel\(item,scope\)/);
});

test('source requests and generated results reveal the relevant collapsed section',()=>{
 assert.match(app,/opened\.set\(active.id\+':\x27\+phaseKey\(active,phase\)\+':sources:'\+item.id,true\)/);
 assert.match(app,/close\(\);revealProductSources\(item\)/);
 assert.match(app,/if\(received\)\{const scope=.*opened\.set\(scope\+':saved:'\+item.id,true\)/);
});
