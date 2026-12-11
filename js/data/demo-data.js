/* ============================================
   BN - NAIL & BEAUTY
   DATI DIMOSTRATIVI DEL CALENDARIO
   In futuro arriveranno da Supabase.
============================================ */

import { getMonday, addDays, dateKey } from "../core/date-utils.js";

export function createDemoAppointments(referenceDate) {
    const monday = getMonday(referenceDate);

    const demoData = [
        [0, "09:00", 90, "Laura B.", "Manicure", "benedetta"],
        [0, "11:00", 90, "Elena R.", "Ricostruzione unghie", "sara"],
        [0, "14:30", 90, "Giulia P.", "Pedicure", "sara"],

        [1, "09:30", 60, "Martina L.", "Ritocco gel", "benedetta"],
        [1, "15:00", 90, "Chiara M.", "Manicure", "sara"],

        [2, "09:00", 90, "Valentina F.", "Ricostruzione unghie", "sara"],
        [2, "11:00", 60, "Alessia T.", "Manicure", "benedetta"],
        [2, "14:30", 60, "Beatrice G.", "Ritocco gel", "benedetta"],

        [3, "09:30", 90, "Francesca D.", "Pedicure", "sara"],
        [3, "15:00", 90, "Martina L.", "Ricostruzione unghie", "benedetta"],

        [4, "09:00", 90, "Sofia A.", "Manicure", "benedetta"],
        [4, "11:00", 60, "Elena R.", "Ritocco gel", "sara"],
        [4, "15:00", 90, "Laura B.", "Manicure", "benedetta"],

        [5, "09:30", 90, "Chiara M.", "Ricostruzione unghie", "sara"],
        [5, "11:30", 60, "Giulia P.", "Pedicure", "benedetta"]
    ];

    return demoData.map((item, index) => {
        const [day, time, duration, customer, service, operator] = item;

        return {
            id: `demo-${index + 1}`,
            date: dateKey(addDays(monday, day)),
            time,
            duration,
            customer,
            service,
            operator,
            notes: "",
            status: "confirmed"
        };
    });
}
