/* ============================================
   BN - NAIL & BEAUTY
   MODULO ANAGRAFICA CLIENTI
============================================ */

import { state } from "../../core/state.js";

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
const customerSelect = document.getElementById("customer-select");

function normalizeSearch(value) {
    return value.trim().toLocaleLowerCase("it-IT");
}

export function renderClients() {
    const query = normalizeSearch(clientSearch.value);

    const filteredClients = state.clients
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
    clientsCount.textContent = `${state.clients.length} ${state.clients.length === 1 ? "cliente registrata" : "clienti registrate"}`;

    clientsEmpty.hidden = filteredClients.length > 0;
    clientsEmpty.querySelector("h3").textContent = state.clients.length === 0
        ? "Nessuna cliente presente"
        : "Nessun risultato";
    clientsEmpty.querySelector("p").textContent = state.clients.length === 0
        ? "Le clienti che aggiungerai compariranno qui."
        : "Prova a modificare i termini della ricerca.";
    document.getElementById("empty-add-client").hidden = state.clients.length > 0;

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

export function populateAppointmentCustomerSelect(selectedId = "") {
    customerSelect.innerHTML = '<option value="">Seleziona una cliente</option>';

    [...state.clients]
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

export function openClientModal(clientId = null, fromAppointment = false) {
    state.editingClientId = clientId;
    state.returnToAppointmentAfterClientSave = fromAppointment;
    clientForm.reset();

    const client = state.clients.find(item => item.id === clientId);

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
    state.editingClientId = null;
}

function deleteClient(clientId) {
    const client = state.clients.find(item => item.id === clientId);
    if (!client) return;

    const hasAppointments = state.appointments.some(appointment =>
        appointment.clientId === clientId
    );

    if (hasAppointments) {
        alert("Questa cliente è collegata a uno o più appuntamenti e non può essere eliminata.");
        return;
    }

    if (!confirm(`Vuoi eliminare l'anagrafica di ${client.firstName} ${client.lastName}?`)) {
        return;
    }

    state.clients = state.clients.filter(item => item.id !== clientId);
    renderClients();
    populateAppointmentCustomerSelect();
}


export function initializeClients({ onClientSaved } = {}) {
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

        const duplicatePhone = state.clients.find(client =>
            client.phone.replace(/\\s+/g, "") === phone.replace(/\\s+/g, "")
            && client.id !== state.editingClientId
        );

        if (duplicatePhone && !confirm(
            `Esiste già una cliente con questo numero: ${duplicatePhone.firstName} ${duplicatePhone.lastName}. Vuoi comunque procedere?`
        )) {
            return;
        }

        let savedClient;

        if (state.editingClientId) {
            savedClient = state.clients.find(client => client.id === state.editingClientId);
            Object.assign(savedClient, { firstName, lastName, phone, city });
            state.appointments.forEach(appointment => {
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
            state.clients.push(savedClient);
        }

        const returnToAppointment = state.returnToAppointmentAfterClientSave;
        closeClientModal();
        renderClients();
        populateAppointmentCustomerSelect(savedClient.id);

        if (returnToAppointment && typeof onClientSaved === "function") {
            onClientSaved(savedClient);
        }
    });

    return {
        render: renderClients,
        populateAppointmentCustomerSelect,
        openClientModal
    };
}
