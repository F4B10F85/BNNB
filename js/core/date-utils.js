/* ============================================
   BN - NAIL & BEAUTY
   FUNZIONI CONDIVISE PER LE DATE
============================================ */

export function getMonday(date) {
    const result = new Date(date);
    const day = result.getDay();

    result.setDate(result.getDate() - (day === 0 ? 6 : day - 1));
    result.setHours(0, 0, 0, 0);

    return result;
}

export function addDays(date, amount) {
    const result = new Date(date);
    result.setDate(result.getDate() + amount);
    return result;
}

export function dateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

export const italianDate = new Intl.DateTimeFormat("it-IT", {
    day: "numeric",
    month: "long",
    year: "numeric"
});

export const italianMonth = new Intl.DateTimeFormat("it-IT", {
    month: "long",
    year: "numeric"
});

export const italianWeekday = new Intl.DateTimeFormat("it-IT", {
    weekday: "long"
});
