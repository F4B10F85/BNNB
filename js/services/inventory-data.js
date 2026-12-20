
/* ============================================
   BN - NAIL & BEAUTY
   SERVIZIO DATI MAGAZZINO - SUPABASE
============================================ */

import { supabase } from "./supabase.js";

/* ============================================
   FUNZIONI GENERALI
============================================ */

async function getCurrentUserId() {

    const { data, error } = await supabase.auth.getUser();

    if (error) throw error;

    if (!data.user) {
        throw new Error("Utente non autenticato.");
    }

    return data.user.id;
}

function handleError(error, message) {

    console.error(`BN Magazzino: ${message}`, error);

    throw new Error(error?.message || message);
}

/* ============================================
   CATEGORIE E UNITÀ
============================================ */

async function getCategoryId(name) {

    const { data, error } = await supabase
        .from("inventory_categories")
        .select("id, name")
        .eq("name", name)
        .single();

    if (error) handleError(error, "Categoria non trovata.");

    return data.id;
}

async function getUnitId(name) {

    const { data, error } = await supabase
        .from("inventory_units")
        .select("id, name")
        .eq("name", name)
        .single();

    if (error) handleError(error, "Unità di misura non trovata.");

    return data.id;
}

/* ============================================
   CARICAMENTO ARTICOLI E MOVIMENTI
============================================ */



export async function loadInventoryData() {

    const { data: itemsData, error: itemsError } = await supabase
        .from("inventory_items")
        .select(`
            id,
            name,
            category_id,
            unit_id,
            quantity,
            minimum_quantity,
            notes,
            is_active,
            inventory_categories(name),
            inventory_units(name)
        `)
        .order("name");

    if (itemsError) {
        handleError(itemsError, "Errore caricamento articoli.");
    }

    const { data: movementsData, error: movementsError } = await supabase
        .from("inventory_movements")
        .select(`
            id,
            item_id,
            movement_type,
            quantity_change,
            note,
            purchase_id,
            created_by,
            created_at,
            updated_by,
            updated_at
        `)
        .order("created_at", { ascending: false });

    if (movementsError) {
        handleError(movementsError, "Errore caricamento movimenti.");
    }

    // Recupera gli ID degli utenti che hanno registrato movimenti.
    const userIds = [
        ...new Set(
            (movementsData || [])
                .map(movement => movement.created_by)
                .filter(Boolean)
        )
    ];

    // Recupera i nominativi dalla tabella operators.
    let operatorsMap = new Map();

    if (userIds.length > 0) {

        const { data: operatorsData, error: operatorsError } = await supabase
            .from("operators")
            .select("profile_id, first_name, last_name")
            .in("profile_id", userIds);

        if (operatorsError) {
            handleError(operatorsError, "Errore caricamento nominativi operatori.");
        }

        operatorsMap = new Map(
            (operatorsData || []).map(operator => [
                operator.profile_id,
                `${operator.first_name || ""} ${operator.last_name || ""}`.trim()
            ])
        );
    }

    const items = (itemsData || []).map(item => ({
        id: item.id,
        name: item.name,
        category: item.inventory_categories?.name || "",
        categoryId: item.category_id,
        unit: item.inventory_units?.name || "",
        unitId: item.unit_id,
        quantity: Number(item.quantity),
        minimum: Number(item.minimum_quantity),
        notes: item.notes || "",
        active: item.is_active
    }));

    const movements = (movementsData || []).map(movement => ({
        id: movement.id,
        itemId: movement.item_id,
        type: movement.movement_type,
        quantity: Number(movement.quantity_change),
        note: movement.note || "",
        purchaseId: movement.purchase_id,
        operator: operatorsMap.get(movement.created_by) || "Utente",
        createdAt: movement.created_at,
        updatedBy: movement.updated_by,
        updatedAt: movement.updated_at
    }));

    return {
        items,
        movements
    };
}



/* ============================================
   CREAZIONE ARTICOLO
============================================ */

export async function createInventoryItem(item) {

    const userId = await getCurrentUserId();

    const categoryId = await getCategoryId(item.category);
    const unitId = await getUnitId(item.unit);

    const { data, error } = await supabase
        .from("inventory_items")
        .insert({
            name: item.name,
            category_id: categoryId,
            unit_id: unitId,
            minimum_quantity: item.minimum,
            notes: item.notes || "",
            is_active: true,
            created_by: userId,
            updated_by: userId
        })
        .select()
        .single();

    if (error) {
        handleError(error, "Errore creazione articolo.");
    }

    return data;
}

/* ============================================
   MODIFICA ARTICOLO
============================================ */

export async function updateInventoryItem(id, item) {

    const userId = await getCurrentUserId();
    const categoryId = await getCategoryId(item.category);

    const { data, error } = await supabase
        .from("inventory_items")
        .update({
            name: item.name,
            category_id: categoryId,
            minimum_quantity: item.minimum,
            notes: item.notes || "",
            is_active: item.active,
            updated_by: userId
        })
        .eq("id", id)
        .select()
        .single();

    if (error) {
        handleError(error, "Errore modifica articolo.");
    }

    return data;
}

/* ============================================
   REGISTRAZIONE MOVIMENTO
============================================ */

export async function createInventoryMovement({
    itemId,
    type,
    quantity,
    note = "",
    purchaseId = null
}) {

    const userId = await getCurrentUserId();

    const amount = Number(quantity);

    if (!Number.isFinite(amount) || amount === 0) {
        throw new Error("Quantità movimento non valida.");
    }

    let quantityChange;

    switch (type) {

        case "load":
            if (amount < 0) {
                throw new Error("La quantità del carico deve essere positiva.");
            }

            quantityChange = amount;
            break;

        case "unload":
            if (amount <= 0) {
                throw new Error("La quantità dello scarico deve essere positiva.");
            }

            quantityChange = -amount;
            break;

        case "adjustment":
            quantityChange = amount;
            break;

        default:
            throw new Error("Tipo di movimento non valido.");
    }

    const { data, error } = await supabase
        .from("inventory_movements")
        .insert({
            item_id: itemId,
            movement_type: type,
            quantity_change: quantityChange,
            note: note.trim(),
            purchase_id: purchaseId,
            created_by: userId,
            updated_by: userId
        })
        .select()
        .single();

    if (error) {
        handleError(error, "Errore registrazione movimento.");
    }

    return data;
}


/* ============================================
   MODIFICA MOVIMENTO
============================================ */

export async function updateInventoryMovement({
    movementId,
    type,
    quantity,
    note = ""
}) {

    const userId = await getCurrentUserId();
    const amount = Number(quantity);

    if (!movementId) {
        throw new Error("Movimento non valido.");
    }

    if (!Number.isFinite(amount) || amount === 0) {
        throw new Error("Quantità movimento non valida.");
    }

    let quantityChange;

    switch (type) {

        case "load":
            if (amount < 0) {
                throw new Error("La quantità del carico deve essere positiva.");
            }
            quantityChange = amount;
            break;

        case "unload":
            if (amount <= 0) {
                throw new Error("La quantità dello scarico deve essere positiva.");
            }
            quantityChange = -amount;
            break;

        case "adjustment":
            quantityChange = amount;
            break;

        default:
            throw new Error("Tipo di movimento non valido.");
    }

    // Verifica che il movimento esista e non appartenga a un acquisto.
    const { data: existingMovement, error: readError } = await supabase
        .from("inventory_movements")
        .select("id, purchase_id")
        .eq("id", movementId)
        .single();

    if (readError) {
        handleError(readError, "Errore lettura movimento.");
    }

    if (existingMovement.purchase_id) {
        throw new Error(
            "Questo movimento è collegato a un acquisto e non può essere modificato da qui."
        );
    }

    const { data, error } = await supabase
        .from("inventory_movements")
        .update({
            movement_type: type,
            quantity_change: quantityChange,
            note: note.trim(),
            updated_by: userId,
            updated_at: new Date().toISOString()
        })
        .eq("id", movementId)
        .select()
        .single();

    if (error) {
        handleError(error, "Errore modifica movimento.");
    }

    return data;
}

export async function deleteInventoryMovement(movementId) {

    const { data: movement, error: fetchError } = await supabase
        .from("inventory_movements")
        .select("id, purchase_id")
        .eq("id", movementId)
        .single();

    if (fetchError) throw fetchError;

    if (!movement) {
        throw new Error("Movimento non trovato.");
    }

    if (movement.purchase_id) {
        throw new Error(
            "Non è possibile eliminare un movimento generato da un acquisto."
        );
    }

    const { error } = await supabase
        .from("inventory_movements")
        .delete()
        .eq("id", movementId);

    if (error) throw error;

    return true;
}

/* ============================================
   ELIMINAZIONE MOVIMENTI DI UN ACQUISTO
============================================ */

export async function deletePurchaseMovements(purchaseId) {

    if (!purchaseId) {
        return {
            ok: false,
            message: "Identificativo acquisto non valido."
        };
    }

    const { data: movements, error: movementsError } = await supabase
        .from("inventory_movements")
        .select("id, item_id, movement_type")
        .eq("purchase_id", purchaseId);

    if (movementsError) {
        handleError(
            movementsError,
            "Errore lettura movimenti dell'acquisto."
        );
    }

    if (!movements?.length) {
        return { ok: true };
    }

    if (movements.some(movement => movement.movement_type !== "load")) {
        return {
            ok: false,
            message: "L'acquisto contiene movimenti non eliminabili."
        };
    }

    const movementIds = movements.map(movement => movement.id);

    const { error: deleteError } = await supabase
        .from("inventory_movements")
        .delete()
        .in("id", movementIds);

    if (deleteError) {
        return {
            ok: false,
            message: deleteError.message
        };
    }

    return { ok: true };
}
