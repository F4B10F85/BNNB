/* ============================================
   BN - NAIL & BEAUTY
   PUNTO DI INGRESSO DELL'APPLICAZIONE
============================================ */

import { state } from "./core/state.js";
import { createDemoAppointments } from "./data/demo-data.js";
import { initializeNavigation } from "./core/navigation.js";
import { initializeClients } from "./modules/clients/clients.js";
import { initializeServices } from "./modules/services/services.js";
import { initializeInventory } from "./modules/inventory/inventory.js";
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

// Avvia il modulo Servizi e rende disponibile il catalogo al Calendario.
const servicesModule = initializeServices();

// Avvia il modulo Magazzino. In questa versione i dati sono in memoria.
const inventoryModule = initializeInventory();

// Avvia il Calendario passando le funzioni necessarie per clienti e servizi.
calendarModule = initializeCalendar({
    clientsApi: clientsModule,
    servicesApi: servicesModule
});

// Avvia la navigazione e collega le pagine ai rispettivi moduli.
initializeNavigation({
    onCalendarEnter: renderCalendar,
    onClientsEnter: clientsModule.render,
    onServicesEnter: servicesModule.render,
    onInventoryEnter: inventoryModule.render
});

// Disegna i contenuti iniziali senza cambiare la pagina Dashboard predefinita.
clientsModule.render();
renderCalendar();
