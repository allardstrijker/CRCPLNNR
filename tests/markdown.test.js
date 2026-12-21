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
