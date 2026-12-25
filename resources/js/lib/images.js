const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' };

const HEIC = /\.(heic|heif)$/i;

export function isHeic(file) {
    return /image\/hei[cf]/i.test(file.type) || HEIC.test(file.name || '');
}

/** Windows y algunos navegadores no informan el tipo de los HEIC. */
export function isImageFile(file) {
    return file.type.startsWith('image/') || isHeic(file);
}

/** Carga la imagen; falla (en lugar de quedarse esperando) si el archivo está dañado. */
export async function loadImage(file) {
    let source = file;
    if (isHeic(file)) {
        // Safari abre HEIC sin ayuda; en los demás navegadores se descarga el lector.
        try {
            return await openInBrowser(file);
        } catch {
            const { heicTo } = await import('heic-to');
            source = await heicTo({ blob: file, type: 'image/png' });
        }
    }
    return openInBrowser(source);
}

function openInBrowser(blob) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(blob);
        const image = new Image();
        image.onload = () => {
            // Un SVG sin medidas llega con tamaño 0 en algunos navegadores.
            const width = image.naturalWidth || 512;
            const height = image.naturalHeight || 512;
            resolve({ image, width, height, release: () => URL.revokeObjectURL(url) });
        };
        image.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('IMAGE_NOT_READABLE'));
        };
        image.src = url;
    });
}

export function createCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    const context = canvas.getContext('2d', { willReadFrequently: false });
    if (!context) throw new Error('CANVAS_TOO_LARGE');
    context.imageSmoothingQuality = 'high';
    return { canvas, context };
}

function toBlob(canvas, type, quality) {
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('IMAGE_NOT_EXPORTABLE'))), type, quality);
    });
}

function flatten(canvas, color) {
    const { canvas: flat, context } = createCanvas(canvas.width, canvas.height);
    context.fillStyle = color;
    context.fillRect(0, 0, flat.width, flat.height);
    context.drawImage(canvas, 0, 0);
    return flat;
}

/** PNG con paleta reducida: es la técnica que baja el peso de un PNG sin perder la transparencia. */
async function quantizedPng(canvas, quality) {
    const { default: UPNG } = await import('upng-js');
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    const colors = Math.max(8, Math.min(256, Math.round(quality * 300)));
    return new Blob([UPNG.encode([data.buffer], canvas.width, canvas.height, colors)], { type: 'image/png' });
}

/**
 * Exporta el canvas. quality va de 0 a 1; en PNG un valor menor que 1 reduce los colores.
 * La extensión sale del resultado real, por si el navegador entrega otro formato.
 */
export async function exportCanvas(canvas, type, quality = 0.92, { background = '#ffffff' } = {}) {
    let blob;
    if (type === 'image/jpeg') {
        blob = await toBlob(flatten(canvas, background), type, quality);
    } else if (type === 'image/avif') {
        const { default: encode } = await import('@jsquash/avif/encode');
        const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
        blob = new Blob([await encode(pixels, { quality: Math.round(quality * 100), speed: 8 })], { type });
    } else if (type === 'image/webp') {
        blob = await toBlob(canvas, type, quality);
        if (blob.type !== type) {
            // Safari no sabe escribir WebP.
            const { default: encode } = await import('@jsquash/webp/encode');
            const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
            blob = new Blob([await encode(pixels, { quality: Math.round(quality * 100) })], { type });
        }
    } else {
        blob = await toBlob(canvas, 'image/png');
        if (quality < 1) {
            const smaller = await quantizedPng(canvas, quality);
            if (smaller.size < blob.size) blob = smaller;
        }
    }

    return { blob, extension: EXTENSIONS[blob.type] || 'png' };
}

/** Busca la mejor calidad que no supere el peso pedido y, si no basta, reduce las dimensiones. */
export async function exportToSize(canvas, type, maxBytes, options) {
    let current = canvas;
    let best = null;

    for (let round = 0; round < 8; round++) {
        let low = 0.3;
        let high = 0.95;
        best = null;
        for (let step = 0; step < 6; step++) {
            const quality = (low + high) / 2;
            const result = await exportCanvas(current, type, quality, options);
            if (result.blob.size <= maxBytes) {
                best = result;
                low = quality;
            } else {
                high = quality;
            }
        }
        if (best) break;

        const smallest = await exportCanvas(current, type, 0.3, options);
        if (smallest.blob.size <= maxBytes) {
            best = smallest;
            break;
        }
        const scale = Math.min(0.85, Math.sqrt(maxBytes / smallest.blob.size));
        const { canvas: reduced, context } = createCanvas(current.width * scale, current.height * scale);
        context.drawImage(current, 0, 0, reduced.width, reduced.height);
        current = reduced;
        if (current.width < 16 || current.height < 16) break;
    }

    return best && { ...best, width: current.width, height: current.height };
}

/** Tipo de salida cuando se pide conservar el original y el navegador no puede escribirlo. */
export function writableType(file) {
    return EXTENSIONS[file.type] ? file.type : isHeic(file) ? 'image/jpeg' : 'image/png';
}

/** Foto reducida a JPEG para incrustarla en un documento: { data, width, height }. */
export async function photoData(file, max = 1100) {
    const { image, width, height, release } = await loadImage(file);
    const scale = Math.min(1, max / Math.max(width, height));
    const { canvas, context } = createCanvas(width * scale, height * scale);
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    release();
    return { data: canvas.toDataURL('image/jpeg', 0.78), width: canvas.width, height: canvas.height };
}
