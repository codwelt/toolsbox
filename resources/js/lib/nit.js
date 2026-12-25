/** Dígito de verificación del NIT: cada cifra, de derecha a izquierda, por su peso; suma en módulo 11. */
const WEIGHTS = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];
export const MAX_DIGITS = WEIGHTS.length;

export function nitSteps(digits) {
    const factors = [...digits].reverse().map((digit, index) => [Number(digit), WEIGHTS[index], Number(digit) * WEIGHTS[index]]);
    const sum = factors.reduce((total, [, , product]) => total + product, 0);
    const rest = sum % 11;
    return { factors: factors.reverse(), sum, rest, digit: rest > 1 ? 11 - rest : rest };
}

export const groupDigits = (digits) => digits.replace(/\B(?=(\d{3})+$)/g, '.');

/** Lee «900.123.456-7», «900123456 7» o «900123456». given es el dígito escrito tras el guion, si lo hay. */
export function parseNit(text) {
    const clean = String(text || '').replace(/^\s*(nit|cc|c\.c\.)[\s.:]*/i, '').trim();
    if (!clean) return null;
    const match = clean.match(/^([\d.,\s]*\d)(?:\s*[-–—]\s*(\d))?$/);
    const digits = match ? match[1].replace(/\D/g, '').replace(/^0+(?=\d)/, '') : '';
    if (!match || digits.length < 3 || digits.length > MAX_DIGITS) return { text: clean, error: 'No parece un NIT o una cédula' };
    const { digit } = nitSteps(digits);
    const given = match[2] === undefined ? null : Number(match[2]);
    return { text: clean, digits, digit, given, ok: given === null ? null : given === digit, full: `${groupDigits(digits)}-${digit}`, plain: `${digits}-${digit}` };
}
