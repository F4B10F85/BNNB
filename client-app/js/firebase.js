
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.0.0/firebase-app.js";

import {
    getMessaging,
    isSupported,
    onRegistered,
    register
} from "https://www.gstatic.com/firebasejs/13.0.0/firebase-messaging.js";

// ======================================================
// CONFIGURAZIONE FIREBASE
// ======================================================

const firebaseConfig = {
    apiKey: "AIzaSyBh8gRMjOca3WihBk4Ij0_UcF3fvsT5Tjw",
    authDomain: "bn-nail-beauty.firebaseapp.com",
    projectId: "bn-nail-beauty",
    storageBucket: "bn-nail-beauty.firebasestorage.app",
    messagingSenderId: "354629742392",
    appId: "1:354629742392:web:21768dc7f6e6594f789bcd"
};

const VAPID_KEY =
    "BOeIydcT5YPYC98k-vfZhuSyPsbwf8Z2jAHS6xrll6Sh23_M4nNoSV_msPyl6syyJE8yWLG1jPw8NaN6ur1AOnU";

// Inizializza Firebase.
const firebaseApp = initializeApp(firebaseConfig);

// Verifica preventivamente il supporto alle notifiche.
const messagingSupport = isSupported();


// ======================================================
// REGISTRAZIONE DISPOSITIVO
// ======================================================

export async function registerPushDevice({ requestPermission = true } = {}) {

    if (
        !("Notification" in window) ||
        !("serviceWorker" in navigator)
    ) {
        throw new Error(
            "Questo dispositivo non supporta le notifiche push."
        );
    }

    // Richiede il consenso alla cliente.
    // La funzione dovrà essere richiamata da un pulsante.
    const permission =
        Notification.permission === "granted"
            ? "granted"
            : requestPermission
                ? await Notification.requestPermission()
                : Notification.permission;

    if (permission !== "granted") {
        return {
            permission,
            installationId: null
        };
    }

    if (!(await messagingSupport)) {
        throw new Error(
            "Firebase Messaging non è supportato da questo browser."
        );
    }

    // Percorso corretto anche su GitHub Pages.
    const serviceWorkerUrl = new URL(
        "../firebase-messaging-sw.js",
        import.meta.url
    );

    const serviceWorkerScope = new URL(
        "../",
        import.meta.url
    ).pathname;

    // Registra il Service Worker.
    const serviceWorkerRegistration =
        await navigator.serviceWorker.register(
            serviceWorkerUrl,
            {
                scope: serviceWorkerScope
            }
        );

    const messaging = getMessaging(firebaseApp);

    // Attende di ricevere l'identificativo Firebase del dispositivo.
    let unsubscribe = () => {};

    const installationIdPromise = new Promise(resolve => {
        unsubscribe = onRegistered(
            messaging,
            installationId => {
                unsubscribe();
                resolve(installationId);
            }
        );
    });

    // Registra il dispositivo su Firebase Cloud Messaging.
    await register(messaging, {
        vapidKey: VAPID_KEY,
        serviceWorkerRegistration
    });

    const installationId = await installationIdPromise;

    return {
        permission,
        installationId
    };
}
