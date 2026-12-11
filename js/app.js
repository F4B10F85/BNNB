/* ============================================
   BN - NAIL & BEAUTY
   PUNTO DI INGRESSO DELL'APPLICAZIONE
============================================ */

import { state } from "./core/state.js";
import { createDemoAppointments } from "./data/demo-data.js";
import { initializeNavigation } from "./core/navigation.js";
import { initializeClients } from "./modules/clients/clients.js";
import { initializeCalendar, renderCalendar } from "./modules/calendar/calendar.js";

// Carica i dati dimostrativi iniziali del calendario.
state.appointments = createDemoAppointments(state.currentDate);

// Il modulo Clienti informa il Calendario quando una nuova cliente
// viene creata direttamente durante la compilazione di un appuntamento.
let calendarModule;

const clientsModule = initializeClients({
    onClientSaved: client => {
        if (calendarModule) {
            calendarModule.openForClient(client.id);
        }
    }
});

// Avvia il Calendario passando le funzioni necessarie per richiamare le clienti.
calendarModule = initializeCalendar(clientsModule);

// Avvia la navigazione e collega le pagine ai rispettivi moduli.
initializeNavigation({
    onCalendarEnter: renderCalendar,
    onClientsEnter: clientsModule.render
});

// Disegna i contenuti iniziali senza cambiare la pagina Dashboard predefinita.
clientsModule.render();
renderCalendar();
