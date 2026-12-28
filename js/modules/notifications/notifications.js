
/*
    BN - Nail & Beauty
    Gestione notifiche interne del gestionale.
*/

import { supabase } from "../../services/supabase.js";

// --------------------------------------------------
// INIZIALIZZAZIONE
// --------------------------------------------------

export function initializeNotifications() {

    const container = document.querySelector(".notification-container");
    const button = document.querySelector(".notification-button");
    const badge = document.querySelector(".notification-badge");
    const dropdown = document.querySelector(".notification-dropdown");
    const list = document.querySelector(".notification-list");
    const emptyMessage = document.querySelector(".notification-empty");

    if (
        !container ||
        !button ||
        !badge ||
        !dropdown ||
        !list ||
        !emptyMessage
    ) {
        console.error("BN: elementi HTML delle notifiche non trovati.");
        return null;
    }

    let notifications = [];
    let initialized = false;

    // --------------------------------------------------
    // AGGIORNAMENTO CONTATORE
    // --------------------------------------------------

    function updateBadge() {

        const unreadCount = notifications.filter(
            notification => !notification.is_read
        ).length;

        badge.textContent = unreadCount > 99
            ? "99+"
            : unreadCount;

        badge.hidden = unreadCount === 0;

        
    }

    // --------------------------------------------------
    // FORMATTAZIONE DATA E ORA
    // --------------------------------------------------

    function formatAppointmentDate(date) {

        if (!date) return "";

        const [year, month, day] = date.split("-");

        return `${day}/${month}/${year.slice(-2)}`;
    }

    function formatAppointmentTime(time) {

        return String(time || "").slice(0, 5);
    }

    // --------------------------------------------------
    // VISUALIZZAZIONE NOTIFICHE
    // --------------------------------------------------

    function renderNotifications() {

        list.replaceChildren();

        if (notifications.length === 0) {
            emptyMessage.hidden = false;
            return;
        }

        emptyMessage.hidden = true;

        notifications.forEach(notification => {

            const item = document.createElement("button");

            item.type = "button";
            item.className = "notification-item";

            if (!notification.is_read) {
                item.classList.add("unread");
            }

            item.dataset.notificationId = notification.id;

            const content = document.createElement("div");
            content.className = "notification-item-content";

            const title = document.createElement("strong");
            title.className = "notification-item-title";
            title.textContent = notification.title;

            const summary = document.createElement("span");
            summary.className = "notification-item-summary";
            summary.textContent =
                `${notification.client_name} - ${notification.service_name}`;

            const appointment = document.createElement("span");
            appointment.className = "notification-item-date";
            appointment.textContent =
                `${formatAppointmentDate(notification.appointment_date)} · ore ${formatAppointmentTime(notification.start_time)}`;

            content.append(title, summary, appointment);

            const status = document.createElement("span");
            status.className = "notification-item-status";

            if (!notification.is_read) {
                status.textContent = "Nuova";
            }

            item.append(content, status);

            list.appendChild(item);
        });
    }

    // --------------------------------------------------
    // CARICAMENTO DAL DATABASE
    // --------------------------------------------------

    async function loadNotifications() {

        const [
            notificationsResult,
            countResult
        ] = await Promise.all([

            supabase
                .from("internal_notifications")
                .select("*")
                .order("created_at", { ascending: false })
                .limit(30),

            supabase
                .from("internal_notifications")
                .select("id", { count: "exact", head: true })
                .eq("is_read", false)
        ]);

        if (notificationsResult.error || countResult.error) {

            console.error(
                "BN: errore caricamento notifiche:",
                notificationsResult.error || countResult.error
            );

            return;
        }

        notifications = notificationsResult.data || [];

        // Il conteggio considera tutte le notifiche non lette,
        // anche quelle più vecchie delle ultime 30 visualizzate.
        const unreadCount = countResult.count || 0;

        badge.textContent = unreadCount > 99
            ? "99+"
            : unreadCount;

        badge.hidden = unreadCount === 0;

        

        renderNotifications();
    }

    // --------------------------------------------------
    // SEGNARE UNA NOTIFICA COME LETTA
    // --------------------------------------------------

    async function markAsRead(notificationId) {

        const notification = notifications.find(
            item => item.id === notificationId
        );

        if (!notification || notification.is_read) {
            return;
        }

        const { error } = await supabase
            .from("internal_notifications")
            .update({ is_read: true })
            .eq("id", notificationId)
            .eq("is_read", false);

        if (error) {

            console.error(
                "BN: errore aggiornamento notifica:",
                error
            );

            return;
        }

        await loadNotifications();
    }

    // --------------------------------------------------
    // APERTURA E CHIUSURA MENU
    // --------------------------------------------------

    button.addEventListener("click", event => {

        event.stopPropagation();

        dropdown.hidden = !dropdown.hidden;

        button.setAttribute(
            "aria-expanded",
            String(!dropdown.hidden)
        );
    });

    document.addEventListener("click", event => {

        if (!container.contains(event.target)) {

            dropdown.hidden = true;

            button.setAttribute("aria-expanded", "false");
        }
    });

    // --------------------------------------------------
    // CLIC SU UNA NOTIFICA
    // --------------------------------------------------

    list.addEventListener("click", async event => {

        const item = event.target.closest(".notification-item");

        if (!item) return;

        await markAsRead(item.dataset.notificationId);
    });

    // --------------------------------------------------
    // SUPABASE REALTIME
    // --------------------------------------------------

    async function initialize() {

        if (initialized) return;

        initialized = true;

        await loadNotifications();

        supabase
            .channel("bn-internal-notifications")
            .on(
                "postgres_changes",
                {
                    event: "INSERT",
                    schema: "public",
                    table: "internal_notifications"
                },
                async () => {
                    await loadNotifications();
                }
            )
            .on(
                "postgres_changes",
                {
                    event: "UPDATE",
                    schema: "public",
                    table: "internal_notifications"
                },
                async () => {
                    await loadNotifications();
                }
            )
            .subscribe(status => {

                console.log(
                    "BN: stato notifiche Realtime:",
                    status
                );
            });
    }

    return {
        initialize,
        loadNotifications
    };
}
