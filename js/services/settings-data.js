
import { supabase } from "./supabase.js";

// ============================================
// CATEGORIE MAGAZZINO
// ============================================

export async function loadInventoryCategories() {
    const { data, error } = await supabase
        .from("inventory_categories")
        .select("*")
        .order("name");

    if (error) {
        console.error("Errore caricamento categorie:", error);
        return { success: false, error };
    }

    return {
        success: true,
        data: data.map(item => ({
            id: item.id,
            name: item.name,
            active: item.is_active
        }))
    };
}

export async function createInventoryCategory(name) {
    const { data, error } = await supabase
        .from("inventory_categories")
        .insert({ name })
        .select()
        .single();

    if (error) {
        console.error("Errore creazione categoria:", error);
        return { success: false, error };
    }

    return {
        success: true,
        data: {
            id: data.id,
            name: data.name,
            active: data.is_active
        }
    };
}

export async function updateInventoryCategory(id, name) {
    const { data, error } = await supabase
        .from("inventory_categories")
        .update({ name })
        .eq("id", id)
        .select()
        .single();

    if (error) {
        console.error("Errore modifica categoria:", error);
        return { success: false, error };
    }

    return { success: true, data };
}

export async function updateInventoryCategoryStatus(id, active) {
    const { error } = await supabase
        .from("inventory_categories")
        .update({ is_active: active })
        .eq("id", id);

    if (error) {
        console.error("Errore stato categoria:", error);
        return { success: false, error };
    }

    return { success: true };
}

// ============================================
// UNITÀ DI MISURA
// ============================================

export async function loadInventoryUnits() {
    const { data, error } = await supabase
        .from("inventory_units")
        .select("*")
        .order("name");

    if (error) {
        console.error("Errore caricamento unità:", error);
        return { success: false, error };
    }

    return {
        success: true,
        data: data.map(item => ({
            id: item.id,
            name: item.name,
            active: item.is_active
        }))
    };
}

export async function createInventoryUnit(name) {
    const { data, error } = await supabase
        .from("inventory_units")
        .insert({ name })
        .select()
        .single();

    if (error) {
        console.error("Errore creazione unità:", error);
        return { success: false, error };
    }

    return {
        success: true,
        data: {
            id: data.id,
            name: data.name,
            active: data.is_active
        }
    };
}

export async function updateInventoryUnit(id, name) {
    const { data, error } = await supabase
        .from("inventory_units")
        .update({ name })
        .eq("id", id)
        .select()
        .single();

    if (error) {
        console.error("Errore modifica unità:", error);
        return { success: false, error };
    }

    return { success: true, data };
}

export async function updateInventoryUnitStatus(id, active) {
    const { error } = await supabase
        .from("inventory_units")
        .update({ is_active: active })
        .eq("id", id);

    if (error) {
        console.error("Errore stato unità:", error);
        return { success: false, error };
    }

    return { success: true };
}

// ======================================================
// RUOLI OPERATRICI
// ======================================================

// Crea un nuovo ruolo
export async function createOperatorRole(name) {

    // Genera un codice univoco a partire dal nome
    const slug = name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "ruolo";

    const code = `${slug}-${crypto.randomUUID().slice(0, 8)}`;

    const { data, error } = await supabase
        .from("operator_roles")
        .insert({
            name,
            code,
            is_active: true
        })
        .select()
        .single();

    if (error) {
        console.error("Errore durante la creazione del ruolo:", error);
        return { success: false, error };
    }

    return {
        success: true,
        data: {
            id: data.id,
            name: data.name,
            code: data.code,
            active: data.is_active
        }
    };
}


// Modifica il nome di un ruolo
export async function updateOperatorRole(id, name) {

    const { data, error } = await supabase
        .from("operator_roles")
        .update({ name })
        .eq("id", id)
        .select()
        .single();

    if (error) {
        console.error("Errore durante la modifica del ruolo:", error);
        return { success: false, error };
    }

    return {
        success: true,
        data: {
            id: data.id,
            name: data.name,
            code: data.code,
            active: data.is_active
        }
    };
}


// Attiva o disattiva un ruolo
export async function updateOperatorRoleStatus(id, active) {

    const { error } = await supabase
        .from("operator_roles")
        .update({ is_active: active })
        .eq("id", id);

    if (error) {
        console.error("Errore durante la modifica dello stato del ruolo:", error);
        return { success: false, error };
    }

    return { success: true };
}

// Elimina definitivamente un ruolo operativo
export async function deleteOperatorRole(id) {

    // Prima verifica che il ruolo non sia assegnato
    // a nessuna operatrice.
    const { data: assignedOperators, error: checkError } = await supabase
        .from("operators")
        .select("id")
        .eq("role_id", id)
        .limit(1);

    if (checkError) {
        console.error("Errore verifica operatrici associate:", checkError);
        return {
            success: false,
            message: "Impossibile verificare se il ruolo è utilizzato."
        };
    }

    if (assignedOperators.length > 0) {
        return {
            success: false,
            message: "Non puoi eliminare questo ruolo perché è assegnato a una o più operatrici. Puoi disattivarlo."
        };
    }

    // Se non ci sono operatrici associate, elimina il ruolo.
    const { error } = await supabase
        .from("operator_roles")
        .delete()
        .eq("id", id);

    if (error) {
        console.error("Errore durante l'eliminazione del ruolo:", error);

        return {
            success: false,
            message: "Impossibile eliminare il ruolo dal database."
        };
    }

    return { success: true };
}

// ============================================
// OPERATRICI
// ============================================

// Crea una nuova operatrice
export async function createOperator(data) {

    const { data: operator, error } = await supabase
        .from("operators")
        .insert({
            name: `${data.firstName} ${data.lastName}`,
            first_name: data.firstName,
            last_name: data.lastName,
            role_id: data.roleId,
            color: data.color,
            is_active: true
        })
        .select()
        .single();

    if (error) {
        console.error("Errore creazione operatrice:", error);
        return { success: false, error };
    }

    return {
        success: true,
        data: {
            id: operator.id,
            firstName: operator.first_name,
            lastName: operator.last_name,
            roleId: operator.role_id,
            color: operator.color,
            active: operator.is_active
        }
    };
}


// Modifica un'operatrice
export async function updateOperator(id, data) {

    const { data: operator, error } = await supabase
        .from("operators")
        .update({
            name: `${data.firstName} ${data.lastName}`,
            first_name: data.firstName,
            last_name: data.lastName,
            role_id: data.roleId,
            color: data.color
        })
        .eq("id", id)
        .select()
        .single();

    if (error) {
        console.error("Errore modifica operatrice:", error);
        return { success: false, error };
    }

    return {
        success: true,
        data: {
            id: operator.id,
            firstName: operator.first_name,
            lastName: operator.last_name,
            roleId: operator.role_id,
            color: operator.color,
            active: operator.is_active
        }
    };
}


// Attiva o disattiva un'operatrice
export async function updateOperatorStatus(id, active) {

    const { error } = await supabase
        .from("operators")
        .update({ is_active: active })
        .eq("id", id);

    if (error) {
        console.error("Errore modifica stato operatrice:", error);
        return { success: false, error };
    }

    return { success: true };
}

// ============================================
// ELIMINAZIONE OPERATRICI
// ============================================

export async function deleteOperator(id) {

    // 1. Recupera i dati dell'operatrice
    const { data: operator, error: operatorError } = await supabase
        .from("operators")
        .select("id, profile_id")
        .eq("id", id)
        .single();

    if (operatorError) {
        console.error("Errore recupero operatrice:", operatorError);

        return {
            success: false,
            message: "Impossibile recuperare i dati dell'operatrice."
        };
    }

    // 2. Verifica eventuali appuntamenti associati
    const { data: appointments, error: appointmentsError } = await supabase
        .from("appointments")
        .select("id")
        .eq("operator_id", id)
        .limit(1);

    if (appointmentsError) {
        console.error("Errore verifica appuntamenti:", appointmentsError);

        return {
            success: false,
            message: "Impossibile verificare gli appuntamenti associati."
        };
    }

    if (appointments.length > 0) {
        return {
            success: false,
            message: "Questa operatrice ha già appuntamenti associati. Non può essere eliminata: puoi disattivarla."
        };
    }

    // 3. Verifica eventuale account gestionale collegato
    if (operator.profile_id) {
        return {
            success: false,
            message: "Questa operatrice è collegata a un account gestionale. Prima di eliminarla è necessario gestire il collegamento dell'account."
        };
    }

    // 4. Eliminazione definitiva
    const { error } = await supabase
        .from("operators")
        .delete()
        .eq("id", id);

    if (error) {
        console.error("Errore eliminazione operatrice:", error);

        return {
            success: false,
            message: "Impossibile eliminare l'operatrice dal database."
        };
    }

    return { success: true };
}


// ============================================
// ORARI SETTIMANALI DEL CENTRO ESTETICO
// ============================================

// Carica gli orari di apertura del centro.
export async function loadBusinessSchedules() {

    const { data, error } = await supabase
        .from("business_schedules")
        .select("*")
        .order("day_of_week");

    if (error) {
        console.error("Errore caricamento orari centro:", error);
        return { success: false, error };
    }

    return {
        success: true,
        data: data.map(item => ({
            id: item.id,
            dayOfWeek: item.day_of_week,
            isOpen: item.is_open,
            openingTime: item.opening_time,
            closingTime: item.closing_time,
            afternoonOpeningTime: item.afternoon_opening_time,
            afternoonClosingTime: item.afternoon_closing_time
        }))
    };
}


// Salva o aggiorna gli orari di un giorno del centro.
export async function saveBusinessSchedule(schedule) {

    const { data, error } = await supabase
        .from("business_schedules")
        .upsert({
            day_of_week: schedule.dayOfWeek,
            is_open: schedule.isOpen,
            opening_time: schedule.isOpen
                ? schedule.openingTime
                : null,
            closing_time: schedule.isOpen
                ? schedule.closingTime
                : null,
            afternoon_opening_time: schedule.isOpen
                ? schedule.afternoonOpeningTime
                : null,
            afternoon_closing_time: schedule.isOpen
                ? schedule.afternoonClosingTime
                : null
        }, {
            onConflict: "day_of_week"
        })
        .select()
        .single();

    if (error) {
        console.error("Errore salvataggio orari centro:", error);
        return { success: false, error };
    }

    return { success: true, data };
}


// ============================================
// ORARI SETTIMANALI DELLE OPERATRICI
// ============================================

// Carica gli orari di una singola operatrice.
export async function loadOperatorSchedules(operatorId) {

    const { data, error } = await supabase
        .from("operator_schedules")
        .select("*")
        .eq("operator_id", operatorId)
        .order("day_of_week");

    if (error) {
        console.error("Errore caricamento orari operatrice:", error);
        return { success: false, error };
    }

    return {
        success: true,
        data: data.map(item => ({
            id: item.id,
            operatorId: item.operator_id,
            dayOfWeek: item.day_of_week,
            isWorking: item.is_working,
            morningStart: item.morning_start,
            morningEnd: item.morning_end,
            breakStart: item.break_start,
            breakEnd: item.break_end,
            afternoonStart: item.afternoon_start,
            afternoonEnd: item.afternoon_end
        }))
    };
}


// Salva o aggiorna gli orari di un giorno dell'operatrice.

export async function saveOperatorSchedule(operatorId, schedule) {

    const { data, error } = await supabase
        .from("operator_schedules")
        .upsert({
            operator_id: operatorId,
            day_of_week: schedule.dayOfWeek,
            is_working: schedule.isWorking,
            morning_start: schedule.isWorking ? schedule.morningStart : null,
            morning_end: schedule.isWorking ? schedule.morningEnd : null,
            break_start: schedule.isWorking ? schedule.breakStart : null,
            break_end: schedule.isWorking ? schedule.breakEnd : null,
            afternoon_start: schedule.isWorking ? schedule.afternoonStart : null,
            afternoon_end: schedule.isWorking ? schedule.afternoonEnd : null
        }, {
            onConflict: "operator_id,day_of_week"
        })
        .select()
        .single();

    if (error) {
        console.error("Errore salvataggio orari operatrice:", error);
        return { success: false, error };
    }

    return {
        success: true,
        data: {
            id: data.id,
            operatorId: data.operator_id,
            dayOfWeek: data.day_of_week,
            isWorking: data.is_working,
            morningStart: data.morning_start,
            morningEnd: data.morning_end,
            breakStart: data.break_start,
            breakEnd: data.break_end,
            afternoonStart: data.afternoon_start,
            afternoonEnd: data.afternoon_end
        }
    };
}

// ============================================
// CHIUSURE STRAORDINARIE DEL CENTRO
// ============================================

// Carica tutte le date di chiusura straordinaria.
export async function loadBusinessClosures() {

    const { data, error } = await supabase.rpc(
        "get_business_closures",
        {
            p_start_date: "1900-01-01",
            p_end_date: "9999-12-31"
        }
    );

    if (error) {
        console.error("Errore caricamento chiusure straordinarie:", error);
        return { success: false, error };
    }

    return {
        success: true,
        data: data.map(item => ({
            id: item.id,
            closureDate: item.closure_date
        }))
    };
}


// Aggiunge una nuova data di chiusura.
export async function createBusinessClosure(closureDate) {

    const { data, error } = await supabase
        .from("business_closures")
        .insert({
            closure_date: closureDate
        })
        .select()
        .single();

    if (error) {
        console.error("Errore creazione chiusura straordinaria:", error);
        return { success: false, error };
    }

    return {
        success: true,
        data: {
            id: data.id,
            closureDate: data.closure_date
        }
    };
}


// Elimina una data di chiusura.
export async function deleteBusinessClosure(id) {

    const { error } = await supabase
        .from("business_closures")
        .delete()
        .eq("id", id);

    if (error) {
        console.error("Errore eliminazione chiusura straordinaria:", error);
        return { success: false, error };
    }

    return { success: true };
}

// Verifica gli appuntamenti già presenti nella data da chiudere.
export async function checkAppointmentsForClosure(closureDate) {

    const { data, error } = await supabase
        .from("appointments")
        .select("id")
        .eq("appointment_date", closureDate)
        .neq("status", "cancelled");

    if (error) {
        console.error("Errore verifica appuntamenti:", error);
        return { success: false, error };
    }

    return {
        success: true,
        count: data.length
    };
}