/* ============================================
   BN - NAIL & BEAUTY
   IMPOSTAZIONI - CATEGORIE E UNITÀ MAGAZZINO
   Dati dimostrativi in memoria: in futuro saranno
   caricati e salvati su Supabase per singolo centro.
============================================ */

const DEFAULT_CATEGORIES = [
    "Prodotti per unghie",
    "Materiali monouso",
    "Prodotti per manicure e pedicure",
    "Prodotti per pulizia e igiene",
    "Attrezzature",
    "Altro"
];

const DEFAULT_UNITS = [
    "pezzi",
    "confezioni",
    "ml",
    "litri",
    "grammi",
    "chilogrammi"
];

export function initializeSettings() {
    const categories = DEFAULT_CATEGORIES.map((name, index) => ({
        id: `category-${index + 1}`, name, active: true
    }));
    const units = DEFAULT_UNITS.map((name, index) => ({
        id: `unit-${index + 1}`, name, active: true
    }));

    let editing = null;
    let onChange = () => {};

    const $ = id => document.getElementById(id);
    const modal = $("settings-option-modal");
    const form = $("settings-option-form");

    function escapeHtml(value = "") {
        return String(value).replace(/[&<>"']/g, char => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        })[char]);
    }

    function getCollection(type) {
        return type === "category" ? categories : units;
    }

    function getLabel(type) {
        return type === "category" ? "categoria" : "unità di misura";
    }

    function renderCollection(type) {
        const collection = getCollection(type);
        const container = $(type === "category" ? "settings-categories-list" : "settings-units-list");
        const activeCount = collection.filter(item => item.active).length;

        $(type === "category" ? "settings-categories-count" : "settings-units-count").textContent =
            `${activeCount} ${activeCount === 1 ? "voce attiva" : "voci attive"}`;

        container.innerHTML = collection.map(item => `
            <article class="settings-option-row">
                <div class="settings-option-info">
                    <strong>${escapeHtml(item.name)}</strong>
                    ${item.active
                        ? '<span class="settings-status active">Attiva</span>'
                        : '<span class="settings-status inactive">Disattivata</span>'}
                </div>
                <div class="settings-option-actions">
                    <button type="button" class="settings-icon-button" data-settings-action="edit"
                        data-type="${type}" data-id="${item.id}" aria-label="Modifica ${escapeHtml(item.name)}" title="Modifica">✎</button>
                    <button type="button" class="settings-text-button" data-settings-action="toggle"
                        data-type="${type}" data-id="${item.id}">
                        ${item.active ? "Disattiva" : "Riattiva"}
                    </button>
                </div>
            </article>
        `).join("");

        // I pulsanti vengono ricreati a ogni rendering: associamo gli eventi
        // direttamente ai nuovi elementi, evitando problemi di delega del click.
        
        container.querySelectorAll("button[data-settings-action]").forEach(button => {
            button.addEventListener("click", () => {

                // Legge correttamente gli attributi data-* del pulsante.
                const optionType = button.dataset.type;
                const id = button.dataset.id;
                const action = button.dataset.settingsAction;

                const item = getCollection(optionType).find(entry => entry.id === id);

                if (!item) return;

                // Modifica della categoria o dell'unità.
                if (action === "edit") {
                    openOption(optionType, item);
                    return;
                }

                // Attivazione o disattivazione.
                if (action === "toggle") {
                    item.active = !item.active;

                    notifyChange({
                        type: optionType,
                        action: item.active ? "activate" : "deactivate",
                        name: item.name
                    });

                    render();
                }
            });
        });

    }

    function render() {
        renderCollection("category");
        renderCollection("unit");
    }

    function openOption(type, item = null) {
        editing = { type, id: item?.id ?? null };
        $("settings-option-modal-title").textContent =
            item ? `Modifica ${getLabel(type)}` : `Nuova ${getLabel(type)}`;
        $("settings-option-name-label").textContent =
            type === "category" ? "Nome categoria" : "Nome unità di misura";
        $("settings-option-name").value = item?.name ?? "";
        $("settings-option-help").textContent = type === "category"
            ? "Esempio: Estetica, Massaggi, Prodotti viso."
            : "Inserisci il nome o il simbolo da visualizzare, ad esempio kWh, ml, pezzi.";
        modal.classList.add("active");
        modal.setAttribute("aria-hidden", "false");
        $("settings-option-name").focus();
    }

    function closeModal() {
        if (modal.contains(document.activeElement)) {
            document.activeElement.blur();
        }
        modal.classList.remove("active");
        modal.setAttribute("aria-hidden", "true");
        editing = null;
    }

    function notifyChange(change) {
        onChange(change);
    }

    form.addEventListener("submit", event => {
        event.preventDefault();
        if (!editing) return;

        const name = $("settings-option-name").value.trim();
        if (!name) return;

        const collection = getCollection(editing.type);
        const duplicate = collection.find(item =>
            item.id !== editing.id && item.name.toLocaleLowerCase("it") === name.toLocaleLowerCase("it")
        );

        if (duplicate) {
            alert(`Esiste già ${getLabel(editing.type)} con questo nome.`);
            return;
        }

        if (editing.id) {
            const item = collection.find(entry => entry.id === editing.id);
            if (!item) return;
            const oldName = item.name;
            item.name = name;
            notifyChange({ type: editing.type, action: "rename", oldName, newName: name });
        } else {
            collection.push({
                id: `${editing.type}-${crypto.randomUUID()}`,
                name,
                active: true
            });
            notifyChange({ type: editing.type, action: "create", newName: name });
        }

        closeModal();
        render();
    });

    document.querySelectorAll("[data-settings-add]").forEach(button => {
        button.addEventListener("click", () => openOption(button.dataset.settingsAdd));
    });

    $("settings-option-cancel").addEventListener("click", closeModal);
    $("settings-option-close").addEventListener("click", closeModal);
    modal.addEventListener("click", event => {
        if (event.target === modal) closeModal();
    });

    render();

    return {
        getCategories({ includeInactive = false } = {}) {
            return categories.filter(item => includeInactive || item.active).map(item => item.name);
        },
        getUnits({ includeInactive = false } = {}) {
            return units.filter(item => includeInactive || item.active).map(item => item.name);
        },
        setOnChange(callback) {
            onChange = typeof callback === "function" ? callback : () => {};
        },
        render
    };
}
