import {onlineEligible,safeSourceUrl,onlineRecord,discoverySignature,hasDiscoveredContent,onlineContentAvailable,sourceTitleFromUrl} from './sources.js?v=27';
import {readOnlineSource,MODELS} from './gemini.js?v=27';
export const SEARCH_KEY_STORAGE='crcplnnr.search.key.v1';
export function readSearchKey(storage){try{return storage.getItem(SEARCH_KEY_STORAGE)||'';}catch{return '';}}
export function saveSearchKey(storage,key){const value=String(key||'').trim();if(/\s/.test(value))throw Error('De zoeksleutel bevat spaties.');if(value)storage.setItem(SEARCH_KEY_STORAGE,value);else storage.removeItem(SEARCH_KEY_STORAGE);return value;}
const trim=(v,n=250)=>String(v||'').trim().slice(0,n);
const normalize=t=>trim(t,1000).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const tokens=t=>normalize(t).split(/\s+/).filter(w=>w.length>=3&&!['het','een','van','voor','and','the','met','over','bij'].includes(w));
const overlap=(a,b)=>{const x=[...new Set(tokens(a))],y=new Set(tokens(b));return x.length?x.filter(w=>y.has(w)).length/x.length:0;};
export function searchQuery(source,context){
 // Keep the actual title first and add context, not entire project contents.
 return [trim(source.title,220),trim(context.sector,35),trim(context.opleiding,100),trim(context.opleidingstype,35),trim((context.producten?.length?context.producten.join(" "):context.product),120),trim(context.cursus,60),trim(source.note,100)].filter(Boolean).join(' ').slice(0,400);
}
const officialPortals=[
 {sector:'HBO',pattern:/landelijk|opleidingsprofiel|beroepsprofiel/i,title:'Opleidingsprofielen (Vereniging Hogescholen)',url:'https://www.vereniginghogescholen.nl/profielenbank'},
 {sector:'MBO',pattern:/kwalificatie|kerntaak|werkproces|landelijk/i,title:'Register kwalificatiestructuur (SBB)',url:'https://kwalificatie-mijn.s-bb.nl/kwalificaties'},
 {sector:'PO',pattern:/kerndoel|landelijk|leergebied/i,title:'Kerndoelen en examenprogramma’s (SLO)',url:'https://www.slo.nl/thema/meer/actualisatie-kerndoelen-examenprogramma/'},
 {sector:'VO',pattern:/kerndoel|eindterm|examenprogramma|landelijk/i,title:'Kerndoelen en examenprogramma’s (SLO)',url:'https://www.slo.nl/thema/meer/actualisatie-kerndoelen-examenprogramma/'}
];
async function json(fetcher,url,opts){const r=await fetcher(url,opts);if(!r.ok)throw Error('Zoekdienst HTTP '+r.status);return r.json();}
const common=signal=>({credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal});
async function webCandidates({source,context,searchKey,signal,fetcher}){
 const query=searchQuery(source,context);
 const data=await json(fetcher,'https://api.tavily.com/search',{...common(signal),method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+searchKey},body:JSON.stringify({query,search_depth:'basic',max_results:6,include_answer:false,include_raw_content:false})});
 return (data.results||[]).filter(r=>r.score>=0.35||overlap(source.title,r.title)>=0.65).map(r=>({title:trim(r.title,400),url:r.url,description:trim(r.content,1500),provider:'webzoekdienst'}));
}
async function groundedCandidates({source,context,key,model,signal,fetcher}){
 const data=await json(fetcher,'https://generativelanguage.googleapis.com/v1beta/interactions',{...common(signal),method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key,'Api-Revision':'2026-05-20'},body:JSON.stringify({model,input:'Zoek online naar het officiële document of passende publicatie bij deze zoekvraag. Geef de werkelijke documenttitel en directe link. Zoek naar de oorspronkelijke inhoud, niet naar een voorbeeld. Zoekvraag: '+searchQuery(source,context),tools:[{type:'google_search'}],store:false})});
 if(data.status!=='completed')throw Error('Zoekopdracht niet voltooid');
 const annotations=(data.steps||[]).filter(s=>s.type==='model_output').flatMap(s=>s.content||[]).filter(c=>c.type==='text').flatMap(c=>c.annotations||[]);
 return annotations.filter(a=>a.type==='url_citation'&&onlineEligible(a.url)).map(a=>({title:trim(a.title||a.url,400),url:a.url,provider:'Online zoekdienst',description:''}));
}
async function bibliographicCandidates({source,context,signal,fetcher}){
 // Crossref searches deposited scholarly metadata; no key is required.
 const url=new URL('https://api.crossref.org/works');
 url.searchParams.set('query.title',trim(source.title,220));url.searchParams.set('rows','5');url.searchParams.set('select','title,URL,DOI,author,published,publisher');
 const data=await json(fetcher,url.href,common(signal));
 return (data.message?.items||[]).filter(r=>overlap(source.title,r.title?.[0])>=0.7).map(r=>({title:trim(r.title[0],400),url:r.URL||'https://doi.org/'+r.DOI,provider:'Crossref',description:[r.author?.map(a=>[a.given,a.family].filter(Boolean).join(' ')).join(', '),r.published?.['date-parts']?.[0]?.[0],r.publisher].filter(Boolean).join('; ')}));
}
function candidateList(candidates,source,context){
 const seen=new Set();
 return candidates.filter(c=>c.title&&onlineEligible(c.url)).map(c=>({...c,url:safeSourceUrl(c.url),match:normalize(c.title)===normalize(source.title)?'title-match':'related',rank:overlap(source.title,c.title)*3+overlap(context.opleiding,c.title+' '+c.description)*2+overlap(context.opleidingstype,c.title+' '+c.description)})).sort((a,b)=>b.rank-a.rank).filter(c=>{if(seen.has(c.url))return false;seen.add(c.url);return true;});
}
// Search results are pointers only. They are never represented as read documents.
// Retrieve each actual URL and only save notes backed by retrieval confirmation.
export async function discoverSource({source,context,key,model,searchKey='',signal,fetcher=globalThis.fetch,reader=readOnlineSource,onProgress,initialCandidates=[]}){
 const query=searchQuery(source,context),base={signature:discoverySignature(source),query,context,checkedAt:new Date().toISOString(),documents:[],status:'no-match',message:''};
 if(!source.title?.trim())return {...base,message:'Vul een brontitel in.'};
 let candidates=[...initialCandidates],errors=[],completed=false;
 if(!candidates.length&&searchKey){try{candidates.push(...await webCandidates({source,context,searchKey,signal,fetcher}));completed=true;}catch(e){if(e.name==='AbortError')throw e;errors.push('Algemene zoekdienst niet bereikbaar of sleutel ongeldig.');}}
 if(!candidates.length&&key&&MODELS.some(m=>m.id===model)){try{candidates.push(...await groundedCandidates({source,context,key,model,signal,fetcher}));completed=true;}catch(e){if(e.name==='AbortError')throw e;errors.push('Online zoekdienst: '+e.message);}}
 // Public metadata and authoritative sector portals remain available without a search key.
 if(!candidates.length){try{candidates.push(...await bibliographicCandidates({source,context,signal,fetcher}));completed=true;}catch(e){if(e.name==='AbortError')throw e;errors.push('Open publicatiezoekdienst niet bereikbaar.');}}
 const portals=officialPortals.filter(p=>p.sector===context.sector&&p.pattern.test(source.title+' '+context.product+' '+(context.producten||[]).join(' '))).map(p=>({...p,provider:'officiële sectorportal',description:''}));
 candidates.push(...portals);
 const list=candidateList(candidates,source,context).filter(c=>c.url!==safeSourceUrl(source.url)).slice(0,3),seen=new Set(list.map(c=>c.url));
 for(const c of list){
  if(signal?.aborted)throw new DOMException('Gestopt','AbortError');
  let retrieved;
  try{retrieved=await reader({key,model,url:c.url,context:{...context,gezochteTitel:source.title,broncontext:source.note||''},signal,fetcher});}catch(e){if(e.name==='AbortError')throw e;retrieved={status:'failed'};}
  const notes=retrieved.status==='read'&&!/^GEEN_RELEVANTE_INHOUD\s*[.!]?$/i.test(trim(retrieved.notes))?trim(retrieved.notes,100000):'';
  // Index pages may point to a relevant document. Only follow explicitly
  // returned links, at most two, and require a second confirmed read.
  if(c.provider==='officiële sectorportal'&&notes&&list.length<5){
   const links=notes.split(/Documentlinks/i).at(-1);
   if(links!==notes)for(const m of links.matchAll(/https?:\/\/[^\s<>"\])]+/g)){
    const u=safeSourceUrl(m[0].replace(/[.,;:!?]+$/,''));if(!onlineEligible(u)||seen.has(u)||list.length>=5)continue;
    if(new URL(u).hostname.replace(/^www\./,'')!==new URL(c.url).hostname.replace(/^www\./,'')&&!/\.pdf(?:$|[?#])/i.test(u))continue;
    seen.add(u);list.push({url:u,title:(new URL(u).pathname.split('/').filter(Boolean).at(-1)||'Document').replace(/[-_]+/g,' '),match:'related',provider:'documentlink uit sectorportal',description:''});
   }
  }
  base.documents.push({title:c.title,url:c.url,retrievedUrl:retrieved.retrievedUrl||c.url,provider:c.provider,match:c.match,status:notes?'read':(retrieved.status||'failed'),notes,detail:retrieved.detail||'',metadata:c.provider==='Crossref'?c.description:'',checkedAt:retrieved.checkedAt||base.checkedAt,truncated:!!retrieved.truncated||String(retrieved.notes||'').length>100000});
  if(base.documents.some(d=>d.notes))onProgress?.({...base,documents:[...base.documents],status:'found'});
 }
 const found=base.documents.some(d=>d.notes);
 const message=[...errors,!found?'Geen inhoud bevestigd; gebruik een link, bestand of eigen tekst.':''].filter(Boolean).join(' ');
 return {...base,status:found?'found':completed||list.length?'no-match':'failed',message};
}
export async function retrieveSource({source,context,key,model,searchKey,signal,fetcher=globalThis.fetch,reader=readOnlineSource,discover=discoverSource,force=false,onOnline,onDiscovery}){
 let online=onlineRecord(source);let discovery=null;
 if(onlineEligible(source.url)&&(force||online?.status!=='read')){
  try{online=await reader({key,model,url:source.url,context:{...context,gezochteTitel:source.title,broncontext:source.note||''},signal,fetcher});}
  catch(e){if(e.name==='AbortError')throw e;online={url:safeSourceUrl(source.url),status:'failed',notes:'',detail:e.message||'Online inlezen mislukt.',checkedAt:new Date().toISOString()};}
  onOnline?.(online);
 }
 const notes=online?.status==='read'?online.notes||'':'',links=notes.split(/Documentlinks/i).at(-1);
 const initialCandidates=links!==notes?[...new Set([...links.matchAll(/https?:\/\/[^\s<>"\])]+/g)].map(m=>safeSourceUrl(m[0].replace(/[.,;:!?]+$/,''))).filter(u=>onlineEligible(u)&&u!==safeSourceUrl(source.url)))].slice(0,4).map(url=>({url,title:sourceTitleFromUrl(url),provider:'Documentlink uit opgehaalde bron',description:''})):[];
 if(!source.content?.trim()&&(online?.status!=='read'||/^GEEN_RELEVANTE_INHOUD\s*[.!]?$/i.test(trim(online.notes))||initialCandidates.length)&&(force||!hasDiscoveredContent(source)))discovery=await discover({source,context,key,model,searchKey,signal,fetcher,reader,onProgress:onDiscovery,initialCandidates});
 return {online,discovery};
}
