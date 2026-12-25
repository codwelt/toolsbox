import { webUrl } from './saved';

const plain = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Minúsculas, sin tildes ni espacios: Analytics trata «Correo» y «correo» como fuentes distintas. */
export const cleanUtm = (value) => plain(String(value || '').replace(/(^|[^\p{L}])a[ñÑ]o(s?)(?!\p{L})/giu, '$1anio$2')).toLowerCase().trim().replace(/\s+/g, '_').replace(/[^\w.+-]/g, '');

export const utmChannels = [
    ['instagram', 'Instagram (bio)', 'instagram', 'social'], ['stories', 'Instagram (historias)', 'instagram', 'stories'], ['facebook', 'Facebook', 'facebook', 'social'],
    ['tiktok', 'TikTok', 'tiktok', 'social'], ['whatsapp', 'WhatsApp', 'whatsapp', 'messaging'], ['email', 'Correo', 'newsletter', 'email'],
    ['google', 'Google Ads', 'google', 'cpc'], ['meta', 'Anuncios de Meta', 'facebook', 'paid_social'], ['qr', 'QR impreso', 'qr', 'offline'],
].map(([key, label, source, medium]) => ({ key, label, source, medium }));

export function utmUrl(base, values, clean = true) {
    const href = webUrl(base);
    if (!href) return '';
    const url = new URL(href);
    for (const [name, value] of Object.entries(values)) {
        const text = clean ? cleanUtm(value) : String(value || '').trim();
        if (text) url.searchParams.set(`utm_${name}`, text);
        else url.searchParams.delete(`utm_${name}`);
    }
    return url.href;
}

// -------------------- SKU --------------------
/** Abrevia sin tildes: «Camiseta básica» → CAM (una palabra) o CB… según el largo pedido. */
export function skuCode(text, length = 3) {
    const words = plain(text).toUpperCase().replace(/[^A-Z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
    if (!words.length) return '';
    if (words.length === 1) return words[0].slice(0, length);
    const first = Math.max(1, length - words.length + 1);
    return (words[0].slice(0, first) + words.slice(1).map((word) => (/^\d+$/.test(word) ? word : word[0])).join('')).slice(0, Math.max(length, 2));
}

export function skuCombinations({ product, code, attributes, length, separator, serial, start }) {
    const lists = attributes.map(({ values }) => [...new Set(values.split(/[,\n;]/).map((value) => value.trim()).filter(Boolean))]).filter((values) => values.length);
    const combos = lists.reduce((all, values) => all.flatMap((combo) => values.map((value) => [...combo, value])), [[]]);
    // Valores distintos con la misma abreviatura (azul, azulado) se alargan hasta diferenciarse.
    const codes = lists.map((values) => {
        const map = new Map();
        for (const value of values) {
            let size = length;
            let short = skuCode(value, size);
            while ([...map.values()].includes(short) && size < 12) short = skuCode(value, ++size);
            for (let n = 2; [...map.values()].includes(short); n++) short = `${skuCode(value, length)}${n}`;
            map.set(value, short);
        }
        return map;
    });
    const root = plain(code).toUpperCase().replace(/[^A-Z0-9]/g, '') || skuCode(product, length);
    return combos.map((combo, index) => ({
        name: [product.trim(), ...combo].filter(Boolean).join(' / '),
        sku: [root, ...combo.map((value, position) => codes[position].get(value)), serial ? String((start ?? 1) + index).padStart(3, '0') : ''].filter(Boolean).join(separator),
    }));
}

// -------------------- NOMBRES --------------------
export const nameSectors = {
    comida: { label: 'Comida y restaurantes', words: ['Sabor', 'Fogón', 'Mesa', 'Sazón', 'Brasa', 'Cuchara', 'Canela', 'Maíz', 'Antojo', 'Horno'], places: ['Cocina', 'Casa', 'Bistró', 'Mesón', 'Parrilla'], roots: ['sabor', 'sazon', 'gusto', 'fogo', 'mesa'] },
    ropa: { label: 'Ropa y moda', words: ['Hilo', 'Trama', 'Percha', 'Lino', 'Puntada', 'Seda', 'Estilo', 'Costura', 'Telar', 'Vitrina'], places: ['Taller', 'Atelier', 'Boutique', 'Casa', 'Clóset'], roots: ['moda', 'trama', 'hilo', 'vesti', 'lino'] },
    belleza: { label: 'Belleza y cuidado', words: ['Brillo', 'Espejo', 'Aura', 'Bálsamo', 'Rizo', 'Piel', 'Esencia', 'Aroma', 'Pétalo', 'Calma'], places: ['Estudio', 'Salón', 'Spa', 'Casa', 'Espacio'], roots: ['bella', 'aura', 'piel', 'brilla', 'esen'] },
    tecnologia: { label: 'Tecnología', words: ['Código', 'Nodo', 'Red', 'Pulso', 'Dato', 'Lógica', 'Señal', 'Enlace', 'Circuito', 'Nube'], places: ['Lab', 'Estudio', 'Central', 'Fábrica', 'Grupo'], roots: ['codi', 'nodo', 'tecno', 'dato', 'logi'] },
    construccion: { label: 'Construcción e inmuebles', words: ['Cimiento', 'Muro', 'Obra', 'Viga', 'Plano', 'Terraza', 'Ladrillo', 'Umbral', 'Horizonte', 'Techo'], places: ['Constructora', 'Taller', 'Grupo', 'Estudio', 'Obras'], roots: ['constru', 'obra', 'muro', 'habi', 'terra'] },
    servicios: { label: 'Servicios profesionales', words: ['Norte', 'Puente', 'Clave', 'Rumbo', 'Criterio', 'Alianza', 'Brújula', 'Acuerdo', 'Impulso', 'Vértice'], places: ['Grupo', 'Consultores', 'Estudio', 'Asesores', 'Oficina'], roots: ['norte', 'clave', 'aseso', 'pro', 'rumbo'] },
    salud: { label: 'Salud y bienestar', words: ['Vital', 'Equilibrio', 'Aliento', 'Raíz', 'Bienestar', 'Latido', 'Armonía', 'Energía', 'Respiro', 'Cuidado'], places: ['Centro', 'Casa', 'Clínica', 'Espacio', 'Consultorio'], roots: ['vita', 'salu', 'bien', 'sana', 'vivo'] },
    mascotas: { label: 'Mascotas', words: ['Huella', 'Patas', 'Hocico', 'Cola', 'Ladrido', 'Bigote', 'Manada', 'Correa', 'Ronroneo', 'Peludo'], places: ['Casa', 'Club', 'Tienda', 'Rincón', 'Mundo'], roots: ['pata', 'huella', 'peludo', 'mascota', 'guau'] },
    tienda: { label: 'Tienda y otros', words: ['Bodega', 'Hallazgo', 'Rincón', 'Canasta', 'Vitrina', 'Detalle', 'Trueque', 'Mercado', 'Estante', 'Surtido'], places: ['Tienda', 'Casa', 'Almacén', 'Rincón', 'Mercado'], roots: ['tienda', 'merca', 'surti', 'todo', 'deta'] },
};
const QUALITIES = ['Norte', 'Sur', 'Alto', 'Nativo', 'Claro', 'Vivo', 'Franco', 'Urbano', 'Austral', 'Central', 'Mayor', 'Real'];
const ENDINGS = ['ia', 'eo', 'ika', 'ora', 'ium', 'ely', 'ana', 'ix', 'ando', 'azo'];
const title = (text) => text.charAt(0).toLocaleUpperCase('es') + text.slice(1);

/** Combina palabras del sector con las de la persona. random: función entre 0 y 1. */
export function businessNames({ sector, keyword, style, random, count = 24 }) {
    const { words, places, roots } = nameSectors[sector] || nameSectors.tienda;
    const pick = (list) => list[Math.floor(random() * list.length)];
    const own = keyword.split(/[,\n]/).map((word) => title(word.trim())).filter(Boolean);
    const joined = (text) => plain(text).toLowerCase().replace(/[^a-z0-9]/g, '');
    const makers = {
        descriptive: [() => `${pick(places)} ${pick(own.length ? own : words)}`, () => `${pick(own.length ? own : words)} y ${pick(words)}`, () => (own.length ? `${pick(own)} ${pick(places)}` : `${pick(places)} ${pick(words)}`)],
        compound: [() => title(joined(pick(own.length ? own : words)) + joined(pick(words))), () => `${pick(own.length ? own : words)} ${pick(QUALITIES)}`],
        invented: [() => title(joined(pick(own.length ? own : roots)).slice(0, 7).replace(/[aeiou]+$/, '') + pick(ENDINGS)), () => title(joined(pick(roots)).slice(0, 5) + joined(pick(own.length ? own : words)).slice(0, 4))],
    };
    const pool = style === 'all' ? Object.values(makers).flat() : makers[style];
    const found = new Set();
    for (let attempt = 0; attempt < count * 40 && found.size < count; attempt++) {
        const name = pick(pool)();
        const parts = name.toLowerCase().split(/ y | /);
        if (new Set(parts).size === parts.length && !/^(.+)\1$/.test(joined(name))) found.add(name);
    }
    return [...found];
}

export const domainLabel = (name) => plain(name).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 63);

const RDAP = { com: 'https://rdap.verisign.com/com/v1/domain/', co: 'https://rdap.registry.co/co/domain/' };
/** 'taken', 'free' o 'unknown'. Consulta el registro oficial de cada extensión. */
export async function domainStatus(label, extension) {
    try {
        const response = await fetch(`${RDAP[extension]}${label}.${extension}`, { signal: AbortSignal.timeout(8000) });
        return response.status === 404 ? 'free' : response.ok ? 'taken' : 'unknown';
    } catch {
        return 'unknown';
    }
}

// -------------------- RESEÑAS DE GOOGLE --------------------
/** Convierte el identificador hexadecimal de una dirección de Google Maps en un Place ID. */
export function featureToPlaceId(first, second) {
    const bytes = [0x0a, 0x12, 0x09, ...littleEndian(first), 0x11, ...littleEndian(second)];
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const littleEndian = (hex) => hex.padStart(16, '0').match(/../g).map((byte) => parseInt(byte, 16)).reverse();

/** Acepta el enlace de reseñas de Google, un Place ID o la dirección completa de Google Maps. */
export function reviewLink(input) {
    const text = String(input || '').trim();
    if (!text) return { link: '', error: '' };
    const place = (id) => ({ link: `https://search.google.com/local/writereview?placeid=${id}`, error: '' });
    if (/^[\w-]{20,}$/.test(text)) return place(text);
    const url = webUrl(text);
    if (!url) return { link: '', error: 'No reconocemos ese dato. Pega el enlace de tu negocio o su Place ID.' };
    const { hostname, searchParams, pathname } = new URL(url);
    if (hostname === 'g.page' && /\/review\/?$/.test(pathname)) return { link: url, error: '' };
    if (hostname === 'g.page') return { link: `${url.replace(/[?#].*$/, '').replace(/\/$/, '')}/review`, error: '' };
    if (/(^|\.)google\.[a-z.]+$/.test(hostname)) {
        const id = searchParams.get('placeid') || searchParams.get('query_place_id') || text.match(/place_id[:=]([\w-]{20,})/)?.[1];
        if (id && /^[\w-]{20,}$/.test(id)) return place(id);
        // La ficha abierta es la última pareja del enlace.
        const feature = [...decodeURIComponent(url).matchAll(/!1s0x([\da-f]{1,16}):0x([\da-f]{1,16})/gi)].at(-1);
        if (feature) return place(featureToPlaceId(feature[1], feature[2]));
        return { link: '', error: 'Ese enlace no identifica un negocio. Abre la ficha en Google Maps en un computador y copia la dirección completa.' };
    }
    if (/^(maps\.app\.goo\.gl|goo\.gl)$/.test(hostname)) return { link: '', error: 'Es un enlace corto. Ábrelo en el navegador de un computador y copia la dirección completa que aparece.' };
    return { link: '', error: 'Ese enlace no es de Google. Pega el de tu negocio en Google Maps.' };
}
