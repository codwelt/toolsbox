<script setup>
import { computed, ref } from 'vue';
import AppLayout from '../../Layouts/AppLayout.vue';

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
    () => seoData.value.description || 'Convierte texto Base64 a formato legible sin salir del navegador.'
);

const base64Input = ref('U29wYSB1biBzdHJpbmcgZW4gQmFzZTY0IGFwcm9waWFkby4=');
const decoded = computed(() => {
    const input = base64Input.value
        .trim()
        .replace(/^data:[^,]*;base64,/i, '')
        .replace(/\s+/g, '')
        .replace(/-/g, '+')
        .replace(/_/g, '/');
    if (!input) return { text: '', error: '' };

    let bytes;
    try {
        bytes = Uint8Array.from(atob(input), (char) => char.charCodeAt(0));
    } catch {
        return { text: '', error: 'El texto no es Base64 válido. Revisa que esté completo y sin caracteres extraños.' };
    }

    try {
        return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), error: '' };
    } catch {
        return { text: '', error: 'El Base64 es válido, pero contiene un archivo (imagen, PDF…) y no texto.' };
    }
});
const decodedText = computed(() => decoded.value.text);

const copyFeedback = ref('');

async function copyDecoded() {
    if (!decodedText.value) return;
    try {
        await navigator.clipboard.writeText(decodedText.value);
        copyFeedback.value = 'Texto decodificado copiado';
        setTimeout(() => (copyFeedback.value = ''), 1800);
    } catch (error) {
        console.error(error);
        copyFeedback.value = 'Copia manual recomendada';
        setTimeout(() => (copyFeedback.value = ''), 1800);
    }
}

function clearFields() {
    base64Input.value = '';
    copyFeedback.value = '';
}
</script>

<template>
    <div class="bg-light">

        <section class="py-5 bg-dark text-white">
            <div class="container">
                <div class="row align-items-center">
                    <div class="col-lg-10">
                        <p class="text-uppercase small mb-2 text-info fw-semibold">Base64</p>
                        <h1 class="display-5 fw-bold mb-3">{{ seoData.h1 }}</h1>
                        <p class="lead text-white-50 mb-3">
                            {{ pageDescription }}
                        </p>
                        <div class="d-flex flex-wrap gap-2">
                            <span class="badge bg-info text-dark">Sin instalar nada</span>
                            <span class="badge bg-info text-dark">Listo para inspectores</span>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <div class="container py-5">
            <div class="row g-4">
                <div class="col-lg-6">
                    <div class="card border-0 shadow-sm h-100">
                        <div class="card-body d-flex flex-column">
                            <div class="d-flex justify-content-between align-items-start mb-2">
                                <div>
                                    <h2 class="h6 fw-semibold mb-1">Base64 de origen</h2>
                                    <p class="small text-muted mb-0">Pega aquí cualquier cadena codificada.</p>
                                </div>
                                <button type="button" class="btn btn-link btn-sm text-decoration-none" @click="clearFields">
                                    Limpiar
                                </button>
                            </div>
                            <textarea
                                class="form-control flex-grow-1 font-monospace border-0 bg-light p-3"
                                rows="9"
                                v-model="base64Input"
                                placeholder="Ingresa tu Base64 aquí..."
                            ></textarea>
                                <div v-if="decoded.error" class="alert alert-danger small mt-2 mb-0" role="alert">{{ decoded.error }}</div>
                        </div>
                    </div>
                </div>

                <div class="col-lg-6">
                    <div class="card border-0 shadow-sm h-100 d-flex flex-column">
                        <div class="card-body d-flex flex-column">
                            <div class="d-flex justify-content-between align-items-start mb-2">
                                <div>
                                    <h2 class="h6 fw-semibold mb-1">Texto decodificado</h2>
                                    <p class="small text-muted mb-0">Resultado en texto plano.</p>
                                </div>
                                <button type="button" class="btn btn-sm btn-outline-primary" :disabled="!decodedText" @click="copyDecoded">
                                    Copiar
                                </button>
                            </div>
                            <textarea
                                class="form-control flex-grow-1 font-monospace border-0 bg-light p-3"
                                rows="9"
                                :value="decodedText"
                                readonly
                            ></textarea>
                            <div class="d-flex justify-content-between align-items-center mt-3 gap-2 flex-wrap">
                                <span class="small text-muted flex-grow-1">{{ copyFeedback }}</span>
                                <span class="badge bg-secondary-subtle text-dark">{{ decodedText ? 'Listo para pegar' : 'Ingresa Base64' }}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="row mt-4">
                <div class="col-12">
                    <div class="card border-0 shadow-sm">
                        <div class="card-body">
                            <h3 class="h6 fw-bold mb-3">¿Cómo funciona?</h3>
                            <p class="small text-muted mb-2">
                                Base64 codifica bytes como texto seguro para máquinas. Aquí invertimos ese proceso y entregamos el texto original manteniendo la compatibilidad con UTF-8.
                            </p>
                            <p class="small text-muted mb-0">
                                Todo el trabajo ocurre en el navegador; no enviamos ni almacenamos los datos decodificados.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
