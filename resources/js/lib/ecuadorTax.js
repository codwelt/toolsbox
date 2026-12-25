/**
 * Impuesto a la renta de personas naturales en Ecuador. ACTUALIZAR CADA AÑO.
 *
 * Tablas: resoluciones NAC-DGERCGC25-00000043 (2026) y NAC-DGERCGC26-00000045 (2027).
 * Rebaja por gastos personales: LRTI, artículo de la rebaja por gastos personales: 18 % de lo gastado, con tope en canastas familiares.
 * Retención del empleador: Reglamento de la LRTI, art. 104: se reparte en 11 meses, de febrero a diciembre.
 */
export const incomeTables = {
    // [desde, impuesto sobre la fracción básica, tarifa del excedente]
    2026: [[0, 0, 0], [12208, 0, 0.05], [15549, 167, 0.1], [20188, 631, 0.12], [26700, 1412, 0.15], [35136, 2678, 0.2], [46575, 4965, 0.25], [62005, 8823, 0.3], [82679, 15025, 0.35], [109956, 24572, 0.37]],
    2027: [[0, 0, 0], [12452, 0, 0.05], [15860, 170, 0.1], [20592, 644, 0.12], [27234, 1441, 0.15], [35839, 2731, 0.2], [47507, 5065, 0.25], [63246, 9000, 0.3], [84334, 15326, 0.35], [112157, 25064, 0.37]],
};
export const incomeYears = Object.keys(incomeTables).map(Number);
/** Canasta familiar de enero de cada año. La de 2027 sale en febrero: mientras tanto se usa la última publicada (noviembre de 2026). */
export const baskets = { 2026: 821.8, 2027: 838.28 };
export const draftBasket = [2027];
const BASKETS_BY_DEPENDENTS = [7, 9, 11, 14, 17, 20];
export const basketCount = (dependents, special) => (special ? 100 : BASKETS_BY_DEPENDENTS[Math.min(5, dependents || 0)]);
const disabilityShare = { none: 0, 30: 0.6, 50: 0.7, 75: 0.8, 85: 1 };

export function incomeTax(base, year) {
    const row = [...incomeTables[year]].reverse().find(([from]) => base >= from);
    return { tax: row[1] + (base - row[0]) * row[2], rate: row[2], from: row[0], fixed: row[1] };
}

const cents = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

/**
 * kind: employee (resta el aporte personal al IESS) o own (resta costos y gastos del negocio).
 * income: lo del año, sin décimos ni fondos de reserva. startMonth: mes en que empezó a trabajar (1 a 12).
 */
export function yearTax({ year, kind, income, iessRate, costs, dependents, special, expenses, basket, senior, disability, withheld, startMonth = 1 }) {
    const gross = income || 0;
    const iess = kind === 'employee' ? cents((gross * iessRate) / 100) : 0;
    const spent = kind === 'employee' ? 0 : costs || 0;
    const free = incomeTables[year][1][0];
    // Tercera edad: una fracción básica. Discapacidad: hasta dos, según el grado. No se suman: se usa la mayor.
    const exempt = Math.max(senior ? free : 0, free * 2 * (disabilityShare[disability] || 0));
    const base = Math.max(0, cents(gross - iess - spent - exempt));
    const { tax, rate, from, fixed } = incomeTax(base, year);
    const count = basketCount(dependents, special);
    const limit = cents((basket || baskets[year]) * count);
    const rebate = Math.min(cents(tax), cents(Math.min(expenses || 0, limit) * 0.18));
    const due = cents(cents(tax) - rebate);
    const months = startMonth <= 1 ? 11 : 13 - startMonth;
    return { gross, iess, spent, exempt: Math.min(exempt, gross), base, tax: cents(tax), rate, from, fixed, count, limit, maxRebate: cents(limit * 0.18), rebate, due, months, monthly: cents(due / months), balance: cents(due - (withheld || 0)) };
}
