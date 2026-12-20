
/* ============================================
   BN - NAIL & BEAUTY
   MODULO MAGAZZINO - PRIMA VERSIONE

   Dati dimostrativi in memoria: saranno sostituiti
   dal repository Supabase in una fase successiva.
============================================ */

import { hasPermission } from "../../core/permissions.js";

import {
    loadInventoryData,
    createInventoryItem,
    updateInventoryItem,
    createInventoryMovement,
    updateInventoryMovement,
    deleteInventoryMovement,
    deletePurchaseMovements as deletePurchaseMovementsFromDB
} from "../../services/inventory-data.js";

const MOVEMENT_LABELS = {
    load: "Carico",
    unload: "Scarico",
    adjustment: "Rettifica"
};

export function initializeInventory({ settingsApi } = {}) {

    const state = {
        items: [],
        movements: [],
        editingId: null,
        activeItemId: null,
        movementType: null,
        editingMovementId: null
    };

    async function loadData() {

        if (!canViewInventory()) return;

        try {
            const data = await loadInventoryData();

            state.items = data.items;
            state.movements = data.movements;

            render();

            console.log("BN: magazzino sincronizzato con Supabase.");

            return { success: true };

        } catch (error) {

            console.error("BN: errore caricamento magazzino:", error);

            return {
                success: false,
                message: "Errore durante il caricamento del magazzino."
            };
        }
    }

    const $ = id => document.getElementById(id);

    const elements = {
        table: $("inventory-table-body"),
        empty: $("inventory-empty"),
        search: $("inventory-search"),
        category: $("inventory-category-filter"),
        status: $("inventory-status-filter"),
        count: $("inventory-count"),
        total: $("inventory-total"),
        low: $("inventory-low"),
        out: $("inventory-out"),
        itemModal: $("inventory-item-modal"),
        itemForm: $("inventory-item-form"),
        movementModal: $("inventory-movement-modal"),
        movementForm: $("inventory-movement-form"),
        historyModal: $("inventory-history-modal")
    };

    /* ============================================
       CONTROLLO PERMESSI
    ============================================ */

    function canViewInventory() {
        return hasPermission("inventory", "view");
    }

    function canCreateInventory() {
        return hasPermission("inventory", "create");
    }

    function canEditInventory() {
        return hasPermission("inventory", "edit");
    }

    function canDeleteInventory() {
        return hasPermission("inventory", "delete");
    }

    function canAdjustStock() {
        return hasPermission("inventory", "adjust_stock");
    }

    /* ============================================
       AGGIORNAMENTO INTERFACCIA PERMESSI
    ============================================ */

    function updatePermissionsUI() {

        $("add-inventory-item-button").hidden =
            !canCreateInventory();

        $("inventory-empty-add").hidden =
            !canCreateInventory() || state.items.length > 0;
    }

    /* ============================================
       FUNZIONI GENERALI
    ============================================ */

    function escapeHtml(value = "") {

        return String(value).replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function formatNumber(value) {

        return new Intl.NumberFormat("it-IT", {
            maximumFractionDigits: 3
        }).format(value);
    }

    function isLow(item) {
        return item.quantity > 0 && item.quantity <= item.minimum;
    }

    function isOut(item) {
        return item.quantity <= 0;
    }

    function openModal(modal) {
        modal.classList.add("active");
        modal.setAttribute("aria-hidden", "false");
    }

    function closeModal(modal) {
        modal.classList.remove("active");
        modal.setAttribute("aria-hidden", "true");
    }

    /* ============================================
       VISUALIZZAZIONE MAGAZZINO
    ============================================ */

    function render() {

        if (!canViewInventory()) {

            elements.table.innerHTML = "";

            elements.count.textContent = "";
            elements.total.textContent = "";
            elements.low.textContent = "";
            elements.out.textContent = "";

            elements.empty.hidden = true;

            updatePermissionsUI();

            console.warn("BN: accesso al magazzino non autorizzato.");

            return;
        }

        updatePermissionsUI();

        const query = elements.search.value
            .trim()
            .toLocaleLowerCase("it");

        const category = elements.category.value;
        const status = elements.status.value;

        const visible = state.items.filter(item => {

            const matchesQuery =
                `${item.name} ${item.category} ${item.notes}`
                    .toLocaleLowerCase("it")
                    .includes(query);

            const matchesCategory =
                !category || item.category === category;

            const matchesStatus =
                status === "all" ||
                (status === "active" && item.active && !isLow(item) && !isOut(item)) ||
                (status === "low" && item.active && isLow(item)) ||
                (status === "out" && item.active && isOut(item)) ||
                (status === "inactive" && !item.active);

            return matchesQuery && matchesCategory && matchesStatus;
        });

        elements.total.textContent =
            state.items.filter(item => item.active).length;

        elements.low.textContent =
            state.items.filter(item => item.active && isLow(item)).length;

        elements.out.textContent =
            state.items.filter(item => item.active && isOut(item)).length;

        elements.count.textContent =
            `${visible.length} ${
                visible.length === 1
                    ? "articolo visualizzato"
                    : "articoli visualizzati"
            }`;

        elements.empty.hidden = visible.length > 0;

        elements.table.innerHTML = visible.map(item => {

            const statusMarkup = !item.active
                ? '<span class="inventory-status inactive">Disattivato</span>'
                : isOut(item)
                    ? '<span class="inventory-status out">Esaurito</span>'
                    : isLow(item)
                        ? '<span class="inventory-status low">Scorta bassa</span>'
                        : '<span class="inventory-status available">Disponibile</span>';

            // Le azioni vengono mostrate solo se autorizzate.
            const movementButtons = canAdjustStock()
                ? `
                    <button type="button" data-action="load" data-id="${item.id}" title="Carico" aria-label="Carico">＋</button>
                    <button type="button" data-action="unload" data-id="${item.id}" title="Scarico" aria-label="Scarico">−</button>
                    <button type="button" data-action="adjustment" data-id="${item.id}" title="Rettifica" aria-label="Rettifica">↔</button>
                `
                : "";

            const historyButton = `
                <button type="button" data-action="history" data-id="${item.id}" title="Storico" aria-label="Storico">◷</button>
            `;

            const editButton = canEditInventory()
                ? `
                    <button type="button" data-action="edit" data-id="${item.id}" title="Modifica" aria-label="Modifica">✎</button>
                `
                : "";

            return `
                <tr>
                    <td>
                        <strong>${escapeHtml(item.name)}</strong>
                        ${item.notes ? `<small>${escapeHtml(item.notes)}</small>` : ""}
                    </td>

                    <td>${escapeHtml(item.category)}</td>

                    <td>
                        <strong>${formatNumber(item.quantity)} ${escapeHtml(item.unit)}</strong>
                    </td>

                    <td>
                        ${formatNumber(item.minimum)} ${escapeHtml(item.unit)}
                    </td>

                    <td>${statusMarkup}</td>

                    <td>
                        <div class="inventory-row-actions">
                            ${movementButtons}
                            ${historyButton}
                            ${editButton}
                        </div>
                    </td>
                </tr>
            `;
        }).join("");
    }

    /* ============================================
       CATEGORIE E UNITÀ DI MISURA
    ============================================ */

    function getCategories(includeInactive = false) {

        return settingsApi
            ? settingsApi.getCategories({ includeInactive })
            : [
                "Prodotti per unghie",
                "Materiali monouso",
                "Prodotti per manicure e pedicure",
                "Prodotti per pulizia e igiene",
                "Attrezzature",
                "Altro"
            ];
    }

    function getUnits(includeInactive = false) {

        return settingsApi
            ? settingsApi.getUnits({ includeInactive })
            : [
                "pezzi",
                "confezioni",
                "ml",
                "litri",
                "grammi",
                "chilogrammi"
            ];
    }

    function fillCategorySelect(select, includeAll = false, selectedValue = "") {

        const categories = getCategories(true);

        const options = categories.map(category => {

            const inactive = !getCategories().includes(category);

            return `
                <option value="${escapeHtml(category)}" ${inactive ? "disabled" : ""}>
                    ${escapeHtml(category)}${inactive ? " (disattivata)" : ""}
                </option>
            `;
        }).join("");

        const selectedOption =
            selectedValue && !categories.includes(selectedValue)
                ? `<option value="${escapeHtml(selectedValue)}" selected>${escapeHtml(selectedValue)}</option>`
                : "";

        select.innerHTML = `
            ${includeAll
                ? '<option value="">Tutte le categorie</option>'
                : '<option value="">Seleziona categoria</option>'}
            ${options}
            ${selectedOption}
        `;

        if (selectedValue) select.value = selectedValue;
    }

    function fillUnitSelect(select, selectedValue = "") {

        const units = getUnits(true);
        const activeUnits = getUnits();

        const options = units.map(unit => {

            const inactive = !activeUnits.includes(unit);

            return `
                <option value="${escapeHtml(unit)}" ${inactive ? "disabled" : ""}>
                    ${escapeHtml(unit)}${inactive ? " (disattivata)" : ""}
                </option>
            `;
        }).join("");

        const selectedOption =
            selectedValue && !units.includes(selectedValue)
                ? `<option value="${escapeHtml(selectedValue)}" selected>${escapeHtml(selectedValue)}</option>`
                : "";

        select.innerHTML = `
            <option value="">Seleziona unità</option>
            ${options}
            ${selectedOption}
        `;

        if (selectedValue) select.value = selectedValue;
    }

    /* ============================================
       CREAZIONE E MODIFICA ARTICOLO
    ============================================ */

    function openItem(item = null) {

        // La creazione e la modifica richiedono permessi differenti.
        if (item && !canEditInventory()) {
            console.warn("BN: modifica articoli non autorizzata.");
            return;
        }

        if (!item && !canCreateInventory()) {
            console.warn("BN: creazione articoli non autorizzata.");
            return;
        }

        state.editingId = item?.id ?? null;

        $("inventory-item-modal-title").textContent =
            item ? "Modifica articolo" : "Nuovo articolo";

        fillCategorySelect(
            $("inventory-item-category"),
            false,
            item?.category ?? ""
        );

        fillUnitSelect(
            $("inventory-item-unit"),
            item?.unit ?? ""
        );

        $("inventory-item-name").value = item?.name ?? "";

        // L'unità non si cambia dopo la creazione:
        // cambierebbe il significato delle giacenze e dei movimenti precedenti.
        $("inventory-item-unit").disabled = Boolean(item);

        $("inventory-item-quantity").value =
            item ? item.quantity : "0";

        // La quantità iniziale è un carico e richiede adjust_stock.
        // Senza questo permesso, il nuovo articolo parte da zero.
        $("inventory-item-quantity").disabled =
            Boolean(item) || !canAdjustStock();

        $("inventory-item-quantity-help").hidden = !item;

        $("inventory-item-minimum").value =
            item?.minimum ?? "0";

        $("inventory-item-notes").value =
            item?.notes ?? "";

        $("inventory-item-active-wrap").hidden = !item;

        $("inventory-item-active").checked =
            item?.active ?? true;

        openModal(elements.itemModal);
    }

    /* ============================================
       MOVIMENTAZIONI DI MAGAZZINO
    ============================================ */

    async function addMovement(
        item,
        type,
        quantity,
        note,
        targetQuantity = null,
        purchaseId = null
    ) {

        if (!canAdjustStock()) {
            console.warn("BN: movimentazione magazzino non autorizzata.");
            return false;
        }

        const previous = item.quantity;

        const next = type === "adjustment"
            ? targetQuantity
            : previous + (type === "load" ? quantity : -quantity);

        if (!Number.isFinite(next) || next < 0) {
            return false;
        }

        const quantityChange = type === "adjustment"
            ? Number((next - previous).toFixed(3))
            : quantity;

        if (quantityChange === 0) return false;

        try {

            await createInventoryMovement({
                itemId: item.id,
                type,
                quantity: quantityChange,
                note,
                purchaseId
            });

            await loadData();

            return true;

        } catch (error) {

            console.error("BN: errore registrazione movimento:", error);

            alert(error.message || "Errore durante il salvataggio del movimento.");

            return false;
        }
    }

    function openMovement(item, type) {

        if (!canAdjustStock()) {
            console.warn("BN: movimentazione magazzino non autorizzata.");
            return;
        }

        state.editingMovementId = null;
        state.activeItemId = item.id;
        state.movementType = type;

        $("inventory-movement-title").textContent =
            type === "load"
                ? "Carico merce"
                : type === "unload"
                    ? "Scarico materiale"
                    : "Rettifica giacenza";

        $("inventory-movement-description").textContent =
            `${item.name} · Giacenza attuale: ${formatNumber(item.quantity)} ${item.unit}`;

        $("inventory-movement-quantity-label").textContent =
            `Quantità${type === "adjustment" ? " effettivamente presente" : ""} (${item.unit})`;

        $("inventory-movement-quantity").value = "";

        $("inventory-movement-quantity").min =
            type === "adjustment" ? "0" : "0.001";

        $("inventory-movement-quantity").step = "0.001";

        $("inventory-movement-note").value = "";

        $("inventory-movement-note").required =
            type === "adjustment";

        $("inventory-movement-note").placeholder =
            type === "adjustment"
                ? "Motivo della rettifica (obbligatorio)"
                : "Es. Utilizzo, materiale danneggiato...";

        openModal(elements.movementModal);
    }

    /* ============================================
       STORICO MOVIMENTI
    ============================================ */

    
    function openHistory(item) {

        if (!canViewInventory()) return;

        const movements = state.movements.filter(
            movement => movement.itemId === item.id
        );

        $("inventory-history-title").textContent =
            `Storico: ${item.name}`;

        $("inventory-history-content").innerHTML =
            movements.length
                ? `
                    <div class="inventory-history-current">
                        Giacenza attuale
                        <strong>${formatNumber(item.quantity)} ${escapeHtml(item.unit)}</strong>
                    </div>

                    <div class="inventory-history-list">
                        ${movements.map(movement => {

                            const amount = movement.type === "adjustment"
                                ? `${movement.quantity > 0 ? "+" : ""}${formatNumber(movement.quantity)}`
                                : `${movement.type === "load" ? "+" : "−"}${formatNumber(Math.abs(movement.quantity))}`;

                            const canModify = canAdjustStock() && !movement.purchaseId;

                            return `
                                <article class="inventory-history-entry">
                                    <div>
                                        <strong>${MOVEMENT_LABELS[movement.type]}</strong>

                                        <small>
                                            ${new Date(movement.createdAt).toLocaleString("it-IT")}
                                            · ${escapeHtml(movement.operator)}
                                        </small>

                                        ${movement.note
                                            ? `<p>${escapeHtml(movement.note)}</p>`
                                            : ""}

                                        ${movement.updatedAt
                                            ? `<small>Modificato: ${new Date(movement.updatedAt).toLocaleString("it-IT")}</small>`
                                            : ""}
                                    </div>

                                    <div class="inventory-history-actions">
                                        <strong class="${movement.quantity < 0 || movement.type === "unload" ? "negative" : "positive"}">
                                            ${amount} ${escapeHtml(item.unit)}
                                        </strong>

                                        ${canModify ? `
                                            <div class="inventory-history-buttons">
                                                <button
                                                    type="button"
                                                    class="inventory-history-edit-button"
                                                    data-action="edit-movement"
                                                    data-id="${movement.id}">
                                                    Modifica
                                                </button>

                                                <button
                                                    type="button"
                                                    class="inventory-history-delete-button"
                                                    data-action="delete-movement"
                                                    data-id="${movement.id}">
                                                    Elimina
                                                </button>
                                            </div>
                                        ` : ""}
                                    </div>
                                </article>
                            `;
                        }).join("")}
                    </div>
                `
                : `
                    <div class="inventory-history-empty">
                        Non sono ancora presenti movimenti per questo articolo.
                    </div>
                `;

        openModal(elements.historyModal);
    }


    function editMovement(movementId) {

        if (!canAdjustStock()) return;

        const movement = state.movements.find(
            entry => entry.id === movementId
        );

        if (!movement || movement.purchaseId) return;

        const item = state.items.find(
            entry => entry.id === movement.itemId
        );

        if (!item) return;

        state.editingMovementId = movement.id;
        state.activeItemId = item.id;
        state.movementType = movement.type;

        $("inventory-movement-title").textContent =
            `Modifica ${MOVEMENT_LABELS[movement.type].toLowerCase()}`;

        $("inventory-movement-description").textContent =
            `${item.name} · Giacenza attuale: ${formatNumber(item.quantity)} ${item.unit}`;

        $("inventory-movement-quantity-label").textContent =
            `Quantità (${item.unit})`;

        // Carichi e scarichi hanno quantità positive.
        // Le rettifiche mantengono il proprio segno.
        $("inventory-movement-quantity").value =
            movement.type === "adjustment"
                ? movement.quantity
                : Math.abs(movement.quantity);

        $("inventory-movement-quantity").min =
            movement.type === "adjustment" ? "-999999999" : "0.001";

        $("inventory-movement-quantity").step = "0.001";

        $("inventory-movement-note").value =
            movement.note || "";

        $("inventory-movement-note").required = false;

        $("inventory-movement-note").placeholder =
            "Nota del movimento";

        // Chiude lo storico e apre la modale già esistente.
        closeModal(elements.historyModal);
        openModal(elements.movementModal);
    }

async function removeMovement(movementId) {

    if (!canAdjustStock()) return;

    const movement = state.movements.find(
        entry => entry.id === movementId
    );

    if (!movement || movement.purchaseId) return;

    const item = state.items.find(
        entry => entry.id === movement.itemId
    );

    if (!item) return;

    const confirmed = confirm(
        "Vuoi eliminare definitivamente questo movimento?\n\nLa giacenza verrà aggiornata automaticamente."
    );

    if (!confirmed) return;

    try {

        await deleteInventoryMovement(movement.id);

        await loadData();

        const updatedItem = state.items.find(
            entry => entry.id === item.id
        );

        if (updatedItem) {
            openHistory(updatedItem);
        }

    } catch (error) {

        console.error("BN: errore eliminazione movimento:", error);

        alert(
            error.message || "Errore durante l'eliminazione del movimento."
        );
    }
}

    /* ============================================
       SALVATAGGIO ARTICOLO
    ============================================ */

    
let isSavingItem = false;

    elements.itemForm.addEventListener("submit", async event => {

        event.preventDefault();

        // Impedisce doppi invii mentre il salvataggio è in corso.
        if (isSavingItem) return;

        const submitButton = elements.itemForm.querySelector(
            'button[type="submit"]'
        );

        isSavingItem = true;

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "Salvataggio...";
        }

        const isEditing = Boolean(state.editingId);

        try {

            if (isEditing && !canEditInventory()) {
                throw new Error("Non hai i permessi necessari per modificare gli articoli.");
            }

            if (!isEditing && !canCreateInventory()) {
                throw new Error("Non hai i permessi necessari per creare nuovi articoli.");
            }

            const name = $("inventory-item-name").value.trim();
            const category = $("inventory-item-category").value;
            const unit = $("inventory-item-unit").value;
            const minimum = Number($("inventory-item-minimum").value);
            const notes = $("inventory-item-notes").value.trim();

            if (!name || !category || !unit ||
                !Number.isFinite(minimum) || minimum < 0) {
                throw new Error("Controlla i campi obbligatori dell'articolo.");
            }

            if (isEditing) {

                const item = state.items.find(
                    entry => entry.id === state.editingId
                );

                if (!item) {
                    throw new Error("Articolo non trovato.");
                }

                await updateInventoryItem(item.id, {
                    name,
                    category,
                    minimum,
                    notes,
                    active: $("inventory-item-active").checked
                });

            } else {

                const quantity = canAdjustStock()
                    ? Number($("inventory-item-quantity").value)
                    : 0;

                if (!Number.isFinite(quantity) || quantity < 0) {
                    throw new Error("La quantità iniziale non è valida.");
                }

                const newItem = await createInventoryItem({
                    name,
                    category,
                    unit,
                    minimum,
                    notes
                });

                if (quantity > 0) {

                    await createInventoryMovement({
                        itemId: newItem.id,
                        type: "load",
                        quantity,
                        note: "Giacenza iniziale"
                    });
                }
            }

            await loadData();

            closeModal(elements.itemModal);

        } catch (error) {

            console.error("BN: errore salvataggio articolo:", error);

            alert(error.message || "Errore durante il salvataggio dell'articolo.");

        } finally {

            // Il pulsante torna disponibile anche se il salvataggio fallisce.
            isSavingItem = false;

            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = "Salva articolo";
            }
        }
    });


    /* ============================================
       SALVATAGGIO MOVIMENTAZIONE
    ============================================ */

    elements.movementForm.addEventListener("submit", async event => {

        event.preventDefault();

        if (!canAdjustStock()) {
            alert("Non hai i permessi necessari per modificare le giacenze.");
            return;
        }

        // MODIFICA DI UN MOVIMENTO ESISTENTE
        if (state.editingMovementId) {

            const movement = state.movements.find(
                entry => entry.id === state.editingMovementId
            );

            const quantity = Number(
                $("inventory-movement-quantity").value
            );

            const note = $("inventory-movement-note").value.trim();

            if (!movement) {
                alert("Movimento non trovato.");
                return;
            }

            if (
                !Number.isFinite(quantity) ||
                (movement.type === "adjustment" ? quantity === 0 : quantity <= 0)
            ) {
                alert("Inserisci una quantità valida.");
                return;
            }

            try {

                await updateInventoryMovement({
                    movementId: movement.id,
                    type: movement.type,
                    quantity,
                    note
                });

                const itemId = movement.itemId;

                state.editingMovementId = null;

                await loadData();

                closeModal(elements.movementModal);

                const updatedItem = state.items.find(
                    entry => entry.id === itemId
                );

                if (updatedItem) {
                    openHistory(updatedItem);
                }

            } catch (error) {

                console.error("BN: errore modifica movimento:", error);

                alert(error.message || "Errore durante la modifica del movimento.");
            }

            return;
        }

        const item = state.items.find(
            entry => entry.id === state.activeItemId
        );

        const quantity = Number(
            $("inventory-movement-quantity").value
        );

        const note = $("inventory-movement-note").value;

        if (!item || !Number.isFinite(quantity) || quantity < 0) {
            return;
        }

        if (state.movementType !== "adjustment" && quantity <= 0) {
            return;
        }

        if (state.movementType === "unload" && quantity > item.quantity) {

            alert(
                `Quantità non disponibile. Giacenza attuale: ${formatNumber(item.quantity)} ${item.unit}.`
            );

            return;
        }

        const success = state.movementType === "adjustment"
            ? await addMovement(item, "adjustment", 0, note, quantity)
            : await addMovement(item, state.movementType, quantity, note);

        if (!success) {
            return;
        }

        closeModal(elements.movementModal);
    });

    /* ============================================
       EVENTI TABELLA MAGAZZINO
    ============================================ */

    elements.table.addEventListener("click", event => {

        const button = event.target.closest("button[data-action]");

        if (!button) return;

        if (!canViewInventory()) return;

        const item = state.items.find(
            entry => entry.id === button.dataset.id
        );

        if (!item) return;

        const action = button.dataset.action;

        if (action === "edit" && canEditInventory()) {
            openItem(item);
        }

        if (
            ["load", "unload", "adjustment"].includes(action) &&
            canAdjustStock()
        ) {
            openMovement(item, action);
        }

        if (action === "history") {
            openHistory(item);
        }
    });

    $("inventory-history-content").addEventListener("click", event => {

        const button = event.target.closest("button[data-action]");

        if (!button) return;

        if (button.dataset.action === "edit-movement") {
            editMovement(button.dataset.id);
        }

        if (button.dataset.action === "delete-movement") {
            removeMovement(button.dataset.id);
        }
    });

    /* ============================================
       EVENTI INTERFACCIA
    ============================================ */

    $("add-inventory-item-button").addEventListener(
        "click",
        () => openItem()
    );

    $("inventory-empty-add").addEventListener(
        "click",
        () => openItem()
    );

    elements.search.addEventListener("input", render);
    elements.category.addEventListener("change", render);
    elements.status.addEventListener("change", render);

    $("inventory-item-cancel").addEventListener(
        "click",
        () => closeModal(elements.itemModal)
    );

    $("inventory-item-close").addEventListener(
        "click",
        () => closeModal(elements.itemModal)
    );

    $("inventory-movement-cancel").addEventListener(
        "click",
        () => closeModal(elements.movementModal)
    );

    $("inventory-movement-close").addEventListener(
        "click",
        () => closeModal(elements.movementModal)
    );

    $("inventory-history-close").addEventListener(
        "click",
        () => closeModal(elements.historyModal)
    );

    [
        elements.itemModal,
        elements.movementModal,
        elements.historyModal
    ].forEach(modal => {

        modal.addEventListener("click", event => {

            if (event.target === modal) {
                closeModal(modal);
            }
        });
    });

    /* ============================================
       AGGIORNAMENTO CONFIGURAZIONE
    ============================================ */

    function refreshConfiguration() {

        const currentFilter = elements.category.value;

        fillCategorySelect(
            elements.category,
            true,
            currentFilter
        );

        loadData();
    }

    if (settingsApi?.setOnChange) {
        settingsApi.setOnChange(refreshConfiguration);
    }

    /* ============================================
       INTEGRAZIONE CON ACQUISTI
    ============================================ */

    async function receivePurchaseItem(
        itemId,
        quantity,
        note = "Ricezione acquisto",
        purchaseId = null
    ) {

        if (!canAdjustStock()) {
            console.warn("BN: carico da acquisto non autorizzato.");
            return false;
        }

        const item = state.items.find(
            entry => entry.id === itemId && entry.active
        );

        const amount = Number(quantity);

        if (!item || !Number.isFinite(amount) || amount <= 0) {
            return false;
        }

        return addMovement(
            item,
            "load",
            amount,
            note,
            null,
            purchaseId
        );
    }

    // Elimina i carichi generati da un acquisto.
    // Richiede adjust_stock perché modifica le giacenze.

    async function deletePurchaseMovements(purchaseId) {

        if (!canAdjustStock()) {
            return {
                ok: false,
                message: "Non hai i permessi necessari per modificare le giacenze."
            };
        }

        try {

            const result = await deletePurchaseMovementsFromDB(purchaseId);

            if (!result.ok) return result;

            await loadData();

            return { ok: true };

        } catch (error) {

            console.error("BN: errore eliminazione movimenti acquisto:", error);

            return {
                ok: false,
                message: error.message || "Errore durante l'eliminazione dei movimenti."
            };
        }
    }

    /* ============================================
       LETTURA ARTICOLI PER ALTRI MODULI
    ============================================ */

    function getItems({ includeInactive = false } = {}) {

        if (!canViewInventory()) {
            console.warn("BN: lettura articoli non autorizzata.");
            return [];
        }

        return state.items
            .filter(item => includeInactive || item.active)
            .map(item => ({ ...item }));
    }

    /* ============================================
       EVENTI PERMESSI
    ============================================ */

    window.addEventListener("bn:permissions-loaded", () => {
        render();
    });

    window.addEventListener("bn:permissions-cleared", () => {

        elements.table.innerHTML = "";

        elements.count.textContent = "";
        elements.total.textContent = "";
        elements.low.textContent = "";
        elements.out.textContent = "";

        elements.empty.hidden = true;

        closeModal(elements.itemModal);
        closeModal(elements.movementModal);
        closeModal(elements.historyModal);

        updatePermissionsUI();
    });

    /* ============================================
       AVVIO MODULO
    ============================================ */

    fillCategorySelect(elements.category, true);

    render();

    return {
        render,
        loadData,
        refreshConfiguration,
        receivePurchaseItem,
        deletePurchaseMovements,
        getItems
    };
}
