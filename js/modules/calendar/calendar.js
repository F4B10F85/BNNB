/* ============================================
   BN - NAIL & BEAUTY
   MODULO CALENDARIO
============================================ */

import { state, START_HOUR, END_HOUR, SLOT_HEIGHT } from "../../core/state.js";
import { getMonday, addDays, dateKey, italianDate, italianMonth, italianWeekday } from "../../core/date-utils.js";
import { createCalendarAppointment, updateCalendarAppointment, deleteCalendarAppointment } from "../../services/calendar-data.js";

let clientsApi = null;
let servicesApi = null;
let settingsApi = null;

// Sincronizza le dimensioni della griglia CSS con le costanti del calendario.
document.documentElement.style.setProperty(
    "--slot-height",
    `${SLOT_HEIGHT}px`
);

document.documentElement.style.setProperty(
    "--calendar-height",
    `${(END_HOUR - START_HOUR) * SLOT_HEIGHT}px`
);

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
const appointmentPriceInput = document.getElementById("appointment-price");
const customerSelect = document.getElementById("customer-select");

const appointmentDetailModal = document.getElementById("appointment-detail-modal");
const appointmentDetailContent = document.getElementById("appointment-detail-content");
const closeAppointmentDetailButton = document.getElementById("close-appointment-detail");
const editAppointmentButton = document.getElementById("edit-appointment-button");
const deleteAppointmentButton = document.getElementById("delete-appointment-button");

let editingAppointmentId = null;
let viewingAppointmentId = null;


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

        // Gli appuntamenti annullati non vengono mostrati nel calendario.
        if (appointment.status === "cancelled") {
            return false;
        }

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
   CONTROLLO CONFLITTI E DISPOSIZIONE APPUNTAMENTI
============================================ */

function getAppointmentMinutes(appointment) {
    const [hours, minutes] = appointment.time.split(":").map(Number);
    return hours * 60 + minutes;
}

function hasOperatorConflict(date, startMinutes, duration, operatorId, excludedId = null) {
    const endMinutes = startMinutes + duration;

    return state.appointments.some(item => {
        if (
            item.id === excludedId ||
            item.date !== date ||
            item.operator !== operatorId ||
            item.status === "cancelled"
        ) {
            return false;
        }

        const otherStart = getAppointmentMinutes(item);
        const otherEnd = otherStart + Number(item.duration);

        return startMinutes < otherEnd && endMinutes > otherStart;
    });
}


/* ============================================
   CONTROLLO GIORNI E ORARI DI DISPONIBILITÀ
============================================ */

function timeToMinutes(value) {
    if (!value) return null;

    const [hours, minutes] = String(value).slice(0, 5).split(":").map(Number);

    if (
        !Number.isInteger(hours) ||
        !Number.isInteger(minutes)
    ) {
        return null;
    }

    return hours * 60 + minutes;
}

function isInsideInterval(start, end, intervals) {
    return intervals.some(interval =>
        start >= interval.start && end <= interval.end
    );
}

function isInsideEnvelope(start, end, intervals) {
    if (intervals.length === 0) return false;

    const firstStart = intervals[0].start;
    const lastEnd = intervals[intervals.length - 1].end;

    return start >= firstStart && end <= lastEnd;
}

function validateScheduleAvailability(date, startMinutes, duration, operatorId) {

    // Il centro è chiuso per una chiusura straordinaria.
    if (settingsApi?.isBusinessClosure(date)) {
        return {
            valid: false,
            message: "Il centro è chiuso nella data selezionata."
        };
    }

    const dayOfWeek = new Date(`${date}T12:00:00`).getDay();
    const endMinutes = startMinutes + Number(duration);

    const businessSchedule = settingsApi?.getBusinessSchedule(dayOfWeek);
    const operatorSchedule = settingsApi?.getOperatorSchedule(
        operatorId,
        dayOfWeek
    );

    // CONTROLLO APERTURA CENTRO

    if (!businessSchedule?.isOpen) {
        return {
            allowed: false,
            message: "Il centro è chiuso nel giorno selezionato."
        };
    }

    const businessIntervals = [];

    const businessMorningStart = timeToMinutes(businessSchedule.openingTime);
    const businessMorningEnd = timeToMinutes(businessSchedule.closingTime);

    if (businessMorningStart === null || businessMorningEnd === null) {
        return {
            allowed: false,
            message: "Gli orari di apertura del centro non sono configurati correttamente."
        };
    }

    businessIntervals.push({
        start: businessMorningStart,
        end: businessMorningEnd
    });

    const businessAfternoonStart = timeToMinutes(
        businessSchedule.afternoonOpeningTime
    );

    const businessAfternoonEnd = timeToMinutes(
        businessSchedule.afternoonClosingTime
    );

    if (
        businessAfternoonStart !== null &&
        businessAfternoonEnd !== null
    ) {
        businessIntervals.push({
            start: businessAfternoonStart,
            end: businessAfternoonEnd
        });
    }

    // CONTROLLO TURNO OPERATRICE

    if (!operatorSchedule?.isWorking) {
        return {
            allowed: false,
            message: "L'operatrice selezionata non lavora nel giorno scelto."
        };
    }

    const operatorIntervals = [];

    const operatorMorningStart = timeToMinutes(operatorSchedule.morningStart);
    const operatorMorningEnd = timeToMinutes(operatorSchedule.morningEnd);

    if (operatorMorningStart === null || operatorMorningEnd === null) {
        return {
            allowed: false,
            message: "Gli orari dell'operatrice non sono configurati correttamente."
        };
    }

    operatorIntervals.push({
        start: operatorMorningStart,
        end: operatorMorningEnd
    });

    const operatorAfternoonStart = timeToMinutes(
        operatorSchedule.afternoonStart
    );

    const operatorAfternoonEnd = timeToMinutes(
        operatorSchedule.afternoonEnd
    );

    if (
        operatorAfternoonStart !== null &&
        operatorAfternoonEnd !== null
    ) {
        operatorIntervals.push({
            start: operatorAfternoonStart,
            end: operatorAfternoonEnd
        });
    }

    // VERIFICA ORARI E PAUSE

    const insideBusiness = isInsideInterval(
        startMinutes,
        endMinutes,
        businessIntervals
    );

    const insideOperator = isInsideInterval(
        startMinutes,
        endMinutes,
        operatorIntervals
    );

    // Appuntamento regolarmente disponibile.
    if (insideBusiness && insideOperator) {
        return {
            allowed: true,
            requiresConfirmation: false
        };
    }

    // Fuori dagli orari complessivi del centro.
    if (!isInsideEnvelope(startMinutes, endMinutes, businessIntervals)) {
        return {
            allowed: false,
            message: "L'appuntamento supera gli orari di apertura del centro."
        };
    }

    // Fuori dagli orari complessivi dell'operatrice.
    if (!isInsideEnvelope(startMinutes, endMinutes, operatorIntervals)) {
        return {
            allowed: false,
            message: "L'appuntamento è fuori dal turno di lavoro dell'operatrice."
        };
    }

    // L'appuntamento ricade in una pausa.
    const breaks = [];

    if (!insideBusiness) {
        breaks.push("la pausa del centro");
    }

    if (!insideOperator) {
        breaks.push("la pausa dell'operatrice");
    }

    return {
        allowed: true,
        requiresConfirmation: true,
        message:
            `L'orario selezionato ricade durante ${breaks.join(" e ")}.\n\n` +
            "Vuoi comunque inserire manualmente questo appuntamento?"
    };
}


/*
 * Divide gli appuntamenti in gruppi di intervalli che si sovrappongono.
 * All'interno di ogni gruppo assegna corsie indipendenti.
 * Gli appuntamenti che non si sovrappongono possono riutilizzare
 * la stessa corsia.
 */
function calculateAppointmentLanes(appointments) {
    const sorted = [...appointments].sort((a, b) => {
        return getAppointmentMinutes(a) - getAppointmentMinutes(b);
    });

    const layouts = new Map();
    let cluster = [];
    let clusterEnd = -Infinity;

    function assignClusterLanes(items) {
        if (items.length === 0) return;

        const lanes = [];

        items.forEach(appointment => {
            const start = getAppointmentMinutes(appointment);
            const end = start + Number(appointment.duration);

            let laneIndex = lanes.findIndex(laneEnd => laneEnd <= start);

            if (laneIndex === -1) {
                laneIndex = lanes.length;
                lanes.push(end);
            } else {
                lanes[laneIndex] = end;
            }

            layouts.set(appointment.id, {
                laneIndex,
                laneCount: lanes.length
            });
        });

        const laneCount = lanes.length;

        items.forEach(appointment => {
            const layout = layouts.get(appointment.id);
            layout.laneCount = laneCount;
        });
    }

    sorted.forEach(appointment => {
        const start = getAppointmentMinutes(appointment);
        const end = start + Number(appointment.duration);

        // Se il nuovo appuntamento non si sovrappone al gruppo,
        // chiudiamo il gruppo precedente e ne iniziamo uno nuovo.
        if (cluster.length > 0 && start >= clusterEnd) {
            assignClusterLanes(cluster);
            cluster = [];
            clusterEnd = -Infinity;
        }

        cluster.push(appointment);
        clusterEnd = Math.max(clusterEnd, end);
    });

    assignClusterLanes(cluster);

    return layouts;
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

function createAppointmentElement(appointment, layout = { laneIndex: 0, laneCount: 1 }) {

    const element = document.createElement("div");

    const totalMinutes = getAppointmentMinutes(appointment);
    const startMinutes = START_HOUR * 60;

    const top = ((totalMinutes - startMinutes) / 60) * SLOT_HEIGHT;
    const height = (appointment.duration / 60) * SLOT_HEIGHT;

    const assignedOperator = settingsApi?.getOperatorById(
        appointment.operator
    );

    const operatorColor = getOperatorColor(assignedOperator);

    element.className = "appointment";

    element.style.top = `${top}px`;
    element.style.height = `${Math.max(height - 3, 25)}px`;

    // Posizione e larghezza calcolate in base alle sovrapposizioni.
    element.style.left =
        `calc(${layout.laneIndex * 100 / layout.laneCount}% + 3px)`;

    element.style.width =
        `calc(${100 / layout.laneCount}% - 6px)`;

    element.style.right = "auto";

    // Il colore dell'intero appuntamento dipende dall'operatrice.
    element.style.setProperty("--operator-color", operatorColor);

    element.draggable = true;
    element.style.cursor = "pointer";
    element.dataset.id = appointment.id;

    element.innerHTML = `
        <strong>${escapeCalendarText(appointment.time)} · ${escapeCalendarText(appointment.customer)}</strong>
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
        openAppointmentDetails(appointment);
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

    const appointmentLayouts = calculateAppointmentLanes(dayAppointments);

    dayAppointments.forEach(appointment => {

        const layout = appointmentLayouts.get(appointment.id);

        const element = createAppointmentElement(appointment, layout);

        body.appendChild(element);

    });

    body.addEventListener("dragover", event => {
        event.preventDefault();
        column.classList.add("drag-over");
    });

    body.addEventListener("dragleave", () => {
        column.classList.remove("drag-over");
    });
    
    body.addEventListener("drop", async event => {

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

        const newDate = dateKey(date);

        const newTime =
            `${String(newHours).padStart(2, "0")}:` +
            `${String(newMinutes).padStart(2, "0")}`;

        // Evitiamo aggiornamenti inutili se la posizione non cambia.
        if (appointment.date === newDate && appointment.time === newTime) {
            return;
        }

        // Verifichiamo eventuali sovrapposizioni.
        if (hasOperatorConflict(
            newDate,
            totalMinutes,
            Number(appointment.duration),
            appointment.operator,
            appointment.id
        )) {
            alert(
                "Spostamento non possibile: questa operatrice ha già un appuntamento in quell'orario."
            );
            return;
        }

        const availability = validateScheduleAvailability(
            newDate,
            totalMinutes,
            Number(appointment.duration),
            appointment.operator
        );

        if (!availability.allowed) {
            alert(availability.message);
            return;
        }

        if (
            availability.requiresConfirmation &&
            !confirm(availability.message)
        ) {
            return;
        }

        // Prepariamo i nuovi dati senza modificare ancora lo stato locale.
        const updatedAppointment = {
            ...appointment,
            date: newDate,
            time: newTime
        };

        try {
            // Prima aggiorniamo Supabase.
            const result = await updateCalendarAppointment(updatedAppointment);

            if (!result.success) {
                console.error(
                    "BN: errore durante lo spostamento dell'appuntamento:",
                    result.error
                );

                alert(
                    "Non è stato possibile spostare l'appuntamento nel database.\n\n" +
                    (result.error?.message || "Errore non specificato.")
                );

                return;
            }

            // Solo dopo il successo aggiorniamo lo stato locale.
            Object.assign(appointment, {
                date: newDate,
                time: newTime
            });

            state.draggedAppointmentId = null;

            renderCalendar();

        } catch (error) {
            console.error(
                "BN: errore imprevisto durante lo spostamento:",
                error
            );

            alert(
                "Si è verificato un errore durante lo spostamento dell'appuntamento."
            );
        }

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
        row.addEventListener("click", () => openAppointmentDetails(appointment));
        row.style.cursor = "pointer";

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

            event.className = "month-event";

            event.textContent =
                `${appointment.time} ${appointment.customer}`;

            const assignedOperator = settingsApi?.getOperatorById(
                appointment.operator
            );

            event.style.setProperty(
                "--operator-color",
                getOperatorColor(assignedOperator)
            );

            event.style.borderLeft =
                `3px solid ${getOperatorColor(assignedOperator)}`;
            event.style.cursor = "pointer";
            event.addEventListener("click", clickEvent => {
                clickEvent.stopPropagation();
                openAppointmentDetails(appointment);
            });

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



function openModal(selectedClientId = "", appointment = null) {

    editingAppointmentId = appointment?.id ?? null;
    appointmentForm.reset();

    let selectedClient = selectedClientId
        ? state.clients.find(client => client.id === selectedClientId)
        : null;

    if (appointment) {
        selectedClient = state.clients.find(client =>
            client.id === appointment.clientId
        ) || state.clients.find(client =>
            `${client.firstName} ${client.lastName}`.trim().toLowerCase() ===
            String(appointment.customer).trim().toLowerCase()
        ) || null;
    }

    clientsApi.populateAppointmentCustomerSelect(
        selectedClient?.id ?? selectedClientId
    );

    // Se l'appuntamento dimostrativo non è collegato a un'anagrafica,
    // manteniamo il nominativo originale selezionabile senza inventare una cliente.
    if (appointment && !selectedClient) {
        const legacyCustomerOption = document.createElement("option");
        legacyCustomerOption.value = "__legacy_customer__";
        legacyCustomerOption.textContent = `${appointment.customer} · anagrafica non collegata`;
        customerSelect.appendChild(legacyCustomerOption);
        customerSelect.value = "__legacy_customer__";
    }

    servicesApi.populateAppointmentServiceSelect();

    const service = appointment
        ? state.services.find(item => item.id === appointment.serviceId)
            || state.services.find(item => item.name === appointment.service)
        : null;

    if (appointment) {
        const serviceValue = service?.id ?? "__legacy_service__";
        if (service && !service.active) {
            const inactiveServiceOption = document.createElement("option");
            inactiveServiceOption.value = service.id;
            inactiveServiceOption.textContent = `${service.name} · disattivato`;
            inactiveServiceOption.disabled = true;
            serviceSelect.appendChild(inactiveServiceOption);
        } else if (!service) {
            const legacyServiceOption = document.createElement("option");
            legacyServiceOption.value = serviceValue;
            legacyServiceOption.textContent = appointment.service;
            serviceSelect.appendChild(legacyServiceOption);
        }
        serviceSelect.value = serviceValue;
    }

    renderOperatorSelects();

    if (appointment?.operator) {
        const operator = settingsApi?.getOperatorById(appointment.operator);
        const isActive = getActiveOperators().some(item => item.id === appointment.operator);
        if (operator && !isActive) {
            const inactiveOperatorOption = document.createElement("option");
            inactiveOperatorOption.value = appointment.operator;
            inactiveOperatorOption.textContent = `${getOperatorName(appointment.operator)} · disattivata`;
            inactiveOperatorOption.disabled = true;
            appointmentOperatorSelect.appendChild(inactiveOperatorOption);
        }
        appointmentOperatorSelect.value = appointment.operator;
    }

    // Questi riferimenti sono opzionali perché alcune versioni dell'HTML
    // non assegnano ID dedicati al titolo, alla descrizione e al pulsante.
    // In quel caso usiamo gli elementi già presenti nella modale.
    const modalTitle = document.getElementById("appointment-modal-title")
        || modal.querySelector(".modal-header h2");
    const modalDescription = document.getElementById("appointment-modal-description")
        || modal.querySelector(".modal-header p");
    const saveAppointmentButton = document.getElementById("save-appointment-button")
        || appointmentForm.querySelector('button[type="submit"]');

    if (appointment) {
        document.getElementById("appointment-date").value = appointment.date;
        document.getElementById("appointment-time").value = appointment.time;
        durationSelect.value = appointment.duration;

        // Mantiene il prezzo storico dell'appuntamento.
        appointmentPriceInput.value = appointment.price ?? "";

        document.getElementById("appointment-notes").value = appointment.notes ?? "";

        if (modalTitle) modalTitle.textContent = "Modifica appuntamento";
        if (modalDescription) modalDescription.textContent = "Modifica i dati della prenotazione";
        if (saveAppointmentButton) saveAppointmentButton.textContent = "Salva modifiche";

    } else {
        appointmentPriceInput.value = "";

        if (modalTitle) modalTitle.textContent = "Nuovo appuntamento";
        if (modalDescription) modalDescription.textContent = "Inserisci i dati della prenotazione";
        if (saveAppointmentButton) saveAppointmentButton.textContent = "Salva appuntamento";
    }

    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
}

function closeModal() {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    appointmentForm.reset();
    editingAppointmentId = null;
}

function closeAppointmentDetails() {
    appointmentDetailModal.classList.remove("open");
    appointmentDetailModal.setAttribute("aria-hidden", "true");
    viewingAppointmentId = null;
}

/* ============================================
   ELIMINAZIONE APPUNTAMENTO
============================================ */

async function deleteAppointment() {

    if (!viewingAppointmentId) {
        return;
    }

    const appointment = state.appointments.find(
        item => item.id === viewingAppointmentId
    );

    if (!appointment) {
        closeAppointmentDetails();
        return;
    }

    const confirmed = confirm(
        `Vuoi annullare l'appuntamento di ${appointment.customer} del ${formatAppointmentDate(appointment.date)} alle ${appointment.time}?\n\nL'appuntamento verrà contrassegnato come annullato, ma resterà conservato nello storico della cliente.`
    );

    if (!confirmed) {
        return;
    }

    // Annulla l'appuntamento nel database.
    const result = await deleteCalendarAppointment(viewingAppointmentId);

    if (!result.success) {
        alert("Errore durante l'annullamento dell'appuntamento. Riprova.");
        return;
    }

    // Aggiorna lo stato locale senza eliminare il record.
    appointment.status = "cancelled";

    closeAppointmentDetails();

    renderCalendar();

}

function formatAppointmentPrice(price) {

    if (price === null || price === undefined || price === "") {
        return "Non indicato";
    }

    return new Intl.NumberFormat("it-IT", {
        style: "currency",
        currency: "EUR"
    }).format(Number(price));
}


function formatAppointmentDate(value) {
    if (!value) return "Data non disponibile";
    const date = new Date(`${value}T12:00:00`);
    return new Intl.DateTimeFormat("it-IT", {
        weekday: "long", day: "numeric", month: "long", year: "numeric"
    }).format(date);
}

function getAppointmentStatusLabel(status) {
    const labels = {
        confirmed: "Confermato",
        pending: "In attesa",
        completed: "Completato",
        cancelled: "Annullato",
        unassigned: "Da assegnare"
    };
    return labels[status] ?? status ?? "Non specificato";
}


function openAppointmentDetails(appointment) {
    viewingAppointmentId = appointment.id;

    const endMinutes = Number(appointment.time.slice(0, 2)) * 60
        + Number(appointment.time.slice(3, 5))
        + Number(appointment.duration || 0);

    const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;

    const rows = [
        ["Cliente", appointment.customer || "Non specificata"],
        ["Servizio", appointment.service || "Non specificato"],
        ["Data", formatAppointmentDate(appointment.date)],
        ["Orario", `${appointment.time} – ${endTime}`],
        ["Durata", `${appointment.duration} minuti`],
        ["Prezzo", formatAppointmentPrice(appointment.price)],
        ["Operatrice", getOperatorName(appointment.operator)],
        ["Stato", getAppointmentStatusLabel(appointment.status)]
    ];

    const linkedClient = appointment.clientId
        ? state.clients.find(client => client.id === appointment.clientId)
        : null;

    appointmentDetailContent.innerHTML = rows.map(([label, value]) => `
        <div class="appointment-detail-row">
            <span>${escapeCalendarText(label)}</span>
            <strong>${escapeCalendarText(value)}</strong>
        </div>
    `).join("") + (appointment.notes ? `
        <div class="appointment-detail-notes">
            <span>Note</span>
            <p>${escapeCalendarText(appointment.notes)}</p>
        </div>
    ` : "") + (linkedClient ? `
        <div class="appointment-detail-client-action">
            <button type="button"
                class="secondary-button"
                id="open-client-profile-from-appointment">
                Apri scheda cliente →
            </button>
        </div>
    ` : "");

    const profileButton = document.getElementById(
        "open-client-profile-from-appointment"
    );

    profileButton?.addEventListener("click", () => {
        closeAppointmentDetails();
        clientsApi?.openProfile(appointment.clientId);
    });

    appointmentDetailModal.classList.add("open");
    appointmentDetailModal.setAttribute("aria-hidden", "false");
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

    closeAppointmentDetailButton.addEventListener("click", closeAppointmentDetails);
    appointmentDetailModal.addEventListener("click", event => {
        if (event.target === appointmentDetailModal) closeAppointmentDetails();
    });
    editAppointmentButton.addEventListener("click", () => {
        const appointment = state.appointments.find(item => item.id === viewingAppointmentId);
        if (!appointment) return;
        closeAppointmentDetails();
        openModal("", appointment);
    });

    deleteAppointmentButton.addEventListener("click", deleteAppointment);

    serviceSelect.addEventListener("change", () => {

        const selectedService = servicesApi.getActiveServiceById(
            serviceSelect.value
        );

        if (selectedService) {

            durationSelect.value = selectedService.duration;

            // Nei nuovi appuntamenti proponiamo il prezzo del listino.
            // Negli appuntamenti esistenti conserviamo il prezzo storico.
            if (!editingAppointmentId) {
                appointmentPriceInput.value = selectedService.price ?? "";
            }

        } else {

            durationSelect.value = "";

            if (!editingAppointmentId) {
                appointmentPriceInput.value = "";
            }
        }
    });

    
    appointmentForm.addEventListener("submit", async event => {
        event.preventDefault();

        const existingAppointment = editingAppointmentId
            ? state.appointments.find(item => item.id === editingAppointmentId)
            : null;

        const customerValue = customerSelect.value;
        const selectedClient = state.clients.find(
            client => client.id === customerValue
        );

        const customer = selectedClient
            ? `${selectedClient.firstName} ${selectedClient.lastName}`
            : (customerValue === "__legacy_customer__" && existingAppointment
                ? existingAppointment.customer
                : "");

        const serviceValue = serviceSelect.value;
        const selectedService = state.services.find(
            item => item.id === serviceValue
        );

        const isLegacyService = serviceValue === "__legacy_service__";

        const service = selectedService?.name
            ?? (isLegacyService && existingAppointment
                ? existingAppointment.service
                : "");

        const date = document.getElementById("appointment-date").value;
        const time = document.getElementById("appointment-time").value;
        const duration = Number(durationSelect.value);

        const priceValue = appointmentPriceInput.value.trim();

        const price = priceValue === ""
            ? null
            : Number(priceValue);

        const operator = appointmentOperatorSelect.value;
        const notes = document.getElementById("appointment-notes").value.trim();

        if (!customer || !service || !date || !time || !duration) {
            alert("Compila tutti i campi obbligatori.");
            return;
        }

        if (
            price !== null &&
            (!Number.isFinite(price) || price < 0 || price > 99999999.99)
        ) {
            alert("Inserisci un prezzo valido, maggiore o uguale a zero.");
            appointmentPriceInput.focus();
            return;
        }

        if (!operator) {
            alert("Seleziona un'operatrice.");
            return;
        }

        const operatorIsActive = getActiveOperators().some(
            item => item.id === operator
        );

        if (!operatorIsActive && operator !== existingAppointment?.operator) {
            alert("Non puoi assegnare un nuovo appuntamento a un'operatrice disattivata.");
            return;
        }

        if (
            selectedService &&
            !selectedService.active &&
            selectedService.id !== existingAppointment?.serviceId &&
            selectedService.name !== existingAppointment?.service
        ) {
            alert("Non puoi assegnare un servizio disattivato a un appuntamento.");
            return;
        }

        const [hours, minutes] = time.split(":").map(Number);
        const startMinutes = hours * 60 + minutes;
        const endMinutes = startMinutes + duration;

        if (
            startMinutes < START_HOUR * 60 ||
            endMinutes > END_HOUR * 60
        ) {
            alert("L'appuntamento supera gli orari di apertura del centro.");
            return;
        }

        const hasConflict = hasOperatorConflict(
            date,
            startMinutes,
            duration,
            operator,
            existingAppointment?.id ?? null
        );

        if (hasConflict) {
            alert("Questa operatrice ha già un appuntamento in quell'orario. Scegli un altro orario o un'altra operatrice.");
            return;
        }

        const availability = validateScheduleAvailability(
            date,
            startMinutes,
            duration,
            operator
        );

        if (!availability.allowed) {
            alert(availability.message);
            return;
        }

        if (
            availability.requiresConfirmation &&
            !confirm(availability.message)
        ) {
            return;
        }

        const updatedAppointment = {
            ...(existingAppointment ?? {}),
            id: existingAppointment?.id ?? null,
            date,
            time,
            duration,
            price,
            customer,
            clientId: selectedClient?.id ?? existingAppointment?.clientId ?? null,
            service,
            serviceId: selectedService?.id ?? existingAppointment?.serviceId ?? null,
            operator,
            notes,
            status: existingAppointment?.status ?? "confirmed"
        };

        // Salvataggio su Supabase prima di aggiornare il calendario.
        try {
            let result;

            if (existingAppointment) {
                result = await updateCalendarAppointment(updatedAppointment);
            } else {
                result = await createCalendarAppointment(updatedAppointment);

                if (result.success) {
                    // Utilizziamo l'UUID generato da Supabase.
                    updatedAppointment.id = result.id;
                }
            }

            if (!result.success) {
                console.error(
                    "BN: errore salvataggio appuntamento:",
                    result.error
                );

                alert(
                    "Non è stato possibile salvare l'appuntamento.\n\n" +
                    (result.error?.message || "Errore non specificato.")
                );

                return;
            }

            // Aggiorniamo lo stato locale soltanto dopo il successo.
            if (existingAppointment) {
                const appointmentIndex = state.appointments.findIndex(
                    item => item.id === existingAppointment.id
                );

                if (appointmentIndex === -1) return;

                state.appointments[appointmentIndex] = updatedAppointment;
            } else {
                state.appointments.push(updatedAppointment);
            }

            state.currentDate = new Date(`${date}T12:00:00`);

            closeModal();
            renderCalendar();

        } catch (error) {
            console.error(
                "BN: errore imprevisto durante il salvataggio:",
                error
            );

            alert(
                "Si è verificato un errore durante il salvataggio dell'appuntamento."
            );
        }
    });


    window.addEventListener("resize", () => renderCalendar());

    return {
        render: renderCalendar,
        openForClient: openAppointmentForClient,

        openAppointmentDetailsById: appointmentId => {
            const appointment = state.appointments.find(
                item => item.id === appointmentId
            );

            if (appointment) {
                openAppointmentDetails(appointment);
            }
        }
    };
}


export function openAppointmentForClient(clientId) {
    openModal(clientId);
}
