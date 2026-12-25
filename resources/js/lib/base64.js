export function encodeBytes(bytes) {
    let binary = '';
    // Por tramos: pasar millones de argumentos de una vez desborda la pila.
    for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(binary);
}

export const toUrlSafe = (value) => value.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function decodeBytes(value) {
    const prefix = value.trim().match(/^data:([^;,]*)[^,]*;base64,/i);
    const clean = value.trim().replace(/^data:[^,]*,/i, '').replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
    const bytes = Uint8Array.from(atob(clean), (char) => char.charCodeAt(0));
    return { bytes, type: prefix?.[1] || '' };
}

const SIGNATURES = [
    ['89504e47', 'image/png', 'png'], ['ffd8ff', 'image/jpeg', 'jpg'], ['47494638', 'image/gif', 'gif'], ['25504446', 'application/pdf', 'pdf'],
    ['504b0304', 'application/zip', 'zip'], ['424d', 'image/bmp', 'bmp'], ['00000100', 'image/x-icon', 'ico'], ['1f8b', 'application/gzip', 'gz'],
    ['494433', 'audio/mpeg', 'mp3'], ['fffb', 'audio/mpeg', 'mp3'], ['774f4632', 'font/woff2', 'woff2'], ['4f676753', 'audio/ogg', 'ogg'],
];

/** Reconoce el tipo de archivo por sus primeros bytes. */
export function detectFile(bytes, declared = '') {
    const hex = Array.from(bytes.subarray(0, 12), (byte) => byte.toString(16).padStart(2, '0')).join('');
    const ascii = String.fromCharCode(...bytes.subarray(0, 16));
    if (ascii.startsWith('RIFF')) return ascii.slice(8, 12) === 'WEBP' ? { type: 'image/webp', extension: 'webp' } : { type: 'audio/wav', extension: 'wav' };
    if (ascii.slice(4, 8) === 'ftyp') return /avif/.test(ascii) ? { type: 'image/avif', extension: 'avif' } : /heic|mif1/.test(ascii) ? { type: 'image/heic', extension: 'heic' } : { type: 'video/mp4', extension: 'mp4' };
    const found = SIGNATURES.find(([signature]) => hex.startsWith(signature));
    if (found) return { type: found[1], extension: found[2] };
    if (/svg/.test(declared) || /^\s*(<\?xml[^>]*>\s*)?<svg/i.test(new TextDecoder().decode(bytes.subarray(0, 300)))) return { type: 'image/svg+xml', extension: 'svg' };
    return declared ? { type: declared, extension: declared.split('/').pop().replace(/[^a-z\d]/gi, '') || 'bin' } : null;
}
