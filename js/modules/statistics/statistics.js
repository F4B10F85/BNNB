
/* ============================================
   BN - NAIL & BEAUTY
   MODULO STATISTICHE

   Dashboard analitica con cinque sezioni:
   1. Panoramica
   2. Clienti
   3. Servizi
   4. Operatività
   5. Economico

   Le statistiche utilizzano i dati realmente
   presenti nello stato centrale.

   IMPORTANTE:
   - Il prezzo appuntamento non dimostra un incasso.
   - Non vengono inventati stati degli appuntamenti.
   - Non vengono stimate capacità o occupazioni
     senza dati sufficienti.
============================================ */

import { state } from "../../core/state.js";

import {
    hasPermission,
    arePermissionsLoaded
} from "../../core/permissions.js";

const $ = id => document.getElementById(id);

let settingsApi = null;
let activeTab = "overview";

// --------------------------------------------
// ELEMENTI PRINCIPALI
// --------------------------------------------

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

// Nuovi grafici
const trendChart = $("statistics-trend-chart");

const clientTypesChart = $("statistics-client-types");
const clientFrequencyChart = $("statistics-client-frequency");

const serviceDemandChart = $("statistics-service-demand");
const serviceValueChart = $("statistics-service-value");

const hourDistributionChart = $("statistics-hour-distribution");
const operatorWorkloadChart = $("statistics-operator-workload");

const economicTotal = $("statistics-economic-total");
const economicAverage = $("statistics-economic-average");
const economicCount = $("statistics-economic-count");

const economicTrendChart = $("statistics-economic-trend");
const economicOperatorsChart = $("statistics-economic-operators");


// --------------------------------------------
// PERMESSI
// --------------------------------------------

function canViewStatistics() {
    return hasPermission("statistics", "view");
}


// --------------------------------------------
// UTILITY
// --------------------------------------------

function getAppointments() {
    return Array.isArray(state.appointments)
        ? state.appointments
        : [];
}

function getServices() {
    return Array.isArray(state.services)
        ? state.services
        : [];
}

function dateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function parseDate(value) {
    if (!value) return null;

    const datePart = String(value).slice(0, 10);
    const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);

    if (!match) return null;

    const [, year, month, day] = match;

    const date = new Date(
        Number(year),
        Number(month) - 1,
        Number(day)
    );

    return Number.isNaN(date.getTime()) ? null : date;
}

function formatNumber(value, decimals = 0) {
    return Number(value || 0).toLocaleString("it-IT", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
    });
}

function formatCurrency(value) {
    return Number(value).toLocaleString("it-IT", {
        style: "currency",
        currency: "EUR"
    });
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function setText(element, value) {
    if (element) {
        element.textContent = value;
    }
}

function setHtml(element, value) {
    if (element) {
        element.innerHTML = value;
    }
}

function showEmpty(container, message) {
    if (!container) return;

    container.innerHTML = `
        <p class="statistics-empty">
            ${escapeHtml(message)}
        </p>
    `;
}


// --------------------------------------------
// DATE E PERIODO
// --------------------------------------------

function getPeriodRange() {
    const today = new Date();
    const period = periodSelect?.value || "month";

    if (period === "custom") {
        return {
            start: startDateInput?.value || dateKey(today),
            end: endDateInput?.value || dateKey(today)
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

function getAppointmentPrice(appointment) {
    const value = appointment.price;

    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return null;
    }

    const price = Number(
        String(value).replace(",", ".")
    );

    if (!Number.isFinite(price) || price < 0) {
        return null;
    }

    return price;
}

function getAppointmentMinutes(appointment) {
    const duration = Number(appointment.duration);

    return Number.isFinite(duration) && duration > 0
        ? duration
        : 0;
}


// --------------------------------------------
// FILTRI
// --------------------------------------------

function populateFilters() {
    if (!canViewStatistics() || !operatorSelect || !serviceSelect) {
        return;
    }

    const currentOperator = operatorSelect.value || "all";
    const currentService = serviceSelect.value || "all";

    const operators = settingsApi?.getOperators({
        includeInactive: true
    }) || [];

    const historicalOperatorIds = [
        ...new Set(
            getAppointments()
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

    const serviceNames = new Set(
        getAppointments().map(getAppointmentService)
    );

    getServices().forEach(service => {
        if (service.name) {
            serviceNames.add(service.name);
        }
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

    return getAppointments().filter(appointment => {
        if (
            !appointment.date ||
            appointment.date < range.start ||
            appointment.date > range.end
        ) {
            return false;
        }

        if (
            operatorSelect?.value !== "all" &&
            operatorSelect?.value &&
            appointment.operator !== operatorSelect.value
        ) {
            return false;
        }

        if (
            serviceSelect?.value !== "all" &&
            serviceSelect?.value &&
            getAppointmentService(appointment) !== serviceSelect.value
        ) {
            return false;
        }

        return true;
    });
}


// --------------------------------------------
// CLASSIFICHE E GRAFICI ORIZZONTALI
// --------------------------------------------

function renderRanking(
    container,
    rows,
    emptyMessage,
    valueFormatter = value => String(value)
) {
    if (!container) return;

    if (!rows.length) {
        showEmpty(container, emptyMessage);
        return;
    }

    const max = Math.max(
        1,
        ...rows.map(item => item.count)
    );

    container.innerHTML = rows.slice(0, 8).map(item => {
        const width = Math.max(
            0,
            Math.min(100, (item.count / max) * 100)
        );

        return `
            <div class="statistics-ranking-row">
                <div class="statistics-ranking-label">
                    <span title="${escapeHtml(item.label)}">
                        ${escapeHtml(item.label)}
                    </span>
                    <strong>${escapeHtml(valueFormatter(item.count))}</strong>
                </div>

                <div class="statistics-ranking-track">
                    <span
                        class="statistics-ranking-bar"
                        style="width:${width}%"
                    ></span>
                </div>
            </div>
        `;
    }).join("");
}


// --------------------------------------------
// GRAFICO SETTIMANALE
// --------------------------------------------

function renderWeekChart(appointments) {
    if (!weekChart) return;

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

        count: appointments.filter(appointment => {
            const date = parseDate(appointment.date);

            return date && date.getDay() === item.day;
        }).length
    }));

    const max = Math.max(
        1,
        ...counts.map(item => item.count)
    );

    weekChart.innerHTML = counts.map(item => {
        const height = item.count === 0
            ? 2
            : Math.max(5, (item.count / max) * 100);

        return `
            <div class="statistics-week-column">
                <strong class="statistics-week-value">
                    ${item.count}
                </strong>

                <div class="statistics-week-track">
                    <span
                        class="statistics-week-bar"
                        style="height:${height}%"
                    ></span>
                </div>

                <small class="statistics-week-label">
                    ${item.label}
                </small>
            </div>
        `;
    }).join("");
}


// --------------------------------------------
// KPI PANORAMICA
// --------------------------------------------

function renderKpis(appointments) {
    const minutes = appointments.reduce(
        (sum, item) => sum + getAppointmentMinutes(item),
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

    setText(totalAppointments, formatNumber(appointments.length));

    setText(
        bookedHours,
        formatNumber(minutes / 60, 1)
    );

    setText(
        uniqueClients,
        formatNumber(clientCounts.size)
    );

    setText(
        returningClients,
        formatNumber(
            [...clientCounts.values()]
                .filter(count => count > 1)
                .length
        )
    );
}


// --------------------------------------------
// TREND TEMPORALE
// --------------------------------------------

function getTrendBuckets(appointments) {
    const range = getPeriodRange();

    const start = parseDate(range.start);
    const end = parseDate(range.end);

    if (!start || !end || start > end) {
        return [];
    }

    const totalDays = Math.round(
        (end - start) / 86400000
    ) + 1;

    let mode = "day";

    if (totalDays > 60) {
        mode = "month";
    } else if (totalDays > 21) {
        mode = "week";
    }

    const buckets = new Map();

    appointments.forEach(appointment => {
        const date = parseDate(appointment.date);

        if (!date) return;

        let key;
        let label;

        if (mode === "month") {
            key = `${date.getFullYear()}-${String(
                date.getMonth() + 1
            ).padStart(2, "0")}`;

            label = date.toLocaleDateString("it-IT", {
                month: "short",
                year: "2-digit"
            });
        } else if (mode === "week") {
            const monday = new Date(date);
            const weekday = (monday.getDay() + 6) % 7;

            monday.setDate(monday.getDate() - weekday);

            key = dateKey(monday);

            label = monday.toLocaleDateString("it-IT", {
                day: "2-digit",
                month: "2-digit"
            });
        } else {
            key = dateKey(date);

            label = date.toLocaleDateString("it-IT", {
                day: "2-digit",
                month: "2-digit"
            });
        }

        if (!buckets.has(key)) {
            buckets.set(key, {
                key,
                label,
                count: 0,
                value: 0,
                pricedCount: 0
            });
        }

        const bucket = buckets.get(key);

        bucket.count++;

        const price = getAppointmentPrice(appointment);

        if (price !== null) {
            bucket.value += price;
            bucket.pricedCount++;
        }
    });

    return [...buckets.values()]
        .sort((a, b) => a.key.localeCompare(b.key));
}

function renderTrendChart(appointments) {
    if (!trendChart) return;

    const buckets = getTrendBuckets(appointments);

    if (!buckets.length) {
        showEmpty(
            trendChart,
            "Non ci sono appuntamenti nel periodo selezionato."
        );

        return;
    }

    const max = Math.max(
        1,
        ...buckets.map(item => item.count)
    );

    trendChart.innerHTML = `
        <div style="
            display:grid;
            grid-template-columns:repeat(${buckets.length}, minmax(0, 1fr));
            gap:10px;
            align-items:end;
            min-height:190px;
        ">
            ${buckets.map(item => {
                const height = Math.max(
                    3,
                    (item.count / max) * 125
                );

                return `
                    <div style="
                        display:flex;
                        flex-direction:column;
                        align-items:center;
                        gap:8px;
                        min-width:0;
                    ">
                        <strong style="
                            color:#705b69;
                            font-size:11px;
                        ">
                            ${item.count}
                        </strong>

                        <div style="
                            display:flex;
                            align-items:end;
                            width:100%;
                            height:130px;
                            overflow:hidden;
                            border-radius:6px;
                            background:#faf6f8;
                        ">
                            <span style="
                                display:block;
                                width:100%;
                                height:${height}px;
                                border-radius:6px 6px 0 0;
                                background:#c9aabb;
                            "></span>
                        </div>

                        <small style="
                            color:#948590;
                            font-size:10px;
                            text-align:center;
                        ">
                            ${escapeHtml(item.label)}
                        </small>
                    </div>
                `;
            }).join("")}
        </div>
    `;
}


// --------------------------------------------
// CLASSIFICHE PANORAMICA
// --------------------------------------------

function renderOverviewRankings(appointments) {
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

    const serviceRows = [...services]
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) =>
            b.count - a.count ||
            a.label.localeCompare(b.label, "it")
        );

    const operatorRows = [...operators]
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) =>
            b.count - a.count ||
            a.label.localeCompare(b.label, "it")
        );

    renderRanking(
        servicesChart,
        serviceRows,
        "Nessun servizio registrato nel periodo."
    );

    renderRanking(
        operatorsChart,
        operatorRows,
        "Nessun appuntamento nel periodo."
    );
}


// --------------------------------------------
// SEZIONE CLIENTI
// --------------------------------------------

function renderClientStatistics(appointments) {
    if (!clientTypesChart && !clientFrequencyChart) return;

    const history = getAppointments();

    const firstAppearance = new Map();

    history.forEach(appointment => {
        const key = getAppointmentClientKey(appointment);
        const date = appointment.date;

        if (!date) return;

        const previous = firstAppearance.get(key);

        if (!previous || date < previous) {
            firstAppearance.set(key, date);
        }
    });

    const clientCounts = new Map();

    appointments.forEach(appointment => {
        const key = getAppointmentClientKey(appointment);

        clientCounts.set(
            key,
            (clientCounts.get(key) || 0) + 1
        );
    });

    let firstSeenInPeriod = 0;
    let alreadyInHistory = 0;

    clientCounts.forEach((count, key) => {
        const firstDate = firstAppearance.get(key);
        const range = getPeriodRange();

        if (
            firstDate &&
            firstDate >= range.start &&
            firstDate <= range.end
        ) {
            firstSeenInPeriod++;
        } else {
            alreadyInHistory++;
        }
    });

    renderRanking(
        clientTypesChart,
        [
            {
                label: "Prima comparsa nei dati",
                count: firstSeenInPeriod
            },
            {
                label: "Già presenti nello storico",
                count: alreadyInHistory
            }
        ].filter(item => item.count > 0),
        "Non ci sono clienti da analizzare."
    );

    const frequency = new Map();

    clientCounts.forEach(count => {
        const label = count === 1
            ? "1 appuntamento"
            : count === 2
                ? "2 appuntamenti"
                : "3 o più appuntamenti";

        frequency.set(
            label,
            (frequency.get(label) || 0) + 1
        );
    });

    const order = [
        "1 appuntamento",
        "2 appuntamenti",
        "3 o più appuntamenti"
    ];

    renderRanking(
        clientFrequencyChart,
        order
            .filter(label => frequency.has(label))
            .map(label => ({
                label,
                count: frequency.get(label)
            })),
        "Non ci sono frequenze da analizzare."
    );
}


// --------------------------------------------
// SEZIONE SERVIZI
// --------------------------------------------

function renderServiceStatistics(appointments) {
    const demand = new Map();
    const values = new Map();

    appointments.forEach(appointment => {
        const service = getAppointmentService(appointment);

        demand.set(
            service,
            (demand.get(service) || 0) + 1
        );

        const price = getAppointmentPrice(appointment);

        if (price !== null) {
            if (!values.has(service)) {
                values.set(service, {
                    total: 0,
                    count: 0
                });
            }

            const item = values.get(service);

            item.total += price;
            item.count++;
        }
    });

    renderRanking(
        serviceDemandChart,
        [...demand]
            .map(([label, count]) => ({ label, count }))
            .sort((a, b) => b.count - a.count),
        "Nessun servizio richiesto nel periodo."
    );

    const serviceValues = [...values]
        .map(([label, item]) => ({
            label,
            count: item.total,
            pricedCount: item.count
        }))
        .sort((a, b) => b.count - a.count);

    renderRanking(
        serviceValueChart,
        serviceValues,
        "Non sono disponibili prezzi per i servizi selezionati.",
        formatCurrency
    );
}


// --------------------------------------------
// SEZIONE OPERATIVITÀ
// --------------------------------------------

function getAppointmentStartHour(appointment) {
    const value =
        appointment.startTime ||
        appointment.start_time ||
        appointment.time ||
        "";

    const match = String(value).match(/^(\d{1,2}):(\d{2})/);

    if (!match) return null;

    const hour = Number(match[1]);
    const minutes = Number(match[2]);

    if (
        hour < 0 ||
        hour > 23 ||
        minutes < 0 ||
        minutes > 59
    ) {
        return null;
    }

    return hour;
}

function renderOperationsStatistics(appointments) {
    const hours = new Map();

    let appointmentsWithTime = 0;

    appointments.forEach(appointment => {
        const hour = getAppointmentStartHour(appointment);

        if (hour === null) return;

        appointmentsWithTime++;

        hours.set(
            hour,
            (hours.get(hour) || 0) + 1
        );
    });

    if (appointmentsWithTime === 0) {
        showEmpty(
            hourDistributionChart,
            "Gli orari di inizio non sono disponibili nei dati degli appuntamenti."
        );
    } else {
        renderRanking(
            hourDistributionChart,
            [...hours]
                .map(([hour, count]) => ({
                    label: `${String(hour).padStart(2, "0")}:00`,
                    count
                }))
                .sort((a, b) => a.label.localeCompare(b.label)),
            "Nessun dato sugli orari."
        );
    }

    const operators = new Map();

    appointments.forEach(appointment => {
        const name = getOperatorName(appointment.operator);

        if (!operators.has(name)) {
            operators.set(name, {
                count: 0,
                minutes: 0
            });
        }

        const item = operators.get(name);

        item.count++;
        item.minutes += getAppointmentMinutes(appointment);
    });

    const rows = [...operators]
        .map(([label, item]) => ({
            label,
            count: item.minutes / 60,
            appointments: item.count
        }))
        .sort((a, b) => b.count - a.count);

    renderRanking(
        operatorWorkloadChart,
        rows,
        "Nessun carico di lavoro da analizzare.",
        value => `${formatNumber(value, 1)} h`
    );
}


// --------------------------------------------
// SEZIONE ECONOMICA
// --------------------------------------------

function renderEconomicStatistics(appointments) {
    const pricedAppointments = appointments.filter(
        appointment => getAppointmentPrice(appointment) !== null
    );

    const total = pricedAppointments.reduce(
        (sum, appointment) =>
            sum + getAppointmentPrice(appointment),
        0
    );

    const count = pricedAppointments.length;

    const average = count > 0
        ? total / count
        : 0;

    setText(
        economicTotal,
        count > 0 ? formatCurrency(total) : "N/D"
    );

    setText(
        economicAverage,
        count > 0 ? formatCurrency(average) : "N/D"
    );

    setText(
        economicCount,
        formatNumber(count)
    );

    if (count === 0) {
        showEmpty(
            economicTrendChart,
            "Non sono disponibili prezzi registrati nel periodo selezionato."
        );

        showEmpty(
            economicOperatorsChart,
            "Non sono disponibili prezzi registrati nel periodo selezionato."
        );

        return;
    }

    const buckets = getTrendBuckets(pricedAppointments);

    if (!buckets.length) {
        showEmpty(
            economicTrendChart,
            "Non ci sono dati economici da visualizzare."
        );
    } else {
        renderRanking(
            economicTrendChart,
            buckets.map(item => ({
                label: item.label,
                count: item.value
            })),
            "Nessun dato economico.",
            formatCurrency
        );
    }

    const operators = new Map();

    pricedAppointments.forEach(appointment => {
        const name = getOperatorName(appointment.operator);
        const price = getAppointmentPrice(appointment);

        operators.set(
            name,
            (operators.get(name) || 0) + price
        );
    });

    renderRanking(
        economicOperatorsChart,
        [...operators]
            .map(([label, count]) => ({ label, count }))
            .sort((a, b) => b.count - a.count),
        "Nessun dato economico per operatrice.",
        formatCurrency
    );
}


// --------------------------------------------
// NAVIGAZIONE DELLE CINQUE SCHEDE
// --------------------------------------------

function getTabPanel(tabName) {
    return document.querySelector(
        `[data-statistics-content="${tabName}"]`
    );
}

function activateTab(tabName) {
    const allowedTabs = [
        "overview",
        "clients",
        "services",
        "operations",
        "economics"
    ];

    if (!allowedTabs.includes(tabName)) {
        return;
    }

    activeTab = tabName;

    document.querySelectorAll("[data-statistics-tab]").forEach(button => {
        const isActive = button.dataset.statisticsTab === tabName;

        button.classList.toggle("active", isActive);
        button.setAttribute(
            "aria-selected",
            String(isActive)
        );
    });

    allowedTabs.forEach(name => {
        const panel = getTabPanel(name);

        if (!panel) return;

        const isActive = name === tabName;

        panel.hidden = !isActive;
        panel.classList.toggle("active", isActive);
    });
}

function initializeTabs() {
    const buttons = document.querySelectorAll(
        "[data-statistics-tab]"
    );

    buttons.forEach(button => {
        button.addEventListener("click", () => {
            activateTab(button.dataset.statisticsTab);
        });
    });

    activateTab(activeTab);
}


// --------------------------------------------
// AGGIORNAMENTO COMPLETO
// --------------------------------------------

function render() {
    if (
        !arePermissionsLoaded() ||
        !canViewStatistics()
    ) {
        clearView();
        return;
    }

    if (customDates && periodSelect) {
        customDates.hidden = periodSelect.value !== "custom";
    }

    if (periodSelect?.value === "custom") {
        const today = dateKey(new Date());

        if (startDateInput && !startDateInput.value) {
            startDateInput.value = today;
        }

        if (endDateInput && !endDateInput.value) {
            endDateInput.value = today;
        }
    }

    const appointments = getFilteredAppointments();

    // Panoramica
    renderKpis(appointments);
    renderWeekChart(appointments);
    renderOverviewRankings(appointments);
    renderTrendChart(appointments);

    // Clienti
    renderClientStatistics(appointments);

    // Servizi
    renderServiceStatistics(appointments);

    // Operatività
    renderOperationsStatistics(appointments);

    // Economico
    renderEconomicStatistics(appointments);

    // Mantiene la scheda selezionata
    activateTab(activeTab);
}


// --------------------------------------------
// PULIZIA DATI
// --------------------------------------------

function clearView() {
    setText(totalAppointments, "0");
    setText(bookedHours, "0");
    setText(uniqueClients, "0");
    setText(returningClients, "0");

    setText(economicTotal, "N/D");
    setText(economicAverage, "N/D");
    setText(economicCount, "0");

    [
        weekChart,
        servicesChart,
        operatorsChart,
        trendChart,
        clientTypesChart,
        clientFrequencyChart,
        serviceDemandChart,
        serviceValueChart,
        hourDistributionChart,
        operatorWorkloadChart,
        economicTrendChart,
        economicOperatorsChart
    ].forEach(container => {
        if (container) {
            container.innerHTML = "";
        }
    });

    if (customDates) {
        customDates.hidden = true;
    }

    if (operatorSelect) {
        operatorSelect.innerHTML =
            '<option value="all">Tutte le operatrici</option>';
    }

    if (serviceSelect) {
        serviceSelect.innerHTML =
            '<option value="all">Tutti i servizi</option>';
    }
}


// --------------------------------------------
// INIZIALIZZAZIONE MODULO
// --------------------------------------------

export function initializeStatistics({
    settingsApi: settingsFunctions
} = {}) {
    settingsApi = settingsFunctions || null;

    initializeTabs();

    // Aggiornamento automatico al caricamento
    // dei permessi dell'utente.
    window.addEventListener("bn:permissions-loaded", () => {
        populateFilters();
        render();
    });

    // Rimozione dei dati quando l'utente esce.
    window.addEventListener(
        "bn:permissions-cleared",
        clearView
    );

    // Filtri temporali e anagrafici.
    periodSelect?.addEventListener("change", render);
    startDateInput?.addEventListener("change", render);
    endDateInput?.addEventListener("change", render);
    operatorSelect?.addEventListener("change", render);
    serviceSelect?.addEventListener("change", render);

    // Aggiorna i filtri quando cambiano le impostazioni.
    settingsApi?.subscribe(() => {
        if (
            !arePermissionsLoaded() ||
            !canViewStatistics()
        ) {
            return;
        }

        populateFilters();
        render();
    });

    if (
        arePermissionsLoaded() &&
        canViewStatistics()
    ) {
        populateFilters();
    }

    render();

    return { render };
}
