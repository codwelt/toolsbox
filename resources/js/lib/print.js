import { createCanvas } from './images';
import { contrast, readableOn } from './color';
import { drawSvg } from './qr';
import { safeHex } from './saved';

const xml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
const FONT = 'Arial, Helvetica, sans-serif';

/** QR negro sobre blanco. Lanza un error si el contenido no cabe. */
export async function plainQr(content, { margin = 2, level = content.length > 600 ? 'L' : 'M' } = {}) {
    const { default: QRCode } = await import('qrcode');
    return QRCode.toString(content, { type: 'svg', margin, errorCorrectionLevel: level });
}

export async function svgToCanvas(svg, width, height) {
    // Con medidas propias, el navegador dibuja el SVG a la resolución pedida y no a la del viewBox.
    const sized = svg.replace(/<svg([^>]*)>/, (_, attributes) => `<svg${attributes.replace(/\s(width|height)="[^"]*"/g, '')} width="${width}" height="${height}">`);
    const image = await drawSvg(sized);
    const { canvas, context } = createCanvas(width, height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
}

export async function svgToPng(svg, width, height) {
    const canvas = await svgToCanvas(svg, width, height);
    return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('IMAGE_NOT_EXPORTABLE'))), 'image/png'));
}

/**
 * pages: [{ svg, items: [[x, y]] }], medidas en milímetros. Cada SVG se incrusta una vez y se repite en cada posición.
 */
export async function svgPdf({ page, item, pages, cutMarks = false, dpi = 400 }) {
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ unit: 'mm', format: page, orientation: page[0] > page[1] ? 'landscape' : 'portrait', compress: true });
    const pixels = item.map((value) => Math.round((value / 25.4) * dpi));
    for (const [index, { svg, items }] of pages.entries()) {
        if (index) pdf.addPage(page, page[0] > page[1] ? 'landscape' : 'portrait');
        const canvas = await svgToCanvas(svg, ...pixels);
        const data = canvas.toDataURL('image/png');
        for (const [x, y] of items) {
            pdf.addImage(data, 'PNG', x, y, item[0], item[1], `page${index}`, 'FAST');
            if (cutMarks) pdf.setDrawColor('#b0b8ba').setLineWidth(0.1).rect(x, y, item[0], item[1]);
        }
    }
    return pdf.output('blob');
}

// -------------------- TEXTO EN SVG --------------------
let ruler;
function textWidth(text, size, bold) {
    ruler ??= document.createElement('canvas').getContext('2d');
    ruler.font = `${bold ? 700 : 400} ${size}px ${FONT}`;
    return ruler.measureText(text).width;
}

function wrap(text, size, bold, width) {
    const lines = [];
    for (const paragraph of String(text).split('\n')) {
        let line = '';
        for (const word of paragraph.split(/\s+/)) {
            const next = line ? `${line} ${word}` : word;
            if (line && textWidth(next, size, bold) > width) {
                lines.push(line);
                line = word;
            } else line = next;
        }
        lines.push(line);
    }
    return lines;
}

/** Texto que se achica hasta caber en el ancho y en el número de líneas. Devuelve el SVG y el alto usado. */
export function textBlock(text, { x, y, width, size, lines: max = 1, bold = false, color = '#14282d', anchor = 'start', min = size * 0.4 }) {
    if (!String(text || '').trim()) return { svg: '', height: 0 };
    let current = size;
    let lines = wrap(text, current, bold, width);
    while (current > min && (lines.length > max || lines.some((line) => textWidth(line, current, bold) > width))) {
        current *= 0.95;
        lines = wrap(text, current, bold, width);
    }
    lines = lines.slice(0, max);
    const step = current * 1.22;
    const svg = lines.map((line, index) => `<text x="${x}" y="${(y + current * 0.8 + index * step).toFixed(1)}" font-family="${FONT}" font-size="${current.toFixed(1)}" font-weight="${bold ? 700 : 400}" fill="${color}" text-anchor="${anchor}">${xml(line)}</text>`).join('');
    return { svg, height: lines.length * step };
}

const place = (qr, x, y, size) => qr.replace(/<\?xml[^>]*>/, '').replace(/<!DOCTYPE[^>]*>/, '').replace('<svg ', `<svg x="${x}" y="${y}" width="${size}" height="${size}" `);
const picture = (logo, x, y, width, height, align = 'xMidYMid') => `<image href="${logo.data}" x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="${align} meet"/>`;
const svgRoot = (width, height, body, bleed = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-bleed} ${-bleed} ${width + bleed * 2} ${height + bleed * 2}">${body}</svg>`;

// -------------------- CARTEL CON QR --------------------
const STAR = 'M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z';

/** size en mm. stars dibuja cinco estrellas sobre el título. */
export function posterSvg({ size: [w, h], accent, business, headline, text, footer, qr, logo, stars }) {
    const [W, H] = [w * 10, h * 10];
    const color = safeHex(accent);
    const ink = readableOn(color);
    const unit = Math.min(W, H * 0.72);
    const pad = unit * 0.08;
    const center = W / 2;
    const top = H * (stars || logo ? 0.4 : 0.34);
    let y = pad * 0.8;
    let body = `<rect width="${W}" height="${H}" fill="#ffffff"/><rect width="${W}" height="${top}" fill="${color}"/>`;
    if (logo) {
        const box = unit * 0.13;
        body += `<rect x="${center - box * 1.3}" y="${y}" width="${box * 2.6}" height="${box * 1.2}" rx="${box * 0.15}" fill="#ffffff"/>${picture(logo, center - box * 1.2, y + box * 0.1, box * 2.4, box)}`;
        y += box * 1.2 + pad * 0.35;
    }
    const name = textBlock(business, { x: center, y, width: W - pad * 2, size: unit * 0.05, bold: true, color: ink, anchor: 'middle' });
    y += name.height + pad * 0.25;
    const starSize = stars ? unit * 0.075 : 0;
    const room = top - pad * 0.7 - starSize * 1.3 - y;
    const title = textBlock(headline, { x: center, y, width: W - pad * 2, size: Math.min(unit * 0.1, room / 2.5), lines: 2, bold: true, color: ink, anchor: 'middle' });
    body += name.svg + title.svg;
    if (stars) {
        const start = center - starSize * 2.9;
        const line = y + title.height + pad * 0.2;
        for (let i = 0; i < 5; i++) body += `<path transform="translate(${start + i * starSize * 1.2} ${line}) scale(${starSize / 24})" d="${STAR}" fill="${contrast(color, '#fbbf24') > 2 ? '#fbbf24' : ink}"/>`;
    }
    const info = textBlock(text, { x: center, y: 0, width: W - pad * 2, size: unit * 0.05, lines: 3, anchor: 'middle' });
    const foot = textBlock(footer, { x: center, y: 0, width: W - pad * 2, size: unit * 0.034, anchor: 'middle', color: '#4d6268' });
    const side = Math.min(W * 0.62, H - top - info.height - foot.height - pad * 1.9);
    body += place(qr, center - side / 2, top + pad * 0.5, side);
    body += textBlock(text, { x: center, y: top + pad * 0.8 + side, width: W - pad * 2, size: unit * 0.05, lines: 3, anchor: 'middle' }).svg;
    body += textBlock(footer, { x: center, y: H - pad * 0.45 - foot.height, width: W - pad * 2, size: unit * 0.034, anchor: 'middle', color: '#4d6268' }).svg;
    return svgRoot(W, H, body);
}

// -------------------- TARJETAS DE PRESENTACIÓN --------------------
export const cardDesigns = [['band', 'Franja'], ['center', 'Centrada'], ['solid', 'Color completo'], ['minimal', 'Minimalista']];
export const cardSizes = { latin: { label: '9 × 5 cm (habitual en Latinoamérica)', mm: [90, 50] }, europe: { label: '8,5 × 5,5 cm (Europa)', mm: [85, 55] }, us: { label: '8,9 × 5,1 cm (Estados Unidos)', mm: [88.9, 50.8] } };

export function cardFront({ size: [w, h], design, accent, card, logo, bleed = 0 }) {
    const [W, H] = [w * 10, h * 10];
    const color = safeHex(accent);
    const solid = design === 'solid';
    const ink = solid ? readableOn(color) : '#14282d';
    const soft = solid ? ink : '#4d6268';
    const strong = solid ? ink : contrast(color, '#ffffff') >= 4.5 ? color : '#14282d';
    const full = (fill) => `<rect x="-40" y="-40" width="${W + 80}" height="${H + 80}" fill="${fill}"/>`;
    let body = full(solid ? color : '#ffffff');
    const middle = design === 'center';
    let left = 60;
    if (design === 'band') {
        body += `<rect x="-40" y="-40" width="${40 + W * 0.05}" height="${H + 80}" fill="${color}"/>`;
        left = W * 0.05 + 50;
    }
    if (middle) body += `<rect x="-40" y="${H - 22}" width="${W + 80}" height="62" fill="${color}"/>`;
    const contacts = [card.phone, card.email, card.website, card.address].filter(Boolean);
    const logoWidth = logo ? 190 : 0;
    const x = middle ? W / 2 : left;
    const anchor = middle ? 'middle' : 'start';
    const wide = W - left - 50;
    let y = 50;
    if (logo) {
        const box = solid ? `<rect x="${W - 60 - logoWidth}" y="40" width="${logoWidth + 20}" height="130" rx="12" fill="#ffffff"/>` : '';
        body += middle ? picture(logo, W / 2 - 110, 36, 220, 100) : box + picture(logo, W - 50 - logoWidth, 50, logoWidth, 110, solid ? 'xMidYMid' : 'xMaxYMid');
        if (middle) y = 150;
    }
    const top = middle ? wide : wide - (logo ? logoWidth + 30 : 0);
    const add = (text, options) => {
        const block = textBlock(text, { x, y, anchor, ...options });
        body += block.svg;
        y += block.height;
    };
    add(card.name || 'Tu nombre', { width: top, size: middle && logo ? 46 : 54, lines: middle ? 1 : 2, bold: true, color: ink });
    y += 4;
    add(card.role, { width: top, size: 30, color: strong, bold: true });
    add(card.company, { width: top, size: 30, color: soft });
    const contactSize = 27;
    const height = contacts.length * contactSize * 1.35;
    y = Math.max(y + 12, H - (middle ? 50 : 45) - height);
    if (design === 'minimal') body += `<rect x="${left}" y="${y - 22}" width="70" height="5" fill="${color}"/>`;
    const available = Math.min(contactSize, (H - (middle ? 40 : 30) - y) / Math.max(1, contacts.length) / 1.35);
    contacts.forEach((text) => {
        body += textBlock(text, { x, y, anchor, width: wide, size: available, color: ink, min: 14 }).svg;
        y += available * 1.35;
    });
    return svgRoot(W, H, body, bleed * 10);
}

export function cardBack({ size: [w, h], accent, card, logo, qr, caption, bleed = 0 }) {
    const [W, H] = [w * 10, h * 10];
    const color = safeHex(accent);
    const ink = readableOn(color);
    let body = `<rect x="-40" y="-40" width="${W + 80}" height="${H + 80}" fill="${color}"/>`;
    const side = H * 0.68;
    if (qr) {
        const x = W - side - 60;
        const y = (H - side) / 2;
        body += `<rect x="${x - 24}" y="${y - 24}" width="${side + 48}" height="${side + 48}" rx="16" fill="#ffffff"/>${place(qr, x, y, side)}`;
    }
    const width = qr ? W - side - 190 : W - 160;
    const x = qr ? 60 : W / 2;
    const anchor = qr ? 'start' : 'middle';
    let y = H * 0.3;
    if (logo) {
        const box = [Math.min(width, 260), 140];
        body += `<rect x="${qr ? x : x - box[0] / 2}" y="${H * 0.16}" width="${box[0]}" height="${box[1]}" rx="14" fill="#ffffff"/>${picture(logo, (qr ? x : x - box[0] / 2) + 12, H * 0.16 + 12, box[0] - 24, box[1] - 24)}`;
        y = H * 0.16 + box[1] + 24;
    }
    const name = textBlock(card.company || card.name || 'Tu negocio', { x, y, width, size: 50, lines: 2, bold: true, color: ink, anchor });
    body += name.svg + textBlock(caption, { x, y: y + name.height + 8, width, size: 27, lines: 3, color: ink, anchor }).svg;
    return svgRoot(W, H, body, bleed * 10);
}

/** Posiciones centradas en la hoja, con espacio para el margen de la impresora. */
export function gridPositions([pageW, pageH], [w, h]) {
    const columns = Math.max(1, Math.floor((pageW - 10) / w));
    const rows = Math.max(1, Math.floor((pageH - 10) / h));
    const [startX, startY] = [(pageW - columns * w) / 2, (pageH - rows * h) / 2];
    return Array.from({ length: columns * rows }, (_, index) => [startX + (index % columns) * w, startY + Math.floor(index / columns) * h]);
}

export const paperSizes = { letter: { label: 'Carta', mm: [215.9, 279.4] }, a4: { label: 'A4', mm: [210, 297] }, half: { label: 'Media carta', mm: [139.7, 215.9] }, a5: { label: 'A5', mm: [148, 210] }, table: { label: 'Tarjeta de mesa (10 × 15 cm)', mm: [100, 150] } };
