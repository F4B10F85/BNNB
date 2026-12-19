
/*
    BN - Nail & Beauty
    Modulo autenticazione Supabase

    Gestisce:
    - Accesso con email e password
    - Verifica del profilo e del ruolo
    - Recupero dei dati dell'utente
    - Aggiornamento del profilo nella sidebar e nel calendario
    - Mantenimento della sessione
    - Disconnessione
*/

import { supabase } from "../../services/supabase.js";

import {
    loadPermissions,
    clearPermissions
} from "../../core/permissions.js";

let authInitialized = false;

// --------------------------------------------------
// SCHERMATA DI ACCESSO
// --------------------------------------------------

function createLoginScreen() {
    if (document.getElementById("auth-overlay")) return;

    const overlay = document.createElement("div");

    overlay.id = "auth-overlay";

    overlay.innerHTML = `
        <div class="auth-card">

            <div class="auth-brand">
                <div class="auth-logo">BN</div>
                <div>
                    <h1>BN Nail & Beauty</h1>
                    <p>Gestionale</p>
                </div>
            </div>

            <div class="auth-heading">
                <h2>Benvenuta</h2>
                <p>Accedi al tuo spazio di lavoro.</p>
            </div>

            <form id="auth-login-form">

                <div class="auth-field">
                    <label for="auth-email">Email</label>
                    <input
                        type="email"
                        id="auth-email"
                        name="email"
                        placeholder="Inserisci la tua email"
                        autocomplete="username"
                        required
                    >
                </div>

                <div class="auth-field">
                    <label for="auth-password">Password</label>
                    <input
                        type="password"
                        id="auth-password"
                        name="password"
                        placeholder="Inserisci la password"
                        autocomplete="current-password"
                        required
                    >
                </div>

                <div
                    id="auth-error"
                    class="auth-error"
                    role="alert"
                    hidden
                ></div>

                <button
                    type="submit"
                    id="auth-submit"
                    class="auth-submit"
                >
                    Accedi
                </button>

            </form>

            <p class="auth-footer">
                Accesso riservato al personale autorizzato
            </p>

        </div>
    `;

    document.body.appendChild(overlay);
}

// --------------------------------------------------
// MOSTRA / NASCONDE LA SCHERMATA
// --------------------------------------------------

function showLoginScreen(message = "") {
    const overlay = document.getElementById("auth-overlay");
    const errorBox = document.getElementById("auth-error");

    if (!overlay) return;

    overlay.classList.remove("auth-hidden");

    if (errorBox) {
        errorBox.textContent = message;
        errorBox.hidden = !message;
    }
}

function hideLoginScreen() {
    const overlay = document.getElementById("auth-overlay");

    if (overlay) {
        overlay.classList.add("auth-hidden");
    }
}

// --------------------------------------------------
// GENERA LE INIZIALI DELL'UTENTE
// --------------------------------------------------

function getUserInitials(name) {
    if (!name) return "U";

    const words = name
        .trim()
        .split(/\s+/)
        .filter(Boolean);

    if (words.length === 1) {
        return words[0].charAt(0).toUpperCase();
    }

    return (
        words[0].charAt(0) +
        words[words.length - 1].charAt(0)
    ).toUpperCase();
}

// --------------------------------------------------
// AGGIORNA IL PROFILO NEL GESTIONALE
// --------------------------------------------------

function updateUserInterface(profile, role, operator, email) {

    // Recupera il nome dell'operatrice associata all'account.
    const operatorName = operator
        ? `${operator.first_name || ""} ${operator.last_name || ""}`.trim()
        : "";

    // Se non esiste un'operatrice associata,
    // utilizza il nome del profilo o l'email.
    const displayName =
        operatorName ||
        profile?.display_name ||
        email ||
        "Utente";

    // Recupera il nome del ruolo.
    const displayRole =
        role?.name ||
        role?.code ||
        "Utente";

    // Genera le iniziali.
    const initials = getUserInitials(displayName);

    // Aggiorna tutti gli elementi che mostrano il profilo.
    const profileElements = [
        {
            avatar: "sidebar-user-avatar",
            name: "sidebar-user-name",
            role: "sidebar-user-role"
        },
        {
            avatar: "calendar-user-avatar",
            name: "calendar-user-name",
            role: "calendar-user-role"
        }
    ];

    profileElements.forEach(elements => {

        const avatarElement = document.getElementById(elements.avatar);
        const nameElement = document.getElementById(elements.name);
        const roleElement = document.getElementById(elements.role);

        if (avatarElement) {
            avatarElement.textContent = initials;
        }

        if (nameElement) {
            nameElement.textContent = displayName;
        }

        if (roleElement) {
            roleElement.textContent = displayRole;
        }
    });

    console.log("Profilo visualizzato:", {
        name: displayName,
        role: displayRole
    });
}

// --------------------------------------------------
// VERIFICA PROFILO E RUOLO
// --------------------------------------------------

async function validateUser(user) {

    if (!user) {
        return {
            valid: false,
            message: "Sessione non valida."
        };
    }

    // 1. Verifica che il profilo esista e sia attivo.
    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id, display_name, is_active")
        .eq("id", user.id)
        .single();

    if (profileError || !profile) {
        console.error("Errore verifica profilo:", profileError);

        return {
            valid: false,
            message: "Profilo utente non disponibile."
        };
    }

    if (!profile.is_active) {
        return {
            valid: false,
            message: "Questo account è stato disattivato."
        };
    }

    // 2. Verifica che all'account sia stato assegnato un ruolo.
    const { data: userRoles, error: rolesError } = await supabase
        .from("user_roles")
        .select("role_id")
        .eq("user_id", user.id)
        .limit(1);

    if (rolesError) {
        console.error("Errore verifica ruolo:", rolesError);

        return {
            valid: false,
            message: "Impossibile verificare le autorizzazioni."
        };
    }

    if (!userRoles || userRoles.length === 0) {
        return {
            valid: false,
            message: "Account non ancora associato a un ruolo."
        };
    }

    // 3. Recupera i dati descrittivi del ruolo.
    // Se la lettura non è consentita, il login resta valido.
    let role = null;

    const { data: roleData, error: roleDataError } = await supabase
        .from("roles")
        .select("name, code")
        .eq("id", userRoles[0].role_id)
        .maybeSingle();

    if (roleDataError) {
        console.warn("Impossibile recuperare il nome del ruolo:", roleDataError);
    } else {
        role = roleData;
    }

    // 4. Recupera l'operatrice associata all'account.
    // Un account può anche non essere associato a un'operatrice.
    let operator = null;

    const { data: operatorData, error: operatorError } = await supabase
        .from("operators")
        .select("first_name, last_name")
        .eq("profile_id", user.id)
        .maybeSingle();

    if (operatorError) {
        console.warn("Impossibile recuperare l'operatrice:", operatorError);
    } else {
        operator = operatorData;
    }

    return {
        valid: true,
        profile,
        userRoles,
        role,
        operator
    };
}

// --------------------------------------------------
// LOGIN
// --------------------------------------------------

async function handleLogin(event) {

    event.preventDefault();

    const form = event.currentTarget;

    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;

    const submitButton = document.getElementById("auth-submit");
    const errorBox = document.getElementById("auth-error");

    submitButton.disabled = true;
    submitButton.textContent = "Accesso in corso...";

    errorBox.hidden = true;
    errorBox.textContent = "";

    try {

        // Autenticazione tramite Supabase Auth.
        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            throw error;
        }

        // Verifica profilo, ruolo e dati dell'utente.
        const validation = await validateUser(data.user);

        if (!validation.valid) {
            await supabase.auth.signOut();

            showLoginScreen(validation.message);
            return;
        }

        // Carica i permessi dell'utente autenticato.
        const permissionsResult = await loadPermissions();

        if (!permissionsResult.success) {
            await supabase.auth.signOut();

            showLoginScreen(
                "Impossibile caricare le autorizzazioni. Riprova."
            );

            return;
        }

        // Aggiorna i dati visualizzati nel gestionale.
        updateUserInterface(
            validation.profile,
            validation.role,
            validation.operator,
            data.user.email
        );

        console.log("Accesso effettuato:", data.user.email);

        hideLoginScreen();

    } catch (error) {

        console.error("Errore durante il login:", error);

        showLoginScreen(
            "Accesso non riuscito. Controlla email e password."
        );

    } finally {

        submitButton.disabled = false;
        submitButton.textContent = "Accedi";
    }
}

// --------------------------------------------------
// LOGOUT
// --------------------------------------------------

async function handleLogout() {

    const { error } = await supabase.auth.signOut();

    if (error) {
        console.error("Errore durante la disconnessione:", error);

        alert("Non è stato possibile effettuare la disconnessione.");
        return;
    }

    showLoginScreen();
}

// --------------------------------------------------
// INIZIALIZZAZIONE AUTENTICAZIONE
// --------------------------------------------------

export function initializeAuth() {

    if (authInitialized) return;

    authInitialized = true;

    createLoginScreen();

    const loginForm = document.getElementById("auth-login-form");

    loginForm.addEventListener("submit", handleLogin);

    // Collega il pulsante Esci presente nella sidebar.
    document.querySelectorAll(".logout-button").forEach(button => {
        button.addEventListener("click", handleLogout);
    });

    // Quando la sessione viene chiusa, torna alla schermata login.
    supabase.auth.onAuthStateChange(event => {

        if (event === "SIGNED_OUT") {

            // Cancella tutti i permessi dell'utente precedente.
            clearPermissions();

            showLoginScreen();
        }
    });

    // Controlla se esiste già una sessione valida.
    supabase.auth.getSession().then(async ({ data, error }) => {

        if (error || !data.session) {
            showLoginScreen();
            return;
        }

        const validation = await validateUser(data.session.user);

        if (!validation.valid) {
            await supabase.auth.signOut();

            showLoginScreen(validation.message);
            return;
        }

        // Carica i permessi anche quando viene ripristinata
        // una sessione già esistente.
        const permissionsResult = await loadPermissions();

        if (!permissionsResult.success) {
            await supabase.auth.signOut();

            showLoginScreen(
                "Impossibile caricare le autorizzazioni. Effettua nuovamente l'accesso."
            );

            return;
        }

        // Ripristina il profilo anche dopo un aggiornamento della pagina.
        updateUserInterface(
            validation.profile,
            validation.role,
            validation.operator,
            data.session.user.email
        );

        hideLoginScreen();

    }).catch(error => {

        console.error("Errore durante il ripristino della sessione:", error);

        showLoginScreen(
            "Impossibile verificare la sessione. Effettua nuovamente l'accesso."
        );
    });
}
