/** Enlaces y texto de WhatsApp. */

// Países donde el 0 inicial forma parte del número también al llamar desde fuera.
const KEEPS_ZERO = new Set(['IT', 'SM', 'VA', 'CI', 'GA', 'CG', 'BJ']);
// Los números nacionales tienen como mucho 10 dígitos, salvo en estos indicativos.
const LONG_NATIONAL = new Set(['55', '54', '49', '86', '43', '62', '358']);

/** Número completo sin signos, como lo pide wa.me; vacío si no se escribió nada. */
export function internationalNumber(raw, country) {
    const value = String(raw || '').trim();
    let digits = value.replace(/\D/g, '');
    if (!digits) return '';
    if (value.startsWith('+')) return digits;
    if (digits.startsWith('00')) return digits.slice(2);

    const code = country.dialCode.replace(/\D/g, '');
    if (!KEEPS_ZERO.has(country.iso2)) digits = digits.replace(/^0+/, '');
    // Caribe: el indicativo +1 809 ya incluye el prefijo de zona que la gente escribe en su número.
    if (code.startsWith('1') && code.length === 4 && digits.length >= 10) return digits.length === 11 && digits[0] === '1' ? digits : `1${digits}`;
    if (digits.startsWith(code) && digits.length > (LONG_NATIONAL.has(code) ? 11 : 10)) return withoutMexicanOne(digits);
    return withoutMexicanOne(code + digits);
}

/** México dejó de usar el 1 después del 52 para celulares. */
const withoutMexicanOne = (digits) => (digits.length === 13 && digits.startsWith('521') ? `52${digits.slice(3)}` : digits);

/** Avisos sobre el número; null si parece correcto. */
export function numberWarning(number, country) {
    if (!number) return null;
    if (number.length < 8) return { text: 'El número parece demasiado corto.' };
    if (number.length > 15) return { text: 'El número tiene más de 15 dígitos: revisa si el indicativo está repetido.' };
    if (country.iso2 === 'AR' && number.startsWith('54') && !number.startsWith('549')) {
        return { text: 'Los celulares de Argentina llevan un 9 después del 54, sin el 15.', fix: `+549${number.slice(2)}`, label: 'Añadir el 9' };
    }
    return null;
}

export function whatsappLink(number, message, style = 'short') {
    const text = message ? encodeURIComponent(message) : '';
    if (style === 'api') {
        const query = [number && `phone=${number}`, text && `text=${text}`].filter(Boolean).join('&');
        return query ? `https://api.whatsapp.com/send?${query}` : '';
    }
    if (!number && !text) return '';
    return `https://wa.me/${number}${text ? `?text=${text}` : ''}`;
}

export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

/** Vista previa con el formato de WhatsApp. Escapa el texto antes de añadir etiquetas. */
export function formatMessage(message) {
    const blocks = [];
    const keep = (html) => `\u0000${blocks.push(html) - 1}\u0000`;
    const mark = (text, symbol, tag) => text.replace(new RegExp(`(^|[\\s.,;:!?¡¿("*_~>])\\${symbol}(?=\\S)([^\\${symbol}\\n]*?[^\\s\\${symbol}])\\${symbol}(?=$|[\\s.,;:!?)"*_~<])`, 'gm'), `$1<${tag}>$2</${tag}>`);
    let html = escapeHtml(message)
        .replace(/```([\s\S]+?)```/g, (_, code) => keep(`<code>${code}</code>`))
        .replace(/`([^`\n]+)`/g, (_, code) => keep(`<code>${code}</code>`))
        .replace(/https?:\/\/[^\s<]+/g, (url) => keep(`<u>${url}</u>`));
    html = mark(mark(mark(html, '*', 'strong'), '_', 'em'), '~', 's');
    return html.replace(/\u0000(\d+)\u0000/g, (_, index) => blocks[Number(index)]).replace(/\n/g, '<br>');
}

const ICON = '<svg width="24" height="24" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M13.601 2.326A7.854 7.854 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.933 7.933 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.898 7.898 0 0 0 13.6 2.326zM7.994 14.521a6.573 6.573 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.557 6.557 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592zm3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.729.729 0 0 0-.529.247c-.182.198-.691.677-.691 1.654 0 .977.71 1.916.81 2.049.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232z"/></svg>';

/** Botón listo para pegar en una web, sin depender de hojas de estilo externas. */
export function buttonHtml({ link, text, floating, side }) {
    const base = 'display:inline-flex;align-items:center;gap:8px;padding:12px 20px;border-radius:999px;background:#0b7a4b;color:#fff;font:600 16px/1.2 system-ui,sans-serif;text-decoration:none';
    const position = floating ? `;position:fixed;bottom:20px;${side}:20px;z-index:9999;box-shadow:0 4px 14px rgba(0,0,0,.25)` : '';
    const label = text.trim();
    return `<a href="${escapeHtml(link)}" target="_blank" rel="noopener"${label ? '' : ' aria-label="Escribir por WhatsApp"'} style="${base}${position}">${ICON}${label ? escapeHtml(label) : ''}</a>`;
}
