import { createCanvas } from './images';

/*
 * Recorte de fondo dentro del navegador.
 * - Modelo: U²-Net-p (Apache-2.0), publicado por el proyecto rembg.
 * - ort-runtime.bin: ort-wasm-simd-threaded.wasm de onnxruntime-web comprimido con gzip. Debe ser de
 *   la misma versión que indica package.json; se regenera con `npm run build:ai-runtime`.
 */
const SIDE = 320;
let sessionPromise = null;

async function download(url, onBytes) {
    const response = await fetch(url);
    if (!response.ok) throw new Error('MODEL_NOT_AVAILABLE');
    const reader = response.body.getReader();
    const chunks = [];
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        onBytes(value.length);
    }
    return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

async function gunzip(bytes) {
    // Si el servidor ya lo descomprimió, llega con la cabecera de WebAssembly.
    if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function createSession(onProgress) {
    const [ort, { default: runtimeUrl }, { default: modelUrl }] = await Promise.all([
        import('onnxruntime-web/wasm'),
        import('../../models/ort-runtime.bin?url'),
        import('../../models/u2netp.onnx?url'),
    ]);
    let received = 0;
    const total = __AI_DOWNLOAD_BYTES__;
    const track = (bytes) => {
        received += bytes;
        onProgress(Math.min(100, Math.round((received / total) * 100)));
    };
    const [runtime, model] = await Promise.all([download(runtimeUrl, track), download(modelUrl, track)]);
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmBinary = await gunzip(runtime);
    return { ort, session: await ort.InferenceSession.create(model, { executionProviders: ['wasm'] }) };
}

/** Descarga el modelo una sola vez por visita; el navegador lo guarda en caché. */
export function loadModel(onProgress = () => {}) {
    sessionPromise ??= createSession(onProgress).catch((error) => {
        sessionPromise = null;
        throw error;
    });
    return sessionPromise;
}

function boxBlur(source, width, height, radius) {
    const pass = (input, w, h) => {
        // Media en horizontal y resultado transpuesto: dos pasadas equivalen a un filtro cuadrado.
        const output = new Float32Array(input.length);
        for (let y = 0; y < h; y++) {
            let sum = 0;
            let count = 0;
            for (let x = -radius; x < w; x++) {
                if (x + radius < w) {
                    sum += input[y * w + x + radius];
                    count++;
                }
                if (x - radius - 1 >= 0) {
                    sum -= input[y * w + x - radius - 1];
                    count--;
                }
                if (x >= 0) output[x * h + y] = sum / count;
            }
        }
        return output;
    };
    return pass(pass(source, width, height), height, width);
}

/** Filtro guiado: ajusta la máscara de baja resolución a los bordes reales de la foto. */
function guidedFilter(guide, mask, width, height, radius, epsilon) {
    const product = (a, b) => a.map((value, index) => value * b[index]);
    const meanGuide = boxBlur(guide, width, height, radius);
    const meanMask = boxBlur(mask, width, height, radius);
    const meanBoth = boxBlur(product(guide, mask), width, height, radius);
    const meanSquare = boxBlur(product(guide, guide), width, height, radius);
    const a = new Float32Array(mask.length);
    const b = new Float32Array(mask.length);
    for (let i = 0; i < mask.length; i++) {
        a[i] = (meanBoth[i] - meanGuide[i] * meanMask[i]) / (meanSquare[i] - meanGuide[i] ** 2 + epsilon);
        b[i] = meanMask[i] - a[i] * meanGuide[i];
    }
    const meanA = boxBlur(a, width, height, radius);
    const meanB = boxBlur(b, width, height, radius);
    return meanA.map((value, index) => value * guide[index] + meanB[index]);
}

function pixels(source, width, height) {
    const { canvas, context } = createCanvas(width, height);
    context.drawImage(source, 0, 0, width, height);
    return context.getImageData(0, 0, canvas.width, canvas.height);
}

/** Devuelve un canvas del tamaño de la foto cuyo canal alfa es la máscara del objeto. */
export async function aiMask(source, onProgress) {
    const { ort, session } = await loadModel(onProgress);
    const { data } = pixels(source, SIDE, SIDE);

    const area = SIDE * SIDE;
    const input = new Float32Array(area * 3);
    let max = 1;
    for (let i = 0; i < data.length; i++) if (i % 4 !== 3 && data[i] > max) max = data[i];
    const mean = [0.485, 0.456, 0.406];
    const deviation = [0.229, 0.224, 0.225];
    for (let i = 0; i < area; i++) {
        for (let c = 0; c < 3; c++) input[c * area + i] = (data[i * 4 + c] / max - mean[c]) / deviation[c];
    }

    const output = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, SIDE, SIDE]) });
    const raw = output[session.outputNames[0]].data;
    let low = Infinity;
    let high = -Infinity;
    for (const value of raw) {
        if (value < low) low = value;
        if (value > high) high = value;
    }

    const { canvas: small, context: smallContext } = createCanvas(SIDE, SIDE);
    const smallImage = smallContext.createImageData(SIDE, SIDE);
    for (let i = 0; i < area; i++) smallImage.data[i * 4 + 3] = (255 * (raw[i] - low)) / (high - low || 1);
    smallContext.putImageData(smallImage, 0, 0);

    const ratio = Math.min(1, 1024 / Math.max(source.width, source.height));
    const width = Math.max(1, Math.round(source.width * ratio));
    const height = Math.max(1, Math.round(source.height * ratio));
    const photo = pixels(source, width, height).data;
    const coarse = pixels(small, width, height).data;
    const guide = new Float32Array(width * height);
    const mask = new Float32Array(width * height);
    for (let i = 0; i < guide.length; i++) {
        guide[i] = (photo[i * 4] * 0.299 + photo[i * 4 + 1] * 0.587 + photo[i * 4 + 2] * 0.114) / 255;
        mask[i] = coarse[i * 4 + 3] / 255;
    }
    const refined = guidedFilter(guide, mask, width, height, Math.max(2, Math.round(Math.max(width, height) / 130)), 1e-4);

    const { canvas: middle, context: middleContext } = createCanvas(width, height);
    const middleImage = middleContext.createImageData(width, height);
    for (let i = 0; i < refined.length; i++) {
        const t = Math.min(1, Math.max(0, (refined[i] - 0.25) / 0.5));
        middleImage.data[i * 4 + 3] = 255 * t * t * (3 - 2 * t);
    }
    middleContext.putImageData(middleImage, 0, 0);

    const { canvas, context } = createCanvas(source.width, source.height);
    context.drawImage(middle, 0, 0, canvas.width, canvas.height);
    return canvas;
}

/** Borra el color de fondo entrando desde los bordes, sin perforar zonas interiores del mismo color. */
export function colorMask(source, tolerance, inside) {
    const { width, height } = source;
    const { data } = pixels(source, width, height);
    const limit = (tolerance / 100) * 441;
    const removed = new Uint8Array(width * height);

    // Color de fondo: el más repetido en el borde.
    const counts = new Map();
    const border = [];
    for (let x = 0; x < width; x++) border.push(x, (height - 1) * width + x);
    for (let y = 0; y < height; y++) border.push(y * width, y * width + width - 1);
    for (const i of border) {
        if (data[i * 4 + 3] < 8) continue;
        const key = ((data[i * 4] >> 4) << 8) | ((data[i * 4 + 1] >> 4) << 4) | (data[i * 4 + 2] >> 4);
        const entry = counts.get(key) || [0, 0, 0, 0];
        entry[0]++;
        for (let c = 0; c < 3; c++) entry[c + 1] += data[i * 4 + c];
        counts.set(key, entry);
    }
    const top = [...counts.values()].sort((a, b) => b[0] - a[0])[0];
    const color = top ? top.slice(1).map((value) => value / top[0]) : [255, 255, 255];
    const matches = (i) =>
        data[i * 4 + 3] < 8 ||
        Math.hypot(data[i * 4] - color[0], data[i * 4 + 1] - color[1], data[i * 4 + 2] - color[2]) <= limit;

    if (inside) {
        for (let i = 0; i < removed.length; i++) removed[i] = matches(i) ? 1 : 0;
    } else {
        const stack = [];
        const visit = (i) => {
            if (!removed[i] && matches(i)) {
                removed[i] = 1;
                stack.push(i);
            }
        };
        border.forEach(visit);
        while (stack.length) {
            const i = stack.pop();
            const x = i % width;
            if (x > 0) visit(i - 1);
            if (x < width - 1) visit(i + 1);
            if (i >= width) visit(i - width);
            if (i < width * (height - 1)) visit(i + width);
        }
    }

    const soft = boxBlur(Float32Array.from(removed, (value) => 1 - value), width, height, 1);
    const { canvas, context } = createCanvas(width, height);
    const image = context.createImageData(width, height);
    for (let i = 0; i < soft.length; i++) image.data[i * 4 + 3] = removed[i] ? 255 * Math.max(0, soft[i] * 2 - 1) : 255 * Math.min(1, soft[i] * 1.2);
    context.putImageData(image, 0, 0);
    return canvas;
}

/** Rectángulo ocupado por lo visible, para recortar los bordes vacíos. */
export function visibleBounds(mask) {
    const ratio = Math.min(1, 1000 / Math.max(mask.width, mask.height));
    const { data, width, height } = pixels(mask, Math.max(1, Math.round(mask.width * ratio)), Math.max(1, Math.round(mask.height * ratio)));
    let [left, top, right, bottom] = [width, height, -1, -1];
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (data[(y * width + x) * 4 + 3] < 13) continue;
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
        }
    }
    if (right < 0) return null;
    const x = Math.max(0, Math.floor((left - 1) / ratio));
    const y = Math.max(0, Math.floor((top - 1) / ratio));
    return {
        x,
        y,
        width: Math.min(mask.width, Math.ceil((right + 2) / ratio)) - x,
        height: Math.min(mask.height, Math.ceil((bottom + 2) / ratio)) - y,
    };
}
