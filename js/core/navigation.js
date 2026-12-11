/* ============================================
   BN - NAIL & BEAUTY
   NAVIGAZIONE PRINCIPALE
============================================ */

export function initializeNavigation({ onCalendarEnter, onClientsEnter } = {}) {
    const navigationLinks = document.querySelectorAll(".navigation [data-page]");
    const dashboardPage = document.getElementById("dashboard-page");
    const calendarPage = document.getElementById("calendar-page");
    const clientsPage = document.getElementById("clients-page");
    const dashboardCalendarButton = document.getElementById("dashboard-calendar-button");

    function showPage(pageName) {
        dashboardPage.classList.toggle("active", pageName === "dashboard");
        calendarPage.classList.toggle("active", pageName === "calendar");
        clientsPage.classList.toggle("active", pageName === "clients");

        navigationLinks.forEach(link => {
            link.classList.toggle("active", link.dataset.page === pageName);
        });

        if (pageName === "calendar" && typeof onCalendarEnter === "function") {
            requestAnimationFrame(() => onCalendarEnter());
        }

        if (pageName === "clients" && typeof onClientsEnter === "function") {
            onClientsEnter();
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
