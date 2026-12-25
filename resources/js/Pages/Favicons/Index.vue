<script setup>
import { computed, ref } from 'vue';
import axios from 'axios';
import { serverErrorMessage } from '@/lib/httpError';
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
        'Sube una imagen y obtén favicon.ico, iconos PNG y el código HTML listo para tu sitio web.'
);

// ESTADO
const selectedFile = ref(null);
const fileInfo = ref(null);
const preview = ref(null);
const isDragging = ref(false);

const isProcessing = ref(false);
const errorMessage = ref(null);

const htmlSnippet = ref('');
const zipUrl = ref('');

// HANDLERS
function applySelectedFile(file) {
    if (!file) return;

    selectedFile.value = file;
    fileInfo.value = {
        name: file.name,
        size: formatBytes(file.size),
        type: file.type,
    };
    errorMessage.value = null;
    htmlSnippet.value = '';
    zipUrl.value = '';

    const reader = new FileReader();
    reader.onload = (event) => {
        preview.value = event.target?.result || null;
    };
    reader.readAsDataURL(file);
}

function onFileChange(e) {
    const file = e.target.files?.[0];
    applySelectedFile(file);
}

function handleDragOver(e) {
    e.preventDefault();
    isDragging.value = true;
}

function handleDragLeave() {
    isDragging.value = false;
}

function handleDrop(e) {
    e.preventDefault();
    isDragging.value = false;
    const file = e.dataTransfer?.files?.[0];
    applySelectedFile(file);
}

function formatBytes(bytes) {
    if (!bytes && bytes !== 0) return '';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    const value = bytes / Math.pow(1024, i);
    return `${value.toFixed(2)} ${sizes[i]}`;
}

async function generateFavicons() {
    if (!selectedFile.value) {
        errorMessage.value = 'Por favor selecciona una imagen para generar tus favicons.';
        return;
    }

    isProcessing.value = true;
    errorMessage.value = null;
    htmlSnippet.value = '';
    zipUrl.value = '';

    try {
        const formData = new FormData();
        formData.append('image', selectedFile.value);

        const response = await axios.post(
            '/api/tools/favicons',
            formData
        );

        htmlSnippet.value = response.data.html_tags;
        zipUrl.value = response.data.zip_url;
    } catch (error) {
        console.error(error);
        errorMessage.value = await serverErrorMessage(error, 'Ocurrió un error al generar los favicons.');
    } finally {
        isProcessing.value = false;
    }
}

function downloadZip() {
    if (!zipUrl.value) return;
    const a = document.createElement('a');
    a.href = zipUrl.value;
    a.download = 'favicons.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
}

// JSON-LD
</script>

<template>
    <div class="bg-light min-vh-100">
        <section class="py-5 bg-dark text-white">
            <div class="container">
                <div class="row align-items-center">
                    <div class="col-lg-10">
                        <p class="text-uppercase small mb-2 text-info fw-semibold">Favicons</p>
                        <h1 class="display-5 fw-bold mb-3">{{ seoData.h1 }}</h1>
                        <p class="lead text-white-50 mb-3">
                            {{ pageDescription }}
                        </p>
                        <div class="d-flex flex-wrap gap-2">
                            <span class="badge bg-info text-dark">favicon.ico + PNG</span>
                            <span class="badge bg-info text-dark">Snippet HTML listo</span>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <div class="container py-5">

            <!-- TARJETA PRINCIPAL -->
            <div class="row justify-content-center mb-4">
                <div class="col-lg-10">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-4 p-md-5">
                            <div class="row g-4 align-items-start">
                                <!-- UPLOAD + ACCIONES -->
                                <div class="col-lg-5">
                                    <div class="mb-3 text-center text-lg-start">
                                        <h2 class="h5 fw-bold mb-2">
                                            Sube tu imagen base
                                        </h2>
                                        <p class="small text-muted mb-0">
                                            Lo ideal es usar una imagen cuadrada de al menos 512x512 px.
                                            Formatos sugeridos: PNG (con fondo transparente) o JPG.
                                        </p>
                                    </div>

                                    <div
                                        class="upload-area mb-3 mx-auto mx-lg-0"
                                        :class="{ 'is-dragging': isDragging }"
                                        @dragover.prevent="handleDragOver"
                                        @dragenter.prevent="handleDragOver"
                                        @dragleave="handleDragLeave"
                                        @drop="handleDrop"
                                    >
                                        <label
                                            class="w-100 h-100 d-flex flex-column align-items-center justify-content-center cursor-pointer">
                                            <div class="mb-2 display-6 text-primary">
                                                ⭐
                                            </div>
                                            <p class="fw-semibold mb-1">
                                                Selecciona una imagen o suéltala aquí
                                            </p>
                                            <p class="small text-muted mb-0">
                                                Generaremos favicon.ico y varios tamaños PNG.
                                            </p>
                                            <input type="file" class="d-none" accept="image/*" @change="onFileChange" />
                                        </label>
                                    </div>

                                    <div v-if="fileInfo" class="mb-3">
                                        <div class="border rounded p-2 bg-white small">
                                            <div class="fw-semibold text-truncate">
                                                {{ fileInfo.name }}
                                            </div>
                                            <div class="text-muted">
                                                {{ fileInfo.size }} · {{ fileInfo.type }}
                                            </div>
                                        </div>
                                    </div>

                                    <div class="d-grid gap-2">
                                        <button type="button" class="btn btn-primary"
                                            :disabled="!selectedFile || isProcessing" @click="generateFavicons">
                                            <span v-if="!isProcessing">
                                                Generar favicons y código HTML
                                            </span>
                                            <span v-else>
                                                Procesando...
                                            </span>
                                        </button>
                                        <p class="small text-muted mb-0">
                                            El procesamiento generará todas las versiones necesarias y
                                            un paquete ZIP descargable.
                                        </p>
                                    </div>

                                    <div v-if="errorMessage" class="alert alert-danger mt-3 py-2 small" role="alert">
                                        {{ errorMessage }}
                                    </div>
                                </div>

                                <!-- PREVIEW + RESULTADOS -->
                                <div class="col-lg-7">
                                    <div class="row g-3 mb-3">
                                        <div class="col-md-6">
                                            <h3 class="h6 fw-bold mb-2 text-center">
                                                Vista previa de la imagen
                                            </h3>
                                            <div
                                                class="preview-box border rounded bg-white d-flex align-items-center justify-content-center">
                                                <img v-if="preview" :src="preview" alt="Vista previa imagen base"
                                                    class="img-fluid" />
                                                <span v-else class="text-muted small text-center px-2">
                                                    Aún no has seleccionado ninguna imagen.
                                                </span>
                                            </div>
                                        </div>

                                        <div class="col-md-6 d-flex flex-column">
                                            <h3 class="h6 fw-bold mb-2 text-center">
                                                Paquete de favicons
                                            </h3>
                                            <div
                                                class="flex-grow-1 d-flex align-items-center justify-content-center border rounded bg-light">
                                                <span v-if="!zipUrl" class="text-muted small text-center px-3">
                                                    Cuando generes los favicons podrás descargar un archivo ZIP con
                                                    todos los iconos.
                                                </span>
                                                <button v-else type="button" class="btn btn-outline-primary btn-sm"
                                                    @click="downloadZip">
                                                    Descargar paquete de favicons (.zip)
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- SNIPPET HTML -->
                                    <div class="mb-3">
                                        <h3 class="h6 fw-bold mb-2">
                                            Código HTML para tu favicon
                                        </h3>
                                        <p class="small text-muted mb-1">
                                            Copia este bloque y pégalo dentro de la etiqueta
                                            <code>&lt;head&gt;</code> de tu sitio web, preferiblemente
                                            antes de <code>&lt;/head&gt;</code>.
                                        </p>
                                        <textarea class="form-control form-control-sm font-monospace" rows="8" readonly
                                            v-model="htmlSnippet"
                                            placeholder="Genera tus favicons para ver el código HTML aquí..."></textarea>
                                    </div>

                                    <p class="small text-muted mb-0">
                                        En Laravel, puedes incluir este código en tu layout principal
                                        (por ejemplo <code>resources/views/layouts/app.blade.php</code>).
                                        En WordPress, puedes integrarlo en <code>header.php</code> o
                                        mediante las opciones del tema si ofrece un campo específico
                                        para favicons.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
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
    background-color: #e0ebff;
    border-color: #0d6efd;
}

.preview-box {
    width: 100%;
    height: 220px;
    overflow: hidden;
}

.preview-box img {
    max-height: 100%;
    object-fit: contain;
}
</style>
