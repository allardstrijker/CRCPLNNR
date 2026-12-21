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
 if(!source.url)return content+(typeof source.content==='string'&&source.content.trim()?'':' · alleen titel');
 if(!onlineEligible(source.url))return 'URL niet geschikt voor automatisch inlezen · '+content;
 const r=onlineRecord(source);
 const status={read:'Online opgehaald · bronnotities beschikbaar',failed:'Online niet opgehaald',unconfirmed:'Online inlezen niet bevestigd',paywall:'Online niet opgehaald · betaalmuur',unsafe:'Online niet opgehaald · geblokkeerde URL'}[r?.status]||'Online nog niet ingelezen';
 return status+' · '+content;
}
export function needsOnlineRead(source){return onlineEligible(source.url)&&source.autoRead!==false&&onlineRecord(source)?.status!=='read';}
export function retrievalResult(url,candidate){
 const normalized=safeSourceUrl(url);
 const meta=candidate?.urlContextMetadata?.urlMetadata||candidate?.url_context_metadata?.url_metadata||[];
 const entry=Array.isArray(meta)?meta.find(m=>safeSourceUrl(m.retrievedUrl||m.retrieved_url)===normalized):null;
 const status=entry?.urlRetrievalStatus||entry?.url_retrieval_status||'';
 const notes=candidate?.content?.parts?.filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('\n').trim()||'';
 if(status==='URL_RETRIEVAL_STATUS_SUCCESS'&&notes&&candidate.finishReason==='STOP')return {url:normalized,status:'read',notes:notes.slice(0,32000),checkedAt:new Date().toISOString()};
 const mapped={URL_RETRIEVAL_STATUS_ERROR:'failed',URL_RETRIEVAL_STATUS_PAYWALL:'paywall',URL_RETRIEVAL_STATUS_UNSAFE:'unsafe'}[status]||'unconfirmed';
 return {url:normalized,status:mapped,notes:'',checkedAt:new Date().toISOString()};
}
