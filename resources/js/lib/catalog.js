import { contrast, readableOn } from './color';
import { cleanText } from './document';
import { emptyMenu, filledSections, newItem, newSection, pack, unpack } from './menu';
import { formatMoney, getCurrency } from './money';
import { mergeKnown, safeHex, webUrl } from './saved';
import { escapeHtml } from './whatsapp';

/** Catálogo con pedidos por WhatsApp. Usa las mismas secciones del menú digital, y cada producto puede llevar una foto. */
export const emptyCatalog = () => ({ ...emptyMenu(), accent: '#0a6b75' });
export const newProduct = (values = {}) => newItem({ image: '', ...values });
/** Solo imágenes publicadas con https. */
export const imageUrl = (value) => {
    const url = webUrl(value);
    return url.startsWith('https:') ? url : '';
};

export const encodeCatalog = (catalog) => pack(['c1', catalog.name, catalog.subtitle, catalog.phone, catalog.address, catalog.note, catalog.currency, safeHex(catalog.accent), filledSections(catalog).map((section) => [section.name, section.items.map((item) => [item.name, item.price ?? '', item.description, imageUrl(item.image)])])]);

export async function decodeCatalog(token) {
    const [version, name, subtitle, phone, address, note, currency, accent, sections] = await unpack(token);
    if (version !== 'c1' || !Array.isArray(sections)) throw new Error('CATALOG_NOT_READABLE');
    const catalog = emptyCatalog();
    mergeKnown(catalog, { name, subtitle, phone, address, note, currency, accent: safeHex(accent) });
    catalog.sections = sections.map(([title, items]) => newSection(String(title), items.map(([itemName, price, description, image]) => newProduct({ name: String(itemName), price: typeof price === 'number' ? price : null, description: String(description || ''), image: imageUrl(image) }))));
    return catalog;
}

// -------------------- PÁGINA --------------------
const css = (accent, ink) => `.ct{max-width:64rem;margin:0 auto;background:#fff;color:#1f2328;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;line-height:1.45;overflow-wrap:anywhere}.ct *{box-sizing:border-box}.ct p{margin:0}.ct-top{padding:1.75rem 1.25rem;text-align:center;background:${accent};color:${readableOn(accent)}}.ct-name{font-size:1.8rem;font-weight:800;line-height:1.15}.ct-body{padding:.5rem 1rem 2rem}.ct .ct-title{margin:1.5rem 0 .75rem;font-size:1.3rem;font-weight:800;color:${ink}}.ct-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,10rem),1fr));gap:.85rem;margin:0;padding:0;list-style:none}.ct-item{display:flex;flex-direction:column;overflow:hidden;border:1px solid #d9dee1;border-radius:.75rem}.ct-photo{display:block;width:100%;aspect-ratio:1;object-fit:cover;background:#f1f2f3}.ct-info{display:flex;flex:1;flex-direction:column;gap:.25rem;padding:.75rem}.ct-product{font-weight:700}.ct-text{font-size:.9rem;color:#565e66}.ct-price{margin-top:auto!important;padding-top:.35rem;font-weight:800}.ct-qty{display:flex;align-items:center;justify-content:space-between;gap:.5rem;margin-top:.5rem}.ct-qty button{width:2.75rem;height:2.75rem;border:1px solid ${ink};border-radius:.6rem;background:#fff;color:${ink};font:700 1.3rem/1 system-ui,sans-serif;cursor:pointer}.ct-qty button:disabled{opacity:.4;cursor:default}.ct-qty output{min-width:2ch;text-align:center;font-weight:800}.ct-end{padding:0 1.25rem 2rem;text-align:center;font-size:.92rem;color:#565e66}.ct-bar{position:sticky;bottom:0;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.75rem;padding:.85rem 1rem;background:#fff;border-top:1px solid #d9dee1;box-shadow:0 -6px 18px rgba(0,0,0,.1)}.ct-bar[hidden]{display:none}.ct-send{padding:.8rem 1.3rem;border-radius:.6rem;background:#0b6b3a;color:#fff;font-weight:700;text-decoration:none}`;

/** photos: { [id]: { data } } con las fotos del equipo; solo se incluyen en la vista previa y en los archivos. */
export function catalogMarkup(catalog, photos = {}) {
    const accent = safeHex(catalog.accent);
    const ink = contrast(accent, '#ffffff') >= 4.5 ? accent : '#1f2328';
    const e = escapeHtml;
    const phone = catalog.phone.replace(/\D/g, '');
    const product = (item) => {
        const source = photos[item.id]?.data || imageUrl(item.image);
        return `<li class="ct-item" data-name="${e(item.name)}" data-price="${item.price ?? ''}">${source ? `<img class="ct-photo" src="${e(source)}" alt="${e(item.name)}" loading="lazy" referrerpolicy="no-referrer">` : ''}<div class="ct-info"><p class="ct-product">${e(item.name)}</p>${item.description ? `<p class="ct-text">${e(item.description)}</p>` : ''}<p class="ct-price">${item.price === null ? 'Pregunta el precio' : e(formatMoney(item.price, catalog.currency))}</p>${phone ? `<div class="ct-qty"><button type="button" data-step="-1" disabled aria-label="Quitar ${e(item.name)}">−</button><output aria-label="Cantidad de ${e(item.name)}">0</output><button type="button" data-step="1" aria-label="Agregar ${e(item.name)}">+</button></div>` : ''}</div></li>`;
    };
    return `<style>${css(accent, ink)}</style><div class="ct"><div class="ct-top"><p class="ct-name" role="heading" aria-level="1">${e(catalog.name || 'Nuestro catálogo')}</p>${catalog.subtitle ? `<p>${e(catalog.subtitle)}</p>` : ''}</div><div class="ct-body">${filledSections(catalog).map((section) => `${section.name ? `<p class="ct-title" role="heading" aria-level="2">${e(section.name)}</p>` : ''}<ul class="ct-list">${section.items.map(product).join('')}</ul>`).join('')}</div>${catalog.address || catalog.note ? `<div class="ct-end">${catalog.address ? `<p>${e(catalog.address)}</p>` : ''}${catalog.note ? `<p>${e(catalog.note)}</p>` : ''}</div>` : ''}${phone ? '<div class="ct-bar" hidden><strong aria-live="polite"></strong><a class="ct-send" target="_blank" rel="noopener nofollow">Pedir por WhatsApp</a></div>' : ''}</div>`;
}

export const cartOptions = (catalog) => {
    const { symbol, decimals, comma } = getCurrency(catalog.currency);
    return { phone: catalog.phone.replace(/\D/g, ''), symbol, decimals, comma };
};

/**
 * Carrito: suma las cantidades y arma el mensaje. También se copia como texto dentro del archivo HTML,
 * así que no puede usar nada de fuera de la función.
 */
export function attachCart(root, options) {
    const bar = root.querySelector('.ct-bar');
    if (!bar) return;
    const money = (value) => {
        const [whole, cents] = value.toFixed(options.decimals).split('.');
        return options.symbol + ' ' + whole.replace(/\B(?=(\d{3})+$)/g, options.comma ? ',' : '.') + (cents ? (options.comma ? '.' : ',') + cents : '');
    };
    const products = Array.from(root.querySelectorAll('.ct-item'));
    const update = () => {
        const lines = [];
        let count = 0;
        let total = 0;
        let open = false;
        products.forEach((item) => {
            const quantity = Number(item.querySelector('output').textContent);
            if (!quantity) return;
            const price = item.dataset.price === '' ? null : Number(item.dataset.price);
            count += quantity;
            if (price === null) open = true;
            else total += price * quantity;
            lines.push('• ' + quantity + ' x ' + item.dataset.name + (price === null ? ' (precio por confirmar)' : ': ' + money(price * quantity)));
        });
        bar.hidden = !count;
        bar.querySelector('strong').textContent = count + (count === 1 ? ' producto' : ' productos') + (total ? ' · ' + money(total) : '');
        const text = ['Hola, quiero hacer este pedido:', ''].concat(lines, total ? ['', 'Total' + (open ? ' parcial' : '') + ': ' + money(total)] : []).join('\n');
        bar.querySelector('a').href = 'https://wa.me/' + options.phone + '?text=' + encodeURIComponent(text);
    };
    products.forEach((item) => {
        item.addEventListener('click', (event) => {
            const button = event.target.closest('[data-step]');
            if (!button) return;
            const output = item.querySelector('output');
            const next = Math.min(999, Math.max(0, Number(output.textContent) + Number(button.dataset.step)));
            output.textContent = String(next);
            item.querySelector('[data-step="-1"]').disabled = !next;
            update();
        });
    });
}

export const catalogPage = (catalog, photos) => `<!DOCTYPE html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${escapeHtml(catalog.name ? `Catálogo de ${catalog.name}` : 'Catálogo')}</title>\n<style>body{margin:0;background:#f1f2f3}</style>\n</head>\n<body>\n${catalogMarkup(catalog, photos)}\n<script>(${attachCart.toString()})(document,${JSON.stringify(cartOptions(catalog)).replace(/</g, '\\u003c')})</script>\n</body>\n</html>\n`;

// -------------------- PDF --------------------
export async function catalogPdf(catalog, photos, paper) {
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ unit: 'mm', format: paper, compress: true });
    const [W, H] = [pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight()];
    const accent = safeHex(catalog.accent);
    const ink = contrast(accent, '#ffffff') >= 4.5 ? accent : '#1f2328';
    const [margin, gap] = [14, 7];
    const width = (W - margin * 2 - gap) / 2;
    const font = (size, bold, color) => pdf.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color);
    const lines = (text, room) => pdf.splitTextToSize(cleanText(text), room);
    font(24, true, readableOn(accent));
    const title = lines(catalog.name || 'Nuestro catálogo', W - margin * 2);
    let y = 18 + title.length * 10 + (catalog.subtitle ? 6 : 0);
    pdf.setFillColor(accent).rect(0, 0, W, y, 'F');
    pdf.text(title, W / 2, 17, { align: 'center' });
    font(11, false, readableOn(accent));
    if (catalog.subtitle) pdf.text(lines(catalog.subtitle, W - margin * 2)[0], W / 2, 15 + title.length * 10, { align: 'center' });
    y += 10;
    const page = () => {
        pdf.addPage();
        y = margin;
    };
    for (const section of filledSections(catalog)) {
        const cards = section.items.map((item) => {
            const photo = photos[item.id];
            font(11, true, ink);
            const name = lines(item.name, width - 8);
            font(9, false, ink);
            const text = item.description ? lines(item.description, width - 8) : [];
            const scale = photo ? Math.min(width / photo.width, 62 / photo.height) : 0;
            const image = photo ? photo.height * scale : 0;
            return { item, photo, name, text, scale, image, height: image + name.length * 5 + text.length * 4 + 14 };
        });
        for (let index = 0; index < cards.length; index += 2) {
            const row = cards.slice(index, index + 2);
            const height = Math.max(...row.map((card) => card.height));
            const heading = !index && section.name ? 11 : 0;
            if (y + heading + height > H - margin && y > margin) page();
            if (heading) {
                font(14, true, ink);
                pdf.text(lines(section.name, W - margin * 2)[0], margin, y + 4);
                y += heading;
            }
            row.forEach((card, side) => {
                const x = margin + side * (width + gap);
                pdf.setDrawColor('#c9d1d4').setLineWidth(0.25).rect(x, y, width, height);
                if (card.photo) pdf.addImage(card.photo.data, 'JPEG', x + (width - card.photo.width * card.scale) / 2, y, card.photo.width * card.scale, card.image, undefined, 'FAST');
                let top = y + card.image + 6;
                font(11, true, '#1f2328');
                pdf.text(card.name, x + 4, top);
                top += card.name.length * 5;
                font(9, false, '#565e66');
                if (card.text.length) pdf.text(card.text, x + 4, top);
                font(12, true, ink);
                pdf.text(card.item.price === null ? 'Pregunta el precio' : cleanText(formatMoney(card.item.price, catalog.currency)), x + 4, y + height - 4);
            });
            y += height + gap;
        }
        y += 3;
    }
    font(9.5, false, '#565e66');
    const end = [catalog.phone && `Pedidos por WhatsApp: ${catalog.phone}`, catalog.address, catalog.note].filter(Boolean).flatMap((text) => lines(text, W - margin * 2));
    if (end.length) {
        if (y + end.length * 4.6 > H - margin) page();
        pdf.text(end, W / 2, y + 2, { align: 'center' });
    }
    pdf.setProperties({ title: cleanText(`Catálogo ${catalog.name}`) });
    return pdf.output('blob');
}
