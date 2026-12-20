
import { supabase } from "./supabase.js";

// Crea un nuovo servizio.
export async function createServiceRecord(service) {
    const { data, error } = await supabase
        .from("services")
        .insert({
            name: service.name,
            description: service.description,
            duration: service.duration,
            price: service.price,
            is_active: service.active
        })
        .select("id, name, description, duration, price, is_active")
        .single();

    if (error) {
        console.error("BN: errore creazione servizio:", error);
        return { success: false, error };
    }

    return {
        success: true,
        data: {
            id: data.id,
            name: data.name,
            description: data.description || "",
            duration: data.duration,
            price: data.price === null ? null : Number(data.price),
            active: data.is_active
        }
    };
}

// Modifica un servizio esistente.
export async function updateServiceRecord(service) {
    const { data, error } = await supabase
        .from("services")
        .update({
            name: service.name,
            description: service.description,
            duration: service.duration,
            price: service.price,
            is_active: service.active
        })
        .eq("id", service.id)
        .select("id, name, description, duration, price, is_active")
        .single();

    if (error) {
        console.error("BN: errore modifica servizio:", error);
        return { success: false, error };
    }

    return {
        success: true,
        data: {
            id: data.id,
            name: data.name,
            description: data.description || "",
            duration: data.duration,
            price: data.price === null ? null : Number(data.price),
            active: data.is_active
        }
    };
}

// Attiva o disattiva un servizio.
export async function updateServiceStatusRecord(serviceId, active) {
    const { error } = await supabase
        .from("services")
        .update({ is_active: active })
        .eq("id", serviceId);

    if (error) {
        console.error("BN: errore aggiornamento stato servizio:", error);
        return { success: false, error };
    }

    return { success: true };
}
