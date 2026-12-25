/**
 * Retención en la fuente en Colombia. ACTUALIZAR CADA AÑO junto con taxValues.js y labor.js.
 *
 * Salarios (procedimiento 1): Estatuto Tributario, arts. 206, 336, 383, 387 y 388. Tabla y topes de 2027: Ley 2646 de 2026, arts. 47, 51 y 53.
 * Los topes anuales (renta exenta y límite global) se dividen en 12: es la práctica habitual, no una regla escrita.
 * La deducción adicional por dependientes del art. 336 no entra en la retención mensual (Concepto DIAN 3966 de 2023).
 *
 * Otros pagos: Decreto 1625 de 2016 con los cambios del Decreto 572 de 2025, que volvió a aplicarse el 1 de julio de 2026.
 */
import { payroll, yearValues } from './labor';
import { uvt } from './taxValues';

// [desde (UVT), tarifa, UVT que se suman]
const TABLES = {
    2026: [[2300, 0.39, 770], [945, 0.37, 268], [640, 0.35, 162], [360, 0.33, 69], [150, 0.28, 10], [95, 0.19, 0]],
    2027: [[2300, 0.39, 772], [945, 0.37, 271], [640, 0.35, 164], [360, 0.33, 72], [150, 0.28, 13], [95, 0.19, 3], [65, 0.09, 0]],
};
const CAPS = { 2026: { exempt: 790, all: 1340 }, 2027: { exempt: 630, all: 1180 } };
const DEDUCTIONS = { dependents: 32, interest: 100, medical: 16 }; // UVT al mes
export const withholdingYears = Object.keys(TABLES).map(Number);

/** Tabla legible: [[desde, hasta, tarifa, UVT que se suman]]. */
export const tableRows = (year) => [...TABLES[year]].reverse().map(([from, rate, plus], index, list) => [from, list[index + 1]?.[0] ?? null, rate, plus]);

/** Retención sin redondear para una base gravable en pesos. */
export function byTable(base, year) {
    const units = base / uvt[year];
    const step = TABLES[year].find(([from]) => units > from);
    return step ? { value: ((units - step[0]) * step[1] + step[2]) * uvt[year], rate: step[1], units } : { value: 0, rate: 0, units };
}

/** extra: bonos, comisiones y horas extras del mes. voluntary: aportes voluntarios a pensión y AFC. */
export function salaryWithholding({ year, april, salary, integral, extra, dependents, interest, medical, voluntary }) {
    const unit = uvt[year];
    const caps = CAPS[year];
    const income = (salary || 0) + (extra || 0);
    const paid = payroll({ year, april, salary, integral, days: 30, extras: 0, commissions: extra, nonSalary: 0, transport: false, risk: 1, exempt: true });
    const contributions = paid.health + paid.pension + paid.solidarity;
    const net = Math.max(0, income - contributions);
    const items = {
        dependents: dependents ? Math.min(income * 0.1, DEDUCTIONS.dependents * unit) : 0,
        interest: Math.min(interest || 0, DEDUCTIONS.interest * unit),
        medical: Math.min(medical || 0, DEDUCTIONS.medical * unit),
        voluntary: Math.min(voluntary || 0, income * 0.3, (3800 / 12) * unit),
    };
    const before = Object.values(items).reduce((sum, value) => sum + value, 0);
    const exempt = Math.min(Math.max(0, net - before) * 0.25, (caps.exempt / 12) * unit);
    const limit = Math.min(net * 0.4, (caps.all / 12) * unit);
    const benefits = Math.min(before + exempt, limit);
    const base = net - benefits;
    const { value, rate, units } = byTable(base, year);
    return { income, paid, contributions, net, items, exempt, benefits, limited: before + exempt > limit + 1, base, units, rate, exact: value, value: Math.round(value / 1000) * 1000, wages: income / yearValues(year).wage };
}

// -------------------- Compras, servicios y otros pagos --------------------
/**
 * min: base mínima en UVT. rates: [empresa o declarante, no declarante]. aiu: se calcula sobre administración, imprevistos y utilidad.
 * over: el pago debe superar la base (en los demás, basta con igualarla). service: base de ReteIVA de 2 UVT.
 */
export const concepts = [
    { key: 'goods', label: 'Compras en general', min: 10, rates: [2.5, 3.5] },
    { key: 'services', label: 'Servicios en general', min: 2, rates: [4, 6], service: true },
    { key: 'fees', label: 'Honorarios y comisiones', min: 0, rates: [11, 10], service: true, fees: true },
    { key: 'software', label: 'Software, páginas web y licencias', min: 0, rates: [3.5, 10], service: true },
    { key: 'rent', label: 'Arriendo de inmuebles', min: 10, rates: [3.5, 3.5], service: true },
    { key: 'equipment', label: 'Alquiler de equipos y otros bienes muebles', min: 0, rates: [4, 4], service: true },
    { key: 'food', label: 'Hoteles y restaurantes', min: 2, rates: [3.5, 3.5], service: true },
    { key: 'freight', label: 'Transporte de carga', min: 2, rates: [1, 1], service: true },
    { key: 'passengers', label: 'Transporte terrestre de pasajeros', min: 10, rates: [3.5, 3.5], service: true },
    { key: 'cleaning', label: 'Vigilancia y aseo', min: 2, rates: [2, 2], aiu: true, service: true },
    { key: 'temporary', label: 'Servicios temporales de empleo', min: 2, rates: [1, 1], aiu: true, service: true },
    { key: 'building', label: 'Contratos de construcción', min: 10, rates: [2, 2], service: true },
    { key: 'farm', label: 'Productos agrícolas o pecuarios sin procesar', min: 70, over: true, rates: [1.5, 1.5] },
    { key: 'coffee', label: 'Café pergamino o cereza', min: 70, over: true, rates: [0.5, 0.5] },
    { key: 'fuel', label: 'Combustibles', min: 0, rates: [0.1, 0.1] },
    { key: 'other', label: 'Otros ingresos', min: 10, rates: [2.5, 3.5] },
];
export const getConcept = (key) => concepts.find((item) => item.key === key) || concepts[0];

/**
 * who: company, filer (persona que declara renta) o other (persona que no declara).
 * high: los pagos del año a esa persona superan 3.300 UVT. self: autorretenedor o régimen SIMPLE, no se le retiene renta.
 */
export function conceptRate(concept, { who, high }) {
    if (concept.fees) return who === 'company' || high ? 11 : 10;
    if (concept.key === 'services' && who === 'other' && high) return 4;
    if (concept.key === 'software' && who === 'other') return high ? 11 : 10;
    return concept.rates[who === 'other' ? 1 : 0];
}
export function supplierWithholding({ year, concept: key, who, high, self, value, aiu, vat, withVat, ica }) {
    const concept = getConcept(key);
    const unit = uvt[year];
    const amount = value || 0;
    const base = concept.aiu ? aiu || 0 : amount;
    const minimum = concept.min * unit;
    const reaches = concept.over ? base > minimum : base >= minimum;
    const rate = conceptRate(concept, { who, high });
    const tax = (amount * (vat || 0)) / 100;
    const vatMinimum = (concept.service ? 2 : 10) * unit;
    const income = !self && reaches ? Math.round((base * rate) / 100) : 0;
    const vatHeld = withVat && tax && amount >= vatMinimum ? Math.round(tax * 0.15) : 0;
    const icaHeld = ica ? Math.round((amount * ica) / 1000) : 0;
    return { concept, base, minimum, reaches, rate, tax: Math.round(tax), income, vatHeld, vatMinimum, icaHeld, held: income + vatHeld + icaHeld, net: Math.round(amount + tax) - income - vatHeld - icaHeld };
}
