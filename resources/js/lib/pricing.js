/**
 * Precio final que deja la ganancia pedida.
 * La comisión se cobra sobre el precio final con impuesto, como hacen marketplaces y pasarelas.
 * basis: 'margin' (ganancia sobre el precio de venta) o 'markup' (sobre el costo).
 */
export function sellingPrice({ cost, fixedFee = 0, profit = 0, basis = 'margin', tax = 0, commission = 0, discount = 0 }) {
    const [t, c, d, p] = [tax, commission, discount, profit].map((value) => (value || 0) / 100);
    const spent = (cost || 0) + (fixedFee || 0);
    const keep = 1 - c * (1 + t) - (basis === 'margin' ? p : 0);
    if (keep <= 0 || d >= 1) return null;
    const net = (spent + (basis === 'markup' ? (cost || 0) * p : 0)) / keep;
    const final = net * (1 + t);
    return { net, final, list: final / (1 - d) };
}

/** Desglose de un precio final ya conocido. */
export function priceBreakdown({ price, cost, fixedFee = 0, tax = 0, commission = 0 }) {
    const net = price / (1 + (tax || 0) / 100);
    const fee = (price * (commission || 0)) / 100;
    const profit = net - fee - (cost || 0) - (fixedFee || 0);
    return { net, taxValue: price - net, fee, profit, margin: net ? (profit / net) * 100 : 0, markup: cost ? (profit / cost) * 100 : null };
}

/** Redondea hacia arriba para no perder margen. ending 900 deja precios como 24.900. */
export function commercialRound(value, rule) {
    if (!rule) return value;
    const [step, ending = 0] = rule.split('-').map(Number);
    const rounded = Math.ceil((value - ending) / step - 1e-9) * step + ending;
    return Math.max(rounded, ending);
}

// -------------------- PRÉSTAMOS --------------------
/** Tasa del periodo a partir de como la informa la entidad. */
export function periodRate(rate, kind, periodsPerYear) {
    const value = (rate || 0) / 100;
    if (kind === 'ea') return (1 + value) ** (1 / periodsPerYear) - 1;
    if (kind === 'nominal') return value / periodsPerYear;
    return (1 + value) ** (12 / periodsPerYear) - 1; // mensual efectiva
}

export const effectiveAnnual = (period, periodsPerYear) => ((1 + period) ** periodsPerYear - 1) * 100;

/** system: 'french' (cuota fija) o 'german' (abono a capital fijo). extra: abono adicional por periodo. */
export function amortize({ amount, rate, periods, system = 'french', extra = 0, insurance = 0, round = (value) => value }) {
    const rows = [];
    const payment = rate ? (amount * rate) / (1 - (1 + rate) ** -periods) : amount / periods;
    let balance = amount;
    for (let number = 1; number <= periods && balance > 0; number++) {
        const interest = round(balance * rate);
        let capital = system === 'french' ? round(payment) - interest : round(amount / periods);
        capital = number === periods ? balance : Math.min(balance, capital + (extra || 0));
        balance = round(balance - capital);
        rows.push({ number, interest, capital, insurance: insurance || 0, payment: round(interest + capital + (insurance || 0)), balance });
    }
    const sum = (key) => rows.reduce((total, row) => total + row[key], 0);
    return { rows, interest: sum('interest'), insurance: sum('insurance'), total: sum('payment') };
}
