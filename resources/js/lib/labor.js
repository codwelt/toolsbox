/**
 * Normas laborales de Colombia. ACTUALIZAR CADA AÑO: agrega el año nuevo a laborYears cuando salgan los decretos.
 *
 * Salario mínimo y auxilio: Decretos 1469 y 1470 de 2025 y 159 de 2026 (año 2026); 1985 y 1986 de 2026 (año 2027).
 * Jornada: Ley 2101 de 2021. Noche y descanso: Ley 2466 de 2025, arts. 10 y 14. Indemnización: CST, art. 64.
 * Solidaridad pensional: Ley 797 de 2003, art. 7. Pagos no salariales: Ley 1393 de 2010, art. 30.
 */
export const laborYears = {
    2025: { wage: 1423500, transport: 200000 },
    2026: { wage: 1750905, transport: 249095 },
    2027: { wage: 1927746, transport: 294254 },
};
export const yearList = Object.keys(laborYears).map(Number);
export const yearValues = (year) => laborYears[year] || null;

/** Último tramo cuya fecha de inicio ya pasó. */
const since = (steps, date) => steps.reduce((value, [start, next]) => (date >= start ? next : value), steps[0][1]);
export const weeklyHours = (date) => since([['', 48], ['2023-07-15', 47], ['2024-07-15', 46], ['2025-07-15', 44], ['2026-07-15', 42]], date);
export const restRate = (date) => since([['', 0.75], ['2025-07-01', 0.8], ['2026-07-01', 0.9], ['2027-07-01', 1]], date);
export const nightStart = (date) => since([['', 21], ['2025-12-25', 19]], date);
export const monthlyHours = (date) => weeklyHours(date) * 5; // semana de 6 días y mes de 30

export const riskRates = { 1: 0.00522, 2: 0.01044, 3: 0.02436, 4: 0.0435, 5: 0.0696 };

// -------------------- Fechas --------------------
const parse = (iso) => iso.split('-').map(Number);
const utc = (iso) => new Date(`${iso}T00:00:00Z`);
const iso = (date) => date.toISOString().slice(0, 10);
export const shiftDate = (value, days) => iso(new Date(utc(value).getTime() + days * 86400000));
export const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(utc(value).getTime());

/** Días entre dos fechas con meses de 30, contando ambas. El último día de febrero vale como 30. */
export function days360(from, to) {
    if (!isDate(from) || !isDate(to) || from > to) return 0;
    const [y1, m1, d1] = parse(from);
    const [y2, m2, d2] = parse(to);
    const lastDay = new Date(Date.UTC(y2, m2, 0)).getUTCDate() === d2;
    return Math.max(1, (y2 - y1) * 360 + (m2 - m1) * 30 + (lastDay ? 30 : d2) - Math.min(d1, 30) + 1);
}

function easter(year) {
    const a = year % 19, b = Math.floor(year / 100), c = year % 100;
    const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const value = h + l - 7 * m + 114;
    return `${year}-${String(Math.floor(value / 31)).padStart(2, '0')}-${String((value % 31) + 1).padStart(2, '0')}`;
}

const cache = {};
export function holidays(year) {
    if (cache[year]) return cache[year];
    const monday = (date) => shiftDate(date, (8 - utc(date).getUTCDay()) % 7);
    const sunday = easter(year);
    return (cache[year] = new Set([
        ...['01-01', '05-01', '07-20', '08-07', '12-08', '12-25'].map((day) => `${year}-${day}`),
        ...['01-06', '03-19', '06-29', '08-15', '10-12', '11-01', '11-11'].map((day) => monday(`${year}-${day}`)),
        ...[-3, -2, 43, 64, 71].map((days) => shiftDate(sunday, days)),
    ]));
}
export const isRestDay = (date) => utc(date).getUTCDay() === 0 || holidays(Number(date.slice(0, 4))).has(date);

// -------------------- Horas extras y recargos --------------------
/** Ocho clases de hora. extra se paga completa; las demás solo suman el recargo, porque el sueldo ya cubre la hora. */
export const hourKinds = [
    { key: 'extraDay', label: 'Extra diurna', extra: true },
    { key: 'extraNight', label: 'Extra nocturna', extra: true, night: true },
    { key: 'night', label: 'Recargo nocturno', night: true },
    { key: 'rest', label: 'Dominical o festiva', rest: true },
    { key: 'restNight', label: 'Dominical o festiva nocturna', rest: true, night: true },
    { key: 'restExtraDay', label: 'Extra diurna dominical o festiva', extra: true, rest: true },
    { key: 'restExtraNight', label: 'Extra nocturna dominical o festiva', extra: true, night: true, rest: true },
];
export function hourFactor(kind, date, compensated = true) {
    const surcharge = (kind.extra ? (kind.night ? 0.75 : 0.25) : kind.night ? 0.35 : 0) + (kind.rest ? restRate(date) : 0);
    return surcharge + (kind.extra || (kind.rest && !compensated) ? 1 : 0);
}

const minutes = (time) => {
    const [hours, rest] = time.split(':').map(Number);
    return hours * 60 + rest;
};

/** Reparte un turno en clases de hora. Si la salida es menor que la entrada, termina al día siguiente. */
export function classifyShift({ date, start, end, pause = 0 }, ordinaryHours) {
    const result = Object.fromEntries([...hourKinds.map((kind) => [kind.key, 0]), ['ordinary', 0]]);
    if (!isDate(date) || !/^\d\d:\d\d/.test(start) || !/^\d\d:\d\d/.test(end)) return null;
    const from = minutes(start);
    const length = (minutes(end) - from + 1440) % 1440;
    const worked = length - Math.min(pause || 0, length);
    const pauseAt = Math.floor(worked / 2); // el descanso se descuenta a mitad del turno
    const next = shiftDate(date, 1);
    for (let index = 0; index < worked; index++) {
        const clock = from + index + (index >= pauseAt ? length - worked : 0);
        const day = clock >= 1440 ? next : date;
        const hour = (clock % 1440) / 60;
        const flags = { extra: index >= Math.round(ordinaryHours * 60), night: hour < 6 || hour >= nightStart(day), rest: isRestDay(day) };
        const kind = hourKinds.find((item) => ['extra', 'night', 'rest'].every((name) => Boolean(item[name]) === flags[name]));
        result[kind?.key || 'ordinary'] += 1 / 60;
    }
    return Object.fromEntries(Object.entries(result).map(([key, value]) => [key, Math.round(value * 100) / 100]));
}

// -------------------- Nómina --------------------
export function solidarityRate(wages) {
    if (wages < 4) return 0;
    return wages < 16 ? 0.01 : wages < 17 ? 0.012 : wages < 18 ? 0.014 : wages < 19 ? 0.016 : wages <= 20 ? 0.018 : 0.02;
}

const peso = Math.round;
export function payroll({ year, salary, integral, days, extras, commissions, nonSalary, transport, risk, exempt, retention, otherDeductions }) {
    const { wage, transport: allowance } = yearValues(year);
    const part = Math.min(30, days ?? 30) / 30;
    const basic = peso((salary || 0) * part);
    const variable = (extras || 0) + (commissions || 0);
    const earned = basic + variable;
    const hasTransport = transport && !integral && (salary || 0) + variable <= wage * 2;
    const allowanceValue = hasTransport ? peso(allowance * part) : 0;
    // Lo no salarial que pase del 40 % del total sí paga aportes.
    const excess = Math.max(0, (nonSalary || 0) - 0.4 * (earned + (nonSalary || 0)));
    const base = part ? peso(Math.min(wage * 25 * part, Math.max(wage * part, (integral ? earned * 0.7 : earned) + excess))) : 0;
    const wages = part ? base / part / wage : 0;
    const health = peso(base * 0.04);
    const pension = peso(base * 0.04);
    const solidarity = peso(base * solidarityRate(wages));
    const deductions = health + pension + solidarity + (retention || 0) + (otherDeductions || 0);
    const free = exempt && !integral && earned / (part || 1) < wage * 10;
    const benefits = integral ? 0 : earned + allowanceValue;
    const severance = peso(benefits / 12);
    const employer = {
        health: free ? 0 : peso(base * 0.085),
        pension: peso(base * 0.12),
        risk: peso(base * riskRates[risk]),
        family: peso(base * 0.04),
        sena: free ? 0 : peso(base * 0.02),
        icbf: free ? 0 : peso(base * 0.03),
        severance,
        interest: peso(severance * 0.12),
        bonus: peso(benefits / 12),
        vacation: peso((basic + (commissions || 0)) / 24),
    };
    const total = earned + allowanceValue + (nonSalary || 0);
    return { basic, variable, allowance: allowanceValue, nonSalary: nonSalary || 0, excess, total, base, wages, health, pension, solidarity, solidarityRate: solidarityRate(wages), deductions, net: total - deductions, employer, free, cost: total + Object.values(employer).reduce((sum, value) => sum + value, 0) };
}

// -------------------- Liquidación --------------------
export const latest = (...dates) => dates.filter(isDate).sort().at(-1) || '';
export const semesterStart = (date) => `${date.slice(0, 4)}-${date.slice(5, 7) > '06' ? '07' : '01'}-01`;

export function settlement({ start, end, salary, integral, commissions, overtime, transport, severanceFrom, bonusFrom, salaryDays, vacationTaken, contract, reason, termEnd, otherIncome, otherDeductions }) {
    const values = yearValues(Number(end.slice(0, 4)));
    const variable = (commissions || 0) + (overtime || 0);
    const average = (salary || 0) + variable;
    const allowance = transport && !integral && average <= values.wage * 2 ? values.transport : 0;
    const base = average + allowance;
    const service = days360(start, end);
    const yearStart = latest(start, `${end.slice(0, 4)}-01-01`);
    const severanceDays = integral ? 0 : days360(latest(severanceFrom, yearStart), end);
    const bonusDays = integral ? 0 : days360(latest(bonusFrom, start, semesterStart(end)), end);
    const vacationDays = Math.max(0, (service * 15) / 360 - (vacationTaken || 0));
    const severance = peso((base * severanceDays) / 360);
    const pendingDays = Math.min(30, salaryDays || 0);
    const pay = peso(((salary || 0) / 30) * pendingDays);

    let compensationDays = 0;
    if (reason === 'unfair') {
        if (contract === 'indefinite') {
            const [first, following] = average < values.wage * 10 ? [30, 20] : [20, 15];
            compensationDays = first + (following * Math.max(0, service - 360)) / 360;
        } else {
            compensationDays = isDate(termEnd) && termEnd > end ? days360(end, termEnd) - 1 : 0;
            if (contract === 'work') compensationDays = Math.max(15, compensationDays);
        }
    }
    const rows = {
        pay, allowance: peso((allowance / 30) * pendingDays), severance,
        interest: peso((severance * severanceDays * 0.12) / 360),
        bonus: peso((base * bonusDays) / 360),
        vacation: peso((((salary || 0) + (commissions || 0)) / 30) * vacationDays),
        compensation: peso((average / 30) * compensationDays),
        other: otherIncome || 0,
    };
    // Aportes solo sobre el sueldo pendiente: las prestaciones y la indemnización no los pagan.
    const contributions = peso(pay * (integral ? 0.7 : 1) * 0.04);
    const income = Object.values(rows).reduce((sum, value) => sum + value, 0);
    const deductions = contributions * 2 + (otherDeductions || 0);
    return { values, average, base, allowanceMonth: allowance, service, severanceDays, bonusDays, vacationDays, pendingDays, compensationDays, rows, contributions, income, deductions, total: income - deductions };
}
