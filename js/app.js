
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
import {
    initializeCalendar,
    renderCalendar
} from "./modules/calendar/calendar.js";
import { initializeStatistics } from "./modules/statistics/statistics.js";
import { initializePurchases } from "./modules/purchases/purchases.js";

// Carica i dati dimostrativi iniziali del calendario.
state.appointments = createDemoAppointments(state.currentDate);

// Inizializza i moduli di configurazione.
const servicesModule = initializeServices();
const settingsModule = initializeSettings();

// Riferimento al Calendario, disponibile dopo la sua inizializzazione.
let calendarModule;

// Inizializza il modulo Clienti.
const clientsModule = initializeClients({
    settingsApi: settingsModule,

    onClientSaved: client => {
        if (calendarModule) {
            calendarModule.openForClient(client.id);
        }
    },

    onBookAppointment: clientId => {
        document.querySelector('.nav-link[data-page="calendar"]')?.click();

        if (calendarModule) {
            calendarModule.openForClient(clientId);
        }
    },

    onOpenAppointment: appointmentId => {
        document.querySelector('.nav-link[data-page="calendar"]')?.click();

        if (calendarModule) {
            calendarModule.openAppointmentDetailsById(appointmentId);
        }
    }
});

// Avvia il Magazzino.
const inventoryModule = initializeInventory({
    settingsApi: settingsModule
});

// Acquisti utilizza il catalogo articoli e registra i carichi tramite Magazzino.
const purchasesModule = initializePurchases({
    inventoryApi: inventoryModule
});

// Avvia il Calendario.
calendarModule = initializeCalendar({
    clientsApi: clientsModule,
    servicesApi: servicesModule,
    settingsApi: settingsModule
});

// Avvia le statistiche.
const statisticsModule = initializeStatistics({
    settingsApi: settingsModule
});

// Avvia la navigazione.
initializeNavigation({
    onCalendarEnter: renderCalendar,
    onClientsEnter: clientsModule.render,
    onServicesEnter: servicesModule.render,
    onInventoryEnter: inventoryModule.render,
    onSettingsEnter: settingsModule.render,
    onStatisticsEnter: statisticsModule.render,
    onPurchasesEnter: purchasesModule.render
});

// Disegna i contenuti iniziali senza cambiare la Dashboard predefinita.
clientsModule.render();
renderCalendar();
