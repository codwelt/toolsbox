import { contrast, readableOn } from './color';
import { safeHex, webUrl } from './saved';
import { escapeHtml } from './whatsapp';

const display = (url) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
const validEmail = (value) => (/^[^\s@<>"]+@[^\s@<>"]+$/.test(value.trim()) ? value.trim() : '');
const digits = (value) => value.replace(/[^\d+]/g, '');
const networks = { instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn', tiktok: 'TikTok', youtube: 'YouTube' };

/** Firma con tablas y estilos en línea, que es lo que respetan Gmail y Outlook. */
export function signatureHtml(data) {
    const accent = safeHex(data.accent);
    const strong = contrast(accent, '#ffffff') >= 4.5 ? accent : '#14282d';
    const size = [12, 14, 16].includes(Number(data.size)) ? Number(data.size) : 14;
    const font = 'font-family:Arial,Helvetica,sans-serif;';
    const text = `${font}font-size:${size}px;line-height:1.45;color:#333333;`;
    const link = (href, label, color = '#333333') => `<a href="${escapeHtml(href)}" style="color:${color};text-decoration:none;">${escapeHtml(label)}</a>`;
    const row = (content, style = '') => (content ? `<tr><td style="${text}${style}">${content}</td></tr>` : '');
    const separator = '&nbsp;&nbsp;|&nbsp;&nbsp;';

    const phone = data.phone.trim() && link(`tel:${digits(data.phone)}`, data.phone.trim());
    const whatsapp = data.whatsapp.replace(/\D/g, '') && link(`https://wa.me/${data.whatsapp.replace(/\D/g, '')}`, `WhatsApp ${data.whatsapp.trim()}`);
    const email = validEmail(data.email) && link(`mailto:${validEmail(data.email)}`, validEmail(data.email));
    const site = webUrl(data.website) && link(webUrl(data.website), display(webUrl(data.website)), strong);
    const social = Object.entries(networks).filter(([key]) => webUrl(data[key])).map(([key, label]) => link(webUrl(data[key]), label, strong)).join(separator);
    const button = data.buttonText.trim() && webUrl(data.buttonUrl) ? `<table cellpadding="0" cellspacing="0" border="0" role="presentation"><tr><td style="background-color:${accent};border-radius:4px;padding:8px 14px;${font}font-size:${size - 1}px;font-weight:bold;"><a href="${escapeHtml(webUrl(data.buttonUrl))}" style="color:${readableOn(accent)};text-decoration:none;">${escapeHtml(data.buttonText.trim())}</a></td></tr></table>` : '';
    const image = webUrl(data.image) ? `<img src="${escapeHtml(webUrl(data.image))}" alt="${escapeHtml(data.company || data.name)}" width="96" style="display:block;width:96px;height:auto;border:0;">` : '';
    const heading = `${row(escapeHtml(data.name), `font-size:${size + 4}px;font-weight:bold;color:${strong};`)}${row([data.role, data.company].filter((item) => item.trim()).map(escapeHtml).join(' · '))}`;
    const pairs = (items) => items.filter(Boolean).join(separator);
    const contacts = data.design === 'simple' ? row(pairs([phone, whatsapp, email, site]), 'padding-top:4px;') : `${row(pairs([phone, whatsapp]), 'padding-top:6px;')}${row(pairs([email, site]))}`;
    const rest = `${contacts}${row(escapeHtml(data.address))}${row(social, 'padding-top:6px;')}${row(button, 'padding-top:8px;')}`;
    const table = (content, style = '') => `<table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;${style}">${content}</table>`;

    let body;
    if (data.design === 'side') body = table(`<tr>${image ? `<td valign="top" style="padding-right:16px;">${image}</td>` : ''}<td valign="top" style="border-left:3px solid ${accent};padding-left:16px;">${table(heading + rest)}</td></tr>`);
    else if (data.design === 'stack') body = table(`${image ? `<tr><td style="padding-bottom:10px;">${image}</td></tr>` : ''}${heading}<tr><td style="padding-top:8px;border-bottom:2px solid ${accent};font-size:1px;line-height:1px;">&nbsp;</td></tr>${rest}`);
    else body = table(`${heading}${rest}${image ? `<tr><td style="padding-top:10px;">${image}</td></tr>` : ''}`);
    const note = data.note.trim() ? table(row(escapeHtml(data.note.trim()).replace(/\n/g, '<br>'), `padding-top:12px;font-size:11px;color:#666666;`), 'max-width:520px;') : '';
    return body + note;
}

export function signatureText(data) {
    return [data.name, [data.role, data.company].filter(Boolean).join(' · '), data.phone, data.whatsapp && `WhatsApp ${data.whatsapp}`, data.email, webUrl(data.website), data.address, ...Object.keys(networks).map((key) => webUrl(data[key])), data.note].filter((line) => line && line.trim()).join('\n');
}
