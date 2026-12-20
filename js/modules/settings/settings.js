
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
    deleteOperator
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
    // RENDERING COMPLETO
    // ----------------------------------------

    function render() {
        renderSimpleCollection("category");
        renderSimpleCollection("unit");
        renderRoles();
        renderOperators();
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

            // ------------------------------------
            // CARICAMENTO CATEGORIE E UNITÀ
            // ------------------------------------

            const [categoriesResult, unitsResult] = await Promise.all([
                loadInventoryCategories(),
                loadInventoryUnits()
            ]);

            if (!categoriesResult.success) {
                throw new Error("Impossibile caricare le categorie magazzino.");
            }

            if (!unitsResult.success) {
                throw new Error("Impossibile caricare le unità di misura.");
            }

            categories.splice(
                0,
                categories.length,
                ...categoriesResult.data
            );

            units.splice(
                0,
                units.length,
                ...unitsResult.data
            );

            // ------------------------------------
            // CARICAMENTO OPERATORI
            // ------------------------------------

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

            // ------------------------------------
            // CARICAMENTO RUOLI
            // ------------------------------------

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

            render();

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
