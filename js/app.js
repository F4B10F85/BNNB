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
import { initializeSettings } from "./modules/settings/settings.js";
import { initializeCalendar, renderCalendar } from "./modules/calendar/calendar.js";
import { initializeStatistics } from "./modules/statistics/statistics.js";
import { initializePurchases } from "./modules/purchases/purchases.js";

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

// Avvia le impostazioni prima del Magazzino, così i menu possono
// leggere le categorie e le unità configurate dal centro.
const settingsModule = initializeSettings();

// Avvia il modulo Magazzino. In questa versione i dati sono in memoria.
const inventoryModule = initializeInventory({ settingsApi: settingsModule });

// Acquisti utilizza il catalogo articoli e registra i carichi tramite Magazzino.
const purchasesModule = initializePurchases({ inventoryApi: inventoryModule });

// Avvia il Calendario passando le funzioni necessarie per clienti e servizi.
calendarModule = initializeCalendar({
    clientsApi: clientsModule,
    servicesApi: servicesModule,
    settingsApi: settingsModule
});

// Avvia le statistiche usando gli stessi appuntamenti, servizi e operatori.
const statisticsModule = initializeStatistics({
    settingsApi: settingsModule
});

// Avvia la navigazione e collega le pagine ai rispettivi moduli.
initializeNavigation({
    onCalendarEnter: renderCalendar,
    onClientsEnter: clientsModule.render,
    onServicesEnter: servicesModule.render,
    onInventoryEnter: inventoryModule.render,
    onSettingsEnter: settingsModule.render,
    onStatisticsEnter: statisticsModule.render,
    onPurchasesEnter: purchasesModule.render
});

// Disegna i contenuti iniziali senza cambiare la pagina Dashboard predefinita.
clientsModule.render();
renderCalendar();
