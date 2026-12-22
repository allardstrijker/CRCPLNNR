# CRCPLNNR

Mobiel curriculumplannerconcept. De fase Start is operationeel. In iedere ontwikkelfase staat één lijst met alle producten. Open het gewenste product voor toelichting, informatievragen, bronnen en generatie. Gedeelde informatie wordt hergebruikt waar mogelijk. Resultaten worden als Markdown handmatig uitgewerkt of met Gemini gegenereerd. Overgenomen resultaten worden automatisch lokaal opgeslagen.

## Gebruik

Start een project met sector, opleiding (PO: leergebied; VO: vakgebied) en jaar. Projecten worden lokaal opgeslagen in de browser. Download JSON als reservekopie of om het project te delen. Importeer het op een ander apparaat. Producten kunnen afzonderlijk als Markdown worden gedownload. Er is geen eigen server, account of synchronisatie. Alleen bij expliciete generatie of online inlezen worden de gekozen gegevens naar de Gemini API verzonden.

Projecten uit de eerdere lokale opslag worden gelezen zonder oude gegevens te verwijderen. Oudere resultaten blijven als Markdown beschikbaar en de oorspronkelijke projectgegevens blijven in de JSON onder legacy bewaard.

## Ontwikkeling

Start een lokale webserver vanuit de repository, bijvoorbeeld `python3 -m http.server 8000`. Voer de modeltests uit met `npm test`. GitHub Pages wordt via Actions gepubliceerd.

Het oude Startplan wordt niet meer aangeboden in de interface. Bestaande Startplan gegevens blijven behouden in de JSON. Bestaande productselecties blijven in JSON bewaard; alle producten zijn voortaan rechtstreeks toegankelijk.

## Bronnen en versies

Bronnen worden projectbreed opgeslagen, maar alleen binnen een geopend product getoond en beheerd. Bronnen kunnen worden toegevoegd, aangepast en verwijderd. Uitgewerkte producten en overgenomen producten verschijnen als productbronnen. Per product kan de gebruiker externe bronnen en beschikbare producten uit eerdere of dezelfde fase kiezen. De keuze wordt als verwijzing opgeslagen en de actuele broninhoud wordt meegenomen in de prompt. Zelfverwijzingen en circulaire productkeuzes worden voorkomen.

Exports krijgen de naam `JJJJ-MM-DD SECTOR Opleidingsnaam Jaar productnaam v01.md` (of `.json`). Bij gewijzigde inhoud wordt bij de volgende export een nieuwe versie geregistreerd; ongewijzigde inhoud houdt dezelfde datum en versie. De versiegegevens worden in het project opgeslagen. Bestanden blijven lokaal. Bij iedere knop Volgende vraagt de planner of een versie van het JSON bestand gedownload moet worden. Verder zonder download bewaart gegevens nog steeds lokaal.

## Producttoelichtingen

Alle producten zijn standaard ingeklapt en hebben een knop Open. De toelichting is binnen ieder product afzonderlijk beschikbaar. Voor alle 54 ontwikkelproducten en twee startproducten toont CRCPLNNR een definitie, doel, doelgroep, toepassingsplaats, gebruik, begrippen, format, illustratief voorbeeld en waar passend bronlinks. De tekst wordt aangepast aan PO, VO, MBO, HBO of WO. De formats zijn ontwerphulpen en geen vastgestelde voorschriften. Controleer de geldende kaders, lokale afspraken en cohortgegevens. Ook bij gekozen producten is de toelichting beschikbaar.

Definities, begrippen en overige toelichtingen gebruiken uitsluitend algemene onderwijscontext en sectorterminologie. Opleidingsnamen, concrete thema’s, leerjaren, toetsvormen en studielast van het fictieve voorbeeld worden uitsluitend in het afzonderlijke voorbeeldblok verwerkt.

## Prompts en AI generatie

Alle 54 concrete ontwikkelproducten hebben een eigen opdracht en format. Projectgegevens en de gekozen context, ingevulde en overgenomen velden, geselecteerde broninhoud, en een eventueel bestaand product worden bij het genereren in de prompt opgenomen. Voor projectgegevens en de sectie Bronnen zelf is geen AI generatie nodig. Bij een geopend product is de knop Genereer [productnaam] direct beschikbaar. De volledige prompt, relevante informatie en opgeslagen resultaat zijn afzonderlijk ingeklapt. Beschikbare bronnen en voorwaardelijke producten zijn uitsluitend binnen het geopende product zichtbaar. Pas het concept aan en neem het over als resultaat; het wordt dan als Markdown beschikbaar en is een herbruikbare productbron. Een concept dat nog niet is overgenomen, blijft alleen in het geheugen van de geopende pagina.

De eigen Gemini API sleutel wordt via AI instellingen gevraagd en in de lokale browseropslag opgeslagen, apart van projectgegevens en exports. De gebruiker kan deze wijzigen of verwijderen. De sleutel is niet versleuteld in browseropslag. Gebruik uitsluitend een persoonlijke sleutel met beperkte rechten op een vertrouwd apparaat; voor gedeeld of institutioneel gebruik is een beveiligde backend nodig. De API wordt direct vanuit de browser aangeroepen via HTTPS met de sleutel in de authenticatieheader. Een sleutel wordt niet opgenomen in de repository. Selecteer Gemini 3.5 Flash Lite of Gemini 3.8 Flash; beschikbaarheid en gebruikskosten hangen af van je Gemini account. De inhoud wordt naar Google verzonden wanneer je zelf Genereer [productnaam] kiest. Verstuur geen persoonsgegevens of vertrouwelijke inhoud. De uitvoer is een inhoudelijk ontwerp en geen extern geverifieerd resultaat.

## Opmaak en vervolgprompts

Gegenereerde producten worden als geformatteerde Markdown getoond. Bewerk de Markdown via de aparte bewerkingssectie. De uitgewerkte productinhoud staat voorop, gevolgd door specifieke koppen voor onderbouwing en APA 7 referenties wanneer beschikbaar. Bij een vervolgprompt gebruikt de applicatie de laatst gegenereerde uitwerking of het opgeslagen resultaat. Een uitwerking wordt pas na overname opgeslagen; ontbrekende informatie en bronwaarschuwingen blijven buiten de Markdown uitvoer en worden afzonderlijk opgeslagen in de projectcontext. Openbare URL’s kunnen afzonderlijk worden ingelezen of automatisch vóór generatie als de gekozen bron dat toestaat. Alleen bevestigde URL retrieval metadata met bruikbare bronnotities leidt tot de status Online opgehaald. Bronnotities zijn een AI afgeleide samenvatting, niet de volledige originele tekst of onafhankelijke verificatie. URL’s achter login of betaalmuur en niet ondersteunde formaten kunnen mislukken; plak dan tekst. URL’s zonder bevestigde toegang geven een waarschuwing. Bronnotities en leesstatus worden bewaard in JSON; de titels van bronnen zijn compact ingeklapt en URL’s zijn klikbaar in het detailblok. De productexport bevat het product zelf, niet de invoervelden, bronwaarschuwingen of status. De projectgegevens en bronrelaties blijven in JSON beschikbaar. Bestaande resultaten worden niet inhoudelijk herschreven. De interface gebruikt algemene AI benamingen en de persoonlijke sleutel blijft bruikbaar.

## Eén resultaat per product

Alle 54 producten hebben één bewerkbaar resultaat, handmatig in te vullen of na generatie over te nemen. Op productnamen gebaseerde invoervelden zijn vervangen door verwijzingen naar het juiste productresultaat. Bijvoorbeeld Strategie en Strategische thema’s gebruiken automatisch Visie en Missie; een Toetsplan gebruikt Cursusdoelen en Toetsvorm. Onder Gebruikte producten kun je een bestaand resultaat openen of een ontbrekend product eenmaal invullen. Aanvullende bronnen en context blijven afzonderlijk beschikbaar. Bij import of openen van een ouder project wordt eenduidige oude invoer naar een leeg product overgenomen; afwijkende of gecombineerde invoer wordt als bron en in de oorspronkelijke projectcontext bewaard. Bestaande resultaten worden nooit stilzwijgend vervangen. Een gegenereerd voorstel blijft tijdelijk totdat je het overneemt.


## Cursussen, jaarplanning en doelcodes (0.9.0)

In de fase Opleiding is een bewerkbare cursuslijst per project beschikbaar, inclusief leerjaar, periode, omvang, toetsmoment, oorspronkelijke code en gekoppelde opleidingsdoelcodes. Voeg één cursus toe of plak meerdere regels uit een spreadsheet. Iedere cursus krijgt een blijvende eigen code C1, C2 enzovoort. De jaarplanning is een direct uit de lijst afgeleide Markdown-tabel. Het opleidingsprogramma en toetsprogramma gebruiken de actuele cursuslijst en relevante opgeslagen cursusproducten; ook de cursusoverzichten zijn afzonderlijk als Markdown te downloaden. Bij Cursus, Les en Werkvorm worden productkeuzes, invoer, bronnen, prompts, vervolgprompts en resultaten per geselecteerde cursus bewaard. Een oudere enkelvoudige cursus wordt bij openen overgenomen, inclusief bestaande producten en bronrelaties. AI-voorstellen voor nieuwe cursussen zijn geen automatische wijzigingen van de cursuslijst.

Landelijke doelen en kaders vereisen geen cohort of geldigheidsjaar. Een bron kan bij toevoegen of bewerken worden gemarkeerd als voorwaardelijk voor een product. Alle voorwaardelijke productbronnen en gemarkeerde externe bronnen worden automatisch geselecteerd; aanvullende bronnen blijven vrij te kiezen. De promptstructuur volgt de vaste rubrieken uit allardstrijker/prompts, aangepast aan de eenmalige generatie en bevestiging in de app. De prompts gebruiken O1, SO1.1, LaD1, OD1, CD1.1, LD1.1 en PD1 als eigen doelcodes en behouden originele broncodes en termen apart. De cursuscode bepaalt het voorvoegsel van cursus- en lesdoelcodes. Markdown-export en weergave normaliseren oude HTML-regeleinden; tabelcellen blijven intact. Gebruik APA 7 voor werkelijk gebruikte bronnen en houd waarschuwingen buiten productresultaten.


## Productgerichte voorbereiding (0.10.0)

De afzonderlijke secties Algemene informatie, Bronnen en Producten kiezen zijn vervallen. Alle producten van de actuele fase staan onder Producten, met één open/sluitbediening. Projectgegevens blijven vanuit de kop bereikbaar; de cursuskeuze en jaarplanning blijven beschikbaar. Bronnen worden toegevoegd en bewerkt binnen het product en meteen gekoppeld aan de juiste productvereiste. De koppelingen worden per product en cursus opgeslagen in JSON. Een eerdere productuitkomst blijft automatisch beschikbaar; een aangeleverde vervangende bron creëert nooit automatisch een productresultaat.

Voor iedere generatie en vervolgprompt toont de voorbereiding de vereiste producten, expliciete bronvereisten en hun beschikbaarheid. Ontbrekende context wordt als vragen aangeboden. De gebruiker kan een bron voor een bepaalde vereiste toevoegen, de relevante productuitkomst openen, eigen context beantwoorden, of expliciet doorgaan met beschikbare informatie. Alleen een bevestigde URL retrieval of aangeleverde tekst telt als beschikbare inhoud. Een URL die nog ingelezen kan worden krijgt een afzonderlijke status; na mislukte retrieval van een benodigde bron vraagt de applicatie opnieuw om een keuze voordat het product wordt gegenereerd. De beschikbare en ontbrekende vereisten zijn ook opgenomen in de volledige prompt. Waarschuwingen blijven buiten het productresultaat.
