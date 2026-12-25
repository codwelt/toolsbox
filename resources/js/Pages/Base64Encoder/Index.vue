<script setup>
import { Link } from '@inertiajs/vue3';
import { computed, ref } from 'vue';
import { copyText, downloadText, formatBytes } from '@/lib/files';
import { encodeBytes, toUrlSafe } from '@/lib/base64';
import DropZone from '@/Components/DropZone.vue';
import Segmented from '@/Components/Segmented.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import Panel from '@/Components/Panel.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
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

const used = ref(false);
</script>

<template>
    <ToolGrid wide :sample="source === 'text'" :steps="[['Escribe o sube', !!result], ['Copia el resultado', used]]" :ready="used">
        <Panel :step="1" title="¿Qué quieres codificar?" hint="El resultado aparece mientras escribes.">
            <Segmented v-model="source" label="Qué quieres codificar" :options="[['text', 'Texto'], ['file', 'Archivo']]" />
            <div v-if="source === 'text'" class="mt-3">
                <div class="d-flex justify-content-between align-items-center mb-2">
                    <label for="encode-text" class="form-label fw-semibold mb-0">Texto</label>
                    <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="!text" @click="text = ''">Limpiar</button>
                </div>
                <textarea id="encode-text" v-model="text" class="form-control font-monospace" rows="9" placeholder="Escribe o pega el texto"></textarea>
            </div>
            <div v-else class="mt-3">
                <DropZone accept="" paste :compact="!!file" title="Selecciona un archivo o suéltalo aquí" hint="Cualquier tipo, hasta 25 MB. No se sube a ningún servidor." @files="openFile" />
                <p v-if="file" class="mt-2 mb-0"><strong>{{ file.name }}</strong> · {{ formatBytes(file.size) }} · {{ file.type }}</p>
            </div>
            <div v-if="error" class="alert alert-danger small mt-3 mb-0" role="alert">{{ error }}</div>
            <MoreOptions label="Formato del Base64" hint="Estándar sirve casi siempre">
                <label for="encode-variant" class="form-label fw-semibold">Formato</label>
                <select id="encode-variant" v-model="variant" class="form-select" :disabled="source === 'file' && prefix">
                    <option value="standard">Estándar</option>
                    <option value="url">Seguro para URL y JWT (Base64URL)</option>
                    <option value="mime">Líneas de 76 caracteres (correo, MIME)</option>
                </select>
                <div v-if="source === 'text'" class="form-check mt-3">
                    <input id="encode-lines" v-model="eachLine" class="form-check-input" type="checkbox" />
                    <label for="encode-lines" class="form-check-label">Codificar cada línea por separado</label>
                </div>
                <div v-else class="form-check mt-3">
                    <input id="encode-prefix" v-model="prefix" class="form-check-input" type="checkbox" />
                    <label for="encode-prefix" class="form-check-label">Agregar el prefijo data: para usarlo en HTML o CSS</label>
                </div>
            </MoreOptions>
        </Panel>
        <template #result>
            <Panel :step="2" result title="Copia el resultado">
                <textarea aria-label="Resultado en Base64" class="form-control font-monospace" rows="9" :value="visible" readonly placeholder="Aquí aparecerá el Base64." data-share-skip></textarea>
                <button type="button" class="btn btn-primary btn-main mt-3" :disabled="!result" @click="copy(), (used = true)">{{ copied ? 'Copiado' : 'Copiar' }}</button>
                <button type="button" class="btn btn-outline-primary w-100 mt-2" :disabled="!result" @click="downloadText(result, 'base64.txt'), (used = true)">Descargar</button>
                <p class="small text-muted mt-2 mb-0">{{ result.length.toLocaleString('es') }} caracteres. Base64 no cifra: cualquiera puede <Link href="/decodificar-base64-online">decodificarlo</Link>.</p>
            </Panel>
        </template>
    </ToolGrid>
</template>
