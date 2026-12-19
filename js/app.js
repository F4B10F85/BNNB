
import { state } from "./core/state.js";
import { createDemoAppointments } from "./data/demo-data.js";

import { initializeAuth } from "./modules/auth/auth.js";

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

// --------------------------------------------------
// AUTENTICAZIONE
// --------------------------------------------------

initializeAuth();

// --------------------------------------------------
// DATI DEMO
// --------------------------------------------------

state.appointments = createDemoAppointments(state.currentDate);

// --------------------------------------------------
// INIZIALIZZAZIONE MODULI
// --------------------------------------------------

const servicesModule = initializeServices();

const settingsModule = initializeSettings();

let calendarModule;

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

const inventoryModule = initializeInventory({
    settingsApi: settingsModule
});

const purchasesModule = initializePurchases({
    inventoryApi: inventoryModule
});

calendarModule = initializeCalendar({
    clientsApi: clientsModule,
    servicesApi: servicesModule,
    settingsApi: settingsModule
});

const statisticsModule = initializeStatistics({
    settingsApi: settingsModule
});

// --------------------------------------------------
// NAVIGAZIONE
// --------------------------------------------------

initializeNavigation({
    onCalendarEnter: renderCalendar,
    onClientsEnter: clientsModule.render,
    onServicesEnter: servicesModule.render,
    onInventoryEnter: inventoryModule.render,
    onSettingsEnter: settingsModule.render,
    onStatisticsEnter: statisticsModule.render,
    onPurchasesEnter: purchasesModule.render
});

// --------------------------------------------------
// RENDER INIZIALE
// --------------------------------------------------

clientsModule.render();

renderCalendar();
