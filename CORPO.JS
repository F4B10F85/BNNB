"use strict";

/*
|--------------------------------------------------------------------------
| KiTho Manager
|--------------------------------------------------------------------------
| Entry Point dell'applicazione.
|--------------------------------------------------------------------------
*/

document.addEventListener("DOMContentLoaded", initializeApplication);

function initializeApplication() {

    console.clear();

    console.log("Benedetta Nolli started");

    buildApplication();
}

function showDashboard() {

    setNavigationContext("dashboard");

    const workspace = document.getElementById("km-workspace");

    workspace.innerHTML = `

        <div class="km-dashboard">

            <img
                src="assets/images/BN.jpg"
                class="km-dashboard-logo"
                alt="KiTho Business">

        </div>

    `;

}