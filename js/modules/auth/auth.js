
/*
    BN - Nail & Beauty
    Modulo autenticazione Supabase

    Gestisce:
    - Accesso con email e password
    - Verifica del profilo
    - Verifica del ruolo
    - Recupero dei dati dell'operatrice
    - Aggiornamento delle schede utente
    - Mantenimento della sessione
    - Disconnessione
*/

import { supabase } from "../../services/supabase.js";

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
// GENERAZIONE INIZIALI
// --------------------------------------------------

function getInitials(name) {
    if (!name) return "BN";

    const parts = name.trim().split(/\s+/);

    if (parts.length === 1) {
        return parts[0].substring(0, 2).toUpperCase();
    }

    return (
        parts[0][0] +
        parts[parts.length - 1][0]
    ).toUpperCase();
}

// --------------------------------------------------
// AGGIORNAMENTO INTERFACCIA UTENTE
// --------------------------------------------------

function updateUserInterface(profile, role, operator, email) {

    // Recupera il nome dall'operatrice associata.
    // Se non disponibile, utilizza il display_name del profilo.

    const operatorName = operator
        ? `${operator.first_name || ""} ${operator.last_name || ""}`.trim()
        : "";

    const displayName =
        operatorName ||
        profile.display_name ||
        email?.split("@")[0] ||
        "Utente";

    const roleName = role?.name || "Personale";

    const initials = getInitials(displayName);

    // Scheda nella sidebar.

    const sidebarName = document.getElementById("sidebar-user-name");
    const sidebarRole = document.getElementById("sidebar-user-role");
    const sidebarAvatar = document.getElementById("sidebar-user-avatar");

    if (sidebarName) sidebarName.textContent = displayName;
    if (sidebarRole) sidebarRole.textContent = roleName;
    if (sidebarAvatar) sidebarAvatar.textContent = initials;

    // Scheda nell'intestazione del Calendario.

    const calendarName = document.getElementById("calendar-user-name");
    const calendarRole = document.getElementById("calendar-user-role");
    const calendarAvatar = document.getElementById("calendar-user-avatar");

    if (calendarName) calendarName.textContent = displayName;
    if (calendarRole) calendarRole.textContent = roleName;
    if (calendarAvatar) calendarAvatar.textContent = initials;

    console.log("Interfaccia utente aggiornata:", {
        displayName,
        roleName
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

    // 1. Verifica profilo.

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

    // 2. Verifica assegnazione ruolo.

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

    const { data: role, error: roleError } = await supabase
        .from("roles")
        .select("id, code, name")
        .eq("id", userRoles[0].role_id)
        .maybeSingle();

    if (roleError) {
        console.error("Errore recupero ruolo:", roleError);
    }

    // 4. Recupera l'eventuale operatrice associata all'account.

    const { data: operator, error: operatorError } = await supabase
        .from("operators")
        .select("first_name, last_name")
        .eq("profile_id", user.id)
        .maybeSingle();

    if (operatorError) {
        console.error("Errore recupero operatrice:", operatorError);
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
// COMPLETAMENTO ACCESSO
// --------------------------------------------------

function completeLogin(user, validation) {

    updateUserInterface(
        validation.profile,
        validation.role,
        validation.operator,
        user.email
    );

    console.log("Accesso effettuato:", user.email);
    console.log("Profilo:", validation.profile);
    console.log("Ruolo:", validation.role);

    hideLoginScreen();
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

        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            throw error;
        }

        const validation = await validateUser(data.user);

        if (!validation.valid) {

            await supabase.auth.signOut();

            showLoginScreen(validation.message);

            return;
        }

        completeLogin(data.user, validation);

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

    // Collega il pulsante Esci.

    document.querySelectorAll(".logout-button").forEach(button => {
        button.addEventListener("click", handleLogout);
    });

    // Gestisce la chiusura della sessione.

    supabase.auth.onAuthStateChange(event => {

        if (event === "SIGNED_OUT") {
            showLoginScreen();
        }
    });

    // Verifica l'eventuale sessione già esistente.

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

        completeLogin(data.session.user, validation);

    }).catch(error => {

        console.error("Errore ripristino sessione:", error);

        showLoginScreen(
            "Impossibile verificare la sessione."
        );
    });
}
