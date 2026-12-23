// Source status is based on actual retrieval metadata, never a model's claim.
export function safeSourceUrl(value){
 try{const u=new URL(String(value||'').trim());return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}
}
export function onlineEligible(value){
 const url=safeSourceUrl(value);if(!url)return false;
 const u=new URL(url),host=u.hostname.toLowerCase();
 return host.includes('.')&&!/^\d+\.\d+\.\d+\.\d+$/.test(host)&&!/(^|\.)(localhost|local|internal|test|invalid)$/.test(host)&&!host.startsWith('[');
}
export function onlineRecord(source){
 const r=source.online;
 return r&&safeSourceUrl(source.url)&&r.url===safeSourceUrl(source.url)&&['read','failed','unconfirmed','paywall','unsafe'].includes(r.status)&&(r.status!=='read'||typeof r.notes==='string'&&r.notes.trim())?r:null;
}
export function sourceStatus(source){
 if(source.kind==='Product')return 'Product uit dit project · inhoud beschikbaar';
 const content=typeof source.content==='string'&&source.content.trim()?'Aangeleverde tekst beschikbaar':'Geen aangeleverde tekst';
 const discovery=discoveryRecord(source);
 const searchStatus=discovery?(hasDiscoveredContent(source)?'Online zoekbronnen opgehaald · inhoud opgeslagen':discovery.status==='failed'?'Online zoeken niet gelukt':'Geen passende inhoud opgehaald')+(discovery.lastAttempt?' · eerdere zoekinhoud behouden':''):'Online zoeken mogelijk';
 if(!source.url)return content+(source.content?.trim()?'':' · '+(source.autoRead===false&&!discovery?'Automatisch zoeken uitgeschakeld':searchStatus));
 if(!onlineEligible(source.url))return 'URL niet geschikt voor automatisch inlezen · '+content+(!source.content?.trim()?' · '+searchStatus:'');
 const r=onlineRecord(source);
 const status={read:!onlineContentAvailable(source)?'Online opgehaald · geen toepasselijke inhoud':r?.method==='direct'?'Online opgehaald · brontekst beschikbaar':'Online opgehaald · bronnotities beschikbaar',failed:'Online niet opgehaald',unconfirmed:'Online inlezen niet bevestigd',paywall:'Online niet opgehaald · betaalmuur',unsafe:'Online niet opgehaald · geblokkeerde URL'}[r?.status]||'Online nog niet ingelezen';
 return status+(r?.status==='read'&&!source.content?.trim()?'':' · '+content)+(r?.truncated?' · tekst begrensd':'')+(r?.lastAttempt?' · laatste nieuwe poging niet gelukt; opgeslagen inhoud behouden':'')+(discovery?' · '+searchStatus:'');
}
export function needsOnlineRead(source){return onlineEligible(source.url)&&source.autoRead!==false&&!['read','paywall','unsafe'].includes(onlineRecord(source)?.status);}
export function retrievalResult(url,candidate){
 const normalized=safeSourceUrl(url);
 const meta=candidate?.urlContextMetadata?.urlMetadata||candidate?.url_context_metadata?.url_metadata||[];
 const entry=Array.isArray(meta)?meta.find(m=>safeSourceUrl(m.retrievedUrl||m.retrieved_url)===normalized):null;
 const status=entry?.urlRetrievalStatus||entry?.url_retrieval_status||'';
 const notes=candidate?.content?.parts?.filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('\n').trim()||'';
 if(status==='URL_RETRIEVAL_STATUS_SUCCESS'&&notes&&candidate.finishReason==='STOP')return {url:normalized,status:'read',method:'url-context',notes:notes.slice(0,100000),truncated:notes.length>100000,checkedAt:new Date().toISOString()};
 const mapped={URL_RETRIEVAL_STATUS_ERROR:'failed',URL_RETRIEVAL_STATUS_PAYWALL:'paywall',URL_RETRIEVAL_STATUS_UNSAFE:'unsafe'}[status]||'unconfirmed';
 return {url:normalized,status:mapped,notes:'',checkedAt:new Date().toISOString()};
}

// Current Interactions API includes the actual retrieval result separately
// from generated notes. Require a completed request and the matching URL.
export function interactionRetrievalResult(url,interaction){
 const normalized=safeSourceUrl(url),steps=Array.isArray(interaction?.steps)?interaction.steps:[];
 const calls=steps.filter(s=>s.type==='url_context_call'&&s.arguments?.urls?.some(u=>safeSourceUrl(u)===normalized));
 let match=null;
 for(const step of steps.filter(s=>s.type==='url_context_result')){
  const result=Array.isArray(step.result)?step.result:[];
  match=result.find(r=>safeSourceUrl(r.url||r.retrieved_url)===normalized);
  // Accept an explicit redirect only when it is tied to a single URL call.
  if(!match&&result.length===1&&calls.some(c=>c.id===step.call_id&&c.arguments.urls.length===1)&&onlineEligible(result[0].url||result[0].retrieved_url))match=result[0];
  if(match)break;
 }
 const status=match?.status;
 const notes=steps.filter(s=>s.type==='model_output').flatMap(s=>s.content||[]).filter(c=>c.type==='text'&&typeof c.text==='string').map(c=>c.text).join('\n\n').trim();
 if(interaction?.status==='completed'&&status==='success'&&notes)return {url:normalized,retrievedUrl:safeSourceUrl(match.url||match.retrieved_url),status:'read',method:'url-context',notes:notes.slice(0,100000),truncated:notes.length>100000,checkedAt:new Date().toISOString()};
 return {url:normalized,status:{error:'failed',paywall:'paywall',unsafe:'unsafe'}[status]||'unconfirmed',notes:'',checkedAt:new Date().toISOString()};
}
export function sourceTitleFromUrl(url){
 try{const u=new URL(url),name=decodeURIComponent(u.pathname.split('/').filter(Boolean).at(-1)||'').replace(/\.[a-z0-9]{1,6}$/i,'').replace(/[-_]+/g,' ').trim();return name||u.hostname;}
 catch{return 'Online bron';}
}

// Search provenance is separate from the original supplied URL and text.
// The signature prevents an old discovery being attached to a changed source.
export function discoverySignature(source){
 return JSON.stringify([String(source.title||'').trim(),String(source.note||'').trim(),String(source.url||'').trim()]);
}
export function discoveryRecord(source){
 const r=source.discovery;
 if(!r||r.signature!==discoverySignature(source)||!['found','no-match','failed'].includes(r.status)||!Array.isArray(r.documents))return null;
 const documents=r.documents.filter(d=>d&&typeof d.title==='string'&&onlineEligible(d.url)&&typeof d.notes==='string').map(d=>({...d,notes:d.status==='read'?d.notes:''}));
 return {...r,documents,status:r.status==='found'&&!documents.some(d=>d.notes.trim())?'no-match':r.status};
}
export function hasDiscoveredContent(source){return discoveryRecord(source)?.documents.some(d=>d.status==='read'&&d.notes.trim())===true;}
export function onlineContentAvailable(source){const r=onlineRecord(source);return r?.status==='read'&&!/^GEEN_RELEVANTE_INHOUD\s*[.!]?$/i.test(r.notes.trim());}
export function needsSourceSearch(source){
 return source.kind!=='Product'&&source.autoRead!==false&&Boolean(source.title?.trim())&&!source.content?.trim()&&!onlineContentAvailable(source)&&!discoveryRecord(source)&&(!onlineEligible(source.url)||Boolean(onlineRecord(source)));
}
export function needsSourceRetrieval(source){
 return source.autoRead!==false&&!hasDiscoveredContent(source)&&((needsOnlineRead(source)&&!onlineRecord(source))||needsSourceSearch(source));
}
