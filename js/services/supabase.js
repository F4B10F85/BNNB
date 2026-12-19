
/*
    BN - Nail & Beauty
    Supabase connection

    Questo file inizializza il collegamento
    tra il gestionale e il database Supabase.
*/

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// --------------------------------------------------
// CONFIGURAZIONE SUPABASE
// --------------------------------------------------

const SUPABASE_URL = "https://mgjfsiyfcdrwcvncvnyd.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_KW7Aq7yb49jfLH5la2tAiQ_Xgc0WCBq";

// --------------------------------------------------
// CREAZIONE CLIENT SUPABASE
// --------------------------------------------------

export const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

// --------------------------------------------------
// VERIFICA CONNESSIONE
// --------------------------------------------------

export async function testSupabaseConnection() {
    try {
        const { data, error } = await supabase
            .from("roles")
            .select("id, name")
            .limit(5);

        if (error) {
            console.error("Errore Supabase:", error);
            return {
                success: false,
                error
            };
        }

        console.log("Connessione Supabase riuscita!");
        console.log("Ruoli disponibili:", data);

        return {
            success: true,
            data
        };

    } catch (error) {
        console.error("Errore di connessione:", error);

        return {
            success: false,
            error
        };
    }
}

// --------------------------------------------------
// TEST MANUALE DELLA CONNESSIONE
// --------------------------------------------------

window.testSupabaseConnection = testSupabaseConnection;