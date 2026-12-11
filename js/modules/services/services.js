/* ============================================
   BN - NAIL & BEAUTY
   MODULO ANAGRAFICA SERVIZI
============================================ */

import { state } from "../../core/state.js";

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
const serviceStatusInput = document.getElementById("service-status-input");

function normalizeSearch(value) {
    return value.trim().toLocaleLowerCase("it-IT");
}

function createCell(value) {
    const cell = document.createElement("td");
    cell.textContent = value;
    return cell;
}

export function renderServices() {
    const query = normalizeSearch(servicesSearch.value);

    const filteredServices = [...state.services]
        .filter(service => {
            const searchable = `${service.name} ${service.description}`
                .toLocaleLowerCase("it-IT");
            return searchable.includes(query);
        })
        .sort((a, b) => a.name.localeCompare(b.name, "it"));

    servicesTableBody.innerHTML = "";
    servicesCount.textContent = `${state.services.length} ${state.services.length === 1 ? "servizio registrato" : "servizi registrati"}`;

    servicesEmpty.hidden = filteredServices.length > 0;
    servicesEmpty.querySelector("h3").textContent = state.services.length === 0
        ? "Nessun servizio presente"
        : "Nessun risultato";
    servicesEmpty.querySelector("p").textContent = state.services.length === 0
        ? "Aggiungi i servizi offerti dal centro per renderli disponibili nel Calendario."
        : "Prova a modificare i termini della ricerca.";
    document.getElementById("empty-add-service").hidden = state.services.length > 0;

    filteredServices.forEach(service => {
        const row = document.createElement("tr");
        row.appendChild(createCell(service.name));

        const descriptionCell = createCell(service.description || "—");
        descriptionCell.className = "service-description-cell";
        row.appendChild(descriptionCell);

        row.appendChild(createCell(`${service.duration} min`));

        const statusCell = document.createElement("td");
        const statusBadge = document.createElement("span");
        statusBadge.className = `service-status ${service.active ? "active" : "inactive"}`;
        statusBadge.textContent = service.active ? "Attivo" : "Disattivato";
        statusCell.appendChild(statusBadge);
        row.appendChild(statusCell);

        const actionsCell = document.createElement("td");
        actionsCell.className = "service-row-actions";

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "service-action-button";
        editButton.textContent = "Modifica";
        editButton.addEventListener("click", () => openServiceModal(service.id));

        const statusButton = document.createElement("button");
        statusButton.type = "button";
        statusButton.className = `service-action-button ${service.active ? "deactivate" : "activate"}`;
        statusButton.textContent = service.active ? "Disattiva" : "Attiva";
        statusButton.addEventListener("click", () => toggleServiceStatus(service.id));

        actionsCell.append(editButton, statusButton);
        row.appendChild(actionsCell);
        servicesTableBody.appendChild(row);
    });
}

function openServiceModal(serviceId = null) {
    state.editingServiceId = serviceId;
    serviceForm.reset();

    const service = state.services.find(item => item.id === serviceId);
    serviceModalTitle.textContent = service ? "Modifica servizio" : "Nuovo servizio";
    document.getElementById("save-service-button").textContent = service
        ? "Salva modifiche"
        : "Salva servizio";

    if (service) {
        serviceNameInput.value = service.name;
        serviceDescriptionInput.value = service.description;
        serviceDurationInput.value = service.duration;
        serviceStatusInput.checked = service.active;
    } else {
        serviceStatusInput.checked = true;
    }

    serviceModal.classList.add("open");
    serviceModal.setAttribute("aria-hidden", "false");
    serviceNameInput.focus();
}

function closeServiceModal() {
    serviceModal.classList.remove("open");
    serviceModal.setAttribute("aria-hidden", "true");
    serviceForm.reset();
    state.editingServiceId = null;
}

function toggleServiceStatus(serviceId) {
    const service = state.services.find(item => item.id === serviceId);
    if (!service) return;

    service.active = !service.active;
    renderServices();
}

function saveService(event) {
    event.preventDefault();

    const name = serviceNameInput.value.trim();
    const description = serviceDescriptionInput.value.trim();
    const duration = Number(serviceDurationInput.value);
    const active = serviceStatusInput.checked;

    if (!name || !Number.isInteger(duration) || duration < 5 || duration > 480) {
        alert("Inserisci un nome e una durata valida, compresa tra 5 e 480 minuti.");
        return;
    }

    const duplicate = state.services.find(service =>
        service.name.toLocaleLowerCase("it-IT") === name.toLocaleLowerCase("it-IT")
        && service.id !== state.editingServiceId
    );

    if (duplicate) {
        alert("Esiste già un servizio con questo nome. Modifica il nome oppure aggiorna il servizio esistente.");
        return;
    }

    if (state.editingServiceId) {
        const existingService = state.services.find(service => service.id === state.editingServiceId);
        if (!existingService) return;

        Object.assign(existingService, { name, description, duration, active });
    } else {
        state.services.push({
            id: `service-${Date.now()}`,
            name,
            description,
            duration,
            active
        });
    }

    closeServiceModal();
    renderServices();
}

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
    return state.services.find(service => service.id === serviceId && service.active) || null;
}

export function initializeServices() {
    document.getElementById("add-service-button").addEventListener("click", () => openServiceModal());
    document.getElementById("empty-add-service").addEventListener("click", () => openServiceModal());
    document.getElementById("close-service-modal").addEventListener("click", closeServiceModal);
    document.getElementById("cancel-service-modal").addEventListener("click", closeServiceModal);

    serviceModal.addEventListener("click", event => {
        if (event.target === serviceModal) closeServiceModal();
    });

    servicesSearch.addEventListener("input", renderServices);
    serviceForm.addEventListener("submit", saveService);

    renderServices();

    return {
        render: renderServices,
        populateAppointmentServiceSelect,
        getActiveServiceById
    };
}
