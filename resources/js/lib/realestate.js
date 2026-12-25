/**
 * Cálculos de inmuebles en Colombia. ACTUALIZAR CADA AÑO.
 *
 * Arriendo: Ley 820 de 2003, arts. 18 y 20. IPC anual del DANE; el de cada año sale en los primeros días de enero siguiente.
 * Notaría: Resolución SNR RES-2026-000964-6, arts. 2, 5, 31, 32 y 50. Registro: Resolución SNR 2026-001726-6, arts. 1, 14 y 17.
 * Impuesto de registro: Ley 223 de 1995, arts. 229 y 230, y Decreto 650 de 1996 (la hipoteca en la misma escritura no lo paga aparte).
 * Retención del vendedor persona natural: Estatuto Tributario, art. 398.
 */
import { isDate } from './holidays';

/** Variación anual del IPC, en porcentaje. Agrega aquí la de 2026 cuando el DANE la publique y borra provisionalIpc. */
export const ipcByYear = { 2023: 9.28, 2024: 5.2, 2025: 5.1 };
/** Último dato publicado del año en curso: sirve para estimar, no para cobrar. */
export const provisionalIpc = { year: 2026, value: 6.62, label: 'noviembre de 2026' };

export function addYear(date, years = 1) {
    const [year, month, day] = date.split('-').map(Number);
    const last = new Date(Date.UTC(year + years, month, 0)).getUTCDate();
    return `${year + years}-${String(month).padStart(2, '0')}-${String(Math.min(day, last)).padStart(2, '0')}`;
}

/** kind: home (vivienda, tope legal) o shop (local u oficina, según contrato). rate null = IPC del año anterior. */
export function rentIncrease({ kind, rent, last, effective, rate, points, value }) {
    const year = Number(effective.slice(0, 4)) - 1;
    const official = ipcByYear[year] ?? null;
    const provisional = rate === null && official === null && provisionalIpc.year === year;
    const ipc = rate ?? official ?? (provisional ? provisionalIpc.value : null);
    const percent = ipc === null ? null : ipc + (kind === 'shop' ? points || 0 : 0);
    const allowedFrom = isDate(last) ? addYear(last) : '';
    const cap = kind === 'home' && value ? value * 0.01 : null;
    const raw = percent === null ? null : Math.round((rent || 0) * (1 + percent / 100));
    const total = raw === null ? null : cap !== null && raw > cap ? Math.max(rent || 0, Math.floor(cap)) : raw;
    return {
        year, ipc, percent, provisional, allowedFrom, cap, capped: total !== raw, total,
        increase: total === null ? null : total - (rent || 0),
        early: Boolean(allowedFrom) && effective < allowedFrom,
        overLimit: kind === 'home' && rate !== null && official !== null && rate > official,
    };
}

export const deedYear = 2026;
const UVB = 12110;
const NOTARY = { noAmount: 90600, base: 30900, upTo: 259300, sheet: 5600, inheritanceRecord: 19900 };
const INHERITANCE_LIMIT = Math.round(1591.9 * UVB);
const CERTIFICATE = 24300;
const collections = [[100e6, 28900], [300e6, 43700], [500e6, 52700], [1000e6, 71900], [1500e6, 84800], [Infinity, 96400]];
const registryRates = [[192778606, 9.11], [334149656, 11.31], [494798857, 12.6], [Infinity, 13.33]];

export const notaryFee = (amount) => (amount > 0 ? Math.round(NOTARY.base + Math.max(0, amount - NOTARY.upTo) * 0.003) : 0);
export const inheritanceFee = (amount) => (amount > 0 ? Math.round(NOTARY.noAmount + Math.max(0, amount - INHERITANCE_LIMIT) * 0.0035) + NOTARY.inheritanceRecord : 0);
/** El por mil se aplica a todo el valor. Incluye el 2 % de sistematización y conservación documental. */
export function registryFee(amount) {
    if (!(amount > 0)) return 0;
    const fee = amount <= 12852101 ? 53100 : (amount * registryRates.find(([limit]) => amount <= limit)[1]) / 1000;
    return Math.round(fee * 1.02);
}
export const collectionFee = (amount) => collections.find(([limit]) => amount <= limit)[1];

/** act: sale, saleMortgage, mortgage o inheritance. social: no, vis (mitad en notaría) o new (VIS nueva con subsidio: mitad también en registro). */
export function deedCosts({ act, price, cadastral, mortgage, social, natural, sheets, copies, taxRate, vat = 19 }) {
    const hasSale = act === 'sale' || act === 'saleMortgage';
    const main = act === 'mortgage' ? 0 : Math.max(price || 0, cadastral || 0);
    const loan = act === 'saleMortgage' || act === 'mortgage' ? mortgage || 0 : 0;
    const half = act !== 'inheritance' && social !== 'no' ? 0.5 : 1;
    const registryHalf = act !== 'inheritance' && social === 'new' ? 0.5 : 1;
    const saleFee = Math.round((act === 'inheritance' ? inheritanceFee(main) : notaryFee(main)) * half);
    const loanFee = Math.round(notaryFee(loan) * half);
    const paper = Math.round((sheets || 0) * NOTARY.sheet + (sheets || 0) * (copies || 0) * NOTARY.sheet * half);
    const rate = (taxRate || 0) / 100;
    return {
        base: main, loan, usesCadastral: main > (price || 0) && act !== 'mortgage',
        saleFee, loanFee, paper,
        vat: Math.round((saleFee + loanFee + paper) * (vat / 100)),
        collection: main + loan > 0 ? collectionFee(main + loan) : 0,
        registry: Math.round(registryFee(main) * registryHalf),
        loanRegistry: Math.round(registryFee(loan) * registryHalf),
        tax: Math.round((main || loan) * rate),
        certificate: Math.round(CERTIFICATE * registryHalf),
        withholding: hasSale && natural ? Math.round((price || 0) * 0.01) : 0,
    };
}
