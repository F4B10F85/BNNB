
/* ============================================
   BN - NAIL & BEAUTY
   CALENDAR APPLICATION
============================================ */


/* ============================================
   CONFIGURAZIONE
============================================ */

const START_HOUR = 9;
const END_HOUR = 19;
const SLOT_HEIGHT = 60;

const operators = {
    benedetta: "Benedetta N.",
    sara: "Sara M."
};

let currentDate = new Date();
let currentView = "week";
let operatorFilter = "all";

let draggedAppointmentId = null;


/* ============================================
   DATI DIMOSTRATIVI
   In futuro arriveranno da Supabase.
============================================ */

let appointments = [];
let clients = [];
let editingClientId = null;
let returnToAppointmentAfterClientSave = false;

function getMonday(date) {
    const result = new Date(date);
    const day = result.getDay();

    result.setDate(result.getDate() - (day === 0 ? 6 : day - 1));
    result.setHours(0, 0, 0, 0);

    return result;
}

function addDays(date, amount) {
    const result = new Date(date);
    result.setDate(result.getDate() + amount);
    return result;
}

function dateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function createDemoAppointments() {
    const monday = getMonday(currentDate);

    const demoData = [
        [0, "09:00", 90, "Laura B.", "Manicure", "benedetta"],
        [0, "11:00", 90, "Elena R.", "Ricostruzione unghie", "sara"],
        [0, "14:30", 90, "Giulia P.", "Pedicure", "sara"],

        [1, "09:30", 60, "Martina L.", "Ritocco gel", "benedetta"],
        [1, "15:00", 90, "Chiara M.", "Manicure", "sara"],

        [2, "09:00", 90, "Valentina F.", "Ricostruzione unghie", "sara"],
        [2, "11:00", 60, "Alessia T.", "Manicure", "benedetta"],
        [2, "14:30", 60, "Beatrice G.", "Ritocco gel", "benedetta"],

        [3, "09:30", 90, "Francesca D.", "Pedicure", "sara"],
        [3, "15:00", 90, "Martina L.", "Ricostruzione unghie", "benedetta"],

        [4, "09:00", 90, "Sofia A.", "Manicure", "benedetta"],
        [4, "11:00", 60, "Elena R.", "Ritocco gel", "sara"],
        [4, "15:00", 90, "Laura B.", "Manicure", "benedetta"],

        [5, "09:30", 90, "Chiara M.", "Ricostruzione unghie", "sara"],
        [5, "11:30", 60, "Giulia P.", "Pedicure", "benedetta"]
    ];

    appointments = demoData.map((item, index) => {

        const [day, time, duration, customer, service, operator] = item;

        return {
            id: `demo-${index + 1}`,
            date: dateKey(addDays(monday, day)),
            time,
            duration,
            customer,
            service,
            operator,
            notes: "",
            status: "confirmed"
        };

    });
}

createDemoAppointments();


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
   FORMATTAZIONE DATE
============================================ */

const italianDate = new Intl.DateTimeFormat("it-IT", {
    day: "numeric",
    month: "long",
    year: "numeric"
});

const italianMonth = new Intl.DateTimeFormat("it-IT", {
    month: "long",
    year: "numeric"
});

const italianWeekday = new Intl.DateTimeFormat("it-IT", {
    weekday: "long"
});

/* ============================================
   NAVIGAZIONE TRA LE PAGINE
============================================ */

const navigationLinks = document.querySelectorAll(
    ".navigation [data-page]"
);

const dashboardPage = document.getElementById("dashboard-page");
const calendarPage = document.getElementById("calendar-page");
const clientsPage = document.getElementById("clients-page");

const dashboardCalendarButton = document.getElementById(
    "dashboard-calendar-button"
);


function showPage(pageName) {

    dashboardPage.classList.toggle(
        "active",
        pageName === "dashboard"
    );

    calendarPage.classList.toggle(
        "active",
        pageName === "calendar"
    );

    clientsPage.classList.toggle(
        "active",
        pageName === "clients"
    );

    navigationLinks.forEach(link => {

        link.classList.toggle(
            "active",
            link.dataset.page === pageName
        );

    });

    if (pageName === "calendar") {
        requestAnimationFrame(() => renderCalendar());
    }

    if (pageName === "clients") {
        renderClients();
    }

}


navigationLinks.forEach(link => {

    link.addEventListener("click", event => {

        event.preventDefault();

        showPage(link.dataset.page);

    });

});


dashboardCalendarButton.addEventListener("click", () => {

    showPage("calendar");

});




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

    if (currentView === "week") {

        const monday = getMonday(currentDate);
        const saturday = addDays(monday, 5);

        periodLabel.textContent = formatDateRange(monday, saturday);

    } else if (currentView === "day") {

        periodLabel.textContent = italianDate.format(currentDate);

    } else if (currentView === "month") {

        periodLabel.textContent = italianMonth.format(currentDate);

    } else {

        periodLabel.textContent = italianMonth.format(currentDate);

    }

}


/* ============================================
   APPUNTAMENTI FILTRATI
============================================ */

function getFilteredAppointments() {

    return appointments.filter(appointment => {

        if (operatorFilter === "all") {
            return true;
        }

        return appointment.operator === operatorFilter;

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

    element.innerHTML = `
        <strong>${appointment.time} · ${appointment.customer}</strong>
        <span>${appointment.service}</span>
        <small>${operators[appointment.operator] || "Da assegnare"}</small>
    `;

    element.addEventListener("dragstart", event => {

        draggedAppointmentId = appointment.id;

        event.dataTransfer.setData("text/plain", appointment.id);
        event.dataTransfer.effectAllowed = "move";

    });

    element.addEventListener("dragend", () => {
        draggedAppointmentId = null;
    });

    element.addEventListener("click", event => {

        event.stopPropagation();

        alert(
            `Appuntamento\n\n` +
            `Cliente: ${appointment.customer}\n` +
            `Servizio: ${appointment.service}\n` +
            `Data: ${appointment.date}\n` +
            `Ora: ${appointment.time}\n` +
            `Operatrice: ${operators[appointment.operator] || "Da assegnare"}`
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
            || draggedAppointmentId;

        const appointment = appointments.find(item => item.id === id);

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

    if (currentView === "day") {

        dates = [currentDate];

    } else if (isMobile) {

        dates = [currentDate];

        calendarGrid.classList.add("mobile-day");

    } else {

        const monday = getMonday(currentDate);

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

    const start = currentView === "day"
        ? currentDate
        : getMonday(currentDate);

    const end = currentView === "day"
        ? currentDate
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

        row.innerHTML = `
            <div>
                <strong>${appointment.customer}</strong>
                <span>${appointment.service}</span>
            </div>
            <div>
                <strong>${appointment.time}</strong>
                <span>${appointment.date} · ${operators[appointment.operator] || "Da assegnare"}</span>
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

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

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

            cell.appendChild(event);

        });

        calendarGrid.appendChild(cell);

    }

}


/* ============================================
   RENDER CALENDARIO
============================================ */

function renderCalendar() {

    updatePeriodLabel();

    if (currentView === "week" || currentView === "day") {

        renderTimeCalendar();

    } else if (currentView === "month") {

        renderMonthView();

    } else if (currentView === "list") {

        renderListView();

    }

}


/* ============================================
   CAMBIO VISTA
============================================ */

viewButtons.forEach(button => {

    button.addEventListener("click", () => {

        currentView = button.dataset.view;

        viewButtons.forEach(item => {
            item.classList.remove("active");
        });

        button.classList.add("active");

        renderCalendar();

    });

});


/* ============================================
   NAVIGAZIONE DATE
============================================ */

previousButton.addEventListener("click", () => {

    if (currentView === "day") {
        currentDate = addDays(currentDate, -1);
    } else if (currentView === "month") {
        currentDate.setMonth(currentDate.getMonth() - 1);
    } else {
        currentDate = addDays(currentDate, -7);
    }

    renderCalendar();

});


nextButton.addEventListener("click", () => {

    if (currentView === "day") {
        currentDate = addDays(currentDate, 1);
    } else if (currentView === "month") {
        currentDate.setMonth(currentDate.getMonth() + 1);
    } else {
        currentDate = addDays(currentDate, 7);
    }

    renderCalendar();

});


todayButton.addEventListener("click", () => {

    currentDate = new Date();

    renderCalendar();

});


/* ============================================
   FILTRO OPERATRICE
============================================ */

operatorSelect.addEventListener("change", () => {

    operatorFilter = operatorSelect.value;

    renderCalendar();

});


/* ============================================
   ANAGRAFICA CLIENTI
   Dati dimostrativi in memoria: in seguito
   saranno sostituiti dai dati Supabase.
============================================ */

const clientsTableBody = document.getElementById("clients-table-body");
const clientsEmpty = document.getElementById("clients-empty");
const clientsCount = document.getElementById("clients-count");
const clientSearch = document.getElementById("client-search");

const clientModal = document.getElementById("client-modal");
const clientForm = document.getElementById("client-form");
const clientModalTitle = document.getElementById("client-modal-title");

function normalizeSearch(value) {
    return value.trim().toLocaleLowerCase("it-IT");
}

function renderClients() {
    const query = normalizeSearch(clientSearch.value);

    const filteredClients = clients
        .filter(client => {
            const searchable = [
                client.firstName,
                client.lastName,
                client.phone,
                client.city
            ].join(" ").toLocaleLowerCase("it-IT");

            return searchable.includes(query);
        })
        .sort((a, b) => {
            return a.lastName.localeCompare(b.lastName, "it")
                || a.firstName.localeCompare(b.firstName, "it");
        });

    clientsTableBody.innerHTML = "";
    clientsCount.textContent = `${clients.length} ${clients.length === 1 ? "cliente registrata" : "clienti registrate"}`;

    clientsEmpty.hidden = filteredClients.length > 0;
    clientsEmpty.querySelector("h3").textContent = clients.length === 0
        ? "Nessuna cliente presente"
        : "Nessun risultato";
    clientsEmpty.querySelector("p").textContent = clients.length === 0
        ? "Le clienti che aggiungerai compariranno qui."
        : "Prova a modificare i termini della ricerca.";
    document.getElementById("empty-add-client").hidden = clients.length > 0;

    filteredClients.forEach(client => {
        const row = document.createElement("tr");

        const values = [
            client.firstName,
            client.lastName,
            client.phone,
            client.city
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        const actions = document.createElement("td");
        actions.className = "client-row-actions";

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "client-action-button";
        editButton.textContent = "Modifica";
        editButton.addEventListener("click", () => openClientModal(client.id));

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "client-action-button delete";
        deleteButton.textContent = "Elimina";
        deleteButton.addEventListener("click", () => deleteClient(client.id));

        actions.append(editButton, deleteButton);
        row.appendChild(actions);
        clientsTableBody.appendChild(row);
    });
}

function populateAppointmentCustomerSelect(selectedId = "") {
    customerSelect.innerHTML = '<option value="">Seleziona una cliente</option>';

    [...clients]
        .sort((a, b) => a.lastName.localeCompare(b.lastName, "it")
            || a.firstName.localeCompare(b.firstName, "it"))
        .forEach(client => {
            const option = document.createElement("option");
            option.value = client.id;
            option.textContent = `${client.firstName} ${client.lastName} · ${client.city}`;
            customerSelect.appendChild(option);
        });

    customerSelect.value = selectedId;
}

function openClientModal(clientId = null, fromAppointment = false) {
    editingClientId = clientId;
    returnToAppointmentAfterClientSave = fromAppointment;
    clientForm.reset();

    const client = clients.find(item => item.id === clientId);

    clientModalTitle.textContent = client ? "Modifica cliente" : "Nuova cliente";
    document.getElementById("save-client-button").textContent =
        client ? "Salva modifiche" : "Salva cliente";

    if (client) {
        document.getElementById("client-first-name").value = client.firstName;
        document.getElementById("client-last-name").value = client.lastName;
        document.getElementById("client-phone").value = client.phone;
        document.getElementById("client-city").value = client.city;
    }

    clientModal.classList.add("open");
    clientModal.setAttribute("aria-hidden", "false");
}

function closeClientModal() {
    clientModal.classList.remove("open");
    clientModal.setAttribute("aria-hidden", "true");
    clientForm.reset();
    editingClientId = null;
}

function deleteClient(clientId) {
    const client = clients.find(item => item.id === clientId);
    if (!client) return;

    const hasAppointments = appointments.some(appointment =>
        appointment.clientId === clientId
    );

    if (hasAppointments) {
        alert("Questa cliente è collegata a uno o più appuntamenti e non può essere eliminata.");
        return;
    }

    if (!confirm(`Vuoi eliminare l'anagrafica di ${client.firstName} ${client.lastName}?`)) {
        return;
    }

    clients = clients.filter(item => item.id !== clientId);
    renderClients();
    populateAppointmentCustomerSelect();
}

document.getElementById("add-client-button").addEventListener("click", () => {
    openClientModal();
});

document.getElementById("empty-add-client").addEventListener("click", () => {
    openClientModal();
});

document.getElementById("appointment-add-client").addEventListener("click", () => {
    openClientModal(null, true);
});

document.getElementById("close-client-modal").addEventListener("click", closeClientModal);
document.getElementById("cancel-client-modal").addEventListener("click", closeClientModal);

clientModal.addEventListener("click", event => {
    if (event.target === clientModal) closeClientModal();
});

clientSearch.addEventListener("input", renderClients);

clientForm.addEventListener("submit", event => {
    event.preventDefault();

    const firstName = document.getElementById("client-first-name").value.trim();
    const lastName = document.getElementById("client-last-name").value.trim();
    const phone = document.getElementById("client-phone").value.trim();
    const city = document.getElementById("client-city").value.trim();

    if (!firstName || !lastName || !phone || !city) {
        alert("Compila tutti e quattro i campi.");
        return;
    }

    const duplicatePhone = clients.find(client =>
        client.phone.replace(/\\s+/g, "") === phone.replace(/\\s+/g, "")
        && client.id !== editingClientId
    );

    if (duplicatePhone && !confirm(
        `Esiste già una cliente con questo numero: ${duplicatePhone.firstName} ${duplicatePhone.lastName}. Vuoi comunque procedere?`
    )) {
        return;
    }

    let savedClient;

    if (editingClientId) {
        savedClient = clients.find(client => client.id === editingClientId);
        Object.assign(savedClient, { firstName, lastName, phone, city });
        appointments.forEach(appointment => {
            if (appointment.clientId === savedClient.id) {
                appointment.customer = `${firstName} ${lastName}`;
            }
        });
    } else {
        savedClient = {
            id: `client-${Date.now()}`,
            firstName,
            lastName,
            phone,
            city
        };
        clients.push(savedClient);
    }

    const returnToAppointment = returnToAppointmentAfterClientSave;
    closeClientModal();
    renderClients();
    populateAppointmentCustomerSelect(savedClient.id);

    if (returnToAppointment) {
        modal.classList.add("open");
        modal.setAttribute("aria-hidden", "false");
    }
});


/* ============================================
   MODALE APPUNTAMENTO
============================================ */

function openModal() {

    populateAppointmentCustomerSelect();

    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");

    document.getElementById("appointment-date").value =
        dateKey(currentDate);

}

function closeModal() {

    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");

    appointmentForm.reset();

}

newAppointmentButton.addEventListener("click", openModal);

closeModalButton.addEventListener("click", closeModal);

cancelModalButton.addEventListener("click", closeModal);

modal.addEventListener("click", event => {

    if (event.target === modal) {
        closeModal();
    }

});


/* ============================================
   DURATA AUTOMATICA SERVIZIO
============================================ */

serviceSelect.addEventListener("change", () => {

    const selectedOption =
        serviceSelect.options[serviceSelect.selectedIndex];

    const duration = selectedOption.dataset.duration;

    if (duration) {
        durationSelect.value = duration;
    }

});


/* ============================================
   SALVATAGGIO APPUNTAMENTO DEMO
============================================ */

appointmentForm.addEventListener("submit", event => {

    event.preventDefault();

    const selectedClient = clients.find(client => client.id === customerSelect.value);
    const customer = selectedClient
        ? `${selectedClient.firstName} ${selectedClient.lastName}`
        : "";
    const service = serviceSelect.value;

    const date = document.getElementById("appointment-date").value;
    const time = document.getElementById("appointment-time").value;

    const duration = Number(durationSelect.value);

    const operator =
        document.getElementById("appointment-operator").value;

    const notes =
        document.getElementById("appointment-notes").value.trim();

    if (!customer || !service || !date || !time) {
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

    if (
        startMinutes < START_HOUR * 60 ||
        endMinutes > END_HOUR * 60
    ) {
        alert("L'appuntamento supera gli orari di apertura del centro.");
        return;
    }

    const newAppointment = {
        id: `appointment-${Date.now()}`,
        date,
        time,
        duration,
        customer,
        clientId: selectedClient.id,
        service,
        operator,
        notes,
        status: "confirmed"
    };

    appointments.push(newAppointment);

    currentDate = new Date(`${date}T12:00:00`);

    closeModal();

    renderCalendar();

});


/* ============================================
   AGGIORNAMENTO AL RIDIMENSIONAMENTO
============================================ */

window.addEventListener("resize", () => {

    renderCalendar();

});


/* ============================================
   AVVIO
============================================ */

renderClients();
renderCalendar();
