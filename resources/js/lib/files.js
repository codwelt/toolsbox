/** Tamaño legible: 1,5 MB. */
export function formatBytes(bytes) {
    if (!Number.isFinite(bytes)) return '';
    if (bytes < 1024) return `${bytes} B`;
    const units = ['KB', 'MB', 'GB'];
    const power = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length);
    const value = bytes / 1024 ** power;
    return `${value.toLocaleString('es', { maximumFractionDigits: value < 10 ? 2 : 1 })} ${units[power - 1]}`;
}

export function baseName(name) {
    return String(name || 'archivo').split(/[\\/]/).pop().replace(/\.[^.]+$/, '') || 'archivo';
}

export function downloadBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function downloadText(text, name, type = 'text/plain') {
    downloadBlob(new Blob([text], { type: `${type};charset=utf-8` }), name);
}

/** Evita que dos archivos con el mismo nombre se pisen dentro del ZIP. */
export function uniqueNames(names) {
    const used = new Set();
    return names.map((name) => {
        const dot = name.lastIndexOf('.');
        const [base, extension] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
        let candidate = name;
        for (let i = 2; used.has(candidate.toLowerCase()); i++) candidate = `${base}-${i}${extension}`;
        used.add(candidate.toLowerCase());
        return candidate;
    });
}

/** items: [{ name, blob }] */
export async function createZip(items) {
    const { zip } = await import('fflate');
    const names = uniqueNames(items.map((item) => item.name));
    const entries = {};
    for (const [index, item] of items.entries()) {
        entries[names[index]] = new Uint8Array(await item.blob.arrayBuffer());
    }
    return new Promise((resolve, reject) => {
        // Las imágenes ya están comprimidas: nivel 0 es más rápido y pesa igual.
        zip(entries, { level: 0 }, (error, data) => (error ? reject(error) : resolve(new Blob([data], { type: 'application/zip' }))));
    });
}

export async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        return false;
    }
}
