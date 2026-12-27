
/* ============================================
   BN - NAIL & BEAUTY
   MODULO IMPOSTAZIONI

   Gestisce:
   - Categorie magazzino
   - Unità di misura
   - Ruoli operativi
   - Operatrici

   I dati sono temporaneamente in memoria.
   In una fase successiva saranno salvati su Supabase.
============================================ */

import {
    loadInventoryCategories,
    createInventoryCategory,
    updateInventoryCategory,
    updateInventoryCategoryStatus,
    loadInventoryUnits,
    createInventoryUnit,
    updateInventoryUnit,
    updateInventoryUnitStatus,
    createOperatorRole,
    updateOperatorRole,
    updateOperatorRoleStatus,
    deleteOperatorRole,
    createOperator,
    updateOperator,
    updateOperatorStatus,
    deleteOperator,
    loadBusinessSchedules,
    saveBusinessSchedule,
    loadOperatorSchedules,
    saveOperatorSchedule,
    loadBusinessClosures,
    createBusinessClosure,
    deleteBusinessClosure,
    checkAppointmentsForClosure
} from "../../services/settings-data.js";

const DEFAULT_CATEGORIES = [
    "Prodotti per unghie",
    "Materiali monouso",
    "Prodotti per manicure e pedicure",
    "Prodotti per pulizia e igiene",
    "Attrezzature",
    "Altro"
];

const DEFAULT_UNITS = [
    "pezzi",
    "confezioni",
    "ml",
    "litri",
    "grammi",
    "chilogrammi"
];

const DEFAULT_ROLES = [
    { id: "role-owner", name: "Titolare", active: true },
    { id: "role-employee", name: "Dipendente", active: true }
];

const DEFAULT_OPERATORS = [
    {
        id: "benedetta",
        firstName: "Benedetta",
        lastName: "N.",
        roleId: "role-owner",
        color: "#D49AA8",
        active: true
    },
    {
        id: "sara",
        firstName: "Sara",
        lastName: "M.",
        roleId: "role-employee",
        color: "#A89ABC",
        active: true
    }
];

export function initializeSettings() {

    // ----------------------------------------
    // DATI INIZIALI
    // ----------------------------------------

    const categories = DEFAULT_CATEGORIES.map((name, index) => ({
        id: `category-${index + 1}`,
        name,
        active: true
    }));

    const units = DEFAULT_UNITS.map((name, index) => ({
        id: `unit-${index + 1}`,
        name,
        active: true
    }));

    const roles = DEFAULT_ROLES.map(role => ({ ...role }));

    const operators = DEFAULT_OPERATORS.map(operator => ({ ...operator }));

    let editing = null;

    // ----------------------------------------
    // ORARI E DISPONIBILITÀ
    // ----------------------------------------

    const DAYS = [
        { id: 1, name: "Lunedì", short: "Lun" },
        { id: 2, name: "Martedì", short: "Mar" },
        { id: 3, name: "Mercoledì", short: "Mer" },
        { id: 4, name: "Giovedì", short: "Gio" },
        { id: 5, name: "Venerdì", short: "Ven" },
        { id: 6, name: "Sabato", short: "Sab" },
        { id: 0, name: "Domenica", short: "Dom" }
    ];

    let businessSchedules = [];
    let businessClosures = [];
    let operatorSchedules = {};
    let selectedOperatorDays = {};

    // I moduli collegati possono iscriversi alle modifiche.
    const subscribers = new Set();

    // Compatibilità con il vecchio setOnChange utilizzato dal Magazzino.
    let legacyCallback = null;

    const $ = id => document.getElementById(id);

    const modal = $("settings-option-modal");
    const form = $("settings-option-form");
    const fieldsContainer = $("settings-option-fields");

    // ----------------------------------------
    // FUNZIONI GENERALI
    // ----------------------------------------

    function escapeHtml(value = "") {
        return String(value).replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function getCollection(type) {
        const collections = {
            category: categories,
            unit: units,
            role: roles,
            operator: operators
        };

        return collections[type] ?? [];
    }

    function getLabel(type) {
        const labels = {
            category: "categoria",
            unit: "unità di misura",
            role: "ruolo operativo",
            operator: "operatrice"
        };

        return labels[type] ?? "voce";
    }

    function notifyChange(change) {
        if (typeof legacyCallback === "function") {
            legacyCallback(change);
        }

        subscribers.forEach(callback => {
            try {
                callback(change);
            } catch (error) {
                console.error("Errore nell'aggiornamento di un modulo:", error);
            }
        });
    }

    function isDuplicateName(collection, name, excludedId = null) {
        const normalizedName = name.trim().toLocaleLowerCase("it");

        return collection.some(item =>
            item.id !== excludedId &&
            item.name?.trim().toLocaleLowerCase("it") === normalizedName
        );
    }

    function getOperatorNameFromData(operator) {
        if (!operator) return "Operatrice non disponibile";

        return `${operator.firstName} ${operator.lastName}`.trim();
    }

    // ----------------------------------------
    // RENDERING: CATEGORIE E UNITÀ
    // ----------------------------------------

    function renderSimpleCollection(type) {

        const collection = getCollection(type);

        const containerId = type === "category"
            ? "settings-categories-list"
            : "settings-units-list";

        const countId = type === "category"
            ? "settings-categories-count"
            : "settings-units-count";

        const container = $(containerId);
        const count = $(countId);

        if (!container || !count) return;

        const activeCount = collection.filter(item => item.active).length;

        count.textContent =
            `${activeCount} ${activeCount === 1 ? "voce attiva" : "voci attive"}`;

        container.innerHTML = collection.map(item => `
            <article class="settings-option-row">

                <div class="settings-option-info">
                    <strong>${escapeHtml(item.name)}</strong>

                    ${item.active
                        ? '<span class="settings-status active">Attiva</span>'
                        : '<span class="settings-status inactive">Disattivata</span>'}
                </div>

                <div class="settings-option-actions">

                    <button type="button"
                        class="settings-icon-button"
                        data-settings-action="edit"
                        data-type="${type}"
                        data-id="${item.id}"
                        aria-label="Modifica ${escapeHtml(item.name)}"
                        title="Modifica">✎</button>

                    <button type="button"
                        class="settings-text-button"
                        data-settings-action="toggle"
                        data-type="${type}"
                        data-id="${item.id}">
                        ${item.active ? "Disattiva" : "Riattiva"}
                    </button>

                </div>

            </article>
        `).join("");
    }

    // ----------------------------------------
    // RENDERING: RUOLI
    // ----------------------------------------

    function renderRoles() {

        const container = $("settings-roles-list");
        const count = $("settings-roles-count");

        if (!container || !count) return;

        const activeCount = roles.filter(role => role.active).length;

        count.textContent =
            `${activeCount} ${activeCount === 1 ? "ruolo attivo" : "ruoli attivi"}`;

        container.innerHTML = roles.map(role => {

            const assignedCount = operators.filter(operator =>
                operator.roleId === role.id
            ).length;

            return `
                <article class="settings-option-row">

                    <div class="settings-option-info">
                        <strong>${escapeHtml(role.name)}</strong>

                        <span class="settings-secondary-info">
                            ${assignedCount} ${assignedCount === 1 ? "operatrice associata" : "operatrici associate"}
                        </span>

                        ${role.active
                            ? '<span class="settings-status active">Attivo</span>'
                            : '<span class="settings-status inactive">Disattivato</span>'}
                    </div>

                    <div class="settings-option-actions">

                        <button type="button"
                            class="settings-icon-button"
                            data-settings-action="edit"
                            data-type="role"
                            data-id="${role.id}"
                            aria-label="Modifica ${escapeHtml(role.name)}"
                            title="Modifica">✎</button>

                        <button type="button"
                            class="settings-text-button"
                            data-settings-action="toggle"
                            data-type="role"
                            data-id="${role.id}">
                            ${role.active ? "Disattiva" : "Riattiva"}
                        </button>

                        <button type="button"
                            class="settings-text-button"
                            data-settings-action="delete"
                            data-type="role"
                            data-id="${role.id}">
                            Elimina
                        </button>

                    </div>

                </article>
            `;
        }).join("");
    }

    // ----------------------------------------
    // RENDERING: OPERATRICI
    // ----------------------------------------

    function renderOperators() {

        const container = $("settings-operators-list");
        const count = $("settings-operators-count");

        if (!container || !count) return;

        const activeCount = operators.filter(operator => operator.active).length;

        count.textContent =
            `${activeCount} ${activeCount === 1 ? "operatrice attiva" : "operatrici attive"}`;

        container.innerHTML = operators.map(operator => {

            const role = roles.find(item => item.id === operator.roleId);
            const fullName = getOperatorNameFromData(operator);

            return `
                <article class="settings-option-row settings-operator-row">

                    <div class="settings-operator-color"
                        style="--operator-color: ${escapeHtml(operator.color)}">
                        ${escapeHtml(
                            (operator.firstName?.trim().charAt(0) ?? "") +
                            (operator.lastName?.trim().charAt(0) ?? "")
                        ).toUpperCase()}
                    </div>

                    <div class="settings-option-info">
                        <strong>${escapeHtml(fullName)}</strong>

                        <span class="settings-secondary-info">
                            ${escapeHtml(role?.name ?? "Ruolo non disponibile")}
                        </span>

                        ${operator.active
                            ? '<span class="settings-status active">Attiva</span>'
                            : '<span class="settings-status inactive">Disattivata</span>'}
                    </div>

                    <div class="settings-option-actions">

                        <button type="button"
                            class="settings-icon-button"
                            data-settings-action="edit"
                            data-type="operator"
                            data-id="${operator.id}"
                            aria-label="Modifica ${escapeHtml(fullName)}"
                            title="Modifica">✎</button>

                        <button type="button"
                            class="settings-text-button"
                            data-settings-action="toggle"
                            data-type="operator"
                            data-id="${operator.id}">
                            ${operator.active ? "Disattiva" : "Riattiva"}
                        </button>

                        <button type="button"
                            class="settings-text-button"
                            data-settings-action="delete"
                            data-type="operator"
                            data-id="${operator.id}">
                            Elimina
                        </button>

                    </div>

                </article>
            `;
        }).join("");
    }


    // ----------------------------------------
    // ORARI DEL CENTRO
    // ----------------------------------------

    function getDefaultBusinessSchedules() {
        return DAYS.map(day => ({
            id: null,
            dayOfWeek: day.id,
            isOpen: false,
            openingTime: "09:00",
            closingTime: "13:00",
            afternoonOpeningTime: "14:00",
            afternoonClosingTime: "18:00"
        }));
    }

    function renderBusinessSchedules() {
        const container = $("settings-business-schedule-list");
        if (!container) return;

        container.innerHTML = DAYS.map(day => {
            const schedule = businessSchedules.find(
                item => item.dayOfWeek === day.id
            );

            if (!schedule) return "";

            return `
                <article class="settings-business-day ${schedule.isOpen ? "" : "settings-schedule-closed"}"
                    data-business-day="${day.id}">

                    <strong class="settings-business-day-name">
                        ${day.name}
                    </strong>

                    <label>
                        <input type="checkbox"
                            data-business-open="${day.id}"
                            ${schedule.isOpen ? "checked" : ""}>
                        Aperto
                    </label>

                    <div class="settings-schedule-fields">

                        <div class="settings-time-field">
                            <label> Apertura </label>
                            <input type="time"
                                data-business-field="openingTime"
                                value="${schedule.openingTime ?? ""}"
                                ${!schedule.isOpen ? "disabled" : ""}>
                        </div>

                        <div class="settings-time-field">
                            <label> Chiusura mattina </label>
                            <input type="time"
                                data-business-field="closingTime"
                                value="${schedule.closingTime ?? ""}"
                                ${!schedule.isOpen ? "disabled" : ""}>
                        </div>

                        <div class="settings-time-field">
                            <label> Riapertura </label>
                            <input type="time"
                                data-business-field="afternoonOpeningTime"
                                value="${schedule.afternoonOpeningTime ?? ""}"
                                ${!schedule.isOpen ? "disabled" : ""}>
                        </div>

                        <div class="settings-time-field">
                            <label> Chiusura </label>
                            <input type="time"
                                data-business-field="afternoonClosingTime"
                                value="${schedule.afternoonClosingTime ?? ""}"
                                ${!schedule.isOpen ? "disabled" : ""}>
                        </div>

                    </div>
                </article>
            `;
        }).join("");
    }

// Gestisce i pulsanti della sezione chiusure straordinarie.
function initializeBusinessClosureEvents() {

    const container = document.getElementById("settings-business-closures");

    if (!container) return;

    container.addEventListener("click", async (event) => {

        const addButton = event.target.closest("#settings-add-closure");

        if (addButton) {
            const dateInput = container.querySelector("#settings-closure-date");

            await handleBusinessClosureCreate(dateInput.value);
            return;
        }

        const deleteButton = event.target.closest("[data-delete-closure]");

        if (deleteButton) {
            await handleBusinessClosureDelete(deleteButton.dataset.deleteClosure);
        }
    });
}

// Visualizza le chiusure straordinarie del centro.
function renderBusinessClosures() {

    const container = document.getElementById("settings-business-closures");

    if (!container) return;

    const sortedClosures = [...businessClosures].sort(
        (a, b) => a.closureDate.localeCompare(b.closureDate)
    );

    container.innerHTML = `
        <div class="settings-closure-form">
            <input
                type="date"
                id="settings-closure-date"
                aria-label="Data di chiusura straordinaria"
            >
            <button
                type="button"
                id="settings-add-closure"
                class="btn-primary"
            >
                + AGGIUNGI
            </button>
        </div>

        <div class="settings-closure-list">
            ${
                sortedClosures.length
                    ? sortedClosures.map(closure => {
                        const [year, month, day] = closure.closureDate.split("-");
                        return `
                            <div class="settings-closure-item">
                                <span>${day}/${month}/${year}</span>
                                <button
                                    type="button"
                                    data-delete-closure="${closure.id}"
                                    class="btn-secondary"
                                >
                                    ELIMINA
                                </button>
                            </div>
                        `;
                    }).join("")
                    : '<p class="settings-empty-message">Nessuna chiusura straordinaria programmata.</p>'
            }
        </div>
    `;
}

    async function handleBusinessScheduleChange(dayOfWeek, field, value) {
        const schedule = businessSchedules.find(
            item => item.dayOfWeek === dayOfWeek
        );

        if (!schedule) return;

        const updatedSchedule = {
            ...schedule,
            [field]: value
        };

        // Se il centro viene aperto, assegna orari predefiniti
        // se non sono già presenti.
        if (field === "isOpen" && value === true) {
            updatedSchedule.openingTime ||= "09:00";
            updatedSchedule.closingTime ||= "13:00";
            updatedSchedule.afternoonOpeningTime ||= "14:00";
            updatedSchedule.afternoonClosingTime ||= "18:00";
        }

        // Se il centro viene chiuso, elimina gli orari.
        if (field === "isOpen" && value === false) {
            updatedSchedule.openingTime = null;
            updatedSchedule.closingTime = null;
            updatedSchedule.afternoonOpeningTime = null;
            updatedSchedule.afternoonClosingTime = null;
        }

        const result = await saveBusinessSchedule(updatedSchedule);

        if (!result.success) {
            console.error("ERRORE SALVATAGGIO ORARI:", result.error);

            alert(
                "Errore Supabase: " +
                (result.error?.message || result.message || "Errore non identificato.")
            );

            renderBusinessSchedules();
            
            return;
        }

        Object.assign(schedule, {
            id: result.data.id,
            dayOfWeek: result.data.day_of_week,
            isOpen: result.data.is_open,
            openingTime: result.data.opening_time,
            closingTime: result.data.closing_time,
            afternoonOpeningTime: result.data.afternoon_opening_time,
            afternoonClosingTime: result.data.afternoon_closing_time
        });

        renderBusinessSchedules();
        notifyChange({
            type: "businessSchedule",
            action: "update",
            dayOfWeek
        });
    }

    // ============================================
    // CHIUSURE STRAORDINARIE
    // ============================================

    async function handleBusinessClosureCreate(closureDate) {

        if (!closureDate) return;

        // Verifica che il centro sia normalmente aperto quel giorno.
        const dayOfWeek = new Date(`${closureDate}T12:00:00`).getDay();
        const businessSchedule = businessSchedules.find(
            item => item.dayOfWeek === dayOfWeek
        );

        if (!businessSchedule?.isOpen) {
            alert("Non puoi inserire una chiusura in un giorno in cui il centro è già normalmente chiuso.");
            return;
        }

        // Controlla se nella data esistono già appuntamenti.
        const appointmentsCheck = await checkAppointmentsForClosure(closureDate);

        if (!appointmentsCheck.success) {
            alert("Impossibile verificare gli appuntamenti presenti. Chiusura non inserita.");
            return;
        }

        // Se ci sono appuntamenti, chiedi conferma alla titolare.
        if (appointmentsCheck.count > 0) {
            const confirmed = confirm(
                `Attenzione: nella data selezionata sono già presenti ${appointmentsCheck.count} appuntamenti.\n\nLa chiusura verrà inserita, ma gli appuntamenti esistenti NON saranno cancellati.\n\nVuoi procedere comunque?`
            );

            if (!confirmed) return;
        }

        const result = await createBusinessClosure(closureDate);

        if (!result.success) {
            alert("Impossibile aggiungere la chiusura. La data potrebbe essere già presente.");
            return;
        }

        businessClosures.push(result.data);
        businessClosures.sort((a, b) =>
            a.closureDate.localeCompare(b.closureDate)
        );

        renderBusinessClosures();

        notifyChange({
            type: "businessClosure",
            action: "create",
            closureDate
        });
    }


    async function handleBusinessClosureDelete(closureId) {

        const confirmed = confirm(
            "Vuoi eliminare questa chiusura straordinaria?"
        );

        if (!confirmed) return;

        const result = await deleteBusinessClosure(closureId);

        if (!result.success) {
            alert("Impossibile eliminare la chiusura straordinaria.");
            return;
        }

        businessClosures = businessClosures.filter(
            item => item.id !== closureId
        );

        renderBusinessClosures();

        notifyChange({
            type: "businessClosure",
            action: "delete",
            closureId
        });
    }

    function initializeBusinessScheduleEvents() {
        const container = $("settings-business-schedule-list");

        if (!container) return;

        container.addEventListener("change", event => {
            const dayElement = event.target.closest("[data-business-day]");
            if (!dayElement) return;

            const dayOfWeek = Number(dayElement.dataset.businessDay);

            if (event.target.matches("[data-business-open]")) {
                handleBusinessScheduleChange(
                    dayOfWeek,
                    "isOpen",
                    event.target.checked
                );
                return;
            }

            const field = event.target.dataset.businessField;

            if (field) {
                handleBusinessScheduleChange(
                    dayOfWeek,
                    field,
                    event.target.value
                );
            }
        });
    }


    async function loadSchedulesData() {
        const result = await loadBusinessSchedules();

        if (!result.success) {
            throw new Error("Impossibile caricare gli orari del centro.");
        }

        const savedSchedules = result.data ?? [];

        businessSchedules = getDefaultBusinessSchedules().map(defaultSchedule => {
            const saved = savedSchedules.find(
                item => item.dayOfWeek === defaultSchedule.dayOfWeek
            );

            return saved
                ? { ...defaultSchedule, ...saved }
                : defaultSchedule;
        });

        renderBusinessSchedules();
    }



    function getOperatorSchedule(operatorId, dayOfWeek) {
        return operatorSchedules[operatorId]?.find(
            item => item.dayOfWeek === dayOfWeek
        );
    }

    function renderOperatorSchedules() {

        const container = $("settings-operator-schedule-list");
        if (!container) return;

        container.innerHTML = operators
            .filter(operator => operator.active)
            .map(operator => {

                const days = operatorSchedules[operator.id] || [];
                const selectedDay = selectedOperatorDays[operator.id] ?? 1;

                const schedule = getOperatorSchedule(
                    operator.id,
                    selectedDay
                );

                if (!schedule) return "";

                return `
                    <article class="settings-operator-schedule-card">

                        <header class="settings-panel-heading">
                            <div>
                                <h3>${escapeHtml(getOperatorNameFromData(operator))}</h3>
                                <p>Disponibilità settimanale</p>
                            </div>
                        </header>

                        <div class="settings-operator-day-tabs">
                            ${DAYS.map(day => {
                                const daySchedule = getOperatorSchedule(
                                    operator.id,
                                    day.id
                                );

                                return `
                                    <button type="button"
                                        class="settings-operator-day-button
                                        ${selectedDay === day.id ? "active" : ""}
                                        ${daySchedule?.isWorking ? "working" : ""}"
                                        data-operator-day="${day.id}"
                                        data-operator-id="${operator.id}">
                                        ${day.short}
                                    </button>
                                `;
                            }).join("")}
                        </div>

                        <div class="settings-operator-day-editor"
                            data-operator-editor="${operator.id}"
                            data-day="${selectedDay}">

                            <label class="settings-schedule-working">
                                <input type="checkbox"
                                    data-operator-working
                                    ${schedule.isWorking ? "checked" : ""}>
                                Giorno lavorativo
                            </label>

                            <div class="settings-schedule-fields">

                                <div class="settings-time-field">
                                    <label>Inizio mattina</label>
                                    <input type="time"
                                        data-operator-field="morningStart"
                                        value="${schedule.morningStart ?? ""}"
                                        ${!schedule.isWorking ? "disabled" : ""}>
                                </div>

                                <div class="settings-time-field">
                                    <label>Fine mattina</label>
                                    <input type="time"
                                        data-operator-field="morningEnd"
                                        value="${schedule.morningEnd ?? ""}"
                                        ${!schedule.isWorking ? "disabled" : ""}>
                                </div>

                            </div>

                            <label class="settings-schedule-working">
                                <input type="checkbox"
                                    data-operator-break
                                    ${schedule.breakStart && schedule.breakEnd ? "checked" : ""}
                                    ${!schedule.isWorking ? "disabled" : ""}>
                                Prevede pausa pranzo
                            </label>

                            <div class="settings-schedule-fields"
                                data-operator-break-fields
                                ${!schedule.isWorking || !schedule.breakStart ? 'hidden' : ""}>

                                <div class="settings-time-field">
                                    <label>Inizio pausa</label>
                                    <input type="time"
                                        data-operator-field="breakStart"
                                        value="${schedule.breakStart ?? ""}">
                                </div>

                                <div class="settings-time-field">
                                    <label>Fine pausa</label>
                                    <input type="time"
                                        data-operator-field="breakEnd"
                                        value="${schedule.breakEnd ?? ""}">
                                </div>

                            </div>

                            <div class="settings-schedule-fields"
                                data-operator-afternoon-fields
                                ${!schedule.isWorking || !schedule.breakStart ? 'hidden' : ""}>

                                <div class="settings-time-field">
                                    <label>Inizio pomeriggio</label>
                                    <input type="time"
                                        data-operator-field="afternoonStart"
                                        value="${schedule.afternoonStart ?? ""}">
                                </div>

                                <div class="settings-time-field">
                                    <label>Fine pomeriggio</label>
                                    <input type="time"
                                        data-operator-field="afternoonEnd"
                                        value="${schedule.afternoonEnd ?? ""}">
                                </div>

                            </div>

                            
                            <div class="settings-schedule-actions">

                                <button type="button"
                                    class="primary-button"
                                    data-operator-save>
                                    Salva orari
                                </button>

                                <button type="button"
                                    class="settings-schedule-copy-button"
                                    data-operator-copy>
                                    Copia su tutta la settimana
                                </button>

                            </div>


                        </div>
                    </article>
                `;
            }).join("");
    }


    async function saveOperatorDay(operatorId, dayOfWeek) {

        const editor = document.querySelector(
            `[data-operator-editor="${operatorId}"]`
        );

        if (!editor) return;

        const current = getOperatorSchedule(operatorId, dayOfWeek);
        if (!current) return;

        const isWorking = editor.querySelector(
            "[data-operator-working]"
        ).checked;

        const hasBreak = editor.querySelector(
            "[data-operator-break]"
        ).checked;

        const getValue = field =>
            editor.querySelector(`[data-operator-field="${field}"]`)?.value || null;

        const updated = {
            ...current,
            isWorking,
            morningStart: isWorking ? getValue("morningStart") : null,
            morningEnd: isWorking ? getValue("morningEnd") : null,
            breakStart: isWorking && hasBreak ? getValue("breakStart") : null,
            breakEnd: isWorking && hasBreak ? getValue("breakEnd") : null,
            afternoonStart: isWorking && hasBreak ? getValue("afternoonStart") : null,
            afternoonEnd: isWorking && hasBreak ? getValue("afternoonEnd") : null
        };

        if (isWorking && (
            !updated.morningStart ||
            !updated.morningEnd ||
            (hasBreak && (
                !updated.breakStart ||
                !updated.breakEnd ||
                !updated.afternoonStart ||
                !updated.afternoonEnd
            ))
        )) {
            alert("Completa tutti gli orari richiesti.");
            return;
        }

        const result = await saveOperatorSchedule(operatorId, updated);

        if (!result.success) {
            console.error("ERRORE SALVATAGGIO ORARI OPERATRICE:", result.error);
            alert(
                "Errore nel salvataggio: " +
                (result.error?.message || "Errore non identificato.")
            );
            return;
        }

        const index = operatorSchedules[operatorId].findIndex(
            item => item.dayOfWeek === dayOfWeek
        );

        operatorSchedules[operatorId][index] = result.data;

        renderOperatorSchedules();
        notifyChange({
            type: "operatorSchedule",
            action: "update",
            operatorId,
            dayOfWeek
        });
    }


    async function copyOperatorDayToWeek(operatorId, dayOfWeek) {

        const editor = document.querySelector(
            `[data-operator-editor="${operatorId}"]`
        );

        if (!editor) return;

        const isWorking = editor.querySelector(
            "[data-operator-working]"
        ).checked;

        const hasBreak = isWorking && editor.querySelector(
            "[data-operator-break]"
        ).checked;

        const getValue = field =>
            editor.querySelector(`[data-operator-field="${field}"]`)?.value || null;

        const source = {
            isWorking,
            morningStart: isWorking ? getValue("morningStart") : null,
            morningEnd: isWorking ? getValue("morningEnd") : null,
            breakStart: hasBreak ? getValue("breakStart") : null,
            breakEnd: hasBreak ? getValue("breakEnd") : null,
            afternoonStart: hasBreak ? getValue("afternoonStart") : null,
            afternoonEnd: hasBreak ? getValue("afternoonEnd") : null
        };

        if (isWorking && (
            !source.morningStart ||
            !source.morningEnd ||
            (hasBreak && (
                !source.breakStart ||
                !source.breakEnd ||
                !source.afternoonStart ||
                !source.afternoonEnd
            ))
        )) {
            alert("Completa tutti gli orari prima di copiarli.");
            return;
        }

        const confirmed = confirm(
            "Vuoi copiare questa configurazione su tutti i giorni della settimana per questa operatrice? Gli orari già presenti negli altri giorni verranno sostituiti."
        );

        if (!confirmed) return;

        const schedules = DAYS.map(day => ({
            ...getOperatorSchedule(operatorId, day.id),
            operatorId,
            dayOfWeek: day.id,
            ...source
        }));

        const results = await Promise.all(
            schedules.map(schedule =>
                saveOperatorSchedule(operatorId, schedule)
            )
        );

        const failed = results.some(result => !result.success);

        if (failed) {
            console.error("Errore durante la copia degli orari:", results);
            alert("Non è stato possibile copiare tutti gli orari. Ricarica la configurazione e verifica i giorni salvati.");

            const reload = await loadOperatorSchedules(operatorId);

            if (reload.success) {
                operatorSchedules[operatorId] = DAYS.map(day =>
                    reload.data.find(item => item.dayOfWeek === day.id) || {
                        id: null,
                        operatorId,
                        dayOfWeek: day.id,
                        isWorking: false,
                        morningStart: "09:00",
                        morningEnd: "13:00",
                        breakStart: "13:00",
                        breakEnd: "14:00",
                        afternoonStart: "14:00",
                        afternoonEnd: "18:00"
                    }
                );
            }

            renderOperatorSchedules();
            return;
        }

        operatorSchedules[operatorId] = results.map(result => result.data);

        renderOperatorSchedules();

        notifyChange({
            type: "operatorSchedule",
            action: "copyWeek",
            operatorId
        });

        alert("Orari copiati correttamente su tutta la settimana.");
    }



    function initializeOperatorScheduleEvents() {

        const container = $("settings-operator-schedule-list");
        if (!container) return;

        container.addEventListener("click", async event => {

            const dayButton = event.target.closest("[data-operator-day]");

            if (dayButton) {
                const operatorId = dayButton.dataset.operatorId;

                selectedOperatorDays[operatorId] =
                    Number(dayButton.dataset.operatorDay);

                renderOperatorSchedules();
                return;
            }
            
            const saveButton = event.target.closest("[data-operator-save]");

            if (saveButton) {
                const editor = saveButton.closest("[data-operator-editor]");

                await saveOperatorDay(
                    editor.dataset.operatorEditor,
                    Number(editor.dataset.day)
                );

                return;
            }

            const copyButton = event.target.closest("[data-operator-copy]");

            if (copyButton) {
                const editor = copyButton.closest("[data-operator-editor]");

                await copyOperatorDayToWeek(
                    editor.dataset.operatorEditor,
                    Number(editor.dataset.day)
                );
            }

        });

        container.addEventListener("change", event => {

            if (
                !event.target.matches("[data-operator-working]") &&
                !event.target.matches("[data-operator-break]")
            ) return;

            const editor = event.target.closest("[data-operator-editor]");
            const isWorking = editor.querySelector(
                "[data-operator-working]"
            ).checked;

            const breakCheckbox = editor.querySelector("[data-operator-break]");

            breakCheckbox.disabled = !isWorking;

            if (!isWorking) {
                breakCheckbox.checked = false;
            }

            const hasBreak = isWorking && breakCheckbox.checked;

            editor.querySelectorAll("[data-operator-field]").forEach(input => {

                const field = input.dataset.operatorField;

                const isBreakOrAfternoon = [
                    "breakStart",
                    "breakEnd",
                    "afternoonStart",
                    "afternoonEnd"
                ].includes(field);

                input.disabled = !isWorking || (isBreakOrAfternoon && !hasBreak);
            });

            editor.querySelector("[data-operator-break-fields]").hidden =
                !hasBreak;

            editor.querySelector("[data-operator-afternoon-fields]").hidden =
                !hasBreak;
        });
    }



    // ----------------------------------------
    // RENDERING COMPLETO
    // ----------------------------------------

    function render() {
        renderSimpleCollection("category");
        renderSimpleCollection("unit");
        renderRoles();
        renderOperators();
        renderBusinessSchedules();
        renderBusinessClosures();
        renderOperatorSchedules();
    }

    // ----------------------------------------
    // CAMPI DEL MODALE
    // ----------------------------------------

    function renderNameField(type, item) {

        const labels = {
            category: "Nome categoria",
            unit: "Nome unità di misura",
            role: "Nome ruolo operativo"
        };

        const help = {
            category: "Esempio: Estetica, Massaggi, Prodotti viso.",
            unit: "Inserisci il nome o il simbolo, ad esempio kWh, ml, pezzi.",
            role: "Esempio: Responsabile, Specialista, Collaboratrice."
        };

        return `
            <label for="settings-option-name">${labels[type]}</label>

            <input type="text"
                id="settings-option-name"
                maxlength="60"
                value="${escapeHtml(item?.name ?? "")}"
                placeholder="Inserisci ${getLabel(type)}"
                required>

            <small class="settings-option-help">
                ${help[type]}
            </small>
        `;
    }

    
function renderOperatorFields(operator = null) {

    const activeRoles = roles.filter(role => role.active);

    // Mantiene visibile il ruolo attuale anche se disattivato.
    const currentRole = operator
        ? roles.find(role => role.id === operator.roleId)
        : null;

    const availableRoles = [...activeRoles];

    if (currentRole && !currentRole.active) {
        availableRoles.push(currentRole);
    }

    const roleOptions = availableRoles.map(role => `
        <option value="${role.id}"
            ${operator?.roleId === role.id ? "selected" : ""}>
            ${escapeHtml(role.name)}${role.active ? "" : " (disattivato)"}
        </option>
    `).join("");

    return `
        <div class="settings-form-row">

            <div class="settings-form-field">
                <label for="settings-operator-role">
                    Ruolo operativo
                </label>

                <select
                    id="settings-operator-role"
                    class="settings-form-select"
                    required>
                    <option value="">Seleziona un ruolo</option>
                    ${roleOptions}
                </select>
            </div>

            <div class="settings-form-field">
                <label for="settings-operator-color">
                    Colore nel Calendario
                </label>

                <div class="settings-color-field">
                    <input type="color"
                        id="settings-operator-color"
                        value="${escapeHtml(operator?.color ?? "#D49AA8")}">

                    <span>Colore degli appuntamenti</span>
                </div>
            </div>

        </div>

        <div class="settings-form-row settings-form-row-names">

            <div class="settings-form-field">
                <label for="settings-operator-first-name">
                    Nome
                </label>

                <input type="text"
                    id="settings-operator-first-name"
                    maxlength="60"
                    value="${escapeHtml(operator?.firstName ?? "")}"
                    placeholder="Nome"
                    required>
            </div>

            <div class="settings-form-field">
                <label for="settings-operator-last-name">
                    Cognome
                </label>

                <input type="text"
                    id="settings-operator-last-name"
                    maxlength="60"
                    value="${escapeHtml(operator?.lastName ?? "")}"
                    placeholder="Cognome"
                    required>
            </div>

        </div>

        ${!activeRoles.length
            ? `<p class="settings-option-help">
                Non esistono ruoli attivi. Crea o riattiva un ruolo prima di aggiungere un'operatrice.
               </p>`
            : ""}
    `;
}


    function openOption(type, item = null) {

        editing = {
            type,
            id: item?.id ?? null
        };

        const title = $("settings-option-modal-title");
        const description = $("settings-option-modal-description");

        if (type === "operator") {

            title.textContent = item ? "Modifica operatrice" : "Nuova operatrice";

            description.textContent =
                "Inserisci i dati della persona e configura la sua identificazione nel Calendario.";

            fieldsContainer.innerHTML = renderOperatorFields(item);

        } else {

            title.textContent = item
                ? `Modifica ${getLabel(type)}`
                : `Nuova ${getLabel(type)}`;

            description.textContent = type === "role"
                ? "I ruoli descrivono le funzioni operative del personale."
                : "Configura una voce utilizzata dal gestionale.";

            fieldsContainer.innerHTML = renderNameField(type, item);
        }

        modal.classList.add("active");
        modal.setAttribute("aria-hidden", "false");

        const firstInput = fieldsContainer.querySelector("input, select");

        if (firstInput) firstInput.focus();
    }

    function closeModal() {

        if (modal.contains(document.activeElement)) {
            document.activeElement.blur();
        }

        modal.classList.remove("active");
        modal.setAttribute("aria-hidden", "true");

        editing = null;
        form.reset();
    }

    // ----------------------------------------
    // SALVATAGGIO
    // ----------------------------------------

        
    async function saveSimpleOption(type) {

        const name = $("settings-option-name").value.trim();

        if (!name) return false;

        const collection = getCollection(type);

        if (isDuplicateName(collection, name, editing.id)) {
            alert(`Esiste già ${getLabel(type)} con questo nome.`);
            return false;
        }

        let result;

        // ------------------------------------
        // MODIFICA VOCE ESISTENTE
        // ------------------------------------

        if (editing.id) {

            const item = collection.find(entry => entry.id === editing.id);

            if (!item) return false;

            const oldName = item.name;

            if (type === "category") {
                result = await updateInventoryCategory(item.id, name);

            } else if (type === "unit") {
                result = await updateInventoryUnit(item.id, name);

            } else if (type === "role") {
                result = await updateOperatorRole(item.id, name);

            }

            if (!result.success) {
                alert("Impossibile modificare la voce nel database.");
                return false;
            }

            item.name = name;

            notifyChange({
                type,
                action: "rename",
                id: item.id,
                oldName,
                newName: name
            });

        } else {

            // --------------------------------
            // CREAZIONE NUOVA VOCE
            // --------------------------------

            if (type === "category") {
                result = await createInventoryCategory(name);

            } else if (type === "unit") {
                result = await createInventoryUnit(name);

            } else if (type === "role") {
                result = await createOperatorRole(name);
            }

            if (!result.success) {
                alert("Impossibile creare la voce nel database.");
                return false;
            }

            collection.push(result.data);

            notifyChange({
                type,
                action: "create",
                id: result.data.id,
                newName: name
            });
        }

        return true;
    }



    async function saveOperator() {

        const firstName = $("settings-operator-first-name").value.trim();
        const lastName = $("settings-operator-last-name").value.trim();
        const roleId = $("settings-operator-role").value;
        const color = $("settings-operator-color").value;

        if (!firstName || !lastName || !roleId) {
            alert("Compila tutti i campi obbligatori.");
            return false;
        }

        const role = roles.find(item =>
            item.id === roleId && item.active
        );

        const existingOperator = editing.id
            ? operators.find(item => item.id === editing.id)
            : null;

        // Mantiene consentita la modifica se l'operatrice
        // utilizza già un ruolo successivamente disattivato.
        const currentInactiveRole = existingOperator &&
            existingOperator.roleId === roleId
            ? roles.find(item => item.id === roleId)
            : null;

        if (!role && !currentInactiveRole) {
            alert("Seleziona un ruolo operativo attivo.");
            return false;
        }

        const operatorData = {
            firstName,
            lastName,
            roleId,
            color
        };

        let result;

        // MODIFICA OPERATRICE
        if (existingOperator) {

            result = await updateOperator(
                existingOperator.id,
                operatorData
            );

        } else {

            // CREAZIONE OPERATRICE
            result = await createOperator(operatorData);
        }

        if (!result.success) {
            console.error("Errore salvataggio operatrice:", result.error);

            alert(
                "Impossibile salvare l'operatrice nel database. Controlla la console per i dettagli."
            );

            return false;
        }

        if (existingOperator) {

            Object.assign(existingOperator, result.data);

            notifyChange({
                type: "operator",
                action: "update",
                id: existingOperator.id
            });

        } else {

            operators.push(result.data);

            // Inizializza i sette giorni della nuova operatrice.
            operatorSchedules[result.data.id] = DAYS.map(day => ({
                id: null,
                operatorId: result.data.id,
                dayOfWeek: day.id,
                isWorking: false,
                morningStart: "09:00",
                morningEnd: "13:00",
                breakStart: "13:00",
                breakEnd: "14:00",
                afternoonStart: "14:00",
                afternoonEnd: "18:00"
            }));

            selectedOperatorDays[result.data.id] = 1;

            renderOperators();
            renderOperatorSchedules();

            notifyChange({
                type: "operator",
                action: "create",
                id: result.data.id
            });
        }

        return true;
    }
  

    form.addEventListener("submit", async event => {

        event.preventDefault();

        if (!editing) return;

        if (editing.type === "operator") {

            const saved = await saveOperator();

            if (!saved) return;

        } else {

            const saved = await saveSimpleOption(editing.type);

            if (!saved) return;
        }

        closeModal();
        render();
    });

    // ----------------------------------------
    // ELIMINAZIONE RUOLI OPERATIVI
    // ----------------------------------------

    async function deleteOption(type, id) {

        if (type !== "role") return;

        const role = roles.find(item => item.id === id);

        if (!role) return;

        // Protezione: un ruolo assegnato non può essere eliminato.
        const assignedOperators = operators.filter(operator =>
            operator.roleId === id
        );

        if (assignedOperators.length > 0) {
            alert(
                `Non puoi eliminare "${role.name}" perché è assegnato a ${assignedOperators.length} operatrici. Puoi disattivarlo.`
            );
            return;
        }

        const confirmed = confirm(
            `Vuoi eliminare definitivamente il ruolo "${role.name}"? Questa operazione non può essere annullata.`
        );

        if (!confirmed) return;

        const result = await deleteOperatorRole(id);

        if (!result.success) {
            alert(result.message || "Impossibile eliminare il ruolo.");
            return;
        }

        const index = roles.findIndex(item => item.id === id);

        if (index !== -1) {
            roles.splice(index, 1);
        }

        notifyChange({
            type: "role",
            action: "delete",
            id
        });

        render();
    }

    // ----------------------------------------
    // ELIMINAZIONE OPERATRICI
    // ----------------------------------------

    async function deleteOperatorOption(id) {

        const operator = operators.find(item => item.id === id);

        if (!operator) return;

        const fullName = getOperatorNameFromData(operator);

        const confirmed = confirm(
            `Vuoi eliminare definitivamente ${fullName}? Se ha appuntamenti o un account gestionale collegato, l'eliminazione non sarà consentita.`
        );

        if (!confirmed) return;

        const result = await deleteOperator(id);

        if (!result.success) {
            alert(result.message || "Impossibile eliminare l'operatrice.");
            return;
        }

        const index = operators.findIndex(item => item.id === id);

        if (index !== -1) {
            operators.splice(index, 1);
        }

        notifyChange({
            type: "operator",
            action: "delete",
            id
        });

        render();
    }

    // ----------------------------------------
    // ATTIVAZIONE / DISATTIVAZIONE
    // ----------------------------------------
    
    
    async function toggleOption(type, id) {

        const item = getCollection(type).find(entry => entry.id === id);

        if (!item) return;

        const newStatus = !item.active;

        let result;

        // ------------------------------------
        // AGGIORNAMENTO SU SUPABASE
        // ------------------------------------

        if (type === "category") {
            result = await updateInventoryCategoryStatus(id, newStatus);

        } else if (type === "unit") {
            result = await updateInventoryUnitStatus(id, newStatus);

        } else if (type === "role") {
            result = await updateOperatorRoleStatus(id, newStatus);

        } else if (type === "operator") {
            result = await updateOperatorStatus(id, newStatus);
        }

        // ------------------------------------
        // CONTROLLO ERRORI
        // ------------------------------------

        if (
            (type === "category" ||
            type === "unit" ||
            type === "role" ||
            type === "operator") &&
            !result.success
        ) {
            alert("Impossibile aggiornare lo stato nel database.");
            return;
        }

        // ------------------------------------
        // AGGIORNAMENTO STATO LOCALE
        // ------------------------------------

        item.active = newStatus;

        notifyChange({
            type,
            action: item.active ? "activate" : "deactivate",
            id: item.id,
            name: item.name ?? getOperatorNameFromData(item)
        });

        render();
    }


    // ----------------------------------------
    // EVENTI DELLE LISTE
    // ----------------------------------------

    initializeBusinessScheduleEvents();
    initializeBusinessClosureEvents();
    initializeOperatorScheduleEvents();

    document.querySelectorAll("[data-settings-add]").forEach(button => {

        button.addEventListener("click", () => {
            openOption(button.dataset.settingsAdd);
        });
    });

    document.querySelectorAll(".settings-option-list").forEach(container => {

        container.addEventListener("click", event => {

            const button = event.target.closest("button[data-settings-action]");

            if (!button) return;

            const type = button.dataset.type;
            const id = button.dataset.id;
            const action = button.dataset.settingsAction;

            const item = getCollection(type).find(entry => entry.id === id);

            if (!item) return;

            if (action === "edit") {
                openOption(type, item);
                return;
            }

            if (action === "toggle") {
                toggleOption(type, id);
                return;
            }

            if (action === "delete") {

                if (type === "role") {
                    deleteOption(type, id);
                    return;
                }

                if (type === "operator") {
                    deleteOperatorOption(id);
                    return;
                }
            }
        });
    });

    // ----------------------------------------
    // CHIUSURA MODALE
    // ----------------------------------------

    $("settings-option-cancel").addEventListener("click", closeModal);
    $("settings-option-close").addEventListener("click", closeModal);

    modal.addEventListener("click", event => {
        if (event.target === modal) closeModal();
    });

    // ----------------------------------------
    // API PUBBLICA DEL MODULO
    // ----------------------------------------

    
    // ----------------------------------------
    // API PUBBLICA DEL MODULO
    // ----------------------------------------

    return {

        // ------------------------------------
        // CARICAMENTO DATI DA SUPABASE
        // ------------------------------------

        
        
    async setDatabaseData(databaseOperators, databaseRoles) {

        const [
            categoriesResult,
            unitsResult,
            businessSchedulesResult,
            businessClosuresResult
        ] = await Promise.all([
            loadInventoryCategories(),
            loadInventoryUnits(),
            loadBusinessSchedules(),
            loadBusinessClosures()
        ]);

        if (!categoriesResult.success) {
            throw new Error("Impossibile caricare le categorie magazzino.");
        }

        if (!unitsResult.success) {
            throw new Error("Impossibile caricare le unità di misura.");
        }

        if (!businessSchedulesResult.success) {
            throw new Error("Impossibile caricare gli orari del centro.");
        }

        if (!businessClosuresResult.success) {
            throw new Error("Impossibile caricare le chiusure straordinarie.");
        }

        businessSchedules = getDefaultBusinessSchedules().map(defaultSchedule => {
            const saved = businessSchedulesResult.data.find(
                item => item.dayOfWeek === defaultSchedule.dayOfWeek
            );

        businessClosures = businessClosuresResult.data ?? [];

            return saved
                ? { ...defaultSchedule, ...saved }
                : defaultSchedule;
        });

        categories.splice(0, categories.length, ...categoriesResult.data);
        units.splice(0, units.length, ...unitsResult.data);

        operators.splice(
            0,
            operators.length,
            ...databaseOperators.map(operator => ({
                id: operator.id,
                firstName: operator.firstName,
                lastName: operator.lastName,
                roleId: operator.roleId,
                color: operator.color,
                active: operator.active
            }))
        );

        roles.splice(
            0,
            roles.length,
            ...databaseRoles.map(role => ({
                id: role.id,
                name: role.name,
                code: role.code,
                active: role.active
            }))
        );

        // CARICAMENTO ORARI OPERATRICI

        operatorSchedules = {};

        const scheduleResults = await Promise.all(
            operators.map(operator => loadOperatorSchedules(operator.id))
        );

        for (let i = 0; i < operators.length; i++) {

            const result = scheduleResults[i];

            if (!result.success) {
                throw new Error(
                    `Impossibile caricare gli orari di ${getOperatorNameFromData(operators[i])}.`
                );
            }

            operatorSchedules[operators[i].id] = DAYS.map(day => {

                const saved = result.data.find(
                    item => item.dayOfWeek === day.id
                );

                return saved || {
                    id: null,
                    operatorId: operators[i].id,
                    dayOfWeek: day.id,
                    isWorking: false,
                    morningStart: "09:00",
                    morningEnd: "13:00",
                    breakStart: "13:00",
                    breakEnd: "14:00",
                    afternoonStart: "14:00",
                    afternoonEnd: "18:00"
                };
            });

            if (selectedOperatorDays[operators[i].id] === undefined) {
                selectedOperatorDays[operators[i].id] = 1;
            }
        }

        render();

        renderOperatorSchedules();

        notifyChange({
            type: "database",
            action: "loaded"
        });
    },



        // ------------------------------------
        // CATEGORIE E UNITÀ
        // ------------------------------------

        getCategories({ includeInactive = false } = {}) {
            return categories
                .filter(item => includeInactive || item.active)
                .map(item => item.name);
        },

        getUnits({ includeInactive = false } = {}) {
            return units
                .filter(item => includeInactive || item.active)
                .map(item => item.name);
        },

        // ------------------------------------
        // RUOLI
        // ------------------------------------

        getRoles({ includeInactive = false } = {}) {
            return roles
                .filter(role => includeInactive || role.active)
                .map(role => ({ ...role }));
        },

        getRoleName(roleId) {
            return roles.find(role => role.id === roleId)?.name
                ?? "Ruolo non disponibile";
        },

        // ------------------------------------
        // ORARI E DISPONIBILITÀ
        // ------------------------------------

        getBusinessSchedule(dayOfWeek) {
            const schedule = businessSchedules.find(
                item => item.dayOfWeek === dayOfWeek
            );

            return schedule ? { ...schedule } : null;
        },

        getBusinessClosures() {
            return [...businessClosures];
        },

        isBusinessClosure(date) {
            return businessClosures.some(
                closure => closure.closureDate === date
            );
        },

        getOperatorSchedule(operatorId, dayOfWeek) {
            const schedule = getOperatorSchedule(
                operatorId,
                dayOfWeek
            );

            return schedule ? { ...schedule } : null;
        },


        // ------------------------------------
        // OPERATRICI
        // ------------------------------------

        getOperators({ includeInactive = false } = {}) {
            return operators
                .filter(operator => includeInactive || operator.active)
                .map(operator => ({
                    ...operator,
                    name: getOperatorNameFromData(operator),
                    roleName: this.getRoleName(operator.roleId)
                }));
        },

        getOperatorById(id) {
            const operator = operators.find(item => item.id === id);

            if (!operator) return null;

            return {
                ...operator,
                name: getOperatorNameFromData(operator),
                roleName: roles.find(role => role.id === operator.roleId)?.name
                    ?? "Ruolo non disponibile"
            };
        },

        getOperatorName(id) {
            const operator = operators.find(item => item.id === id);

            return operator
                ? getOperatorNameFromData(operator)
                : "Operatrice non disponibile";
        },

        // ------------------------------------
        // ISCRIZIONE ALLE MODIFICHE
        // ------------------------------------

        subscribe(callback) {

            if (typeof callback !== "function") {
                return () => {};
            }

            subscribers.add(callback);

            return () => subscribers.delete(callback);
        },

        // Compatibilità con il Magazzino
        setOnChange(callback) {
            legacyCallback = typeof callback === "function"
                ? callback
                : null;
        },

        render
    };
}
