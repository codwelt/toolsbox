const escapeXml = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
const round = (value) => Number(value.toFixed(3));

function roundedRect(x, y, size, radius) {
    if (!radius) return `M${x} ${y}h${size}v${size}h${-size}z`;
    const r = radius;
    const side = round(size - 2 * r);
    return `M${round(x + r)} ${y}h${side}a${r} ${r} 0 0 1 ${r} ${r}v${side}a${r} ${r} 0 0 1 ${-r} ${r}h${-side}a${r} ${r} 0 0 1 ${-r} ${-r}v${-side}a${r} ${r} 0 0 1 ${r} ${-r}z`;
}

function modulePath(dark, x, y, shape) {
    if (shape === 'dots') return roundedRect(x, y, 1, 0.5); // más pequeños, muchos lectores no los reconocen
    if (shape === 'square') return `M${x} ${y}h1v1h-1z`;
    // Redondeado: solo se curvan las esquinas que no tocan otro módulo.
    const up = dark(x, y - 1);
    const down = dark(x, y + 1);
    const left = dark(x - 1, y);
    const right = dark(x + 1, y);
    const corner = (a, b) => (a || b ? 0 : 0.5);
    const [tl, tr, br, bl] = [corner(up, left), corner(up, right), corner(down, right), corner(down, left)];
    const arc = (r, dx, dy) => (r ? `a${r} ${r} 0 0 1 ${dx * r} ${dy * r}` : '');
    return `M${x + tl} ${y}h${1 - tl - tr}${arc(tr, 1, 1)}v${1 - tr - br}${arc(br, -1, 1)}h${-(1 - br - bl)}${arc(bl, -1, -1)}v${-(1 - bl - tl)}${arc(tl, 1, -1)}z`;
}

/**
 * Dibuja el código como SVG. Devuelve también la zona del logo, en proporción al ancho y al alto,
 * para poder colocarlo encima al exportar como imagen.
 */
export function buildQrSvg(modules, options) {
    const { margin, shape, eyeShape, color, eyeColor, gradient, background, logo, logoSize, caption, captionColor, captionBackground } = options;
    const count = modules.size;
    const width = count + margin * 2;
    const captionHeight = caption ? Math.max(4, width * 0.16) : 0;
    const height = width + captionHeight;

    const cleared = logo ? Math.ceil((count * logoSize) / 100) + 1 : 0;
    const start = Math.floor((count - cleared) / 2);
    const isLogo = (x, y) => cleared && x >= start && x < start + cleared && y >= start && y < start + cleared;
    const isEye = (x, y) => (x < 7 && y < 7) || (x >= count - 7 && y < 7) || (x < 7 && y >= count - 7);
    const dark = (x, y) => x >= 0 && y >= 0 && x < count && y < count && !isEye(x, y) && !isLogo(x, y) && Boolean(modules.get(y, x));

    let body = '';
    for (let y = 0; y < count; y++) {
        for (let x = 0; x < count; x++) {
            if (!dark(x, y)) continue;
            if (shape === 'square') {
                let run = 1;
                while (dark(x + run, y)) run++;
                body += `M${x} ${y}h${run}v1h${-run}z`;
                x += run - 1;
            } else {
                body += modulePath(dark, x, y, shape);
            }
        }
    }

    const outer = { square: 0, rounded: 2, circle: 3.5 }[eyeShape];
    const inner = { square: 0, rounded: 1.2, circle: 2.5 }[eyeShape];
    const core = { square: 0, rounded: 0.9, circle: 1.5 }[eyeShape];
    let eyes = '';
    for (const [x, y] of [[0, 0], [count - 7, 0], [0, count - 7]]) {
        eyes += roundedRect(x, y, 7, outer) + roundedRect(x + 1, y + 1, 5, inner) + roundedRect(x + 2, y + 2, 3, core);
    }

    const stops = gradient && `<stop offset="0" stop-color="${gradient.from}"/><stop offset="1" stop-color="${gradient.to}"/>`;
    const definition = !gradient
        ? ''
        : gradient.type === 'radial'
          ? `<defs><radialGradient id="g" gradientUnits="userSpaceOnUse" cx="${count / 2}" cy="${count / 2}" r="${round(count * 0.7)}">${stops}</radialGradient></defs>`
          : `<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${count}" y2="${count}">${stops}</linearGradient></defs>`;
    const paint = gradient ? 'url(#g)' : color;

    const logoBox = cleared
        ? { x: margin + start + 0.5, y: margin + start + 0.5, size: cleared - 1 }
        : null;
    const captionSvg = caption
        ? `<rect x="0" y="${width}" width="${width}" height="${round(captionHeight)}" fill="${captionBackground}"/><text x="${width / 2}" y="${round(width + captionHeight / 2)}" fill="${captionColor}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${round(Math.min(captionHeight * 0.55, (width * 1.6) / caption.length))}" text-anchor="middle" dominant-baseline="central">${escapeXml(caption)}</text>`
        : '';

    const svg = (withLogo, pixels) =>
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${round(height)}" width="${pixels}" height="${Math.round((pixels * height) / width)}"${shape === 'square' && eyeShape === 'square' ? ' shape-rendering="crispEdges"' : ''}>${definition}${background ? `<rect width="${width}" height="${round(height)}" fill="${background}"/>` : ''}<g transform="translate(${margin} ${margin})"><path fill="${paint}" d="${body}"/><path fill="${eyeColor || paint}" fill-rule="evenodd" d="${eyes}"/></g>${withLogo && logoBox ? `<image href="${logo}" x="${logoBox.x}" y="${logoBox.y}" width="${logoBox.size}" height="${logoBox.size}" preserveAspectRatio="xMidYMid meet"/>` : ''}${captionSvg}</svg>`;

    return { svg, width, height, logoBox };
}

export function drawSvg(svg) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('SVG_NOT_READABLE'));
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    });
}

// -------------------- CONTENIDO --------------------
const escapeWifi = (value) => String(value || '').replace(/([\\;,:"])/g, '\\$1');
const escapeCard = (value) => String(value || '').trim().replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');

function utc(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : `${date.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`;
}

/** Texto que se guarda en el código; vacío si faltan datos imprescindibles. */
export function buildContent(type, d) {
    const query = (values) => {
        const parts = Object.entries(values).filter(([, value]) => value).map(([key, value]) => `${key}=${encodeURIComponent(value)}`);
        return parts.length ? `?${parts.join('&')}` : '';
    };
    switch (type) {
        case 'url': {
            const url = d.url.trim();
            return url && !/^[a-z][a-z\d+.-]*:/i.test(url) ? `https://${url}` : url;
        }
        case 'text':
            return d.text;
        case 'whatsapp': {
            const number = d.waNumber.replace(/\D/g, '');
            return number && `https://wa.me/${number}${query({ text: d.waMessage })}`;
        }
        case 'wifi': {
            if (!d.ssid) return '';
            const password = d.security === 'nopass' ? '' : `P:${escapeWifi(d.password)};`;
            return `WIFI:T:${d.security};S:${escapeWifi(d.ssid)};${password}${d.hidden ? 'H:true;' : ''};`;
        }
        case 'vcard': {
            if (!d.firstName && !d.lastName && !d.org) return '';
            const e = escapeCard;
            return [
                'BEGIN:VCARD', 'VERSION:3.0', `N:${e(d.lastName)};${e(d.firstName)};;;`,
                `FN:${e([d.firstName, d.lastName].filter(Boolean).join(' ') || d.org)}`,
                d.org && `ORG:${e(d.org)}`, d.jobTitle && `TITLE:${e(d.jobTitle)}`,
                d.mobile && `TEL;TYPE=CELL:${d.mobile.trim()}`, d.workPhone && `TEL;TYPE=WORK:${d.workPhone.trim()}`,
                d.cardEmail && `EMAIL:${d.cardEmail.trim()}`, d.cardUrl && `URL:${d.cardUrl.trim()}`,
                d.address && `ADR;TYPE=WORK:;;${e(d.address)};;;;`, d.note && `NOTE:${e(d.note)}`, 'END:VCARD',
            ].filter(Boolean).join('\n');
        }
        case 'email':
            return d.emailTo && `mailto:${d.emailTo.trim()}${query({ subject: d.emailSubject, body: d.emailBody })}`;
        case 'phone':
            return d.phone && `tel:${d.phone.replace(/[^\d+*#]/g, '')}`;
        case 'sms':
            return d.smsNumber && `SMSTO:${d.smsNumber.replace(/[^\d+]/g, '')}:${d.smsMessage}`;
        case 'location': {
            const place = d.lat && d.lng ? `${d.lat},${d.lng}` : d.place;
            return place && `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
        }
        case 'event': {
            const start = utc(d.eventStart);
            if (!d.eventTitle || !start) return '';
            return [
                'BEGIN:VEVENT', `SUMMARY:${escapeCard(d.eventTitle)}`, `DTSTART:${start}`, utc(d.eventEnd) && `DTEND:${utc(d.eventEnd)}`,
                d.eventPlace && `LOCATION:${escapeCard(d.eventPlace)}`, d.eventNotes && `DESCRIPTION:${escapeCard(d.eventNotes)}`, 'END:VEVENT',
            ].filter(Boolean).join('\n');
        }
        default:
            return '';
    }
}

export const contentTypes = [
    { value: 'url', label: 'Enlace', fields: [{ key: 'url', label: 'Enlace de destino', type: 'url', placeholder: 'https://...' }] },
    { value: 'whatsapp', label: 'WhatsApp', fields: [{ key: 'waNumber', label: 'Número con indicativo', type: 'tel', placeholder: '573001234567' }, { key: 'waMessage', label: 'Mensaje', type: 'textarea' }] },
    {
        value: 'wifi', label: 'WiFi', fields: [
            { key: 'ssid', label: 'Nombre de la red', half: true },
            { key: 'security', label: 'Seguridad', half: true, options: [['WPA', 'WPA, WPA2 o WPA3'], ['WEP', 'WEP'], ['nopass', 'Sin contraseña']] },
            { key: 'password', label: 'Contraseña', secret: true, unless: ['security', 'nopass'] },
            { key: 'hidden', label: 'Red oculta', type: 'checkbox' },
        ],
    },
    {
        value: 'vcard', label: 'Contacto', fields: [
            { key: 'firstName', label: 'Nombre', half: true }, { key: 'lastName', label: 'Apellido', half: true },
            { key: 'mobile', label: 'Celular', type: 'tel', half: true }, { key: 'workPhone', label: 'Teléfono del trabajo', type: 'tel', half: true },
            { key: 'cardEmail', label: 'Correo', type: 'email', half: true }, { key: 'cardUrl', label: 'Sitio web', type: 'url', half: true },
            { key: 'org', label: 'Empresa', half: true }, { key: 'jobTitle', label: 'Cargo', half: true },
            { key: 'address', label: 'Dirección' }, { key: 'note', label: 'Nota' },
        ],
    },
    { value: 'text', label: 'Texto', fields: [{ key: 'text', label: 'Texto', type: 'textarea' }] },
    { value: 'email', label: 'Correo', fields: [{ key: 'emailTo', label: 'Para', type: 'email' }, { key: 'emailSubject', label: 'Asunto' }, { key: 'emailBody', label: 'Mensaje', type: 'textarea' }] },
    { value: 'phone', label: 'Teléfono', fields: [{ key: 'phone', label: 'Número con indicativo', type: 'tel' }] },
    { value: 'sms', label: 'SMS', fields: [{ key: 'smsNumber', label: 'Número con indicativo', type: 'tel' }, { key: 'smsMessage', label: 'Mensaje', type: 'textarea' }] },
    { value: 'location', label: 'Ubicación', fields: [{ key: 'place', label: 'Dirección o lugar' }, { key: 'lat', label: 'Latitud (opcional)', half: true }, { key: 'lng', label: 'Longitud (opcional)', half: true }] },
    {
        value: 'event', label: 'Evento', fields: [
            { key: 'eventTitle', label: 'Título' }, { key: 'eventStart', label: 'Inicio', type: 'datetime-local', half: true }, { key: 'eventEnd', label: 'Fin', type: 'datetime-local', half: true },
            { key: 'eventPlace', label: 'Lugar' }, { key: 'eventNotes', label: 'Descripción', type: 'textarea' },
        ],
    },
];
