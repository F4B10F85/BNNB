
// ======================================================
// BN NAIL & BEAUTY - FIREBASE SERVICE WORKER
// Gestione delle notifiche push in background
// ======================================================

// Gestione del clic prima di importare Firebase.
self.addEventListener("notificationclick", event => {
    event.notification.close();

    event.waitUntil(
        clients.matchAll({
            type: "window",
            includeUncontrolled: true
        }).then(windowClients => {
            for (const client of windowClients) {
                if ("focus" in client) {
                    return client.focus();
                }
            }

            return clients.openWindow("/BNNB/");
        })
    );
});

// Firebase SDK compatibile con Service Worker classici.
importScripts(
    "https://www.gstatic.com/firebasejs/13.0.0/firebase-app-compat.js"
);

importScripts(
    "https://www.gstatic.com/firebasejs/13.0.0/firebase-messaging-compat.js"
);

// Configurazione Firebase.
firebase.initializeApp({
    apiKey: "AIzaSyBh8gRMjOca3WihBk4Ij0_UcF3fvsT5Tjw",
    authDomain: "bn-nail-beauty.firebaseapp.com",
    projectId: "bn-nail-beauty",
    storageBucket: "bn-nail-beauty.firebasestorage.app",
    messagingSenderId: "354629742392",
    appId: "1:354629742392:web:21768dc7f6e6594f789bcd"
});

// Inizializza Firebase Cloud Messaging.
const messaging = firebase.messaging();

// Ricezione notifiche quando la PWA è in background.
messaging.onBackgroundMessage(payload => {

    // Le notifiche con payload notification
    // vengono già gestite automaticamente da Firebase.
    if (payload.notification) {
        return;
    }

    // Per i messaggi data-only, creiamo noi la notifica.
    const data = payload.data || {};

    const notificationTitle =
        data.title || "BN Nail & Beauty";

    const notificationOptions = {
        body:
            data.body ||
            "Hai un aggiornamento sui tuoi appuntamenti.",

        icon: "/BNNB/IMAGES/icon-192.png",

        badge: "/BNNB/IMAGES/icon-192.png",

        data: {
            url: "/BNNB/"
        }
    };

    return self.registration.showNotification(
        notificationTitle,
        notificationOptions
    );
});
