<script setup>
import { computed, ref, watch } from 'vue';
import { baseName, formatBytes } from '@/lib/files';
import { createCanvas, exportCanvas, exportToSize, loadImage, writableType } from '@/lib/images';
import { useImageBatch } from '@/lib/useImageBatch';
import DropZone from '@/Components/DropZone.vue';
import ImageQueue from '@/Components/ImageQueue.vue';
import ImageResults from '@/Components/ImageResults.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import Panel from '@/Components/Panel.vue';
import ChoiceCards from '@/Components/ChoiceCards.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import EmptyState from '@/Components/EmptyState.vue';
import TaskStatus from '@/Components/TaskStatus.vue';
import { sampleImages } from '@/lib/samples';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const mode = ref('quality'); // quality | size
const quality = ref(75);
const targetKb = ref(200);
const format = ref('original');
const limitSize = ref(false);
const maxWidth = ref(1920);
const maxHeight = ref(1920);

// Cada uso trae su calidad y su medida máxima.
const presets = { keep: [75, 0], web: [75, 1920], blog: [75, 1200], social: [82, 1080], mail: [65, 1000] };
const goals = [
    ['keep', 'Solo que pesen menos', 'Conserva las medidas'], ['web', 'Página web', 'Hasta 1920 px'], ['blog', 'Blog o tienda', 'Hasta 1200 px'],
    ['social', 'Redes sociales', 'Hasta 1080 px'], ['mail', 'Correo', 'Lo más liviano'], ['size', 'Un peso exacto', 'Tú pones el límite'],
];
const goal = ref('keep');
watch(goal, (value) => {
    mode.value = value === 'size' ? 'size' : 'quality';
    const [level, side] = presets[value] || [quality.value, 0];
    quality.value = level;
    limitSize.value = side > 0;
    if (side) maxWidth.value = maxHeight.value = side;
}, { flush: 'sync' });

const batch = useImageBatch(async (file) => {
    const { image, width, height, release } = await loadImage(file);
    try {
        const ratio = limitSize.value ? Math.min(1, (maxWidth.value || Infinity) / width, (maxHeight.value || Infinity) / height) : 1;
        const { canvas, context } = createCanvas(width * ratio, height * ratio);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        const type = format.value === 'original' ? writableType(file) : format.value;
        const keepsFormat = type === file.type;
        if (mode.value === 'size') {
            const limit = Math.max(1, targetKb.value || 1) * 1024;
            if (ratio === 1 && keepsFormat && file.size <= limit) return original(file, width, height);
            const result = await exportToSize(canvas, type, limit);
            if (!result) throw Object.assign(new Error('TOO_SMALL'), { userMessage: `no se puede bajar a ${targetKb.value} KB; prueba un peso mayor` });
            return {
                name: `${baseName(file.name)}-comprimida.${result.extension}`,
                blob: result.blob,
                width: result.width,
                height: result.height,
                note: result.width < canvas.width ? 'se redujeron las medidas para llegar al peso' : '',
            };
        }

        const { blob, extension } = await exportCanvas(canvas, type, quality.value / 100);
        // Si no cambió nada y pesa más, el original ya era la mejor opción.
        if (ratio === 1 && keepsFormat && blob.size >= file.size) return original(file, width, height);
        return { name: `${baseName(file.name)}-comprimida.${extension}`, blob, width: canvas.width, height: canvas.height };
    } finally {
        release();
    }
}, [mode, quality, targetKb, format, limitSize, maxWidth, maxHeight]);
const { files, results, isProcessing, progress, error, add, remove, clear, run } = batch;

function original(file, width, height) {
    return { name: file.name, blob: file, width, height, note: 'ya estaba optimizada' };
}

// Comparación antes / después
const comparedId = ref(null);
const divider = ref(50);
const compared = computed(() => {
    const result = results.value.find((item) => item.id === comparedId.value) || results.value[0];
    const source = result && files.value.find((item) => item.id === result.id);
    if (!source?.preview) return null;
    return { ...result, before: source.preview };
});
</script>

<template>
    <ToolGrid :steps="[['Sube tus imágenes', files.length > 0], ['Di para qué son', results.length > 0], ['Descarga', results.length > 0]]" :ready="results.length > 0" @example="async () => add(await sampleImages())">
        <Panel :step="1" title="Sube tus imágenes" hint="Una o varias. No salen de tu dispositivo.">
            <DropZone multiple paste :compact="files.length > 0" :title="files.length ? 'Agregar más imágenes' : undefined" hint="JPG, PNG, WebP, AVIF o HEIC. También puedes pegarlas con Ctrl + V." @files="add" />
            <ImageQueue :files="files" :disabled="isProcessing" @remove="remove" @clear="clear" />
        </Panel>
        <Panel :step="2" title="¿Para qué las necesitas?" hint="Elegimos los ajustes por ti.">
            <ChoiceCards v-model="goal" label="Uso de las imágenes" :options="goals" />
            <div v-if="goal === 'size'" class="mt-3">
                <label for="compress-target" class="form-label fw-semibold">Peso máximo por imagen (KB)</label>
                <input id="compress-target" v-model.number="targetKb" type="number" class="form-control" min="1" />
                <p class="small text-muted mt-1 mb-0">Buscamos la mejor calidad que no pase de ese peso. 1 MB son 1024 KB.</p>
            </div>
            <MoreOptions label="Ajustar a mi gusto" hint="Calidad, formato y medidas">
                <div v-if="mode === 'quality'" class="mb-3">
                    <label for="compress-quality" class="form-label fw-semibold">Calidad: {{ quality }} %</label>
                    <input id="compress-quality" v-model.number="quality" type="range" class="form-range" min="10" max="100" step="1" />
                    <p class="small text-muted mb-0">Más baja, menos peso. En PNG se reduce la cantidad de colores y se conserva la transparencia.</p>
                </div>
                <div class="mb-3">
                    <label for="compress-format" class="form-label fw-semibold">Formato de salida</label>
                    <select id="compress-format" v-model="format" class="form-select">
                        <option value="original">El mismo del original</option>
                        <option value="image/webp">WebP (recomendado para web)</option>
                        <option value="image/avif">AVIF (pesa menos, tarda más)</option>
                        <option value="image/jpeg">JPG</option>
                        <option value="image/png">PNG</option>
                    </select>
                </div>
                <div class="form-check form-switch">
                    <input id="compress-limit" v-model="limitSize" class="form-check-input" type="checkbox" />
                    <label class="form-check-label" for="compress-limit">Limitar medidas</label>
                </div>
                <div v-if="limitSize" class="row g-2 mt-1">
                    <div class="col-6">
                        <label for="compress-width" class="form-label">Ancho máximo (px)</label>
                        <input id="compress-width" v-model.number="maxWidth" type="number" class="form-control" min="1" />
                    </div>
                    <div class="col-6">
                        <label for="compress-height" class="form-label">Alto máximo (px)</label>
                        <input id="compress-height" v-model.number="maxHeight" type="number" class="form-control" min="1" />
                    </div>
                </div>
            </MoreOptions>
        </Panel>
        <template #result>
            <Panel :step="3" result title="Comprime y descarga">
                <EmptyState v-if="!files.length" icon="file-zip" title="Aquí verás cuánto bajaron de peso" text="Sube una imagen para empezar. También podrás comparar el antes y el después." />
                <template v-else>
                    <button v-if="isProcessing || !results.length" type="button" class="btn btn-main btn-primary mb-3" :disabled="isProcessing" @click="run">{{ isProcessing ? `Comprimiendo... ${progress} %` : files.length === 1 ? 'Comprimir imagen' : `Comprimir ${files.length} imágenes` }}</button>
                    <TaskStatus :busy="isProcessing" text="Comprimiendo tus imágenes…" :progress="progress / 100" :error="error" />
                    <ImageResults :results="results" savings zip-name="imagenes-comprimidas.zip" />
                    <div v-if="compared" class="mt-4">
                        <div class="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-2">
                            <h3 class="h6 fw-bold mb-0">Compara el antes y el después</h3>
                            <select v-if="results.length > 1" v-model="comparedId" class="form-select form-select-sm w-auto" aria-label="Imagen que quieres comparar" data-share-skip>
                                <option :value="null">{{ results[0].source }}</option>
                                <option v-for="item in results.slice(1)" :key="item.id" :value="item.id">{{ item.source }}</option>
                            </select>
                        </div>
                        <div class="compare checkerboard">
                            <img :src="compared.preview" alt="Imagen comprimida" />
                            <img :src="compared.before" alt="Imagen original" :style="{ clipPath: `inset(0 ${100 - divider}% 0 0)` }" />
                            <span class="compare-line" :style="{ left: `${divider}%` }"></span>
                        </div>
                        <div class="d-flex justify-content-between small text-muted mt-1">
                            <span>Original · {{ formatBytes(compared.originalSize) }}</span><span>Comprimida · {{ formatBytes(compared.blob.size) }}</span>
                        </div>
                        <input v-model.number="divider" type="range" class="form-range" min="0" max="100" aria-label="Mover la línea de comparación" data-share-skip />
                    </div>
                </template>
                <p v-if="!files.length && error" class="small text-danger mb-0" role="alert">{{ error }}</p>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.compare {
    position: relative;
    display: grid;
    overflow: hidden;
    border-radius: 0.6rem;
}

.compare img {
    grid-area: 1 / 1;
    width: 100%;
    max-height: 420px;
    object-fit: contain;
}

.compare-line {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    background: var(--tb-amber);
}
</style>
