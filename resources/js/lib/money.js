/** words: [singular, plural] para escribir montos en letras. suffix: abreviatura habitual del país. */
export const currencies = [
    { code: 'COP', label: 'Peso colombiano', symbol: '$', decimals: 0, comma: false, words: ['peso', 'pesos'], full: 'colombiano' },
    { code: 'MXN', label: 'Peso mexicano', symbol: '$', decimals: 2, comma: true, words: ['peso', 'pesos'], full: 'mexicano', suffix: 'M.N.' },
    { code: 'USD', label: 'Dólar estadounidense', symbol: 'US$', decimals: 2, comma: true, words: ['dólar', 'dólares'], full: 'estadounidense' },
    { code: 'EUR', label: 'Euro', symbol: '€', decimals: 2, comma: false, words: ['euro', 'euros'] },
    { code: 'ARS', label: 'Peso argentino', symbol: '$', decimals: 2, comma: false, words: ['peso', 'pesos'], full: 'argentino' },
    { code: 'BOB', label: 'Boliviano', symbol: 'Bs', decimals: 2, comma: false, words: ['boliviano', 'bolivianos'] },
    { code: 'CLP', label: 'Peso chileno', symbol: '$', decimals: 0, comma: false, words: ['peso', 'pesos'], full: 'chileno' },
    { code: 'CRC', label: 'Colón costarricense', symbol: 'CRC', decimals: 2, comma: false, words: ['colón', 'colones'], full: 'costarricense' },
    { code: 'DOP', label: 'Peso dominicano', symbol: 'RD$', decimals: 2, comma: true, words: ['peso', 'pesos'], full: 'dominicano' },
    { code: 'GTQ', label: 'Quetzal', symbol: 'Q', decimals: 2, comma: true, words: ['quetzal', 'quetzales'] },
    { code: 'HNL', label: 'Lempira', symbol: 'L', decimals: 2, comma: true, words: ['lempira', 'lempiras'] },
    { code: 'NIO', label: 'Córdoba', symbol: 'C$', decimals: 2, comma: true, words: ['córdoba', 'córdobas'] },
    { code: 'PEN', label: 'Sol peruano', symbol: 'S/', decimals: 2, comma: true, words: ['sol', 'soles'] },
    { code: 'PYG', label: 'Guaraní', symbol: 'Gs.', decimals: 0, comma: false, words: ['guaraní', 'guaraníes'] },
    { code: 'UYU', label: 'Peso uruguayo', symbol: '$', decimals: 2, comma: false, words: ['peso', 'pesos'], full: 'uruguayo' },
    { code: 'VES', label: 'Bolívar', symbol: 'Bs.', decimals: 2, comma: false, words: ['bolívar', 'bolívares'] },
];

export const getCurrency = (code) => currencies.find((item) => item.code === code) || currencies[0];

export function roundTo(value, decimals) {
    const factor = 10 ** decimals;
    // El margen corrige restos binarios como 1.005 * 100 = 100.49999.
    return (Math.sign(value) * Math.round(Math.abs(value) * factor * (1 + Number.EPSILON * 4))) / factor || 0;
}

export function formatNumber(value, { decimals = 2, fixed = false, comma = false } = {}) {
    if (!Number.isFinite(value)) return '';
    const [integer, fraction = ''] = Math.abs(roundTo(value, decimals)).toFixed(decimals).split('.');
    const digits = fixed ? fraction : fraction.replace(/0+$/, '');
    const grouped = integer.replace(/\B(?=(\d{3})+$)/g, comma ? ',' : '.');
    return `${roundTo(value, decimals) < 0 ? '-' : ''}${grouped}${digits ? (comma ? '.' : ',') + digits : ''}`;
}

export function formatMoney(value, code) {
    const { symbol, decimals, comma } = getCurrency(code);
    if (!Number.isFinite(value)) return '';
    const text = formatNumber(Math.abs(value), { decimals, comma, fixed: true });
    // Espacio de no separación: el símbolo no debe quedar solo al final de una línea.
    return `${roundTo(value, decimals) < 0 ? '-' : ''}${symbol}\u00a0${text}`;
}

export const formatPercent = (value, decimals = 2) => (Number.isFinite(value) ? `${formatNumber(value, { decimals })} %` : '');

/**
 * Entiende 1.500.000, 1,500,000.50 y 1500,5. Un único separador seguido de tres cifras se toma como
 * separador de miles, salvo en porcentajes (decimal = true).
 */
export function parseNumber(text, { decimal = false } = {}) {
    const clean = String(text ?? '').replace(/[^\d.,-]/g, '');
    if (!/\d/.test(clean)) return null;
    const negative = clean.startsWith('-');
    let body = clean.replace(/-/g, '');
    const last = Math.max(body.lastIndexOf('.'), body.lastIndexOf(','));
    if (last >= 0) {
        const separator = body[last];
        const both = body.includes('.') && body.includes(',');
        const times = body.split(separator).length - 1;
        const [whole, rest] = [body.slice(0, last), body.slice(last + 1)];
        const isThousands = both ? times > 1 : times > 1 || (!decimal && rest.length === 3 && /^[1-9]\d{0,2}$/.test(whole));
        body = isThousands ? body.replace(/[.,]/g, '') : `${whole.replace(/[.,]/g, '') || 0}.${rest}`;
    }
    const value = Number(body);
    return Number.isFinite(value) ? (negative ? -value : value) : null;
}
