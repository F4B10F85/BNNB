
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
            appointment.date > range.end ||
            appointment.status === "cancelled"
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

    
function renderPieChart(
    container,
    rows,
    emptyMessage,
    valueFormatter = value => String(value),
    compactLegend = false
) {
    if (!container) return;

    if (!rows.length) {
        showEmpty(container, emptyMessage);
        return;
    }

    const items = rows
        .slice(0, 8)
        .filter(item => item.count > 0);

    const total = items.reduce(
        (sum, item) => sum + item.count,
        0
    );

    if (!total) {
        showEmpty(container, emptyMessage);
        return;
    }

    const colors = [
        "#c9aabb",
        "#ad8fa3",
        "#dfc8d5",
        "#94758b",
        "#eadce4",
        "#b99caf",
        "#d4b8c8",
        "#806b79"
    ];

    let currentAngle = 0;

    const segments = items.map((item, index) => {
        const percentage = (item.count / total) * 100;
        const start = currentAngle;
        const end = currentAngle + percentage;

        currentAngle = end;

        return {
            ...item,
            percentage,
            color: colors[index % colors.length],
            start,
            end
        };
    });

    const gradient = segments
        .map(item =>
            `${item.color} ${item.start}% ${item.end}%`
        )
        .join(", ");

    container.innerHTML = `
        <div style="
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 28px;
            flex-wrap: wrap;
            padding: 16px 8px;
        ">
            <div style="
                width: 180px;
                height: 180px;
                min-width: 180px;
                border-radius: 50%;
                background: conic-gradient(${gradient});
                flex-shrink: 0;
            "></div>

            <div style="
                display: flex;
                flex-direction: column;
                gap: 12px;
                min-width: 140px;
                flex: 1;
            ">
                ${segments.map(item => `
                    <div style="
                        display: flex;
                        align-items: center;
                        justify-content: flex-start;
                        gap: 9px;
                        font-size: 12px;
                    ">
                        <span style="
                            width: 11px;
                            height: 11px;
                            min-width: 11px;
                            border-radius: 3px;
                            background: ${item.color};
                        "></span>

                        <span style="
                            flex: ${compactLegend ? "0 1 auto" : "1"};
                            color: #806b79;
                        " title="${escapeHtml(item.label)}">
                            ${escapeHtml(item.label)}
                        </span>

                        <strong style="
                            color: #574653;
                            white-space: nowrap;
                        ">
                            ${escapeHtml(valueFormatter(item.count))}
                        </strong>
                    </div>
                `).join("")}
            </div>
        </div>
    `;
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

                <strong
                    class="statistics-week-value"
                    style="
                        display: block;
                        height: 20px;
                        min-height: 20px;
                        line-height: 20px;
                    "
                >
                    ${item.count > 0 ? item.count : ""}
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

    const period = periodSelect?.value || "month";
    const buckets = new Map();

    // Quest'anno: 12 mesi, da gennaio a dicembre.
    if (period === "year") {
        for (let month = 0; month < 12; month++) {
            const date = new Date(
                start.getFullYear(),
                month,
                1
            );

            const key = `${date.getFullYear()}-${String(
                month + 1
            ).padStart(2, "0")}`;

            buckets.set(key, {
                key,
                label: date.toLocaleDateString("it-IT", {
                    month: "short"
                }),
                fullLabel: date.toLocaleDateString("it-IT", {
                    month: "long",
                    year: "numeric"
                }),
                count: 0,
                value: 0,
                pricedCount: 0
            });
        }

        appointments.forEach(appointment => {
            const date = parseDate(appointment.date);
            if (!date) return;

            const key = `${date.getFullYear()}-${String(
                date.getMonth() + 1
            ).padStart(2, "0")}`;

            const bucket = buckets.get(key);
            if (!bucket) return;

            bucket.count++;

            const price = getAppointmentPrice(appointment);

            if (price !== null) {
                bucket.value += price;
                bucket.pricedCount++;
            }
        });

        return [...buckets.values()];
    }

    // Tutti gli altri periodi: una barra per ogni giorno.
    const cursor = new Date(start);

    while (cursor <= end) {
        const key = dateKey(cursor);

        buckets.set(key, {
            key,
            label: String(cursor.getDate()).padStart(2, "0"),
            fullLabel: cursor.toLocaleDateString("it-IT", {
                weekday: "long",
                day: "2-digit",
                month: "long",
                year: "numeric"
            }),
            count: 0,
            value: 0,
            pricedCount: 0
        });

        cursor.setDate(cursor.getDate() + 1);
    }

    appointments.forEach(appointment => {
        const date = parseDate(appointment.date);
        if (!date) return;

        const bucket = buckets.get(dateKey(date));
        if (!bucket) return;

        bucket.count++;

        const price = getAppointmentPrice(appointment);

        if (price !== null) {
            bucket.value += price;
            bucket.pricedCount++;
        }
    });

    return [...buckets.values()];
}




function renderTrendChart(appointments) {
    const chart = document.getElementById("statistics-trend-chart");

    if (!chart) return;

    const buckets = getTrendBuckets(appointments);

    if (!buckets.length) {
        chart.innerHTML = `
            <div class="statistics-empty">
                Nessun dato disponibile per il periodo selezionato.
            </div>
        `;
        return;
    }

    const maxValue = Math.max(
        ...buckets.map(bucket => bucket.count),
        1
    );

    const selectedPeriod = periodSelect.value;

    // Etichette: tutte nel mese, diradate negli ultimi 3 mesi.
    function showLabel(index) {
        if (selectedPeriod === "quarter") {
            return index % 5 === 0 || index === buckets.length - 1;
        }

        return true;
    }

    const minWidth =
        buckets.length > 60 ? 1100 :
        buckets.length > 14 ? 760 :
        0;

    const chartHeight = 130;

    chart.innerHTML = `
        <div style="
            width: 100%;
            overflow-x: auto;
            padding-bottom: 8px;
        ">
            <div style="
                display: grid;
                grid-template-columns: repeat(${buckets.length}, minmax(0, 1fr));
                gap: 8px;
                align-items: stretch;
                min-width: ${minWidth ? `${minWidth}px` : "100%"};
            ">
                ${buckets.map((bucket, index) => {
                    const barHeight = bucket.count > 0
                        ? (bucket.count / maxValue) * chartHeight
                        : 0;

                    return `
                        <div style="
                            display: grid;
                            grid-template-rows: 20px ${chartHeight}px 24px;
                            height: 174px;
                            min-width: 0;
                        ">

                            <div style="
                                height: 20px;
                                line-height: 20px;
                                font-size: 11px;
                                font-weight: 600;
                                color: #806b79;
                                text-align: center;
                            ">
                                ${bucket.count > 0 ? bucket.count : ""}
                            </div>

                            <div style="
                                height: ${chartHeight}px;
                                width: 100%;
                                display: flex;
                                align-items: flex-end;
                                justify-content: center;
                                border-bottom: 1px solid #e8dfe4;
                                box-sizing: border-box;
                                background: rgba(201, 170, 187, 0.13);
                            ">
                                <div
                                    title="${bucket.fullLabel}: ${bucket.count} appuntamenti"
                                    style="
                                        width: 55%;
                                        height: ${barHeight}px;
                                        min-height: ${bucket.count > 0 ? "2px" : "0"};
                                        background: #c9aabb;
                                        border-radius: 5px 5px 0 0;
                                        box-sizing: border-box;
                                    "
                                ></div>
                            </div>

                            <div style="
                                height: 24px;
                                line-height: 24px;
                                font-size: 10px;
                                color: #806b79;
                                text-align: center;
                                white-space: nowrap;
                            ">
                                ${showLabel(index) ? bucket.label : ""}
                            </div>

                        </div>
                    `;
                }).join("")}
            </div>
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

    // PANORAMICA - PRESTAZIONI
    renderPieChart(
        servicesChart,
        serviceRows,
        "Nessun servizio registrato nel periodo.",
        value => String(value),
        true
    );

    // PANORAMICA - TEAM
    renderPieChart(
        operatorsChart,
        operatorRows,
        "Nessun appuntamento nel periodo.",
        value => String(value),
        true
    );
}



// --------------------------------------------
// SEZIONE CLIENTI
// --------------------------------------------

/*
function renderClientStatistics(appointments) {
    if (!clientTypesChart && !clientFrequencyChart) return;

    // ----------------------------------------
    // STORICO COMPLETO DEI CLIENTI
    // ----------------------------------------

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

    // ----------------------------------------
    // CLIENTI PRESENTI NEL PERIODO SELEZIONATO
    // ----------------------------------------

    const clientCounts = new Map();

    appointments.forEach(appointment => {
        const key = getAppointmentClientKey(appointment);

        clientCounts.set(
            key,
            (clientCounts.get(key) || 0) + 1
        );
    });

    // ----------------------------------------
    // GRAFICO 1: NUOVE E ABITUALI
    // ----------------------------------------

    const range = getPeriodRange();

    let newClients = 0;
    let existingClients = 0;

    clientCounts.forEach((count, key) => {
        const firstDate = firstAppearance.get(key);

        if (
            firstDate &&
            firstDate >= range.start &&
            firstDate <= range.end
        ) {
            newClients++;
        } else {
            existingClients++;
        }
    });

    renderRanking(
        clientTypesChart,
        [
            {
                label: "Nuove clienti",
                count: newClients
            },
            {
                label: "Clienti abituali",
                count: existingClients
            }
        ].filter(item => item.count > 0),
        "Non ci sono clienti da analizzare."
    );

    // ----------------------------------------
    // GRAFICO 2: FREQUENZA DI RITORNO
    // ----------------------------------------

    const frequency = {
        "1 appuntamento": 0,
        "2 appuntamenti": 0,
        "3-4 appuntamenti": 0,
        "5 o più appuntamenti": 0
    };

    clientCounts.forEach(count => {
        if (count === 1) {
            frequency["1 appuntamento"]++;
        } else if (count === 2) {
            frequency["2 appuntamenti"]++;
        } else if (count <= 4) {
            frequency["3-4 appuntamenti"]++;
        } else {
            frequency["5 o più appuntamenti"]++;
        }
    });

    const frequencyRows = Object.entries(frequency)
        .map(([label, count]) => ({
            label,
            count
        }))
        .filter(item => item.count > 0);

    renderRanking(
        clientFrequencyChart,
        frequencyRows,
        "Non ci sono frequenze da analizzare."
    );
}
*/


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

    renderPieChart(
        serviceDemandChart,
        [...demand]
            .map(([label, count]) => ({ label, count }))
            .sort((a, b) => b.count - a.count),
        "Nessun servizio richiesto nel periodo.",
        value => String(value),
        true
    );

    const serviceValues = [...values]
        .map(([label, item]) => ({
            label,
            count: item.total,
            pricedCount: item.count
        }))
        .sort((a, b) => b.count - a.count);

    renderPieChart(
        serviceValueChart,
        serviceValues,
        "Non sono disponibili prezzi per i servizi selezionati.",
        formatCurrency,
        true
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

    // ========================================
    // GRAFICO 1: DISTRIBUZIONE ORARIA
    // ========================================

    const openingHours = new Set();

    // Recupera gli orari di apertura configurati
    // per tutti i giorni della settimana.
    for (let day = 0; day <= 6; day++) {

        const schedule = settingsApi?.getBusinessSchedule(day);

        if (!schedule || !schedule.isOpen) continue;

        const timeRanges = [
            [schedule.openingTime, schedule.closingTime],
            [
                schedule.afternoonOpeningTime,
                schedule.afternoonClosingTime
            ]
        ];

        timeRanges.forEach(([start, end]) => {

            if (!start || !end) return;

            const startHour = Number(start.split(":")[0]);
            const endHour = Number(end.split(":")[0]);

            for (let hour = startHour; hour < endHour; hour++) {
                openingHours.add(hour);
            }
        });
    }

    // Conta gli appuntamenti per ora di inizio.
    const hourCounts = new Map();

    appointments.forEach(appointment => {

        const hour = getAppointmentStartHour(appointment);

        if (hour === null) return;

        hourCounts.set(
            hour,
            (hourCounts.get(hour) || 0) + 1
        );
    });

    // Mantiene visibili anche le fasce senza appuntamenti.
    const hourRows = [...openingHours]
        .sort((a, b) => a - b)
        .map(hour => ({
            hour,
            count: hourCounts.get(hour) || 0
        }));

    if (!hourRows.length) {

        showEmpty(
            hourDistributionChart,
            "Non sono disponibili orari di apertura configurati."
        );

    } else {

        const max = Math.max(
            1,
            ...hourRows.map(item => item.count)
        );

        hourDistributionChart.innerHTML = `
            <div style="
                width: 100%;
                overflow-x: auto;
                padding: 16px 8px;
            ">
                <div style="
                    display: grid;
                    grid-template-columns: repeat(${hourRows.length}, minmax(48px, 1fr));
                    gap: 8px;
                    align-items: end;
                    min-width: ${Math.max(500, hourRows.length * 56)}px;
                    height: 230px;
                ">
                    ${hourRows.map(item => {

                        const height = item.count === 0
                            ? 2
                            : Math.max(5, (item.count / max) * 100);

                        return `
                            <div style="
                                display: flex;
                                flex-direction: column;
                                align-items: center;
                                height: 100%;
                                min-width: 0;
                            ">

                                <strong style="
                                    height: 20px;
                                    min-height: 20px;
                                    font-size: 11px;
                                    color: #806b79;
                                ">
                                    ${item.count}
                                </strong>

                                <div style="
                                    flex: 1;
                                    width: 100%;
                                    display: flex;
                                    align-items: end;
                                    justify-content: center;
                                    background: rgba(201, 170, 187, 0.13);
                                    border-radius: 6px 6px 0 0;
                                ">
                                    <span style="
                                        display: block;
                                        width: 65%;
                                        height: ${height}%;
                                        min-height: 2px;
                                        background: #c9aabb;
                                        border-radius: 6px 6px 0 0;
                                    "></span>
                                </div>

                                <small style="
                                    height: 22px;
                                    display: flex;
                                    align-items: center;
                                    font-size: 10px;
                                    color: #806b79;
                                    white-space: nowrap;
                                ">
                                    ${String(item.hour).padStart(2, "0")}:00
                                </small>

                            </div>
                        `;
                    }).join("")}
                </div>
            </div>
        `;
    }


    // ========================================
    // GRAFICO 2: CARICO DI LAVORO
    // ========================================

    const operators = new Map();

    appointments.forEach(appointment => {

        const name = getOperatorName(appointment.operator);

        if (!operators.has(name)) {
            operators.set(name, {
                minutes: 0,
                appointments: 0
            });
        }

        const item = operators.get(name);

        item.appointments++;
        item.minutes += getAppointmentMinutes(appointment);
    });

    const rows = [...operators]
        .map(([label, item]) => ({
            label,
            count: item.minutes / 60,
            appointments: item.appointments
        }))
        .sort((a, b) => b.count - a.count);

    renderPieChart(
        operatorWorkloadChart,
        rows,
        "Nessun carico di lavoro da analizzare.",
        value => {
            const totalMinutes = Math.round(value * 60);
            const hours = Math.floor(totalMinutes / 60);
            const minutes = totalMinutes % 60;

            return `${hours} ore ${minutes} minuti`;
        },
        true
    );
}



// --------------------------------------------
// SEZIONE ECONOMICA
// --------------------------------------------


function renderEconomicStatistics(appointments) {

    // ========================================
    // KPI ECONOMICI
    // ========================================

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


    // ========================================
    // NESSUN DATO ECONOMICO
    // ========================================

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


    // ========================================
    // GRAFICO 1: ANDAMENTO DEL VALORE
    // Distribuzione per ora di apertura
    // ========================================

    const openingHours = new Set();

    // Recupera tutte le ore di apertura
    // configurate per i giorni della settimana.
    for (let day = 0; day <= 6; day++) {

        const schedule = settingsApi?.getBusinessSchedule(day);

        if (!schedule || !schedule.isOpen) continue;

        const timeRanges = [
            [schedule.openingTime, schedule.closingTime],
            [
                schedule.afternoonOpeningTime,
                schedule.afternoonClosingTime
            ]
        ];

        timeRanges.forEach(([start, end]) => {

            if (!start || !end) return;

            const startHour = Number(start.split(":")[0]);
            const endHour = Number(end.split(":")[0]);

            for (let hour = startHour; hour < endHour; hour++) {
                openingHours.add(hour);
            }
        });
    }

    // Somma il valore degli appuntamenti
    // in base alla rispettiva ora di inizio.
    const hourValues = new Map();

    pricedAppointments.forEach(appointment => {

        const hour = getAppointmentStartHour(appointment);

        if (hour === null) return;

        const price = getAppointmentPrice(appointment);

        hourValues.set(
            hour,
            (hourValues.get(hour) || 0) + price
        );
    });

    // Mantiene visibili anche le ore senza appuntamenti.
    const hourRows = [...openingHours]
        .sort((a, b) => a - b)
        .map(hour => ({
            hour,
            value: hourValues.get(hour) || 0
        }));

    if (!hourRows.length) {

        showEmpty(
            economicTrendChart,
            "Non sono disponibili orari di apertura configurati."
        );

    } else {

        const max = Math.max(
            1,
            ...hourRows.map(item => item.value)
        );

        economicTrendChart.innerHTML = `
            <div style="
                width: 100%;
                overflow-x: auto;
                padding: 16px 8px;
            ">
                <div style="
                    display: grid;
                    grid-template-columns: repeat(${hourRows.length}, minmax(48px, 1fr));
                    gap: 8px;
                    align-items: end;
                    min-width: ${Math.max(500, hourRows.length * 56)}px;
                    height: 230px;
                ">
                    ${hourRows.map(item => {

                        const height = item.value === 0
                            ? 2
                            : Math.max(5, (item.value / max) * 100);

                        return `
                            <div style="
                                display: flex;
                                flex-direction: column;
                                align-items: center;
                                height: 100%;
                                min-width: 0;
                            ">

                                <strong style="
                                    height: 20px;
                                    min-height: 20px;
                                    font-size: 10px;
                                    color: #806b79;
                                    white-space: nowrap;
                                ">
                                    ${item.value > 0
                                        ? formatCurrency(item.value)
                                        : ""}
                                </strong>

                                <div style="
                                    flex: 1;
                                    width: 100%;
                                    display: flex;
                                    align-items: end;
                                    justify-content: center;
                                    background: rgba(201, 170, 187, 0.13);
                                    border-radius: 6px 6px 0 0;
                                ">
                                    <span style="
                                        display: block;
                                        width: 65%;
                                        height: ${height}%;
                                        min-height: 2px;
                                        background: #c9aabb;
                                        border-radius: 6px 6px 0 0;
                                    "></span>
                                </div>

                                <small style="
                                    height: 22px;
                                    display: flex;
                                    align-items: center;
                                    font-size: 10px;
                                    color: #806b79;
                                    white-space: nowrap;
                                ">
                                    ${String(item.hour).padStart(2, "0")}:00
                                </small>

                            </div>
                        `;
                    }).join("")}
                </div>
            </div>
        `;
    }


    // ========================================
    // GRAFICO 2: VALORE PER OPERATRICE
    // ========================================

    const operators = new Map();

    pricedAppointments.forEach(appointment => {

        const name = getOperatorName(appointment.operator);
        const price = getAppointmentPrice(appointment);

        operators.set(
            name,
            (operators.get(name) || 0) + price
        );
    });

    const operatorRows = [...operators]
        .map(([label, count]) => ({
            label,
            count
        }))
        .sort((a, b) => b.count - a.count);

    renderPieChart(
        economicOperatorsChart,
        operatorRows,
        "Nessun dato economico per operatrice.",
        formatCurrency,
        true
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

    /*
    // Clienti
    renderClientStatistics(appointments);
    */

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
