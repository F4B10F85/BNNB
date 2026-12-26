
/*
    BN - Nail & Beauty
    Collegamento dati del calendario a Supabase.

    Gestisce:
    - Caricamento clienti
    - Caricamento servizi
    - Caricamento operatori
    - Caricamento appuntamenti
    - Creazione appuntamenti
    - Modifica appuntamenti
    - Eliminazione appuntamenti

    I dati vengono mantenuti nel database Supabase.
*/

import { supabase } from "./supabase.js";
import { state } from "../core/state.js";

// --------------------------------------------------
// CARICAMENTO DATI DEL CALENDARIO
// --------------------------------------------------

export async function loadCalendarData() {

    const [
        clientsResult,
        servicesResult,
        operatorsResult,
        appointmentsResult,
        rolesResult
    ] = await Promise.all([
        supabase.from("clients")
            .select("id, first_name, last_name, phone, email")
            .order("last_name"),

        supabase.from("services")
            .select("id, name, description, duration, price, is_active")
            .order("name"),

        supabase.from("operators")
            .select("id, legacy_id, first_name, last_name, name, color, role_id, is_active")
            .eq("is_active", true)
            .order("first_name"),

        supabase.from("appointments")
            .select(`
                id, appointment_date, start_time, duration,
                client_id, service_id, operator_id, notes, price, status
            `)
            .order("appointment_date")
            .order("start_time"),

        supabase.from("operator_roles")
            .select("id, name, code, is_active")
            .order("name")
    ]);

    // Verifica eventuali errori di lettura.
    const results = [
        clientsResult,
        servicesResult,
        operatorsResult,
        appointmentsResult,
        rolesResult
    ];

    const failedResult = results.find(result => result.error);

    if (failedResult) {
        console.error(
            "Errore caricamento dati calendario:",
            failedResult.error
        );

        return {
            success: false,
            message: "Impossibile caricare i dati dal database."
        };
    }

    // --------------------------------------------------
    // CLIENTI
    // --------------------------------------------------

    state.clients = (clientsResult.data || []).map(client => ({
        id: client.id,
        firstName: client.first_name,
        lastName: client.last_name,
        phone: client.phone || "",
        email: client.email || "",
    }));

    // --------------------------------------------------
    // SERVIZI
    // --------------------------------------------------

    state.services = (servicesResult.data || []).map(service => ({
        id: service.id,
        name: service.name,
        description: service.description || "",
        duration: service.duration,
        price: service.price === null ? null : Number(service.price),
        active: service.is_active
    }));

    // --------------------------------------------------
    // OPERATORI
    // --------------------------------------------------

    const operators = (operatorsResult.data || []).map(operator => ({
        id: operator.id,
        legacyId: operator.legacy_id,
        firstName: operator.first_name || "",
        lastName: operator.last_name || "",
        name: operator.name || "",
        color: operator.color || "#A89ABC",
        roleId: operator.role_id,
        active: operator.is_active
    }));

    // --------------------------------------------------
    // APPUNTAMENTI
    // --------------------------------------------------

    const clientsById = new Map(
        state.clients.map(client => [client.id, client])
    );

    const servicesById = new Map(
        state.services.map(service => [service.id, service])
    );

    state.appointments = (appointmentsResult.data || []).map(appointment => {

        const client = clientsById.get(appointment.client_id);
        const service = servicesById.get(appointment.service_id);

        return {
            id: appointment.id,

            date: appointment.appointment_date,

            time: String(appointment.start_time).slice(0, 5),

            duration: appointment.duration,

            price: appointment.price === null
                ? null
                : Number(appointment.price),

            clientId: appointment.client_id,

            customer: client
                ? `${client.firstName} ${client.lastName}`.trim()
                : "Cliente non disponibile",

            serviceId: appointment.service_id,

            service: service
                ? service.name
                : "Servizio non disponibile",

            operator: appointment.operator_id,

            status: appointment.status,

            notes: appointment.notes || ""
        };
    });

    console.log("BN: dati calendario caricati da Supabase.", {
        clients: state.clients.length,
        services: state.services.length,
        operators: operators.length,
        appointments: state.appointments.length
    });

    const roles = (rolesResult.data || []).map(role => ({
        id: role.id,
        name: role.name,
        code: role.code,
        active: role.is_active
    }));

    return {
        success: true,
        operators,
        roles
    };
}

// --------------------------------------------------
// CREAZIONE APPUNTAMENTO
// --------------------------------------------------

export async function createCalendarAppointment(appointment) {

    const { data, error } = await supabase
        .from("appointments")
        .insert({
            appointment_date: appointment.date,
            start_time: appointment.time,
            duration: appointment.duration,
            client_id: appointment.clientId,
            service_id: appointment.serviceId,
            operator_id: appointment.operator,
            notes: appointment.notes || "",
            price: appointment.price ?? null
        })
        .select()
        .single();

    if (error) {
        console.error("Errore creazione appuntamento:", error);

        return {
            success: false,
            error
        };
    }

    return {
        success: true,
        id: data.id
    };
}

// --------------------------------------------------
// MODIFICA APPUNTAMENTO
// --------------------------------------------------

export async function updateCalendarAppointment(appointment) {

    const { error } = await supabase
        .from("appointments")
        .update({
            appointment_date: appointment.date,
            start_time: appointment.time,
            duration: appointment.duration,
            client_id: appointment.clientId,
            service_id: appointment.serviceId,
            operator_id: appointment.operator,
            notes: appointment.notes || "",
            price: appointment.price ?? null
        })
        .eq("id", appointment.id);

    if (error) {
        console.error("Errore modifica appuntamento:", error);

        return {
            success: false,
            error
        };
    }

    return {
        success: true
    };
}

// --------------------------------------------------
// ELIMINAZIONE APPUNTAMENTO
// --------------------------------------------------

// --------------------------------------------------
// ANNULLAMENTO APPUNTAMENTO
// --------------------------------------------------

export async function deleteCalendarAppointment(appointmentId) {

    const { error } = await supabase
        .from("appointments")
        .update({
            status: "cancelled"
        })
        .eq("id", appointmentId);

    if (error) {
        console.error("Errore annullamento appuntamento:", error);

        return {
            success: false,
            error
        };
    }

    return {
        success: true
    };
}
