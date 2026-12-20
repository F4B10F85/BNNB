
/* ============================================
   BN - NAIL & BEAUTY
   MODULO ANAGRAFICA SERVIZI
============================================ */

import { state } from "../../core/state.js";
import { hasPermission } from "../../core/permissions.js";

import {
    createServiceRecord,
    updateServiceRecord,
    updateServiceStatusRecord
} from "../../services/services-data.js";

const servicesTableBody = document.getElementById("services-table-body");
const servicesCount = document.getElementById("services-count");
const servicesEmpty = document.getElementById("services-empty");
const servicesSearch = document.getElementById("service-search");

const serviceModal = document.getElementById("service-modal");
const serviceForm = document.getElementById("service-form");
const serviceModalTitle = document.getElementById("service-modal-title");

const serviceNameInput = document.getElementById("service-name-input");
const serviceDescriptionInput = document.getElementById("service-description-input");
const serviceDurationInput = document.getElementById("service-duration-input");
const servicePriceInput = document.getElementById("service-price-input");
const serviceStatusInput = document.getElementById("service-status-input");

/* ============================================
   CONTROLLO PERMESSI
============================================ */

function canViewServices() {
    return hasPermission("services", "view");
}

function canCreateServices() {
    return hasPermission("services", "create");
}

function canEditServices() {
    return hasPermission("services", "edit");
}

function canDeleteServices() {
    return hasPermission("services", "delete");
}

/* ============================================
   AGGIORNAMENTO INTERFACCIA PERMESSI
============================================ */

function updateServicesPermissionsUI() {
    const canCreate = canCreateServices();

    document.getElementById("add-service-button").hidden = !canCreate;

    document.getElementById("empty-add-service").hidden =
        !canCreate || state.services.length > 0;
}

/* ============================================
   FUNZIONI GENERALI
============================================ */

function normalizeSearch(value) {
    return value.trim().toLocaleLowerCase("it-IT");
}

function createCell(value) {
    const cell = document.createElement("td");
    cell.textContent = value;
    return cell;
}

function formatServicePrice(price) {

    if (price === null || price === undefined || price === "") {
        return "—";
    }

    return new Intl.NumberFormat("it-IT", {
        style: "currency",
        currency: "EUR"
    }).format(Number(price));
}

/* ============================================
   VISUALIZZAZIONE SERVIZI
============================================ */

export function renderServices() {

    if (!canViewServices()) {
        servicesTableBody.innerHTML = "";
        servicesCount.textContent = "";
        servicesEmpty.hidden = true;

        console.warn("BN: accesso ai servizi non autorizzato.");
        return;
    }

    updateServicesPermissionsUI();

    const query = normalizeSearch(servicesSearch.value);

    const filteredServices = [...state.services]
        .filter(service => {
            const searchable = `${service.name} ${service.description}`
                .toLocaleLowerCase("it-IT");

            return searchable.includes(query);
        })
        .sort((a, b) => a.name.localeCompare(b.name, "it"));

    servicesTableBody.innerHTML = "";

    servicesCount.textContent =
        `${state.services.length} ${
            state.services.length === 1
                ? "servizio registrato"
                : "servizi registrati"
        }`;

    servicesEmpty.hidden = filteredServices.length > 0;

    servicesEmpty.querySelector("h3").textContent =
        state.services.length === 0
            ? "Nessun servizio presente"
            : "Nessun risultato";

    servicesEmpty.querySelector("p").textContent =
        state.services.length === 0
            ? "Aggiungi i servizi offerti dal centro per renderli disponibili nel Calendario."
            : "Prova a modificare i termini della ricerca.";

    document.getElementById("empty-add-service").hidden =
        !canCreateServices() || state.services.length > 0;

    filteredServices.forEach(service => {

        const row = document.createElement("tr");

        row.appendChild(createCell(service.name));

        const descriptionCell = createCell(service.description || "—");
        descriptionCell.className = "service-description-cell";
        row.appendChild(descriptionCell);

        row.appendChild(createCell(`${service.duration} min`));

        row.appendChild(createCell(formatServicePrice(service.price)));

        const statusCell = document.createElement("td");

        const statusBadge = document.createElement("span");
        statusBadge.className =
            `service-status ${service.active ? "active" : "inactive"}`;

        statusBadge.textContent = service.active
            ? "Attivo"
            : "Disattivato";

        statusCell.appendChild(statusBadge);
        row.appendChild(statusCell);

        const actionsCell = document.createElement("td");
        actionsCell.className = "service-row-actions";

        if (canEditServices()) {

            const editButton = document.createElement("button");

            editButton.type = "button";
            editButton.className = "service-action-button";
            editButton.textContent = "Modifica";

            editButton.addEventListener("click", () => {
                openServiceModal(service.id);
            });

            actionsCell.appendChild(editButton);

            const statusButton = document.createElement("button");

            statusButton.type = "button";

            statusButton.className =
                `service-action-button ${
                    service.active ? "deactivate" : "activate"
                }`;

            statusButton.textContent = service.active
                ? "Disattiva"
                : "Attiva";

            statusButton.addEventListener("click", () => {
                toggleServiceStatus(service.id);
            });

            actionsCell.appendChild(statusButton);
        }

        row.appendChild(actionsCell);

        servicesTableBody.appendChild(row);
    });
}

/* ============================================
   APERTURA MODALE SERVIZIO
============================================ */

function openServiceModal(serviceId = null) {

    if (serviceId && !canEditServices()) {
        console.warn("BN: modifica servizi non autorizzata.");
        return;
    }

    if (!serviceId && !canCreateServices()) {
        console.warn("BN: creazione servizi non autorizzata.");
        return;
    }

    state.editingServiceId = serviceId;

    serviceForm.reset();

    const service = state.services.find(item => item.id === serviceId);

    if (serviceId && !service) {
        state.editingServiceId = null;
        return;
    }

    serviceModalTitle.textContent = service
        ? "Modifica servizio"
        : "Nuovo servizio";

    document.getElementById("save-service-button").textContent =
        service ? "Salva modifiche" : "Salva servizio";

    if (service) {

        serviceNameInput.value = service.name;
        serviceDescriptionInput.value = service.description;
        serviceDurationInput.value = service.duration;
        servicePriceInput.value = service.price ?? "";
        serviceStatusInput.checked = service.active;

    } else {

        servicePriceInput.value = "";
        serviceStatusInput.checked = true;
    }

    serviceModal.classList.add("open");
    serviceModal.setAttribute("aria-hidden", "false");

    serviceNameInput.focus();
}

/* ============================================
   CHIUSURA MODALE SERVIZIO
============================================ */

function closeServiceModal() {

    serviceModal.classList.remove("open");
    serviceModal.setAttribute("aria-hidden", "true");

    serviceForm.reset();

    state.editingServiceId = null;
}

/* ============================================
   ATTIVAZIONE / DISATTIVAZIONE SERVIZIO
============================================ */

async function toggleServiceStatus(serviceId) {

    if (!canEditServices()) {
        console.warn("BN: modifica stato servizio non autorizzata.");
        return;
    }

    const service = state.services.find(item => item.id === serviceId);

    if (!service) return;

    const newStatus = !service.active;

    const result = await updateServiceStatusRecord(
        serviceId,
        newStatus
    );

    if (!result.success) {
        alert("Impossibile aggiornare lo stato del servizio. La modifica non è stata salvata.");
        return;
    }

    // Aggiorniamo lo stato locale solo dopo la conferma del database.
    service.active = newStatus;

    renderServices();
}

/* ============================================
   SALVATAGGIO SERVIZIO
============================================ */

async function saveService(event) {

    event.preventDefault();

    const isEditing = Boolean(state.editingServiceId);

    if (isEditing && !canEditServices()) {
        alert("Non hai i permessi necessari per modificare i servizi.");
        return;
    }

    if (!isEditing && !canCreateServices()) {
        alert("Non hai i permessi necessari per creare nuovi servizi.");
        return;
    }

    const name = serviceNameInput.value.trim();
    const description = serviceDescriptionInput.value.trim();
    const duration = Number(serviceDurationInput.value);
    const active = serviceStatusInput.checked;

    const priceValue = servicePriceInput.value.trim();
    const price = priceValue === "" ? null : Number(priceValue);

    if (!name || !Number.isInteger(duration) || duration < 5 || duration > 480) {
        alert("Inserisci un nome e una durata valida, compresa tra 5 e 480 minuti.");
        return;
    }

    if (
        price !== null &&
        (!Number.isFinite(price) || price < 0 || price > 99999999.99)
    ) {
        alert("Inserisci un prezzo valido, compreso tra 0 e 99.999.999,99 €.");
        return;
    }

    const duplicate = state.services.find(service =>
        service.name.toLocaleLowerCase("it-IT") ===
            name.toLocaleLowerCase("it-IT")
        && service.id !== state.editingServiceId
    );

    if (duplicate) {
        alert("Esiste già un servizio con questo nome. Modifica il nome oppure aggiorna il servizio esistente.");
        return;
    }

    const serviceData = {
        name,
        description,
        duration,
        price,
        active
    };

    let result;

    if (isEditing) {

        const existingService = state.services.find(
            service => service.id === state.editingServiceId
        );

        if (!existingService) return;

        result = await updateServiceRecord({
            id: existingService.id,
            ...serviceData
        });

    } else {

        result = await createServiceRecord(serviceData);
    }

    // In caso di errore il modulo non modifica lo stato locale
    // e lascia aperta la finestra per consentire un nuovo tentativo.
    if (!result.success) {
        alert("Impossibile salvare il servizio nel database. Controlla la connessione e riprova.");
        return;
    }

    if (isEditing) {

        const existingService = state.services.find(
            service => service.id === state.editingServiceId
        );

        Object.assign(existingService, result.data);

    } else {

        state.services.push(result.data);
    }

    closeServiceModal();

    renderServices();

    populateAppointmentServiceSelect();
}

/* ============================================
   SERVIZI DISPONIBILI NEL CALENDARIO
============================================ */

export function populateAppointmentServiceSelect(selectedServiceId = "") {

    const serviceSelect = document.getElementById("service-name");

    const activeServices = state.services
        .filter(service => service.active)
        .sort((a, b) => a.name.localeCompare(b.name, "it"));

    serviceSelect.innerHTML = "";

    const placeholder = document.createElement("option");

    placeholder.value = "";

    placeholder.textContent = activeServices.length > 0
        ? "Seleziona un servizio"
        : "Nessun servizio attivo";

    serviceSelect.appendChild(placeholder);

    activeServices.forEach(service => {

        const option = document.createElement("option");

        option.value = service.id;
        option.textContent = service.name;

        serviceSelect.appendChild(option);
    });

    serviceSelect.disabled = activeServices.length === 0;

    serviceSelect.value = selectedServiceId;

    const help = document.getElementById("service-select-help");

    help.hidden = activeServices.length > 0;
}

export function getActiveServiceById(serviceId) {

    return state.services.find(
        service => service.id === serviceId && service.active
    ) || null;
}

/* ============================================
   INIZIALIZZAZIONE MODULO SERVIZI
============================================ */

export function initializeServices() {

    document.getElementById("add-service-button")
        .addEventListener("click", () => openServiceModal());

    document.getElementById("empty-add-service")
        .addEventListener("click", () => openServiceModal());

    document.getElementById("close-service-modal")
        .addEventListener("click", closeServiceModal);

    document.getElementById("cancel-service-modal")
        .addEventListener("click", closeServiceModal);

    serviceModal.addEventListener("click", event => {

        if (event.target === serviceModal) {
            closeServiceModal();
        }
    });

    servicesSearch.addEventListener("input", renderServices);

    serviceForm.addEventListener("submit", saveService);

    window.addEventListener("bn:permissions-loaded", () => {
        renderServices();
    });

    window.addEventListener("bn:permissions-cleared", () => {

        servicesTableBody.innerHTML = "";
        servicesCount.textContent = "";
        servicesEmpty.hidden = true;

        closeServiceModal();

        updateServicesPermissionsUI();
    });

    renderServices();

    return {
        render: renderServices,
        populateAppointmentServiceSelect,
        getActiveServiceById
    };
}
