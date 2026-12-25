<script setup>
import { computed, onBeforeUnmount, ref } from 'vue';
import Panel from '@/Components/Panel.vue';
import PdfPicker from '@/Components/PdfPicker.vue';
import Segmented from '@/Components/Segmented.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import EmptyState from '@/Components/EmptyState.vue';
import ResultHero from '@/Components/ResultHero.vue';
import TaskStatus from '@/Components/TaskStatus.vue';
import ToolIcon from '@/Components/ToolIcon.vue';
import { samplePdf } from '@/lib/samples';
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

const picker = ref(null);
const before = computed(() => smaller.value.reduce((sum, file) => sum + file.size, 0));
const after = computed(() => smaller.value.reduce((sum, file) => sum + file.blob.size, 0));
</script>

<template>
    <ToolGrid :steps="[['Elige el PDF', files.length > 0], ['Elige cuánto', results.length > 0], ['Descarga', smaller.length > 0]]" :ready="results.length > 0 && results.length === files.length" @example="async () => picker.add([await samplePdf()])">
        <Panel :step="1" title="Elige tu PDF" hint="Uno o varios. No salen de tu equipo.">
            <PdfPicker ref="picker" multiple :compact="files.length > 0" :title="files.length ? 'Agregar más PDF' : ''" @open="files.push({ ...$event, blob: null, done: false, level: '' })" />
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
        <Panel :step="2" title="¿Cuánto quieres reducirlo?" hint="Si dudas, deja la opción marcada.">
            <Segmented v-model="level" wrap label="Nivel de compresión" :options="Object.entries(compressionLevels).map(([key, item]) => [key, item.label])" />
            <p class="mt-3 mb-0" aria-live="polite">{{ notes[level] }}</p>
        </Panel>
        <template #result>
            <Panel :step="3" result title="Comprime y descarga">
                <EmptyState v-if="!files.length" icon="file-earmark-zip" title="Aquí verás cuánto bajó de peso" text="Elige uno o varios PDF para empezar." />
                <ResultHero v-else-if="smaller.length && !busy" class="arrive mb-3" label="Pesa menos" :value="`${Math.round((1 - after / before) * 100)} % menos`" :note="`De ${formatBytes(before)} a ${formatBytes(after)}`" />
                <button v-if="!files.length || results.length < files.length" type="button" class="btn btn-primary btn-main" :disabled="!files.length || busy" @click="compress">{{ busy ? 'Comprimiendo…' : 'Comprimir' }}</button>
                <button v-else-if="smaller.length" type="button" class="btn btn-primary btn-main" @click="smaller.length > 1 ? downloadAll() : downloadBlob(smaller[0].blob, outputName(smaller[0]))"><ToolIcon name="download" />{{ smaller.length > 1 ? 'Descargar todos en ZIP' : 'Descargar PDF' }}</button>
                <p v-else class="mb-0">Tu PDF ya está optimizado: este nivel no lo reduce. Prueba uno más fuerte.</p>
                <TaskStatus :busy="busy" text="Comprimiendo tu PDF…" :progress="progress" :error="error" />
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
