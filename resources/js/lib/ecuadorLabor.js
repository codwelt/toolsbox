/**
 * Normas laborales de Ecuador, sector privado. ACTUALIZAR CADA AÑO: agrega el salario básico nuevo a basicSalaries.
 *
 * Código del Trabajo: horas (arts. 47, 49 y 55), vacaciones (69, 71 y 74), décimos (95, 111 a 113), desahucio (185), despido (188 y 195.3),
 * fondo de reserva (196 y 201). Décimos: Acuerdo MDT-2019-199. Aportes: tasas del IESS (9,45 % y 11,15 %) más SECAP e IECE (1 %).
 * Salario básico: MDT-2024-300 (2025), MDT-2025-195 (2026) y Decreto 538 de 2026 (2027, falta el acuerdo ministerial).
 */
import { isDate, shiftDate } from './holidays';
import { days360 } from './labor';
import { yearTax } from './ecuadorTax';

export { days360, isDate, shiftDate };
export const basicSalaries = { 2025: 470, 2026: 482, 2027: 500 };
export const ecuadorYears = [2026, 2027];
export const basicSalary = (year) => basicSalaries[year] ?? (year < 2025 ? basicSalaries[2025] : basicSalaries[2027]);
export const rates = { worker: 9.45, employer: 11.15, training: 1, spouse: 3.41, reserve: 8.33 };
/** La ley aprobada el 23 de diciembre de 2026 cobra el aporte sobre los décimos ganados desde esta fecha. Falta la sanción. */
export const BONUS_CONTRIBUTION_FROM = '2027-01-01';

export const cents = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
const max = (...dates) => dates.filter(isDate).sort().at(-1) || '';
const min = (...dates) => dates.filter(isDate).sort()[0] || '';
const lastOfFebruary = (year) => shiftDate(`${year}-03-01`, -1);

/** Periodos de cada décimo. year: año en que se paga. */
export const thirteenthPeriod = (year) => ({ from: `${year - 1}-12-01`, to: `${year}-11-30`, pay: `${year}-12-24` });
export const fourteenthPeriod = (region, year) => (region === 'coast' ? { from: `${year - 1}-03-01`, to: lastOfFebruary(year), pay: `${year}-03-15` } : { from: `${year - 1}-08-01`, to: `${year}-07-31`, pay: `${year}-08-15` });
export const regions = { coast: 'Costa y Galápagos', highlands: 'Sierra y Amazonía' };

/** Parte trabajada de un periodo, en días de año comercial. */
function workedDays(period, start, end) {
    const from = max(period.from, start);
    const to = min(period.to, end) || period.to;
    return { from, to, days: from <= to ? Math.min(360, days360(from, to)) : 0 };
}
/** Aporte personal sobre la parte de un décimo ganada desde 2027, si la ley entra en vigor. */
function bonusContribution(value, { from, to, days }, applies) {
    if (!applies || !days || to < BONUS_CONTRIBUTION_FROM) return 0;
    return cents((value * days360(max(from, BONUS_CONTRIBUTION_FROM), to) * rates.worker) / days / 100);
}

/** monthly: sueldo. extras: promedio mensual de horas extras y comisiones. */
export function thirteenth({ year, start, end, monthly, extras, contribution }) {
    const period = thirteenthPeriod(year);
    const worked = workedDays(period, start, end);
    const average = (monthly || 0) + (extras || 0);
    const earned = cents((average * worked.days) / 30);
    const value = cents(earned / 12);
    const discount = bonusContribution(value, worked, contribution);
    return { period, ...worked, earned, value, discount, net: cents(value - discount), perMonth: cents(average / 12) };
}
/** hours: horas a la semana. La jornada completa es de 40. */
export function fourteenth({ region, year, start, end, hours, contribution }) {
    const period = fourteenthPeriod(region, year);
    const worked = workedDays(period, start, end);
    const share = Math.min(1, (hours ?? 40) / 40);
    const basic = basicSalary(year);
    const value = cents((basic * share * worked.days) / 360);
    const discount = bonusContribution(value, worked, contribution);
    return { period, ...worked, basic, share, value, discount, net: cents(value - discount), perMonth: cents((basic * share) / 12) };
}

// -------------------- Horas --------------------
export const hourTypes = [
    { key: 'day', label: 'Suplementarias, hasta las 12 de la noche', short: 'Suplementarias', factor: 1.5, hint: 'Después de tu jornada, de lunes a viernes: 50 % más.' },
    { key: 'dawn', label: 'Suplementarias, de 12 de la noche a 6 a. m.', short: 'Suplementarias de madrugada', factor: 2, hint: '100 % más.' },
    { key: 'rest', label: 'Extraordinarias, en descanso o feriado', short: 'Extraordinarias', factor: 2, hint: 'Sábado, domingo o feriado: 100 % más.' },
    { key: 'night', label: 'Jornada normal entre 7 p. m. y 6 a. m.', short: 'Recargo nocturno', factor: 0.25, hint: 'Solo suma el 25 %: la hora ya está en tu sueldo.' },
];
export const hourValue = (salary) => (salary || 0) / 240;
export function extraHours(salary, hours) {
    const lines = hourTypes.map((type) => ({ ...type, hours: hours[type.key] || 0, value: cents(hourValue(salary) * type.factor * (hours[type.key] || 0)) }));
    return { hour: hourValue(salary), lines, total: cents(lines.reduce((sum, line) => sum + line.value, 0)) };
}

// -------------------- Fondo de reserva --------------------
/** El derecho empieza al cumplir un año con el mismo empleador. */
export const oneYearAfter = (start) => `${Number(start.slice(0, 4)) + 1}${start.slice(4) === '-02-29' ? '-03-01' : start.slice(4)}`;
export function reserveFund({ start, end, monthly, extras }) {
    const from = oneYearAfter(start);
    const base = (monthly || 0) + (extras || 0);
    const perMonth = cents((base * rates.reserve) / 100);
    const days = from <= end ? days360(from, end) : 0;
    return { from, base, perMonth, days, months: days / 30, total: cents((base * rates.reserve * days) / 3000), yearly: cents(perMonth * 12) };
}

// -------------------- Vacaciones --------------------
/** Días por año de servicio: 15, y uno más por cada año después del quinto, hasta 15 adicionales. */
export const vacationDaysOfYear = (year, basic = 15) => basic + Math.min(15, Math.max(0, year - 5));
export function vacations({ start, end, monthly, extras, taken, age = 'adult' }) {
    const basic = { adult: 15, teen: 18, child: 20 }[age];
    const service = days360(start, end);
    const years = Math.floor(service / 360);
    let earned = 0;
    for (let year = 1; year <= years; year += 1) earned += vacationDaysOfYear(year, basic);
    const current = vacationDaysOfYear(years + 1, basic);
    const partial = (current * (service % 360)) / 360;
    const pending = Math.max(0, earned + partial - (taken || 0));
    const daily = ((monthly || 0) + (extras || 0)) / 30;
    return { service, years, earned, partial, current, total: earned + partial, pending, daily, value: cents(daily * pending) };
}

// -------------------- Liquidación --------------------
export const exitReasons = {
    resign: 'Renuncia con aviso (desahucio)', agreement: 'Mutuo acuerdo', dismissal: 'Despido intempestivo', protected: 'Despido de embarazada o dirigente sindical', constructive: 'Visto bueno a favor del trabajador',
    term: 'Terminó la obra o el plazo', fault: 'Visto bueno a favor del empleador', trial: 'Terminó durante la prueba',
};
const withBonus = ['resign', 'agreement', 'dismissal', 'protected', 'constructive'];
const withCompensation = ['dismissal', 'protected', 'constructive'];

export function severancePay({ start, end, salary, extras, reason, region, salaryDays, vacationTaken, monthlyThirteenth, monthlyFourteenth, monthlyReserve, hours, otherIncome, otherDeductions }) {
    const average = (salary || 0) + (extras || 0);
    const service = days360(start, end);
    const years = service / 360;
    const full = Math.floor(years);
    const year = Number(end.slice(0, 4));
    // Cada décimo se liquida en el periodo que contiene la fecha de salida.
    const thirteenthYear = end >= `${year}-12-01` ? year + 1 : year;
    const cut = region === 'coast' ? `${year}-03-01` : `${year}-08-01`;
    const bonus13 = thirteenth({ year: thirteenthYear, start, end, monthly: salary, extras });
    const bonus14Raw = fourteenth({ region, year: end >= cut ? year + 1 : year, start, end, hours });
    // Se usa el salario básico vigente al salir.
    const bonus14 = { ...bonus14Raw, value: cents((basicSalary(year) * bonus14Raw.share * bonus14Raw.days) / 360) };
    const rest = vacations({ start, end, monthly: salary, extras, taken: vacationTaken });
    const pay = cents(((salary || 0) * (salaryDays || 0)) / 30);
    const reserve = monthlyReserve && years > 1 ? cents((pay * rates.reserve) / 100) : 0;
    const compensationMonths = withCompensation.includes(reason) ? (years <= 3 ? 3 : Math.min(25, Math.ceil(years - 1e-9))) : 0;
    const rows = {
        pay, reserve,
        thirteenth: monthlyThirteenth ? cents((pay || 0) / 12) : bonus13.value,
        fourteenth: monthlyFourteenth ? cents((basicSalary(year) * bonus14.share * (salaryDays || 0)) / 360) : bonus14.value,
        vacation: rest.value,
        bonus: withBonus.includes(reason) ? cents(average * 0.25 * full) : 0,
        compensation: cents(average * compensationMonths),
        special: reason === 'protected' ? cents(average * 12) : 0,
        other: otherIncome || 0,
    };
    const income = cents(Object.values(rows).reduce((sum, value) => sum + value, 0));
    const contribution = cents((pay * rates.worker) / 100);
    return { average, service, years, full, rows, bonus13, bonus14, rest, compensationMonths, income, contribution, total: cents(income - contribution - (otherDeductions || 0)) };
}

// -------------------- Rol de pagos --------------------
export function payRoll({ year, salary, days, extras, commissions, hours, monthlyThirteenth, monthlyFourteenth, overYear, monthlyReserve, spouse, withTax, expenses, dependents, contribution, otherDeductions }) {
    const part = Math.min(30, days ?? 30) / 30;
    const share = Math.min(1, (hours ?? 40) / 40);
    const basic = basicSalary(year);
    const pay = cents((salary || 0) * part);
    const earned = cents(pay + (extras || 0) + (commissions || 0));
    const thirteenthValue = cents(earned / 12);
    const fourteenthValue = cents((basic * share * part) / 12);
    const reserve = overYear ? cents((earned * rates.reserve) / 100) : 0;
    const base = Math.max(earned, cents(basic * share * part));
    // Con la ley de diciembre de 2026, los décimos también aportan.
    const applies = contribution && year >= 2027;
    const paidBonuses = (monthlyThirteenth ? thirteenthValue : 0) + (monthlyFourteenth ? fourteenthValue : 0);
    const bonusBase = applies ? paidBonuses : 0;
    const iess = cents((base * rates.worker) / 100);
    const bonusIess = cents((bonusBase * rates.worker) / 100);
    const spouseValue = spouse ? cents((base * rates.spouse) / 100) : 0;
    const projection = yearTax({ year, kind: 'employee', income: (salary || 0) * 12 + ((extras || 0) + (commissions || 0)) * 12, iessRate: rates.worker, expenses, dependents });
    const tax = withTax ? projection.monthly : 0;
    const income = cents(earned + paidBonuses + (monthlyReserve ? reserve : 0));
    const deductions = cents(iess + bonusIess + spouseValue + tax + (otherDeductions || 0));
    const allBonuses = thirteenthValue + fourteenthValue;
    const employer = {
        iess: cents(((base + (applies ? allBonuses : 0)) * rates.employer) / 100),
        training: cents((base * rates.training) / 100),
        thirteenth: thirteenthValue,
        fourteenth: fourteenthValue,
        reserve,
        vacation: cents(earned / 24),
    };
    return { pay, earned, base, thirteenth: thirteenthValue, fourteenth: fourteenthValue, reserve, iess, bonusIess, spouse: spouseValue, tax, projection, income, deductions, net: cents(income - deductions), employer, cost: cents(earned + Object.values(employer).reduce((sum, value) => sum + value, 0)), low: (salary || 0) < basic * share };
}
