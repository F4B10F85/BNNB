
import {
    registerClient,
    loginClient,
    ensureCurrentClientLinked,
    getCurrentSession,
    onAuthStateChange,
    logoutClient,
    requestPasswordReset,
    updateClientPassword,
    changeClientPassword
} from "./auth.js";

import { supabase } from "./supabase.js";

import { registerPushDevice } from "./firebase.js";

// ======================================================
// STATO PWA
// ======================================================

const state = {
    user: null,
    client: null,
    services: [],
    selectedService: null,
    selectedDate: null,
    selectedTime: null,
    appointments: [],
    currentAccountTab: "appointments"
};

const $ = (selector) => document.querySelector(selector);

const $$ = (selector) => [...document.querySelectorAll(selector)];


// ======================================================
// FUNZIONI GENERALI
// ======================================================

function showScreen(screenId) {
    ["home-screen", "auth-screen", "account-screen", "booking-screen"]
        .forEach(id => {
            const element = document.getElementById(id);
            if (element) element.classList.toggle("active", id === screenId);
        });
}

function showMessage(elementId, message, isError = false) {
    const element = document.getElementById(elementId);
    if (!element) return;

    element.textContent = message;
    element.classList.toggle("error", isError);
    element.classList.toggle("success", !isError);
}

function showToast(message) {
    const toast = $("#toast");
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    setTimeout(() => toast.classList.remove("show"), 3000);
}

function formatDate(dateString) {
    return new Date(`${dateString}T12:00:00`).toLocaleDateString(
        "it-IT",
        {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }
    );
}

function formatTime(timeString) {
    return String(timeString).slice(0, 5);
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function getLocalDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


// ======================================================
// AUTENTICAZIONE E ANAGRAFICA
// ======================================================

async function loadClientProfile(user) {
    const { data, error } = await supabase
        .from("clients")
        .select("id, first_name, last_name, phone, email")
        .eq("auth_user_id", user.id)
        .maybeSingle();

    if (error) throw error;

    if (!data) {
        throw new Error(
            "Non è stata trovata un'anagrafica cliente collegata all'account."
        );
    }

    state.user = user;
    state.client = data;

    // Ripristina automaticamente le notifiche se il consenso è già attivo.
    if (
        "Notification" in window &&
        Notification.permission === "granted"
    ) {
        try {
            const result = await registerPushDevice({
                requestPermission: false
            });

            if (result.installationId) {
                const now = new Date().toISOString();

                const { error: pushError } = await supabase
                    .from("client_push_devices")
                    .upsert(
                        {
                            user_id: user.id,
                            installation_id: result.installationId,
                            platform: /android/i.test(navigator.userAgent)
                                ? "android"
                                : "web",
                            is_enabled: true,
                            updated_at: now,
                            last_seen_at: now
                        },
                        {
                            onConflict: "installation_id"
                        }
                    );

                if (pushError) throw pushError;

                const notificationStatus = $("#notification-status");
                const notificationButton = $("#enable-notifications");

                if (notificationStatus) {
                    notificationStatus.textContent =
                        "Notifiche attivate su questo dispositivo.";
                }

                if (notificationButton) {
                    notificationButton.textContent = "NOTIFICHE ATTIVE";
                }
            }
        } catch (error) {
            console.error("Ripristino notifiche:", error);
        }
    }

    return data;
}

onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") {
        showScreen("auth-screen");
        showAuthView("new-password");
    }
});

async function initializeApp() {
    try {
        const result = await getCurrentSession();

        if (!result.success) {
            throw new Error(result.message);
        }

        if (result.session?.user) {
            const linkResult = await ensureCurrentClientLinked(
                result.session.user
            );

            if (!linkResult.success) {
                throw new Error(linkResult.message);
            }

            await loadClientProfile(result.session.user);
            await openAccount();
        } else {
            showScreen("home-screen");
        }
    } catch (error) {
        console.error("Inizializzazione PWA:", error);
        showScreen("home-screen");
    }
}


// ======================================================
// NAVIGAZIONE AUTENTICAZIONE
// ======================================================

function showAuthView(viewName) {
    $$("#auth-screen .auth-view").forEach(view => {
        view.classList.toggle(
            "active",
            view.id === `${viewName}-view`
        );
    });
}

// Navigazione tra le schermate di autenticazione
$$("[data-auth-view]").forEach(button => {
    button.addEventListener("click", () => {
        showAuthView(button.dataset.authView);
    });
});

$("#start-booking")?.addEventListener("click", () => {
    showScreen("auth-screen");
    showAuthView("login");
});

$("#auth-home")?.addEventListener("click", () => {
    showScreen("home-screen");
});

$("#auth-back-home")?.addEventListener("click", () => {
    showScreen("home-screen");
});

$("#show-register")?.addEventListener("click", () => {
    showAuthView("register");
});

$("#show-recovery")?.addEventListener("click", () => {
    showAuthView("recovery");
});


// ======================================================
// REGISTRAZIONE
// ======================================================

$("#register-form")?.addEventListener("submit", async event => {
    event.preventDefault();

    const form = event.currentTarget;
    const button = form.querySelector('[type="submit"]');

    button.disabled = true;

    const formData = new FormData(form);

    try {
        const result = await registerClient({
            firstName: formData.get("firstName"),
            lastName: formData.get("lastName"),
            phone: formData.get("phone"),
            email: formData.get("email"),
            password: formData.get("password")
        });

        if (!result.success) {
            throw new Error(result.message || "Registrazione non riuscita.");
        }

        if (result.requiresEmailConfirmation) {
            showMessage(
                "email-confirmation-message",
                "Registrazione completata. Controlla la tua casella email e conferma l'indirizzo per attivare l'account."
            );

            showAuthView("email-confirmation");
            return;
        }

        const sessionResult = await getCurrentSession();

        if (sessionResult.success && sessionResult.session?.user) {
            await loadClientProfile(sessionResult.session.user);
            await openAccount();
        } else {
            showAuthView("login");
            showMessage(
                "login-message",
                "Registrazione completata. Ora puoi accedere."
            );
        }

    } catch (error) {
        showMessage("register-message", error.message, true);
    } finally {
        button.disabled = false;
    }
});


// ======================================================
// LOGIN
// ======================================================

$("#login-form")?.addEventListener("submit", async event => {
    event.preventDefault();

    const form = event.currentTarget;
    const button = form.querySelector('[type="submit"]');
    const formData = new FormData(form);

    button.disabled = true;

    try {
        const result = await loginClient(
            formData.get("email"),
            formData.get("password")
        );

        if (!result.success) {
            throw new Error(result.message || "Accesso non riuscito.");
        }

        const sessionResult = await getCurrentSession();

        if (!sessionResult.success || !sessionResult.session?.user) {
            throw new Error("Sessione non disponibile. Riprova ad accedere.");
        }

        await loadClientProfile(sessionResult.session.user);
        await openAccount();

    } catch (error) {
        showMessage("login-message", error.message, true);
    } finally {
        button.disabled = false;
    }
});


// ======================================================
// RECUPERO PASSWORD
// ======================================================

$("#recovery-form")?.addEventListener("submit", async event => {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const email = formData.get("email");

    try {
        const result = await requestPasswordReset(email);

        if (!result.success) {
            throw new Error(result.message);
        }

        showMessage(
            "recovery-message",
            "Se l'indirizzo è registrato, riceverai un'email con le istruzioni per reimpostare la password."
        );

    } catch (error) {
        showMessage("recovery-message", error.message, true);
    }
});


// ======================================================
// NUOVA PASSWORD
// ======================================================

$("#new-password-form")?.addEventListener("submit", async event => {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const password = formData.get("password");

    try {
        const result = await updateClientPassword(password);

        if (!result.success) {
            throw new Error(result.message);
        }

        showMessage(
            "new-password-message",
            "Password aggiornata correttamente. Ora puoi accedere."
        );

        await logoutClient();

        showScreen("auth-screen");
        showAuthView("login");

    } catch (error) {
        showMessage("new-password-message", error.message, true);
    }
});


// ======================================================
// AREA PERSONALE
// ======================================================

async function openAccount() {
    showScreen("account-screen");

    if ($("#account-welcome")) {
        $("#account-welcome").textContent =
            `Benvenuta ${state.client.first_name}`;
    }

    await loadAppointments();
    renderProfile();

    showAccountTab("appointments");
}

function showAccountTab(tabName) {
    state.currentAccountTab = tabName;

    const panelIds = {
        appointments: "appointments-panel",
        booking: "account-booking-panel",
        profile: "profile-panel"
    };

    $$(".account-panel").forEach(panel => {
        panel.classList.toggle(
            "active",
            panel.id === panelIds[tabName]
        );
    });

    $$("[data-account-tab]").forEach(button => {
        const isActive = button.dataset.accountTab === tabName;

        button.classList.toggle("active", isActive);
        button.classList.toggle("button-dark", isActive);
        button.classList.toggle("button-light", !isActive);
    });
}

$$("[data-account-tab]").forEach(button => {
    button.addEventListener("click", () => {
        showAccountTab(button.dataset.accountTab);
    });
});

$("#account-home")?.addEventListener("click", () => {
    showScreen("home-screen");
});


// ======================================================
// PROFILO CLIENTE
// ======================================================

function renderProfile() {
    const container = $("#profile-details");
    if (!container || !state.client) return;

    const client = state.client;

    container.innerHTML = `
        <div class="profile-detail">
            <span>Nome</span>
            <strong>${escapeHTML(client.first_name)}</strong>
        </div>

        <div class="profile-detail">
            <span>Cognome</span>
            <strong>${escapeHTML(client.last_name)}</strong>
        </div>

        <div class="profile-detail">
            <span>Email</span>
            <strong>${escapeHTML(client.email)}</strong>
        </div>

        <div class="profile-detail">
            <span>Telefono</span>
            <strong>${escapeHTML(client.phone)}</strong>
        </div>

        <div class="profile-password-section">

            <div class="step-title">
                <h3>Modifica password</h3>
                <p>
                    Puoi aggiornare la password del tuo account
                    in qualsiasi momento.
                </p>
            </div>

            <form id="change-password-form" class="customer-form">

                <div class="form-grid">

                    <label class="full">
                        Password attuale
                        <input
                            type="password"
                            name="currentPassword"
                            autocomplete="current-password"
                            required
                        >
                    </label>

                    <label class="full">
                        Nuova password
                        <input
                            type="password"
                            name="newPassword"
                            autocomplete="new-password"
                            minlength="6"
                            required
                            placeholder="Almeno 6 caratteri"
                        >
                    </label>

                    <label class="full">
                        Conferma nuova password
                        <input
                            type="password"
                            name="confirmPassword"
                            autocomplete="new-password"
                            minlength="6"
                            required
                            placeholder="Ripeti la nuova password"
                        >
                    </label>

                </div>

                <p
                    class="auth-message"
                    id="change-password-message"
                    role="status"
                    aria-live="polite">
                </p>

                <div class="step-actions">
                    <button
                        class="button button-dark"
                        type="submit">
                        AGGIORNA PASSWORD
                    </button>
                </div>

            </form>

        </div>
    `;

    // Gestione invio modulo cambio password
    const passwordForm = $("#change-password-form");

    passwordForm?.addEventListener("submit", async event => {
        event.preventDefault();

        const form = event.currentTarget;
        const button = form.querySelector('[type="submit"]');
        const formData = new FormData(form);

        const currentPassword = formData.get("currentPassword");
        const newPassword = formData.get("newPassword");
        const confirmPassword = formData.get("confirmPassword");

        if (newPassword !== confirmPassword) {
            showMessage(
                "change-password-message",
                "Le nuove password non coincidono.",
                true
            );
            return;
        }

        button.disabled = true;

        try {
            const result = await changeClientPassword(
                currentPassword,
                newPassword
            );

            if (!result.success) {
                throw new Error(result.message);
            }

            showMessage(
                "change-password-message",
                result.message
            );

            form.reset();

        } catch (error) {
            showMessage(
                "change-password-message",
                error.message || "Impossibile aggiornare la password.",
                true
            );

        } finally {
            button.disabled = false;
        }
    });
}

// ======================================================
// NOTIFICHE PUSH
// ======================================================

$("#enable-notifications")?.addEventListener("click", async event => {
    const button = event.currentTarget;
    const status = $("#notification-status");

    button.disabled = true;

    try {
        if (!state.user?.id) {
            throw new Error("Sessione cliente non disponibile.");
        }

        // Registra il dispositivo su Firebase.
        const result = await registerPushDevice();

        if (result.permission !== "granted") {
            if (status) {
                status.textContent =
                    "Notifiche non autorizzate. Puoi abilitarle dalle impostazioni del browser.";
            }
            return;
        }

        if (!result.installationId) {
            throw new Error(
                "Firebase non ha restituito l'identificativo del dispositivo."
            );
        }

        // Salva il dispositivo associandolo all'account autenticato.
        const { error } = await supabase
            .from("client_push_devices")
            .upsert(
                {
                    user_id: state.user.id,
                    installation_id: result.installationId,
                    platform: /android/i.test(navigator.userAgent)
                        ? "android"
                        : "web",
                    is_enabled: true,
                    updated_at: new Date().toISOString(),
                    last_seen_at: new Date().toISOString()
                },
                {
                    onConflict: "installation_id"
                }
            );

        if (error) throw error;

        if (status) {
            status.textContent =
                "Notifiche attivate su questo dispositivo.";
        }

        button.textContent = "NOTIFICHE ATTIVE";

    } catch (error) {
        console.error("Attivazione notifiche:", error);

        if (status) {
            status.textContent =
                error.message || "Impossibile attivare le notifiche.";
        }

    } finally {
        button.disabled = false;
    }
});

// ======================================================
// APPUNTAMENTI CLIENTE
// ======================================================

async function loadAppointments() {
    const container = $("#appointments-list");
    if (!container) return;

    container.innerHTML = "<p>Caricamento appuntamenti...</p>";

    try {
        const { data, error } = await supabase
            .from("appointments")
            .select(`
                id,
                appointment_date,
                start_time,
                duration,
                status,
                price,
                service_id
            `)
            .order("appointment_date", { ascending: false })
            .order("start_time", { ascending: false });

        if (error) throw error;

        const appointments = data || [];

        const serviceIds = [
            ...new Set(appointments.map(item => item.service_id))
        ];

        let servicesMap = {};

        if (serviceIds.length) {
            const { data: services, error: serviceError } = await supabase
                .from("services")
                .select("id, name")
                .in("id", serviceIds);

            if (serviceError) throw serviceError;

            servicesMap = Object.fromEntries(
                (services || []).map(service => [
                    service.id,
                    service.name
                ])
            );
        }

        state.appointments = appointments.map(item => ({
            ...item,
            service_name: servicesMap[item.service_id] || "Servizio"
        }));

        renderAppointments();

    } catch (error) {
        console.error("Caricamento appuntamenti:", error);
        container.innerHTML =
            "<p>Non è stato possibile caricare gli appuntamenti.</p>";
    }
}

function renderAppointments() {
    const container = $("#appointments-list");
    if (!container) return;

    if (!state.appointments.length) {
        container.innerHTML =
            "<p>Non hai ancora appuntamenti.</p>";
        return;
    }

    container.innerHTML = state.appointments.map(appointment => {
        const dateTime = new Date(
            `${appointment.appointment_date}T${appointment.start_time}`
        );

        const canCancel =
            appointment.status === "confirmed" &&
            dateTime.getTime() - Date.now() >= 24 * 60 * 60 * 1000;

        const statusLabels = {
            confirmed: "Confermato",
            completed: "Completato",
            cancelled: "Annullato"
        };

        return `
            <article class="appointment-card">
                <div class="appointment-card-header">
                    <strong>${escapeHTML(appointment.service_name)}</strong>
                    <span class="appointment-status ${escapeHTML(appointment.status)}">
                        ${statusLabels[appointment.status] || escapeHTML(appointment.status)}
                    </span>
                </div>

                <p>${escapeHTML(formatDate(appointment.appointment_date))}</p>
                <p>Ore ${escapeHTML(formatTime(appointment.start_time))}</p>

              
                ${canCancel
                    ? `<button type="button"
                        class="cancel-appointment"
                        data-id="${escapeHTML(appointment.id)}">
                        Annulla appuntamento
                       </button>`
                    : ""
                }
            </article>
        `;
    }).join("");

    $$(".cancel-appointment").forEach(button => {
        button.addEventListener("click", () => {
            cancelAppointment(button.dataset.id);
        });
    });
}

async function cancelAppointment(appointmentId) {
    if (!confirm("Vuoi davvero annullare questo appuntamento?")) return;

    try {
        const { error } = await supabase.rpc(
            "cancel_my_appointment",
            { p_appointment_id: appointmentId }
        );

        if (error) throw error;

        showToast("Appuntamento annullato.");
        await loadAppointments();

    } catch (error) {
        showToast(error.message || "Impossibile annullare l'appuntamento.");
    }
}


// ======================================================
// LOGOUT
// ======================================================

$("#logout-button")?.addEventListener("click", async () => {
    try {
        const result = await logoutClient();

        if (!result.success) {
            throw new Error(result.message);
        }

        state.user = null;
        state.client = null;
        state.appointments = [];

        showScreen("home-screen");

    } catch (error) {
        showToast(error.message || "Errore durante l'uscita.");
    }
});


// ======================================================
// PRENOTAZIONE: CARICAMENTO SERVIZI
// ======================================================

async function loadServices() {
    const container = $("#service-list");
    if (!container) return;

    container.innerHTML = "<p>Caricamento servizi...</p>";

    const { data, error } = await supabase
        .from("services")
        .select("id, name, description, duration, price")
        .eq("is_active", true)
        .order("name");

    if (error) throw error;

    state.services = data || [];

    if (!state.services.length) {
        container.innerHTML = "<p>Nessun servizio disponibile.</p>";
        return;
    }

    container.innerHTML = state.services.map(service => `
        <button type="button"
            class="service-option"
            data-id="${escapeHTML(service.id)}">

          <strong>${escapeHTML(service.name)}</strong>
          <small>${escapeHTML(service.description || "")}</small>
        </button>
    `).join("");

    $$(".service-option").forEach(button => {
        button.addEventListener("click", () => {
            selectService(button.dataset.id);
        });
    });
}

function selectService(serviceId) {
    state.selectedService =
        state.services.find(service => service.id === serviceId);

    if (!state.selectedService) return;

    $$(".service-option").forEach(button => {
        button.classList.toggle(
            "selected",
            button.dataset.id === serviceId
        );
    });

    const nextButton = $("#to-date");
    if (nextButton) nextButton.disabled = false;
}


// ======================================================
// PRENOTAZIONE: DATE DISPONIBILI
// ======================================================

async function loadDates() {
    const container = $("#date-list");
    if (!container) return;

    container.innerHTML = "";

    const today = new Date();
    const dates = [];

    const startDate = getLocalDateString(today);
    const endDateObject = new Date(today);
    endDateObject.setDate(today.getDate() + 19);
    const endDate = getLocalDateString(endDateObject);

    // Carica le chiusure straordinarie
    const { data: closures, error: closuresError } =
        await supabase.rpc("get_business_closures", {
            p_start_date: startDate,
            p_end_date: endDate
        });

    if (closuresError) {
        console.error("Errore caricamento chiusure:", closuresError);
        container.innerHTML =
            '<p class="empty-message">Impossibile caricare le disponibilità.</p>';
        return;
    }

    // Carica i giorni di apertura ordinaria
    const { data: businessDays, error: businessDaysError } =
        await supabase.rpc("get_business_open_days");

    if (businessDaysError) {
        console.error("Errore caricamento giorni di apertura:", businessDaysError);
        container.innerHTML =
            '<p class="empty-message">Impossibile caricare le disponibilità.</p>';
        return;
    }

    const closedDates = new Set(
        (closures ?? []).map(item => item.closure_date)
    );

    const openDays = new Set(
        (businessDays ?? [])
            .filter(item => item.is_open)
            .map(item => item.day_of_week)
    );

    // Genera tutti i 20 giorni, senza nasconderne nessuno
    for (let i = 0; i < 20; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() + i);

        const dateString = getLocalDateString(date);
        const dayOfWeek = date.getDay();

        const isOrdinaryClosure = !openDays.has(dayOfWeek);
        const isExtraordinaryClosure = closedDates.has(dateString);

        dates.push({
            date,
            dateString,
            isOrdinaryClosure,
            isExtraordinaryClosure
        });
    }

    // Visualizza il calendario
    container.innerHTML = dates.map(item => {
        let classes = "date-option";
        let disabled = "";

        if (item.isExtraordinaryClosure) {
            classes += " date-option-extra-closure";
            disabled = "disabled";
        } else if (item.isOrdinaryClosure) {
            classes += " date-option-ordinary-closure";
            disabled = "disabled";
        }

        return `
            <button type="button"
                class="${classes}"
                data-date="${item.dateString}"
                ${disabled}>
                <strong>${item.date.toLocaleDateString("it-IT", {
                    weekday: "short"
                })}</strong>
                <span>${item.date.toLocaleDateString("it-IT", {
                    day: "2-digit",
                    month: "2-digit"
                })}</span>
            </button>
        `;
    }).join("");

    // Attiva il click soltanto sui giorni selezionabili
    $$(".date-option:not(:disabled)").forEach(button => {
        button.addEventListener("click", () => {
            selectDate(button.dataset.date);
        });
    });
}

async function selectDate(dateString) {
    state.selectedDate = dateString;
    state.selectedTime = null;

    $$(".date-option").forEach(button => {
        button.classList.toggle(
            "selected",
            button.dataset.date === dateString
        );
    });

    await loadAvailableSlots();
}


// ======================================================
// PRENOTAZIONE: ORARI DISPONIBILI
// ======================================================

async function loadAvailableSlots() {
    const container = $("#slot-list");
    if (!container || !state.selectedService || !state.selectedDate) return;

    container.innerHTML = "<p>Verifica disponibilità...</p>";

    const { data, error } = await supabase.rpc(
        "get_available_slots",
        {
            p_service_id: state.selectedService.id,
            p_appointment_date: state.selectedDate
        }
    );

    if (error) {
        console.error("Disponibilità:", error);
        container.innerHTML =
            "<p>Non è stato possibile verificare gli orari.</p>";
        return;
    }

    if (!data?.length) {
        container.innerHTML =
            "<p>Non ci sono orari disponibili per questa giornata.</p>";
        return;
    }

    container.innerHTML = data.map(slot => `
        <button type="button"
            class="slot-option"
            data-time="${formatTime(slot.start_time)}">
            ${formatTime(slot.start_time)}
        </button>
    `).join("");

    $$(".slot-option").forEach(button => {
        button.addEventListener("click", () => {
            state.selectedTime = button.dataset.time;

            $$(".slot-option").forEach(slot => {
                slot.classList.toggle(
                    "selected",
                    slot.dataset.time === state.selectedTime
                );
            });

            const nextButton = $("#to-summary");
            if (nextButton) nextButton.disabled = false;
        });
    });
}


// ======================================================
// NAVIGAZIONE PRENOTAZIONE
// ======================================================

function showBookingStep(stepNumber) {
    // Aggiorna il contenuto del passaggio corrente
    const steps = $$("#booking-screen .booking-step");

    steps.forEach((step, index) => {
        step.classList.toggle("active", index + 1 === stepNumber);
    });

    // Aggiorna la barra di avanzamento
    const indicators = $$("#booking-screen [data-step-indicator]");

    indicators.forEach(indicator => {
        const indicatorStep = Number(indicator.dataset.stepIndicator);

        indicator.classList.toggle("active", indicatorStep === stepNumber);
        indicator.classList.toggle("completed", indicatorStep < stepNumber);
    });
}

$("#open-booking")?.addEventListener("click", async () => {
    await startBooking();
});

$("#new-booking")?.addEventListener("click", async () => {
    await loadAppointments();
    showAccountTab("appointments");
    showScreen("account-screen");
});

$("#booking-brand-home")?.addEventListener("click", () => {
    showScreen("account-screen");
});

$("#back-home")?.addEventListener("click", () => {
    showScreen("account-screen");
});

$("#to-date")?.addEventListener("click", async () => {
    if (!state.selectedService) return;

    showBookingStep(2);
    await loadDates();
});

// Pulsanti Indietro tra i passaggi della prenotazione
$$("[data-back]").forEach(button => {
    button.addEventListener("click", () => {
        const previousStep = Number(button.dataset.back);

        // Tornando alla scelta del servizio, azzera data e orario.
        if (previousStep === 1) {
            state.selectedDate = null;
            state.selectedTime = null;

            // Rimuove le evidenziazioni precedenti.
            $$(".date-option").forEach(option => {
                option.classList.remove("selected");
            });

            $$(".slot-option").forEach(option => {
                option.classList.remove("selected");
            });

            // Disabilita il passaggio al riepilogo.
            if ($("#to-summary")) {
                $("#to-summary").disabled = true;
            }
        }

        showBookingStep(previousStep);
    });
});

$("#to-summary")?.addEventListener("click", () => {
    if (!state.selectedDate || !state.selectedTime) return;

    renderBookingSummary();
    showBookingStep(3);
});

async function startBooking() {
    state.selectedService = null;
    state.selectedDate = null;
    state.selectedTime = null;

    showScreen("booking-screen");
    showBookingStep(1);

    if ($("#to-date")) $("#to-date").disabled = true;
    if ($("#to-summary")) $("#to-summary").disabled = true;

    try {
        await loadServices();
    } catch (error) {
        console.error(error);
        showToast("Impossibile caricare i servizi.");
    }
}

// ============================================
// AGGIUNTA APPUNTAMENTO AL CALENDARIO
// ============================================

function addToGoogleCalendar() {
    const service = state.selectedService;
    const date = state.selectedDate;
    const time = state.selectedTime;

    if (!service || !date || !time) {
        console.error("Dati appuntamento non disponibili.");
        return;
    }

    // Calcola l'orario di fine appuntamento.
    const [year, month, day] = date.split("-").map(Number);
    const [hours, minutes] = time.split(":").map(Number);

    const start = new Date(Date.UTC(year, month - 1, day, hours, minutes));
    const end = new Date(start.getTime() + service.duration * 60000);

    // Formatta la data per Google Calendar.
    function formatGoogleDate(value) {
        return value.getUTCFullYear() +
            String(value.getUTCMonth() + 1).padStart(2, "0") +
            String(value.getUTCDate()).padStart(2, "0") +
            "T" +
            String(value.getUTCHours()).padStart(2, "0") +
            String(value.getUTCMinutes()).padStart(2, "0") +
            "00";
    }

    const title = `BN Nail & Beauty - ${service.name}`;

    const url = new URL("https://calendar.google.com/calendar/render");

    url.search = new URLSearchParams({
        action: "TEMPLATE",
        text: title,
        dates: `${formatGoogleDate(start)}/${formatGoogleDate(end)}`,
        details: "Appuntamento presso BN Nail & Beauty",
        ctz: "Europe/Rome"
    }).toString();

    window.open(url.toString(), "_blank");
}

async function downloadAppointmentCalendar() {
    const service = state.selectedService;

    if (!service || !state.selectedDate || !state.selectedTime) {
        showToast("Impossibile recuperare i dati dell'appuntamento.");
        return;
    }

    // Converte data e orario nel formato richiesto dal calendario.
    const date = state.selectedDate.replaceAll("-", "");
    const time = state.selectedTime.replace(":", "");

    // Calcola l'orario di fine usando la durata del servizio.
    const startMinutes =
        Number(state.selectedTime.split(":")[0]) * 60 +
        Number(state.selectedTime.split(":")[1]);

    const endMinutes = startMinutes + Number(service.duration);

    const endHours = Math.floor(endMinutes / 60);
    const endMins = endMinutes % 60;

    const endDate = new Date(`${state.selectedDate}T00:00:00`);

    endDate.setDate(endDate.getDate() + Math.floor(endHours / 24));

    const endDateString = [
        endDate.getFullYear(),
        String(endDate.getMonth() + 1).padStart(2, "0"),
        String(endDate.getDate()).padStart(2, "0")
    ].join("");

    const endTime = [
        String(endHours % 24).padStart(2, "0"),
        String(endMins).padStart(2, "0")
    ].join("");

    // Protegge i testi dai caratteri speciali del formato ICS.
    const escapeICS = value => String(value)
        .replace(/\\/g, "\\\\")
        .replace(/;/g, "\\;")
        .replace(/,/g, "\\,")
        .replace(/\n/g, "\\n");

    const now = new Date().toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d{3}/, "");

    const uid = crypto.randomUUID();

    const calendarContent = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//BN Nail & Beauty//Appuntamenti//IT",
        "CALSCALE:GREGORIAN",
        "BEGIN:VEVENT",
        `UID:${uid}@bnnailbeauty`,
        `DTSTAMP:${now}`,
        `DTSTART;TZID=Europe/Rome:${date}T${time}00`,
        `DTEND;TZID=Europe/Rome:${endDateString}T${endTime}00`,
        `SUMMARY:${escapeICS("BN Nail & Beauty - " + service.name)}`,
        `DESCRIPTION:${escapeICS("Appuntamento per " + service.name + ". Durata: " + service.duration + " minuti.")}`,
        "END:VEVENT",
        "END:VCALENDAR"
    ].join("\r\n");

    const blob = new Blob(
        [calendarContent],
        { type: "text/calendar;charset=utf-8" }
    );

    const file = new File(
        [blob],
        "appuntamento-bn-nail-beauty.ics",
        { type: "text/calendar" }
    );

    // Prova ad aprire il menu di condivisione del dispositivo.
    if (
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({ files: [file] })
    ) {
        try {
            await navigator.share({
                title: "Appuntamento BN Nail & Beauty",
                text: "Aggiungi il tuo appuntamento al calendario.",
                files: [file]
            });

            return;

        } catch (error) {
            // Se la cliente chiude il menu, non avviare un download.
            if (error.name === "AbortError") {
                return;
            }

            console.error("Condivisione non riuscita:", error);
        }
    }

    // Alternativa per dispositivi che non supportano la condivisione.
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "appuntamento-bn-nail-beauty.ics";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 1000);
}

// ======================================================
// RIEPILOGO E CONFERMA
// ======================================================

function renderBookingSummary() {
    const container = $("#booking-summary");
    if (!container) return;

    container.innerHTML = `
        <div>
            <span>Servizio</span>
            <strong>${escapeHTML(state.selectedService.name)}</strong>
        </div>

        <div>
            <span>Data</span>
            <strong>${escapeHTML(formatDate(state.selectedDate))}</strong>
        </div>

        <div>
            <span>Orario</span>
            <strong>${escapeHTML(state.selectedTime)}</strong>
        </div>

        <div>
            <span>Durata</span>
            <strong>${escapeHTML(state.selectedService.duration)} minuti</strong>
        </div>
        
    `;
}

$("#confirm-booking")?.addEventListener("click", async event => {
    const button = event.currentTarget;
    button.disabled = true;

    try {
        const { data, error } = await supabase.rpc(
            "book_appointment",
            {
                p_service_id: state.selectedService.id,
                p_appointment_date: state.selectedDate,
                p_start_time: state.selectedTime,
                p_notes: ""
            }
        );

        if (error) throw error;

        $("#success-name").textContent = state.client.first_name;

        $("#success-summary").innerHTML = `
            <p>${escapeHTML(state.selectedService.name)}</p>
            <p>${escapeHTML(formatDate(state.selectedDate))}</p>
            <p>Ore ${escapeHTML(state.selectedTime)}</p>
        `;

        showBookingStep(4);

        await loadAppointments();

    } catch (error) {
        showToast(error.message || "Prenotazione non riuscita.");

        // La disponibilità potrebbe essere cambiata.
        await loadAvailableSlots();

    } finally {
        button.disabled = false;
    }
});

$("#add-to-google-calendar")?.addEventListener("click", () => {
    addToGoogleCalendar();
});

$("#download-calendar")?.addEventListener("click", () => {
    downloadAppointmentCalendar();
});


// ======================================================
// INSTALLAZIONE PWA
// ======================================================

let deferredInstallPrompt = null;

const installPrompt = $("#pwa-install-prompt");
const installButton = $("#pwa-install-button");
const installDescription = $("#pwa-install-description");
const iosInstructions = $("#pwa-ios-instructions");
const dismissInstallButton = $("#pwa-install-dismiss");

// Verifica se la PWA è già installata
function isPWAInstalled() {
    return window.matchMedia("(display-mode: standalone)").matches ||
        window.navigator.standalone === true;
}

// Rileva iPhone e iPad
function isAppleMobile() {
    const userAgent = navigator.userAgent || "";

    return /iPhone|iPad|iPod/.test(userAgent) ||
        (
            navigator.platform === "MacIntel" &&
            navigator.maxTouchPoints > 1
        );
}

// Rileva dispositivi Android
function isAndroidMobile() {
    return /Android/i.test(navigator.userAgent || "");
}

// Mostra l'invito di installazione
function showInstallPrompt() {
    if (!installPrompt || isPWAInstalled()) return;

    installPrompt.hidden = false;
}

// Nasconde l'invito
function hideInstallPrompt() {
    if (installPrompt) {
        installPrompt.hidden = true;
    }
}

// Gestione iPhone e iPad
if (isAppleMobile() && !isPWAInstalled()) {
    if (installDescription) {
        installDescription.hidden = true;
    }

    if (iosInstructions) {
        iosInstructions.hidden = false;
    }

    showInstallPrompt();
}

// Gestione Android e browser compatibili
window.addEventListener("beforeinstallprompt", event => {

    // L'installazione personalizzata è prevista solo su Android
    if (!isAndroidMobile() || isPWAInstalled()) {
        hideInstallPrompt();
        return;
    }

    event.preventDefault();

    deferredInstallPrompt = event;

    if (installDescription) {
        installDescription.hidden = false;
    }

    if (iosInstructions) {
        iosInstructions.hidden = true;
    }

    if (installButton) {
        installButton.hidden = false;
    }

    showInstallPrompt();
});

// Click sul pulsante di installazione
installButton?.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;

    deferredInstallPrompt.prompt();

    const result = await deferredInstallPrompt.userChoice;

    deferredInstallPrompt = null;

    if (result.outcome === "accepted") {
        hideInstallPrompt();
    } else {
        hideInstallPrompt();
    }
});

// Click su "Non ora"
dismissInstallButton?.addEventListener("click", () => {
    hideInstallPrompt();
});

// Rileva quando l'app viene installata
window.addEventListener("appinstalled", () => {
    hideInstallPrompt();
    deferredInstallPrompt = null;
});


// ======================================================
// AVVIO
// ======================================================

initializeApp();
