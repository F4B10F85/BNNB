/* ============================================
   BN - NAIL & BEAUTY
   NAVIGAZIONE PRINCIPALE
============================================ */

export function initializeNavigation({ onCalendarEnter, onClientsEnter, onServicesEnter, onInventoryEnter, onSettingsEnter, onStatisticsEnter } = {}) {
    const navigationLinks = document.querySelectorAll(".navigation [data-page]");
    const dashboardPage = document.getElementById("dashboard-page");
    const calendarPage = document.getElementById("calendar-page");
    const clientsPage = document.getElementById("clients-page");
    const servicesPage = document.getElementById("services-page");
    const inventoryPage = document.getElementById("inventory-page");
    const settingsPage = document.getElementById("settings-page");
    const statisticsPage = document.getElementById("statistics-page");
    const dashboardCalendarButton = document.getElementById("dashboard-calendar-button");

    function showPage(pageName) {
        dashboardPage.classList.toggle("active", pageName === "dashboard");
        calendarPage.classList.toggle("active", pageName === "calendar");
        clientsPage.classList.toggle("active", pageName === "clients");
        servicesPage.classList.toggle("active", pageName === "services");
        inventoryPage.classList.toggle("active", pageName === "inventory");
        settingsPage.classList.toggle("active", pageName === "settings");
        statisticsPage.classList.toggle("active", pageName === "statistics");

        navigationLinks.forEach(link => {
            link.classList.toggle("active", link.dataset.page === pageName);
        });

        if (pageName === "calendar" && typeof onCalendarEnter === "function") {
            requestAnimationFrame(() => onCalendarEnter());
        }

        if (pageName === "clients" && typeof onClientsEnter === "function") {
            onClientsEnter();
        }

        if (pageName === "services" && typeof onServicesEnter === "function") {
            onServicesEnter();
        }

        if (pageName === "inventory" && typeof onInventoryEnter === "function") {
            onInventoryEnter();
        }

        if (pageName === "settings" && typeof onSettingsEnter === "function") {
            onSettingsEnter();
        }

        if (pageName === "statistics" && typeof onStatisticsEnter === "function") {
            onStatisticsEnter();
        }
    }

    navigationLinks.forEach(link => {
        link.addEventListener("click", event => {
            event.preventDefault();
            showPage(link.dataset.page);
        });
    });

    if (dashboardCalendarButton) {
        dashboardCalendarButton.addEventListener("click", () => showPage("calendar"));
    }

    return { showPage };
}
