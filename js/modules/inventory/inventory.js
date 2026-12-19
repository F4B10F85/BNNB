
/* ============================================
   BN - NAIL & BEAUTY
   MODULO MAGAZZINO - PRIMA VERSIONE

   Dati dimostrativi in memoria: saranno sostituiti
   dal repository Supabase in una fase successiva.
============================================ */

import { hasPermission } from "../../core/permissions.js";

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
        movementType: null
    };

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

    function addMovement(
        item,
        type,
        quantity,
        note,
        targetQuantity = null,
        purchaseId = null
    ) {

        // Tutte le variazioni di giacenza richiedono adjust_stock.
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

        item.quantity = Number(next.toFixed(3));

        state.movements.unshift({
            id: crypto.randomUUID(),
            itemId: item.id,
            itemName: item.name,
            type,
            quantity: type === "adjustment"
                ? Number((next - previous).toFixed(3))
                : quantity,
            previous,
            next: item.quantity,
            note: note.trim(),
            operator: "Utente demo",
            createdAt: new Date().toISOString(),

            // Collega il movimento all'acquisto che lo ha generato.
            purchaseId
        });

        return true;
    }

    function openMovement(item, type) {

        if (!canAdjustStock()) {
            console.warn("BN: movimentazione magazzino non autorizzata.");
            return;
        }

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

        if (!canViewInventory()) {
            console.warn("BN: visualizzazione storico non autorizzata.");
            return;
        }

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

                            const amount =
                                movement.type === "adjustment"
                                    ? `${movement.quantity > 0 ? "+" : ""}${formatNumber(movement.quantity)}`
                                    : `${movement.type === "load" ? "+" : "−"}${formatNumber(movement.quantity)}`;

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
                                    </div>

                                    <strong class="${movement.quantity < 0 || movement.type === "unload" ? "negative" : "positive"}">
                                        ${amount} ${escapeHtml(item.unit)}
                                    </strong>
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

    /* ============================================
       SALVATAGGIO ARTICOLO
    ============================================ */

    elements.itemForm.addEventListener("submit", event => {

        event.preventDefault();

        const isEditing = Boolean(state.editingId);

        if (isEditing && !canEditInventory()) {
            alert("Non hai i permessi necessari per modificare gli articoli.");
            return;
        }

        if (!isEditing && !canCreateInventory()) {
            alert("Non hai i permessi necessari per creare nuovi articoli.");
            return;
        }

        const name = $("inventory-item-name").value.trim();
        const category = $("inventory-item-category").value;
        const unit = $("inventory-item-unit").value;
        const minimum = Number($("inventory-item-minimum").value);
        const notes = $("inventory-item-notes").value.trim();

        if (!name || !category || !unit ||
            !Number.isFinite(minimum) || minimum < 0) {
            return;
        }

        if (isEditing) {

            const item = state.items.find(
                entry => entry.id === state.editingId
            );

            if (!item) return;

            Object.assign(item, {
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
                return;
            }

            const item = {
                id: crypto.randomUUID(),
                name,
                category,
                unit,
                quantity: 0,
                minimum,
                notes,
                active: true
            };

            state.items.push(item);

            // La giacenza iniziale viene registrata come primo carico.
            // Senza adjust_stock, l'articolo parte da zero.
            if (quantity > 0) {

                const success = addMovement(
                    item,
                    "load",
                    quantity,
                    "Giacenza iniziale"
                );

                if (!success) {
                    state.items = state.items.filter(
                        entry => entry.id !== item.id
                    );

                    return;
                }
            }
        }

        closeModal(elements.itemModal);
        render();
    });

    /* ============================================
       SALVATAGGIO MOVIMENTAZIONE
    ============================================ */

    elements.movementForm.addEventListener("submit", event => {

        event.preventDefault();

        if (!canAdjustStock()) {
            alert("Non hai i permessi necessari per modificare le giacenze.");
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

        const success =
            state.movementType === "adjustment"
                ? addMovement(item, "adjustment", 0, note, quantity)
                : addMovement(item, state.movementType, quantity, note);

        if (!success) {
            alert("La quantità indicata non è valida.");
            return;
        }

        closeModal(elements.movementModal);
        render();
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

    function refreshConfiguration(change = {}) {

        if (change.action === "rename" && change.type === "category") {

            state.items.forEach(item => {

                if (item.category === change.oldName) {
                    item.category = change.newName;
                }
            });
        }

        if (change.action === "rename" && change.type === "unit") {

            state.items.forEach(item => {

                if (item.unit === change.oldName) {
                    item.unit = change.newName;
                }
            });
        }

        const currentFilter = elements.category.value;

        fillCategorySelect(
            elements.category,
            true,
            currentFilter
        );

        render();
    }

    if (settingsApi?.setOnChange) {
        settingsApi.setOnChange(refreshConfiguration);
    }

    /* ============================================
       INTEGRAZIONE CON ACQUISTI
    ============================================ */

    function receivePurchaseItem(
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

        const success = addMovement(
            item,
            "load",
            amount,
            note,
            null,
            purchaseId
        );

        if (success) render();

        return success;
    }

    // Elimina i carichi generati da un acquisto.
    // Richiede adjust_stock perché modifica le giacenze.
    function deletePurchaseMovements(purchaseId) {

        if (!canAdjustStock()) {
            return {
                ok: false,
                message: "Non hai i permessi necessari per modificare le giacenze."
            };
        }

        const linkedMovements = state.movements.filter(
            movement => movement.purchaseId === purchaseId
        );

        if (linkedMovements.length === 0) {
            return { ok: true };
        }

        if (linkedMovements.some(
            movement => movement.type !== "load"
        )) {
            return {
                ok: false,
                message: "Sono presenti movimenti non compatibili con l'eliminazione."
            };
        }

        // Controlla che non esistano movimentazioni successive
        // sugli stessi articoli, estranee all'acquisto da eliminare.
        for (const movement of linkedMovements) {

            const movementIndex = state.movements.indexOf(movement);

            const hasLaterMovement = state.movements
                .slice(0, movementIndex)
                .some(otherMovement =>
                    otherMovement.itemId === movement.itemId &&
                    otherMovement.purchaseId !== purchaseId
                );

            if (hasLaterMovement) {

                return {
                    ok: false,
                    message:
                        `Non è possibile eliminare questo acquisto perché l'articolo "${movement.itemName}" ha già subito altre movimentazioni successive.`
                };
            }
        }

        const quantitiesToRemove = new Map();

        for (const movement of linkedMovements) {

            const current =
                quantitiesToRemove.get(movement.itemId) || 0;

            quantitiesToRemove.set(
                movement.itemId,
                current + movement.quantity
            );
        }

        // Verifica tutte le giacenze prima di modificare i dati.
        for (const [itemId, quantity] of quantitiesToRemove) {

            const item = state.items.find(
                entry => entry.id === itemId
            );

            if (!item || item.quantity - quantity < -0.0005) {

                return {
                    ok: false,
                    message: "Non è possibile ripristinare correttamente tutte le giacenze."
                };
            }
        }

        // Ripristina le giacenze.
        for (const [itemId, quantity] of quantitiesToRemove) {

            const item = state.items.find(
                entry => entry.id === itemId
            );

            item.quantity = Number(
                (item.quantity - quantity).toFixed(3)
            );
        }

        // Rimuove i movimenti collegati all'acquisto.
        const movementIds = new Set(
            linkedMovements.map(movement => movement.id)
        );

        state.movements = state.movements.filter(
            movement => !movementIds.has(movement.id)
        );

        render();

        return { ok: true };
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
        refreshConfiguration,
        receivePurchaseItem,
        deletePurchaseMovements,
        getItems
    };
}
