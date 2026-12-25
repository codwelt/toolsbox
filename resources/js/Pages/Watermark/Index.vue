<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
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

const kind = ref('text'); // text | image
const text = ref('© Tu marca');
const font = ref('Arial');
const bold = ref(true);
const color = ref('#ffffff');
const shadow = ref(true);
const opacity = ref(60);
const size = ref(30);
const rotation = ref(0);
const margin = ref(4);
const position = ref('bottom-right');
const spacing = ref(60);
const format = ref('original');
const logoName = ref('');
let logo = null;
const logoVersion = ref(0);

const positions = [
    ['top-left', 'Arriba a la izquierda'], ['top', 'Arriba al centro'], ['top-right', 'Arriba a la derecha'],
    ['left', 'Centro izquierda'], ['center', 'Centro'], ['right', 'Centro derecha'],
    ['bottom-left', 'Abajo a la izquierda'], ['bottom', 'Abajo al centro'], ['bottom-right', 'Abajo a la derecha'],
];
const fonts = ['Arial', 'Georgia', 'Times New Roman', 'Courier New', 'Verdana', 'Impact'];
const isReady = computed(() => (kind.value === 'text' ? text.value.trim() !== '' : logoVersion.value > 0));

async function openLogo([file]) {
    try {
        const { image, width, height, release } = await loadImage(file);
        const { canvas, context } = createCanvas(width, height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        release();
        logo = canvas;
        logoName.value = file.name;
        logoVersion.value++;
    } catch {
        error.value = 'No pudimos leer el logo. Puede estar dañado.';
    }
}

/** Marca ya dibujada, con el ancho pedido, en su propio canvas. */
function buildMark(photoWidth) {
    const target = Math.max(8, (photoWidth * size.value) / 100);
    if (kind.value === 'image') {
        const { canvas, context } = createCanvas(target, (target * logo.height) / logo.width);
        context.drawImage(logo, 0, 0, canvas.width, canvas.height);
        return canvas;
    }
    const lines = text.value.split('\n');
    const face = (pixels) => `${bold.value ? '700' : '400'} ${pixels}px "${font.value}", sans-serif`;
    const { context: ruler } = createCanvas(1, 1);
    ruler.font = face(100);
    const widest = Math.max(1, ...lines.map((line) => ruler.measureText(line).width));
    const pixels = (target / widest) * 100;
    const pad = pixels * 0.15;
    const { canvas, context } = createCanvas(target + pad * 2, lines.length * pixels * 1.25 + pad);
    context.font = face(pixels);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = color.value;
    if (shadow.value) {
        context.shadowColor = 'rgba(0, 0, 0, 0.6)';
        context.shadowBlur = pixels * 0.08;
        context.shadowOffsetY = pixels * 0.03;
    }
    lines.forEach((line, index) => context.fillText(line, canvas.width / 2, pad / 2 + pixels * 1.25 * (index + 0.5)));
    return canvas;
}

function render(image, width, height) {
    const { canvas, context } = createCanvas(width, height);
    context.drawImage(image, 0, 0, width, height);
    if (!isReady.value) return canvas;
    const mark = buildMark(width);
    const angle = (rotation.value * Math.PI) / 180;
    const boxWidth = Math.abs(mark.width * Math.cos(angle)) + Math.abs(mark.height * Math.sin(angle));
    const boxHeight = Math.abs(mark.width * Math.sin(angle)) + Math.abs(mark.height * Math.cos(angle));
    const stamp = (x, y) => {
        context.save();
        context.translate(x, y);
        context.rotate(angle);
        context.drawImage(mark, -mark.width / 2, -mark.height / 2);
        context.restore();
    };
    context.globalAlpha = opacity.value / 100;
    if (position.value === 'tile') {
        const gapX = boxWidth * (1 + spacing.value / 100);
        const gapY = boxHeight * (1 + spacing.value / 100);
        let row = 0;
        for (let y = boxHeight / 2; y < height + boxHeight; y += gapY, row++) {
            for (let x = row % 2 ? 0 : gapX / 2; x < width + boxWidth; x += gapX) stamp(x, y);
        }
    } else {
        const edge = (Math.min(width, height) * margin.value) / 100;
        const x = position.value.includes('left') ? edge + boxWidth / 2 : position.value.includes('right') ? width - edge - boxWidth / 2 : width / 2;
        const y = position.value.includes('top') ? edge + boxHeight / 2 : position.value.includes('bottom') ? height - edge - boxHeight / 2 : height / 2;
        stamp(x, y);
    }
    context.globalAlpha = 1;
    return canvas;
}

const { files, results, isProcessing, progress, error, add, remove, clear, run } = useImageBatch(async (file) => {
    const { image, width, height, release } = await loadImage(file);
    try {
        const canvas = render(image, width, height);
        const type = format.value === 'original' ? writableType(file) : format.value;
        const { blob, extension } = await exportCanvas(canvas, type, type === 'image/png' ? 1 : 0.92);
        return { name: `${baseName(file.name)}-marca.${extension}`, blob, width: canvas.width, height: canvas.height };
    } finally {
        release();
    }
}, [kind, text, font, bold, color, shadow, opacity, size, rotation, margin, position, spacing, format, logoVersion]);

// Vista previa en vivo sobre la primera foto
const view = ref(null);
const hasPreview = ref(false);
let base = null;
let timer;
watch(
    () => files.value[0]?.id,
    async () => {
        base = null;
        hasPreview.value = false;
        const first = files.value[0];
        if (!first) return;
        try {
            const { image, width, height, release } = await loadImage(first.file);
            const ratio = Math.min(1, 1200 / Math.max(width, height));
            const { canvas, context } = createCanvas(width * ratio, height * ratio);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            release();
            base = canvas;
            hasPreview.value = true;
            await nextTick();
            paint();
        } catch {
            error.value = `No pudimos leer ${first.name}.`;
        }
    }
);
function paint() {
    if (!base || !view.value) return;
    const result = render(base, base.width, base.height);
    view.value.width = result.width;
    view.value.height = result.height;
    view.value.getContext('2d').drawImage(result, 0, 0);
}
watch([kind, text, font, bold, color, shadow, opacity, size, rotation, margin, position, spacing, logoVersion], () => {
    clearTimeout(timer);
    timer = setTimeout(paint, 60);
});
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
    <ToolGrid layout="half" :steps="[['Sube tus fotos', files.length > 0], ['Crea tu marca', results.length > 0], ['Descarga', results.length > 0]]" :ready="results.length > 0" @example="async () => add(await sampleImages())">
        <Panel :step="1" title="Sube tus fotos" hint="A todas se les pone la misma marca.">
            <DropZone multiple paste :compact="files.length > 0" :title="files.length ? 'Agregar más fotos' : 'Selecciona tus fotos o suéltalas aquí'" hint="No salen de tu dispositivo" @files="add" />
            <ImageQueue :files="files" :disabled="isProcessing" @remove="remove" @clear="clear" />
        </Panel>
        <Panel :step="2" title="Crea tu marca" hint="Mira cómo queda mientras la ajustas.">
            <div class="btn-group w-100 mb-3" role="group" aria-label="Tipo de marca de agua">
                <button type="button" class="btn btn-sm" :class="kind === 'text' ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="kind === 'text'" @click="kind = 'text'">Texto</button>
                <button type="button" class="btn btn-sm" :class="kind === 'image' ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="kind === 'image'" @click="kind = 'image'">Logo</button>
            </div>
            <div v-if="kind === 'text'">
                <label for="mark-text" class="form-label fw-semibold">Escribe tu marca</label>
                <textarea id="mark-text" v-model="text" class="form-control" rows="2"></textarea>
            </div>
            <DropZone v-else compact :title="logoName || 'Elige tu logo'" hint="Mejor en PNG o SVG con fondo transparente" @files="openLogo" />
            <fieldset class="mt-3">
                <legend class="form-label fs-6 fw-semibold">¿Dónde va?</legend>
                <div class="d-flex flex-wrap gap-3 align-items-center">
                    <div class="position-grid">
                        <button v-for="[value, label] in positions" :key="value" type="button" :aria-label="label" :title="label" :aria-pressed="position === value" :class="{ active: position === value }" @click="position = value"></button>
                    </div>
                    <button type="button" class="btn btn-sm" :class="position === 'tile' ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="position === 'tile'" @click="position = 'tile'">Repetir en toda la foto</button>
                </div>
            </fieldset>
            <div class="row g-3 mt-0">
                <div class="col-sm-6">
                    <label for="mark-size" class="form-label fw-semibold">Tamaño: {{ size }} %</label>
                    <input id="mark-size" v-model.number="size" type="range" class="form-range" min="5" max="100" />
                </div>
                <div class="col-sm-6">
                    <label for="mark-opacity" class="form-label fw-semibold">Opacidad: {{ opacity }} %</label>
                    <input id="mark-opacity" v-model.number="opacity" type="range" class="form-range" min="5" max="100" />
                </div>
            </div>
            <MoreOptions label="Letra, giro y formato">
                <template v-if="kind === 'text'">
                    <div class="row g-2 align-items-end">
                        <div class="col">
                            <label for="mark-font" class="form-label fw-semibold">Letra</label>
                            <select id="mark-font" v-model="font" class="form-select">
                                <option v-for="name in fonts" :key="name">{{ name }}</option>
                            </select>
                        </div>
                        <div class="col-auto">
                            <label for="mark-color" class="form-label fw-semibold">Color</label>
                            <input id="mark-color" v-model="color" type="color" class="form-control form-control-color" />
                        </div>
                    </div>
                    <div class="d-flex gap-4 my-2">
                        <div class="form-check"><input id="mark-bold" v-model="bold" class="form-check-input" type="checkbox" /><label class="form-check-label" for="mark-bold">Negrita</label></div>
                        <div class="form-check"><input id="mark-shadow" v-model="shadow" class="form-check-input" type="checkbox" /><label class="form-check-label" for="mark-shadow">Sombra</label></div>
                    </div>
                </template>
                <div class="row g-3">
                    <div class="col-6">
                        <label for="mark-rotation" class="form-label fw-semibold">Giro: {{ rotation }}°</label>
                        <input id="mark-rotation" v-model.number="rotation" type="range" class="form-range" min="-90" max="90" step="5" />
                    </div>
                    <div v-if="position === 'tile'" class="col-6">
                        <label for="mark-spacing" class="form-label fw-semibold">Separación: {{ spacing }} %</label>
                        <input id="mark-spacing" v-model.number="spacing" type="range" class="form-range" min="0" max="200" step="10" />
                    </div>
                    <div v-else class="col-6">
                        <label for="mark-margin" class="form-label fw-semibold">Margen: {{ margin }} %</label>
                        <input id="mark-margin" v-model.number="margin" type="range" class="form-range" min="0" max="20" />
                    </div>
                    <div class="col-12">
                        <label for="mark-format" class="form-label fw-semibold">Formato de salida</label>
                        <select id="mark-format" v-model="format" class="form-select">
                            <option value="original">El mismo del original</option>
                            <option value="image/jpeg">JPG</option>
                            <option value="image/png">PNG</option>
                            <option value="image/webp">WebP</option>
                        </select>
                    </div>
                </div>
            </MoreOptions>
        </Panel>
        <template #result>
            <Panel :step="3" result title="Mira cómo queda y descarga">
                <EmptyState v-if="!files.length" icon="droplet-half" title="Aquí verás tu foto con la marca" text="Sube una foto o prueba con un ejemplo: los cambios se ven al instante." />
                <template v-else>
                    <canvas v-show="hasPreview" ref="view" role="img" aria-label="Vista previa con la marca de agua" class="d-block mx-auto rounded border mb-3" style="max-width: 100%; max-height: 480px"></canvas>
                    <button v-if="isProcessing || !results.length" type="button" class="btn btn-main btn-primary mb-3" :disabled="!isReady || isProcessing" @click="run">{{ isProcessing ? `Aplicando... ${progress} %` : files.length === 1 ? 'Poner la marca' : `Poner la marca en ${files.length} fotos` }}</button>
                    <p v-if="!isReady" class="small text-danger mt-2 mb-0" role="status">{{ kind === 'text' ? 'Escribe el texto de la marca.' : 'Elige tu logo en el paso 2.' }}</p>
                    <TaskStatus :busy="isProcessing" text="Poniendo tu marca…" :progress="progress / 100" />
                    <ImageResults :results="results" zip-name="fotos-con-marca.zip" />
                </template>
                <p v-if="error" class="small text-danger mt-3 mb-0" role="alert">{{ error }}</p>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
/* Un recuadro que imita la foto: se toca la zona donde va la marca. */
.position-grid { display: grid; grid-template-columns: repeat(3, 44px); gap: 4px; padding: 6px; background: #dfe9ea; border-radius: 0.6rem; }
.position-grid button { height: 34px; background: #fff; border: 1px solid #9dbabf; border-radius: 0.35rem; }
.position-grid button:hover { background: #e8f3f3; }
.position-grid button.active { background: var(--bs-primary); }
</style>
