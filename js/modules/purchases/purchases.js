
/* ============================================
   BN - NAIL & BEAUTY
   MODULO ACQUISTI
   Dati dimostrativi in memoria, in attesa di Supabase.
============================================ */

import { hasPermission, arePermissionsLoaded } from "../../core/permissions.js";

import {
    loadSuppliers,
    createSupplier,
    updateSupplier,
    setSupplierStatus,
    loadPurchases,
    createPurchaseOrder,
    createDirectPurchase,
    updatePurchaseOrder,
    receivePurchase,
    setPurchaseOrderStatus,
    deletePurchase
} from "../../services/purchases-data.js";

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

    // --------------------------------------------
// DATI SUPABASE
// --------------------------------------------

function mapSupplier(row) {
    return {
        id: row.id,
        name: row.name,
        vat: row.vat || "",
        phone: row.phone || "",
        email: row.email || "",
        address: row.address || "",
        notes: row.notes || "",
        active: row.active
    };
}


function mapPurchase(row) {
    return {
        id: row.id,
        number: row.order_number,
        kind: row.purchase_type,
        supplierId: row.supplier_id,
        date: row.purchase_date,
        notes: row.notes || "",
        status: row.status,

        // Righe degli articoli dell'ordine.
        lines: (row.lines || []).map(line => ({
            id: line.id,
            purchaseLineId: line.id,
            itemId: line.item_id,
            itemName: line.item_name,
            unit: line.unit,
            quantity: Number(line.quantity),
            unitPrice: Number(line.unit_price),
            receivedQuantity: Number(line.received_quantity || 0)
        })),

        // Ricezioni della merce.
        receipts: (row.receipts || []).map(receipt => ({
            id: receipt.id,
            date: receipt.receipt_date,
            note: receipt.note || "",
            lines: receipt.lines || []
        }))
    };
}


async function loadData() {
    try {
        const [supplierRows, purchaseRows] = await Promise.all([
            loadSuppliers(),
            loadPurchases()
        ]);

        suppliers.splice(
            0,
            suppliers.length,
            ...supplierRows.map(mapSupplier)
        );

        orders.splice(
            0,
            orders.length,
            ...purchaseRows.map(mapPurchase)
        );

        renderView();

    } catch (error) {
        console.error("Errore caricamento acquisti:", error);

        alert(
            "Non è stato possibile caricare i dati degli acquisti. " +
            "Controlla la connessione e riprova."
        );
    }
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
                    data-receive-line="${line.purchaseLineId || line.id}"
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

    async function deleteOrder(order) {
        if (!canDeletePurchase()) {
            showPermissionError();
            return;
        }

        const confirmed = confirm(
            `Vuoi eliminare definitivamente l'acquisto ${order.number}?\n\nVerranno eliminati anche i relativi carichi di Magazzino.`
        );

        if (!confirmed) return;

        try {
            const result = await deletePurchase(order.id);

            if (!result?.success) {
                alert(result?.message || "Non è possibile eliminare questo acquisto.");
                return;
            }

            await inventoryApi.loadData();
            await loadData();

            closeModal(detailModal);

        } catch (error) {
            console.error("Errore eliminazione acquisto:", error);
            alert("Non è stato possibile eliminare l'acquisto: " + error.message);
        }
    }

    // --------------------------------------------
    // SALVATAGGIO FORNITORE
    // --------------------------------------------

    $("purchase-supplier-form").addEventListener("submit", async event => {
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

        try {
            if (editingSupplierId) {
                await updateSupplier(editingSupplierId, data);
            } else {
                await createSupplier(data);
            }

            editingSupplierId = null;

            closeModal(supplierModal);

            await loadData();

        } catch (error) {
            console.error("Errore salvataggio fornitore:", error);
            alert("Non è stato possibile salvare il fornitore: " + error.message);
        }
    });

    // --------------------------------------------
    // SALVATAGGIO ORDINE / ACQUISTO DIRETTO
    // --------------------------------------------

    
    $("purchase-order-form").addEventListener("submit", async event => {
        event.preventDefault();

        const existingOrder = editingOrderId
            ? orders.find(o => o.id === editingOrderId)
            : null;

        // Verifica dei permessi.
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

        // Legge le righe inserite nel modulo.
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

        const supplierId = $("purchase-order-supplier").value || null;
        const date = $("purchase-order-date").value;
        const notes = $("purchase-order-notes").value.trim();

        if (!date) {
            alert("Inserisci la data dell'acquisto.");
            return;
        }

        if (!supplierId) {
            alert("Seleziona un fornitore.");
            return;
        }

        // Verifica che tutti gli articoli siano ancora attivi.
        const activeItems = getActiveItems();

        if (lines.some(line =>
            !activeItems.some(item => item.id === line.itemId)
        )) {
            alert("Uno o più articoli non sono più attivi in Magazzino.");
            return;
        }

        try {
            // MODIFICA DI UN ORDINE ESISTENTE.
            if (existingOrder) {

                await updatePurchaseOrder({
                    id: existingOrder.id,
                    supplierId,
                    date,
                    notes,
                    lines
                });

            }

            // NUOVO ACQUISTO DIRETTO.
            else if (orderMode === "direct") {

                await createDirectPurchase({
                    supplierId,
                    date,
                    notes,
                    lines
                });

                // Ricarica il Magazzino dopo il carico della merce.
                await inventoryApi.loadData();

            }

            // NUOVO ORDINE DI ACQUISTO.
            else {

                await createPurchaseOrder({
                    supplierId,
                    date,
                    notes,
                    status: "draft",
                    lines
                });

            }

            // Ricarica i dati da Supabase.
            editingOrderId = null;

            closeModal(orderModal);

            await loadData();

        } catch (error) {
            console.error("Errore salvataggio acquisto:", error);

            alert(
                "Non è stato possibile salvare l'acquisto:\n" +
                error.message
            );
        }
    });


    // --------------------------------------------
    // REGISTRAZIONE RICEZIONE
    // --------------------------------------------

    
$("purchase-receive-form").addEventListener("submit", async event => {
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

    // Recupera l'ID della singola riga dell'ordine.
    const updates = inputs
        .map(input => ({
            purchaseLineId: input.dataset.receiveLine,
            quantity: Number(input.value)
        }))
        .filter(x => x.quantity > 0);

    // Verifica tutte le quantità prima di procedere.
    for (const update of updates) {
        const line = order.lines.find(
            l => String(l.purchaseLineId || l.id) === String(update.purchaseLineId)
        );

        if (
            !line ||
            !Number.isFinite(update.quantity) ||
            update.quantity <= 0 ||
            update.quantity > line.quantity - line.receivedQuantity
        ) {
            alert("Una quantità supera quella ancora da ricevere.");
            return;
        }

        if (!getActiveItems().some(item => item.id === line.itemId)) {
            alert(`L'articolo ${line.itemName} non è più attivo in Magazzino.`);
            return;
        }
    }

    if (!updates.length) {
        alert("Inserisci almeno una quantità ricevuta.");
        return;
    }

    const note = $("purchase-receive-note").value.trim();

    try {
        // Registra la ricezione su Supabase.
        await receivePurchase({
            purchaseId: order.id,
            date: dateToday(),
            note,
            lines: updates
        });

        // Aggiorna il Magazzino leggendo nuovamente i dati.
        await inventoryApi.loadData();

        // Aggiorna gli ordini e le quantità ricevute.
        closeModal(receiveModal);
        await loadData();

    } catch (error) {
        console.error("Errore registrazione ricezione:", error);

        alert(
            "Non è stato possibile registrare la ricezione:\n" +
            error.message
        );
    }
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

    $("purchase-suppliers-body").addEventListener("click", async event => {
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

            try {
                await setSupplierStatus(supplier.id, !supplier.active);

                await loadData();

            } catch (error) {
                console.error("Errore modifica stato fornitore:", error);
                alert("Non è stato possibile modificare lo stato del fornitore: " + error.message);
            }
        }
    });

    // --------------------------------------------
    // EVENTI: ORDINI
    // --------------------------------------------

    
    $("purchase-orders-body").addEventListener("click", async event => {
        const button = event.target.closest("button[data-order-action]");

        if (!button) return;

        const order = orders.find(
            o => o.id === button.dataset.id
        );

        if (!order) return;

        const action = button.dataset.orderAction;

        if (action === "delete") {
            await deleteOrder(order);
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

        // Segna ordine come inviato.
        if (action === "send") {
            if (!canEditPurchases()) {
                showPermissionError();
                return;
            }

            try {
                await setPurchaseOrderStatus(order.id, "sent");
                await loadData();

            } catch (error) {
                console.error("Errore invio ordine:", error);
                alert("Non è stato possibile aggiornare lo stato dell'ordine: " + error.message);
            }

            return;
        }

        if (action === "receive") {
            openReceive(order);
            return;
        }

        // Annullamento ordine.
        if (action === "cancel") {
            if (!canEditPurchases()) {
                showPermissionError();
                return;
            }

            if (confirm(`Annullare l'ordine ${order.number}?`)) {
                try {
                    await setPurchaseOrderStatus(order.id, "cancelled");
                    await loadData();

                } catch (error) {
                    console.error("Errore annullamento ordine:", error);
                    alert("Non è stato possibile annullare l'ordine: " + error.message);
                }
            }

            return;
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

    function renderView() {
        if (!arePermissionsLoaded() || !canViewPurchases()) {
            clearView();
            return;
        }

        updateActionVisibility();
        renderSuppliers();
        renderOrders();
    }

    async function render() {
        if (!arePermissionsLoaded() || !canViewPurchases()) {
            clearView();
            return;
        }

        await loadData();
        renderView();
    }

    // --------------------------------------------
    // AGGIORNAMENTO PERMESSI
    // --------------------------------------------

    window.addEventListener("bn:permissions-loaded", render);

    window.addEventListener("bn:permissions-cleared", clearView);

    render();

    return { render, loadData };
}
