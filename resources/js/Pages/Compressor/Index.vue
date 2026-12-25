<script setup>
import { computed, ref } from 'vue';
import { baseName, formatBytes } from '@/lib/files';
import { createCanvas, exportCanvas, exportToSize, loadImage, writableType } from '@/lib/images';
import { useImageBatch } from '@/lib/useImageBatch';
import DropZone from '@/Components/DropZone.vue';
import ImageQueue from '@/Components/ImageQueue.vue';
import ImageResults from '@/Components/ImageResults.vue';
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

const presets = [
    { id: 'web', label: 'Página web', quality: 75, size: 1920 },
    { id: 'blog', label: 'Blog o tienda', quality: 75, size: 1200 },
    { id: 'social', label: 'Redes sociales', quality: 82, size: 1080 },
    { id: 'mail', label: 'Correo', quality: 65, size: 1000 },
];

function applyPreset(preset) {
    mode.value = 'quality';
    quality.value = preset.quality;
    limitSize.value = true;
    maxWidth.value = preset.size;
    maxHeight.value = preset.size;
}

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
});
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
    <div class="tool-page">
        <div class="container py-4">
            <div class="row g-4">
                <div class="col-lg-5">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-4">
                            <DropZone multiple paste hint="JPG, PNG, WebP, AVIF o HEIC. También puedes pegarlas con Ctrl + V." @files="add" />

                            <div class="d-flex flex-wrap gap-2 my-3" role="group" aria-label="Ajustes rápidos">
                                <button v-for="preset in presets" :key="preset.id" type="button" class="btn btn-sm btn-outline-secondary" @click="applyPreset(preset)">{{ preset.label }}</button>
                            </div>

                            <div class="btn-group w-100 mb-3" role="group" aria-label="Modo de compresión">
                                <button type="button" class="btn btn-sm" :class="mode === 'quality' ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="mode === 'quality'" @click="mode = 'quality'">Por calidad</button>
                                <button type="button" class="btn btn-sm" :class="mode === 'size' ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="mode === 'size'" @click="mode = 'size'">Por peso máximo</button>
                            </div>

                            <div v-if="mode === 'quality'" class="mb-3">
                                <label for="compress-quality" class="form-label small fw-semibold">Calidad: {{ quality }} %</label>
                                <input id="compress-quality" v-model.number="quality" type="range" class="form-range" min="10" max="100" step="1" />
                                <p class="small text-muted mb-0">En PNG se reduce la cantidad de colores y se conserva la transparencia.</p>
                            </div>
                            <div v-else class="mb-3">
                                <label for="compress-target" class="form-label small fw-semibold">Peso máximo por imagen (KB)</label>
                                <input id="compress-target" v-model.number="targetKb" type="number" class="form-control" min="1" />
                                <p class="small text-muted mt-1 mb-0">Buscamos la mejor calidad que no pase de ese peso.</p>
                            </div>

                            <div class="mb-3">
                                <label for="compress-format" class="form-label small fw-semibold">Formato de salida</label>
                                <select id="compress-format" v-model="format" class="form-select">
                                    <option value="original">El mismo del original</option>
                                    <option value="image/webp">WebP (recomendado para web)</option>
                                    <option value="image/avif">AVIF (pesa menos, tarda más)</option>
                                    <option value="image/jpeg">JPG</option>
                                    <option value="image/png">PNG</option>
                                </select>
                            </div>

                            <div class="form-check form-switch mb-2">
                                <input id="compress-limit" v-model="limitSize" class="form-check-input" type="checkbox" />
                                <label class="form-check-label" for="compress-limit">Limitar medidas</label>
                            </div>
                            <div v-if="limitSize" class="row g-2 mb-2">
                                <div class="col-6">
                                    <label for="compress-width" class="form-label small">Ancho máximo (px)</label>
                                    <input id="compress-width" v-model.number="maxWidth" type="number" class="form-control" min="1" />
                                </div>
                                <div class="col-6">
                                    <label for="compress-height" class="form-label small">Alto máximo (px)</label>
                                    <input id="compress-height" v-model.number="maxHeight" type="number" class="form-control" min="1" />
                                </div>
                            </div>

                            <button type="button" class="btn btn-primary w-100 mt-2" :disabled="!files.length || isProcessing" @click="run">
                                {{ isProcessing ? `Comprimiendo... ${progress} %` : 'Comprimir imágenes' }}
                            </button>
                            <div v-if="isProcessing" class="progress mt-2" style="height: 6px">
                                <div class="progress-bar" role="progressbar" aria-label="Progreso de la compresión" :style="{ width: progress + '%' }" :aria-valuenow="progress" aria-valuemin="0" aria-valuemax="100"></div>
                            </div>
                            <div v-if="error" class="alert alert-danger small mt-3 mb-0" role="alert">{{ error }}</div>
                        </div>
                    </div>
                </div>

                <div class="col-lg-7">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-4 d-grid gap-4">
                            <p v-if="!files.length" class="text-muted text-center py-5 mb-0">Aquí verás tus imágenes, el peso final y la comparación con el original.</p>
                            <ImageResults :results="results" savings zip-name="imagenes-comprimidas.zip" />
                            <div v-if="compared">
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
                            <ImageQueue :files="files" :disabled="isProcessing" @remove="remove" @clear="clear" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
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
