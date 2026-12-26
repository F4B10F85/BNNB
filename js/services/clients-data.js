
import { supabase } from "./supabase.js";

// --------------------------------------------------
// CREAZIONE CLIENTE
// --------------------------------------------------

export async function createClientRecord(client) {

    const { data, error } = await supabase
        .from("clients")
        .insert({
            first_name: client.firstName,
            last_name: client.lastName,
            phone: client.phone,
            email: client.email?.trim().toLowerCase() || null
        })
        .select("id, first_name, last_name, phone, email")
        .single();

    if (error) {
        console.error("Errore creazione cliente:", error);

        return {
            success: false,
            error
        };
    }

    return {
        success: true,
        data
    };
}

// --------------------------------------------------
// MODIFICA CLIENTE
// --------------------------------------------------

export async function updateClientRecord(client) {

    const { data, error } = await supabase
        .from("clients")
        .update({
            first_name: client.firstName,
            last_name: client.lastName,
            phone: client.phone,
            email: client.email?.trim().toLowerCase() || null
        })
        .eq("id", client.id)
        .select("id, first_name, last_name, phone, email")
        .single();

    if (error) {
        console.error("Errore modifica cliente:", error);

        return {
            success: false,
            error
        };
    }

    return {
        success: true,
        data
    };
}

// --------------------------------------------------
// ELIMINAZIONE CLIENTE
// --------------------------------------------------

export async function deleteClientRecord(clientId) {

    const { error } = await supabase
        .from("clients")
        .delete()
        .eq("id", clientId);

    if (error) {
        console.error("Errore eliminazione cliente:", error);

        return {
            success: false,
            error
        };
    }

    return {
        success: true
    };
}
