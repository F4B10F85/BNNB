/* ============================================
   BN - NAIL & BEAUTY
   NAVIGAZIONE PRINCIPALE
============================================ */

export function initializeNavigation({
    onCalendarEnter,
    onClientsEnter,
    onServicesEnter,
    onInventoryEnter,
    onSettingsEnter,
    onStatisticsEnter,
    onPurchasesEnter
} = {}) {
    const navigationLinks = document.querySelectorAll(".navigation [data-page]");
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

    const enterCallbacks = {
        calendar: onCalendarEnter,
        clients: onClientsEnter,
        services: onServicesEnter,
        inventory: onInventoryEnter,
        settings: onSettingsEnter,
        statistics: onStatisticsEnter,
        purchases: onPurchasesEnter
    };

    function showPage(pageName) {
        // Una pagina non presente nell'HTML non deve bloccare tutta la navigazione.
        const targetPage = pages[pageName];
        if (!targetPage) {
            console.error(`BN: pagina "${pageName}" non trovata. Controllare l'ID della sezione HTML.`);
            return;
        }

        Object.entries(pages).forEach(([name, page]) => {
            if (page) page.classList.toggle("active", name === pageName);
        });

        navigationLinks.forEach(link => {
            link.classList.toggle("active", link.dataset.page === pageName);
        });

        const callback = enterCallbacks[pageName];
        if (typeof callback === "function") {
            if (pageName === "calendar") requestAnimationFrame(callback);
            else callback();
        }
    }

    navigationLinks.forEach(link => {
        link.addEventListener("click", event => {
            event.preventDefault();
            showPage(link.dataset.page);
        });
    });

    const dashboardCalendarButton = document.getElementById("dashboard-calendar-button");
    if (dashboardCalendarButton) {
        dashboardCalendarButton.addEventListener("click", () => showPage("calendar"));
    }

    return { showPage };
}
