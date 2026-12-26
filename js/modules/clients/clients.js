
/* ============================================
   BN - NAIL & BEAUTY
   MODULO CLIENTI E SCHEDE CLIENTE
============================================ */

import { state } from "../../core/state.js";
import { hasPermission } from "../../core/permissions.js";
import {
    createClientRecord,
    updateClientRecord,
    deleteClientRecord
} from "../../services/clients-data.js";


const clientsListView = document.getElementById("clients-list-view");
const clientsProfileView = document.getElementById("clients-profile-view");

const clientsTableBody = document.getElementById("clients-table-body");
const clientsEmpty = document.getElementById("clients-empty");
const clientsCount = document.getElementById("clients-count");
const clientSearch = document.getElementById("client-search");

const clientModal = document.getElementById("client-modal");
const clientForm = document.getElementById("client-form");
const clientModalTitle = document.getElementById("client-modal-title");
const customerSelect = document.getElementById("customer-select");

let settingsApi = null;
let onClientSaved = null;
let onBookAppointment = null;
let onOpenAppointment = null;

let activeProfileClientId = null;


/* ============================================
   UTILITÀ
============================================ */

function normalizeSearch(value) {
    return value.trim().toLocaleLowerCase("it-IT");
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

function formatDate(value) {
    if (!value) return "Data non disponibile";

    const date = new Date(`${value}T12:00:00`);

    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return new Intl.DateTimeFormat("it-IT", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(date);
}

function getTodayDateKey() {
    const now = new Date();

    return [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0")
    ].join("-");
}

/*
    La data determina automaticamente lo stato dell'appuntamento.

    - Data futura: confermato.
    - Data odierna: completato.
    - Data passata: completato.
*/
function isAppointmentCompleted(appointment, today) {
    return Boolean(appointment.date && appointment.date <= today);
}

function getAppointmentStatusLabel(appointment, today) {

    if (appointment.status === "cancelled") {
        return "Annullato";
    }

    return isAppointmentCompleted(appointment, today)
        ? "Completato"
        : "Confermato";
}

function getAppointmentStatusClass(appointment, today) {

    if (appointment.status === "cancelled") {
        return "cancelled";
    }

    return isAppointmentCompleted(appointment, today)
        ? "completed"
        : "confirmed";
}

function getOperatorName(operatorId) {
    if (!operatorId) return "Da assegnare";

    return settingsApi?.getOperatorName(operatorId)
        ?? "Operatrice non disponibile";
}

// Converte i dati restituiti da Supabase
// nella struttura utilizzata dal gestionale.
function mapClientFromDatabase(client) {
    return {
        id: client.id,
        firstName: client.first_name,
        lastName: client.last_name,
        phone: client.phone || "",
        email: client.email || ""
    };
}


/* ============================================
   CONTROLLO AUTORIZZAZIONI
============================================ */

function canViewClients() {
    return hasPermission("clients", "view");
}

function canCreateClients() {
    return hasPermission("clients", "create");
}

function canEditClients() {
    return hasPermission("clients", "edit");
}

function canDeleteClients() {
    return hasPermission("clients", "delete");
}

function updateClientPermissionsUI() {

    document.getElementById("add-client-button").hidden =
        !canCreateClients();

    document.getElementById("empty-add-client").hidden =
        !canCreateClients() || state.clients.length > 0;

    document.getElementById("appointment-add-client").hidden =
        !canCreateClients();

    document.getElementById("edit-profile-client").hidden =
        !canEditClients();

    document.getElementById("profile-new-appointment").hidden =
        !hasPermission("calendar", "create");
}


/* ============================================
   VISUALIZZAZIONE ELENCO CLIENTI
============================================ */

export function renderClients() {

    if (!canViewClients()) {
        console.warn("BN: accesso negato alla sezione Clienti.");
        return;
    }

    updateClientPermissionsUI();

    activeProfileClientId = null;

    clientsListView.hidden = false;
    clientsProfileView.hidden = true;

    renderClientList();
}

function renderClientList() {

    const query = normalizeSearch(clientSearch.value);

    const filteredClients = state.clients
        .filter(client => {

            const searchable = [
                client.firstName,
                client.lastName,
                client.phone,
                client.email
            ].join(" ").toLocaleLowerCase("it-IT");

            return searchable.includes(query);
        })
        .sort((a, b) => {
            return a.lastName.localeCompare(b.lastName, "it")
                || a.firstName.localeCompare(b.firstName, "it");
        });

    clientsTableBody.innerHTML = "";

    clientsCount.textContent =
        `${state.clients.length} ${state.clients.length === 1
            ? "cliente registrata"
            : "clienti registrate"}`;

    clientsEmpty.hidden = filteredClients.length > 0;

    clientsEmpty.querySelector("h3").textContent =
        state.clients.length === 0
            ? "Nessuna cliente presente"
            : "Nessun risultato";

    clientsEmpty.querySelector("p").textContent =
        state.clients.length === 0
            ? "Le clienti che aggiungerai compariranno qui."
            : "Prova a modificare i termini della ricerca.";

    document.getElementById("empty-add-client").hidden =
        !canCreateClients() || state.clients.length > 0;

    filteredClients.forEach(client => {

        const row = document.createElement("tr");

        const nameCell = document.createElement("td");
        const nameButton = document.createElement("button");

        nameButton.type = "button";
        nameButton.className = "client-name-link";
        nameButton.textContent = client.firstName;

        nameButton.addEventListener("click", () => {
            openClientProfile(client.id);
        });

        nameCell.appendChild(nameButton);
        row.appendChild(nameCell);

        [
            client.lastName,
            client.phone,
            client.email
        ].forEach(value => {

            const cell = document.createElement("td");
            cell.textContent = value ?? "";

            row.appendChild(cell);
        });

        const actions = document.createElement("td");
        actions.className = "client-row-actions";

        if (canEditClients()) {

            const editButton = document.createElement("button");

            editButton.type = "button";
            editButton.className = "client-action-button";
            editButton.textContent = "Modifica";

            editButton.addEventListener("click", () => {
                openClientModal(client.id);
            });

            actions.appendChild(editButton);
        }

        if (canDeleteClients()) {

            const deleteButton = document.createElement("button");

            deleteButton.type = "button";
            deleteButton.className = "client-action-button delete";
            deleteButton.textContent = "Elimina";

            deleteButton.addEventListener("click", () => {
                deleteClient(client.id);
            });

            actions.appendChild(deleteButton);
        }

        if (actions.children.length > 0) {
            row.appendChild(actions);
        }

        clientsTableBody.appendChild(row);
    });
}


/* ============================================
   SCHEDA CLIENTE
============================================ */

export function openClientProfile(clientId) {

    if (!canViewClients()) {
        console.warn("BN: accesso negato alla scheda cliente.");
        return;
    }

    const client = state.clients.find(item => item.id === clientId);

    if (!client) return;

    const clientsNavigationLink =
        document.querySelector('.nav-link[data-page="clients"]');

    if (clientsNavigationLink) {
        clientsNavigationLink.click();
    }

    renderClientProfile(clientId);
}

function renderClientProfile(clientId) {

    if (!canViewClients()) {
        console.warn("BN: accesso negato alla scheda cliente.");
        return;
    }

    const client = state.clients.find(item => item.id === clientId);

    if (!client) {
        renderClients();
        return;
    }

    activeProfileClientId = clientId;

    clientsListView.hidden = true;
    clientsProfileView.hidden = false;

    const fullName = `${client.firstName} ${client.lastName}`;

    document.getElementById("profile-avatar").textContent =
        `${client.firstName.charAt(0)}${client.lastName.charAt(0)}`.toUpperCase();

    document.getElementById("profile-client-name").textContent = fullName;

    document.getElementById("profile-client-contact").textContent =
        `${client.phone} · ${client.email}`;

    const appointments = state.appointments
        .filter(appointment => appointment.clientId === client.id)
        .sort((a, b) => {
            const first = `${a.date} ${a.time}`;
            const second = `${b.date} ${b.time}`;

            return second.localeCompare(first);
        });

    const today = getTodayDateKey();

    const history = [];
    const upcoming = [];

    appointments.forEach(appointment => {

        if (
            appointment.status === "cancelled" ||
            isAppointmentCompleted(appointment, today)
        ) {
            history.push(appointment);
        } else {
            upcoming.push(appointment);
        }
    }); 

    document.getElementById("profile-total-appointments").textContent =
        appointments.length;

    document.getElementById("profile-upcoming-appointments").textContent =
        upcoming.length;

    document.getElementById("profile-completed-appointments").textContent =
        history.length;

    document.getElementById("profile-upcoming-count").textContent =
        upcoming.length;

    document.getElementById("profile-history-count").textContent =
        history.length;

    renderAppointmentList(
        document.getElementById("profile-upcoming-list"),
        upcoming,
        "Nessun appuntamento futuro.",
        today
    );

    renderAppointmentList(
        document.getElementById("profile-history-list"),
        history,
        "Non sono ancora presenti appuntamenti nello storico.",
        today
    );
}

function renderAppointmentList(
    container,
    appointments,
    emptyMessage,
    today
) {

    container.innerHTML = "";

    if (appointments.length === 0) {

        const empty = document.createElement("p");

        empty.className = "clients-appointments-empty";
        empty.textContent = emptyMessage;

        container.appendChild(empty);

        return;
    }

    appointments.forEach(appointment => {

        const card = document.createElement("article");
        card.className = "client-appointment-card";

        const date = document.createElement("div");
        date.className = "client-appointment-date";

        date.innerHTML = `
            <strong>${escapeHtml(appointment.date.split("-")[2])}</strong>
            <span>${escapeHtml(
                new Intl.DateTimeFormat("it-IT", {
                    month: "short"
                }).format(new Date(`${appointment.date}T12:00:00`))
            )}</span>
        `;

        const details = document.createElement("div");
        details.className = "client-appointment-details";

        const service = document.createElement("strong");

        service.textContent =
            appointment.service || "Servizio non specificato";

        const time = document.createElement("span");

        time.textContent =
            `${appointment.time} · ${appointment.duration} minuti`;

        const operator = document.createElement("span");

        operator.textContent =
            getOperatorName(appointment.operator);

        details.append(service, time, operator);

        const status = document.createElement("span");

        status.className =
            `client-appointment-status ${getAppointmentStatusClass(appointment, today)}`;

        status.textContent =
            getAppointmentStatusLabel(appointment, today);

        const openButton = document.createElement("button");

        openButton.type = "button";
        openButton.className = "client-appointment-open";
        openButton.textContent = "Dettaglio →";

        openButton.addEventListener("click", () => {

            if (typeof onOpenAppointment === "function") {
                onOpenAppointment(appointment.id);
            }
        });

        card.append(date, details, status, openButton);

        container.appendChild(card);
    });
}


/* ============================================
   MENU CLIENTE E PRENOTAZIONI
============================================ */

export function populateAppointmentCustomerSelect(selectedId = "") {

    customerSelect.innerHTML =
        '<option value="">Seleziona una cliente</option>';

    [...state.clients]
        .sort((a, b) => a.lastName.localeCompare(b.lastName, "it")
            || a.firstName.localeCompare(b.firstName, "it"))
        .forEach(client => {

            const option = document.createElement("option");

            option.value = client.id;

            option.textContent =
                `${client.firstName} ${client.lastName} · ${client.email}`;

            customerSelect.appendChild(option);
        });

    customerSelect.value = selectedId;
}


/* ============================================
   MODALE CLIENTE
============================================ */

export function openClientModal(clientId = null, fromAppointment = false) {

    if (clientId && !canEditClients()) {
        console.warn("BN: permesso di modifica cliente mancante.");
        return;
    }

    if (!clientId && !canCreateClients()) {
        console.warn("BN: permesso di creazione cliente mancante.");
        return;
    }

    state.editingClientId = clientId;
    state.returnToAppointmentAfterClientSave = fromAppointment;

    clientForm.reset();

    const client = state.clients.find(item => item.id === clientId);

    clientModalTitle.textContent =
        client ? "Modifica cliente" : "Nuova cliente";

    document.getElementById("save-client-button").textContent =
        client ? "Salva modifiche" : "Salva cliente";

    if (client) {

        document.getElementById("client-first-name").value =
            client.firstName;

        document.getElementById("client-last-name").value =
            client.lastName;

        document.getElementById("client-phone").value =
            client.phone;

        document.getElementById("client-email").value =
            client.email;
    }

    clientModal.classList.add("open");
    clientModal.setAttribute("aria-hidden", "false");
}

function closeClientModal() {

    clientModal.classList.remove("open");
    clientModal.setAttribute("aria-hidden", "true");

    clientForm.reset();

    state.editingClientId = null;
}


/* ============================================
   ELIMINAZIONE CLIENTE
============================================ */

async function deleteClient(clientId) {

    if (!hasPermission("clients", "delete")) {
        alert("Non hai i permessi necessari per eliminare i clienti.");
        return;
    }

    const client = state.clients.find(item => item.id === clientId);

    if (!client) return;

    const hasAppointments = state.appointments.some(
        appointment => appointment.clientId === clientId
    );

    if (hasAppointments) {

        alert(
            "Non è possibile eliminare questo cliente perché sono presenti appuntamenti associati."
        );

        return;
    }

    const confirmed = confirm(
        `Vuoi eliminare definitivamente ${client.firstName} ${client.lastName}?`
    );

    if (!confirmed) return;

    const result = await deleteClientRecord(clientId);

    if (!result.success) {

        alert(
            "Non è stato possibile eliminare il cliente dal database. Riprova."
        );

        return;
    }

    state.clients = state.clients.filter(
        item => item.id !== clientId
    );

    populateAppointmentCustomerSelect();

    renderClientList();
}


/* ============================================
   INIZIALIZZAZIONE MODULO
============================================ */

export function initializeClients({
    settingsApi: settingsFunctions,
    onClientSaved: clientSavedCallback,
    onBookAppointment: bookAppointmentCallback,
    onOpenAppointment: openAppointmentCallback
} = {}) {

    settingsApi = settingsFunctions;
    onClientSaved = clientSavedCallback;
    onBookAppointment = bookAppointmentCallback;
    onOpenAppointment = openAppointmentCallback;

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

        if (event.target === clientModal) {
            closeClientModal();
        }
    });

    clientSearch.addEventListener("input", renderClientList);

    document.getElementById("back-to-clients").addEventListener("click", () => {
        renderClients();
    });

    document.getElementById("edit-profile-client").addEventListener("click", () => {

        if (activeProfileClientId && canEditClients()) {
            openClientModal(activeProfileClientId);
        }
    });

    document.getElementById("profile-new-appointment").addEventListener("click", () => {

        if (
            activeProfileClientId
            && hasPermission("calendar", "create")
            && typeof onBookAppointment === "function"
        ) {
            onBookAppointment(activeProfileClientId);
        }
    });

    clientForm.addEventListener("submit", async event => {

        event.preventDefault();

        const isEditing = Boolean(state.editingClientId);

        if (isEditing && !canEditClients()) {
            alert("Non hai l'autorizzazione per modificare le clienti.");
            return;
        }

        if (!isEditing && !canCreateClients()) {
            alert("Non hai l'autorizzazione per creare nuove clienti.");
            return;
        }

        const firstName =
            document.getElementById("client-first-name").value.trim();

        const lastName =
            document.getElementById("client-last-name").value.trim();

        const phone =
            document.getElementById("client-phone").value.trim();

        const email =
            document.getElementById("client-email").value.trim().toLowerCase();

        if (!firstName || !lastName || !phone || !email) {
            alert("Compila tutti e quattro i campi.");
            return;
        }

        const duplicatePhone = state.clients.find(client =>
            client.phone.replace(/\s+/g, "") === phone.replace(/\s+/g, "")
            && client.id !== state.editingClientId
        );

        if (duplicatePhone && !confirm(
            `Esiste già una cliente con questo numero: ${duplicatePhone.firstName} ${duplicatePhone.lastName}. Vuoi comunque procedere?`
        )) {
            return;
        }

        const duplicateEmail = state.clients.find(client =>
            client.email.trim().toLowerCase() === email
            && client.id !== state.editingClientId
        );

        if (duplicateEmail) {

            alert(
                `Questa email è già associata a ${duplicateEmail.firstName} ${duplicateEmail.lastName}.`
            );

            return;
        }

        const clientData = {
            id: state.editingClientId,
            firstName,
            lastName,
            phone,
            email
        };

        let result;

        try {

            if (isEditing) {
                result = await updateClientRecord(clientData);
            } else {
                result = await createClientRecord(clientData);
            }

            if (!result.success) {

                alert(
                    "Non è stato possibile salvare la cliente nel database.\n\n" +
                    (result.error?.message || "Errore non specificato.")
                );

                return;
            }

        } catch (error) {

            console.error("BN: errore durante il salvataggio della cliente:", error);

            alert(
                "Si è verificato un errore durante il salvataggio della cliente."
            );

            return;
        }

        const savedClient = mapClientFromDatabase(result.data);

        if (isEditing) {

            const clientIndex = state.clients.findIndex(
                client => client.id === state.editingClientId
            );

            if (clientIndex === -1) return;

            state.clients[clientIndex] = savedClient;

            state.appointments.forEach(appointment => {

                if (appointment.clientId === savedClient.id) {
                    appointment.customer = `${firstName} ${lastName}`;
                }
            });

        } else {

            state.clients.push(savedClient);
        }

        const returnToAppointment =
            state.returnToAppointmentAfterClientSave;

        const wasEditingProfile =
            activeProfileClientId === savedClient.id;

        closeClientModal();

        populateAppointmentCustomerSelect(savedClient.id);

        if (returnToAppointment && typeof onClientSaved === "function") {
            onClientSaved(savedClient);
            return;
        }

        if (wasEditingProfile) {
            renderClientProfile(savedClient.id);
        } else {
            renderClientList();
        }
    });

    return {
        render: renderClients,
        renderList: renderClientList,
        populateAppointmentCustomerSelect,
        openClientModal,
        openProfile: openClientProfile
    };
}
