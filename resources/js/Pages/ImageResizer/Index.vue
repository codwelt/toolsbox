<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { baseName } from '@/lib/files';
import { createCanvas, exportCanvas, loadImage, writableType } from '@/lib/images';
import { useImageBatch } from '@/lib/useImageBatch';
import DropZone from '@/Components/DropZone.vue';
import ImageQueue from '@/Components/ImageQueue.vue';
import ImageResults from '@/Components/ImageResults.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import Panel from '@/Components/Panel.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import EmptyState from '@/Components/EmptyState.vue';
import TaskStatus from '@/Components/TaskStatus.vue';
import { sampleImages } from '@/lib/samples';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const presetGroups = [
    { label: 'Instagram', items: [['Publicación cuadrada', 1080, 1080], ['Publicación vertical', 1080, 1350], ['Historia o reel', 1080, 1920]] },
    { label: 'Facebook', items: [['Portada de página', 820, 312], ['Enlace compartido', 1200, 630]] },
    { label: 'YouTube y TikTok', items: [['Miniatura de YouTube', 1280, 720], ['Video vertical', 1080, 1920]] },
    { label: 'LinkedIn y X', items: [['Portada de LinkedIn', 1584, 396], ['Encabezado de X', 1500, 500]] },
    { label: 'WhatsApp', items: [['Foto de perfil', 640, 640]] },
    { label: 'Pantalla', items: [['Full HD', 1920, 1080], ['HD', 1280, 720]] },
];

const unit = ref('px'); // px | percent
const width = ref(1080);
const height = ref(null);
const percent = ref(50);
const preset = ref('');
const fit = ref('inside'); // inside | cover | contain | stretch
const position = ref('center');
const background = ref('#ffffff');
const transparent = ref(false);
const allowUpscale = ref(true);
const format = ref('original');
const quality = ref(90);
const rotation = ref(0);
const flip = ref(false);

const fits = [
    { value: 'inside', label: 'Mantener proporción', help: 'La imagen cabe completa dentro de esas medidas. Puedes dejar vacío el ancho o el alto.' },
    { value: 'cover', label: 'Recortar para llenar', help: 'Medida exacta sin deformar: se recorta lo que sobra.' },
    { value: 'contain', label: 'Agregar bordes', help: 'Medida exacta con la imagen completa y color de relleno.' },
    { value: 'stretch', label: 'Estirar', help: 'Medida exacta, pero la imagen se puede deformar.' },
];
const fitHelp = computed(() => fits.find((item) => item.value === fit.value).help);

function applyPreset() {
    if (!preset.value) return;
    [width.value, height.value] = preset.value.split('x').map(Number);
    unit.value = 'px';
    if (fit.value === 'inside') fit.value = 'cover';
}

const isReady = computed(() => {
    if (unit.value === 'percent') return percent.value > 0;
    return fit.value === 'inside' ? width.value > 0 || height.value > 0 : width.value > 0 && height.value > 0;
});

function render(image, sourceWidth, sourceHeight, opaque) {
    const turned = rotation.value % 180 !== 0;
    const w = turned ? sourceHeight : sourceWidth;
    const h = turned ? sourceWidth : sourceHeight;

    const mode = unit.value === 'percent' ? 'inside' : fit.value;
    let scale = 1;
    if (unit.value === 'percent') scale = percent.value / 100;
    else if (mode === 'inside') scale = Math.min((width.value || Infinity) / w, (height.value || Infinity) / h);
    if (mode === 'inside' && !allowUpscale.value) scale = Math.min(1, scale);

    const targetWidth = mode === 'inside' ? w * scale : width.value;
    const targetHeight = mode === 'inside' ? h * scale : height.value;
    if (targetWidth * targetHeight > 60e6) {
        throw Object.assign(new Error('TOO_LARGE'), { userMessage: 'la medida pedida es demasiado grande (máximo 60 megapíxeles)' });
    }

    const { canvas, context } = createCanvas(targetWidth, targetHeight);
    if (mode === 'contain' && (!transparent.value || opaque)) {
        context.fillStyle = background.value;
        context.fillRect(0, 0, canvas.width, canvas.height);
    }

    let drawWidth = canvas.width;
    let drawHeight = canvas.height;
    if (mode === 'cover' || mode === 'contain') {
        const ratio = Math[mode === 'cover' ? 'max' : 'min'](canvas.width / w, canvas.height / h);
        drawWidth = w * ratio;
        drawHeight = h * ratio;
    }
    const horizontal = { left: 0, right: 1 }[position.value] ?? 0.5;
    const vertical = { top: 0, bottom: 1 }[position.value] ?? 0.5;
    const x = (canvas.width - drawWidth) * (mode === 'cover' ? horizontal : 0.5);
    const y = (canvas.height - drawHeight) * (mode === 'cover' ? vertical : 0.5);

    context.translate(x + drawWidth / 2, y + drawHeight / 2);
    if (flip.value) context.scale(-1, 1);
    context.rotate((rotation.value * Math.PI) / 180);
    const [boxWidth, boxHeight] = turned ? [drawHeight, drawWidth] : [drawWidth, drawHeight];
    context.drawImage(image, -boxWidth / 2, -boxHeight / 2, boxWidth, boxHeight);
    return canvas;
}

const { files, results, isProcessing, progress, error, add, remove, clear, run } = useImageBatch(async (file) => {
    const { image, width: w, height: h, release } = await loadImage(file);
    try {
        const type = format.value === 'original' ? writableType(file) : format.value;
        const canvas = render(image, w, h, type === 'image/jpeg');
        const { blob, extension } = await exportCanvas(canvas, type, type === 'image/png' ? 1 : quality.value / 100, { background: background.value });
        return { name: `${baseName(file.name)}-${canvas.width}x${canvas.height}.${extension}`, blob, width: canvas.width, height: canvas.height };
    } finally {
        release();
    }
}, [unit, width, height, percent, fit, position, background, transparent, allowUpscale, format, quality, rotation, flip]);

// Vista previa en vivo de la primera imagen
const previewUrl = ref('');
const previewSize = ref('');
let previewId = 0;
let timer;
async function updatePreview() {
    const id = ++previewId;
    const first = files.value[0];
    if (!first || !isReady.value) {
        previewUrl.value = '';
        return;
    }
    try {
        const { image, width: w, height: h, release } = await loadImage(first.file);
        if (id !== previewId) return release();
        const canvas = render(image, w, h, format.value === 'image/jpeg');
        release();
        const ratio = Math.min(1, 900 / Math.max(canvas.width, canvas.height));
        const { canvas: small, context } = createCanvas(canvas.width * ratio, canvas.height * ratio);
        context.drawImage(canvas, 0, 0, small.width, small.height);
        previewSize.value = `${canvas.width} × ${canvas.height} px`;
        previewUrl.value = small.toDataURL('image/png');
    } catch {
        previewUrl.value = '';
    }
}
watch(
    [() => files.value[0]?.id, unit, width, height, percent, fit, position, background, transparent, allowUpscale, format, rotation, flip],
    () => {
        clearTimeout(timer);
        timer = setTimeout(updatePreview, 200);
    }
);
onBeforeUnmount(() => clearTimeout(timer));

const quick = [['Instagram', '1080x1080xPublicación cuadrada'], ['Historia o reel', '1080x1920xHistoria o reel'], ['Foto de WhatsApp', '640x640xFoto de perfil'], ['Miniatura de YouTube', '1280x720xMiniatura de YouTube'], ['Full HD', '1920x1080xFull HD']];
function usePreset(value) {
    preset.value = value;
    applyPreset();
}
</script>

<template>
    <ToolGrid :steps="[['Sube tus imágenes', files.length > 0], ['Elige la medida', results.length > 0], ['Descarga', results.length > 0]]" :ready="results.length > 0" @example="async () => add(await sampleImages())">
        <Panel :step="1" title="Sube tus imágenes" hint="Una o varias. No salen de tu dispositivo.">
            <DropZone multiple paste :compact="files.length > 0" :title="files.length ? 'Agregar más imágenes' : undefined" hint="JPG, PNG, WebP, AVIF, GIF o HEIC" @files="add" />
            <ImageQueue :files="files" :disabled="isProcessing" @remove="remove" @clear="clear" />
        </Panel>
        <Panel :step="2" title="Elige la medida" hint="Toca un uso común o escribe tus medidas.">
            <div class="d-flex flex-wrap gap-2 mb-3" role="group" aria-label="Medidas más usadas">
                <button v-for="[label, value] in quick" :key="value" type="button" class="btn btn-sm" :class="preset === value ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="preset === value" @click="usePreset(value)">{{ label }}</button>
            </div>
            <label for="resize-preset" class="form-label fw-semibold">Todas las medidas</label>
            <select id="resize-preset" v-model="preset" class="form-select mb-3" @change="applyPreset">
                <option value="">Escribir mis medidas</option>
                <optgroup v-for="group in presetGroups" :key="group.label" :label="group.label">
                    <option v-for="[label, w, h] in group.items" :key="label" :value="`${w}x${h}x${label}`">{{ label }} ({{ w }} × {{ h }})</option>
                </optgroup>
            </select>
            <div class="btn-group w-100 mb-3" role="group" aria-label="Unidad">
                <button type="button" class="btn btn-sm" :class="unit === 'px' ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="unit === 'px'" @click="unit = 'px'">Píxeles</button>
                <button type="button" class="btn btn-sm" :class="unit === 'percent' ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="unit === 'percent'" @click="unit = 'percent'">Porcentaje</button>
            </div>
            <template v-if="unit === 'px'">
                <div class="row g-2 mb-3">
                    <div class="col-6">
                        <label for="resize-width" class="form-label fw-semibold">Ancho (px)</label>
                        <input id="resize-width" v-model.number="width" type="number" class="form-control" min="1" @input="preset = ''" />
                    </div>
                    <div class="col-6">
                        <label for="resize-height" class="form-label fw-semibold">Alto (px)</label>
                        <input id="resize-height" v-model.number="height" type="number" class="form-control" min="1" :placeholder="fit === 'inside' ? 'Automático' : ''" @input="preset = ''" />
                    </div>
                </div>
                <label for="resize-fit" class="form-label fw-semibold">Si la foto no tiene esa forma</label>
                <select id="resize-fit" v-model="fit" class="form-select">
                    <option v-for="item in fits" :key="item.value" :value="item.value">{{ item.label }}</option>
                </select>
                <p class="small text-muted mt-1 mb-0">{{ fitHelp }}</p>
                <div v-if="fit === 'cover'" class="mt-3">
                    <label for="resize-position" class="form-label fw-semibold">Parte que se conserva</label>
                    <select id="resize-position" v-model="position" class="form-select">
                        <option value="center">Centro</option>
                        <option value="top">Arriba</option>
                        <option value="bottom">Abajo</option>
                        <option value="left">Izquierda</option>
                        <option value="right">Derecha</option>
                    </select>
                </div>
                <div v-if="fit === 'contain'" class="d-flex flex-wrap gap-3 align-items-center mt-3">
                    <label for="resize-background" class="fw-semibold">Color de relleno</label>
                    <input id="resize-background" v-model="background" type="color" class="form-control form-control-color" :disabled="transparent" />
                    <div class="form-check">
                        <input id="resize-transparent" v-model="transparent" class="form-check-input" type="checkbox" />
                        <label class="form-check-label" for="resize-transparent">Transparente (PNG o WebP)</label>
                    </div>
                </div>
            </template>
            <div v-else>
                <label for="resize-percent" class="form-label fw-semibold">Tamaño: {{ percent }} % del original</label>
                <input id="resize-percent" v-model.number="percent" type="range" class="form-range" min="5" max="200" step="5" />
            </div>
            <MoreOptions label="Girar, formato y calidad">
                <div class="d-flex flex-wrap gap-2 mb-3">
                    <button type="button" class="btn btn-sm btn-outline-secondary" @click="rotation = (rotation + 90) % 360">Girar 90°</button>
                    <button type="button" class="btn btn-sm" :class="flip ? 'btn-primary' : 'btn-outline-secondary'" :aria-pressed="flip" @click="flip = !flip">Voltear</button>
                </div>
                <div v-if="unit === 'px' && fit === 'inside'" class="form-check form-switch mb-3">
                    <input id="resize-upscale" v-model="allowUpscale" class="form-check-input" type="checkbox" />
                    <label class="form-check-label" for="resize-upscale">Agrandar las imágenes pequeñas</label>
                </div>
                <div class="row g-3">
                    <div class="col-6">
                        <label for="resize-format" class="form-label fw-semibold">Formato</label>
                        <select id="resize-format" v-model="format" class="form-select">
                            <option value="original">Original</option>
                            <option value="image/jpeg">JPG</option>
                            <option value="image/png">PNG</option>
                            <option value="image/webp">WebP</option>
                            <option value="image/avif">AVIF</option>
                        </select>
                    </div>
                    <div class="col-6">
                        <label for="resize-quality" class="form-label fw-semibold">Calidad: {{ quality }} %</label>
                        <input id="resize-quality" v-model.number="quality" type="range" class="form-range" min="30" max="100" :disabled="format === 'image/png'" />
                    </div>
                </div>
            </MoreOptions>
        </Panel>
        <template #result>
            <Panel :step="3" result title="Mira cómo queda y descarga">
                <EmptyState v-if="!files.length" icon="aspect-ratio" title="Aquí verás la imagen con su nueva medida" text="Sube una foto y cambia los ajustes: la vista previa se actualiza sola." />
                <template v-else>
                    <figure v-if="previewUrl" class="mb-3 text-center">
                        <img :src="previewUrl" alt="Vista previa con las medidas elegidas" class="checkerboard border rounded" style="max-width: 100%; max-height: 380px" />
                        <figcaption class="mt-1 fw-semibold">{{ previewSize }}</figcaption>
                    </figure>
                    <button v-if="isProcessing || !results.length" type="button" class="btn btn-main btn-primary mb-3" :disabled="!isReady || isProcessing" @click="run">{{ isProcessing ? `Procesando... ${progress} %` : files.length === 1 ? 'Redimensionar imagen' : `Redimensionar ${files.length} imágenes` }}</button>
                    <p v-if="!isReady" class="small text-danger mt-2 mb-0" role="status">Escribe el ancho y el alto en el paso 2.</p>
                    <TaskStatus :busy="isProcessing" text="Cambiando el tamaño…" :progress="progress / 100" />
                    <ImageResults :results="results" zip-name="imagenes-redimensionadas.zip" />
                </template>
                <p v-if="error" class="small text-danger mt-3 mb-0" role="alert">{{ error }}</p>
            </Panel>
        </template>
    </ToolGrid>
</template>
