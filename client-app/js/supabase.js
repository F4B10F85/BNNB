
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Stesso progetto Supabase utilizzato dal gestionale BN.
const SUPABASE_URL = "https://mgjfsiyfcdrwcvncvnyd.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
    "sb_publishable_KW7Aq7yb49jfLH5la2tAiQ_Xgc0WCBq";

// Client dedicato alle clienti della PWA.
// La chiave storageKey separata evita conflitti con la sessione
// della titolare nel gestionale.
export const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
        auth: {
            storageKey: "bn-client-auth",
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true
        }
    }
);
