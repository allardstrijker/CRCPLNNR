export const sectors = {
  po:{name:'PO',full:'Primair onderwijs',label:'Leergebied',example:'Bijv. Rekenen en wiskunde',programme:'Leergebied',course:'Thema'},
  vo:{name:'VO',full:'Voortgezet onderwijs',label:'Vakgebied',example:'Bijv. Geschiedenis',programme:'Vakgebied',course:'Module'},
  mbo:{name:'MBO',full:'Middelbaar beroepsonderwijs',label:'Opleiding',example:'Bijv. Verpleegkunde',programme:'Opleiding',course:'Module'},
  hbo:{name:'HBO',full:'Hoger beroepsonderwijs',label:'Opleiding',example:'Bijv. Facility Management',programme:'Opleiding',course:'Cursus'},
  wo:{name:'WO',full:'Wetenschappelijk onderwijs',label:'Opleiding',example:'Bijv. Psychologie',programme:'Opleiding',course:'Vak'}
};
export const phases = [
  {id:'start',name:'Start',description:'Projectgegevens en voorbereiding.'},
  {id:'supra',name:'Internationaal',description:'Selecteer toepasselijke internationale kaders.'},
  {id:'landelijk',name:'Landelijk',description:'Verzamel en analyseer landelijke kaders, het landelijke profiel en de doelen.'},
  {id:'instelling',name:'Instelling',description:'Vertaal instellingskaders naar visie en beleid.'},
  {id:'opleiding',name:'Opleiding',description:'Ontwerp doelen, leerlijnen en het programma.'},
  {id:'cursus',name:'Cursus',description:'Ontwerp doelen, inhoud, toetsing en onderwijs.'},
  {id:'les',name:'Les',description:'Werk lessen, doelen en leeractiviteiten uit.'},
  {id:'werkvorm',name:'Werkvorm',description:'Kies en werk een doelgerichte werkvorm uit.'},
  {id:'nano',name:'Leerroute',description:'Ontwerp een individuele leerroute.'},
  {id:'kwaliteit',name:'Kwaliteit',description:'Controleer samenhang, dekking en kwaliteit.'}
];
const p=(id,name,requirements,prompt,sectorNames={})=>({id,name,requirements,prompt,sectorNames});
export const catalog = {
  supra:[p('internationale-kaders','Internationale kaders',['Relevante bronnen'],'P02'),p('kaderanalyse','Kaderanalyse',['Geselecteerde kaders','Ontwerpvraag'],'P03')],
  landelijk:[p('landelijke-kaders','Landelijke kaders',['Relevante landelijke bronnen'],'P03'),p('landelijk-opleidingsprofiel','Landelijk opleidingsprofiel',['Officieel landelijk profiel'],'P04',{po:'Landelijk leergebiedkader',vo:'Landelijk vakgebiedkader',mbo:'Kwalificatiedossier',wo:'Landelijk opleidingsprofiel'}),p('landelijke-doelen','Landelijke doelen',['Officiële doeltekst en bron','Landelijk opleidingsprofiel indien beschikbaar'],'P04',{po:'Kerndoelen',vo:'Kerndoelen en eindtermen',mbo:'Kwalificatievereisten'}),p('vakanalyse','Vak of beroepsanalyse',['Landelijke doelen','Vak of beroepscontext'],'P05')],
  instelling:[p('kadersamenhang','Kadersamenhang',['Landelijke kaders','Instellingsdocumenten'],'P03'),p('visie','Visie instelling',['Kernwaarden','Doelgroep','Toekomstbeeld'],'P06'),p('missie','Missie instelling',['Organisatiedoel','Doelgroep'],'P06'),p('strategie','Strategie',['Visie en missie','Looptijd en middelen'],'P06'),p('themas','Strategische thema’s',['Beleidsdocumenten','Visie en missie'],'P07'),p('onderwijsbeleid','Onderwijsbeleid',['Onderwijsvisie','Toetsbeleid','Lokale afspraken'],'P08')],
  opleiding:[p('visie-opleiding','Visie opleiding',['Visie instelling indien beschikbaar','Strategische thema’s indien beschikbaar','Landelijk opleidingsprofiel indien beschikbaar','Toekomstbeeld opleiding'],'P06',{po:'Visie leergebied',vo:'Visie vakgebied'}),p('missie-opleiding','Missie opleiding',['Missie instelling indien beschikbaar','Landelijk opleidingsprofiel indien beschikbaar','Opleidingsopdracht'],'P06',{po:'Missie leergebied',vo:'Missie vakgebied'}),p('profiel','Opleidingsprofiel',['Landelijke doelen','Strategische thema’s','Landelijk opleidingsprofiel indien beschikbaar','Visie opleiding indien beschikbaar','Missie opleiding indien beschikbaar'],'P06',{po:'Leergebiedprofiel',vo:'Vakprofiel'}),p('opleidingsplan','Opleidingsplan',['Landelijk opleidingsprofiel','Opleidingsprofiel indien beschikbaar','Landelijke doelen indien beschikbaar','Visie en missie instelling indien beschikbaar','Visie opleiding indien beschikbaar','Missie opleiding indien beschikbaar','Strategische thema’s'],'P10',{po:'Leergebiedplan',vo:'Vakwerkplan'}),p('cursusverdeling','Cursusprogramma',['Opleidingsplan','Strategische thema’s','Interdisciplinaire onderdelen'],'P12',{po:'Themaprogramma',vo:'Moduleprogramma',mbo:'Moduleprogramma',wo:'Vakprogramma'}),p('leerlijnen','Leerlijnen',['Opleidingsdoelen','Leerjaren','Beginsituatie'],'P11'),p('programma','Opleidingsprogramma',['Opleidingsplan','Cursusprogramma','Visie opleiding indien beschikbaar','Missie opleiding indien beschikbaar'],'P12',{po:'Jaarprogramma',vo:'Jaarprogramma'}),p('toetsprogramma','Toetsprogramma',['Opleidingsdoelen','Toetsbeleid','Programma','Cursusprogramma indien beschikbaar'],'P14',{mbo:'Examenplan'}),p('dekking-landelijk','Dekkingsmatrix',['Landelijke doelen','Opleidingsdoelen indien beschikbaar','Programma indien beschikbaar','Bestaande ontwerpstructuur'],'P29'),p('ontwikkelopdracht','Cursusontwikkelopdrachten',['Opleidingsdoelen'],'P13',{po:'Themaontwikkelopdrachten',vo:'Moduleontwikkelopdrachten',mbo:'Moduleontwikkelopdrachten',wo:'Vakontwikkelopdrachten'}),p('regeling','OER',['Bestaande regeling','Lokale regels'],'P15',{po:'Schoolafspraken',vo:'Examenafspraken'}),p('dossier','Opleidingsdocument',['Beschikbare producten'],'P16',{po:'Leergebieddocument',vo:'Vakdocument'})],
  cursus:[p('cursusbeschrijving','Cursusbeschrijving',['Opleidingsdoelen','Cursusnaam','Leerjaar','Omvang'],'P13',{po:'Themabeschrijving',vo:'Modulebeschrijving',mbo:'Modulebeschrijving',wo:'Vakbeschrijving'}),p('cursusdoelen','Cursusdoelen',['Opleidingsdoelen','Cursusnaam','Leerjaar','Bestaande cursusdoelen'],'P17',{po:'Themadoelen',vo:'Moduledoelen',mbo:'Moduledoelen',wo:'Vakdoelen'}),p('kva','KVA',['Cursusdoelen','Vakinhoud en bronnen'],'P18'),p('toetsvorm','Toetsvorm',['Cursusdoelen','Toetscontext'],'P19'),p('toetsplan','Toetsplan',['Cursusdoelen','Toetsvorm','Toetsbeleid','Afnamecontext'],'P20'),p('toetsmatrijs','Toetsmatrijs',['Cursusdoelen','Toetsvorm','Niveau en weging'],'P21'),p('beoordeling','Beoordelingsinstrument',['Toetsmatrijs','Bewijs en criteria'],'P22'),p('toets','Toets',['Toetsmatrijs','Leerstof','Toetsduur'],'P23'),p('herkansing','Herkansing',['Toets','Toetsmatrijs','Herkansingsafspraken'],'P24'),p('toetsdossier','Toetsdossier',['Toetsplan','Toetsinstrumenten','Uitvoeringsafspraken'],'P20'),p('cursusprogramma','Cursusplanning',['Cursusdoelen','KVA','Omvang en planning','Toetsplan indien beschikbaar'],'P26',{po:'Themaplanning',vo:'Moduleplanning',mbo:'Moduleplanning',wo:'Vakplanning'}),p('lessenserie','Lessenserie',['Cursusdoelen','Aantal lessen','Beschikbare tijd'],'P27'),p('materiaal','Leermateriaal',['Cursusdoelen','Inhoud','Doelgroep'],'P28')],
  les:[p('lesdoelen','Lesdoelen',['Cursusdoelen of opleidingsdoelen','Leerjaar','Cursusnaam','Lesonderwerp'],'P30'),p('lesplan','Lesplan',['Lesdoelen','Voorkennis','Lesduur en locatie'],'P31'),p('leeractiviteiten','Leeractiviteiten',['Lesdoelen','KVA','Tijd en middelen'],'P32'),p('feedback','Formatieve evaluatie',['Lesdoelen','Succescriteria'],'P33'),p('lesmateriaal','Lesmateriaal',['Lesdoelen','Leeractiviteit','Bronmateriaal'],'P28'),p('lescontrole','Lesverantwoording',['Lesplan','Lesdoelen','Feedback'],'P29')],
  werkvorm:[p('vergelijking','Werkvormkeuze',['Lesdoel of cursusdoel','Doelgroep','Tijd en middelen'],'P34'),p('werkvorm','Werkvorm',['Gekozen werkvorm','Lesdoel','Groepsgrootte','Tijd'],'P34'),p('leeropdracht','Leeropdracht',['Lesdoel','Inhoud','Toepassingscontext','Tijd'],'P35')],
  nano:[p('persoonlijke-doelen','Persoonlijke doelen',['Bovenliggende doelen','Geanonimiseerde beginsituatie'],'P36'),p('leerroute','Persoonlijke leerroute',['Persoonlijke doelen','Begeleiding en beschikbare tijd'],'P36'),p('voortgang','Voortgangsplan',['Leerroute','Geanonimiseerde voortgang'],'P36')],
  kwaliteit:[p('broncontrole','Broncontrole',['Bronnenregister'],'P02'),p('dekking','Dekkingsanalyse',['Doelenregister','Doelrelaties'],'P29'),p('alignment','Alignment',['Doelen','Toetsbewijs','Leeractiviteiten'],'P29'),p('toetskwaliteit','Toetskwaliteit',['Toetsdossier','Toetsbeleid'],'P25'),p('implementatie','Implementatieplan',['Ontwerp','Rollen','Middelen en planning'],'P37'),p('zelfevaluatie','Zelfevaluatie',['Toepasselijk kwaliteitskader','Bewijsstukken'],'P38'),p('verbeterplan','Verbeterplan',['Evaluatiegegevens','Bevindingen'],'P39')]
};
export function phaseName(id,sector){return id==='opleiding'?sectors[sector]?.programme||'Opleiding':id==='cursus'?sectors[sector]?.course||'Cursus':phases.find(x=>x.id===id)?.name||id}
export const productName=(product,sector)=>product.sectorNames?.[sector]||product.name;
export function requirementName(requirement,sector){
 const s=sectors[sector];
 const programme=s.programme.toLowerCase(),scopedNames={
  'Visie':'Visie instelling','Missie':'Missie instelling','Visie en missie':'Visie en missie instelling','Onderwijsvisie':'Visie instelling',
  'Visie opleiding indien beschikbaar':'Visie '+programme+' indien beschikbaar','Missie opleiding indien beschikbaar':'Missie '+programme+' indien beschikbaar',
  'Toekomstbeeld opleiding':'Toekomstbeeld '+programme,'Opleidingsopdracht':'Opdracht '+programme,
  'Opleidingsplan':sector==='po'?'Leergebiedplan':sector==='vo'?'Vakwerkplan':'Opleidingsplan',
  'Cursusprogramma':s.course+'programma','Cursusprogramma indien beschikbaar':s.course+'programma indien beschikbaar',
  'Landelijk opleidingsprofiel':sector==='po'?'Landelijk leergebiedkader':sector==='vo'?'Landelijk vakgebiedkader':sector==='mbo'?'Kwalificatiedossier':'Landelijk opleidingsprofiel'
 };
 if(Object.hasOwn(scopedNames,requirement))return scopedNames[requirement];
 return requirement.replaceAll('Bestaande ontwerpstructuur','Bestaande curriculumonderdelen').replaceAll('Programma indien beschikbaar',sector==='po'||sector==='vo'?'Jaarprogramma indien beschikbaar':'Opleidingsprogramma indien beschikbaar').replaceAll('Landelijk opleidingsprofiel indien beschikbaar',sector==='po'?'Landelijk leergebiedkader indien beschikbaar':sector==='vo'?'Landelijk vakgebiedkader indien beschikbaar':sector==='mbo'?'Kwalificatiedossier indien beschikbaar':'Landelijk opleidingsprofiel indien beschikbaar').replaceAll('Relevante landelijke bronnen','Landelijke bronnen').replaceAll('Relevante bronnen','Bronnen').replaceAll('Vakinhoud en bronnen','Vakinhoud').replaceAll('Feedback','Ontvangen feedback').replaceAll('Bronnenregister','Bronnen').replaceAll('Opleidingsdoelen',sector==='po'?'Leerlijndoelen':sector==='vo'?'Vakdoelen':'Opleidingsdoelen').replaceAll('opleidingsplan',sector==='po'?'leerlijndoelen':sector==='vo'?'vakdoelen':'opleidingsplan').replaceAll('Cursusdoelen',s.course+'doelen').replaceAll('cursusdoelen',s.course.toLowerCase()+'doelen').replaceAll('Cursusnaam',s.course+'naam').replaceAll('cursusdoel',s.course.toLowerCase()+'doel');
}

// Product names and aliases resolve to one canonical result, never to a second
// free-text input. "any" dependencies accept any available product in the group.
const dep=(ids,mode='all',optional=false)=>({ids,mode,optional});
const goalIds=['landelijke-doelen','opleidingsplan','cursusdoelen','lesdoelen','persoonlijke-doelen'];
export const productRequirements={
 'Geselecteerde kaders':dep(['internationale-kaders']),
 'Landelijke kaders':dep(['landelijke-kaders']),
 'Landelijk opleidingsprofiel indien beschikbaar':dep(['landelijk-opleidingsprofiel'],'all',true),
 'Landelijke doelen':dep(['landelijke-doelen']),
 'Strategische thema’s':dep(['themas']),
 'Strategische thema’s indien beschikbaar':dep(['themas'],'all',true),
 'Visie':dep(['visie']),
 'Visie instelling indien beschikbaar':dep(['visie'],'all',true),
 'Visie opleiding indien beschikbaar':dep(['visie-opleiding'],'all',true),
 'Missie':dep(['missie']),
 'Missie instelling indien beschikbaar':dep(['missie'],'all',true),
 'Missie opleiding indien beschikbaar':dep(['missie-opleiding'],'all',true),
 'Visie en missie':dep(['visie','missie']),
 'Onderwijsvisie':dep(['visie']),
 'Onderwerpen':dep(['opleidingsplan']),
 'Subonderwerpen':dep(['opleidingsplan']),
 'Onderwerpen en subonderwerpen':dep(['opleidingsplan']),
 'Opleidingsplan':dep(['opleidingsplan']),
 'Opleidingsprofiel indien beschikbaar':dep(['profiel'],'all',true),
 'Landelijk opleidingsprofiel':dep(['landelijk-opleidingsprofiel']),
 'Landelijke doelen indien beschikbaar':dep(['landelijke-doelen'],'all',true),
 'Visie en missie instelling indien beschikbaar':dep(['visie','missie'],'all',true),
 'Cursusprogramma':dep(['cursusverdeling']),
 'Cursusprogramma indien beschikbaar':dep(['cursusverdeling'],'all',true),
 'Opleidingsdoelen':dep(['opleidingsplan']),
 'Opleidingsdoelen indien beschikbaar':dep(['opleidingsplan'],'all',true),
 'Programma':dep(['programma']),
 'Programma indien beschikbaar':dep(['programma'],'all',true),
 'Bestaande regeling':dep(['regeling']),
 'Cursusdoelen':dep(['cursusdoelen']),
 'Bestaande cursusdoelen':dep(['cursusdoelen']),
 'KVA':dep(['kva']),
 'Toetsvorm':dep(['toetsvorm']),
 'Toetsmatrijs':dep(['toetsmatrijs']),
 'Toets':dep(['toets']),
 'Toetsplan':dep(['toetsplan']),
 'Toetsplan indien beschikbaar':dep(['toetsplan'],'all',true),
 'Toetsinstrumenten':dep(['toets','beoordeling','toetsmatrijs'],'any'),
 'Cursusdoelen of opleidingsdoelen':dep(['cursusdoelen','opleidingsplan'],'any'),
 'Lesdoelen':dep(['lesdoelen']),
 'Lesdoel':dep(['lesdoelen']),
 'Lesdoel of cursusdoel':dep(['lesdoelen','cursusdoelen'],'any'),
 'Leeractiviteit':dep(['leeractiviteiten']),
 'Leeractiviteiten':dep(['leeractiviteiten']),
 'Lesplan':dep(['lesplan']),
 'Gekozen werkvorm':dep(['vergelijking']),
 'Bovenliggende doelen':dep(goalIds.slice(0,4),'any'),
 'Persoonlijke doelen':dep(['persoonlijke-doelen']),
 'Leerroute':dep(['leerroute']),
 'Doelenregister':dep(goalIds,'any'),
 'Doelen':dep(goalIds,'any'),
 'Toetsdossier':dep(['toetsdossier']),
 'Leerlijnen':dep(['leerlijnen'])
};
export const sourceRequirements=new Set(['Officieel landelijk profiel','Relevante bronnen','Relevante landelijke bronnen','Officiële doeltekst en bron','Instellingsdocumenten','Beleidsdocumenten','Bronpassages','Beschikbare producten','Bronmateriaal','Bronnenregister','Bewijsstukken','Ontwerp','Toekomstbeeld','Organisatiedoel','Toekomstbeeld opleiding','Opleidingsopdracht']);
export function productLocation(id){
 for(const [phase,items] of Object.entries(catalog)){
  const item=items.find(p=>p.id===id);if(item)return {phase,item};
 }
 return null;
}
const contextRequirements=item=>item.requirements.filter(key=>!Object.hasOwn(productRequirements,key)&&!sourceRequirements.has(key));
export const manualRequirementKeys=new Set(['Cursusnaam','Leerjaar','Leerjaren','Omvang','Lesduur en locatie','Toetsduur','Aantal lessen','Beschikbare tijd','Groepsgrootte','Tijd','Cohort of geldigheidsjaar']);
export const evidenceRequirementKeys=new Set(['Interdisciplinaire onderdelen','Toetsbeleid','Lokale afspraken','Lokale regels','Herkansingsafspraken','Uitvoeringsafspraken','Feedback','Geanonimiseerde beginsituatie','Geanonimiseerde voortgang','Evaluatiegegevens','Bevindingen','Toepasselijk kwaliteitskader','Bestaande ontwerpstructuur']);
export function inputRequirements(item){return contextRequirements(item).filter(key=>manualRequirementKeys.has(key));}
export function derivedInputRequirements(item){return contextRequirements(item).filter(key=>!manualRequirementKeys.has(key));}
export function productDependencies(phase,item){
 const current=phases.findIndex(p=>p.id===phase);
 return item.requirements.flatMap(key=>{
  const group=productRequirements[key];if(!group)return [];
  const ids=group.ids.filter(id=>id!==item.id&&phases.findIndex(p=>p.id===productLocation(id)?.phase)<=current);
  return ids.length?[{key,ids,mode:group.mode,optional:group.optional}]:[];
 });
}
export function requiredProductIds(phase,item){return [...new Set(productDependencies(phase,item).flatMap(d=>d.ids))];}
