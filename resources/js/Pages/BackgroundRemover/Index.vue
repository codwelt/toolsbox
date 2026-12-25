<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { baseName, downloadBlob, formatBytes } from '@/lib/files';
import { createCanvas, exportCanvas, isImageFile, loadImage } from '@/lib/images';
import { aiMask, colorMask, visibleBounds } from '@/lib/backgroundRemoval';
import DropZone from '@/Components/DropZone.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const MAX_SIDE = 4096;

const fileName = ref('');
const method = ref('ai'); // ai | color
const tolerance = ref(12);
const includeInside = ref(false);
const isProcessing = ref(false);
const downloadProgress = ref(0);
const error = ref('');
const hasResult = ref(false);

const view = ref(null);
const showOriginal = ref(false);
let photo = null; // canvas con la foto
let mask = null; // canvas cuyo alfa indica lo que se conserva
let history = [];
const canUndo = ref(false);

const background = ref('none'); // none | color | image | blur
const color = ref('#ffffff');
let backdrop = null;
const trim = ref(false);
const outputSize = ref('original');
const format = ref('image/png');
const effectiveFormat = computed(() => (background.value === 'none' && format.value === 'image/jpeg' ? 'image/png' : format.value));

const swatches = ['#ffffff', '#000000', '#f1f5f9', '#fde68a', '#bfdbfe', '#bbf7d0', '#fecaca'];

async function openFile([file]) {
    error.value = '';
    if (!isImageFile(file)) {
        error.value = 'Ese archivo no es una imagen.';
        return;
    }
    try {
        const { image, width, height, release } = await loadImage(file);
        const ratio = Math.min(1, MAX_SIDE / Math.max(width, height));
        const { canvas, context } = createCanvas(width * ratio, height * ratio);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        release();
        photo = canvas;
    } catch {
        error.value = 'No pudimos leer la imagen. Puede estar dañada.';
        return;
    }
    fileName.value = file.name;
    mask = null;
    history = [];
    canUndo.value = false;
    hasResult.value = false;
    await process();
}

async function process() {
    if (!photo || isProcessing.value) return;
    isProcessing.value = true;
    error.value = '';
    try {
        await new Promise((resolve) => setTimeout(resolve, 30));
        const next = method.value === 'ai' ? await aiMask(photo, (value) => (downloadProgress.value = value)) : colorMask(photo, tolerance.value, includeInside.value);
        mask = next;
        history = [];
        canUndo.value = false;
        hasResult.value = true;
        await nextTick();
        paint();
    } catch (reason) {
        console.error(reason);
        error.value =
            method.value === 'ai'
                ? 'No se pudo cargar el recorte con IA en este navegador. Prueba con "Color liso" o revisa tu conexión.'
                : 'No pudimos procesar la imagen.';
    } finally {
        isProcessing.value = false;
    }
}

let toleranceTimer;
watch([tolerance, includeInside], () => {
    clearTimeout(toleranceTimer);
    toleranceTimer = setTimeout(() => method.value === 'color' && process(), 250);
});
function chooseMethod(value) {
    if (method.value === value) return;
    method.value = value;
    process();
}

function cutout() {
    const { canvas, context } = createCanvas(photo.width, photo.height);
    context.drawImage(photo, 0, 0);
    context.globalCompositeOperation = 'destination-in';
    context.drawImage(mask, 0, 0);
    return canvas;
}

function drawBackground(context, width, height) {
    if (background.value === 'color') {
        context.fillStyle = color.value;
        context.fillRect(0, 0, width, height);
        return;
    }
    const source = background.value === 'blur' ? photo : background.value === 'image' ? backdrop : null;
    if (!source) return;
    const ratio = Math.max(width / source.width, height / source.height);
    context.save();
    if (background.value === 'blur') {
        // Reducir y ampliar desenfoca en todos los navegadores, también donde no existe context.filter.
        const { canvas: tiny, context: tinyContext } = createCanvas(source.width / Math.max(source.width, source.height) * 40, source.height / Math.max(source.width, source.height) * 40);
        tinyContext.drawImage(source, 0, 0, tiny.width, tiny.height);
        context.drawImage(tiny, 0, 0, width, height);
    } else {
        context.drawImage(source, (width - source.width * ratio) / 2, (height - source.height * ratio) / 2, source.width * ratio, source.height * ratio);
    }
    context.restore();
}

function paint() {
    const canvas = view.value;
    if (!canvas || !photo || !mask) return;
    canvas.width = photo.width;
    canvas.height = photo.height;
    const context = canvas.getContext('2d');
    if (showOriginal.value) {
        context.drawImage(photo, 0, 0);
        return;
    }
    drawBackground(context, canvas.width, canvas.height);
    context.drawImage(cutout(), 0, 0);
}
watch([background, color, showOriginal], paint);

async function openBackdrop([file]) {
    try {
        const { image, width, height, release } = await loadImage(file);
        const { canvas, context } = createCanvas(width, height);
        context.drawImage(image, 0, 0);
        release();
        backdrop = canvas;
        paint();
    } catch {
        error.value = 'No pudimos leer la imagen de fondo.';
    }
}

// -------------------- PINCEL --------------------
const brush = ref('none'); // none | erase | restore
const brushSize = ref(40);
let last = null;
let frame = 0;

function point(event) {
    const box = view.value.getBoundingClientRect();
    return { x: ((event.clientX - box.left) / box.width) * photo.width, y: ((event.clientY - box.top) / box.height) * photo.height, scale: photo.width / box.width };
}

function stroke(from, to) {
    const context = mask.getContext('2d');
    context.save();
    context.globalCompositeOperation = brush.value === 'erase' ? 'destination-out' : 'source-over';
    context.strokeStyle = '#000';
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.lineWidth = brushSize.value * to.scale;
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x + 0.01, to.y);
    context.stroke();
    context.restore();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(paint);
}

function startStroke(event) {
    if (brush.value === 'none' || !mask || showOriginal.value) return;
    event.preventDefault();
    view.value.setPointerCapture(event.pointerId);
    const { canvas, context } = createCanvas(mask.width, mask.height);
    context.drawImage(mask, 0, 0);
    history.push(canvas);
    if (history.length > 6) history.shift();
    canUndo.value = true;
    last = point(event);
    stroke(last, last);
}

function moveStroke(event) {
    if (!last) return;
    const next = point(event);
    stroke(last, next);
    last = next;
}

function undo() {
    const previous = history.pop();
    if (previous) mask = previous;
    canUndo.value = history.length > 0;
    paint();
}

// -------------------- DESCARGA --------------------
async function buildOutput() {
    const subject = cutout();
    const area = (trim.value && visibleBounds(mask)) || { x: 0, y: 0, width: photo.width, height: photo.height };
    let { width, height } = area;
    let scale = 1;
    let offsetX = 0;
    let offsetY = 0;
    if (outputSize.value === 'square') {
        const side = Math.round(Math.max(width, height) * (trim.value ? 1.12 : 1));
        offsetX = (side - width) / 2;
        offsetY = (side - height) / 2;
        width = height = side;
    } else if (outputSize.value !== 'original') {
        scale = Math.min(1, Number(outputSize.value) / Math.max(width, height));
        width *= scale;
        height *= scale;
    }
    const { canvas, context } = createCanvas(width, height);
    drawBackground(context, canvas.width, canvas.height);
    context.drawImage(subject, area.x, area.y, area.width, area.height, offsetX, offsetY, area.width * scale, area.height * scale);
    return exportCanvas(canvas, effectiveFormat.value, effectiveFormat.value === 'image/png' ? 1 : 0.92);
}

const copied = ref('');
async function download() {
    try {
        const { blob, extension } = await buildOutput();
        downloadBlob(blob, `${baseName(fileName.value)}-sin-fondo.${extension}`);
        copied.value = `Descargada: ${formatBytes(blob.size)}`;
    } catch {
        error.value = 'No se pudo crear el archivo.';
    }
}

async function copyImage() {
    try {
        const png = buildOutput().then(async ({ blob }) => (blob.type === 'image/png' ? blob : Promise.reject(new Error('NOT_PNG'))));
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
        copied.value = 'Imagen copiada';
    } catch {
        copied.value = 'No se pudo copiar. Elige PNG o usa Descargar.';
    }
}

onBeforeUnmount(() => {
    clearTimeout(toleranceTimer);
    cancelAnimationFrame(frame);
});
</script>

<template>
    <div class="tool-page">
        <div class="container py-4">
            <div class="row g-4">
                <div class="col-lg-4 order-lg-1" :class="hasResult || isProcessing ? 'order-2' : 'order-1'">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-4 d-grid gap-3">
                            <DropZone paste :compact="hasResult" title="Selecciona una imagen o suéltala aquí" hint="JPG, PNG, WebP o HEIC. También puedes pegarla." @files="openFile" />

                            <div>
                                <div class="btn-group w-100" role="group" aria-label="Método de recorte">
                                    <button type="button" class="btn btn-sm" :class="method === 'ai' ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="method === 'ai'" :disabled="isProcessing" @click="chooseMethod('ai')">Con IA</button>
                                    <button type="button" class="btn btn-sm" :class="method === 'color' ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="method === 'color'" :disabled="isProcessing" @click="chooseMethod('color')">Color liso</button>
                                </div>
                                <p class="small text-muted mt-2 mb-0">
                                    {{ method === 'ai' ? 'Para personas, productos, animales y objetos. La primera vez descarga unos 9 MB.' : 'Para logos, firmas y dibujos sobre un fondo de un solo color.' }}
                                </p>
                            </div>

                            <div v-if="method === 'color'">
                                <label for="bg-tolerance" class="form-label small fw-semibold">Tolerancia: {{ tolerance }} %</label>
                                <input id="bg-tolerance" v-model.number="tolerance" type="range" class="form-range" min="1" max="60" />
                                <div class="form-check">
                                    <input id="bg-inside" v-model="includeInside" class="form-check-input" type="checkbox" />
                                    <label class="form-check-label small" for="bg-inside">Quitar también el color en zonas interiores</label>
                                </div>
                            </div>

                            <template v-if="hasResult">
                                <fieldset>
                                    <legend class="fs-6 fw-bold">Corregir a mano</legend>
                                    <div class="btn-group w-100 mb-2" role="group" aria-label="Pincel">
                                        <button v-for="[value, label] in [['none', 'Sin pincel'], ['erase', 'Borrar'], ['restore', 'Recuperar']]" :key="value" type="button" class="btn btn-sm" :class="brush === value ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="brush === value" @click="brush = value">{{ label }}</button>
                                    </div>
                                    <template v-if="brush !== 'none'">
                                        <label for="bg-brush" class="form-label small">Tamaño del pincel: {{ brushSize }} px</label>
                                        <input id="bg-brush" v-model.number="brushSize" type="range" class="form-range" min="4" max="140" />
                                    </template>
                                    <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="!canUndo" @click="undo">Deshacer</button>
                                </fieldset>

                                <fieldset>
                                    <legend class="fs-6 fw-bold">Fondo nuevo</legend>
                                    <div class="d-flex flex-wrap gap-2">
                                        <button v-for="[value, label] in [['none', 'Transparente'], ['color', 'Color'], ['image', 'Imagen'], ['blur', 'Desenfocado']]" :key="value" type="button" class="btn btn-sm" :class="background === value ? 'btn-primary' : 'btn-outline-secondary'" :aria-pressed="background === value" @click="background = value">{{ label }}</button>
                                    </div>
                                    <div v-if="background === 'color'" class="d-flex flex-wrap gap-2 align-items-center mt-2">
                                        <button v-for="value in swatches" :key="value" type="button" class="swatch" :style="{ background: value }" :aria-label="`Fondo ${value}`" @click="color = value"></button>
                                        <input v-model="color" type="color" class="form-control form-control-color" aria-label="Otro color de fondo" />
                                    </div>
                                    <DropZone v-if="background === 'image'" compact class="mt-2" title="Elige la imagen de fondo" @files="openBackdrop" />
                                </fieldset>

                                <div class="row g-2">
                                    <div class="col-6">
                                        <label for="bg-size" class="form-label small fw-semibold">Tamaño</label>
                                        <select id="bg-size" v-model="outputSize" class="form-select">
                                            <option value="original">Original</option>
                                            <option value="square">Cuadrado (tienda)</option>
                                            <option value="1920">1920 px</option>
                                            <option value="1200">1200 px</option>
                                            <option value="800">800 px</option>
                                        </select>
                                    </div>
                                    <div class="col-6">
                                        <label for="bg-format" class="form-label small fw-semibold">Formato</label>
                                        <select id="bg-format" v-model="format" class="form-select">
                                            <option value="image/png">PNG</option>
                                            <option value="image/webp">WebP</option>
                                            <option value="image/jpeg" :disabled="background === 'none'">JPG</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="form-check">
                                    <input id="bg-trim" v-model="trim" class="form-check-input" type="checkbox" />
                                    <label class="form-check-label" for="bg-trim">Recortar los bordes vacíos</label>
                                </div>
                            </template>
                        </div>
                    </div>
                </div>

                <div class="col-lg-8 order-lg-2" :class="hasResult || isProcessing ? 'order-1' : 'order-2'">
                    <div class="card shadow-sm border-0 preview-card">
                        <div class="card-body p-4">
                            <div class="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-3">
                                <h2 class="h5 mb-0">Resultado</h2>
                                <div v-if="hasResult" class="d-flex flex-wrap gap-2">
                                    <button type="button" class="btn btn-sm btn-outline-secondary" :aria-pressed="showOriginal" @click="showOriginal = !showOriginal">{{ showOriginal ? 'Ver resultado' : 'Ver original' }}</button>
                                    <button type="button" class="btn btn-sm btn-outline-primary" @click="copyImage">Copiar</button>
                                    <button type="button" class="btn btn-sm btn-primary" @click="download">Descargar</button>
                                </div>
                            </div>
                            <div class="stage checkerboard">
                                <canvas v-show="hasResult" ref="view" role="img" aria-label="Imagen sin fondo" :class="{ 'is-brushing': brush !== 'none' }" @pointerdown="startStroke" @pointermove="moveStroke" @pointerup="last = null" @pointercancel="last = null"></canvas>
                                <p v-if="!hasResult && !isProcessing" class="stage-note mb-0">Sube una imagen y aquí verás el recorte.</p>
                                <div v-if="isProcessing" class="stage-note" role="status">
                                    <template v-if="method === 'ai' && downloadProgress > 0 && downloadProgress < 100">Descargando el recorte con IA: {{ downloadProgress }} %</template>
                                    <template v-else>Quitando el fondo...</template>
                                </div>
                            </div>
                            <p v-if="copied" class="small mt-2 mb-0" role="status">{{ copied }}</p>
                            <div v-if="error" class="alert alert-danger small mt-3 mb-0" role="alert">{{ error }}</div>
                            <p class="small text-muted mt-3 mb-0">Todo ocurre en tu navegador: la foto no se sube a ningún servidor.</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.stage {
    position: relative;
    display: grid;
    place-items: center;
    min-height: 300px;
    border: 1px solid var(--tb-line);
    border-radius: 0.6rem;
    overflow: hidden;
}

.stage canvas {
    max-width: 100%;
    max-height: 560px;
}

.is-brushing {
    cursor: crosshair;
    touch-action: none;
}

.stage-note {
    position: absolute;
    padding: 0.6rem 1rem;
    background: #fff;
    border-radius: 0.6rem;
}

.swatch {
    width: 32px;
    height: 32px;
    border: 1px solid #9dbabf;
    border-radius: 0.5rem;
}
</style>
