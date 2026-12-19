
/* ============================================
   BN - NAIL & BEAUTY
   MODULO ACQUISTI
   Dati dimostrativi in memoria, in attesa di Supabase.
============================================ */

import { hasPermission, arePermissionsLoaded } from "../../core/permissions.js";

export function initializePurchases({ inventoryApi } = {}) {
    const suppliers = [];
    const orders = [];

    let editingSupplierId = null;
    let receivingOrderId = null;
    let editingOrderId = null;
    let orderMode = "order";
    let nextOrderNumber = 1;

    const $ = id => document.getElementById(id);

    const supplierModal = $("purchase-supplier-modal");
    const orderModal = $("purchase-order-modal");
    const receiveModal = $("purchase-receive-modal");
    const detailModal = $("purchase-detail-modal");

    // --------------------------------------------
    // PERMESSI
    // --------------------------------------------

    function canViewPurchases() {
        return hasPermission("purchases", "view");
    }

    function canCreatePurchases() {
        return hasPermission("purchases", "create");
    }

    function canEditPurchases() {
        return hasPermission("purchases", "edit");
    }

    function canDeletePurchases() {
        return hasPermission("purchases", "delete");
    }

    function canAdjustInventory() {
        return hasPermission("inventory", "adjust_stock");
    }

    function canCreateDirectPurchase() {
        return canCreatePurchases() && canAdjustInventory();
    }

    function canReceivePurchase() {
        return canEditPurchases() && canAdjustInventory();
    }

    function canDeletePurchase() {
        return canDeletePurchases() && canAdjustInventory();
    }

    function showPermissionError() {
        alert("Non disponi delle autorizzazioni necessarie per eseguire questa operazione.");
    }

    // --------------------------------------------
    // FUNZIONI GENERALI
    // --------------------------------------------

    function escapeHtml(value = "") {
        return String(value).replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function money(value) {
        return new Intl.NumberFormat("it-IT", {
            style: "currency",
            currency: "EUR"
        }).format(Number(value) || 0);
    }

    function dateToday() {
        const d = new Date();

        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }

    function formatDate(value) {
        if (!value) return "—";

        const [y, m, d] = value.split("-");

        return `${d}/${m}/${y}`;
    }

    function openModal(modal) {
        if (!modal) return;

        modal.classList.add("active");
        modal.setAttribute("aria-hidden", "false");
    }

    function closeModal(modal) {
        if (!modal) return;

        modal.classList.remove("active");
        modal.setAttribute("aria-hidden", "true");
    }

    function closeAllModals() {
        [supplierModal, orderModal, receiveModal, detailModal]
            .forEach(closeModal);
    }

    function orderTotal(order) {
        return order.lines.reduce(
            (sum, line) => sum + line.quantity * line.unitPrice,
            0
        );
    }

    function getSupplierName(id) {
        return suppliers.find(s => s.id === id)?.name || "Acquisto senza fornitore";
    }

    function statusText(order) {
        return ({
            draft: "Bozza",
            sent: "Inviato",
            partial: "Parzialmente ricevuto",
            received: "Ricevuto",
            cancelled: "Annullato"
        })[order.status] || "—";
    }

    function statusClass(order) {
        return `purchase-status ${order.status}`;
    }

    // --------------------------------------------
    // NAVIGAZIONE INTERNA
    // --------------------------------------------

    function setTab(tab) {
        if (!canViewPurchases()) return;

        document.querySelectorAll("[data-purchase-tab]").forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.purchaseTab === tab
            );
        });

        $("purchase-orders-panel").hidden = tab !== "orders";
        $("purchase-suppliers-panel").hidden = tab !== "suppliers";
        $("purchase-history-panel").hidden = tab !== "history";
    }

    // --------------------------------------------
    // FORNITORI
    // --------------------------------------------

    function renderSuppliers() {
        if (!canViewPurchases()) return;

        const active = suppliers.filter(s => s.active);

        $("purchase-supplier-count").textContent = active.length;
        $("purchase-suppliers-empty").hidden = suppliers.length > 0;

        $("purchase-suppliers-body").innerHTML = suppliers.map(s => `
            <tr>
                <td>
                    <strong>${escapeHtml(s.name)}</strong>
                    ${s.address ? `<small>${escapeHtml(s.address)}</small>` : ""}
                </td>
                <td>${escapeHtml(s.vat || "—")}</td>
                <td>${escapeHtml(s.phone || "—")}</td>
                <td>${escapeHtml(s.email || "—")}</td>
                <td>
                    <span class="purchase-status ${s.active ? "received" : "cancelled"}">
                        ${s.active ? "Attivo" : "Disattivato"}
                    </span>
                </td>
                <td>
                    <div class="purchase-row-actions">
                        ${canEditPurchases() ? `
                            <button type="button" data-supplier-action="edit" data-id="${s.id}">
                                Modifica
                            </button>
                            <button type="button" data-supplier-action="toggle" data-id="${s.id}">
                                ${s.active ? "Disattiva" : "Riattiva"}
                            </button>
                        ` : ""}
                    </div>
                </td>
            </tr>
        `).join("");

        fillSupplierSelect();
    }

    function fillSupplierSelect(selected = "") {
        const select = $("purchase-order-supplier");

        const active = suppliers.filter(s => s.active);

        const emptyLabel = orderMode === "direct"
            ? "Acquisto senza fornitore"
            : "Seleziona fornitore";

        select.innerHTML = `
            <option value="">${emptyLabel}</option>
            ${active.map(s => `
                <option value="${s.id}">${escapeHtml(s.name)}</option>
            `).join("")}
        `;

        select.value = selected;
        select.required = orderMode === "order";
    }

    function openSupplier(supplier = null) {
        if (supplier && !canEditPurchases()) {
            showPermissionError();
            return;
        }

        if (!supplier && !canCreatePurchases()) {
            showPermissionError();
            return;
        }

        editingSupplierId = supplier?.id || null;

        $("purchase-supplier-title").textContent =
            supplier ? "Modifica fornitore" : "Nuovo fornitore";

        $("supplier-name").value = supplier?.name || "";
        $("supplier-vat").value = supplier?.vat || "";
        $("supplier-phone").value = supplier?.phone || "";
        $("supplier-email").value = supplier?.email || "";
        $("supplier-address").value = supplier?.address || "";
        $("supplier-notes").value = supplier?.notes || "";
        $("supplier-active").checked = supplier?.active ?? true;

        openModal(supplierModal);
    }

    // --------------------------------------------
    // ORDINI E ARTICOLI
    // --------------------------------------------

    function getActiveItems() {
        return inventoryApi?.getItems?.() || [];
    }

    function addOrderLine(itemId = "", quantity = "1", unitPrice = "0") {
        if (!canViewPurchases()) return;

        const items = getActiveItems();

        const row = document.createElement("div");
        row.className = "purchase-line-row";

        row.innerHTML = `
            <label>
                Articolo
                <select class="purchase-line-item" required>
                    <option value="">Seleziona articolo</option>
                    ${items.map(item => `
                        <option value="${item.id}">
                            ${escapeHtml(item.name)} · ${escapeHtml(item.unit)}
                        </option>
                    `).join("")}
                </select>
            </label>

            <label>
                Quantità
                <input class="purchase-line-quantity"
                    type="number" min="0.001" step="0.001"
                    value="${escapeHtml(quantity)}" required>
            </label>

            <label>
                Prezzo unitario (€)
                <input class="purchase-line-price"
                    type="number" min="0" step="0.01"
                    value="${escapeHtml(unitPrice)}" required>
            </label>

            <button type="button"
                class="purchase-remove-line"
                aria-label="Rimuovi articolo"
                title="Rimuovi articolo">×</button>
        `;

        row.querySelector(".purchase-line-item").value = itemId;

        row.querySelectorAll("input, select").forEach(input => {
            input.addEventListener("input", updateOrderTotal);
        });

        row.querySelector(".purchase-remove-line").addEventListener("click", () => {
            row.remove();
            updateOrderTotal();
        });

        $("purchase-order-lines").appendChild(row);

        updateOrderTotal();
    }

    function readOrderLines() {
        return [...document.querySelectorAll(".purchase-line-row")]
            .map(row => {
                const item = getActiveItems().find(
                    entry => entry.id === row.querySelector(".purchase-line-item").value
                );

                return item ? {
                    itemId: item.id,
                    itemName: item.name,
                    unit: item.unit,
                    quantity: Number(row.querySelector(".purchase-line-quantity").value),
                    unitPrice: Number(row.querySelector(".purchase-line-price").value),
                    receivedQuantity: 0
                } : null;
            })
            .filter(Boolean);
    }

    function updateOrderTotal() {
        const total = [...document.querySelectorAll(".purchase-line-row")]
            .reduce((sum, row) => {
                const quantity = Number(
                    row.querySelector(".purchase-line-quantity").value
                ) || 0;

                const price = Number(
                    row.querySelector(".purchase-line-price").value
                ) || 0;

                return sum + quantity * price;
            }, 0);

        $("purchase-order-total").textContent = money(total);
    }

    function openOrder(mode = "order", existing = null) {
        if (existing && !canEditPurchases()) {
            showPermissionError();
            return;
        }

        if (!existing && mode === "direct" && !canCreateDirectPurchase()) {
            showPermissionError();
            return;
        }

        if (!existing && mode === "order" && !canCreatePurchases()) {
            showPermissionError();
            return;
        }

        orderMode = mode;
        editingOrderId = existing?.id || null;

        $("purchase-order-title").textContent =
            mode === "direct"
                ? "Registra acquisto diretto"
                : existing
                    ? `Modifica ${existing.number}`
                    : "Nuovo ordine di acquisto";

        $("purchase-order-subtitle").textContent =
            mode === "direct"
                ? "La merce verrà caricata subito nel Magazzino."
                : "La merce entrerà in Magazzino solo dopo la ricezione.";

        $("purchase-order-date").value = existing?.date || dateToday();
        $("purchase-order-notes").value = existing?.notes || "";
        $("purchase-order-lines").innerHTML = "";

        fillSupplierSelect(existing?.supplierId || "");

        $("purchase-order-save").textContent =
            mode === "direct"
                ? "Registra acquisto e carica merce"
                : existing
                    ? "Salva modifiche"
                    : "Salva bozza";

        if (existing) {
            existing.lines.forEach(line => {
                addOrderLine(line.itemId, line.quantity, line.unitPrice);
            });
        } else {
            addOrderLine();
        }

        openModal(orderModal);
    }

    // --------------------------------------------
    // RICEZIONE MERCE
    // --------------------------------------------

    function openReceive(order) {
        if (!canReceivePurchase()) {
            showPermissionError();
            return;
        }

        receivingOrderId = order.id;

        const pending = order.lines.filter(
            line => line.quantity > line.receivedQuantity
        );

        $("purchase-receive-lines").innerHTML = pending.map(line => `
            <label class="purchase-receive-line">
                <span>
                    <strong>${escapeHtml(line.itemName)}</strong>
                    <small>
                        Ordinati: ${line.quantity} ${escapeHtml(line.unit)}
                        · Già ricevuti: ${line.receivedQuantity} ${escapeHtml(line.unit)}
                        · Da ricevere: ${Number((line.quantity - line.receivedQuantity).toFixed(3))} ${escapeHtml(line.unit)}
                    </small>
                </span>

                <input
                    type="number"
                    min="0"
                    max="${Number((line.quantity - line.receivedQuantity).toFixed(3))}"
                    step="0.001"
                    value="0"
                    data-receive-line="${line.itemId}"
                    aria-label="Quantità ricevuta ${escapeHtml(line.itemName)}">
            </label>
        `).join("");

        $("purchase-receive-note").value = "";

        openModal(receiveModal);
    }

    // --------------------------------------------
    // DETTAGLIO ACQUISTO
    // --------------------------------------------

    function openDetail(order) {
        if (!canViewPurchases()) {
            showPermissionError();
            return;
        }

        $("purchase-detail-title").textContent = `Ordine ${order.number}`;

        $("purchase-detail-subtitle").textContent =
            `${formatDate(order.date)} · ${getSupplierName(order.supplierId)} · ${statusText(order)}`;

        $("purchase-detail-content").innerHTML = `
            <div class="purchase-detail-lines">
                <table class="purchase-table">
                    <thead>
                        <tr>
                            <th>Articolo</th>
                            <th>Ordinato</th>
                            <th>Ricevuto</th>
                            <th>Prezzo unit.</th>
                            <th>Totale</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${order.lines.map(line => `
                            <tr>
                                <td><strong>${escapeHtml(line.itemName)}</strong></td>
                                <td>${line.quantity} ${escapeHtml(line.unit)}</td>
                                <td>${line.receivedQuantity} ${escapeHtml(line.unit)}</td>
                                <td>${money(line.unitPrice)}</td>
                                <td>${money(line.quantity * line.unitPrice)}</td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
            </div>

            <div class="purchase-total">
                Totale ordine <strong>${money(orderTotal(order))}</strong>
            </div>

            ${order.notes ? `
                <p class="purchase-detail-note">${escapeHtml(order.notes)}</p>
            ` : ""}

            ${order.receipts?.length ? `
                <h3 class="purchase-receipts-title">Ricezioni registrate</h3>
                ${order.receipts.map(r => `
                    <p class="purchase-receipt-entry">
                        ${formatDate(r.date)} · ${escapeHtml(r.note || "Ricezione merce")}
                    </p>
                `).join("")}
            ` : ""}
        `;

        openModal(detailModal);
    }

    // --------------------------------------------
    // ELIMINAZIONE ACQUISTO
    // --------------------------------------------

    function deleteOrder(order) {
        if (!canDeletePurchase()) {
            showPermissionError();
            return;
        }

        const confirmed = confirm(
            `Vuoi eliminare definitivamente l'acquisto ${order.number}?\n\nVerranno eliminati anche i relativi carichi di Magazzino.`
        );

        if (!confirmed) return;

        if (typeof inventoryApi?.deletePurchaseMovements !== "function") {
            alert("Impossibile eliminare l'acquisto: funzione Magazzino non disponibile.");
            return;
        }

        const result = inventoryApi.deletePurchaseMovements(order.id);

        if (!result?.ok) {
            alert(result?.message || "Non è possibile eliminare questo acquisto.");
            return;
        }

        const index = orders.findIndex(entry => entry.id === order.id);

        if (index !== -1) {
            orders.splice(index, 1);
        }

        closeModal(detailModal);

        render();
    }

    // --------------------------------------------
    // SALVATAGGIO FORNITORE
    // --------------------------------------------

    $("purchase-supplier-form").addEventListener("submit", event => {
        event.preventDefault();

        if (editingSupplierId && !canEditPurchases()) {
            showPermissionError();
            return;
        }

        if (!editingSupplierId && !canCreatePurchases()) {
            showPermissionError();
            return;
        }

        const data = {
            name: $("supplier-name").value.trim(),
            vat: $("supplier-vat").value.trim(),
            phone: $("supplier-phone").value.trim(),
            email: $("supplier-email").value.trim(),
            address: $("supplier-address").value.trim(),
            notes: $("supplier-notes").value.trim(),
            active: $("supplier-active").checked
        };

        if (!data.name) return;

        if (editingSupplierId) {
            const supplier = suppliers.find(s => s.id === editingSupplierId);

            if (!supplier) return;

            Object.assign(supplier, data);
        } else {
            suppliers.push({
                id: crypto.randomUUID(),
                ...data
            });
        }

        editingSupplierId = null;

        closeModal(supplierModal);
        render();
    });

    // --------------------------------------------
    // SALVATAGGIO ORDINE / ACQUISTO DIRETTO
    // --------------------------------------------

    $("purchase-order-form").addEventListener("submit", event => {
        event.preventDefault();

        const existingOrder = editingOrderId
            ? orders.find(o => o.id === editingOrderId)
            : null;

        if (existingOrder && !canEditPurchases()) {
            showPermissionError();
            return;
        }

        if (!existingOrder && orderMode === "direct" && !canCreateDirectPurchase()) {
            showPermissionError();
            return;
        }

        if (!existingOrder && orderMode === "order" && !canCreatePurchases()) {
            showPermissionError();
            return;
        }

        const lines = readOrderLines();

        if (
            !lines.length ||
            lines.some(line =>
                !Number.isFinite(line.quantity) ||
                line.quantity <= 0 ||
                !Number.isFinite(line.unitPrice) ||
                line.unitPrice < 0
            )
        ) {
            alert("Controlla gli articoli, le quantità e i prezzi inseriti.");
            return;
        }

        if (!$("purchase-order-date").value) return;

        // Verifica preventiva di tutti gli articoli prima di qualsiasi carico.
        const activeItems = getActiveItems();

        if (lines.some(line =>
            !activeItems.some(item => item.id === line.itemId)
        )) {
            alert("Uno o più articoli non sono più attivi in Magazzino.");
            return;
        }

        const order = existingOrder || {
            id: crypto.randomUUID(),
            number: `ACQ-${String(nextOrderNumber).padStart(5, "0")}`,
            kind: orderMode,
            supplierId: null,
            date: "",
            notes: "",
            lines: [],
            status: orderMode === "direct" ? "received" : "draft",
            receipts: []
        };

        order.supplierId = $("purchase-order-supplier").value || null;
        order.date = $("purchase-order-date").value;
        order.notes = $("purchase-order-notes").value.trim();
        order.lines = lines;

        if (orderMode === "direct") {
            // L'acquisto diretto carica subito la merce.
            for (const line of lines) {
                const ok = inventoryApi?.receivePurchaseItem?.(
                    line.itemId,
                    line.quantity,
                    `Acquisto diretto ${order.number}`,
                    order.id
                );

                if (!ok) {
                    alert(`Non è stato possibile caricare ${line.itemName} nel Magazzino. Verifica lo stato degli articoli e riprova.`);
                    return;
                }

                line.receivedQuantity = line.quantity;
            }

            order.receipts.push({
                date: order.date,
                note: "Acquisto diretto"
            });
        }

        if (!existingOrder) {
            orders.push(order);
            nextOrderNumber++;
        }

        editingOrderId = null;

        closeModal(orderModal);
        render();
    });

    // --------------------------------------------
    // REGISTRAZIONE RICEZIONE
    // --------------------------------------------

    $("purchase-receive-form").addEventListener("submit", event => {
        event.preventDefault();

        if (!canReceivePurchase()) {
            showPermissionError();
            return;
        }

        const order = orders.find(o => o.id === receivingOrderId);

        if (!order) return;

        const inputs = [
            ...document.querySelectorAll("[data-receive-line]")
        ];

        const updates = inputs
            .map(input => ({
                itemId: input.dataset.receiveLine,
                quantity: Number(input.value)
            }))
            .filter(x => x.quantity > 0);

        // Prima vengono verificate tutte le quantità.
        for (const update of updates) {
            const line = order.lines.find(
                l => l.itemId === update.itemId
            );

            if (
                !line ||
                !Number.isFinite(update.quantity) ||
                update.quantity > line.quantity - line.receivedQuantity
            ) {
                alert("Una quantità supera quella ancora da ricevere.");
                return;
            }

            if (!getActiveItems().some(item => item.id === update.itemId)) {
                alert(`L'articolo ${line.itemName} non è più attivo in Magazzino.`);
                return;
            }
        }

        if (!updates.length) {
            alert("Inserisci almeno una quantità ricevuta.");
            return;
        }

        const note = $("purchase-receive-note").value.trim();

        // Tutte le verifiche sono state superate: si procede con i carichi.
        for (const update of updates) {
            const line = order.lines.find(
                l => l.itemId === update.itemId
            );

            const ok = inventoryApi?.receivePurchaseItem?.(
                line.itemId,
                update.quantity,
                `Ordine ${order.number}${note ? ` · ${note}` : ""}`,
                order.id
            );

            if (!ok) {
                alert(`Errore durante il carico di ${line.itemName}. Controlla il Magazzino prima di ripetere l'operazione.`);
                return;
            }

            line.receivedQuantity = Number(
                (line.receivedQuantity + update.quantity).toFixed(3)
            );
        }

        const allReceived = order.lines.every(
            line => line.receivedQuantity >= line.quantity
        );

        order.status = allReceived ? "received" : "partial";

        order.receipts.push({
            date: dateToday(),
            note: note || "Ricezione merce"
        });

        closeModal(receiveModal);
        render();
    });

    // --------------------------------------------
    // EVENTI: PULSANTI PRINCIPALI
    // --------------------------------------------

    $("purchase-new-supplier-button").addEventListener("click", () => {
        openSupplier();
    });

    $("purchase-new-order-button").addEventListener("click", () => {
        openOrder("order");
    });

    $("purchase-direct-button").addEventListener("click", () => {
        openOrder("direct");
    });

    $("purchase-add-line").addEventListener("click", () => {
        if (!canCreatePurchases() && !canEditPurchases()) {
            showPermissionError();
            return;
        }

        addOrderLine();
    });

    document.querySelectorAll("[data-purchase-tab]").forEach(button => {
        button.addEventListener("click", () => {
            setTab(button.dataset.purchaseTab);
        });
    });

    // --------------------------------------------
    // EVENTI: FORNITORI
    // --------------------------------------------

    $("purchase-suppliers-body").addEventListener("click", event => {
        const button = event.target.closest("button[data-supplier-action]");

        if (!button) return;

        const supplier = suppliers.find(
            s => s.id === button.dataset.id
        );

        if (!supplier) return;

        if (button.dataset.supplierAction === "edit") {
            if (!canEditPurchases()) {
                showPermissionError();
                return;
            }

            openSupplier(supplier);
        }

        if (button.dataset.supplierAction === "toggle") {
            if (!canEditPurchases()) {
                showPermissionError();
                return;
            }

            supplier.active = !supplier.active;

            render();
        }
    });

    // --------------------------------------------
    // EVENTI: ORDINI
    // --------------------------------------------

    $("purchase-orders-body").addEventListener("click", event => {
        const button = event.target.closest("button[data-order-action]");

        if (!button) return;

        const order = orders.find(
            o => o.id === button.dataset.id
        );

        if (!order) return;

        const action = button.dataset.orderAction;

        if (action === "delete") {
            deleteOrder(order);
            return;
        }

        if (action === "detail") {
            openDetail(order);
            return;
        }

        if (action === "edit" && order.status === "draft") {
            if (!canEditPurchases()) {
                showPermissionError();
                return;
            }

            openOrder("order", order);
            return;
        }

        if (action === "send") {
            if (!canEditPurchases()) {
                showPermissionError();
                return;
            }

            order.status = "sent";
            render();
            return;
        }

        if (action === "receive") {
            openReceive(order);
            return;
        }

        if (action === "cancel") {
            if (!canEditPurchases()) {
                showPermissionError();
                return;
            }

            if (confirm(`Annullare l'ordine ${order.number}?`)) {
                order.status = "cancelled";
                render();
            }
        }
    });

    // --------------------------------------------
    // EVENTI: STORICO
    // --------------------------------------------

    $("purchase-history-body").addEventListener("click", event => {
        const deleteButton = event.target.closest(
            "button[data-history-delete]"
        );

        if (deleteButton) {
            const order = orders.find(
                o => o.id === deleteButton.dataset.historyDelete
            );

            if (order) deleteOrder(order);

            return;
        }

        const detailButton = event.target.closest(
            "button[data-history-detail]"
        );

        if (detailButton) {
            const order = orders.find(
                o => o.id === detailButton.dataset.historyDetail
            );

            if (order) openDetail(order);
        }
    });

    // --------------------------------------------
    // EVENTI: CHIUSURA MODALI
    // --------------------------------------------

    document.querySelectorAll("[data-purchase-close]").forEach(button => {
        button.addEventListener("click", () => {
            const modal = ({
                supplier: supplierModal,
                order: orderModal,
                receive: receiveModal,
                detail: detailModal
            })[button.dataset.purchaseClose];

            if (modal) closeModal(modal);
        });
    });

    document.querySelectorAll("[data-purchase-cancel]").forEach(button => {
        button.addEventListener("click", () => {
            const modal = ({
                supplier: supplierModal,
                order: orderModal,
                receive: receiveModal
            })[button.dataset.purchaseCancel];

            if (modal) closeModal(modal);
        });
    });

    [supplierModal, orderModal, receiveModal, detailModal].forEach(modal => {
        modal.addEventListener("click", event => {
            if (event.target === modal) closeModal(modal);
        });
    });

    // --------------------------------------------
    // RENDER
    // --------------------------------------------

    function renderOrders() {
        if (!canViewPurchases()) return;

        const open = orders.filter(o =>
            ["draft", "sent", "partial"].includes(o.status)
        );

        $("purchase-open-count").textContent = open.length;

        $("purchase-pending-count").textContent = orders.filter(o =>
            ["sent", "partial"].includes(o.status)
        ).length;

        $("purchase-orders-empty").hidden = orders.length > 0;

        $("purchase-orders-body").innerHTML = orders
            .slice()
            .reverse()
            .map(o => `
                <tr>
                    <td>
                        <strong>${o.number}</strong>
                        ${o.kind === "direct" ? "<small>Acquisto diretto</small>" : ""}
                    </td>

                    <td>${formatDate(o.date)}</td>
                    <td>${escapeHtml(getSupplierName(o.supplierId))}</td>
                    <td><strong>${money(orderTotal(o))}</strong></td>

                    <td>
                        <span class="${statusClass(o)}">${statusText(o)}</span>
                    </td>

                    <td>
                        <div class="purchase-row-actions">
                            <button type="button"
                                data-order-action="detail"
                                data-id="${o.id}">
                                Dettaglio
                            </button>

                            ${o.status === "draft" && canEditPurchases() ? `
                                <button type="button"
                                    data-order-action="edit"
                                    data-id="${o.id}">
                                    Modifica
                                </button>

                                <button type="button"
                                    data-order-action="send"
                                    data-id="${o.id}">
                                    Segna inviato
                                </button>
                            ` : ""}

                            ${["sent", "partial"].includes(o.status) && canReceivePurchase() ? `
                                <button type="button"
                                    data-order-action="receive"
                                    data-id="${o.id}">
                                    Ricevi merce
                                </button>
                            ` : ""}

                            ${["draft", "sent"].includes(o.status) && canEditPurchases() ? `
                                <button type="button"
                                    data-order-action="cancel"
                                    data-id="${o.id}">
                                    Annulla
                                </button>
                            ` : ""}

                            ${canDeletePurchase() ? `
                                <button type="button"
                                    class="purchase-delete-button"
                                    data-order-action="delete"
                                    data-id="${o.id}">
                                    Elimina
                                </button>
                            ` : ""}
                        </div>
                    </td>
                </tr>
            `).join("");

        renderHistory();
    }

    function renderHistory() {
        if (!canViewPurchases()) return;

        const completed = orders
            .filter(o => o.status === "received")
            .slice()
            .reverse();

        $("purchase-history-empty").hidden = completed.length > 0;

        $("purchase-history-body").innerHTML = completed.map(o => `
            <tr>
                <td><strong>${o.number}</strong></td>
                <td>${formatDate(o.date)}</td>
                <td>${escapeHtml(getSupplierName(o.supplierId))}</td>
                <td>${money(orderTotal(o))}</td>
                <td><span class="purchase-status received">Ricevuto</span></td>

                <td>
                    <div class="purchase-row-actions">
                        <button
                            type="button"
                            class="purchase-link-button"
                            data-history-detail="${o.id}">
                            Apri dettaglio
                        </button>

                        ${canDeletePurchase() ? `
                            <button
                                type="button"
                                class="purchase-delete-button"
                                data-history-delete="${o.id}">
                                Elimina
                            </button>
                        ` : ""}
                    </div>
                </td>
            </tr>
        `).join("");
    }

    function updateActionVisibility() {
        const createSupplierButton = $("purchase-new-supplier-button");
        const createOrderButton = $("purchase-new-order-button");
        const directButton = $("purchase-direct-button");

        if (createSupplierButton) {
            createSupplierButton.hidden = !canCreatePurchases();
        }

        if (createOrderButton) {
            createOrderButton.hidden = !canCreatePurchases();
        }

        if (directButton) {
            directButton.hidden = !canCreateDirectPurchase();
        }
    }

    function clearView() {
        closeAllModals();

        [
            "purchase-supplier-count",
            "purchase-open-count",
            "purchase-pending-count"
        ].forEach(id => {
            const element = $(id);
            if (element) element.textContent = "0";
        });

        [
            "purchase-suppliers-body",
            "purchase-orders-body",
            "purchase-history-body"
        ].forEach(id => {
            const element = $(id);
            if (element) element.innerHTML = "";
        });

        [
            "purchase-suppliers-empty",
            "purchase-orders-empty",
            "purchase-history-empty"
        ].forEach(id => {
            const element = $(id);
            if (element) element.hidden = true;
        });
    }

    function render() {
        if (!arePermissionsLoaded() || !canViewPurchases()) {
            clearView();
            return;
        }

        updateActionVisibility();
        renderSuppliers();
        renderOrders();
    }

    // --------------------------------------------
    // AGGIORNAMENTO PERMESSI
    // --------------------------------------------

    window.addEventListener("bn:permissions-loaded", render);

    window.addEventListener("bn:permissions-cleared", clearView);

    render();

    return { render };
}
