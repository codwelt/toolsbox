/**
 * Aportes a seguridad social de trabajadores independientes en Colombia. ACTUALIZAR CADA AÑO junto con labor.js.
 *
 * Base: 40 % del contrato sin IVA, o 40 % del ingreso neto de costos por cuenta propia, entre 1 y 25 salarios mínimos.
 * Salud: 12,5 %. Desde el 1 de enero de 2027 sube por tramos (art. 25 de la Ley de Rescate Económico, sancionada el 24 de
 * diciembre de 2026; tarifas del texto conciliado que publicó la prensa: confirmar con el Diario Oficial).
 * Pensión: 16 %. Fondo de Solidaridad: Ley 797 de 2003, art. 7; desde el 1 de abril de 2027, Ley 2381 de 2024, art. 20 (Sentencia C-264 de 2026).
 * Riesgos laborales: Decreto 1072 de 2015 (clases I a III las paga el contratista; IV y V, el contratante).
 * Costos presuntos: Resolución UGPP 532 de 2024. Redondeo: Decreto 1990 de 2016.
 */
import { reformSolidarity, riskRates, solidarityRate, yearValues } from './labor';

/** El periodo es el mes que se cotiza: cambia el salario mínimo y las tarifas. */
export const periods = [
    { key: '2026', label: '2026', year: 2026 },
    { key: '2027a', label: 'Enero a marzo de 2027', year: 2027, tiered: true },
    { key: '2027b', label: 'Desde abril de 2027', year: 2027, tiered: true, reform: true },
];
export const getPeriod = (key) => periods.find((item) => item.key === key) || periods[0];

/** Porcentaje de costos que se acepta sin soportes, por actividad. */
export const presumedCosts = [
    ['professional', 'Actividades profesionales', 62.04], ['commerce', 'Comercio', 66.97], ['industry', 'Industria y confección', 62.34], ['farming', 'Agricultura y ganadería', 66.85],
    ['education', 'Educación', 67.08], ['services', 'Otros servicios', 56.33], ['capital', 'Rentas de capital', 28.08], ['other', 'Otra actividad', 62.53],
];

const healthRate = (wages, tiered) => (!tiered || wages <= 3 ? 0.125 : wages <= 4 ? 0.13 : wages <= 10 ? 0.135 : 0.14);
/** La planilla sube cada aporte a la centena siguiente. */
const hundred = (value) => Math.ceil(value / 100 - 1e-9) * 100;

/** kind: contract (prestación de servicios) u own (cuenta propia). costs: real o la clave de presumedCosts. */
export function contributions({ kind, period, income, days, costMode, costs, activity, pensioner, risk, family }) {
    const { year, tiered, reform } = getPeriod(period);
    const { wage } = yearValues(year);
    const part = kind === 'contract' ? Math.min(30, days || 30) / 30 : 1;
    const presumed = presumedCosts.find(([key]) => key === activity)?.[2] ?? 0;
    const cost = kind === 'contract' ? 0 : costMode === 'real' ? Math.min(income || 0, costs || 0) : Math.round(((income || 0) * presumed) / 100);
    const net = (income || 0) - cost;
    const raw = net * 0.4 * part;
    const [floor, ceiling] = [wage * part, wage * 25 * part];
    const base = Math.ceil(Math.min(ceiling, Math.max(floor, raw)) - 1e-6);
    const wages = base / part / wage;
    const health = healthRate(wages, tiered);
    const solidarity = pensioner ? 0 : reform ? reformSolidarity(wages) : solidarityRate(wages);
    const riskByClient = kind === 'contract' && risk >= 4;
    const riskValue = risk ? hundred(base * riskRates[risk]) : 0;
    const values = {
        health: hundred(base * health),
        pension: pensioner ? 0 : hundred(base * 0.16),
        solidarity: solidarity ? hundred(base * solidarity) : 0,
        risk: riskByClient ? 0 : riskValue,
        family: family ? hundred((base * family) / 100) : 0,
    };
    const total = Object.values(values).reduce((sum, value) => sum + value, 0);
    return { ...values, cost, presumed, net, base, wage, wages, healthRate: health, solidarityRate: solidarity, riskByClient, clientRisk: riskByClient ? riskValue : 0, total, left: Math.round((income || 0) * part) - total, floored: raw < floor, capped: raw > ceiling, low: net < wage };
}
