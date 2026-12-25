<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { baseName } from '@/lib/files';
import { createCanvas, exportCanvas, loadImage, writableType } from '@/lib/images';
import { useImageBatch } from '@/lib/useImageBatch';
import DropZone from '@/Components/DropZone.vue';
import ImageQueue from '@/Components/ImageQueue.vue';
import ImageResults from '@/Components/ImageResults.vue';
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
});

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
    <div class="tool-page">
        <div class="container py-4">
            <div class="row g-4">
                <div class="col-lg-5">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-4 d-grid gap-3">
                            <DropZone multiple paste title="Selecciona tus fotos o suéltalas aquí" hint="Una o varias: a todas se les pone la misma marca" @files="add" />

                            <div class="btn-group w-100" role="group" aria-label="Tipo de marca de agua">
                                <button type="button" class="btn btn-sm" :class="kind === 'text' ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="kind === 'text'" @click="kind = 'text'">Texto</button>
                                <button type="button" class="btn btn-sm" :class="kind === 'image' ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="kind === 'image'" @click="kind = 'image'">Logo</button>
                            </div>

                            <template v-if="kind === 'text'">
                                <div>
                                    <label for="mark-text" class="form-label small fw-semibold">Texto de la marca</label>
                                    <textarea id="mark-text" v-model="text" class="form-control" rows="2"></textarea>
                                </div>
                                <div class="row g-2 align-items-end">
                                    <div class="col">
                                        <label for="mark-font" class="form-label small fw-semibold">Letra</label>
                                        <select id="mark-font" v-model="font" class="form-select">
                                            <option v-for="name in fonts" :key="name">{{ name }}</option>
                                        </select>
                                    </div>
                                    <div class="col-auto">
                                        <label for="mark-color" class="form-label small fw-semibold">Color</label>
                                        <input id="mark-color" v-model="color" type="color" class="form-control form-control-color" />
                                    </div>
                                </div>
                                <div class="d-flex gap-4">
                                    <div class="form-check"><input id="mark-bold" v-model="bold" class="form-check-input" type="checkbox" /><label class="form-check-label" for="mark-bold">Negrita</label></div>
                                    <div class="form-check"><input id="mark-shadow" v-model="shadow" class="form-check-input" type="checkbox" /><label class="form-check-label" for="mark-shadow">Sombra</label></div>
                                </div>
                            </template>
                            <DropZone v-else compact :title="logoName || 'Elige tu logo'" hint="Mejor en PNG o SVG con fondo transparente" @files="openLogo" />

                            <fieldset>
                                <legend class="fs-6 fw-semibold small">Posición</legend>
                                <div class="d-flex gap-3 align-items-center">
                                    <div class="position-grid">
                                        <button v-for="[value, label] in positions" :key="value" type="button" :aria-label="label" :title="label" :aria-pressed="position === value" :class="{ active: position === value }" @click="position = value"></button>
                                    </div>
                                    <button type="button" class="btn btn-sm" :class="position === 'tile' ? 'btn-primary' : 'btn-outline-secondary'" :aria-pressed="position === 'tile'" @click="position = 'tile'">Repetir en toda la foto</button>
                                </div>
                            </fieldset>

                            <div class="row g-3">
                                <div class="col-6">
                                    <label for="mark-size" class="form-label small fw-semibold">Tamaño: {{ size }} %</label>
                                    <input id="mark-size" v-model.number="size" type="range" class="form-range" min="5" max="100" />
                                </div>
                                <div class="col-6">
                                    <label for="mark-opacity" class="form-label small fw-semibold">Opacidad: {{ opacity }} %</label>
                                    <input id="mark-opacity" v-model.number="opacity" type="range" class="form-range" min="5" max="100" />
                                </div>
                                <div class="col-6">
                                    <label for="mark-rotation" class="form-label small fw-semibold">Giro: {{ rotation }}°</label>
                                    <input id="mark-rotation" v-model.number="rotation" type="range" class="form-range" min="-90" max="90" step="5" />
                                </div>
                                <div v-if="position === 'tile'" class="col-6">
                                    <label for="mark-spacing" class="form-label small fw-semibold">Separación: {{ spacing }} %</label>
                                    <input id="mark-spacing" v-model.number="spacing" type="range" class="form-range" min="0" max="200" step="10" />
                                </div>
                                <div v-else class="col-6">
                                    <label for="mark-margin" class="form-label small fw-semibold">Margen: {{ margin }} %</label>
                                    <input id="mark-margin" v-model.number="margin" type="range" class="form-range" min="0" max="20" />
                                </div>
                            </div>

                            <div>
                                <label for="mark-format" class="form-label small fw-semibold">Formato de salida</label>
                                <select id="mark-format" v-model="format" class="form-select">
                                    <option value="original">El mismo del original</option>
                                    <option value="image/jpeg">JPG</option>
                                    <option value="image/png">PNG</option>
                                    <option value="image/webp">WebP</option>
                                </select>
                            </div>

                            <button type="button" class="btn btn-primary" :disabled="!files.length || !isReady || isProcessing" @click="run">
                                {{ isProcessing ? `Aplicando... ${progress} %` : 'Aplicar marca de agua' }}
                            </button>
                            <div v-if="error" class="alert alert-danger small mb-0" role="alert">{{ error }}</div>
                        </div>
                    </div>
                </div>

                <div class="col-lg-7">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-4 d-grid gap-4">
                            <ImageResults :results="results" zip-name="fotos-con-marca.zip" />
                            <div>
                                <h2 class="h5 mb-3">Vista previa</h2>
                                <canvas v-show="hasPreview" ref="view" role="img" aria-label="Vista previa con la marca de agua" class="d-block mx-auto rounded border" style="max-width: 100%; max-height: 520px"></canvas>
                                <p v-if="!hasPreview" class="text-muted text-center py-5 mb-0">Agrega una foto para ver la marca mientras la ajustas.</p>
                                <p class="small text-muted mt-3 mb-0">Las fotos no salen de tu navegador.</p>
                            </div>
                            <ImageQueue :files="files" :disabled="isProcessing" @remove="remove" @clear="clear" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.position-grid {
    display: grid;
    grid-template-columns: repeat(3, 38px);
    gap: 4px;
}

.position-grid button {
    height: 30px;
    background: #fff;
    border: 1px solid #9dbabf;
    border-radius: 0.35rem;
}

.position-grid button:hover {
    background: #e8f3f3;
}

.position-grid button.active {
    background: var(--bs-primary);
}
</style>
