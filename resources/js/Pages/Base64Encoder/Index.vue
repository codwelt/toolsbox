<script setup>
import { Link } from '@inertiajs/vue3';
import { computed, ref } from 'vue';
import { copyText, downloadText, formatBytes } from '@/lib/files';
import { encodeBytes, toUrlSafe } from '@/lib/base64';
import DropZone from '@/Components/DropZone.vue';
import Segmented from '@/Components/Segmented.vue';
import AppLayout from '../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const source = ref('text');
const text = ref('Hola, mundo. Las tildes y los emojis 😀 también funcionan.');
const eachLine = ref(false);
const variant = ref('standard'); // standard | url | mime
const prefix = ref(false);
const file = ref(null);
const error = ref('');
const copied = ref(false);

const MAX = 25 * 1024 * 1024;
async function openFile([selected]) {
    error.value = '';
    if (selected.size > MAX) {
        error.value = 'El archivo supera 25 MB.';
        return;
    }
    const bytes = new Uint8Array(await selected.arrayBuffer());
    file.value = { name: selected.name, size: selected.size, type: selected.type || 'application/octet-stream', value: encodeBytes(bytes) };
}

const encodeText = (value) => encodeBytes(new TextEncoder().encode(value));
function shape(value) {
    if (variant.value === 'url') return toUrlSafe(value);
    return variant.value === 'mime' ? value.replace(/.{76}(?=.)/g, '$&\n') : value;
}
const result = computed(() => {
    if (source.value === 'file') return file.value ? (prefix.value ? `data:${file.value.type};base64,${file.value.value}` : shape(file.value.value)) : '';
    if (!text.value) return '';
    return eachLine.value ? text.value.split('\n').map((line) => shape(encodeText(line))).join('\n') : shape(encodeText(text.value));
});
// Pintar varios MB en un cuadro de texto congela la página; copiar y descargar usan el texto completo.
const visible = computed(() => (result.value.length > 200000 ? `${result.value.slice(0, 200000)}…` : result.value));

async function copy() {
    copied.value = await copyText(result.value);
    if (!copied.value) error.value = 'No se pudo copiar automáticamente. Usa Descargar.';
    setTimeout(() => (copied.value = false), 1500);
}
</script>

<template>
    <div class="tool-page">
        <div class="container py-4">
            <div class="row g-4">
                <div class="col-lg-6">
                    <div class="card border-0 shadow-sm h-100">
                        <div class="card-body p-4 d-grid gap-3 align-content-start">
                            <Segmented v-model="source" label="Qué quieres codificar" :options="[['text', 'Texto'], ['file', 'Archivo']]" />
                            <div v-if="source === 'text'">
                                <div class="d-flex justify-content-between align-items-center mb-2">
                                    <label for="encode-text" class="form-label fw-semibold mb-0">Texto</label>
                                    <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="!text" @click="text = ''">Limpiar</button>
                                </div>
                                <textarea id="encode-text" v-model="text" class="form-control font-monospace" rows="11" placeholder="Escribe o pega el texto"></textarea>
                            </div>
                            <template v-else>
                                <DropZone accept="" paste title="Selecciona un archivo o suéltalo aquí" hint="Cualquier tipo, hasta 25 MB. No se sube a ningún servidor." @files="openFile" />
                                <p v-if="file" class="mb-0 small"><strong>{{ file.name }}</strong> · {{ formatBytes(file.size) }} · {{ file.type }}</p>
                            </template>
                            <div v-if="error" class="alert alert-danger small mb-0" role="alert">{{ error }}</div>
                            <div>
                                <label for="encode-variant" class="form-label small fw-semibold">Formato</label>
                                <select id="encode-variant" v-model="variant" class="form-select" :disabled="source === 'file' && prefix">
                                    <option value="standard">Estándar</option>
                                    <option value="url">Seguro para URL y JWT (Base64URL)</option>
                                    <option value="mime">Líneas de 76 caracteres (correo, MIME)</option>
                                </select>
                            </div>
                            <div v-if="source === 'text'" class="form-check">
                                <input id="encode-lines" v-model="eachLine" class="form-check-input" type="checkbox" />
                                <label for="encode-lines" class="form-check-label">Codificar cada línea por separado</label>
                            </div>
                            <div v-else class="form-check">
                                <input id="encode-prefix" v-model="prefix" class="form-check-input" type="checkbox" />
                                <label for="encode-prefix" class="form-check-label">Agregar el prefijo data: para usarlo en HTML o CSS</label>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-lg-6">
                    <div class="card border-0 shadow-sm h-100">
                        <div class="card-body p-4 d-flex flex-column">
                            <div class="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-3">
                                <h2 class="h5 mb-0">Base64</h2>
                                <div class="d-flex gap-2">
                                    <button type="button" class="btn btn-sm btn-primary" :disabled="!result" @click="copy">{{ copied ? 'Copiado' : 'Copiar' }}</button>
                                    <button type="button" class="btn btn-sm btn-outline-primary" :disabled="!result" @click="downloadText(result, 'base64.txt')">Descargar</button>
                                </div>
                            </div>
                            <textarea aria-label="Resultado en Base64" class="form-control flex-grow-1 font-monospace" rows="13" :value="visible" readonly data-share-skip></textarea>
                            <p class="small text-muted mt-2 mb-0">{{ result.length.toLocaleString('es') }} caracteres. Base64 no cifra: cualquiera puede <Link href="/decodificar-base64-online">decodificarlo</Link>.</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
