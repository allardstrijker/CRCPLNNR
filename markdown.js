// Markdown to a deliberately restricted HTML subset. Raw HTML is always text;
// no scriptable attributes, image loading or non-http(s) links are allowed.
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function safeUrl(s){try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)?u.href:null}catch{return null;}}
function inline(s,depth=0){
 if(depth>8)return escape(s);
 const token=/(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_|\[[^\]\n]+\]\([^\s)]+\)|https?:\/\/[^\s<>()\]]+)/g;
 let out='',pos=0;
 for(const match of s.matchAll(token)){
  const t=match[0];out+=escape(s.slice(pos,match.index));pos=match.index+t.length;
  if(t.startsWith('`'))out+='<code>'+escape(t.slice(1,-1))+'</code>';
  else if(t.startsWith('**')||t.startsWith('__'))out+='<strong>'+inline(t.slice(2,-2),depth+1)+'</strong>';
  else if(t.startsWith('*')||t.startsWith('_'))out+='<em>'+inline(t.slice(1,-1),depth+1)+'</em>';
  else{
   const link=t.match(/^\[([^\]]+)\]\((.+)\)$/);
   const url=safeUrl(link?link[2]:t.replace(/[.,;:!?]+$/,''));
   const label=link?link[1]:t.replace(/[.,;:!?]+$/,'');
   const suffix=link?'':t.slice(label.length);
   out+=url?'<a href="'+escape(url)+'" target="_blank" rel="noopener noreferrer">'+(link?inline(label,depth+1):escape(label))+'</a>'+escape(suffix):escape(t);
  }
 }
 return out+escape(s.slice(pos));
}
const cells=line=>line.trim().replace(/^\|/,'').replace(/\|$/,'').split(/(?<!\\)\|/).map(x=>x.trim().replace(/\\\|/g,'|'));
const separator=line=>line&&line.includes('|')&&cells(line).every(c=>/^:?-{3,}:?$/.test(c));
const listItem=line=>line.match(/^\s*(?:([-+*])|(\d+)[.)])\s+(.+)$/);
const startsBlock=(line,next)=>/^\s*(?:#{1,6}\s|\x60{3}|~{3}|>\s?|(?:[-*_]\s*){3,}$)/.test(line)||!!listItem(line)||line.includes('|')&&separator(next);
// Convert legacy HTML breaks to portable Markdown, keeping table rows and code intact.
export function normalizeMarkdown(markdown){
 let fence=null;
 return String(markdown??'').replace(/\r\n?/g,'\n').split('\n').map(line=>{
  const marker=line.match(/^\s*(`{3,}|~{3,})/);
  if(marker){if(!fence)fence=marker[1];else if(marker[1][0]===fence[0]&&marker[1].length>=fence.length)fence=null;return line;}
  if(fence)return line;
  const table=/^\s*\|/.test(line)||line.split('|').length>2;
  return line.split(/(`+[^`]+?`+)/g).map((part,i)=>i%2?part:part.replace(/\s*(?:<br\s*\/?\s*>|&lt;br\s*\/?\s*&gt;)\s*/gi,table?'; ':'  \n')).join('');
 }).join('\n');
}
export function markdownToHtml(markdown){
 const lines=normalizeMarkdown(markdown).split('\n');let output='',i=0;
 while(i<lines.length){
  const line=lines[i];if(!line.trim()){i++;continue;}
  let m=line.match(/^\s*(#{1,6})\s+(.+?)\s*#*\s*$/);
  if(m){const level=Math.min(m[1].length+1,6);output+='<h'+level+(/^Referenties\s/i.test(m[2])?' class="apa-references-heading"':'')+'>'+inline(m[2])+'</h'+level+'>';i++;continue;}
  if(/^\s*(?:[-*_]\s*){3,}$/.test(line)){i++;continue;}
  m=line.match(/^\s*(`{3,}|~{3,})\s*.*$/);
  if(m){const fence=m[1][0],body=[];i++;while(i<lines.length&&!lines[i].trim().startsWith(fence.repeat(m[1].length)))body.push(lines[i++]);if(i<lines.length)i++;output+='<pre><code>'+escape(body.join('\n'))+'</code></pre>';continue;}
  if(line.includes('|')&&separator(lines[i+1])){
   const head=cells(line),align=cells(lines[i+1]);i+=2;
   output+='<div class="markdown-table"><table><thead><tr>'+head.map(c=>'<th scope="col">'+inline(c)+'</th>').join('')+'</tr></thead><tbody>';
   while(i<lines.length&&lines[i].trim()&&lines[i].includes('|')&&!/^\s*#/.test(lines[i])){
    const row=cells(lines[i++]);output+='<tr>'+head.map((_,j)=>'<td'+(align[j]?.endsWith(':')?' class="align-end"':'')+'>'+inline(row[j]||'')+'</td>').join('')+'</tr>';
   }
   output+='</tbody></table></div>';continue;
  }
  m=listItem(line);
  if(m){const ordered=!!m[2],tag=ordered?'ol':'ul';output+='<'+tag+'>';while(i<lines.length&&(m=listItem(lines[i]))&&!!m[2]===ordered){output+='<li>'+inline(m[3])+'</li>';i++;}output+='</'+tag+'>';continue;}
  if(/^\s*>/.test(line)){const quoted=[];while(i<lines.length&&/^\s*>/.test(lines[i]))quoted.push(lines[i++].replace(/^\s*>\s?/,''));output+='<blockquote>'+markdownToHtml(quoted.join('\n'))+'</blockquote>';continue;}
  const para=[line];i++;while(i<lines.length&&lines[i].trim()&&!startsBlock(lines[i],lines[i+1]))para.push(lines[i++]);
  output+='<p>'+para.map((x,j)=>inline(x.trim().replace(/\\$/,''))+(j<para.length-1?( /(?: {2,}|\\)$/.test(x)?'<br>':' '):'')).join('')+'</p>';
 }
 return output;
}

// Turn rectangular Markdown tables into readable paragraphs without dropping
// headers, empty cells, row order, links, or goal and source codes.
export function markdownToProse(markdown){
 const lines=normalizeMarkdown(markdown).split('\n'),out=[];
 let fence=null;
 for(let i=0;i<lines.length;i++){
  const line=lines[i],marker=line.match(/^\s*(`{3,}|~{3,})/);
  if(marker){if(!fence)fence=marker[1];else if(marker[1][0]===fence[0]&&marker[1].length>=fence.length)fence=null;out.push(line);continue;}
  if(fence||!line.includes('|')||!separator(lines[i+1])){out.push(line);continue;}
  const headings=cells(line);i+=2;
  const rows=[];
  while(i<lines.length&&lines[i].trim()&&lines[i].includes('|')&&!/^\s*#/.test(lines[i])&&!/^\s*(`{3,}|~{3,})/.test(lines[i])){
   const row=cells(lines[i]);rows.push(row);i++;
  }
  i--;
  if(out.length&&out.at(-1)!=='')out.push('');
  if(!rows.length)out.push(headings.filter(Boolean).join('; '),'');
  for(const row of rows){
   const pieces=Array.from({length:Math.max(headings.length,row.length)},(_,j)=>{
    const label=(headings[j]||'Aanvullende informatie').replace(/^\*\*(.*?)\*\*$/,'$1').replace(/:$/,'').replace(/\*/g,'');
    const value=(row[j]||'').trim();
    return '**'+label+':** '+(value||'Niet ingevuld');
   });
   out.push(pieces.join('\n\n'),'');
  }
 }
 return out.join('\n');
}


// Product formatting is separate from raw source text. Preserve all field values,
// citations and codes. Repair older compact outputs without generating new content.
const fieldToken=/(?:\*\*([^*\n:]{1,65}):\*\*|\*\*([^*\n:]{1,65})\*\*:|__([^_\n:]{1,65}):__|__([^_\n:]{1,65})__:)[ \t]+/g;
const labelOf=m=>(m[1]||m[2]||m[3]||m[4]).trim();
const fieldKey=s=>s.toLowerCase().replace(/\s+/g,' ').trim();
const fieldLine=line=>{
 const m=Array.from(line.matchAll(fieldToken))[0];
 if(!m||m.index!==0)return null;
 return {label:fieldKey(labelOf(m)),rawLabel:labelOf(m),value:line.slice(m[0].length).trim()};
};
const codeLabels=new Set(['code','doelcode','landelijke doelcode','opleidingsdoelcode','cursusdoelcode','lesdoelcode','cursuscode','onderwerpcode','subonderwerpcode','themacode','criteriumcode','itemcode']);
const codePattern=/^(?:LaD|OD|CD|LD|PD|SO|O|C|T|K|W|CR|I)\d+(?:[.\-]\d+)*$/i;
const headingLabels=['titel','naam','cursustitel','cursusnaam','benaming','thema','onderwerp','subonderwerp','criterium','onderdeel','activiteit','werkvorm','oorspronkelijke benaming','landelijk doel','opleidingsdoel','cursusdoel','lesdoel','doel','omschrijving','oorspronkelijke tekst','doeltekst','prestatie','beschrijving'];
function headingText(value){
 const plain=value.replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/[*_`]/g,'').replace(/\s+/g,' ').trim();
 const named=plain.match(/^(?:leeruitkomst|kerndoel|eindterm|kerntaak|werkproces|doel)\s*\(([^)]+)\)$/i);
 if(named)return named[1].trim();
 const words=plain.split(' ');
 return (words.length>10?words.slice(0,10).join(' ')+'…':plain).replace(/[.:;]$/,'');
}
function recordCode(field){
 if(!field)return '';
 if(codePattern.test(field.rawLabel))return field.rawLabel;
 if(!codeLabels.has(field.label))return '';
 const value=field.value.trim().split(/\s+/)[0].replace(/[.,;:]$/,'');
 if(codePattern.test(value)||field.label==='cursuscode'&&/^[\p{L}\p{N}][\p{L}\p{N}._/-]{0,40}$/u.test(value))return value;
 return '';
}
function splitFields(line){
 // Only split a labelled record, not an ordinary paragraph with bold text.
 const matches=[...line.trim().matchAll(fieldToken)].filter(m=>m.index===0||/\s/.test(line.trim()[m.index-1]));
 const text=line.trim();
 if(!matches.length||matches[0].index!==0||/^\s*(?:>|[-*+]\s)/.test(line))return [line];
 // Do not mistake text inside inline code for a field.
 const ticks=[...text.matchAll(/`+/g)];
 const valid=matches.filter(m=>ticks.filter(t=>t.index<m.index).length%2===0);
 return valid.map((m,i)=>'**'+labelOf(m)+':** '+text.slice(m.index+m[0].length,valid[i+1]?.index??text.length).trim());
}
export function formatProductMarkdown(markdown,{headings=true}={}){
 const input=markdownToProse(markdown).split('\n'),lines=[];let fence=null;
 const blank=()=>{if(lines.length&&lines.at(-1)!=='')lines.push('');};
 // Each field starts a separate Markdown paragraph. A blank line is portable
 // to both the browser and the saved Markdown document.
 for(const line of input){
  const marks=line.match(/^\s*(`{3,}|~{3,})/);
  if(marks){if(!fence)fence=marks[1];else if(marks[1][0]===fence[0]&&marks[1].length>=fence.length)fence=null;lines.push(line);continue;}
  if(fence){lines.push(line);continue;}
  const pieces=splitFields(line);
  if(fieldLine(pieces[0])){
   blank();
   for(const piece of pieces){blank();lines.push(piece);}
  }else lines.push(line);
 }
 if(!headings)return lines.join('\n');
 // Organise each coded record under a content-derived heading, retaining the
 // original code field. Existing meaningful headings take precedence.
 const out=[];let explicitLevel=1,explicitTitle='',fenced=null,repeatLabel='',recordLevel=null;
 const space=()=>{if(out.length&&out.at(-1)!=='')out.push('');};
 const heading=/^\s*(#{1,6})\s+(.+?)\s*#*\s*$/;
 // For products without codes, recognise repeated named blocks such as
 // criteria, themes, activities and lesson parts under the same chapter.
 function repeatedLabel(start){
  const found=[];let exampleFence=null;
  for(let i=start;i<lines.length;i++){
   const line=lines[i],mark=line.match(/^\s*(`{3,}|~{3,})/);
   if(mark){if(!exampleFence)exampleFence=mark[1];else if(mark[1][0]===exampleFence[0]&&mark[1].length>=exampleFence.length)exampleFence=null;continue;}
   if(exampleFence)continue;
   if(heading.test(line))break;
   const field=fieldLine(line);if(!field)continue;
   if(recordCode(field))return '';
   if(headingLabels.includes(field.label)&&field.value)found.push(field.label);
  }
  return found.find(label=>found.filter(x=>x===label).length>1)||'';
 }
 repeatLabel=repeatedLabel(0);
 for(let i=0;i<lines.length;i++){
  const line=lines[i],marks=line.match(/^\s*(`{3,}|~{3,})/);
  if(marks){if(!fenced)fenced=marks[1];else if(marks[1][0]===fenced[0]&&marks[1].length>=fenced.length)fenced=null;out.push(line);continue;}
  if(fenced){out.push(line);continue;}
  const h=line.match(heading);
  if(h){explicitLevel=h[1].length;explicitTitle=h[2];recordLevel=null;repeatLabel=repeatedLabel(i+1);out.push(line);continue;}
  const field=fieldLine(line),code=recordCode(field);
  if(code){
   const fields=[field];
   for(let j=i+1;j<lines.length;j++){
    if(heading.test(lines[j])||/^\s*(?:`{3,}|~{3,})/.test(lines[j]))break;
    const next=fieldLine(lines[j]);if(recordCode(next))break;
    if(next)fields.push(next);
   }
   const named=headingLabels.map(label=>fields.find(f=>f.label===label)?.value).find(Boolean)||(codePattern.test(field.rawLabel)?field.value:'');
   const name=headingText(named||'');
   const title=name?code+' '+name:code;
   const previous=out.findLastIndex(x=>x.trim());
   const previousHeading=previous>=0?out[previous].match(heading):null;
   const generic=explicitTitle.toLowerCase()===code.toLowerCase()||/^(?:(?:landelijk|opleidings|cursus|les|persoonlijk)\s*)?doel\s*\d+(?:\.\d+)*$/i.test(explicitTitle);
   if(name&&generic&&previousHeading&&previousHeading[2]===explicitTitle){
    out[previous]=previousHeading[1]+' '+title;
    explicitTitle=title;
   }
   const already=explicitTitle.toLowerCase().split(/[^\p{L}\p{N}.\-]+/u).includes(code.toLowerCase())
    ||Boolean(name&&explicitTitle.toLowerCase()===name.toLowerCase());
   if(recordLevel===null)recordLevel=Math.min(6,explicitLevel+(already?0:1));
   if(!already){space();out.push('#'.repeat(recordLevel)+' '+title,'');}
  }else if(field&&field.label===repeatLabel){
   const title=headingText(field.value);
   if(title){space();out.push('#'.repeat(Math.min(6,explicitLevel+1))+' '+title,'');}
  }
  out.push(line);
 }
 return out.join('\n');
}
