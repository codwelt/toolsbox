<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { copyText, createZip, downloadBlob, downloadText } from '@/lib/files';
import { createCanvas, exportCanvas, loadImage } from '@/lib/images';
import DropZone from '@/Components/DropZone.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const source = ref('image'); // image | text
const fileName = ref('');
const text = ref('T');
const textColor = ref('#ffffff');
const font = ref('Arial');
const shape = ref('rounded'); // square | rounded | circle
const useBackground = ref(false);
const background = ref('#0a6b75');
const padding = ref(0);
const siteName = ref('Mi sitio');
const themeColor = ref('#0a6b75');
const error = ref('');
const isProcessing = ref(false);
const copied = ref(false);
let image = null;
const imageVersion = ref(0);
let svgSource = '';

const PNG_FILES = [
    ['favicon-16x16.png', 16], ['favicon-32x32.png', 32], ['favicon-48x48.png', 48], ['favicon-96x96.png', 96],
    ['apple-touch-icon.png', 180], ['android-chrome-192x192.png', 192], ['android-chrome-512x512.png', 512],
];

const isReady = computed(() => (source.value === 'image' ? imageVersion.value > 0 : text.value.trim() !== ''));
const includesSvg = computed(() => source.value === 'image' && imageVersion.value > 0 && svgSource !== '');

async function openFile([file]) {
    error.value = '';
    try {
        const { image: loaded, width, height, release } = await loadImage(file);
        // Los SVG se dibujan en grande para que el icono de 512 px salga nítido.
        const ratio = file.type === 'image/svg+xml' ? 1024 / Math.max(width, height) : Math.min(1, 1024 / Math.max(width, height));
        const { canvas, context } = createCanvas(width * ratio, height * ratio);
        context.drawImage(loaded, 0, 0, canvas.width, canvas.height);
        release();
        image = canvas;
        svgSource = file.type === 'image/svg+xml' ? await file.text() : '';
        fileName.value = file.name;
        if (Math.max(width, height) < 512 && file.type !== 'image/svg+xml') error.value = `Tu imagen mide ${width} × ${height} px. Los iconos grandes se verán mejor desde 512 × 512 px.`;
        imageVersion.value++;
    } catch {
        error.value = 'No pudimos leer la imagen. Puede estar dañada.';
    }
}

function clip(context, size) {
    if (shape.value === 'square') return;
    context.beginPath();
    if (shape.value === 'circle') context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    else context.roundRect(0, 0, size, size, size * 0.2);
    context.clip();
}

function draw(size, { opaque = false } = {}) {
    // Se dibuja en grande y se reduce por mitades: así no se dentan los tamaños pequeños.
    const large = Math.max(512, size);
    const { canvas, context } = createCanvas(large, large);
    const hasBackground = source.value === 'text' || useBackground.value;
    if (!opaque) clip(context, large);
    if (hasBackground || opaque) {
        context.fillStyle = hasBackground ? background.value : '#ffffff';
        context.fillRect(0, 0, large, large);
    }
    const inner = large * (1 - (padding.value * 2) / 100);
    if (source.value === 'image') {
        const ratio = Math.min(inner / image.width, inner / image.height);
        context.drawImage(image, (large - image.width * ratio) / 2, (large - image.height * ratio) / 2, image.width * ratio, image.height * ratio);
    } else {
        const value = text.value.trim();
        context.font = `700 100px "${font.value}", "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
        const box = context.measureText(value);
        const height = box.actualBoundingBoxAscent + box.actualBoundingBoxDescent || 100;
        const pixels = 100 * Math.min((inner * 0.8) / Math.max(1, box.width), (inner * 0.66) / height);
        context.font = context.font.replace('100px', `${pixels}px`);
        const real = context.measureText(value);
        context.fillStyle = textColor.value;
        context.textAlign = 'left';
        context.fillText(
            value,
            (large - (real.actualBoundingBoxRight + real.actualBoundingBoxLeft)) / 2 + real.actualBoundingBoxLeft,
            (large + real.actualBoundingBoxAscent - real.actualBoundingBoxDescent) / 2
        );
    }
    let current = canvas;
    while (current.width > size) {
        const next = Math.max(size, current.width / 2);
        const step = createCanvas(next, next);
        step.context.drawImage(current, 0, 0, next, next);
        current = step.canvas;
    }
    return current;
}

/** ICO con imágenes PNG dentro, compatible con todos los navegadores actuales. */
async function buildIco(sizes) {
    const pngs = await Promise.all(sizes.map(async (size) => new Uint8Array(await (await exportCanvas(draw(size), 'image/png', 1)).blob.arrayBuffer())));
    const header = new DataView(new ArrayBuffer(6 + sizes.length * 16));
    header.setUint16(2, 1, true);
    header.setUint16(4, sizes.length, true);
    let offset = header.byteLength;
    pngs.forEach((png, index) => {
        const entry = 6 + index * 16;
        header.setUint8(entry, sizes[index]);
        header.setUint8(entry + 1, sizes[index]);
        header.setUint16(entry + 4, 1, true);
        header.setUint16(entry + 6, 32, true);
        header.setUint32(entry + 8, png.length, true);
        header.setUint32(entry + 12, offset, true);
        offset += png.length;
    });
    return new Blob([header, ...pngs], { type: 'image/x-icon' });
}

const manifest = computed(() =>
    JSON.stringify(
        {
            name: siteName.value,
            short_name: siteName.value,
            icons: [192, 512].map((size) => ({ src: `/android-chrome-${size}x${size}.png`, sizes: `${size}x${size}`, type: 'image/png' })),
            theme_color: themeColor.value,
            background_color: '#ffffff',
            display: 'standalone',
        },
        null,
        2
    )
);
const html = computed(() =>
    [
        '<link rel="icon" href="/favicon.ico" sizes="48x48">',
        includesSvg.value && !usesEdits.value ? '<link rel="icon" href="/favicon.svg" type="image/svg+xml">' : '',
        '<link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png">',
        '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
        '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
        '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
        '<link rel="manifest" href="/site.webmanifest">',
        `<meta name="theme-color" content="${themeColor.value}">`,
    ]
        .filter(Boolean)
        .join('\n')
);
// El SVG original solo sirve si no se le puso fondo, margen ni forma.
const usesEdits = computed(() => useBackground.value || padding.value > 0 || shape.value !== 'square');

async function downloadZip() {
    isProcessing.value = true;
    error.value = '';
    try {
        const items = [{ name: 'favicon.ico', blob: await buildIco([16, 32, 48]) }];
        for (const [name, size] of PNG_FILES) {
            // iOS pinta de negro lo transparente y ya redondea las esquinas.
            const { blob } = await exportCanvas(draw(size, { opaque: name.startsWith('apple') }), 'image/png', 1);
            items.push({ name, blob });
        }
        if (includesSvg.value && !usesEdits.value) items.push({ name: 'favicon.svg', blob: new Blob([svgSource]) });
        items.push({ name: 'site.webmanifest', blob: new Blob([manifest.value]) });
        items.push({ name: 'codigo.html', blob: new Blob([html.value]) });
        downloadBlob(await createZip(items), 'favicons.zip');
    } catch (reason) {
        console.error(reason);
        error.value = 'No se pudieron crear los favicons.';
    } finally {
        isProcessing.value = false;
    }
}

async function copyHtml() {
    copied.value = await copyText(html.value);
    setTimeout(() => (copied.value = false), 1600);
}

// Vista previa
const previews = ref({});
let timer;
function refresh() {
    clearTimeout(timer);
    timer = setTimeout(() => {
        if (!isReady.value) {
            previews.value = {};
            return;
        }
        previews.value = {
            16: draw(32).toDataURL(),
            32: draw(64).toDataURL(),
            180: draw(180, { opaque: true }).toDataURL(),
            192: draw(192).toDataURL(),
        };
    }, 80);
}
watch([source, imageVersion, text, textColor, font, shape, useBackground, background, padding], refresh);
onMounted(() => nextTick(refresh));
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
    <div class="tool-page">
        <div class="container py-4">
            <div class="row g-4">
                <div class="col-lg-5">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-4 d-grid gap-3">
                            <div class="btn-group w-100" role="group" aria-label="Origen del favicon">
                                <button type="button" class="btn btn-sm" :class="source === 'image' ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="source === 'image'" @click="source = 'image'">Desde una imagen</button>
                                <button type="button" class="btn btn-sm" :class="source === 'text' ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="source === 'text'" @click="source = 'text'">Letras o emoji</button>
                            </div>

                            <DropZone v-if="source === 'image'" paste :title="fileName || 'Selecciona una imagen o suéltala aquí'" hint="PNG, SVG o JPG. Mejor cuadrada, de 512 × 512 px o más." @files="openFile" />
                            <template v-else>
                                <div>
                                    <label for="favicon-text" class="form-label small fw-semibold">Una o dos letras, o un emoji</label>
                                    <input id="favicon-text" v-model="text" type="text" class="form-control" maxlength="12" />
                                </div>
                                <div class="row g-2 align-items-end">
                                    <div class="col">
                                        <label for="favicon-font" class="form-label small fw-semibold">Letra</label>
                                        <select id="favicon-font" v-model="font" class="form-select">
                                            <option v-for="name in ['Arial', 'Georgia', 'Verdana', 'Courier New', 'Impact']" :key="name">{{ name }}</option>
                                        </select>
                                    </div>
                                    <div class="col-auto">
                                        <label for="favicon-text-color" class="form-label small fw-semibold">Color</label>
                                        <input id="favicon-text-color" v-model="textColor" type="color" class="form-control form-control-color" />
                                    </div>
                                </div>
                            </template>

                            <div>
                                <label for="favicon-shape" class="form-label small fw-semibold">Forma</label>
                                <select id="favicon-shape" v-model="shape" class="form-select">
                                    <option value="square">Cuadrada</option>
                                    <option value="rounded">Esquinas redondeadas</option>
                                    <option value="circle">Círculo</option>
                                </select>
                            </div>
                            <div class="d-flex align-items-center gap-3">
                                <div v-if="source === 'image'" class="form-check">
                                    <input id="favicon-use-bg" v-model="useBackground" class="form-check-input" type="checkbox" />
                                    <label class="form-check-label" for="favicon-use-bg">Color de fondo</label>
                                </div>
                                <label v-else for="favicon-bg" class="small fw-semibold">Color de fondo</label>
                                <input id="favicon-bg" v-model="background" type="color" class="form-control form-control-color" aria-label="Color de fondo" :disabled="source === 'image' && !useBackground" />
                            </div>
                            <div>
                                <label for="favicon-padding" class="form-label small fw-semibold">Margen interior: {{ padding }} %</label>
                                <input id="favicon-padding" v-model.number="padding" type="range" class="form-range" min="0" max="30" />
                            </div>
                            <div class="row g-2 align-items-end">
                                <div class="col">
                                    <label for="favicon-name" class="form-label small fw-semibold">Nombre del sitio</label>
                                    <input id="favicon-name" v-model="siteName" type="text" class="form-control" />
                                </div>
                                <div class="col-auto">
                                    <label for="favicon-theme" class="form-label small fw-semibold">Color del tema</label>
                                    <input id="favicon-theme" v-model="themeColor" type="color" class="form-control form-control-color" />
                                </div>
                            </div>

                            <button type="button" class="btn btn-primary" :disabled="!isReady || isProcessing" @click="downloadZip">{{ isProcessing ? 'Creando...' : 'Descargar favicons (ZIP)' }}</button>
                            <div v-if="error" class="alert alert-warning small mb-0" role="alert">{{ error }}</div>
                        </div>
                    </div>
                </div>

                <div class="col-lg-7">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-4 d-grid gap-4">
                            <div>
                                <h2 class="h5 mb-3">Así se verá</h2>
                                <div class="d-grid gap-3">
                                    <div class="browser-tab"><img v-if="previews[16]" :src="previews[16]" alt="" width="16" height="16" /><span v-else class="tab-empty"></span><span class="text-truncate">{{ siteName || 'Mi sitio' }}</span></div>
                                    <div class="browser-tab browser-tab-dark"><img v-if="previews[16]" :src="previews[16]" alt="" width="16" height="16" /><span v-else class="tab-empty"></span><span class="text-truncate">{{ siteName || 'Mi sitio' }}</span></div>
                                    <div class="d-flex flex-wrap gap-4 align-items-end small text-muted">
                                        <figure class="mb-0 text-center"><span class="icon-box"><img v-if="previews[32]" :src="previews[32]" alt="Icono de 32 píxeles" width="32" height="32" /></span><figcaption>32 px</figcaption></figure>
                                        <figure class="mb-0 text-center"><span class="icon-box"><img v-if="previews[180]" :src="previews[180]" alt="Icono en iPhone" width="60" height="60" class="ios-icon" /></span><figcaption>iPhone</figcaption></figure>
                                        <figure class="mb-0 text-center"><span class="icon-box"><img v-if="previews[192]" :src="previews[192]" alt="Icono en Android" width="60" height="60" /></span><figcaption>Android</figcaption></figure>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <div class="d-flex justify-content-between align-items-center mb-2">
                                    <h2 class="h6 fw-bold mb-0">Código para tu &lt;head&gt;</h2>
                                    <button type="button" class="btn btn-sm btn-outline-primary" @click="copyHtml">{{ copied ? 'Copiado' : 'Copiar' }}</button>
                                </div>
                                <pre class="tool-output small" tabindex="0">{{ html }}</pre>
                                <p class="small text-muted mt-2 mb-0">Sube los archivos del ZIP a la raíz del sitio y pega este código. El ZIP también trae <code>site.webmanifest</code>.</p>
                                <button type="button" class="btn btn-link btn-sm px-0" @click="downloadText(manifest, 'site.webmanifest', 'application/manifest+json')">Descargar solo el manifiesto</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.browser-tab {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    max-width: 260px;
    padding: 0.6rem 0.9rem;
    font-size: 0.85rem;
    background: #fff;
    border: 1px solid var(--tb-line);
    border-radius: 0.7rem 0.7rem 0 0;
}

.browser-tab-dark {
    color: #fff;
    background: #2b2f33;
}

.tab-empty {
    width: 16px;
    height: 16px;
    background: #b4c6ca;
    border-radius: 3px;
}

.icon-box {
    display: grid;
    place-items: center;
    min-width: 60px;
    min-height: 60px;
}

.ios-icon {
    border-radius: 13px;
    border: 1px solid var(--tb-line);
}
</style>
