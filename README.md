# CRCPLNNR

Mobiel curriculumplannerconcept. De fase Start is operationeel. In de overige fasen kies je concrete producten. Algemene en productspecifieke informatie krijgen afzonderlijke inklapbare secties. Gedeelde informatie wordt hergebruikt waar mogelijk. Resultaten worden handmatig als Markdown uitgewerkt en automatisch lokaal opgeslagen. Er is geen AI generatie.

## Gebruik

Start een project met sector, opleiding (PO: leergebied; VO: vakgebied) en jaar. Projecten worden lokaal opgeslagen in de browser. Download JSON als reservekopie of om het project te delen. Importeer het op een ander apparaat. Producten kunnen afzonderlijk als Markdown worden gedownload. Er is geen server, account, synchronisatie of AI API.

Projecten uit de eerdere lokale opslag worden gelezen zonder oude gegevens te verwijderen. Oudere resultaten blijven als Markdown beschikbaar en de oorspronkelijke projectgegevens blijven in de JSON onder legacy bewaard.

## Ontwikkeling

Start een lokale webserver vanuit de repository, bijvoorbeeld `python3 -m http.server 8000`. Voer de modeltests uit met `npm test`. GitHub Pages wordt via Actions gepubliceerd.

Het oude Startplan wordt niet meer aangeboden in de interface. Bestaande Startplan gegevens blijven behouden in de JSON. Productselecties kunnen worden gewijzigd zonder bestaande resultaten te wissen.
