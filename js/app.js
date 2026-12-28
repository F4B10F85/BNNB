
import { state } from "./core/state.js";

import { initializeAuth } from "./modules/auth/auth.js";

import { initializeNavigation } from "./core/navigation.js";
import { initializeClients } from "./modules/clients/clients.js";
import { initializeServices } from "./modules/services/services.js";
import { initializeInventory } from "./modules/inventory/inventory.js";
import { initializeSettings } from "./modules/settings/settings.js";
import { initializeCalendar, renderCalendar } from "./modules/calendar/calendar.js";
import { initializeStatistics } from "./modules/statistics/statistics.js";
import { initializePurchases } from "./modules/purchases/purchases.js";

import { loadCalendarData } from "./services/calendar-data.js";

import { initializeNotifications } from "./modules/notifications/notifications.js";

// --------------------------------------------------
// AUTENTICAZIONE
// --------------------------------------------------

initializeAuth();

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

const notificationsModule = initializeNotifications();

// --------------------------------------------------
// CARICAMENTO DATI SUPABASE
// --------------------------------------------------

let calendarDataLoading = false;

window.addEventListener("bn:permissions-loaded", async () => {

    if (calendarDataLoading) return;

    calendarDataLoading = true;

    try {

        const result = await loadCalendarData();

        if (!result.success) {
            alert(result.message);
            return;
        }

        // Aggiorna gli operatori e i relativi ruoli.
        await settingsModule.setDatabaseData(
            result.operators,
            result.roles || []
        );

        const inventoryResult = await inventoryModule.loadData();

        if (!inventoryResult.success) {
            alert(inventoryResult.message);
        }

        // Aggiorna le sezioni con i dati appena caricati.
        clientsModule.render();
        servicesModule.render();
        renderCalendar();

         await notificationsModule.initialize();

        console.log("BN: dati operativi sincronizzati con Supabase.");

    } catch (error) {

        console.error("BN: errore durante il caricamento dei dati:", error);

        alert("Si è verificato un errore durante il caricamento dei dati dal database.");

    } finally {

        calendarDataLoading = false;
    }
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

// I dati verranno visualizzati dopo il caricamento
// dei permessi e la risposta di Supabase.
