
import { supabase } from "./supabase.js";

// =====================================================
// BN - NAIL & BEAUTY
// REPOSITORY DATI ACQUISTI
// =====================================================

async function getCurrentUserId() {
    const { data, error } = await supabase.auth.getUser();

    if (error) throw error;

    if (!data.user) {
        throw new Error("Utente non autenticato.");
    }

    return data.user.id;
}

function handleError(error, operation) {
    console.error(`Errore ${operation}:`, error);

    return {
        success: false,
        message: error.message || `Errore ${operation}.`
    };
}


// =====================================================
// FORNITORI
// =====================================================

export async function loadSuppliers() {
    const { data, error } = await supabase
        .from("suppliers")
        .select("*")
        .order("name");

    if (error) {
        return handleError(error, "caricamento fornitori");
    }

    return data || [];
}


export async function createSupplier(supplier) {
    try {
        const userId = await getCurrentUserId();

        const { data, error } = await supabase
            .from("suppliers")
            .insert({
                name: supplier.name.trim(),
                vat: supplier.vat || null,
                phone: supplier.phone || null,
                email: supplier.email || null,
                address: supplier.address || null,
                notes: supplier.notes || null,
                active: supplier.active ?? true,
                created_by: userId,
                updated_by: userId
            })
            .select()
            .single();

        if (error) return handleError(error, "creazione fornitore");

        return { success: true, data };

    } catch (error) {
        return handleError(error, "creazione fornitore");
    }
}


export async function updateSupplier(id, supplier) {
    try {
        const userId = await getCurrentUserId();

        const { data, error } = await supabase
            .from("suppliers")
            .update({
                name: supplier.name.trim(),
                vat: supplier.vat || null,
                phone: supplier.phone || null,
                email: supplier.email || null,
                address: supplier.address || null,
                notes: supplier.notes || null,
                active: supplier.active ?? true,
                updated_by: userId
            })
            .eq("id", id)
            .select()
            .single();

        if (error) return handleError(error, "modifica fornitore");

        return { success: true, data };

    } catch (error) {
        return handleError(error, "modifica fornitore");
    }
}

export async function setSupplierStatus(supplierId, active) {
    const { error } = await supabase
        .from("suppliers")
        .update({
            active,
            updated_at: new Date().toISOString()
        })
        .eq("id", supplierId);

    if (error) {
        handleError("Errore modifica stato fornitore", error);
    }
}


// =====================================================
// CARICAMENTO ACQUISTI
// =====================================================

export async function loadPurchases() {
    const { data, error } = await supabase
        .from("purchase_orders")
        .select(`
            *,
            supplier:suppliers (
                id,
                name
            ),
            lines:purchase_order_lines (
                *
            ),
            receipts:purchase_receipts (
                *,
                lines:purchase_receipt_lines (
                    *
                )
            )
        `)
        .order("purchase_date", { ascending: false });

    if (error) {
        return handleError(error, "caricamento acquisti");
    }

    return data || [];
}


// =====================================================
// NUMERAZIONE
// =====================================================

export async function getNextPurchaseNumber() {
    const { data, error } = await supabase.rpc(
        "generate_purchase_order_number"
    );

    if (error) return handleError(error, "numerazione acquisto");

    return { success: true, data };
}


// =====================================================
// PREPARAZIONE RIGHE PER LE RPC
// =====================================================

function prepareLines(lines) {
    if (!Array.isArray(lines) || lines.length === 0) {
        throw new Error("Inserire almeno un articolo.");
    }

    return lines.map(line => ({
        item_id: line.itemId,
        item_name: line.itemName,
        unit: line.unit,
        quantity: Number(line.quantity),
        unit_price: Number(line.unitPrice ?? 0)
    }));
}


// =====================================================
// CREAZIONE ORDINE FORNITORE
// =====================================================

export async function createPurchaseOrder(purchase) {
    try {
        const lines = prepareLines(purchase.lines);

        const { data, error } = await supabase.rpc(
            "create_purchase_order",
            {
                p_supplier_id: purchase.supplierId,
                p_purchase_date: purchase.date || null,
                p_notes: purchase.notes || null,
                p_status: purchase.status || "draft",
                p_lines: lines
            }
        );

        if (error) return handleError(error, "creazione ordine");

        return { success: true, data };

    } catch (error) {
        return handleError(error, "creazione ordine");
    }
}


// =====================================================
// ACQUISTO DIRETTO
// Crea acquisto e carica immediatamente il magazzino.
// =====================================================

export async function createDirectPurchase(purchase) {
    try {
        const lines = prepareLines(purchase.lines);

        const { data, error } = await supabase.rpc(
            "create_direct_purchase_v2",
            {
                p_supplier_id: purchase.supplierId || null,
                p_purchase_date: purchase.date || null,
                p_notes: purchase.notes || null,
                p_lines: lines
            }
        );

        if (error) return handleError(error, "registrazione acquisto diretto");

        return { success: true, data };

    } catch (error) {
        return handleError(error, "registrazione acquisto diretto");
    }
}


// =====================================================
// RICEZIONE MERCE
// =====================================================

export async function receivePurchase(purchase) {
    try {
        if (!Array.isArray(purchase.lines) || purchase.lines.length === 0) {
            throw new Error("Nessuna quantità da ricevere.");
        }

        const lines = purchase.lines.map(line => ({
            purchase_line_id: line.purchaseLineId,
            quantity: Number(line.quantity)
        }));

        const { data, error } = await supabase.rpc(
            "receive_purchase",
            {
                p_purchase_id: purchase.purchaseId,
                p_receipt_date: purchase.date || null,
                p_note: purchase.note || null,
                p_lines: lines
            }
        );

        if (error) return handleError(error, "ricezione merce");

        return { success: true, data };

    } catch (error) {
        return handleError(error, "ricezione merce");
    }
}


// =====================================================
// ELIMINAZIONE ACQUISTO
// =====================================================

export async function deletePurchase(purchaseId) {
    const { data, error } = await supabase.rpc(
        "delete_purchase",
        {
            p_purchase_id: purchaseId
        }
    );

    if (error) return handleError(error, "eliminazione acquisto");

    return { success: true, data };
}


export async function updatePurchaseOrder(purchase) {
    try {
        const lines = prepareLines(purchase.lines);

        const { data, error } = await supabase.rpc(
            "update_purchase_order",
            {
                p_purchase_id: purchase.id,
                p_supplier_id: purchase.supplierId,
                p_purchase_date: purchase.date,
                p_notes: purchase.notes || null,
                p_lines: lines
            }
        );

        if (error) return handleError(error, "modifica ordine");

        return { success: true, data };
    } catch (error) {
        return handleError(error, "modifica ordine");
    }
}


export async function setPurchaseOrderStatus(purchaseId, status) {
    const { data, error } = await supabase.rpc(
        "set_purchase_order_status",
        {
            p_purchase_id: purchaseId,
            p_status: status
        }
    );

    if (error) return handleError(error, "aggiornamento stato ordine");

    return { success: true, data };
}
