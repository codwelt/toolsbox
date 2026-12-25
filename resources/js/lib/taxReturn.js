/**
 * ¿Debe declarar renta una persona natural residente en Colombia? Estatuto Tributario, arts. 592 a 594-3; plazos: Decreto 2229 de 2023,
 * art. 1.6.1.13.2.15 (días hábiles de agosto, septiembre y octubre; fechas de 2027 calculadas con los festivos y contrastadas con Actualícese y Gerencie).
 * La Ley 2646 de 2026 (art. 54) baja el tope de ingresos a 1.040 UVT y no dice desde qué año gravable:
 * para 2026 se usa el anterior y se avisa. REVISAR cuando la DIAN se pronuncie.
 */
import { namedHolidays, shiftDate } from './holidays';
import { uvt } from './taxValues';

export const taxYears = [2026, 2025];
const LIMITS = { assets: 4500, income: 1400, cards: 1400, purchases: 1400, deposits: 1400 };
export const NEW_INCOME_LIMIT = 1040;
export const limitsFor = (year) => Object.fromEntries(Object.entries(LIMITS).map(([key, units]) => [key, units * uvt[year]]));

/** Fecha límite de 2027 según los dos últimos dígitos del NIT o la cédula, sin dígito de verificación. */
export function dueDate(digits) {
    if (!/^\d{1,2}$/.test(digits)) return '';
    const number = Number(digits) || 100;
    const closed = namedHolidays('co', 2027);
    // El plazo tiene tres tramos y cada mes vuelve a empezar en su primer día hábil.
    const [start, before] = number > 66 ? ['2027-10-01', 66] : number > 26 ? ['2027-09-01', 26] : ['2027-08-10', 0];
    let date = start;
    for (let turn = Math.ceil((number - before) / 2); ; date = shiftDate(date, 1)) {
        const day = new Date(`${date}T12:00:00Z`).getUTCDay();
        if (day === 0 || day === 6 || closed.has(date)) continue;
        if (--turn === 0) return date;
    }
}

/** El tope de ingresos se cumple desde 1.400 UVT; los demás, al pasarlo. */
export function mustFile({ year, vat, ...values }) {
    const limits = limitsFor(year);
    const over = Object.keys(LIMITS).filter((key) => (key === 'income' ? (values[key] || 0) >= limits[key] : (values[key] || 0) > limits[key]));
    return { limits, over, vat: Boolean(vat), must: over.length > 0 || Boolean(vat), near: year === 2026 && !over.includes('income') && (values.income || 0) >= NEW_INCOME_LIMIT * uvt[2026] };
}
