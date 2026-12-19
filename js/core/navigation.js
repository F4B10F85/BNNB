
/*
    ============================================
    BN - NAIL & BEAUTY
    NAVIGAZIONE PRINCIPALE
    ============================================

    La navigazione mostra esclusivamente i moduli
    per i quali l'utente possiede il permesso .view.

    I permessi vengono recuperati da Supabase
    attraverso il modulo permissions.js.
*/

import {
    hasPermission,
    arePermissionsLoaded
} from "./permissions.js";


export function initializeNavigation({

    onCalendarEnter,
    onClientsEnter,
    onServicesEnter,
    onInventoryEnter,
    onSettingsEnter,
    onStatisticsEnter,
    onPurchasesEnter

} = {}) {

    // Collegamenti presenti nella sidebar.
    const navigationLinks = document.querySelectorAll(
        ".navigation [data-page]"
    );

    // Sezioni principali dell'applicazione.
    const pages = {

        dashboard: document.getElementById("dashboard-page"),
        calendar: document.getElementById("calendar-page"),
        clients: document.getElementById("clients-page"),
        services: document.getElementById("services-page"),
        inventory: document.getElementById("inventory-page"),
        purchases: document.getElementById("purchases-page"),
        statistics: document.getElementById("statistics-page"),
        settings: document.getElementById("settings-page")

    };


    // Funzioni da eseguire quando si entra in una sezione.
    const enterCallbacks = {

        calendar: onCalendarEnter,
        clients: onClientsEnter,
        services: onServicesEnter,
        inventory: onInventoryEnter,
        settings: onSettingsEnter,
        statistics: onStatisticsEnter,
        purchases: onPurchasesEnter

    };


    // Verifica il permesso di accesso a una pagina.
    function canAccessPage(pageName) {

        return hasPermission(pageName, "view");

    }


    // Mostra una pagina, solo se l'utente è autorizzato.
    function showPage(pageName) {

        // I permessi devono essere stati caricati.
        if (!arePermissionsLoaded()) {

            console.warn(
                "BN: impossibile cambiare pagina, permessi non ancora caricati."
            );

            return false;

        }


        // Verifica che la pagina esista.
        const targetPage = pages[pageName];

        if (!targetPage) {

            console.error(
                `BN: pagina "${pageName}" non trovata. Controllare l'ID HTML.`
            );

            return false;

        }


        // Verifica l'autorizzazione.
        if (!canAccessPage(pageName)) {

            console.warn(
                `BN: accesso negato alla pagina "${pageName}".`
            );

            return false;

        }


        // Aggiorna la visibilità e lo stato delle pagine.
        Object.entries(pages).forEach(([name, page]) => {

            if (!page) return;

            page.hidden = !canAccessPage(name);

            page.classList.toggle(
                "active",
                name === pageName
            );

        });


        // Aggiorna il collegamento attivo nella sidebar.
        navigationLinks.forEach(link => {

            link.classList.toggle(
                "active",
                link.dataset.page === pageName
            );

        });


        // Esegue l'eventuale funzione collegata alla pagina.
        const callback = enterCallbacks[pageName];

        if (typeof callback === "function") {

            if (pageName === "calendar") {

                requestAnimationFrame(callback);

            } else {

                callback();

            }

        }

        return true;

    }


    // Aggiorna la visibilità delle voci del menu
    // in base ai permessi effettivi dell'utente.
    function updateNavigationVisibility() {

        if (!arePermissionsLoaded()) return;


        // Sidebar.
        navigationLinks.forEach(link => {

            const pageName = link.dataset.page;

            const allowed = canAccessPage(pageName);

            // Nasconde l'intero elemento della lista, se presente.
            const menuItem = link.closest("li") || link;

            menuItem.hidden = !allowed;

        });


        // Pulsante rapido Dashboard -> Calendario.
        const dashboardCalendarButton = document.getElementById(
            "dashboard-calendar-button"
        );

        if (dashboardCalendarButton) {

            dashboardCalendarButton.hidden = !canAccessPage("calendar");

        }


        // Nasconde le pagine non autorizzate.
        Object.entries(pages).forEach(([name, page]) => {

            if (!page) return;

            page.hidden = !canAccessPage(name);

        });


        // Controlla se la pagina attualmente aperta
        // è ancora accessibile.
        const activePage = Object.entries(pages).find(
            ([name, page]) =>
                page && page.classList.contains("active")
        );


        if (
            !activePage ||
            !canAccessPage(activePage[0])
        ) {

            // Cerca la prima pagina accessibile.
            const firstAllowedPage = Object.keys(pages).find(
                name =>
                    pages[name] &&
                    canAccessPage(name)
            );

            if (firstAllowedPage) {

                showPage(firstAllowedPage);

            } else {

                console.warn(
                    "BN: l'utente non possiede permessi per visualizzare alcuna pagina."
                );

            }

        }

    }


    // Collega i click alle voci della sidebar.
    navigationLinks.forEach(link => {

        link.addEventListener("click", event => {

            event.preventDefault();

            showPage(link.dataset.page);

        });

    });


    // Collega il pulsante rapido del calendario.
    const dashboardCalendarButton = document.getElementById(
        "dashboard-calendar-button"
    );

    if (dashboardCalendarButton) {

        dashboardCalendarButton.addEventListener("click", () => {

            showPage("calendar");

        });

    }


    // Quando Supabase ha terminato il caricamento,
    // aggiorna il menu e le pagine.
    window.addEventListener(
        "bn:permissions-loaded",
        updateNavigationVisibility
    );


    // Al logout nasconde tutte le sezioni e le voci di menu.
    window.addEventListener(
        "bn:permissions-cleared",
        () => {

            navigationLinks.forEach(link => {

                const menuItem = link.closest("li") || link;

                menuItem.hidden = true;

                link.classList.remove("active");

            });


            Object.values(pages).forEach(page => {

                if (!page) return;

                page.hidden = true;
                page.classList.remove("active");

            });


            if (dashboardCalendarButton) {

                dashboardCalendarButton.hidden = true;

            }

        }
    );


    // Gestisce anche il caso in cui i permessi
    // siano già stati caricati prima di inizializzare la navigazione.
    if (arePermissionsLoaded()) {

        updateNavigationVisibility();

    }


    return {
        showPage,
        updateNavigationVisibility
    };

}
