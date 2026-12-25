/** Minúsculas y sin tildes, para que las búsquedas encuentren "corazón" y "corazon". */
export function normalizeText(value) {
    return (value || '')
        .toString()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
}
