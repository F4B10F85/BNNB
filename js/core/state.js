
export const START_HOUR = 8;
export const END_HOUR = 20;
export const SLOT_HEIGHT = 60;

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
