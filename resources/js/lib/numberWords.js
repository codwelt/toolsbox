import { getCurrency } from './money';

const UNITS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const TENS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const HUNDREDS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

function belowThousand(number) {
    if (number === 100) return 'cien';
    const [hundreds, rest] = [Math.floor(number / 100), number % 100];
    const tail = !rest ? '' : rest < 30 ? UNITS[rest] : TENS[Math.floor(rest / 10)] + (rest % 10 ? ` y ${UNITS[rest % 10]}` : '');
    return [HUNDREDS[hundreds], tail].filter(Boolean).join(' ');
}

/** «uno» pierde la o delante de un sustantivo: un peso, veintiún mil. */
export const shorten = (words) => words.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');

function belowMillion(number) {
    const [thousands, rest] = [Math.floor(number / 1000), number % 1000];
    const head = !thousands ? '' : thousands === 1 ? 'mil' : `${shorten(belowThousand(thousands))} mil`;
    return [head, rest ? belowThousand(rest) : ''].filter(Boolean).join(' ');
}

export const MAX_DIGITS = 18;

/** digits: cadena de hasta 18 cifras, para no perder precisión en números grandes. */
export function integerToWords(digits) {
    const clean = String(digits).replace(/^0+(?=\d)/, '');
    if (clean === '0') return 'cero';
    const groups = clean.padStart(MAX_DIGITS, '0').match(/\d{6}/g).map(Number);
    const parts = [];
    [['billón', 'billones'], ['millón', 'millones']].forEach(([one, many], index) => {
        if (groups[index]) parts.push(groups[index] === 1 ? `un ${one}` : `${shorten(belowMillion(groups[index]))} ${many}`);
    });
    if (groups[2]) parts.push(belowMillion(groups[2]));
    return parts.join(' ');
}

/** Separa parte entera y centavos como texto. Devuelve null si no es un número utilizable. */
export function splitAmount(text) {
    const clean = String(text ?? '').replace(/[^\d.,]/g, '');
    if (!/\d/.test(clean)) return null;
    if (/^0*[.,]\d{3,}$/.test(clean)) return { whole: '0', cents: clean.replace(/^0*[.,]/, '').slice(0, 2) };
    const match = clean.match(/^(.*)([.,])(\d{0,2})$/);
    // Un punto o coma final con una o dos cifras son decimales; con tres, miles.
    const hasDecimals = match && match[3] !== '' && (match[1].split(match[2]).length === 1 || match[1].includes(match[2] === '.' ? ',' : '.') || match[1] === '');
    const whole = (hasDecimals ? match[1] : clean).replace(/\D/g, '').replace(/^0+(?=\d)/, '') || '0';
    return { whole, cents: hasDecimals ? match[3].padEnd(2, '0') : '00' };
}

const styles = {
    lower: (text) => text,
    upper: (text) => text.toLocaleUpperCase('es'),
    title: (text) => text.charAt(0).toLocaleUpperCase('es') + text.slice(1),
};

/**
 * cents: 'auto' (con 50 centavos, solo si hay), 'fraction' (50/100) o 'none'.
 * full añade la nacionalidad (pesos colombianos); suffix, un final como M/CTE o M.N.
 */
export function amountInWords({ whole, cents = '00' }, code, { style = 'upper', cents: mode = 'auto', full = false, suffix = '' } = {}) {
    if (whole.length > MAX_DIGITS) return '';
    let text = integerToWords(whole);
    if (code) {
        const currency = getCurrency(code);
        const one = whole === '1';
        const words = [currency.words[one ? 0 : 1]];
        if (full && currency.full) words.push(one ? currency.full : currency.full + (/[aeiouo]$/.test(currency.full) ? 's' : 'es'));
        // Un millón DE pesos, pero un millón cien pesos.
        text = `${shorten(text)}${/(ón|ones)$/.test(text) ? ' de' : ''} ${words.join(' ')}`;
        if (mode === 'fraction') text += ` ${cents}/100`;
        else if (mode === 'auto' && Number(cents)) text += ` con ${shorten(integerToWords(cents))} ${Number(cents) === 1 ? 'centavo' : 'centavos'}`;
    } else if (Number(cents)) {
        text += ` coma ${cents.startsWith('0') ? 'cero ' : ''}${integerToWords(cents)}`;
    }
    return [styles[style](text), suffix].filter(Boolean).join(' ');
}

/** Monto ya calculado (número de JavaScript) para cuentas, recibos y cotizaciones. */
export function moneyInWords(value, code, options) {
    const { decimals } = getCurrency(code);
    const [whole, cents = '00'] = Math.abs(value).toFixed(decimals || 0).split('.');
    return amountInWords({ whole, cents: cents.padEnd(2, '0') }, code, options);
}
