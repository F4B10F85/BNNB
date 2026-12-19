
/* ============================================
   BN - NAIL & BEAUTY
   MODULO STATISTICHE

   Le statistiche sono calcolate dagli appuntamenti
   presenti nello stato centrale dell'applicazione.

   Non vengono inventati incassi o stati non registrati.
============================================ */

import { state } from "../../core/state.js";
import {
    hasPermission,
    arePermissionsLoaded
} from "../../core/permissions.js";

const $ = id => document.getElementById(id);

const periodSelect = $("statistics-period");
const customDates = $("statistics-custom-dates");
const startDateInput = $("statistics-start-date");
const endDateInput = $("statistics-end-date");
const operatorSelect = $("statistics-operator");
const serviceSelect = $("statistics-service");

const totalAppointments = $("statistics-total-appointments");
const bookedHours = $("statistics-booked-hours");
const uniqueClients = $("statistics-unique-clients");
const returningClients = $("statistics-returning-clients");

const weekChart = $("statistics-week-chart");
const servicesChart = $("statistics-services-chart");
const operatorsChart = $("statistics-operators-chart");

let settingsApi = null;

// --------------------------------------------
// PERMESSI
// --------------------------------------------

function canViewStatistics() {
    return hasPermission("statistics", "view");
}

// --------------------------------------------
// DATE
// --------------------------------------------

function dateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function parseDate(value) {
    const [year, month, day] = value.split("-").map(Number);

    return new Date(year, month - 1, day);
}

function getPeriodRange() {
    const today = new Date();
    const period = periodSelect.value;

    if (period === "custom") {
        return {
            start: startDateInput.value || dateKey(today),
            end: endDateInput.value || dateKey(today)
        };
    }

    if (period === "week") {
        const start = new Date(today);
        const weekday = (start.getDay() + 6) % 7;

        start.setDate(start.getDate() - weekday);

        const end = new Date(start);
        end.setDate(end.getDate() + 6);

        return {
            start: dateKey(start),
            end: dateKey(end)
        };
    }

    if (period === "year") {
        return {
            start: `${today.getFullYear()}-01-01`,
            end: `${today.getFullYear()}-12-31`
        };
    }

    const start = new Date(today);

    if (period === "quarter") {
        start.setDate(start.getDate() - 89);

        return {
            start: dateKey(start),
            end: dateKey(today)
        };
    }

    start.setDate(1);

    const end = new Date(
        today.getFullYear(),
        today.getMonth() + 1,
        0
    );

    return {
        start: dateKey(start),
        end: dateKey(end)
    };
}

// --------------------------------------------
// DATI APPUNTAMENTI
// --------------------------------------------

function getAppointmentClientKey(appointment) {
    if (appointment.clientId) {
        return `id:${appointment.clientId}`;
    }

    return `name:${String(
        appointment.customer || "cliente non specificata"
    ).trim().toLocaleLowerCase("it-IT")}`;
}

function getAppointmentService(appointment) {
    return appointment.service || "Servizio non specificato";
}

function getOperatorName(operatorId) {
    if (!operatorId) {
        return "Da assegnare";
    }

    return settingsApi?.getOperatorName(operatorId)
        || "Operatrice non disponibile";
}

// --------------------------------------------
// FILTRI
// --------------------------------------------

function populateFilters() {
    if (!canViewStatistics()) return;

    const currentOperator = operatorSelect.value || "all";
    const currentService = serviceSelect.value || "all";

    const operators = settingsApi?.getOperators({
        includeInactive: true
    }) || [];

    // Mantiene visibili anche le operatrici presenti
    // negli appuntamenti storici.
    const historicalOperatorIds = [
        ...new Set(
            state.appointments
                .map(item => item.operator)
                .filter(Boolean)
        )
    ];

    const operatorMap = new Map(
        operators.map(operator => [operator.id, operator])
    );

    historicalOperatorIds.forEach(id => {
        if (!operatorMap.has(id)) {
            operatorMap.set(id, {
                id,
                name: getOperatorName(id)
            });
        }
    });

    operatorSelect.innerHTML =
        '<option value="all">Tutte le operatrici</option>';

    [...operatorMap.values()]
        .sort((a, b) => (
            a.name || getOperatorName(a.id)
        ).localeCompare(
            b.name || getOperatorName(b.id),
            "it"
        ))
        .forEach(operator => {
            const option = document.createElement("option");

            option.value = operator.id;
            option.textContent =
                operator.name || getOperatorName(operator.id);

            operatorSelect.appendChild(option);
        });

    // Servizi presenti negli appuntamenti storici
    // e nel catalogo attuale.
    const serviceNames = new Set(
        state.appointments.map(getAppointmentService)
    );

    state.services.forEach(service => {
        serviceNames.add(service.name);
    });

    serviceSelect.innerHTML =
        '<option value="all">Tutti i servizi</option>';

    [...serviceNames]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, "it"))
        .forEach(name => {
            const option = document.createElement("option");

            option.value = name;
            option.textContent = name;

            serviceSelect.appendChild(option);
        });

    operatorSelect.value = [
        ...operatorSelect.options
    ].some(option => option.value === currentOperator)
        ? currentOperator
        : "all";

    serviceSelect.value = [
        ...serviceSelect.options
    ].some(option => option.value === currentService)
        ? currentService
        : "all";
}

function getFilteredAppointments() {
    const range = getPeriodRange();

    if (range.start > range.end) {
        return [];
    }

    return state.appointments.filter(appointment => {
        if (
            !appointment.date ||
            appointment.date < range.start ||
            appointment.date > range.end
        ) {
            return false;
        }

        if (
            operatorSelect.value !== "all" &&
            appointment.operator !== operatorSelect.value
        ) {
            return false;
        }

        if (
            serviceSelect.value !== "all" &&
            getAppointmentService(appointment) !== serviceSelect.value
        ) {
            return false;
        }

        return true;
    });
}

// --------------------------------------------
// KPI
// --------------------------------------------

function renderKpis(appointments) {
    const minutes = appointments.reduce(
        (sum, item) => sum + (Number(item.duration) || 0),
        0
    );

    const clientCounts = new Map();

    appointments.forEach(appointment => {
        const key = getAppointmentClientKey(appointment);

        clientCounts.set(
            key,
            (clientCounts.get(key) || 0) + 1
        );
    });

    totalAppointments.textContent = String(appointments.length);

    bookedHours.textContent = (minutes / 60).toLocaleString(
        "it-IT",
        {
            minimumFractionDigits: 0,
            maximumFractionDigits: 1
        }
    );

    uniqueClients.textContent = String(clientCounts.size);

    returningClients.textContent = String(
        [...clientCounts.values()]
            .filter(count => count > 1)
            .length
    );
}

// --------------------------------------------
// GRAFICO SETTIMANALE
// --------------------------------------------

function renderWeekChart(appointments) {
    const weekdays = [
        { label: "Lun", day: 1 },
        { label: "Mar", day: 2 },
        { label: "Mer", day: 3 },
        { label: "Gio", day: 4 },
        { label: "Ven", day: 5 },
        { label: "Sab", day: 6 },
        { label: "Dom", day: 0 }
    ];

    const counts = weekdays.map(item => ({
        ...item,

        count: appointments.filter(appointment =>
            parseDate(appointment.date).getDay() === item.day
        ).length
    }));

    const max = Math.max(
        1,
        ...counts.map(item => item.count)
    );

    weekChart.innerHTML = counts.map(item => {
        const height = item.count === 0
            ? 3
            : Math.max(8, (item.count / max) * 100);

        return `
            <div class="statistics-week-column">
                <strong>${item.count}</strong>

                <div class="statistics-week-track">
                    <span style="height:${height}%"></span>
                </div>

                <small>${item.label}</small>
            </div>
        `;
    }).join("");
}

// --------------------------------------------
// CLASSIFICA
// --------------------------------------------

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function renderRanking(container, rows, emptyMessage) {
    if (rows.length === 0) {
        container.innerHTML = `
            <p class="statistics-empty">${emptyMessage}</p>
        `;

        return;
    }

    const max = Math.max(
        1,
        ...rows.map(item => item.count)
    );

    container.innerHTML = rows.slice(0, 6).map(item => `
        <div class="statistics-ranking-row">
            <div class="statistics-ranking-label">
                <span title="${escapeHtml(item.label)}">
                    ${escapeHtml(item.label)}
                </span>

                <strong>${item.count}</strong>
            </div>

            <div class="statistics-ranking-track">
                <span style="width:${(item.count / max) * 100}%"></span>
            </div>
        </div>
    `).join("");
}

// --------------------------------------------
// GRAFICI SERVIZI E OPERATRICI
// --------------------------------------------

function renderCharts(appointments) {
    renderWeekChart(appointments);

    const services = new Map();
    const operators = new Map();

    appointments.forEach(appointment => {
        const service = getAppointmentService(appointment);

        services.set(
            service,
            (services.get(service) || 0) + 1
        );

        const operator = getOperatorName(appointment.operator);

        operators.set(
            operator,
            (operators.get(operator) || 0) + 1
        );
    });

    renderRanking(
        servicesChart,

        [...services]
            .map(([label, count]) => ({ label, count }))
            .sort((a, b) =>
                b.count - a.count ||
                a.label.localeCompare(b.label, "it")
            ),

        "Nessun appuntamento nel periodo selezionato."
    );

    renderRanking(
        operatorsChart,

        [...operators]
            .map(([label, count]) => ({ label, count }))
            .sort((a, b) =>
                b.count - a.count ||
                a.label.localeCompare(b.label, "it")
            ),

        "Nessun appuntamento nel periodo selezionato."
    );
}

// --------------------------------------------
// PULIZIA SCHERMATA
// --------------------------------------------

function clearView() {
    totalAppointments.textContent = "0";
    bookedHours.textContent = "0";
    uniqueClients.textContent = "0";
    returningClients.textContent = "0";

    weekChart.innerHTML = "";
    servicesChart.innerHTML = "";
    operatorsChart.innerHTML = "";

    customDates.hidden = true;

    operatorSelect.innerHTML =
        '<option value="all">Tutte le operatrici</option>';

    serviceSelect.innerHTML =
        '<option value="all">Tutti i servizi</option>';
}

// --------------------------------------------
// RENDER PRINCIPALE
// --------------------------------------------

function render() {
    if (!arePermissionsLoaded() || !canViewStatistics()) {
        clearView();
        return;
    }

    customDates.hidden = periodSelect.value !== "custom";

    const range = getPeriodRange();

    if (periodSelect.value === "custom") {
        if (!startDateInput.value) {
            startDateInput.value = range.start;
        }

        if (!endDateInput.value) {
            endDateInput.value = range.end;
        }
    }

    const appointments = getFilteredAppointments();

    renderKpis(appointments);
    renderCharts(appointments);
}

// --------------------------------------------
// INIZIALIZZAZIONE
// --------------------------------------------

export function initializeStatistics({
    settingsApi: settingsFunctions
} = {}) {
    settingsApi = settingsFunctions || null;

    // Aggiornamento automatico dei dati al caricamento
    // dei permessi dell'utente.
    window.addEventListener("bn:permissions-loaded", () => {
        populateFilters();
        render();
    });

    // Rimozione dei dati quando l'utente esce.
    window.addEventListener("bn:permissions-cleared", clearView);

    periodSelect.addEventListener("change", render);
    startDateInput.addEventListener("change", render);
    endDateInput.addEventListener("change", render);
    operatorSelect.addEventListener("change", render);
    serviceSelect.addEventListener("change", render);

    // Aggiorna i filtri quando cambiano le impostazioni.
    settingsApi?.subscribe(() => {
        if (!arePermissionsLoaded() || !canViewStatistics()) {
            return;
        }

        populateFilters();
        render();
    });

    if (arePermissionsLoaded() && canViewStatistics()) {
        populateFilters();
    }

    render();

    return { render };
}
