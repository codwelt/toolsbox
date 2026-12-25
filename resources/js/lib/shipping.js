/** Divisores de peso volumétrico en cm³ por kg. Cada empresa puede cambiar el suyo. */
export const carriers = {
    express: { label: 'DHL, FedEx o UPS', text: 'Envío internacional exprés', divisor: 5000 },
    coordinadora: { label: 'Coordinadora', text: 'Envío nacional en Colombia', divisor: 2500 },
    air: { label: 'Carga aérea', text: '1 m³ equivale a 167 kg', divisor: 6000 },
    sea: { label: 'Carga marítima', text: '1 m³ equivale a 1.000 kg', divisor: 1000 },
    custom: { label: 'Otra empresa', text: 'Escribe su factor', divisor: null },
};
const CM = { cm: 1, in: 2.54 };
const KG = { cm: 1, in: 0.45359237 };

const roundUp = (value, step) => (step ? Math.ceil(Math.round((value / step) * 1e6) / 1e6) * step : value);

/** packages: [{ quantity, length, width, height, weight }]. unit 'in' usa pulgadas y libras. mode: cada paquete o el total. */
export function shippingWeight({ packages, unit, divisor, round, together, price, minimum }) {
    const rows = packages.map((item) => {
        const [a, b, c] = [item.length, item.width, item.height].map((value) => (value || 0) * CM[unit]);
        const quantity = item.quantity || 0;
        const volume = a * b * c;
        const volumetric = divisor ? volume / divisor : 0;
        const real = (item.weight || 0) * KG[unit];
        return { quantity, volume, volumetric, real, billed: roundUp(Math.max(volumetric, real), round) };
    });
    const sum = (key) => rows.reduce((total, row) => total + row[key] * row.quantity, 0);
    const [volume, volumetric, real] = [sum('volume'), sum('volumetric'), sum('real')];
    const billed = together ? roundUp(Math.max(volumetric, real), round) : sum('billed');
    return { rows, volume, volumetric, real, billed, cost: price ? Math.max(billed * price, minimum || 0) : null };
}
