/** Unidades por familia. factor: cuántos gramos, mililitros o unidades tiene cada una. */
export const units = {
    kg: { label: 'kg', kind: 'weight', factor: 1000 }, g: { label: 'g', kind: 'weight', factor: 1 }, lb: { label: 'libra (500 g)', kind: 'weight', factor: 500 }, oz: { label: 'onza', kind: 'weight', factor: 28.349523 },
    l: { label: 'litro', kind: 'volume', factor: 1000 }, ml: { label: 'ml', kind: 'volume', factor: 1 }, cup: { label: 'taza (240 ml)', kind: 'volume', factor: 240 }, tbsp: { label: 'cucharada (15 ml)', kind: 'volume', factor: 15 },
    u: { label: 'unidades', kind: 'count', factor: 1 }, dozen: { label: 'docena', kind: 'count', factor: 12 }, m: { label: 'metro', kind: 'length', factor: 100 }, cm: { label: 'cm', kind: 'length', factor: 1 },
};
export const sameKind = (first, second) => units[first]?.kind === units[second]?.kind;

/** Costo de lo que se usa. waste: porcentaje que se pierde al pelar, cortar o preparar. null si las unidades no se pueden comparar. */
export function ingredientCost({ bought, boughtUnit, price, used, usedUnit, waste }) {
    if (!sameKind(boughtUnit, usedUnit)) return null;
    if (!bought || !used) return 0;
    const useful = 1 - Math.min(99, waste || 0) / 100;
    return ((price || 0) / (bought * units[boughtUnit].factor)) * ((used * units[usedUnit].factor) / useful);
}

/** goal: margin (ganancia sobre el precio) o food (los ingredientes son ese porcentaje del precio). */
export function recipeCost({ items, portions, labor, packaging, indirect, goal, margin, food, tax, price }) {
    const lines = items.map(ingredientCost);
    const materials = lines.reduce((sum, value) => sum + (value || 0), 0);
    const count = portions || 1;
    const extra = ((materials + (labor || 0)) * (indirect || 0)) / 100;
    const batch = materials + (labor || 0) + extra + (packaging || 0) * count;
    const unit = batch / count;
    const rate = 1 + (tax || 0) / 100;
    const target = goal === 'food' ? food || 0 : 100 - (margin || 0);
    const net = target > 0 ? (goal === 'food' ? materials / count : unit) / (target / 100) : null;
    const share = (value) => (net ? (value / net) * 100 : 0);
    const current = price ? price / rate : null;
    return {
        lines, materials, extra, batch, unit, net, final: net === null ? null : net * rate, invalid: lines.some((value) => value === null),
        profit: net === null ? null : net - unit, marginRate: share((net || 0) - unit), foodRate: share(materials / count),
        current: current ? { profit: current - unit, margin: ((current - unit) / current) * 100, food: (materials / count / current) * 100 } : null,
    };
}

export function recipeSheet({ name, items, portions, labor, packaging, indirect, tax }, result) {
    const money = (v, f = '') => ({ v, f, s: 'money' });
    const rows = [[{ v: name || 'Receta', s: 'bold' }], [], ['Ingrediente', 'Compras', 'Unidad', 'Precio de compra', 'Usas', 'Unidad', 'Merma', 'Factor', 'Costo'].map((v) => ({ v, s: 'head' }))];
    items.forEach((item, index) => {
        const row = rows.length + 1;
        const factor = sameKind(item.boughtUnit, item.usedUnit) ? units[item.usedUnit].factor / units[item.boughtUnit].factor : 0;
        rows.push([item.name || `Ingrediente ${index + 1}`, item.bought || 0, units[item.boughtUnit].label, money(item.price || 0), item.used || 0, units[item.usedUnit].label, { v: (item.waste || 0) / 100, s: 'percent' }, factor, money(result.lines[index] || 0, `IF(B${row}=0,0,D${row}/B${row}*E${row}*H${row}/(1-G${row}))`)]);
    });
    const end = rows.length;
    const at = {};
    const put = (key, label, cell) => {
        at[key] = `I${rows.length + 1}`;
        rows.push([label, null, null, null, null, null, null, null, cell]);
    };
    rows.push([]);
    put('materials', 'Ingredientes', money(result.materials, `SUM(I4:I${end})`));
    put('labor', 'Mano de obra', money(labor || 0));
    put('rate', 'Otros gastos (porcentaje)', { v: (indirect || 0) / 100, s: 'percent' });
    put('packaging', 'Empaque por porción', money(packaging || 0));
    put('portions', 'Porciones', portions || 1);
    put('unit', { v: 'Costo por porción', s: 'bold' }, { v: result.unit, f: `(${at.materials}+${at.labor})*(1+${at.rate})/${at.portions}+${at.packaging}`, s: 'total' });
    put('margin', 'Ganancia sobre el precio', { v: result.marginRate / 100, s: 'percent' });
    put('tax', 'Impuesto', { v: (tax || 0) / 100, s: 'percent' });
    put('price', { v: 'Precio de venta', s: 'bold' }, { v: result.final || 0, f: `${at.unit}/(1-${at.margin})*(1+${at.tax})`, s: 'total' });
    return { name: 'Costeo', widths: [28, 10, 16, 17, 10, 16, 9, 9, 15], rows };
}
