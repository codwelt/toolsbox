<script setup>
import { computed, nextTick, ref, onBeforeUnmount, watch } from 'vue';
import { exportCanvas, loadImage } from '@/lib/images';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({
    layout: AppLayout,
});

const props = defineProps({
    seo: {
        type: Object,
        required: true,
    },
});

const seoData = computed(() => props.seo || {});
const pageDescription = computed(
    () =>
        seoData.value.description ||
        'Reduce el peso de tus imágenes JPG, PNG o WebP con control de calidad y tamaño, listo para web.'
);

// -------------------- ESTADO --------------------
const files = ref([]); // objetos con { id, file, name, size, type, previewUrl }
const compressed = ref([]);
const quality = ref(0.7);
const maxWidth = ref(1920);
const maxHeight = ref(1080);
const isProcessing = ref(false);
const progress = ref(0); // 0–100

const keepAspect = ref(true); // Mantener proporción ancho/alto
const originalAspectRatio = ref(maxWidth.value / maxHeight.value || 16 / 9);
const isAdjustingSize = ref(false);

const uploadMessage = ref('');

// Presets según objetivo
const presets = [
    {
        id: 'web',
        label: 'Sitio web / Landing page',
        width: 1600,
        height: 900,
        quality: 0.75,
        description:
            'Ideal para banners y secciones principales de una página web. Buen equilibrio entre calidad y peso (150–300 KB recomendado).',
    },
    {
        id: 'blog',
        label: 'Blog / Artículos',
        width: 1200,
        height: 800,
        quality: 0.75,
        description:
            'Perfecto para imágenes de contenido y entradas de blog. Peso sugerido: 100–200 KB por imagen.',
    },
    {
        id: 'app',
        label: 'Aplicación web o móvil',
        width: 1024,
        height: 1024,
        quality: 0.8,
        description:
            'Pensado para recursos internos de una app. Prioriza nitidez manteniendo un peso contenido (hasta ~300 KB).',
    },
    {
        id: 'social-square',
        label: 'Redes sociales (cuadrado)',
        width: 1080,
        height: 1080,
        quality: 0.8,
        description:
            'Formato clásico para Instagram y redes sociales. Ideal para posts de feed y carruseles.',
    },
    {
        id: 'social-story',
        label: 'Redes sociales (stories/reels)',
        width: 1080,
        height: 1920,
        quality: 0.8,
        description:
            'Relación vertical para historias y reels. Peso recomendado por pieza: 200–400 KB.',
    },
];

const selectedPreset = ref('custom');

const currentPresetDescription = computed(() => {
    const preset = presets.find((p) => p.id === selectedPreset.value);
    if (!preset) {
        return 'Configura manualmente el ancho, alto y la calidad según las necesidades de tu proyecto.';
    }
    return preset.description;
});

// -------------------- UTILIDADES --------------------
function formatBytes(bytes) {
    if (!bytes && bytes !== 0) return '';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    const value = bytes / Math.pow(1024, i);
    return `${value.toFixed(2)} ${sizes[i]}`;
}

function clearCompressed() {
    compressed.value.forEach((item) => {
        if (item.url) {
            URL.revokeObjectURL(item.url);
        }
    });
    compressed.value = [];
}

function clearFiles() {
    files.value.forEach((item) => {
        if (item.previewUrl) {
            URL.revokeObjectURL(item.previewUrl);
        }
    });
    files.value = [];
}

// -------------------- MANEJO DE ARCHIVOS --------------------
function handleFileChange(e) {
    const selected = Array.from(e.target.files || []);
    processFiles(selected, { append: true });
    e.target.value = '';
}

function removeFile(id) {
    const index = files.value.findIndex((f) => f.id === id);
    if (index !== -1) {
        const item = files.value[index];
        if (item.previewUrl) {
            URL.revokeObjectURL(item.previewUrl);
        }
        files.value.splice(index, 1);
    }
    if (!files.value.length) {
        uploadMessage.value = 'No hay imágenes seleccionadas actualmente.';
    }
}

// -------------------- PRESETS --------------------
function onPresetChange() {
    if (selectedPreset.value === 'custom') {
        return;
    }
    const preset = presets.find((p) => p.id === selectedPreset.value);
    if (!preset) return;

    keepAspect.value = true;
    originalAspectRatio.value = preset.width / preset.height;

    maxWidth.value = preset.width;
    maxHeight.value = preset.height;
    quality.value = preset.quality;
}

// -------------------- ASPECT RATIO WATCHERS --------------------
watch(keepAspect, (val) => {
    if (val && maxWidth.value > 0 && maxHeight.value > 0) {
        originalAspectRatio.value = maxWidth.value / maxHeight.value;
    }
});

watch(maxWidth, (newVal) => {
    if (!keepAspect.value || isAdjustingSize.value) return;
    if (!newVal || newVal <= 0) return;
    isAdjustingSize.value = true;
    maxHeight.value = Math.round(newVal / originalAspectRatio.value);
    nextTick(() => (isAdjustingSize.value = false));
});

watch(maxHeight, (newVal) => {
    if (!keepAspect.value || isAdjustingSize.value) return;
    if (!newVal || newVal <= 0) return;
    isAdjustingSize.value = true;
    maxWidth.value = Math.round(newVal * originalAspectRatio.value);
    nextTick(() => (isAdjustingSize.value = false));
});

// -------------------- COMPRESIÓN --------------------
function createCanvas(img) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    let width;
    let height;

    if (keepAspect.value) {
        const ratio = Math.min(
            maxWidth.value / img.width || 1,
            maxHeight.value / img.height || 1,
            1
        );
        width = Math.max(1, Math.round(img.width * ratio));
        height = Math.max(1, Math.round(img.height * ratio));
    } else {
        width = maxWidth.value > 0 ? maxWidth.value : img.width;
        height = maxHeight.value > 0 ? maxHeight.value : img.height;
    }

    canvas.width = width;
    canvas.height = height;

    return { canvas, ctx };
}

async function compressSingle(file, index) {
    const { image, release } = await loadImage(file);
    try {
        const { canvas, ctx } = createCanvas(image);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        const { blob, extension } = await exportCanvas(canvas, file.type, quality.value);

        // Si no se redujo el tamaño en píxeles y el resultado pesa más, el original ya era la mejor opción.
        const sameSize = canvas.width === image.width && canvas.height === image.height;
        const keepOriginal = sameSize && blob.size >= file.size;
        const originalExtension = file.name.includes('.') ? file.name.split('.').pop() : extension;

        return {
            name: `toolsbox-compress-${index}.${keepOriginal ? originalExtension : extension}`,
            originalSize: file.size,
            newSize: keepOriginal ? file.size : blob.size,
            url: URL.createObjectURL(keepOriginal ? file : blob),
        };
    } finally {
        release();
    }
}

async function compressImages() {
    if (!files.value.length || isProcessing.value) return;

    isProcessing.value = true;
    progress.value = 0;
    clearCompressed();

    const total = files.value.length;
    const queue = [...files.value];
    let processed = 0;
    const failed = [];

    for (const item of queue) {
        let result = null;
        try {
            result = await compressSingle(item.file, processed + 1);
        } catch (error) {
            console.error(error);
            failed.push(item.name);
        }
        if (result) {
            compressed.value.push(result);
        }

        // Eliminar la imagen original de la lista de seleccionadas
        const index = files.value.findIndex((f) => f.id === item.id);
        if (index !== -1) {
            const fileItem = files.value[index];
            if (fileItem.previewUrl) {
                URL.revokeObjectURL(fileItem.previewUrl);
            }
            files.value.splice(index, 1);
        }

        processed++;
        progress.value = Math.round((processed / total) * 100);
    }

    isProcessing.value = false;
    uploadMessage.value = failed.length
        ? `No pudimos leer: ${failed.join(', ')}. El archivo puede estar dañado.`
        : 'Proceso de compresión finalizado correctamente.';
}

// -------------------- DESCARGAS --------------------
function download(file) {
    const a = document.createElement('a');
    a.href = file.url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
}

function downloadAll() {
    compressed.value.forEach((f, index) => {
        setTimeout(() => download(f), index * 400);
    });
}

// -------------------- JSON-LD / SEO --------------------
// Drag & drop
const isDragging = ref(false);

function processFiles(selected, { append = false } = {}) {
    const valid = selected.filter((f) => f.type.startsWith('image/'));

    if (!append) {
        clearFiles();
        clearCompressed();
    }

    if (!valid.length) {
        if (selected.length) {
            uploadMessage.value = 'Los archivos seleccionados no son imágenes válidas.';
        }
        return;
    }

    const existingSignatures = new Set(
        files.value.map((f) => `${f.name}-${f.size}-${f.type}`)
    );
    const additions = valid
        .filter((file) => !existingSignatures.has(`${file.name}-${file.size}-${file.type}`))
        .map((file, index) => ({
            id: `${Date.now()}-${index}-${file.name}`,
            file,
            name: file.name,
            size: file.size,
            type: file.type,
            previewUrl: URL.createObjectURL(file),
        }));

    if (append) {
        files.value = [...files.value, ...additions];
    } else {
        files.value = additions;
    }

    if (additions.length) {
        uploadMessage.value = `${additions.length} imagen(es) agregada(s) correctamente.`;
    }
}

function handleDrop(event) {
    event.preventDefault();
    isDragging.value = false;
    const dropped = Array.from(event.dataTransfer?.files || []);
    processFiles(dropped, { append: true });
}

function handleDragOver(event) {
    event.preventDefault();
    isDragging.value = true;
}

function handleDragLeave() {
    isDragging.value = false;
}

onBeforeUnmount(() => {
    clearCompressed();
    clearFiles();
});
</script>

<template>
        <section class="py-5 bg-dark text-white">
            <div class="container">
                <div class="row align-items-center">
                    <div class="col-lg-10">
                        <p class="text-uppercase small mb-2 text-info fw-semibold">Compresor de imágenes</p>
                        <h1 class="display-5 fw-bold mb-3">
                            {{ seoData.h1 }}
                        </h1>
                        <p class="lead text-white-50 mb-3">
                            {{ pageDescription }}
                        </p>
                        <div class="d-flex flex-wrap gap-2">
                            <span class="badge bg-info text-dark">Controla calidad</span>
                            <span class="badge bg-info text-dark">Ajusta dimensiones</span>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <div class="container py-5">

            <!-- TARJETA PRINCIPAL DE HERRAMIENTA -->
            <div class="row justify-content-center mb-4">
                <div class="col-md">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-4 p-md-5 text-center">
                            <div class="mb-3">
                                <div class="upload-area mx-auto mb-2" :class="{ 'is-dragging': isDragging }"
                                    @dragover.prevent="handleDragOver" @dragenter.prevent="handleDragOver"
                                    @dragleave="handleDragLeave" @drop.prevent="handleDrop">
                                    <label
                                        class="w-100 h-100 d-flex flex-column align-items-center justify-content-center cursor-pointer">
                                        <div class="mb-2 display-6 text-primary">
                                            📷
                                        </div>
                                        <p class="fw-semibold mb-1">
                                            Selecciona imágenes o suéltalas aquí
                                        </p>
                                        <p class="small text-muted mb-0">
                                            Formatos admitidos: JPG, PNG, WebP
                                        </p>
                                        <input type="file" class="d-none" multiple accept="image/*"
                                            @change="handleFileChange" />
                                    </label>
                                </div>
                                <p v-if="uploadMessage" class="small mt-1 mb-0"
                                    :class="files.length ? 'text-success' : 'text-danger'">
                                    {{ uploadMessage }}
                                </p>
                            </div>

                            <!-- Controles de calidad y tamaño -->
                            <div class="row g-3 justify-content-center mb-3">
                                <div class="col-md-4">
                                    <div class="text-start text-md-center">
                                        <label class="form-label fw-semibold small text-uppercase text-muted">
                                            Calidad
                                        </label>
                                        <input type="range" min="0.2" max="1" step="0.05" v-model.number="quality"
                                            class="form-range" />
                                        <div class="small text-muted">
                                            {{ Math.round(quality * 100) }}% de calidad aproximada
                                        </div>
                                    </div>
                                </div>

                                <div class="col-md-4">
                                    <div class="text-start text-md-center">
                                        <label class="form-label fw-semibold small text-uppercase text-muted">
                                            Ancho máximo (px)
                                        </label>
                                        <input type="number" v-model.number="maxWidth"
                                            class="form-control form-control-sm text-center" min="1" />
                                    </div>
                                </div>

                                <div class="col-md-4">
                                    <div class="text-start text-md-center">
                                        <label class="form-label fw-semibold small text-uppercase text-muted">
                                            Alto máximo (px)
                                        </label>
                                        <input type="number" v-model.number="maxHeight"
                                            class="form-control form-control-sm text-center" min="1" />
                                    </div>
                                </div>
                            </div>

                            <!-- Presets y proporción -->
                            <div class="row g-3 justify-content-center mb-3">
                                <div class="col-md-6">
                                    <div class="text-start text-md-center">
                                        <label class="form-label fw-semibold small text-uppercase text-muted">
                                            Objetivo de uso
                                        </label>
                                        <select v-model="selectedPreset" @change="onPresetChange"
                                            class="form-select form-select-sm">
                                            <option value="custom">Configuración personalizada</option>
                                            <option v-for="preset in presets" :key="preset.id" :value="preset.id">
                                                {{ preset.label }}
                                            </option>
                                        </select>
                                        <p class="small text-muted mt-2 mb-0">
                                            {{ currentPresetDescription }}
                                        </p>
                                    </div>
                                </div>

                                <div class="col-md-6">
                                    <div class="text-start text-md-center mt-md-4 pt-md-1">
                                        <div
                                            class="form-check form-switch d-flex align-items-center justify-content-md-center justify-content-start">
                                            <input class="form-check-input me-2" type="checkbox" id="keepAspect"
                                                v-model="keepAspect" />
                                            <label class="form-check-label small text-muted" for="keepAspect">
                                                Mantener proporción entre ancho y alto
                                            </label>
                                        </div>
                                        <p class="small text-muted mt-1 mb-0">
                                            Desactiva esta opción si quieres forzar exactamente las medidas
                                            indicadas (puede deformar la imagen).
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <!-- Botón de compresión -->
                            <div class="d-grid gap-2 d-sm-flex justify-content-sm-center mt-4">
                                <button type="button" class="btn btn-primary btn-lg px-4"
                                    :disabled="!files.length || isProcessing" @click="compressImages">
                                    <span v-if="!isProcessing">
                                        Comprimir imágenes
                                    </span>
                                    <span v-else>
                                        Procesando...
                                    </span>
                                </button>
                            </div>

                            <!-- BARRA DE PROGRESO -->
                            <div v-if="isProcessing" class="mt-3">
                                <div class="progress" style="height: 8px;">
                                    <div class="progress-bar" role="progressbar" :style="{ width: progress + '%' }"
                                        :aria-valuenow="progress" aria-valuemin="0" aria-valuemax="100"></div>
                                </div>
                                <p class="small text-muted mt-2 mb-0 text-center">
                                    Comprimiendo imágenes... {{ progress }}% completado
                                </p>
                            </div>

                            <p class="small text-muted mt-3 mb-0">
                                Todas las imágenes se comprimen manteniendo el equilibrio entre
                                calidad visual y peso del archivo.
                            </p>
                        </div>
                    </div>
                </div>

                <!-- COLUMNA DERECHA: LISTAS -->
                <div class="col-md card border-0 shadow-sm mt-3 mt-md-0">
                    <!-- LISTA DE IMÁGENES SELECCIONADAS -->
                    <div v-if="files.length" class="row mb-4">
                        <div class="col-md-12 mx-auto">
                            <div>
                                <div class="card-header bg-white">
                                    <h2 class="h6 mb-0 fw-semibold">
                                        Imágenes seleccionadas
                                    </h2>
                                </div>
                                <div class="card-body p-3">
                                    <ul class="list-group list-group-flush">
                                        <li v-for="f in files" :key="f.id"
                                            class="list-group-item d-flex align-items-center">
                                            <div class="d-flex align-items-center flex-grow-1">
                                                <img :src="f.previewUrl" alt="Vista previa de la imagen"
                                                    class="me-3 rounded"
                                                    style="width: 48px; height: 48px; object-fit: cover;" />
                                                <div class="me-2 flex-grow-1">
                                                    <div class="text-truncate small fw-semibold">
                                                        {{ f.name }}
                                                    </div>
                                                    <div class="small text-muted">
                                                        {{ formatBytes(f.size) }}
                                                    </div>
                                                </div>
                                            </div>
                                            <button type="button" class="btn btn-sm btn-outline-danger"
                                                @click="removeFile(f.id)">
                                                Quitar
                                            </button>
                                        </li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- RESULTADOS COMPRIMIDOS -->
                    <div v-if="compressed.length" class="row mb-5">
                        <div class="col-lg-12 mx-auto">
                            <div class="card border-0 shadow-sm">
                                <div class="card-header bg-white d-flex justify-content-between align-items-center">
                                    <h2 class="h6 mb-0 fw-semibold">
                                        Imágenes comprimidas listas para descargar
                                    </h2>
                                    <button type="button" class="btn btn-link btn-sm text-decoration-none"
                                        @click="downloadAll">
                                        Descargar todas
                                    </button>
                                </div>
                                <div class="card-body p-3">
                                    <div class="list-group list-group-flush">
                                        <div v-for="file in compressed" :key="file.url"
                                            class="list-group-item d-flex justify-content-between align-items-center flex-wrap">
                                            <div class="me-2">
                                                <div class="fw-semibold small">
                                                    {{ file.name }}
                                                </div>
                                                <div class="small text-muted">
                                                    Original: {{ formatBytes(file.originalSize) }} ·
                                                    Nuevo: {{ formatBytes(file.newSize) }} ·
                                                    Ahorro:
                                                    {{
                                                        (100 - (file.newSize / file.originalSize) * 100).toFixed(1)
                                                    }}%
                                                </div>
                                            </div>
                                            <button type="button" class="btn btn-outline-primary btn-sm"
                                                @click="download(file)">
                                                Descargar
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <!-- Recomendaciones rápidas -->
            <div class="row gy-4 mb-4">
                <div class="col-lg-8 mx-auto">
                    <section aria-labelledby="recomendaciones">
                        <h2 id="recomendaciones" class="h4 fw-bold mb-3">Recomendaciones rápidas de tamaño y peso:</h2>
                        <p class="text-muted small mb-2">✅ <strong>Web / Landing:</strong> 1600–1920 px de ancho, &lt; 300 KB para imágenes principales.</p>
                        <p class="text-muted small mb-2">✅ <strong>Blog / Contenido:</strong> ~1200 px de ancho, 100–200 KB por imagen.</p>
                        <p class="text-muted small mb-2">✅ <strong>Aplicaciones:</strong> entre 800 y 1200 px de ancho, priorizando nitidez sin superar 300 KB.</p>
                        <p class="text-muted small mb-2">✅ <strong>Redes sociales:</strong> 1080x1080 (feed) o 1080x1920 (stories/reels), hasta 400 KB por pieza.</p>
                    </section>
                </div>

            </div>
        </div>
</template>

<style scoped>
.upload-area {
    max-width: 420px;
    height: 190px;
    border: 2px dashed #ced4da;
    border-radius: 0.75rem;
    background-color: #f8f9fa;
    transition: background-color 0.15s ease-in-out, border-color 0.15s ease-in-out,
        transform 0.15s ease-in-out;
}

.upload-area:hover {
    background-color: #eef2f7;
    border-color: #0d6efd;
    transform: translateY(-1px);
    cursor: pointer;
}

.upload-area.is-dragging {
    background-color: #e7f1ff;
    border-color: #0d6efd;
}
</style>
