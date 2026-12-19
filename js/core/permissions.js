
/*
    BN - NAIL & BEAUTY
    GESTIONE PERMESSI

    Recupera le autorizzazioni dell'utente da Supabase
    e le rende disponibili agli altri moduli.
*/

import { supabase } from "../services/supabase.js";

// Insieme dei permessi dell'utente attualmente autenticato.
let userPermissions = new Set();

// Indica se il caricamento dei permessi è terminato.
let permissionsLoaded = false;


// Notifica agli altri moduli che i permessi sono cambiati.
function dispatchPermissionEvent(eventName) {
    if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(eventName));
    }
}


// Recupera i permessi dell'utente da Supabase.
export async function loadPermissions() {

    permissionsLoaded = false;
    userPermissions.clear();

    const { data, error } = await supabase.rpc("get_my_permissions");

    if (error) {
        console.error("Errore caricamento permessi:", error);

        return {
            success: false,
            message: "Impossibile recuperare le autorizzazioni."
        };
    }

    // Inserisce i permessi ricevuti in memoria.
    (data || []).forEach(permission => {

        const permissionKey = `${permission.module}.${permission.action}`;

        userPermissions.add(permissionKey);

    });

    permissionsLoaded = true;

    console.log(`BN: caricati ${userPermissions.size} permessi.`);

    // Avvisa la navigazione che può aggiornare il menu.
    dispatchPermissionEvent("bn:permissions-loaded");

    return {
        success: true,
        count: userPermissions.size
    };
}


// Verifica se l'utente possiede uno specifico permesso.
export function hasPermission(module, action) {

    const permissionKey = `${module}.${action}`;

    return userPermissions.has(permissionKey);

}


// Verifica se il caricamento dei permessi è terminato.
export function arePermissionsLoaded() {

    return permissionsLoaded;

}


// Verifica se l'utente può visualizzare un modulo.
export function hasModulePermission(module) {

    return hasPermission(module, "view");

}


// Restituisce tutti i permessi dell'utente.
export function getUserPermissions() {

    return Array.from(userPermissions);

}


// Cancella tutti i permessi al logout.
export function clearPermissions() {

    userPermissions.clear();

    permissionsLoaded = false;

    console.log("BN: permessi utente cancellati.");

    // Avvisa la navigazione che l'utente non è più autorizzato.
    dispatchPermissionEvent("bn:permissions-cleared");

}
