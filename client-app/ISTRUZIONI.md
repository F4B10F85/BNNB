# BN - Nail & Beauty | App Clienti (prototipo V2)

## Installazione
1. Estrai la cartella `client-app` dentro la cartella principale del repository BN - Nail & Beauty.
2. Apri `client-app/index.html` con VS Code.
3. Avvia Live Server da `client-app/index.html`.
4. All'apertura vedrai la pagina iniziale con il logo BN e il pulsante **PRENOTA IL TUO APPUNTAMENTO**.
5. Premi il pulsante per entrare nella schermata di prenotazione e prova i quattro passaggi.

## Modifiche della V2
- Pagina iniziale separata: mostra soltanto il logo BN e il pulsante di prenotazione.
- Logo adattato per intero anche agli schermi verticali: nessun ritaglio della scritta.
- Il pulsante apre una seconda schermata dedicata alla prenotazione.
- La seconda schermata contiene i quattro passaggi già presenti: trattamento, data e ora, dati cliente, riepilogo e conferma.
- È disponibile il comando per tornare alla pagina iniziale senza perdere il passaggio già raggiunto.
- Dopo la conferma demo, il pulsante finale riporta alla pagina iniziale.
- Tipografia uniformata a Ebrima / Segoe UI.

## Cosa include il prototipo
- Servizi e durate dimostrativi.
- Disponibilità calcolata sui turni dimostrativi di Benedetta e Sara.
- Assegnazione interna dell'operatrice: la cliente non la sceglie.
- Conferma dimostrativa e blocco dello slot per le prenotazioni successive nella stessa sessione.

## Limiti intenzionali
- Non è collegata a Supabase né al gestionale.
- Non invia prenotazioni reali.
- Non conserva dati dopo il ricaricamento della pagina.
- Servizi, turni e appuntamenti sono dati dimostrativi da sostituire con dati centrali quando collegheremo il backend.

## Nota tecnica
Aprire tramite Live Server (o altro server HTTP locale), non con doppio clic sul file.
