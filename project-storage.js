// IndexedDB stores an independent project snapshot when browser string storage
// reaches its quota. API keys are deliberately not included.
const DB='crcplnnr-projects',STORE='snapshots',KEY='current';
let connection;
function database(indexedDB=globalThis.indexedDB){
 if(!indexedDB)return Promise.reject(Error('Uitgebreide browseropslag niet beschikbaar.'));
 return connection??=new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB,1);
  request.onupgradeneeded=()=>request.result.createObjectStore(STORE);
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(Error('Browseropslag is geblokkeerd.'));
 });
}
export async function readProjectBackup(){
 const db=await database();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,'readonly'),request=tx.objectStore(STORE).get(KEY);
  request.onsuccess=()=>resolve(request.result||null);
  request.onerror=()=>reject(request.error);
 });
}
export async function writeProjectBackup(snapshot){
 const db=await database();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,'readwrite');
  tx.oncomplete=()=>resolve(true);tx.onabort=tx.onerror=()=>reject(tx.error||Error('Opslaan niet gelukt.'));
  tx.objectStore(STORE).put(snapshot,KEY);
 });
}
export function newestSnapshot(local,backup){
 const valid=x=>x&&Array.isArray(x.projects);
 if(!valid(backup))return local;
 if(!valid(local)||Number(backup.savedAt||0)>Number(local.savedAt||0))return backup;
 return local;
}
