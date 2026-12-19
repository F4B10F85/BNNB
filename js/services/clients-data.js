
import { supabase } from "./supabase.js";

// Crea un nuovo cliente nel database.
export async function createClientRecord(client) {
    const { data, error } = await supabase
        .from("clients")
        .insert({
            first_name: client.firstName,
            last_name: client.lastName,
            phone: client.phone,
            city: client.city
        })
        .select("id, first_name, last_name, phone, city")
        .single();

    if (error) {
        console.error("BN: errore creazione cliente:", error);
        return { success: false, error };
    }

    return {
        success: true,
        data: {
            id: data.id,
            firstName: data.first_name,
            lastName: data.last_name,
            phone: data.phone || "",
            city: data.city || ""
        }
    };
}

// Modifica un cliente esistente.
export async function updateClientRecord(client) {
    const { data, error } = await supabase
        .from("clients")
        .update({
            first_name: client.firstName,
            last_name: client.lastName,
            phone: client.phone,
            city: client.city
        })
        .eq("id", client.id)
        .select("id, first_name, last_name, phone, city")
        .single();

    if (error) {
        console.error("BN: errore modifica cliente:", error);
        return { success: false, error };
    }

    return {
        success: true,
        data: {
            id: data.id,
            firstName: data.first_name,
            lastName: data.last_name,
            phone: data.phone || "",
            city: data.city || ""
        }
    };
}

// Elimina un cliente dal database.
export async function deleteClientRecord(clientId) {
    const { error } = await supabase
        .from("clients")
        .delete()
        .eq("id", clientId);

    if (error) {
        console.error("BN: errore eliminazione cliente:", error);
        return { success: false, error };
    }

    return { success: true };
}
