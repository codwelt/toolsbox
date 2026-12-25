/** Datos que la persona decide recordar en este navegador. Nunca salen de su equipo. */
const PREFIX = 'toolsbox.';

export function readSaved(key) {
    try {
        return JSON.parse(localStorage.getItem(PREFIX + key));
    } catch {
        return null;
    }
}

export function writeSaved(key, value) {
    try {
        if (value === null) localStorage.removeItem(PREFIX + key);
        else localStorage.setItem(PREFIX + key, JSON.stringify(value));
        return true;
    } catch {
        return false; // Sin espacio o con el almacenamiento bloqueado.
    }
}

/** Copia sobre target solo las claves que ya existen y conservan su tipo. */
export function mergeKnown(target, source) {
    if (!source || typeof source !== 'object') return;
    for (const key of Object.keys(target)) {
        if (!(key in source)) continue;
        const [current, next] = [target[key], source[key]];
        if (Array.isArray(current)) {
            if (Array.isArray(next)) target[key] = next;
        } else if (current && typeof current === 'object') mergeKnown(current, next);
        else if (next === null || current === null || typeof next === typeof current) target[key] = next;
    }
}

export const isoDate = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export function addDays(iso, days) {
    const [year, month, day] = iso.split('-').map(Number);
    return isoDate(new Date(year, month - 1, day + days));
}

export const isDateText = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '');

export function longDate(iso) {
    if (!isDateText(iso)) return '';
    const [year, month, day] = iso.split('-').map(Number);
    return new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(year, month - 1, day));
}

let lastId = 0;
export const newId = () => `${Date.now().toString(36)}${(lastId++).toString(36)}`;

export const safeHex = (value, fallback = '#0a6b75') => (/^#[0-9a-f]{6}$/i.test(value) ? value : fallback);

/** Solo http y https; añade https:// si falta. Vacío si no es una dirección web. */
export function webUrl(value) {
    const text = String(value || '').trim();
    if (!text || /\s/.test(text)) return '';
    try {
        const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) && !/^[\w.-]+:\d/.test(text) ? text : `https://${text}`);
        return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url.href : '';
    } catch {
        return '';
    }
}
