import { contrast, readableOn } from './color';
import { cleanText } from './document';
import { formatMoney, parseNumber } from './money';
import { mergeKnown, newId, safeHex } from './saved';
import { escapeHtml } from './whatsapp';

export const emptyMenu = () => ({ name: '', subtitle: '', phone: '', address: '', note: '', currency: 'COP', accent: '#7c2d12', sections: [] });
export const newItem = (values = {}) => ({ id: newId(), name: '', description: '', price: null, ...values });
export const newSection = (name = '', items = [newItem()]) => ({ id: newId(), name, items });

/** «# Entradas» abre una sección; cada plato va como «nombre; descripción; precio» o «nombre; precio». */
export function parseMenuList(text) {
    const sections = [];
    for (const raw of text.split('\n')) {
        const line = raw.trim();
        if (!line) continue;
        if (line.startsWith('#')) {
            sections.push(newSection(line.replace(/^#+\s*/, ''), []));
            continue;
        }
        if (!sections.length) sections.push(newSection('', []));
        const parts = line.split(/\s*[;\t|]\s*/);
        const price = parts.length > 1 && /^[^\p{L}]*\d[\d.,\s]*[^\p{L}]*$/u.test(parts.at(-1)) ? parseNumber(parts.pop()) : null;
        sections.at(-1).items.push(newItem({ name: parts[0], description: parts.slice(1).join('. '), price }));
    }
    return sections;
}

export const filledSections = (menu) => menu.sections.map((section) => ({ ...section, items: section.items.filter((item) => item.name.trim()) })).filter((section) => section.items.length);

// -------------------- ENLACE --------------------
const toBase64Url = (bytes) => btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** El contenido viaja comprimido después del #: el navegador no envía esa parte al servidor. */
export async function pack(data) {
    const { deflateSync, strToU8 } = await import('fflate');
    return toBase64Url(deflateSync(strToU8(JSON.stringify(data)), { level: 9 }));
}

export async function unpack(token) {
    const { Inflate, strFromU8 } = await import('fflate');
    const bytes = Uint8Array.from(atob(token.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0));
    let size = 0;
    const chunks = [];
    const inflate = new Inflate((chunk) => {
        size += chunk.length;
        if (size > 500000) throw new Error('MENU_TOO_LARGE');
        chunks.push(chunk);
    });
    inflate.push(bytes, true);
    const all = new Uint8Array(size);
    chunks.reduce((offset, chunk) => (all.set(chunk, offset), offset + chunk.length), 0);
    return JSON.parse(strFromU8(all));
}

export const encodeMenu = (menu) => pack([1, menu.name, menu.subtitle, menu.phone, menu.address, menu.note, menu.currency, safeHex(menu.accent), filledSections(menu).map((section) => [section.name, section.items.map((item) => [item.name, item.price ?? '', ...(item.description ? [item.description] : [])])])]);

export async function decodeMenu(token) {
    const [version, name, subtitle, phone, address, note, currency, accent, sections] = await unpack(token);
    if (version !== 1 || !Array.isArray(sections)) throw new Error('MENU_NOT_READABLE');
    const menu = emptyMenu();
    mergeKnown(menu, { name, subtitle, phone, address, note, currency, accent: safeHex(accent) });
    menu.sections = sections.map(([title, items]) => newSection(String(title), items.map(([itemName, price, description = '']) => newItem({ name: String(itemName), price: typeof price === 'number' ? price : null, description: String(description) }))));
    return menu;
}

// -------------------- PÁGINA --------------------
/** Contenido y estilos de la carta: se usa en la vista previa, en el enlace y en el archivo HTML. */
export function menuMarkup(menu) {
    const accent = safeHex(menu.accent, '#7c2d12');
    const ink = contrast(accent, '#ffffff') >= 4.5 ? accent : '#1f2328';
    const e = escapeHtml;
    const phone = menu.phone.replace(/\D/g, '');
    const price = (value) => (value === null ? '' : `<span class="mn-price">${e(formatMoney(value, menu.currency))}</span>`);
    return `<style>.mn{max-width:40rem;margin:0 auto;background:#fff;color:#1f2328;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;line-height:1.45;overflow-wrap:anywhere}.mn *{box-sizing:border-box}.mn-top{padding:2rem 1.25rem;text-align:center;background:${accent};color:${readableOn(accent)}}.mn-top p{margin:0}.mn-top .mn-name{font-size:1.9rem;font-weight:800;line-height:1.15}.mn-body{padding:.5rem 1.25rem 2rem}.mn-title{margin:1.6rem 0 .4rem;padding-bottom:.3rem;font-size:1.3rem;font-weight:800;color:${ink};border-bottom:2px solid ${accent}}.mn ul{margin:0;padding:0;list-style:none}.mn li{padding:.7rem 0;border-bottom:1px solid #e6e8ea}.mn-row{display:flex;justify-content:space-between;gap:1rem;font-weight:650}.mn-price{white-space:nowrap}.mn-text{margin:.15rem 0 0;font-size:.92rem;color:#565e66}.mn-end{padding:0 1.25rem 2rem;text-align:center;font-size:.92rem;color:#565e66}.mn-end p{margin:.4rem 0}.mn-order{display:inline-block;padding:.75rem 1.4rem;border-radius:.6rem;background:#0b6b3a;color:#fff;font-weight:700;text-decoration:none}</style><div class="mn"><div class="mn-top"><p class="mn-name" role="heading" aria-level="1">${e(menu.name || 'Nuestro menú')}</p>${menu.subtitle ? `<p>${e(menu.subtitle)}</p>` : ''}</div><div class="mn-body">${filledSections(menu).map((section) => `${section.name ? `<p class="mn-title" role="heading" aria-level="2">${e(section.name)}</p>` : ''}<ul>${section.items.map((item) => `<li><div class="mn-row"><span>${e(item.name)}</span>${price(item.price)}</div>${item.description ? `<p class="mn-text">${e(item.description)}</p>` : ''}</li>`).join('')}</ul>`).join('')}</div><div class="mn-end">${phone ? `<p><a class="mn-order" href="https://wa.me/${phone}?text=${encodeURIComponent('Hola, quiero hacer un pedido.')}" target="_blank" rel="noopener nofollow">Pedir por WhatsApp</a></p>` : ''}${menu.address ? `<p>${e(menu.address)}</p>` : ''}${menu.note ? `<p>${e(menu.note).replace(/\n/g, '<br>')}</p>` : ''}</div></div>`;
}

export const menuPage = (menu) => `<!DOCTYPE html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${escapeHtml(menu.name ? `Menú de ${menu.name}` : 'Menú')}</title>\n<style>body{margin:0;background:#f1f2f3}</style>\n</head>\n<body>\n${menuMarkup(menu)}\n</body>\n</html>\n`;

// -------------------- PDF --------------------
export async function menuPdf(menu, paper) {
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ unit: 'mm', format: paper, compress: true });
    const [W, H] = [pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight()];
    const accent = safeHex(menu.accent, '#7c2d12');
    const ink = contrast(accent, '#ffffff') >= 4.5 ? accent : '#1f2328';
    const margin = 18;
    let y = 0;
    const font = (size, bold, color) => pdf.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color);
    const ensure = (height) => {
        if (y + height > H - 16) {
            pdf.addPage();
            y = 18;
        }
    };
    const lines = (text, width) => pdf.splitTextToSize(cleanText(text), width);

    font(26, true, readableOn(accent));
    const title = lines(menu.name || 'Nuestro menú', W - margin * 2);
    const height = 20 + title.length * 11 + (menu.subtitle ? 7 : 0);
    pdf.setFillColor(accent).rect(0, 0, W, height, 'F');
    pdf.text(title, W / 2, 19, { align: 'center' });
    font(12, false, readableOn(accent));
    if (menu.subtitle) pdf.text(lines(menu.subtitle, W - margin * 2)[0], W / 2, 16 + title.length * 11, { align: 'center' });
    y = height + 10;

    for (const section of filledSections(menu)) {
        if (section.name) {
            ensure(24);
            font(15, true, ink);
            pdf.text(lines(section.name, W - margin * 2)[0], margin, y);
            pdf.setDrawColor(accent).setLineWidth(0.5).line(margin, y + 2.5, W - margin, y + 2.5);
            y += 10;
        }
        for (const item of section.items) {
            const price = item.price === null ? '' : cleanText(formatMoney(item.price, menu.currency));
            font(11, true, '#1f2328');
            const priceWidth = price ? pdf.getTextWidth(price) + 6 : 0;
            const name = lines(item.name, W - margin * 2 - priceWidth);
            font(9.5, false, '#565e66');
            const description = item.description ? lines(item.description, W - margin * 2 - 28) : [];
            ensure(name.length * 5.2 + description.length * 4.4 + 4);
            font(11, true, '#1f2328');
            pdf.text(name, margin, y);
            if (price) pdf.text(price, W - margin, y, { align: 'right' });
            y += name.length * 5.2;
            font(9.5, false, '#565e66');
            if (description.length) pdf.text(description, margin, y - 0.4);
            y += description.length * 4.4 + 3;
        }
        y += 4;
    }
    font(9.5, false, '#565e66');
    const end = [menu.address, menu.phone && `WhatsApp ${menu.phone}`, menu.note].filter(Boolean).flatMap((text) => lines(text, W - margin * 2));
    if (end.length) {
        ensure(end.length * 4.6);
        pdf.text(end, W / 2, y, { align: 'center' });
    }
    pdf.setProperties({ title: cleanText(`Menú ${menu.name}`) });
    return pdf.output('blob');
}
