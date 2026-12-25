/**
 * Renovación de la matrícula mercantil en Colombia: Decreto 045 de 2024 (art. 2.2.2.46.1.1 del Decreto 1074 de 2015).
 * Los rangos van en UVB, pero el cobro variable es por cada millón de pesos de activos.
 * REVISAR EN ENERO DE 2027: hay un proyecto de decreto con tarifas nuevas y la Ley 2646 de 2026 (art. 163) ordena ajustarlas.
 */
const RANGES = [ // hasta (UVB), valor fijo (UVB), UVB por cada millón que pase del inicio del rango
    [6500, 2, 0.7], [25000, 47.5, 0.35], [65000, 112.25, 0.1], [650000, 152.25, 0.045], [2000000, 415.5, 0.025], [Infinity, 753, 0.0125],
];
const MAX = 1000;
const BRANCHES = [[6500, 4], [25000, 10], [65000, 16], [650000, 22], [2000000, 28], [10000000, 34], [Infinity, 40]]; // otra jurisdicción: el doble
const FORM = 0.7;
export const CERTIFICATE = 0.5;

export function ownerFee(assets, unit) {
    const units = assets / unit;
    const index = RANGES.findIndex(([limit]) => units <= limit);
    const from = index ? RANGES[index - 1][0] * unit : 0;
    const [, fixed, rate] = RANGES[index];
    return Math.min(MAX, fixed + (rate * (assets - from)) / 1e6) * unit;
}
export const branchFee = (assets, unit, away) => BRANCHES.find(([limit]) => assets / unit <= limit)[1] * (away ? 2 : 1) * unit;
/** Como la tabla en pesos de Confecámaras: a la centena los valores pequeños y al millar los demás. */
const hundred = (value) => (value < 50000 ? Math.round(value / 100) * 100 : Math.round(value / 1000) * 1000);

/** free: primera renovación de una empresa de la Ley 1780 de 2016 (jóvenes): no paga la del comerciante. */
export function renewal({ assets, unit, near, away, certificates, free }) {
    const owner = free ? 0 : hundred(ownerFee(assets || 0, unit));
    const [nearUnit, awayUnit] = [hundred(branchFee(assets || 0, unit)), hundred(branchFee(assets || 0, unit, true))];
    const parts = { owner, near: nearUnit * (near || 0), away: awayUnit * (away || 0), form: hundred(FORM * unit), certificates: hundred(CERTIFICATE * unit) * (certificates || 0) };
    return { ...parts, nearUnit, awayUnit, total: Object.values(parts).reduce((sum, value) => sum + value, 0) };
}
