<script setup>
import { computed, ref } from 'vue';
import axios from 'axios';
import { serverErrorMessage } from '@/lib/httpError';
import { baseName } from '@/lib/files';
import { createCanvas, exportCanvas, loadImage } from '@/lib/images';
import { useImageBatch } from '@/lib/useImageBatch';
import DropZone from '@/Components/DropZone.vue';
import ImageQueue from '@/Components/ImageQueue.vue';
import ImageResults from '@/Components/ImageResults.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const formats = [
    { value: 'jpg', label: 'JPG', type: 'image/jpeg', help: 'Se abre en todas partes. Ideal para fotos; no guarda transparencia.' },
    { value: 'png', label: 'PNG', type: 'image/png', help: 'Sin pérdida y con transparencia.' },
    { value: 'webp', label: 'WebP', type: 'image/webp', help: 'Pesa menos que JPG y PNG. Recomendado para sitios web.' },
    { value: 'avif', label: 'AVIF', type: 'image/avif', help: 'El más liviano. Tarda más en crearse.' },
    { value: 'gif', label: 'GIF', help: 'Conserva la animación si el original es GIF.' },
    { value: 'bmp', label: 'BMP', help: 'Sin compresión, para programas antiguos.' },
    { value: 'tiff', label: 'TIFF', help: 'Para impresión y archivo.' },
];

const mode = ref('file');
const imageUrl = ref('');
const targetFormat = ref('jpg');
const quality = ref(90);
const background = ref('#ffffff');
const selected = computed(() => formats.find((item) => item.value === targetFormat.value));

const SERVER_LIMIT = 5 * 1024 * 1024;
const fail = (userMessage) => Object.assign(new Error(userMessage), { userMessage });

async function convertOnServer(fields) {
    const data = new FormData();
    Object.entries({ target_format: targetFormat.value, ...fields }).forEach(([key, value]) => data.append(key, value));
    try {
        return (await axios.post('/api/tools/webp-to-png', data, { responseType: 'blob' })).data;
    } catch (reason) {
        throw fail(await serverErrorMessage(reason, 'no se pudo convertir'));
    }
}

const { files, results, isProcessing, progress, error, add, remove, clear, clearResults, run } = useImageBatch(async (file) => {
    const name = `${baseName(file.name)}.${targetFormat.value}`;
    const isTiff = file.type === 'image/tiff';
    // Un GIF animado solo conserva el movimiento si lo convierte el servidor.
    const animated = file.type === 'image/gif' && targetFormat.value === 'webp';

    if (selected.value.type && !isTiff && !animated) {
        const { image, width, height, release } = await loadImage(file);
        try {
            const { canvas, context } = createCanvas(width, height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            const { blob } = await exportCanvas(canvas, selected.value.type, targetFormat.value === 'png' ? 1 : quality.value / 100, { background: background.value });
            return { name, blob, width: canvas.width, height: canvas.height };
        } finally {
            release();
        }
    }

    if (targetFormat.value === 'avif') {
        // El servidor solo abre el TIFF; el AVIF se escribe aquí.
        if (file.size > SERVER_LIMIT) throw fail('para TIFF el máximo es 5 MB');
        const png = await convertOnServer({ source_type: 'file', image: file, target_format: 'png' });
        const { image, width, height, release } = await loadImage(png);
        const { canvas, context } = createCanvas(width, height);
        context.drawImage(image, 0, 0, width, height);
        release();
        return { name, blob: (await exportCanvas(canvas, 'image/avif', quality.value / 100)).blob, width, height };
    }
    let upload = file;
    if (!/image\/(jpeg|png|webp|gif|bmp|x-ms-bmp|tiff|svg\+xml)/.test(file.type)) {
        // El servidor no lee HEIC ni AVIF: se le envía un PNG hecho aquí.
        const { image, width, height, release } = await loadImage(file);
        const { canvas, context } = createCanvas(width, height);
        context.drawImage(image, 0, 0, width, height);
        release();
        upload = new File([(await exportCanvas(canvas, 'image/png', 1)).blob], `${baseName(file.name)}.png`, { type: 'image/png' });
    }
    if (upload.size > SERVER_LIMIT) throw fail(`para ${selected.value.label} el máximo es 5 MB`);
    return { name, blob: await convertOnServer({ source_type: 'file', image: upload }) };
});

async function convertUrl() {
    error.value = '';
    clearResults();
    isProcessing.value = true;
    try {
        if (targetFormat.value === 'avif') throw fail('Desde una URL puedes elegir JPG, PNG, WebP, GIF, BMP o TIFF.');
        const blob = await convertOnServer({ source_type: 'url', image_url: imageUrl.value });
        const name = baseName(imageUrl.value.split(/[?#]/)[0]);
        results.value = [{ id: 'url', source: imageUrl.value, preview: URL.createObjectURL(blob), name: `${name}.${targetFormat.value}`, blob }];
    } catch (reason) {
        error.value = reason.userMessage || 'No se pudo convertir la imagen.';
    } finally {
        isProcessing.value = false;
    }
}
</script>

<template>
    <div class="tool-page">
        <div class="container py-4">
            <div class="row g-4">
                <div class="col-lg-5">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-4">
                            <div class="btn-group w-100 mb-3" role="group" aria-label="Origen de la imagen">
                                <button type="button" class="btn btn-sm" :class="mode === 'file' ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="mode === 'file'" @click="mode = 'file'">Subir archivos</button>
                                <button type="button" class="btn btn-sm" :class="mode === 'url' ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="mode === 'url'" @click="mode = 'url'">Desde URL</button>
                            </div>

                            <DropZone v-if="mode === 'file'" multiple paste accept="image/*,.heic,.heif,.tif,.tiff" hint="HEIC de iPhone, JPG, PNG, WebP, AVIF, GIF, SVG, BMP o TIFF" @files="add" />
                            <div v-else>
                                <label for="convert-url" class="form-label small fw-semibold">URL de la imagen</label>
                                <input id="convert-url" v-model="imageUrl" type="url" class="form-control" placeholder="https://..." />
                                <p class="small text-muted mt-1 mb-0">La descarga nuestro servidor. Máximo 5 MB.</p>
                            </div>

                            <fieldset class="my-3">
                                <legend class="form-label small fw-semibold fs-6">Convertir a</legend>
                                <div class="d-flex flex-wrap gap-2">
                                    <button v-for="item in formats" :key="item.value" type="button" class="btn btn-sm" :class="targetFormat === item.value ? 'btn-primary' : 'btn-outline-secondary'" :aria-pressed="targetFormat === item.value" @click="targetFormat = item.value">{{ item.label }}</button>
                                </div>
                                <p class="small text-muted mt-2 mb-0">{{ selected.help }}</p>
                            </fieldset>

                            <div v-if="mode === 'file' && ['jpg', 'webp', 'avif'].includes(targetFormat)" class="mb-3">
                                <label for="convert-quality" class="form-label small fw-semibold">Calidad: {{ quality }} %</label>
                                <input id="convert-quality" v-model.number="quality" type="range" class="form-range" min="30" max="100" />
                            </div>
                            <div v-if="mode === 'file' && targetFormat === 'jpg'" class="d-flex align-items-center gap-2 mb-3">
                                <label for="convert-background" class="small fw-semibold">Color para las zonas transparentes</label>
                                <input id="convert-background" v-model="background" type="color" class="form-control form-control-color" />
                            </div>

                            <button v-if="mode === 'file'" type="button" class="btn btn-primary w-100" :disabled="!files.length || isProcessing" @click="run">
                                {{ isProcessing ? `Convirtiendo... ${progress} %` : `Convertir a ${selected.label}` }}
                            </button>
                            <button v-else type="button" class="btn btn-primary w-100" :disabled="!imageUrl || isProcessing" @click="convertUrl">
                                {{ isProcessing ? 'Convirtiendo...' : `Convertir a ${selected.label}` }}
                            </button>
                            <p class="small text-muted mt-2 mb-0">
                                {{ selected.type && mode === 'file' ? 'Se convierte en tu navegador. Los TIFF y los GIF animados pasan por nuestro servidor.' : 'Esta conversión se hace en nuestro servidor y no se guarda.' }}
                            </p>
                            <div v-if="error" class="alert alert-danger small mt-3 mb-0" role="alert">{{ error }}</div>
                        </div>
                    </div>
                </div>

                <div class="col-lg-7">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-4 d-grid gap-4">
                            <p v-if="!files.length && !results.length" class="text-muted text-center py-5 mb-0">Tus imágenes convertidas aparecerán aquí, listas para descargar una por una o en un ZIP.</p>
                            <ImageResults :results="results" zip-name="imagenes-convertidas.zip" />
                            <ImageQueue v-if="mode === 'file'" :files="files" :disabled="isProcessing" @remove="remove" @clear="clear" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
