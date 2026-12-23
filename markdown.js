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
 const sentence=value=>/[.!?;:]$/.test(value)?value:value+'.';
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
    return '**'+label+':** '+sentence(value||'Niet ingevuld');
   });
   out.push(pieces.join(' '),'');
  }
 }
 return out.join('\n');
}
