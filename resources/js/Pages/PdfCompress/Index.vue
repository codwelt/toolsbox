<script setup>
import { computed, onBeforeUnmount, ref } from 'vue';
import Panel from '@/Components/Panel.vue';
import PdfPicker from '@/Components/PdfPicker.vue';
import Segmented from '@/Components/Segmented.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { baseName, createZip, downloadBlob, formatBytes } from '@/lib/files';
import { compressPdf, compressionLevels } from '@/lib/pdf';
import { usePdfTask } from '@/lib/usePdfTask';

defineOptions({ layout: AppLayout });

const files = ref([]);
const level = ref('medium');
const current = ref('');
const { busy, progress, error, run } = usePdfTask();
const notes = {
    light: 'Fotos casi iguales al original. El texto no cambia.',
    medium: 'Buen equilibrio para enviar por correo o subir a un formulario. El texto no cambia.',
    strong: 'Las fotos pierden detalle. El texto sigue nítido y se puede copiar.',
    flat: 'Convierte cada página en una imagen. Sirve para escaneos; el texto ya no se podrá buscar ni copiar, y se pierden los enlaces.',
};
const results = computed(() => files.value.filter((file) => file.level === level.value && file.done));
const smaller = computed(() => results.value.filter((file) => file.blob));

async function compress() {
    const chosen = level.value;
    for (const file of files.value) {
        if (file.done && file.level === chosen) continue;
        current.value = file.name;
        Object.assign(file, { blob: null, done: false });
        const blob = await run((onProgress) => compressPdf(file.pdf, chosen, onProgress).then((result) => ({ result })));
        if (blob) Object.assign(file, { blob: blob.result, done: true, level: chosen });
    }
    current.value = '';
}
const outputName = (file) => `${baseName(file.name)}-comprimido.pdf`;
async function downloadAll() {
    downloadBlob(await createZip(smaller.value.map((file) => ({ name: outputName(file), blob: file.blob }))), 'pdf-comprimidos.zip');
}
function remove(index) {
    files.value.splice(index, 1)[0].pdf.close();
}
onBeforeUnmount(() => files.value.forEach((file) => file.pdf.close()));
</script>

<template>
    <ToolGrid>
        <Panel title="Tus PDF">
            <PdfPicker multiple :compact="files.length > 0" :title="files.length ? 'Agregar más PDF' : ''" @open="files.push({ ...$event, blob: null, done: false, level: '' })" />
            <ul v-if="files.length" class="list-unstyled mt-3 mb-0">
                <li v-for="(file, index) in files" :key="file.id" class="file">
                    <div class="file-name"><p class="fw-semibold mb-0 text-break">{{ file.name }}</p>
                        <p class="small mb-0" :class="file.done && file.level === level && file.blob ? 'text-body' : 'text-muted'" aria-live="polite">
                            <template v-if="busy && current === file.name">Comprimiendo… {{ Math.round(progress * 100) }} %</template>
                            <template v-else-if="file.done && file.level === level && file.blob">{{ formatBytes(file.size) }} → <strong>{{ formatBytes(file.blob.size) }}</strong> ({{ Math.round((1 - file.blob.size / file.size) * 100) }} % menos)</template>
                            <template v-else-if="file.done && file.level === level">{{ formatBytes(file.size) }}. Ya está optimizado: este nivel no lo reduce.</template>
                            <template v-else>{{ file.pdf.pages }} {{ file.pdf.pages === 1 ? 'página' : 'páginas' }} · {{ formatBytes(file.size) }}</template>
                        </p></div>
                    <div class="d-flex gap-2"><button v-if="file.blob && file.level === level" type="button" class="btn btn-sm btn-primary" :aria-label="`Descargar ${file.name}`" @click="downloadBlob(file.blob, outputName(file))">Descargar</button><button type="button" class="btn btn-sm btn-outline-secondary" :disabled="busy" :aria-label="`Quitar ${file.name}`" @click="remove(index)">Quitar</button></div>
                </li>
            </ul>
        </Panel>
        <template #result>
            <Panel title="Nivel de compresión">
                <Segmented v-model="level" wrap label="Nivel de compresión" :options="Object.entries(compressionLevels).map(([key, item]) => [key, item.label])" />
                <p class="small text-muted my-3" aria-live="polite">{{ notes[level] }}</p>
                <div class="d-flex flex-wrap gap-2">
                    <button type="button" class="btn btn-primary" :disabled="!files.length || busy || results.length === files.length" @click="compress">{{ busy ? 'Comprimiendo…' : 'Comprimir' }}</button>
                    <button v-if="smaller.length > 1" type="button" class="btn btn-outline-primary" :disabled="busy" @click="downloadAll">Descargar todos en ZIP</button>
                </div>
                <p v-if="error" class="small text-danger mt-2 mb-0" role="alert">{{ error }}</p>
                <p class="small text-muted mt-3 mb-0">Reduce sobre todo las fotos y los escaneos. Un PDF que solo tiene texto casi no baja de peso.</p>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.file { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.6rem; padding: 0.8rem 0; border-bottom: 1px solid var(--tb-line); }
.file:last-child { border-bottom: 0; }
.file-name { flex: 1 1 12rem; min-width: 0; }
</style>
