
import { supabase } from "./supabase.js";

// --------------------------------------------------
// REGISTRAZIONE CLIENTE
// --------------------------------------------------

export async function registerClient({
    firstName,
    lastName,
    phone,
    email,
    password
}) {
    const cleanData = {
        firstName: String(firstName || "").trim(),
        lastName: String(lastName || "").trim(),
        phone: String(phone || "").trim(),
        email: String(email || "").trim().toLowerCase()
    };

    if (
        !cleanData.firstName ||
        !cleanData.lastName ||
        !cleanData.phone ||
        !cleanData.email ||
        !password
    ) {
        return {
            success: false,
            message: "Compila tutti i campi richiesti."
        };
    }

    if (cleanData.phone.replace(/\D/g, "").length < 6) {
        return {
            success: false,
            message: "Inserisci un numero di telefono valido."
        };
    }

    if (password.length < 6) {
        return {
            success: false,
            message: "La password deve contenere almeno 6 caratteri."
        };
    }

    const { data, error } = await supabase.auth.signUp({
        email: cleanData.email,
        password,
        options: {
            emailRedirectTo: window.location.href,
            data: {
                first_name: cleanData.firstName,
                last_name: cleanData.lastName,
                phone: cleanData.phone
            }
        }
    });

    if (error) {
        return {
            success: false,
            message: error.message
        };
    }

    // Supabase può restituire un utente senza identità
    // quando l'indirizzo email è già registrato.
    // In questo caso non è stata creata una nuova utenza.
    if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
    ) {
        return {
            success: false,
            message: "Questo indirizzo email è già associato a un account. Accedi utilizzando la tua password oppure seleziona 'Password dimenticata?' per recuperarla."
        };
    }

    // Se Supabase restituisce subito una sessione,
    // significa che l'email è già stata verificata
    // oppure che la conferma non è richiesta.
    if (data.session) {
        const linkResult = await ensureClientLinked(
            data.user,
            cleanData.phone
        );

        if (!linkResult.success) {
            return linkResult;
        }
    }

    return {
        success: true,
        requiresEmailConfirmation: !data.session,
        message: data.session
            ? "Registrazione completata."
            : "Registrazione completata. Controlla la tua email per confermare l'indirizzo."
    };
}


// --------------------------------------------------
// ACCESSO CLIENTE
// --------------------------------------------------

export async function loginClient(email, password, phone = "") {
    const cleanEmail = String(email || "").trim().toLowerCase();

    const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password
    });

    if (error) {
        return {
            success: false,
            message: "Email o password non corretti."
        };
    }

    const savedPhone = phone ||
        data.user.user_metadata?.phone ||
        "";

    const linkResult = await ensureClientLinked(
        data.user,
        savedPhone
    );

    if (!linkResult.success) {
        await supabase.auth.signOut();

        return linkResult;
    }

    return {
        success: true,
        user: data.user,
        session: data.session,
        client: linkResult.client,
        message: "Accesso effettuato."
    };
}

// --------------------------------------------------
// VERIFICA E COLLEGAMENTO ACCOUNT
// --------------------------------------------------

export async function ensureCurrentClientLinked(user) {
    const phone = user?.user_metadata?.phone || "";

    return await ensureClientLinked(user, phone);
}

// --------------------------------------------------
// COLLEGAMENTO ACCOUNT - ANAGRAFICA CLIENTI
// --------------------------------------------------

async function ensureClientLinked(user, phone = "") {
    if (!user) {
        return {
            success: false,
            message: "Account cliente non disponibile."
        };
    }

    // Prima controlliamo se l'account è già collegato
    // a un'anagrafica esistente.
    const { data: existingClient, error: readError } = await supabase
        .from("clients")
        .select("id, first_name, last_name, phone, email")
        .eq("auth_user_id", user.id)
        .maybeSingle();

    if (readError) {
        return {
            success: false,
            message: "Impossibile verificare l'anagrafica cliente."
        };
    }

    if (existingClient) {
        return {
            success: true,
            client: existingClient
        };
    }

    // Se non esiste ancora un collegamento,
    // utilizziamo la funzione SQL già installata.
    const clientPhone =
        String(phone || user.user_metadata?.phone || "").trim();

    if (!clientPhone) {
        return {
            success: false,
            message: "Inserisci il numero di telefono utilizzato presso il centro."
        };
    }

    const { data: clientId, error: linkError } = await supabase.rpc(
        "link_my_client",
        {
            p_phone: clientPhone
        }
    );

    if (linkError) {
        return {
            success: false,
            message: linkError.message
        };
    }

    // Dopo il collegamento recuperiamo l'anagrafica.
    const { data: linkedClient, error: linkedReadError } = await supabase
        .from("clients")
        .select("id, first_name, last_name, phone, email")
        .eq("auth_user_id", user.id)
        .maybeSingle();

    if (linkedReadError || !linkedClient) {
        return {
            success: false,
            message: "Account creato, ma non è stato possibile recuperare l'anagrafica collegata."
        };
    }

    return {
        success: true,
        client: linkedClient
    };
}


// --------------------------------------------------
// RIPRISTINO SESSIONE
// --------------------------------------------------

export async function getCurrentSession() {
    const { data, error } = await supabase.auth.getSession();

    if (error) {
        return {
            success: false,
            session: null,
            user: null,
            message: error.message
        };
    }

    return {
        success: true,
        session: data.session,
        user: data.session?.user || null
    };
}


// --------------------------------------------------
// CONTROLLO SESSIONE E CAMBIAMENTI AUTH
// --------------------------------------------------

export function onAuthStateChange(callback) {
    const { data } = supabase.auth.onAuthStateChange(
        (event, session) => {
            callback(event, session);
        }
    );

    return data.subscription;
}


// --------------------------------------------------
// USCITA DALL'ACCOUNT
// --------------------------------------------------

export async function logoutClient() {
    const { error } = await supabase.auth.signOut();

    if (error) {
        return {
            success: false,
            message: error.message
        };
    }

    return {
        success: true,
        message: "Disconnessione effettuata."
    };
}


// --------------------------------------------------
// RECUPERO PASSWORD
// --------------------------------------------------

export async function requestPasswordReset(email) {
    const cleanEmail = String(email || "").trim().toLowerCase();

    if (!cleanEmail) {
        return {
            success: false,
            message: "Inserisci il tuo indirizzo email."
        };
    }

    const { error } = await supabase.auth.resetPasswordForEmail(
        cleanEmail,
        {
            redirectTo: window.location.href
        }
    );

    if (error) {
        return {
            success: false,
            message: error.message
        };
    }

    return {
        success: true,
        message: "Se l'indirizzo è registrato, riceverai un'email con le istruzioni per reimpostare la password."
    };
}


// --------------------------------------------------
// SALVATAGGIO NUOVA PASSWORD
// --------------------------------------------------

export async function updateClientPassword(newPassword) {
    if (!newPassword || newPassword.length < 6) {
        return {
            success: false,
            message: "La password deve contenere almeno 6 caratteri."
        };
    }

    const { error } = await supabase.auth.updateUser({
        password: newPassword
    });

    if (error) {
        return {
            success: false,
            message: error.message
        };
    }

    return {
        success: true,
        message: "Password aggiornata correttamente."
    };
}

// --------------------------------------------------
// CAMBIO PASSWORD DAL PROFILO CLIENTE
// --------------------------------------------------

export async function changeClientPassword(currentPassword, newPassword) {

    if (!currentPassword || !newPassword) {
        return {
            success: false,
            message: "Compila tutti i campi richiesti."
        };
    }

    if (newPassword.length < 6) {
        return {
            success: false,
            message: "La nuova password deve contenere almeno 6 caratteri."
        };
    }

    // Recupera l'account attualmente autenticato.
    const { data: userData, error: userError } =
        await supabase.auth.getUser();

    if (userError || !userData.user?.email) {
        return {
            success: false,
            message: "Sessione non valida. Effettua nuovamente l'accesso."
        };
    }

    const currentUserId = userData.user.id;
    const email = userData.user.email;

    // Verifica la password attuale tramite autenticazione.
    const { data: loginData, error: loginError } =
        await supabase.auth.signInWithPassword({
            email,
            password: currentPassword
        });

    if (loginError || loginData.user?.id !== currentUserId) {
        return {
            success: false,
            message: "La password attuale non è corretta."
        };
    }

    // Aggiorna la password dell'account autenticato.
    const { error: updateError } =
        await supabase.auth.updateUser({
            password: newPassword
        });

    if (updateError) {
        return {
            success: false,
            message: updateError.message
        };
    }

    return {
        success: true,
        message: "Password aggiornata correttamente."
    };
}