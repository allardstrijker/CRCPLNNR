# CRCPLNNR

Mobiel curriculumplannerconcept. De fase Start is operationeel. In de overige fasen kies je concrete producten. Algemene en productspecifieke informatie krijgen afzonderlijke inklapbare secties. Gedeelde informatie wordt hergebruikt waar mogelijk. Resultaten worden als Markdown handmatig uitgewerkt of met Gemini gegenereerd. Overgenomen resultaten worden automatisch lokaal opgeslagen.

## Gebruik

Start een project met sector, opleiding (PO: leergebied; VO: vakgebied) en jaar. Projecten worden lokaal opgeslagen in de browser. Download JSON als reservekopie of om het project te delen. Importeer het op een ander apparaat. Producten kunnen afzonderlijk als Markdown worden gedownload. Er is geen eigen server, account of synchronisatie. Alleen bij expliciete generatie worden de gekozen gegevens naar de Gemini API verzonden.

Projecten uit de eerdere lokale opslag worden gelezen zonder oude gegevens te verwijderen. Oudere resultaten blijven als Markdown beschikbaar en de oorspronkelijke projectgegevens blijven in de JSON onder legacy bewaard.

## Ontwikkeling

Start een lokale webserver vanuit de repository, bijvoorbeeld `python3 -m http.server 8000`. Voer de modeltests uit met `npm test`. GitHub Pages wordt via Actions gepubliceerd.

Het oude Startplan wordt niet meer aangeboden in de interface. Bestaande Startplan gegevens blijven behouden in de JSON. Productselecties kunnen worden gewijzigd zonder bestaande resultaten te wissen.

## Bronnen en versies

De sectie Bronnen is projectbreed en in elke fase beschikbaar. Bronnen kunnen worden toegevoegd, aangepast en verwijderd. Uitgewerkte producten en overgenomen producten verschijnen als productbronnen. Per product kan de gebruiker externe bronnen en beschikbare producten uit eerdere of dezelfde fase kiezen. De keuze wordt als verwijzing opgeslagen en de actuele broninhoud wordt meegenomen in de prompt. Zelfverwijzingen en circulaire productkeuzes worden voorkomen.

Exports krijgen de naam `JJJJ-MM-DD SECTOR Opleidingsnaam Jaar productnaam v01.md` (of `.json`). Bij gewijzigde inhoud wordt bij de volgende export een nieuwe versie geregistreerd; ongewijzigde inhoud houdt dezelfde datum en versie. De versiegegevens worden in het project opgeslagen. Bestanden blijven lokaal. AI generatie gebeurt uitsluitend op verzoek; er is geen automatische online broncontrole.

## Producttoelichtingen

De productnaam in de keuzelijst is een standaard ingeklapte toelichting; het selectievakje blijft een afzonderlijke bediening. Voor alle 54 ontwikkelproducten en twee startproducten toont CRCPLNNR een definitie, doel, doelgroep, toepassingsplaats, gebruik, begrippen, format, illustratief voorbeeld en waar passend bronlinks. De tekst wordt aangepast aan PO, VO, MBO, HBO of WO. De formats zijn ontwerphulpen en geen vastgestelde voorschriften. Controleer de geldende kaders, lokale afspraken en cohortgegevens. Ook bij gekozen producten is de toelichting beschikbaar.

Definities, begrippen en overige toelichtingen gebruiken uitsluitend algemene onderwijscontext en sectorterminologie. Opleidingsnamen, concrete thema’s, leerjaren, toetsvormen en studielast van het fictieve voorbeeld worden uitsluitend in het afzonderlijke voorbeeldblok verwerkt.

## Productprompts en Gemini

Alle 54 concrete ontwikkelproducten hebben een eigen bewerkbare opdracht en format. Projectgegevens en de gekozen context, ingevulde en overgenomen velden, geselecteerde broninhoud, en een eventueel bestaand product worden bij het genereren in de prompt opgenomen. Voor projectgegevens en de sectie Bronnen zelf is geen AI generatie nodig. Open de productspecifieke Productprompt bij een gekozen product, controleer de volledige prompt en genereer een concept. Pas het concept aan en neem het over als resultaat; het wordt dan als Markdown beschikbaar en is een herbruikbare productbron. Een concept dat nog niet is overgenomen, blijft alleen in het geheugen van de geopende pagina.

De eigen Gemini API sleutel wordt via Gemini instellingen gevraagd en in de lokale browseropslag opgeslagen, apart van projectgegevens en exports. De gebruiker kan deze wijzigen of verwijderen. De sleutel is niet versleuteld in browseropslag. Gebruik uitsluitend een persoonlijke sleutel met beperkte rechten op een vertrouwd apparaat; voor gedeeld of institutioneel gebruik is een beveiligde backend nodig. De API wordt direct vanuit de browser aangeroepen via HTTPS met de sleutel in de authenticatieheader. Een sleutel wordt niet opgenomen in de repository. Selecteer Gemini 3.5 Flash Lite of Gemini 3.8 Flash; beschikbaarheid en gebruikskosten hangen af van je Gemini account. De inhoud wordt naar Google verzonden wanneer je zelf Genereer met Gemini kiest. Verstuur geen persoonsgegevens of vertrouwelijke inhoud. De uitvoer is een inhoudelijk ontwerp en geen extern geverifieerd resultaat.

## Opmaak en vervolgprompts

Gegenereerde producten worden als geformatteerde Markdown getoond. Bewerk de Markdown via de aparte bewerkingssectie. De uitgewerkte productinhoud staat voorop, gevolgd door specifieke koppen voor onderbouwing en APA 7 referenties wanneer beschikbaar. Bij een vervolgprompt gebruikt de applicatie de laatst gegenereerde uitwerking of het opgeslagen resultaat. Een uitwerking wordt pas na overname opgeslagen; ontbrekende informatie en bronwaarschuwingen blijven buiten de Markdown uitvoer en worden afzonderlijk opgeslagen in de projectcontext. URL’s worden niet opgehaald; ook bij aangeleverde passages wordt gewaarschuwd dat het online origineel niet is gelezen. Er wordt geen online bronverificatie geclaimd. De productexport bevat het product zelf, niet de invoervelden, bronwaarschuwingen of status. De projectgegevens en bronrelaties blijven in JSON beschikbaar. Bestaande resultaten worden niet inhoudelijk herschreven. De interface gebruikt algemene AI benamingen en de persoonlijke sleutel blijft bruikbaar.
