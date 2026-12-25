# CRCPLNNR

Mobiel curriculumplannerconcept. De fase Start is operationeel. In iedere ontwikkelfase staat één lijst met alle producten. Open het gewenste product voor toelichting, informatievragen, bronnen en generatie. Gedeelde informatie wordt hergebruikt waar mogelijk. Resultaten worden als Markdown handmatig uitgewerkt of met Gemini gegenereerd. Overgenomen resultaten worden automatisch lokaal opgeslagen.

## Gebruik

Start een project met sector, opleiding (PO: leergebied; VO: vakgebied) en jaar. Projecten worden lokaal opgeslagen in de browser. Sla het projectbestand op als reservekopie of om het project te delen. Importeer het op een ander apparaat. Producten kunnen afzonderlijk als Markdown worden opgeslagen. Er is geen eigen server, account of synchronisatie. Alleen bij expliciete generatie of online inlezen worden de gekozen gegevens naar de Gemini API verzonden.

Projecten uit de eerdere lokale opslag worden gelezen zonder oude gegevens te verwijderen. Oudere resultaten blijven als Markdown beschikbaar en de oorspronkelijke projectgegevens blijven in het projectbestand onder legacy bewaard.

## Ontwikkeling

Start een lokale webserver vanuit de repository, bijvoorbeeld `python3 -m http.server 8000`. Voer de modeltests uit met `npm test`. GitHub Pages wordt via Actions gepubliceerd.

Het oude Startplan wordt niet meer aangeboden in de interface. Bestaande Startplan gegevens blijven behouden in het projectbestand. Bestaande productselecties blijven in het projectbestand bewaard; alle producten zijn voortaan rechtstreeks toegankelijk.

## Bronnen en versies

Bronnen worden projectbreed opgeslagen, maar alleen binnen een geopend product getoond en beheerd. Bronnen kunnen worden toegevoegd, aangepast en verwijderd. Uitgewerkte producten en overgenomen producten verschijnen als productbronnen. Per product kan de gebruiker externe bronnen en beschikbare producten uit eerdere of dezelfde fase kiezen. De keuze wordt als verwijzing opgeslagen en de actuele broninhoud wordt meegenomen in de prompt. Zelfverwijzingen en circulaire productkeuzes worden voorkomen.

Exports krijgen de naam `JJJJ-MM-DD SECTOR Opleidingsnaam Jaar productnaam v01.md` (of het projectbestand). Bij gewijzigde inhoud wordt bij de volgende export een nieuwe versie geregistreerd; ongewijzigde inhoud houdt dezelfde datum en versie. De versiegegevens worden in het project opgeslagen. Bestanden blijven lokaal. Bij iedere knop Volgende vraagt de planner of het projectbestand opgeslagen moet worden. Verder zonder projectbestand op te slaan bewaart gegevens nog steeds lokaal.

## Producttoelichtingen

Alle producten zijn standaard ingeklapt en hebben een knop Open. De toelichting is binnen ieder product afzonderlijk beschikbaar. Voor alle 55 ontwikkelproducten en twee startproducten toont CRCPLNNR een definitie, doel, doelgroep, toepassingsplaats, gebruik, begrippen, format, illustratief voorbeeld en waar passend bronlinks. De tekst wordt aangepast aan PO, VO, MBO, HBO of WO. De formats zijn ontwerphulpen en geen vastgestelde voorschriften. Controleer de geldende kaders, lokale afspraken en cohortgegevens. Ook bij gekozen producten is de toelichting beschikbaar.

Definities, begrippen en overige toelichtingen gebruiken uitsluitend algemene onderwijscontext en sectorterminologie. Opleidingsnamen, concrete thema’s, leerjaren, toetsvormen en studielast van het fictieve voorbeeld worden uitsluitend in het afzonderlijke voorbeeldblok verwerkt.

## Prompts en AI generatie

Alle 55 concrete ontwikkelproducten hebben een eigen opdracht en format. Projectgegevens en de gekozen context, ingevulde en overgenomen velden, geselecteerde broninhoud, en een eventueel bestaand product worden bij het genereren in de prompt opgenomen. Voor projectgegevens en de sectie Bronnen zelf is geen AI generatie nodig. Bij een geopend product is de knop Genereer [productnaam] direct beschikbaar. De volledige prompt, relevante informatie en opgeslagen resultaat zijn afzonderlijk ingeklapt. Beschikbare bronnen en voorwaardelijke producten zijn uitsluitend binnen het geopende product zichtbaar. Pas het concept aan en neem het over als resultaat; het wordt dan als Markdown beschikbaar en is een herbruikbare productbron. Een concept dat nog niet is overgenomen, blijft alleen in het geheugen van de geopende pagina.

De eigen Gemini API sleutel wordt via AI instellingen gevraagd en in de lokale browseropslag opgeslagen, apart van projectgegevens en exports. De gebruiker kan deze wijzigen of verwijderen. De sleutel is niet versleuteld in browseropslag. Gebruik uitsluitend een persoonlijke sleutel met beperkte rechten op een vertrouwd apparaat; voor gedeeld of institutioneel gebruik is een beveiligde backend nodig. De API wordt direct vanuit de browser aangeroepen via HTTPS met de sleutel in de authenticatieheader. Een sleutel wordt niet opgenomen in de repository. Selecteer Gemini 3.5 Flash Lite of Gemini 3.8 Flash; beschikbaarheid en gebruikskosten hangen af van je Gemini account. De inhoud wordt naar Google verzonden wanneer je zelf Genereer [productnaam] kiest. Verstuur geen persoonsgegevens of vertrouwelijke inhoud. De uitvoer is een inhoudelijk ontwerp en geen extern geverifieerd resultaat.

## Opmaak en vervolgprompts

Gegenereerde producten worden als geformatteerde Markdown getoond. Bewerk de Markdown via de aparte bewerkingssectie. De uitgewerkte productinhoud staat voorop, gevolgd door specifieke koppen voor onderbouwing en APA 7 referenties wanneer beschikbaar. Bij een vervolgprompt gebruikt de applicatie de laatst gegenereerde uitwerking of het opgeslagen resultaat. Een uitwerking wordt pas na overname opgeslagen; ontbrekende informatie en bronwaarschuwingen blijven buiten de Markdown uitvoer en worden afzonderlijk opgeslagen in de projectcontext. Openbare URL’s kunnen afzonderlijk worden ingelezen of automatisch vóór generatie als de gekozen bron dat toestaat. Alleen bevestigde URL retrieval metadata met bruikbare bronnotities leidt tot de status Online opgehaald. Bronnotities zijn een AI afgeleide samenvatting, niet de volledige originele tekst of onafhankelijke verificatie. URL’s achter login of betaalmuur en niet ondersteunde formaten kunnen mislukken; plak dan tekst. URL’s zonder bevestigde toegang geven een waarschuwing. Bronnotities en leesstatus worden bewaard in het projectbestand; de titels van bronnen zijn compact ingeklapt en URL’s zijn klikbaar in het detailblok. De productexport bevat het product zelf, niet de invoervelden, bronwaarschuwingen of status. De projectgegevens en bronrelaties blijven in het projectbestand beschikbaar. Bestaande resultaten worden niet inhoudelijk herschreven. De interface gebruikt algemene AI benamingen en de persoonlijke sleutel blijft bruikbaar.

## Eén resultaat per product

Alle 55 producten hebben één bewerkbaar resultaat, handmatig in te vullen of na generatie over te nemen. Op productnamen gebaseerde invoervelden zijn vervangen door verwijzingen naar het juiste productresultaat. Bijvoorbeeld Strategie en Strategische thema’s gebruiken automatisch Visie en Missie; een Toetsplan gebruikt Cursusdoelen en Toetsvorm. Onder Gebruikte producten kun je een bestaand resultaat openen of een ontbrekend product eenmaal invullen. Aanvullende bronnen en context blijven afzonderlijk beschikbaar. Bij import of openen van een ouder project wordt eenduidige oude invoer naar een leeg product overgenomen; afwijkende of gecombineerde invoer wordt als bron en in de oorspronkelijke projectcontext bewaard. Bestaande resultaten worden nooit stilzwijgend vervangen. Een gegenereerd voorstel blijft tijdelijk totdat je het overneemt.


## Cursussen, jaarplanning en doelcodes (0.9.0)

In de fase Opleiding is een bewerkbare cursuslijst per project beschikbaar, inclusief leerjaar, periode, omvang, toetsmoment, oorspronkelijke code en gekoppelde opleidingsdoelcodes. Voeg één cursus toe of plak meerdere regels uit een spreadsheet. Iedere cursus krijgt een blijvende eigen code C1, C2 enzovoort. De jaarplanning is een direct uit de lijst afgeleide Markdown tekst. Het opleidingsprogramma en toetsprogramma gebruiken de actuele cursuslijst en relevante opgeslagen cursusproducten; ook de cursusoverzichten zijn afzonderlijk als Markdown op te slaan. Bij Cursus, Les en Werkvorm worden productkeuzes, invoer, bronnen, prompts, vervolgprompts en resultaten per geselecteerde cursus bewaard. Een oudere enkelvoudige cursus wordt bij openen overgenomen, inclusief bestaande producten en bronrelaties. AI-voorstellen voor nieuwe cursussen zijn geen automatische wijzigingen van de cursuslijst.

Landelijke doelen en kaders vereisen geen cohort of geldigheidsjaar. Een bron kan bij toevoegen of bewerken worden gemarkeerd als voorwaardelijk voor een product. Alle voorwaardelijke productbronnen en gemarkeerde externe bronnen worden automatisch geselecteerd; aanvullende bronnen blijven vrij te kiezen. De promptstructuur volgt de vaste rubrieken uit allardstrijker/prompts, aangepast aan de eenmalige generatie en bevestiging in de app. De prompts gebruiken O1, SO1.1, LaD1, OD1, CD1.1, LD1.1 en PD1 als eigen doelcodes en behouden originele broncodes en termen apart. De cursuscode bepaalt het voorvoegsel van cursus- en lesdoelcodes. Markdown-export en weergave normaliseren oude HTML-regeleinden; tabelcellen blijven intact. Gebruik APA 7 voor werkelijk gebruikte bronnen en houd waarschuwingen buiten productresultaten.


## Productgerichte voorbereiding (0.10.0)

De afzonderlijke secties Algemene informatie, Bronnen en Producten kiezen zijn vervallen. Alle producten van de actuele fase staan onder Producten, met één open/sluitbediening. Projectgegevens blijven vanuit de kop bereikbaar; de cursuskeuze en jaarplanning blijven beschikbaar. Bronnen worden toegevoegd en bewerkt binnen het product en meteen gekoppeld aan de juiste productvereiste. De koppelingen worden per product en cursus opgeslagen in het projectbestand. Een eerdere productuitkomst blijft automatisch beschikbaar; een aangeleverde vervangende bron creëert nooit automatisch een productresultaat.

Voor iedere generatie en vervolgprompt toont de voorbereiding de vereiste producten, expliciete bronvereisten en hun beschikbaarheid. Ontbrekende context wordt als vragen aangeboden. De gebruiker kan een bron voor een bepaalde vereiste toevoegen, de relevante productuitkomst openen, eigen context beantwoorden, of expliciet doorgaan met beschikbare informatie. Alleen een bevestigde URL retrieval of aangeleverde tekst telt als beschikbare inhoud. Een URL die nog ingelezen kan worden krijgt een afzonderlijke status; na mislukte retrieval van een benodigde bron vraagt de applicatie opnieuw om een keuze voordat het product wordt gegenereerd. De beschikbare en ontbrekende vereisten zijn ook opgenomen in de volledige prompt. Waarschuwingen blijven buiten het productresultaat.


## Opleidingstype (0.11.0)

Kies bij HBO een Associate degree (120 EC, nominaal twee jaar), Bachelor (240 EC, nominaal vier jaar) of Master (minimaal 60 EC). Bij WO kan een Bachelor (180 EC) of Master worden gekozen. Voor Master is de totale studielast bewerkbaar; de nominale voltijdstudieduur volgt uit 60 EC per jaar en de studiebelasting uit 28 uur per EC. De werkelijke duur bij deeltijd of duaal kan afwijken. De gegevens staan in het projectbestand, het Markdown bestand Projectgegevens en de volledige prompts. De bron is [Rijksoverheid](https://www.rijksoverheid.nl/themas/onderwijs/hoger-onderwijs/vraag-en-antwoord/schooltijden-en-onderwijstijd/hoeveel-lesuren-heb-ik-in-het-hoger-onderwijs). Bij het openen van een ouder HBO of WO project zonder opleidingstype wordt dit eenmaal gevraagd; bestaande producten blijven behouden. De generieke vraag Doelgroep en niveau is verwijderd, en na keuze van het opleidingstype wordt het generieke eindniveau niet opnieuw opgevraagd.

Productnamen zijn afzonderlijke uitklapbare toelichtingen, ook als het product nog dicht is. Met Open verschijnt de werkruimte. Bronnen en beschikbare eerdere of huidige uitgewerkte producten staan in één lijst met één selectievakje per bron. Voorwaardelijke producten zijn zichtbaar en vooraf geselecteerd. Specifieke vereisten worden alleen bij de generatievoorbereiding getoond; de gekozen bronnen zijn mogelijke onderbouwing en hun inhoud moet worden gecontroleerd. De eerste volledige AI uitwerking wordt direct als bewerkbaar concept opgeslagen en is beschikbaar als productbron. Bij een bestaand resultaat of onvolledige generatie blijft overname een bewuste keuze.

## Leesbare producttekst, landelijke profielen en opgeslagen bronnen (0.12.0)

Producten, onderbouwingen en overzichten worden in korte lopende alinea’s met herkenbare labels weergegeven en geëxporteerd. De omzetting van bestaande Markdown tabellen bewaart rijvolgorde, veldnamen en celinhoud. De fase Landelijk bevat het Landelijk opleidingsprofiel (sectoraal equivalent waar passend), met een eigen toelichting, bronvereiste, prompt en bewerkbaar resultaat. Bij volgende producten wordt het profiel automatisch als beschikbare voorwaardelijke bron gebruikt. In de interface heet het overdraagbare bestand consequent projectbestand; bestaande projectbestanden blijven compatibel.

Bij Nu online inlezen en opslaan wordt de bron onmiddellijk vastgelegd, ook wanneer het resultaat pas later terugkomt. De bevestigde opgehaalde tekst of bronnotities en leesstatus worden bewaard in het projectbestand en zijn meteen zichtbaar en herbruikbaar. Bij mislukte URL Context worden de actuele Interactions API en, indien CORS dit toestaat, directe documenttoegang geprobeerd. Een mislukte nieuwe poging verwijdert eerder ingelezen inhoud niet. Als de website geen toegang toestaat, kan de gebruiker een pdf of tekstbestand inlezen. Pdf verwerking gebruikt de AI dienst; tekstbestanden worden lokaal gelezen. Bevestigde bronnotities zijn geen garantie op volledige originele tekst. Bij begrensde inhoud wordt dit aangegeven.

## Online zoeken op brontitel (0.13.0)

Een externe bron kan alleen met een titel worden toegevoegd. Als tekst of een bijlage ontbreekt, zoekt CRCPLNNR bij toevoegen (met ingestelde AI sleutel), expliciet via **Zoek online op titel en sla op**, of vóór generatie van een product. Een aangeleverde URL wordt eerst gelezen. Bij mislukte toegang en ontbrekende broninhoud wordt gezocht naar alternatieven. De zoekopdracht gebruikt de titel, sector, opleiding, opleidingstype, product, eventueel cursus en de toelichting. Bij het inlezen wordt de broncontext meegenomen.

Voor breed zoeken op websites kan een eigen Tavily sleutel in AI instellingen worden ingesteld. Zonder zoeksleutel worden openbare Crossref publicatiegegevens doorzocht en passende officiële sectorportalen geraadpleegd. De AI sleutel blijft nodig om webdocumenten te verwerken. Beschikbaarheid hangt af van externe diensten en toegang tot de documenten. Een gevonden URL zonder bevestigde inhoud geldt niet als ingelezen bron.

Titel, URL, datum van opvragen, zoekcontext en bronnotities blijven per gevonden document in het projectbestand beschikbaar voor volgende producten. De oorspronkelijke brontitel, URL en eigen tekst blijven apart. Zoekresultaten zijn niet automatisch identiek aan de bedoelde bron; controleer documentversie, geldigheid en toepasselijkheid. De zoeknotities staan ook in de Markdown uitvoer Bronnen. Zoek en AI sleutels blijven in de browser en worden niet geëxporteerd.

## Bestaande producten als bronnen (0.14.0)

Elke productweergave begint met **Bronnen voor ...**. Bij het toevoegen of bewerken van een bron kies je welk bestaand product het document bevat, of Algemene bron wanneer het document alleen informatie levert. Productnamen worden gebruikt volgens de gekozen onderwijssector; bij een cursusgebonden product kies je ook de cursus, module, het thema of vak. De classificatie is los van de keuze om een bron te gebruiken bij een ander product.

Een bestaand product met aangeleverde tekst of opgehaalde bronnotities is direct bruikbaar als bron. De planner selecteert het automatisch bij het product zelf en bij producten waarvoor het een voorwaarde is. Een titel of niet gelezen URL geeft nog geen beschikbare inhoud. Een bestaande bron wordt niet gekopieerd naar een nieuw resultaat; de originele titel, URL en inhoud blijven behouden. Via de bron kan de inhoud ook als Markdown worden opgeslagen. Een koppeling aan een product kan worden aangepast of verwijderd zonder de broninhoud te verliezen.

Een kwalificatiedossier of landelijk opleidingsprofiel is een bestaand officieel document. Voeg het als bron toe; indien gewenst kan de planner een samenvatting maken, maar geen nieuw officieel document. Controleer altijd de oorspronkelijke versie en toepasselijkheid.

## Bronnen inlezen en vereiste informatie (0.15.0)

Bronbestanden en projectbestanden mogen maximaal 50 MB groot zijn. PDF bestanden worden als documentinput verwerkt; leesbare tekstbestanden worden lokaal uitgelezen. Grote inhoud kan begrensd zijn: de bronstatus vermeldt dit. Opgeslagen brontekst en bronnotities blijven beschikbaar in het projectbestand. De uitgebreide browseropslag (IndexedDB) bewaart een projectsnapshot als extra voorziening bij een volle lokale browseropslag. API sleutels blijven apart.

Een URL wordt rechtstreeks gelezen indien de browser toegang krijgt. Bij andere bronnen probeert de applicatie de URL context van de AI dienst, een alternatieve API route, en bij PDF documenten zo nodig documentinput via de openbare URL. Bij ontbrekende inhoud wordt op titel en opleidingscontext gezocht via de bestaande AI sleutel, optioneel via Tavily, of via openbare publicatiegegevens en sectorportalen. De applicatie leest documentlinks uit opgehaalde indexbronnen afzonderlijk. Mislukte pogingen zijn zichtbaar en kunnen opnieuw worden geprobeerd; eerder bruikbare inhoud blijft behouden. Externe toegang, bestandstype, API rechten en quota kunnen het ophalen beperken. De applicatie bewaart geen origineel binair bestand, maar uitgelezen tekst of afgeleide bronnotities.

Alle vereiste vragen en bronnen bevatten een toelichting en herkenbaar, sectorspecifiek invulvoorbeeld. Bestaande curriculumonderdelen zijn optioneel bij de landelijke dekkingsmatrix. Zonder bestaand programma is de uitwerking uitsluitend een opzet om later dekking te beoordelen.

## Beschikbare producten en dekkingsmatrix (0.16.0)

Het productenoverzicht toont een groen vinkje bij een inhoudelijk beschikbaar product: een opgeslagen handmatige of gegenereerde uitwerking, of een bron die expliciet als dit bestaande product is geclassificeerd én beschikbare inhoud bevat. Een lege uitwerking, onbevestigde URL of algemene ondersteunende bron krijgt geen vinkje. Het vinkje betekent beschikbaar, niet formeel goedgekeurd.

De Dekkingsmatrix is verplaatst van Landelijk naar Opleiding, direct na Toetsprogramma. Beschikbare opleidingsdoelen, het programma en het cursusoverzicht worden hergebruikt; zonder lokale uitwerking blijft een invulbare opzet mogelijk. Bij het openen van oudere projectbestanden wordt de bestaande dekkingsmatrix met haar inhoud, informatie, bronselecties, prompt, vervolgprompt, waarschuwingen en exportversies automatisch overgenomen.

De fase Instelling heeft twee herkenbare producten: Visie instelling en Missie instelling. In Opleiding zijn Visie opleiding en Missie opleiding toegevoegd; in PO en VO worden respectievelijk leergebied en vakgebied in de productnamen gebruikt. Deze producten hebben eigen resultaatsvelden, toelichtingen, bronkeuze en prompts. Beschikbare instellingsvisie en instellingsmissie worden automatisch als bron voor de corresponderende opleidingsproducten gebruikt. De uitgewerkte opleidingsvisie en opleidingsmissie worden hergebruikt bij opleidingsprofiel, opleidingsdoelen en programma. Bestaande instellingsproducten behouden hun identifiers en inhoud; de productnaam en uitsluitend gelijknamige oude resultaatkoppen worden verduidelijkt.


## Bronnen overnemen en productkoppelingen (0.17.0)

Elke bron kan meerdere bestaande producten bevatten, bijvoorbeeld Missie instelling en Visie instelling. Koppel elk product afzonderlijk; verwijder een koppeling zonder de bron te verwijderen. De bron wordt slechts eenmaal in de prompt opgenomen. Alleen bronnen met inhoud maken de bijbehorende producten beschikbaar.

Bij een nieuw project kun je bronnen en uitgewerkte producten uit lokaal opgeslagen projecten van dezelfde sector overnemen. Inhoud, URL en opgeslagen online bronnotities blijven behouden, inclusief vermelding van het oorspronkelijke project. De kopie is onafhankelijk. Productkoppelingen neem je optioneel over; koppelingen aan specifieke cursussen worden niet meegenomen. Controleer altijd de toepasselijkheid op de nieuwe opleiding en het jaar.

Bij het openen van een project begint de planner op Landelijk. Projectgegevens blijven toegankelijk vanuit de navigatie. De acties voor bestandsexport heten voortaan Opslaan. De browser bepaalt de opslaglocatie.

## Opleidingsplan en Cursusprogramma (0.18.0)

Het Opleidingsplan vervangt de drie afzonderlijke producten Onderwerpen, Subonderwerpen en Opleidingsdoelen. Het werkt vanuit het landelijk opleidingsprofiel, met maximaal vijf onderwerpen en vijf subonderwerpen per onderwerp, aantoonbare doelen, oorspronkelijke doelrelaties en dekkingscontrole. Visie, missie en strategische thema's worden hergebruikt. Voor HBO gelden de Miller uitgangspunten en is de profielenbank van de Vereniging Hogescholen als vindplaats opgenomen.

Bij het openen van oudere projecten blijven de oorspronkelijke drie documenten onder hun oude ID als bewerkbare bronnen beschikbaar. Een complete set wordt bovendien samengevoegd tot een Opleidingsplan; een onvolledige set wordt niet als volledig plan aangemerkt. Oude classificaties en productcontext worden bewaard. De nieuwe prompt blijft leidend.

Het product Cursusprogramma op opleidingsniveau is een voorstel voor de cursusverdeling. Het vraagt naar interdisciplinaire afspraken. Voor HBO hanteert de prompt de opgegeven nominale studielast (60 EC per jaar), 5 tot 30 EC per cursus, circa één subonderwerp per 5 EC en de voorgestelde ZelCom opbouw. Ieder cursusblok bevat code, titel, leerjaar, periode, EC, subonderwerpen, strategische thema's, opleidingsdoelen, ZelCom, interdisciplinaire onderdelen en toetsmoment.

Na beoordeling kan een opgeslagen HBO voorstel in een lege cursuslijst worden overgenomen. Controle van unieke codes, vereiste velden en sluitende EC totalen vindt lokaal plaats. Een bestaande cursuslijst wordt nooit automatisch overschreven. De nieuwe metadata wordt ook opgenomen in het jaarplan en in latere prompts. Het bestaande cursusgebonden product heeft ter onderscheiding de naam Cursusplanning. Voor andere sectoren wordt geen HBO studielast of ZelCom afgedwongen.

## Brongestuurd werken en gedeelde kleurstelling (0.19.0)

CRCPLNNR gebruikt dezelfde rode banner, oranje accentlijn, rode hoofdknoppen en warme neutrale kleuren als Prompts en Nieuws. De mobiele indeling blijft behouden.

Bij bronnen zijn de handmatige tekstvelden voor toelichting en inhoud verwijderd. De gebruiker voegt een titel, URL en/of bronbestand toe en koppelt de bron zo nodig aan meerdere producten. Ingelezen inhoud en eerder opgeslagen toelichtingen blijven behouden en worden gebruikt in de prompt. Alleen praktische, concrete projectgegevens kunnen nog afzonderlijk worden ingevuld; inhoudelijke vragen worden afgeleid uit de gekozen bronnen, opgeslagen producten en eerdere gegevens. Brongebonden afspraken en feiten worden niet verzonnen. Productresultaten en vervolgprompts blijven bewerkbaar.

## Banner (0.19.1)

De banner gebruikt de oorspronkelijke achtergrondfoto foto31.webp uit DGAI2026, dezelfde donkere transparante kleurlaag, afbeeldingsuitsnede, oranje onderrand en responsieve titeltypografie. De CRCPLNNR titel, ondertitel en de bedieningsknoppen blijven behouden. De foto is lokaal opgenomen in de publicatie.

## Inklapbare productweergave (0.20.0)

Het jaaroverzicht, cursusprogramma en cursusoverzichten bij opleidingsproducten gebruiken dezelfde hiërarchie: leerjaar, kwartiel of andere vastgelegde periode, cursus. Semesters en perioden over meerdere kwartielen blijven één groep; onbekende perioden worden niet verzonnen en cursussen worden niet dubbel opgenomen. De cursuskeuzelijst is op dezelfde manier gegroepeerd.

Opgeslagen en gegenereerde producten tonen herkenbare cursusblokken in deze hiërarchie; overige Markdown koppen worden afzonderlijke inklapbare secties. De oorspronkelijke inhoud, onderbouwing en referenties blijven behouden. De secties starten dicht; Alles uitklappen en Alles inklappen werken per overzicht en per productenlijst. De jaarplanning kan ook als hiërarchisch Markdown document worden opgeslagen.

## Productsecties (0.21.0)

Elk product heeft dezelfde drie standaard ingeklapte secties: Bronnen voor het product, Prompt voor het product en Uitwerking. In de kop van de prompt staat Prompt uitvoeren, in de kop van de uitwerking staat Bewerken. Deze acties zijn onafhankelijk van het uitklappen van de sectie. De bronnen, volledige prompt, vervolgprompts en eerdere uitwerkingen blijven beschikbaar.

## Leesbare productuitwerkingen (0.22.0)

Elke productprompt vraagt om betekenisvolle, inhoudelijke koppen per onderdeel, met code indien van toepassing, en één afzonderlijke Markdown alinea per gegeven. Bestaande compacte uitwerkingen krijgen dezelfde indeling zonder opnieuw te genereren: velden worden gescheiden door lege regels, herkenbare gecodeerde onderdelen krijgen koppen op basis van hun eigen titel of doeltekst en herhaalde benoemde onderdelen worden afzonderlijke secties. Bestaande koppen, bronnen, codes en de inhoud van de velden blijven behouden. De opmaak is ook in het opgeslagen Markdown document beschikbaar.
