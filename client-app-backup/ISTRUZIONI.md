# BN - Nail & Beauty | App Clienti (prototipo)

## Installazione
1. Estrai la cartella `client-app` dentro la cartella principale del repository BN - Nail & Beauty.
2. Apri `client-app/index.html` con VS Code.
3. Avvia Live Server da `client-app/index.html`.
4. Prova il flusso: servizio → data → orario → dati cliente → riepilogo → conferma.

## Cosa include
- Interfaccia responsive, progettata per smartphone.
- Selezione tra servizi dimostrativi e relative durate.
- Date e fasce orarie calcolate usando turni dimostrativi di Benedetta e Sara.
- Esclusione degli orari sovrapposti agli appuntamenti dimostrativi.
- Assegnazione interna dell'operatrice: la cliente non la sceglie.
- Conferma dimostrativa e blocco dello slot per le prenotazioni successive nella stessa sessione.

## Limiti intenzionali
- Non è collegata a Supabase né al gestionale.
- Non invia prenotazioni reali.
- Non conserva dati dopo il ricaricamento della pagina.
- Servizi, turni e appuntamenti sono dati dimostrativi da sostituire con dati centrali quando collegheremo il backend.

## Nota tecnica
Il prototipo usa HTML, CSS e JavaScript nativi con moduli ES. Aprire tramite Live Server (o altro server HTTP locale), non con doppio clic sul file.
