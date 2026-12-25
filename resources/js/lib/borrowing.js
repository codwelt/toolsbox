/**
 * Capacidad de endeudamiento. Vivienda en Colombia: la primera cuota no pasa del 40 % del ingreso familiar (Decreto 583 de 2025) y el
 * crédito financia hasta el 80 % (VIS) o el 70 % (no VIS) del inmueble (Decreto 1077 de 2015, art. 2.1.11.1).
 */
import { periodRate } from './pricing';

export const FINANCED = { vis: 0.8, novis: 0.7 };
export const HOUSING_SHARE = 40;
/** Tope VIS general en 2027: 135 salarios mínimos; 150 en municipios con tope especial. */
export const visLimits = { 135: 135 * 1927746, 150: 150 * 1927746 };
/** Promedio de mercado, corte del 11 de diciembre de 2026 (LQN con datos de la Superintendencia Financiera). Solo son sugerencias. */
export const suggestedRates = { vis: 14.48, novis: 15.38, other: 24 };

const present = (payment, rate, months) => (rate ? (payment * (1 - (1 + rate) ** -months)) / rate : payment * months);

/** share: porcentaje máximo del ingreso para todas las deudas. insurance: seguros mensuales incluidos en la cuota. */
export function capacity({ kind, income, extra, debts, share, rate, years, savings, insurance, vis }) {
    const total = (income || 0) + (extra || 0);
    const housing = kind !== 'other';
    const all = (total * (share || 0)) / 100;
    const cap = housing ? Math.min(all, (total * HOUSING_SHARE) / 100) : all;
    const payment = Math.max(0, Math.min(cap, all - (debts || 0)));
    const monthly = periodRate(rate || 0, 'ea', 12);
    const months = Math.max(1, Math.round((years || 0) * 12));
    const forLoan = Math.max(0, payment - (insurance || 0));
    const loan = years ? present(forLoan, monthly, months) : 0;
    const result = { total, payment, forLoan, loan, months, monthly, used: total ? ((debts || 0) / total) * 100 : 0, interest: Math.max(0, forLoan * months - loan), full: total > 0 && payment === 0 };
    if (!housing) return result;
    const own = savings || 0;
    const byLoan = loan + own;
    const bySavings = own / (1 - FINANCED[kind]);
    const limit = kind === 'vis' ? visLimits[vis] : Infinity;
    const price = Math.min(byLoan, bySavings, limit);
    // Con la cuota posible, cuánta cuota inicial haría falta para aprovechar todo el crédito.
    const target = Math.min(limit, loan / FINANCED[kind]);
    return { ...result, price, borrowed: Math.max(0, price - own), financed: FINANCED[kind] * 100, needed: target * (1 - FINANCED[kind]), target, reason: price === limit ? 'limit' : bySavings < byLoan ? 'savings' : 'loan' };
}
