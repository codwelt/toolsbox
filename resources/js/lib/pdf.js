import { markRaw } from 'vue';
import { createCanvas, exportCanvas, isHeic, loadImage } from './images';

/**
 * PDF en el navegador: pdf.js muestra las páginas y pdf-lib crea los archivos nuevos.
 * Las dos librerías se descargan solo cuando alguien abre un archivo.
 */
const assets = import.meta.glob(['/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}', '/node_modules/pdfjs-dist/wasm/{jbig2,openjpeg,qcms_bg}.wasm'], { query: '?url', import: 'default', eager: true });

class PdfAssets {
    async fetch({ filename }) {
        const path = Object.keys(assets).find((item) => item.endsWith(`/${filename}`));
        if (!path) throw new Error(`No disponible: ${filename}`);
        return new Uint8Array(await (await fetch(assets[path])).arrayBuffer());
    }
}

let viewer;
function loadViewer() {
    viewer ??= Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.mjs?worker')])
        .then(([lib, { default: PdfWorker }]) => ({ lib, worker: new lib.PDFWorker({ port: new PdfWorker() }) }))
        .catch((error) => {
            viewer = undefined;
            throw error;
        });
    return viewer;
}
const loadEditor = () => import('@cantoo/pdf-lib');

/** Errores: PDF_PASSWORD (pide o rechaza la contraseña) y PDF_INVALID. */
export async function openPdf(file, password = '') {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { lib, worker } = await loadViewer();
    const task = lib.getDocument({ data: bytes.slice(), password, worker, BinaryDataFactory: PdfAssets, useWorkerFetch: false, standardFontDataUrl: '/', wasmUrl: '/', verbosity: 0 });
    try {
        const view = await task.promise;
        // markRaw: Vue rompería los campos privados de pdf.js al volver reactivo el objeto.
        return markRaw({ bytes, password, view, pages: view.numPages, close: () => task.destroy() });
    } catch (error) {
        task.destroy();
        throw new Error(error.name === 'PasswordException' ? 'PDF_PASSWORD' : 'PDF_INVALID');
    }
}

/** Dibuja una página. width en píxeles o scale (1 = 72 ppp); turn suma grados al giro propio de la página. */
export async function renderPage(pdf, number, { width, scale = 1, turn = 0, canvas = document.createElement('canvas') } = {}) {
    const page = await pdf.view.getPage(number);
    const rotation = (page.rotate + turn) % 360;
    const natural = page.getViewport({ scale: 1, rotation });
    const viewport = page.getViewport({ scale: width ? width / natural.width : scale, rotation });
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    await page.render({ canvas, viewport, background: '#ffffff' }).promise;
    page.cleanup();
    return { canvas, width: natural.width, height: natural.height };
}

/** Tamaño de la página en puntos, tal como se ve (con su giro). */
export async function pageSize(pdf, number) {
    const { width, height } = (await pdf.view.getPage(number)).getViewport({ scale: 1 });
    return { width, height };
}

async function editable(pdf, { flatten = false } = {}) {
    const { PDFDocument } = await loadEditor();
    const document = await PDFDocument.load(pdf.bytes, { password: pdf.password, updateMetadata: false });
    // Al copiar páginas se pierde el formulario: antes se fijan sus respuestas en la hoja.
    if (flatten) {
        try {
            if (document.getForm().getFields().length) document.getForm().flatten();
        } catch {
            // Formularios que la librería no entiende: se copian como estén.
        }
    }
    return document;
}

const toBlob = async (document) => new Blob([await document.save()], { type: 'application/pdf' });

/** parts: [{ pdf, pages: [{ number, turn }] }] en el orden final. */
export async function buildPdf(parts) {
    const { PDFDocument, degrees } = await loadEditor();
    const output = await PDFDocument.create();
    const sources = new Map();
    for (const { pdf, pages } of parts) {
        if (!sources.has(pdf)) sources.set(pdf, await editable(pdf, { flatten: true }));
        const copies = await output.copyPages(sources.get(pdf), pages.map((page) => page.number - 1));
        copies.forEach((page, index) => {
            if (pages[index].turn) page.setRotation(degrees((page.getRotation().angle + pages[index].turn) % 360));
            output.addPage(page);
        });
    }
    return toBlob(output);
}

/** Convierte «1-3, 5, 8-» en grupos de páginas. Devuelve null si algo no es válido. */
export function parseRanges(text, total) {
    const groups = [];
    for (const part of String(text).split(/[,;]+/).map((item) => item.trim()).filter(Boolean)) {
        const match = part.match(/^(\d+)?\s*(?:([-–])\s*(\d+)?)?$/);
        if (!match || (!match[1] && !match[3])) return null;
        const from = Number(match[1] || 1);
        const to = match[2] ? Number(match[3] || total) : from;
        if (from < 1 || to > total || from > to) return null;
        groups.push(Array.from({ length: to - from + 1 }, (_, index) => from + index));
    }
    return groups.length ? groups : null;
}

// -------------------- Comprimir --------------------
export const compressionLevels = {
    light: { label: 'Suave', side: 2200, quality: 0.8 },
    medium: { label: 'Recomendada', side: 1500, quality: 0.65 },
    strong: { label: 'Fuerte', side: 1000, quality: 0.5 },
    flat: { label: 'Máxima', dpi: 110, quality: 0.55 },
};

/** Deshace los filtros PNG que muchos programas aplican antes de comprimir una imagen. */
function unpredict(data, columns, channels) {
    const stride = columns * channels;
    const rows = Math.floor(data.length / (stride + 1));
    const output = new Uint8Array(rows * stride);
    for (let row = 0; row < rows; row++) {
        const type = data[row * (stride + 1)];
        for (let index = 0; index < stride; index++) {
            const position = row * stride + index;
            const left = index >= channels ? output[position - channels] : 0;
            const up = row ? output[position - stride] : 0;
            const corner = row && index >= channels ? output[position - stride - channels] : 0;
            let guess = 0;
            if (type === 1) guess = left;
            else if (type === 2) guess = up;
            else if (type === 3) guess = (left + up) >> 1;
            else if (type === 4) {
                const [a, b, c] = [Math.abs(up - corner), Math.abs(left - corner), Math.abs(left + up - 2 * corner)];
                guess = a <= b && a <= c ? left : b <= c ? up : corner;
            }
            output[position] = data[row * (stride + 1) + 1 + index] + guess;
        }
    }
    return output;
}

async function shrinkImages(pdf, { side, quality }, onProgress) {
    const { PDFArray, PDFName, PDFNumber, PDFRawStream, decodePDFRawStream } = await loadEditor();
    const document = await editable(pdf);
    const { context } = document;
    const name = (key) => PDFName.of(key);
    const images = context.enumerateIndirectObjects().filter(([, object]) => object instanceof PDFRawStream && object.dict.lookup(name('Subtype')) === name('Image') && object.contents.length > 15000);
    const number = (dict, key) => dict.lookup(name(key))?.asNumber?.() || 0;

    /** 1 = gris, 3 = RGB, 0 = otro espacio de color que no conviene tocar. */
    const channelsOf = (dict) => {
        let space = dict.lookup(name('ColorSpace'));
        if (space instanceof PDFArray && space.lookup(0) === name('ICCBased')) return { 1: 1, 3: 3 }[number(space.lookup(1).dict, 'N')] || 0;
        if (space instanceof PDFArray) space = space.lookup(0);
        return { '/DeviceGray': 1, '/CalGray': 1, '/DeviceRGB': 3, '/CalRGB': 3 }[String(space)] || 0;
    };

    for (const [index, [ref, stream]] of images.entries()) {
        onProgress?.(index / images.length);
        try {
            const { dict } = stream;
            if (String(dict.lookup(name('ImageMask'))) === 'true' || dict.has(name('Decode')) || dict.lookup(name('Mask')) instanceof PDFArray) continue;
            let filter = dict.lookup(name('Filter'));
            if (filter instanceof PDFArray) {
                if (filter.size() !== 1) continue;
                filter = filter.lookup(0);
            }
            const channels = channelsOf(dict);
            if (!channels) continue;
            let source;
            if (filter === name('DCTDecode')) {
                source = await createImageBitmap(new Blob([stream.contents], { type: 'image/jpeg' }), { imageOrientation: 'none' });
            } else if (filter === name('FlateDecode') && number(dict, 'BitsPerComponent') === 8) {
                const [width, height] = [number(dict, 'Width'), number(dict, 'Height')];
                let parms = dict.lookup(name('DecodeParms'));
                if (parms instanceof PDFArray) parms = parms.lookup(0);
                const predictor = parms ? number(parms, 'Predictor') || 1 : 1;
                if (predictor === 2 || width * height > 6e7) continue;
                let data = decodePDFRawStream(stream).decode();
                if (predictor >= 10) data = unpredict(data, width, channels);
                if (data.length < width * height * channels) continue;
                const pixels = new ImageData(width, height);
                for (let from = 0, to = 0; to < pixels.data.length; from += channels, to += 4) {
                    pixels.data[to] = data[from];
                    pixels.data[to + 1] = data[from + (channels === 3 ? 1 : 0)];
                    pixels.data[to + 2] = data[from + (channels === 3 ? 2 : 0)];
                    pixels.data[to + 3] = 255;
                }
                source = await createImageBitmap(pixels);
            } else continue;

            const scale = Math.min(1, side / Math.max(source.width, source.height));
            const { canvas, context: draw } = createCanvas(source.width * scale, source.height * scale);
            draw.drawImage(source, 0, 0, canvas.width, canvas.height);
            source.close();
            const { blob } = await exportCanvas(canvas, 'image/jpeg', quality);
            if (blob.size >= stream.contents.length * 0.95) continue;
            const copy = dict.clone(context);
            copy.set(name('Filter'), name('DCTDecode'));
            copy.set(name('ColorSpace'), name('DeviceRGB'));
            copy.set(name('BitsPerComponent'), PDFNumber.of(8));
            copy.set(name('Width'), PDFNumber.of(canvas.width));
            copy.set(name('Height'), PDFNumber.of(canvas.height));
            copy.delete(name('DecodeParms'));
            context.assign(ref, PDFRawStream.of(copy, new Uint8Array(await blob.arrayBuffer())));
        } catch {
            // Imagen que el navegador no puede leer: se conserva la original.
        }
    }
    return toBlob(document);
}

async function flattenPages(pdf, { dpi, quality }, onProgress) {
    const { PDFDocument } = await loadEditor();
    const output = await PDFDocument.create();
    for (let number = 1; number <= pdf.pages; number++) {
        onProgress?.((number - 1) / pdf.pages);
        const { canvas, width, height } = await renderPage(pdf, number, { scale: dpi / 72 });
        const { blob } = await exportCanvas(canvas, 'image/jpeg', quality);
        const image = await output.embedJpg(await blob.arrayBuffer());
        output.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
    }
    return toBlob(output);
}

/** Nunca devuelve un archivo más pesado que el original. */
export async function compressPdf(pdf, level, onProgress) {
    const settings = compressionLevels[level];
    const blob = await (settings.dpi ? flattenPages : shrinkImages)(pdf, settings, onProgress);
    return blob.size < pdf.bytes.length ? blob : null;
}

// -------------------- Peso exacto --------------------
const STEPS = 12;
const between = (from, to, step) => from * (to / from) ** (step / (STEPS - 1));
// De casi igual al original hasta el mínimo que todavía se lee.
const imageSteps = Array.from({ length: STEPS }, (_, step) => ({ side: Math.round(between(2800, 900, step)), quality: between(0.86, 0.48, step) }));
const flatSteps = Array.from({ length: STEPS }, (_, step) => ({ dpi: Math.round(between(200, 82, step)), quality: between(0.75, 0.42, step) }));
/** Desde este paso conviene revisar que el documento se lea bien. */
const LOW_STEP = 8;

/** Calcula cuánto pesaría el documento convertido en imágenes, midiendo unas pocas páginas repartidas. */
async function estimateFlat(pdf, settings) {
    const count = Math.min(4, pdf.pages);
    let total = 0;
    for (let index = 0; index < count; index++) {
        const { canvas } = await renderPage(pdf, 1 + Math.floor((index * pdf.pages) / count), { scale: settings.dpi / 72 });
        total += (await exportCanvas(canvas, 'image/jpeg', settings.quality)).blob.size + 300;
    }
    return (total / count) * pdf.pages;
}

/**
 * Baja el PDF hasta maxBytes con la mejor calidad que quepa.
 * Primero reduce solo las fotos; si no alcanza y allowFlat lo permite, convierte cada página en una imagen.
 * Devuelve { blob, fits, flat, low }. blob es null si el original no se pudo reducir. fits indica si el resultado cumple.
 */
export async function compressToSize(pdf, maxBytes, { allowFlat = true } = {}, onProgress) {
    const original = pdf.bytes.length;
    if (original <= maxBytes) return { blob: null, fits: true, flat: false, low: false };
    let smallest = { blob: null, fits: false, flat: false, low: false };
    const keep = (blob, flat, step) => {
        const result = { blob, fits: blob.size <= maxBytes, flat, low: step >= LOW_STEP };
        if (blob.size < (smallest.blob?.size ?? original)) smallest = result;
        return result;
    };

    // Guardar de nuevo a veces basta y no toca la calidad.
    const saved = keep(await toBlob(await editable(pdf)), false, 0);
    if (saved.fits) return saved;

    // Cuatro intentos encuentran el mejor de los doce pasos. Si el más fuerte no alcanza, no se prueban los demás.
    const attempts = 5;
    let done = 0;
    const attempt = async (step) => {
        const result = keep(await shrinkImages(pdf, imageSteps[step], (value) => onProgress?.(((done + value) / attempts) * (allowFlat ? 0.6 : 1))), false, step);
        done++;
        return result;
    };
    let best = await attempt(STEPS - 1);
    if (best.fits) {
        for (let low = 0, high = STEPS - 2; low <= high; ) {
            const middle = (low + high) >> 1;
            const result = await attempt(middle);
            if (result.fits) [best, high] = [result, middle - 1];
            else low = middle + 1;
        }
        return best;
    }
    if (!allowFlat) return smallest;

    let step = 0;
    for (let low = 0, high = STEPS - 1; low <= high; ) {
        const middle = (low + high) >> 1;
        if ((await estimateFlat(pdf, flatSteps[middle])) <= maxBytes) high = middle - 1;
        else low = middle + 1;
        step = Math.min(low, STEPS - 1);
    }
    for (; step < STEPS; step++) {
        const result = keep(await flattenPages(pdf, flatSteps[step], (value) => onProgress?.(0.6 + value * 0.4)), true, step);
        if (result.fits) return result;
    }
    return smallest;
}

// -------------------- Firmar --------------------
/** items: [{ page, x, y, width, height, image }] con medidas de 0 a 1 sobre la página tal como se ve. */
export async function stampPdf(pdf, items) {
    const { degrees } = await loadEditor();
    const document = await editable(pdf);
    const pages = document.getPages();
    const embedded = new Map();
    for (const item of items) {
        if (!embedded.has(item.image)) embedded.set(item.image, await document.embedPng(item.image));
        const view = await pdf.view.getPage(item.page);
        const viewport = view.getViewport({ scale: 1 });
        const [x, y] = viewport.convertToPdfPoint(item.x * viewport.width, (item.y + item.height) * viewport.height);
        pages[item.page - 1].drawImage(embedded.get(item.image), { x, y, width: item.width * viewport.width, height: item.height * viewport.height, rotate: degrees(view.rotate) });
    }
    return toBlob(document);
}

// -------------------- Imágenes a PDF --------------------
export const pageFormats = { a4: { label: 'A4', size: [595.28, 841.89] }, letter: { label: 'Carta', size: [612, 792] }, legal: { label: 'Oficio (legal)', size: [612, 1008] }, fit: { label: 'Del tamaño de la imagen', size: null } };

/** Las fotos con giro EXIF deben redibujarse, porque el PDF ignora ese dato. */
function hasExif(bytes) {
    for (let index = 2; index < Math.min(bytes.length, 65536) && bytes[index] === 0xff; index += 2 + bytes[index + 2] * 256 + bytes[index + 3]) if (bytes[index + 1] === 0xe1) return true;
    return false;
}

export async function imagesToPdf(files, { format, orientation, margin, quality }, onProgress) {
    const { PDFDocument } = await loadEditor();
    const document = await PDFDocument.create();
    for (const [index, file] of files.entries()) {
        onProgress?.(index / files.length);
        const bytes = new Uint8Array(await file.arrayBuffer());
        let image;
        if (quality === 'original' && !isHeic(file) && bytes[0] === 0xff && bytes[1] === 0xd8 && !hasExif(bytes)) image = await document.embedJpg(bytes).catch(() => null);
        if (!image) {
            const loaded = await loadImage(file);
            const limit = quality === 'original' ? 5000 : 1800;
            const scale = Math.min(1, limit / Math.max(loaded.width, loaded.height));
            const { canvas, context } = createCanvas(loaded.width * scale, loaded.height * scale);
            context.drawImage(loaded.image, 0, 0, canvas.width, canvas.height);
            loaded.release();
            const { blob } = await exportCanvas(canvas, 'image/jpeg', quality === 'original' ? 0.93 : 0.72);
            image = await document.embedJpg(await blob.arrayBuffer());
        }
        // Sin tamaño fijo, 96 píxeles de imagen equivalen a una pulgada.
        const natural = [image.width * 0.75, image.height * 0.75];
        let page = pageFormats[format].size || natural.map((side) => side + margin * 2);
        const wide = orientation === 'auto' ? image.width > image.height : orientation === 'landscape';
        if (pageFormats[format].size && wide) page = [page[1], page[0]];
        const scale = Math.min((page[0] - margin * 2) / image.width, (page[1] - margin * 2) / image.height);
        const [width, height] = [image.width * scale, image.height * scale];
        document.addPage(page).drawImage(image, { x: (page[0] - width) / 2, y: (page[1] - height) / 2, width, height });
    }
    return toBlob(document);
}
