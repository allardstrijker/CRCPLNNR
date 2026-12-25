// Display-only hierarchy: preserve submitted periods, never duplicate a course
// spanning several quarters, and never infer quarters from a semester.
const clean=value=>String(value??'').trim();
const compare=(a,b)=>a.localeCompare(b,'nl',{numeric:true,sensitivity:'base'});
export function yearGroup(value){
 const raw=clean(value),m=raw.match(/^(?:(?:leerjaar|jaar|j)\s*)?([1-9]\d*)$/i);
 if(m)return {key:'year:'+Number(m[1]),label:'Leerjaar '+Number(m[1]),order:Number(m[1])};
 return raw?{key:'year-text:'+raw.toLowerCase(),label:raw,order:1000}:{key:'year:unknown',label:'Leerjaar niet ingevuld',order:Infinity};
}
export function periodGroup(value){
 const raw=clean(value);
 if(!raw)return {key:'period:unknown',label:'Periode niet ingevuld',order:Infinity};
 const quarter=raw.match(/^(?:(?:kwartiel|kwartaal|quarter|q|k)\s*)?([1-4])$/i);
 if(quarter)return {key:'quarter:'+quarter[1],label:'Kwartiel '+quarter[1],order:Number(quarter[1])*10};
 const semester=raw.match(/^(?:semester|sem|s)\s*([12])$/i);
 if(semester)return {key:'semester:'+semester[1],label:'Semester '+semester[1],order:Number(semester[1])===1?25:45};
 const compact=raw.match(/^(?:(?:kwartiel(?:en)?|kwartal(?:en)?|kwartaal|q|k)\s*)([1-4])\s*([-–—/&,]|tot(?: en met)?|t\/m|en)\s*(?:(?:kwartiel|kwartaal|q|k)\s*)?([1-4])$/i);
 if(compact){
  const range=/^(?:[-–—]|tot(?: en met)?|t\/m)$/i.test(compact[2]),separator=range?' t/m ':compact[2]==='/'?' / ':' en ';
  return {key:'quarter-span:'+compact[1]+':'+separator+':'+compact[3],label:'Kwartiel '+compact[1]+separator+compact[3],order:Number(compact[1])*10+1};
 }
 return {key:'period-text:'+raw.toLowerCase(),label:raw,order:1000};
}
export function groupCourses(rows){
 const years=new Map();
 for(const row of rows||[]){
  const year=yearGroup(row.year),period=periodGroup(row.period);
  if(!years.has(year.key))years.set(year.key,{...year,periods:new Map()});
  const group=years.get(year.key);
  if(!group.periods.has(period.key))group.periods.set(period.key,{...period,courses:[]});
  group.periods.get(period.key).courses.push(row);
 }
 const sort=(a,b)=>a.order-b.order||compare(a.label,b.label);
 return [...years.values()].sort(sort).map(y=>({...y,periods:[...y.periods.values()].sort(sort).map(p=>({...p,courses:[...p.courses].sort((a,b)=>compare(clean(a.code||a.name),clean(b.code||b.name))) }))}));
}

// Parse heading structure without interpreting fenced code as headings.
// Every body line is retained, including references and explanatory sections.
export function markdownTree(value){
 const root={title:'',level:0,body:[],children:[]},stack=[root];let fence=null;
 for(const line of String(value||'').replace(/\r\n?/g,'\n').split('\n')){
  const marks=line.match(/^\s*(`{3,}|~{3,})/);
  if(marks){
   if(!fence)fence=marks[1];
   else if(marks[1][0]===fence[0]&&marks[1].length>=fence.length)fence=null;
   stack.at(-1).body.push(line);continue;
  }
  const heading=!fence&&line.match(/^\s*(#{1,6})\s+(.+?)\s*#*\s*$/);
  if(!heading){stack.at(-1).body.push(line);continue;}
  const node={title:heading[2].trim(),level:heading[1].length,body:[],children:[]};
  while(stack.length>1&&stack.at(-1).level>=node.level)stack.pop();
  stack.at(-1).children.push(node);stack.push(node);
 }
 return root;
}
const plain=value=>clean(value).replace(/\*\*/g,'').replace(/__/g,'');
const courseHeading=title=>plain(title).match(/^(?:(?:cursus|module|thema|vak)\s+)?(C[1-9]\d*)\s*(?:[.·:\-–—]\s*|\s+)(.+)$/i);
function headingContext(title,context){
 const t=plain(title);
 const year=t.match(/^(?:leerjaar|jaar)\s+([1-9]\d*)$/i);
 if(year)return {year:year[1],period:''};
 if(/^(?:kwartiel(?:en)?|kwartaal|semester|q|k|s)\s*\d/i.test(t)&&periodGroup(t).order<1000)return {...context,period:t};
 return null;
}
function fieldValue(node,names){
 for(const line of node.body){
  const text=line.replace(/\*\*/g,'').replace(/__/g,'').trim().replace(/^[-*]\s+/,'');
  const match=text.match(/^([^:]+):\s*(.+)$/);
  if(match&&names.includes(match[1].trim().toLowerCase())){
   const value=match[2].replace(/\s+\b(?:leerjaar|periode|kwartiel|semester|omvang|ec|toetsmoment):\s+.*$/i,'').trim();
   if(value&&!/^(?:niet ingevuld|onbekend|n\.v\.t\.|nvt|—|-)\.?$/i.test(value))return value.replace(/[.;]$/,'');
  }
 }
 return '';
}
function flattenCourseNode(node,context,registered){
 const m=courseHeading(node.title);
 if(m){
  const code=m[1].toUpperCase(),existing=registered.find(c=>c.code===code);
  const year=fieldValue(node,['leerjaar','jaar'])||context.year||existing?.year||'';
  const period=fieldValue(node,['periode','kwartiel','kwartaal','semester']);
  // A named field such as "Semester: 1" must not become a quarter.
  let effective=period;
  if(period&&/^[1-4]$/.test(period)){
   const str=node.body.find(line=>/^(?:\*\*)?semester(?:\*\*)?:/i.test(line.trim()));
   if(str)effective='Semester '+period;
  }
  return [{code,name:m[2],year,period:effective||context.period||existing?.period||'',node}];
 }
 const next=headingContext(node.title,context);
 if(!next||node.body.some(line=>line.trim())||!node.children.length)return null;
 const children=node.children.map(child=>flattenCourseNode(child,next,registered));
 return children.every(Boolean)?children.flat():null;
}
// Course blocks at each document level are grouped together. Other chapters
// retain their place and their original content.
export function resultSections(node,registered=[],context={}){
 const result=[];let courses=[];
 const flush=()=>{if(courses.length){result.push({type:'courses',groups:groupCourses(courses)});courses=[];}};
 for(const child of node.children){
  const rows=flattenCourseNode(child,context,registered);
  if(rows){courses.push(...rows);continue;}
  flush();const next=headingContext(child.title,context)||context;
  result.push({type:'section',title:child.title,body:child.body.join('\n'),children:resultSections(child,registered,next)});
 }
 flush();return result;
}
