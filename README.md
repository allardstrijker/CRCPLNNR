# CRCPLNNR

Mobiel curriculumplannerconcept. De fase Start is operationeel. In de overige fasen kies je concrete producten. Algemene en productspecifieke informatie krijgen afzonderlijke inklapbare secties. Gedeelde informatie wordt hergebruikt waar mogelijk. Resultaten worden handmatig als Markdown uitgewerkt en automatisch lokaal opgeslagen. Er is geen AI generatie.

## Gebruik

Start een project met sector, opleiding (PO: leergebied; VO: vakgebied) en jaar. Projecten worden lokaal opgeslagen in de browser. Download JSON als reservekopie of om het project te delen. Importeer het op een ander apparaat. Producten kunnen afzonderlijk als Markdown worden gedownload. Er is geen server, account, synchronisatie of AI API.

Projecten uit de eerdere lokale opslag worden gelezen zonder oude gegevens te verwijderen. Oudere resultaten blijven als Markdown beschikbaar en de oorspronkelijke projectgegevens blijven in de JSON onder legacy bewaard.

## Ontwikkeling

Start een lokale webserver vanuit de repository, bijvoorbeeld `python3 -m http.server 8000`. Voer de modeltests uit met `npm test`. GitHub Pages wordt via Actions gepubliceerd.

Het oude Startplan wordt niet meer aangeboden in de interface. Bestaande Startplan gegevens blijven behouden in de JSON. Productselecties kunnen worden gewijzigd zonder bestaande resultaten te wissen.

## Bronnen en versies

Het bronnenregister is projectbreed en in elke fase beschikbaar. Bronnen kunnen worden toegevoegd, aangepast en verwijderd. Uitgewerkte producten en overgenomen producten verschijnen als productbronnen. Per product kan de gebruiker externe bronnen en beschikbare producten uit eerdere of dezelfde fase kiezen. De keuze wordt als verwijzing opgeslagen en de actuele broninhoud wordt meegenomen in de Markdown uitvoer. Zelfverwijzingen en circulaire productkeuzes worden voorkomen.

Exports krijgen de naam `JJJJ-MM-DD SECTOR Opleidingsnaam Jaar productnaam v01.md` (of `.json`). Bij gewijzigde inhoud wordt bij de volgende export een nieuwe versie geregistreerd; ongewijzigde inhoud houdt dezelfde datum en versie. De versiegegevens worden in het project opgeslagen. Bestanden blijven lokaal, en er is geen automatische AI generatie of broncontrole.

## Producttoelichtingen

De productnaam in de keuzelijst is een standaard ingeklapte toelichting; het selectievakje blijft een afzonderlijke bediening. Voor alle 54 ontwikkelproducten en twee startproducten toont CRCPLNNR een definitie, doel, doelgroep, toepassingsplaats, gebruik, begrippen, format, illustratief voorbeeld en waar passend bronlinks. De tekst wordt aangepast aan PO, VO, MBO, HBO of WO. De formats zijn ontwerphulpen en geen vastgestelde voorschriften. Controleer de geldende kaders, lokale afspraken en cohortgegevens. Ook bij gekozen producten is de toelichting beschikbaar.

Definities, begrippen en overige toelichtingen gebruiken uitsluitend algemene onderwijscontext en sectorterminologie. Opleidingsnamen, concrete thema’s, leerjaren, toetsvormen en studielast van het fictieve voorbeeld worden uitsluitend in het afzonderlijke voorbeeldblok verwerkt.
