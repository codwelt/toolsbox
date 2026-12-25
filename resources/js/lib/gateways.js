/**
 * Tarifas publicadas de pasarelas de pago, revisadas en diciembre de 2026. REVISAR CADA POCOS MESES.
 *
 * Wompi: wompi.com/es/co/planes-tarifas. PayPal: páginas de comisiones para comercios de cada país (octubre de 2026).
 * Mercado Pago, PayU y Bold: comparativas de octubre y diciembre de 2026. La persona siempre puede cambiar cada valor.
 */
export const checkedAt = 'diciembre de 2026';
export const markets = {
    co: { label: 'Colombia', currency: 'COP', vat: 19 },
    mx: { label: 'México', currency: 'MXN', vat: 16 },
    usd: { label: 'Cobros en dólares', currency: 'USD', vat: 0 },
};
/** [clave, mercado, nombre, detalle, porcentaje, cargo fijo] */
export const plans = [
    ['wompi', 'co', 'Wompi', 'Plan Avanzado', 2.65, 700],
    ['mp-now', 'co', 'Mercado Pago', 'Dinero al instante', 3.29, 800],
    ['mp-14', 'co', 'Mercado Pago', 'Dinero en 14 días', 2.79, 800],
    ['payu', 'co', 'PayU', 'Tarifa general', 3.29, 300],
    ['bold', 'co', 'Bold', 'Link de pago con Visa o Mastercard', 2.99, 900],
    ['paypal-mx', 'mx', 'PayPal', 'Cobros dentro de México', 3.95, 4],
    ['mp-mx-now', 'mx', 'Mercado Pago', 'Dinero al instante', 3.49, 4],
    ['mp-mx-7', 'mx', 'Mercado Pago', 'Dinero en 7 días', 3.19, 4],
    ['mp-mx-30', 'mx', 'Mercado Pago', 'Dinero en 30 días', 2.95, 4],
    ['paypal-usd', 'usd', 'PayPal', 'Cobro internacional', 5.4, 0.3],
    ['paypal-micro', 'usd', 'PayPal', 'Micropagos', 6.5, 0.05],
].map(([key, market, name, detail, percent, fixed]) => ({ key, market, name, detail, percent, fixed }));

/** mode: receive (cuánto me queda de una venta) o charge (cuánto cobrar para que me quede ese valor). */
export function gatewayFee({ mode, amount, percent, fixed, vat, other = 0 }, round) {
    const tax = 1 + (vat || 0) / 100;
    const share = ((percent || 0) / 100) * tax + (other || 0) / 100;
    const flat = (fixed || 0) * tax;
    if (share >= 1) return null;
    const price = mode === 'charge' ? round(((amount || 0) + flat) / (1 - share)) : amount || 0;
    const commission = round((price * (percent || 0)) / 100 + (fixed || 0));
    const vatValue = round((commission * (vat || 0)) / 100);
    const withheld = round((price * (other || 0)) / 100);
    const net = round(price - commission - vatValue - withheld);
    return { price, commission, vat: vatValue, withheld, net, cost: price ? ((price - net) / price) * 100 : 0 };
}
/** Comisión de PayPal al convertir un pago recibido a otra moneda. */
export const CONVERSION = 3.5;
