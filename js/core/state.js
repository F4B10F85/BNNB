/* ============================================
   BN - NAIL & BEAUTY
   STATO CONDIVISO DELL'APPLICAZIONE
============================================ */

export const START_HOUR = 9;
export const END_HOUR = 19;
export const SLOT_HEIGHT = 60;

export const operators = {
    benedetta: "Benedetta N.",
    sara: "Sara M."
};

export const state = {
    currentDate: new Date(),
    currentView: "week",
    operatorFilter: "all",
    draggedAppointmentId: null,
    appointments: [],
    clients: [],
    services: [],
    editingClientId: null,
    editingServiceId: null,
    returnToAppointmentAfterClientSave: false
};
