// Nominal full-time study load and duration for Dutch higher education.
// Master programmes vary; always keep the actual total credits editable.
export const programmeSource='https://www.rijksoverheid.nl/themas/onderwijs/hoger-onderwijs/vraag-en-antwoord/schooltijden-en-onderwijstijd/hoeveel-lesuren-heb-ik-in-het-hoger-onderwijs';
const definitions={
 hbo:[{type:'ad',label:'Associate degree (AD)',credits:120},{type:'bachelor',label:'Bachelor',credits:240},{type:'master',label:'Master',credits:null}],
 wo:[{type:'bachelor',label:'Bachelor',credits:180},{type:'master',label:'Master',credits:null}]
};
export const programmeOptions=sector=>Object.hasOwn(definitions,sector)?definitions[sector]:[];
export const requiresProgramme=sector=>programmeOptions(sector).length>0;
export function programmeDetails(sector,programme){
 const option=programmeOptions(sector).find(o=>o.type===programme?.type);
 if(!option)return null;
 const credits=option.credits??Number(programme.credits);
 if(!Number.isFinite(credits)||credits<60||!Number.isInteger(credits))return null;
 return {type:option.type,label:option.label,credits,nominalYears:credits/60,studyHours:credits*28};
}
export function programmeYears(value){
 const years=Math.round(value*100)/100;
 return (Math.abs(years-value)>0.00001?'circa ':'')+years.toLocaleString('nl-NL')+' jaar';
}
export const programmeSummary=details=>details.label+' · '+details.credits+' EC · '+programmeYears(details.nominalYears);
