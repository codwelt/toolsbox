/** Ficha comercial de un inmueble: una hoja en PDF y un texto para WhatsApp o portales. */
import { contrast, readableOn } from './color';
import { cleanText } from './document';
import { formatMoney, formatNumber } from './money';
import { safeHex } from './saved';

export const propertyTypes = ['Apartamento', 'Casa', 'Apartaestudio', 'Local comercial', 'Oficina', 'Bodega', 'Lote', 'Finca', 'Habitación'];
export const operations = { sale: 'En venta', rent: 'En arriendo', both: 'En venta o arriendo', season: 'Por días' };
export const features = {
    lift: 'Ascensor', guard: 'Vigilancia', balcony: 'Balcón', terrace: 'Terraza', kitchen: 'Cocina integral', closets: 'Clósets', study: 'Estudio', laundry: 'Zona de ropas', storage: 'Depósito', gas: 'Gas natural',
    pool: 'Piscina', gym: 'Gimnasio', bbq: 'Zona BBQ', kids: 'Juegos infantiles', garden: 'Jardín', furnished: 'Amoblado', pets: 'Acepta mascotas', view: 'Buena vista',
};

export const priceLines = ({ operation, price, rent, admin, currency }) => [
    ...(operation !== 'rent' && operation !== 'season' && price ? [[operation === 'both' ? 'Venta' : 'Precio', formatMoney(price, currency)]] : []),
    ...(operation !== 'sale' && rent ? [[operation === 'season' ? 'Por noche' : operation === 'both' ? 'Arriendo' : 'Canon mensual', formatMoney(rent, currency)]] : []),
    ...(admin ? [['Administración', formatMoney(admin, currency)]] : []),
];

export function facts({ area, land, rooms, baths, parking, stratum, floor, age }) {
    const count = (value, one, many) => (value ? [[many, String(value), value === 1 ? one : many]] : []);
    return [
        ...(area ? [['Área', `${formatNumber(area)} m²`, 'de área']] : []), ...(land ? [['Lote', `${formatNumber(land)} m²`, 'de lote']] : []),
        ...count(rooms, 'habitación', 'habitaciones'), ...count(baths, 'baño', 'baños'), ...count(parking, 'parqueadero', 'parqueaderos'),
        ...(stratum ? [['Estrato', String(stratum), 'estrato']] : []), ...(floor ? [['Piso', String(floor), 'piso']] : []), ...(age ? [['Antigüedad', String(age), 'antigüedad']] : []),
    ].map(([label, value, unit]) => ({ label: label[0].toUpperCase() + label.slice(1), value, unit }));
}
const phrase = ({ value, unit }) => (['estrato', 'piso', 'antigüedad'].includes(unit) ? `${unit[0].toUpperCase()}${unit.slice(1)}: ${value}` : `${value} ${unit}`);
export const headline = ({ title, type, operation, zone, city }) => title.trim() || `${type} ${operations[operation].toLowerCase()}${zone || city ? ` en ${zone || city}` : ''}`;
const picked = (state) => [...state.features.map((key) => features[key]).filter(Boolean), ...state.extra.split('\n').map((item) => item.trim()).filter(Boolean)];

export function sheetText(state, agent) {
    return [
        `*${headline(state)}*`, [state.zone, state.city].filter(Boolean).join(', '), priceLines(state).map(([label, value]) => `${label}: ${value}`).join('\n'),
        facts(state).map((item) => `• ${phrase(item)}`).join('\n'), picked(state).length ? `Tiene: ${picked(state).join(', ')}.` : '', state.description.trim(),
        [state.code && `Código: ${state.code}`, state.link, [agent.name, agent.phone].filter(Boolean).join(' · ')].filter(Boolean).join('\n'),
    ].filter(Boolean).join('\n\n');
}

/** La foto llena su recuadro sin deformarse: se recorta con una máscara. */
function cover(pdf, photo, x, y, w, h) {
    const scale = Math.max(w / photo.width, h / photo.height);
    const [width, height] = [photo.width * scale, photo.height * scale];
    pdf.saveGraphicsState();
    pdf.rect(x, y, w, h, null).clip().discardPath();
    pdf.addImage(photo.data, 'JPEG', x - (width - w) / 2, y - (height - h) / 2, width, height, undefined, 'FAST');
    pdf.restoreGraphicsState();
}

/** qr: PNG en dataURL o vacío. photos: la primera es la principal; caben cinco en la primera hoja y el resto va en la segunda. */
export async function sheetPdf(state, agent, photos, qr) {
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ unit: 'mm', format: state.paper, compress: true });
    const [W, H, M] = [pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight(), 12];
    const accent = safeHex(agent.accent);
    const ink = contrast(accent, '#ffffff') >= 4.5 ? accent : '#14282d';
    const font = (size, bold, color) => pdf.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color);
    const lines = (text, room) => pdf.splitTextToSize(cleanText(text), room);
    const on = readableOn(accent);

    // Encabezado
    font(19, true, on);
    const title = lines(headline(state), W - M * 2 - 40).slice(0, 2);
    const place = [state.zone, state.city].filter(Boolean).join(', ');
    let y = 11 + title.length * 7.5 + (place ? 6 : 0);
    pdf.setFillColor(accent).rect(0, 0, W, y, 'F');
    pdf.text(title, M, 13);
    font(10, true, on);
    pdf.text(operations[state.operation].toUpperCase(), W - M, 12, { align: 'right' });
    font(10, false, on);
    if (state.code) pdf.text(cleanText(`Código ${state.code}`), W - M, 17.5, { align: 'right' });
    if (place) pdf.text(lines(place, W - M * 2)[0], M, 11 + title.length * 7.5 + 0.5);

    // Fotos
    const [main, ...rest] = photos;
    const small = rest.slice(0, 4);
    if (main) {
        const room = W - M * 2;
        y += 5;
        if (small.length) {
            const [big, gap, height] = [room * 0.64, 2.5, 88];
            const side = room - big - gap;
            cover(pdf, main, M, y, big, height);
            const [cols, rows] = small.length > 2 ? [2, 2] : [1, small.length];
            small.forEach((photo, index) => {
                const [w, h] = [(side - gap * (cols - 1)) / cols, (height - gap * (rows - 1)) / rows];
                const last = small.length === 3 && index === 2;
                cover(pdf, photo, M + big + gap + (index % cols) * (w + gap), y + Math.floor(index / cols) * (h + gap), last ? side : w, h);
            });
            y += height;
        } else {
            cover(pdf, main, M, y, room, 96);
            y += 96;
        }
    }

    // Precio
    y += 11;
    priceLines(state).forEach(([label, value], index) => {
        const x = M + index * ((W - M * 2) / 3);
        font(8.5, false, '#4d6268');
        pdf.text(label.toUpperCase(), x, y - 4);
        font(index ? 13 : 17, true, index ? '#14282d' : ink);
        pdf.text(cleanText(value), x, y + 2.5);
    });
    if (priceLines(state).length) y += 9;

    // Datos
    const cells = facts(state);
    if (cells.length) {
        const cols = Math.min(4, cells.length);
        const w = (W - M * 2 - (cols - 1) * 3) / cols;
        cells.forEach((item, index) => {
            const [x, top] = [M + (index % cols) * (w + 3), y + Math.floor(index / cols) * 16];
            pdf.setFillColor('#eef4f4').roundedRect(x, top, w, 13.5, 1.5, 1.5, 'F');
            font(12, true, '#14282d');
            pdf.text(lines(item.value, w - 6)[0], x + 3, top + 6);
            font(8, false, '#4d6268');
            pdf.text(item.label, x + 3, top + 10.5);
        });
        y += Math.ceil(cells.length / cols) * 16 + 4;
    }

    // Texto. El pie ocupa los últimos 34 mm: lo que no cabe pasa a otra hoja.
    const foot = 34;
    const next = (need) => {
        if (y + need <= H - foot - 2) return;
        pdf.addPage();
        y = M + 6;
    };
    const section = (name, body, columns = 1) => {
        next(14);
        font(11, true, ink);
        pdf.text(name, M, y);
        y += 5.5;
        font(10, false, '#14282d');
        if (columns > 1) {
            body.forEach((item, index) => {
                if (index % columns === 0) next(5);
                font(9.5, false, '#14282d');
                pdf.text(lines(`• ${item}`, (W - M * 2) / columns - 3)[0], M + (index % columns) * ((W - M * 2) / columns), y);
                if (index % columns === columns - 1 || index === body.length - 1) y += 5;
            });
        } else {
            lines(body, W - M * 2).forEach((line) => {
                next(5);
                font(10, false, '#14282d');
                pdf.text(line, M, y);
                y += 4.7;
            });
        }
        y += 4;
    };
    const list = picked(state);
    if (list.length) section('Características', list, 3);
    if (state.description.trim()) section('Descripción', state.description.trim());

    const more = rest.slice(4);
    for (let index = 0; index < more.length; index += 6) {
        pdf.addPage();
        more.slice(index, index + 6).forEach((photo, position) => {
            const [w, h] = [(W - M * 2 - 4) / 2, (H - foot - M - 14) / 3];
            cover(pdf, photo, M + (position % 2) * (w + 4), M + Math.floor(position / 2) * (h + 4), w, h);
        });
    }

    // Pie con el contacto en todas las hojas
    const pages = pdf.getNumberOfPages();
    for (let page = 1; page <= pages; page++) {
        pdf.setPage(page);
        const top = H - foot + 2;
        pdf.setDrawColor(ink).setLineWidth(0.6).line(M, top, W - M, top);
        let x = M;
        if (agent.logo) {
            const scale = Math.min(34 / agent.logo.width, 18 / agent.logo.height);
            pdf.addImage(agent.logo.data, 'PNG', x, top + 4, agent.logo.width * scale, agent.logo.height * scale);
            x += agent.logo.width * scale + 5;
        }
        const room = W - M - x - (qr ? 28 : 0);
        font(12, true, '#14282d');
        pdf.text(lines(agent.name || 'Tu nombre o inmobiliaria', room)[0], x, top + 8);
        font(9.5, false, '#4d6268');
        [[agent.phone, agent.email].filter(Boolean).join(' · '), agent.address].filter(Boolean).forEach((line, index) => pdf.text(lines(line, room)[0], x, top + 13.5 + index * 4.8));
        if (qr) pdf.addImage(qr, 'PNG', W - M - 24, top + 2, 24, 24);
        font(7.5, false, '#4d6268');
        pdf.text('Información sujeta a verificación y disponibilidad.', M, H - 5);
    }
    return pdf.output('blob');
}

/** Enlace a WhatsApp. A un celular colombiano sin indicativo se le agrega el 57; si no se sabe de qué país es, no se crea. */
export function chatLink(phone, currency) {
    const text = String(phone ?? '').trim();
    const digits = text.replace(/\D/g, '');
    const international = text.startsWith('+');
    if (!international && currency === 'COP' && /^3\d{9}$/.test(digits)) return `https://wa.me/57${digits}`;
    return digits.length <= 15 && (international ? digits.length >= 8 : digits.length > 10) ? `https://wa.me/${digits}` : '';
}
