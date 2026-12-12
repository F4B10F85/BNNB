/* ============================================
   BN - NAIL & BEAUTY
   MODULO CALENDARIO
============================================ */

import { state, START_HOUR, END_HOUR, SLOT_HEIGHT } from "../../core/state.js";
import { getMonday, addDays, dateKey, italianDate, italianMonth, italianWeekday } from "../../core/date-utils.js";

let clientsApi = null;
let servicesApi = null;
let settingsApi = null;

/* ============================================
   ELEMENTI HTML
============================================ */

const calendarGrid = document.getElementById("calendar-grid");
const periodLabel = document.getElementById("period-label");

const previousButton = document.getElementById("previous-period");
const nextButton = document.getElementById("next-period");
const todayButton = document.getElementById("today-button");

const viewButtons = document.querySelectorAll(".view-button");
const operatorSelect = document.getElementById("operator-filter");

const modal = document.getElementById("appointment-modal");
const appointmentForm = document.getElementById("appointment-form");

const newAppointmentButton =
    document.getElementById("new-appointment-button");

const closeModalButton = document.getElementById("close-modal");
const cancelModalButton = document.getElementById("cancel-modal");

const serviceSelect = document.getElementById("service-name");
const durationSelect = document.getElementById("appointment-duration");
const customerSelect = document.getElementById("customer-select");


/* ============================================
   OPERATRICI DINAMICHE
============================================ */

const appointmentOperatorSelect =
    document.getElementById("appointment-operator");

const operatorSchedulesList =
    document.getElementById("operator-schedules-list");

function escapeCalendarText(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function getActiveOperators() {
    return settingsApi?.getOperators() ?? [];
}

function getOperatorName(operatorId) {

    if (!operatorId) {
        return "Da assegnare";
    }

    return settingsApi?.getOperatorName(operatorId)
        ?? "Operatrice non disponibile";
}

function getOperatorInitials(operator) {

    const first = operator.firstName?.trim().charAt(0) ?? "";
    const last = operator.lastName?.trim().charAt(0) ?? "";

    return `${first}${last}`.toUpperCase();
}

function getOperatorColor(operator) {

    const color = operator?.color ?? "#D49AA8";

    return /^#[0-9a-f]{6}$/i.test(color)
        ? color
        : "#D49AA8";
}

/* Aggiorna i menu a tendina */
function renderOperatorSelects() {

    const activeOperators = getActiveOperators();

    // FILTRO CALENDARIO

    if (operatorSelect) {

        if (
            state.operatorFilter !== "all" &&
            !activeOperators.some(operator => operator.id === state.operatorFilter)
        ) {
            state.operatorFilter = "all";
        }

        operatorSelect.innerHTML = `
            <option value="all">Tutte le operatrici</option>

            ${activeOperators.map(operator => `
                <option value="${escapeCalendarText(operator.id)}">
                    ${escapeCalendarText(settingsApi.getOperatorName(operator.id))}
                </option>
            `).join("")}
        `;

        operatorSelect.value = state.operatorFilter;
    }

    // ASSEGNAZIONE APPUNTAMENTO

    if (appointmentOperatorSelect) {

        const previousValue = appointmentOperatorSelect.value;

        appointmentOperatorSelect.innerHTML = `
            <option value="">Da assegnare</option>

            ${activeOperators.map(operator => `
                <option value="${escapeCalendarText(operator.id)}">
                    ${escapeCalendarText(settingsApi.getOperatorName(operator.id))}
                </option>
            `).join("")}
        `;

        const previousOperatorExists = activeOperators.some(
            operator => operator.id === previousValue
        );

        appointmentOperatorSelect.value =
            previousOperatorExists ? previousValue : "";
    }
}

/* Aggiorna le schede delle operatrici sopra il calendario */
function renderOperatorSchedules() {

    if (!operatorSchedulesList) return;

    const activeOperators = getActiveOperators();

    if (activeOperators.length === 0) {

        operatorSchedulesList.innerHTML = `
            <p class="operator-roster-empty">
                Nessuna operatrice attiva.
                Puoi aggiungerne una dalle Impostazioni.
            </p>
        `;

        return;
    }

    operatorSchedulesList.innerHTML = activeOperators.map(operator => {

        const name = settingsApi.getOperatorName(operator.id);

        const role = operator.roleName
            || settingsApi.getRoleName(operator.roleId)
            || "Ruolo non disponibile";

        const color = getOperatorColor(operator);
        const initials = getOperatorInitials(operator);

        return `
            <article class="operator-roster-card">

                <div class="operator-roster-avatar"
                    style="--operator-color: ${color}">
                    ${escapeCalendarText(initials)}
                </div>

                <div class="operator-roster-details">
                    <strong>${escapeCalendarText(name)}</strong>
                    <span>${escapeCalendarText(role)}</span>
                </div>

            </article>
        `;

    }).join("");
}

/* Aggiorna tutta la configurazione delle operatrici */
function renderOperatorConfiguration() {

    renderOperatorSelects();
    renderOperatorSchedules();
}


function formatTime(date) {
    return date.toLocaleTimeString("it-IT", {
        hour: "2-digit",
        minute: "2-digit"
    });
}

function formatDateRange(start, end) {

    const first = start.getDate();
    const last = end.getDate();

    const monthStart = start.toLocaleDateString("it-IT", {
        month: "long"
    });

    const monthEnd = end.toLocaleDateString("it-IT", {
        month: "long"
    });

    if (monthStart === monthEnd) {
        return `${first} – ${last} ${monthEnd} ${end.getFullYear()}`;
    }

    return `${first} ${monthStart} – ${last} ${monthEnd} ${end.getFullYear()}`;
}

/* ============================================
   AGGIORNAMENTO ETICHETTA PERIODO
============================================ */

function updatePeriodLabel() {

    if (state.currentView === "week") {

        const monday = getMonday(state.currentDate);
        const saturday = addDays(monday, 5);

        periodLabel.textContent = formatDateRange(monday, saturday);

    } else if (state.currentView === "day") {

        periodLabel.textContent = italianDate.format(state.currentDate);

    } else if (state.currentView === "month") {

        periodLabel.textContent = italianMonth.format(state.currentDate);

    } else {

        periodLabel.textContent = italianMonth.format(state.currentDate);

    }

}


/* ============================================
   APPUNTAMENTI FILTRATI
============================================ */

function getFilteredAppointments() {

    return state.appointments.filter(appointment => {

        if (state.operatorFilter === "all") {
            return true;
        }

        return appointment.operator === state.operatorFilter;

    });

}

function getAppointmentsForDate(date) {

    const key = dateKey(date);

    return getFilteredAppointments().filter(appointment => {
        return appointment.date === key;
    });

}


/* ============================================
   CLASSI DEI SERVIZI
============================================ */

function getServiceClass(service) {

    const classes = {
        "Manicure": "manicure",
        "Ricostruzione unghie": "reconstruction",
        "Pedicure": "pedicure",
        "Ritocco gel": "refill"
    };

    return classes[service] || "manicure";

}


/* ============================================
   CREAZIONE APPUNTAMENTO GRAFICO
============================================ */

function createAppointmentElement(appointment) {

    const element = document.createElement("div");

    const [hours, minutes] = appointment.time.split(":").map(Number);

    const totalMinutes = hours * 60 + minutes;
    const startMinutes = START_HOUR * 60;

    const top = ((totalMinutes - startMinutes) / 60) * SLOT_HEIGHT;
    const height = (appointment.duration / 60) * SLOT_HEIGHT;

    element.className = `appointment ${getServiceClass(appointment.service)}`;

    element.style.top = `${top}px`;
    element.style.height = `${Math.max(height - 3, 25)}px`;

    element.draggable = true;
    element.dataset.id = appointment.id;

    const assignedOperator = settingsApi?.getOperatorById(
        appointment.operator
    );

    element.style.borderLeft =
        `4px solid ${getOperatorColor(assignedOperator)}`;

    element.innerHTML = `
        <strong>${appointment.time} · ${escapeCalendarText(appointment.customer)}</strong>
        <span>${escapeCalendarText(appointment.service)}</span>
        <small>${escapeCalendarText(getOperatorName(appointment.operator))}</small>
    `;

    element.addEventListener("dragstart", event => {

        state.draggedAppointmentId = appointment.id;

        event.dataTransfer.setData("text/plain", appointment.id);
        event.dataTransfer.effectAllowed = "move";

    });

    element.addEventListener("dragend", () => {
        state.draggedAppointmentId = null;
    });

    element.addEventListener("click", event => {

        event.stopPropagation();

        alert(
            `Appuntamento\n\n` +
            `Cliente: ${appointment.customer}\n` +
            `Servizio: ${appointment.service}\n` +
            `Data: ${appointment.date}\n` +
            `Ora: ${appointment.time}\n` +
            `Operatrice: ${getOperatorName(appointment.operator)}`
        );

    });

    return element;

}


/* ============================================
   COLONNA ORARI
============================================ */

function createTimeColumn() {

    const column = document.createElement("div");
    column.className = "time-column";

    const corner = document.createElement("div");
    corner.className = "calendar-corner";
    corner.textContent = "Orario";

    column.appendChild(corner);

    for (let hour = START_HOUR; hour < END_HOUR; hour++) {

        const slot = document.createElement("div");

        slot.className = "time-slot";
        slot.textContent = `${String(hour).padStart(2, "0")}:00`;

        column.appendChild(slot);

    }

    return column;

}


/* ============================================
   COLONNA GIORNALIERA
============================================ */

function createDayColumn(date, mobileActive = false) {

    const column = document.createElement("div");

    column.className = "day-column";

    if (mobileActive) {
        column.classList.add("mobile-active");
    }

    const heading = document.createElement("div");
    heading.className = "day-heading";

    if (dateKey(date) === dateKey(new Date())) {
        heading.classList.add("today");
    }

    const weekday = italianWeekday.format(date);

    heading.innerHTML = `
        <strong>${weekday.charAt(0).toUpperCase() + weekday.slice(1)}</strong>
        <span>${date.getDate()}</span>
    `;

    const body = document.createElement("div");
    body.className = "day-body";

    const dayAppointments = getAppointmentsForDate(date);

    dayAppointments.forEach(appointment => {

        const element = createAppointmentElement(appointment);

        body.appendChild(element);

    });

    body.addEventListener("dragover", event => {
        event.preventDefault();
        column.classList.add("drag-over");
    });

    body.addEventListener("dragleave", () => {
        column.classList.remove("drag-over");
    });

    body.addEventListener("drop", event => {

        event.preventDefault();

        column.classList.remove("drag-over");

        const id = event.dataTransfer.getData("text/plain")
            || state.draggedAppointmentId;

        const appointment = state.appointments.find(item => item.id === id);

        if (!appointment) return;

        const rect = body.getBoundingClientRect();

        const relativeY = event.clientY - rect.top;

        const rawMinutes = (relativeY / SLOT_HEIGHT) * 60;

        const snappedMinutes = Math.round(rawMinutes / 30) * 30;

        const totalMinutes = START_HOUR * 60 + snappedMinutes;

        const newHours = Math.floor(totalMinutes / 60);
        const newMinutes = totalMinutes % 60;

        const newEnd = totalMinutes + appointment.duration;

        if (
            totalMinutes < START_HOUR * 60 ||
            newEnd > END_HOUR * 60
        ) {
            alert("L'appuntamento non rientra nell'orario del centro.");
            return;
        }

        appointment.date = dateKey(date);

        appointment.time =
            `${String(newHours).padStart(2, "0")}:` +
            `${String(newMinutes).padStart(2, "0")}`;

        renderCalendar();

    });

    column.appendChild(heading);
    column.appendChild(body);

    return column;

}


/* ============================================
   VISTA SETTIMANALE E GIORNALIERA
============================================ */

function renderTimeCalendar() {

    calendarGrid.innerHTML = "";

    calendarGrid.className = "calendar-grid";

    const isMobile = window.matchMedia("(max-width: 600px)").matches;

    let dates = [];

    if (state.currentView === "day") {

        dates = [state.currentDate];

    } else if (isMobile) {

        dates = [state.currentDate];

        calendarGrid.classList.add("mobile-day");

    } else {

        const monday = getMonday(state.currentDate);

        dates = Array.from({ length: 6 }, (_, index) => {
            return addDays(monday, index);
        });

    }

    calendarGrid.appendChild(createTimeColumn());

    dates.forEach((date, index) => {

        calendarGrid.appendChild(
            createDayColumn(date, index === 0)
        );

    });

}


/* ============================================
   VISTA LISTA
============================================ */

function renderListView() {

    calendarGrid.innerHTML = "";
    calendarGrid.className = "list-view";

    const start = state.currentView === "day"
        ? state.currentDate
        : getMonday(state.currentDate);

    const end = state.currentView === "day"
        ? state.currentDate
        : addDays(start, 6);

    const startKey = dateKey(start);
    const endKey = dateKey(end);

    const filtered = getFilteredAppointments()
        .filter(item => item.date >= startKey && item.date <= endKey)
        .sort((a, b) => {
            return a.date.localeCompare(b.date)
                || a.time.localeCompare(b.time);
        });

    if (filtered.length === 0) {

        calendarGrid.innerHTML =
            "<p>Nessun appuntamento in questo periodo.</p>";

        return;

    }

    filtered.forEach(appointment => {

        const row = document.createElement("div");

        row.className = "list-appointment";

        const assignedOperator = settingsApi?.getOperatorById(
            appointment.operator
        );

        row.style.borderLeft =
            `4px solid ${getOperatorColor(assignedOperator)}`;

        row.innerHTML = `
            <div>
                <strong>${escapeCalendarText(appointment.customer)}</strong>
                <span>${escapeCalendarText(appointment.service)}</span>
            </div>
            <div>
                <strong>${appointment.time}</strong>
                <span>${appointment.date} · ${escapeCalendarText(getOperatorName(appointment.operator))}</span>
            </div>
        `;

        calendarGrid.appendChild(row);

    });

}


/* ============================================
   VISTA MENSILE
============================================ */

function renderMonthView() {

    calendarGrid.innerHTML = "";
    calendarGrid.className = "month-view";

    const year = state.currentDate.getFullYear();
    const month = state.currentDate.getMonth();

    const firstDay = new Date(year, month, 1);

    const offset = (firstDay.getDay() + 6) % 7;

    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const previousMonthDays = new Date(year, month, 0).getDate();

    for (let index = 0; index < 42; index++) {

        let date;

        if (index < offset) {

            date = new Date(
                year,
                month - 1,
                previousMonthDays - offset + index + 1
            );

        } else if (index >= offset + daysInMonth) {

            date = new Date(
                year,
                month + 1,
                index - offset - daysInMonth + 1
            );

        } else {

            date = new Date(year, month, index - offset + 1);

        }

        const cell = document.createElement("div");

        cell.className = "month-day";

        // Giorni appartenenti al mese precedente o successivo
        if (date.getMonth() !== month) {
            cell.classList.add("other-month");
        }

        // Evidenzia la giornata odierna
        if (dateKey(date) === dateKey(new Date())) {
            cell.classList.add("today");
        }

        const number = document.createElement("div");

        number.className = "month-day-number";
        number.textContent = date.getDate();

        cell.appendChild(number);

        getAppointmentsForDate(date).forEach(appointment => {

            const event = document.createElement("div");

            event.className =
                `month-event ${getServiceClass(appointment.service)}`;

            event.textContent =
                `${appointment.time} ${appointment.customer}`;

            const assignedOperator = settingsApi?.getOperatorById(
                appointment.operator
            );

            event.style.borderLeft =
                `3px solid ${getOperatorColor(assignedOperator)}`;

            cell.appendChild(event);

        });

        calendarGrid.appendChild(cell);

    }

}


/* ============================================
   RENDER CALENDARIO
============================================ */

export function renderCalendar() {

    updatePeriodLabel();

    if (state.currentView === "week" || state.currentView === "day") {

        renderTimeCalendar();

    } else if (state.currentView === "month") {

        renderMonthView();

    } else if (state.currentView === "list") {

        renderListView();

    }

}



function openModal(selectedClientId = "") {

    appointmentForm.reset();
    clientsApi.populateAppointmentCustomerSelect(selectedClientId);
    servicesApi.populateAppointmentServiceSelect();

    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");

    document.getElementById("appointment-date").value =
        dateKey(state.currentDate);

}

function closeModal() {

    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");

    appointmentForm.reset();

}





export function initializeCalendar({
    clientsApi: clientFunctions,
    servicesApi: serviceFunctions,
    settingsApi: settingsFunctions
}) {

    clientsApi = clientFunctions;
    servicesApi = serviceFunctions;
    settingsApi = settingsFunctions;

    renderOperatorConfiguration();

    settingsApi?.subscribe(() => {
        renderOperatorConfiguration();
        renderCalendar();
    });

    viewButtons.forEach(button => {
        button.addEventListener("click", () => {
            state.currentView = button.dataset.view;
            viewButtons.forEach(item => item.classList.remove("active"));
            button.classList.add("active");
            renderCalendar();
        });
    });

    previousButton.addEventListener("click", () => {
        if (state.currentView === "day") {
            state.currentDate = addDays(state.currentDate, -1);
        } else if (state.currentView === "month") {
            state.currentDate.setMonth(state.currentDate.getMonth() - 1);
        } else {
            state.currentDate = addDays(state.currentDate, -7);
        }
        renderCalendar();
    });

    nextButton.addEventListener("click", () => {
        if (state.currentView === "day") {
            state.currentDate = addDays(state.currentDate, 1);
        } else if (state.currentView === "month") {
            state.currentDate.setMonth(state.currentDate.getMonth() + 1);
        } else {
            state.currentDate = addDays(state.currentDate, 7);
        }
        renderCalendar();
    });

    todayButton.addEventListener("click", () => {
        state.currentDate = new Date();
        renderCalendar();
    });

    operatorSelect.addEventListener("change", () => {
        state.operatorFilter = operatorSelect.value;
        renderCalendar();
    });

    newAppointmentButton.addEventListener("click", () => openModal());
    closeModalButton.addEventListener("click", closeModal);
    cancelModalButton.addEventListener("click", closeModal);

    modal.addEventListener("click", event => {
        if (event.target === modal) closeModal();
    });

    serviceSelect.addEventListener("change", () => {
        const selectedService = servicesApi.getActiveServiceById(serviceSelect.value);
        if (selectedService) {
            durationSelect.value = selectedService.duration;
        } else {
            durationSelect.value = "";
        }
    });

    appointmentForm.addEventListener("submit", event => {
        event.preventDefault();

        const selectedClient = state.clients.find(client => client.id === customerSelect.value);
        const customer = selectedClient
            ? `${selectedClient.firstName} ${selectedClient.lastName}`
            : "";
        const selectedService = servicesApi.getActiveServiceById(serviceSelect.value);
        const service = selectedService ? selectedService.name : "";
        const date = document.getElementById("appointment-date").value;
        const time = document.getElementById("appointment-time").value;
        const duration = Number(durationSelect.value);
        const operator = document.getElementById("appointment-operator").value;
        const notes = document.getElementById("appointment-notes").value.trim();

        if (!customer || !selectedService || !date || !time || !duration) {
            alert("Compila tutti i campi obbligatori.");
            return;
        }

        if (!operator) {
            alert("In questa versione dimostrativa seleziona un'operatrice.");
            return;
        }

        const [hours, minutes] = time.split(":").map(Number);
        const startMinutes = hours * 60 + minutes;
        const endMinutes = startMinutes + duration;

        if (startMinutes < START_HOUR * 60 || endMinutes > END_HOUR * 60) {
            alert("L'appuntamento supera gli orari di apertura del centro.");
            return;
        }

        state.appointments.push({
            id: `appointment-${Date.now()}`,
            date,
            time,
            duration,
            customer,
            clientId: selectedClient.id,
            service,
            serviceId: selectedService.id,
            operator,
            notes,
            status: "confirmed"
        });

        state.currentDate = new Date(`${date}T12:00:00`);
        closeModal();
        renderCalendar();
    });

    window.addEventListener("resize", () => renderCalendar());

    return {
        render: renderCalendar,
        openForClient: openAppointmentForClient
    };
}


export function openAppointmentForClient(clientId) {
    openModal(clientId);
}
