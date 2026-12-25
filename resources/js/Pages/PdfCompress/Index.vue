<script setup>
import { Link, usePage } from '@inertiajs/vue3';
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import Field from '@/Components/Field.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import PdfPicker from '@/Components/PdfPicker.vue';
import Segmented from '@/Components/Segmented.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import EmptyState from '@/Components/EmptyState.vue';
import ResultHero from '@/Components/ResultHero.vue';
import TaskStatus from '@/Components/TaskStatus.vue';
import ToolIcon from '@/Components/ToolIcon.vue';
import { sampleScan } from '@/lib/samples';
import AppLayout from '@/Layouts/AppLayout.vue';
import { baseName, createZip, downloadBlob, formatBytes } from '@/lib/files';
import { compressPdf, compressToSize, compressionLevels } from '@/lib/pdf';
import { usePdfTask } from '@/lib/usePdfTask';

defineOptions({ layout: AppLayout });

const files = ref([]);
// preset: peso con el que abre cada página, sus opciones y su tabla. Está en el catálogo.
const preset = usePage().props.toolContent?.preset || { sizes: [200, 500, 1000, 2000] };
const mode = ref(preset.target ? 'size' : 'level');
const size = ref(String(preset.target || 1000)); // en KB, o «other»
const other = ref(null);
const unit = ref('KB');
const allowFlat = ref(true);
const level = ref('medium');
const current = ref('');
const { busy, progress, error, run } = usePdfTask();
const notes = {
    light: 'Fotos casi iguales al original. El texto no cambia.',
    medium: 'Buen equilibrio para enviar por correo o subir a un formulario. El texto no cambia.',
    strong: 'Las fotos pierden detalle. El texto sigue nítido y se puede copiar.',
    flat: 'Convierte cada página en una imagen. Sirve para escaneos; el texto ya no se podrá buscar ni copiar, y se pierden los enlaces.',
};
const target = computed(() => (size.value === 'other' ? (other.value || 0) * (unit.value === 'MB' ? 1000 : 1) : Number(size.value)));
const sizeLabel = (kb) => (kb >= 1000 ? `${(kb / 1000).toLocaleString('es', { maximumFractionDigits: 2 })} MB` : `${kb.toLocaleString('es')} KB`);
/** Identifica lo elegido: al cambiarlo, los resultados anteriores dejan de valer. */
const choice = computed(() => (mode.value === 'size' ? `${target.value}-${allowFlat.value}` : level.value));
const isDone = (file) => file.done && file.choice === choice.value;
const results = computed(() => files.value.filter(isDone));
const already = computed(() => results.value.filter((file) => file.fits && !file.blob));
const missed = computed(() => (mode.value === 'size' ? results.value.filter((file) => !file.fits) : []));
const smaller = computed(() => results.value.filter((file) => file.blob));

async function compress() {
    const [chosen, bytes, bySize, options] = [choice.value, target.value * 1000, mode.value === 'size', { allowFlat: allowFlat.value }];
    for (const file of [...files.value]) {
        if (file.done && file.choice === chosen) continue;
        current.value = file.name;
        Object.assign(file, { blob: null, done: false, fits: false, flat: false, low: false });
        const result = await run((onProgress) => (bySize ? compressToSize(file.pdf, bytes, options, onProgress) : compressPdf(file.pdf, chosen, onProgress).then((blob) => ({ blob, flat: chosen === 'flat' }))));
        if (result) Object.assign(file, result, { done: true, choice: chosen });
    }
    current.value = '';
}
/** Usa el límite de una fila de la tabla. */
async function useLimit(kb) {
    mode.value = 'size';
    if (preset.sizes.includes(kb)) size.value = String(kb);
    else [size.value, other.value, unit.value] = ['other', kb >= 1000 ? kb / 1000 : kb, kb >= 1000 ? 'MB' : 'KB'];
    await nextTick();
    document.querySelector('#paso-1')?.scrollIntoView({ block: 'start' });
}
const outputName = (file) => `${baseName(file.name)}-comprimido.pdf`;
async function downloadAll() {
    // Los que ya cumplían van tal como llegaron, para que el ZIP quede completo.
    const ready = results.value.filter((file) => file.blob || file.fits).map((file) => (file.blob ? { name: outputName(file), blob: file.blob } : { name: file.name, blob: new Blob([file.pdf.bytes], { type: 'application/pdf' }) }));
    downloadBlob(await createZip(ready), 'pdf-comprimidos.zip');
}
function remove(index) {
    files.value.splice(index, 1)[0].pdf.close();
}
onBeforeUnmount(() => files.value.forEach((file) => file.pdf.close()));

const picker = ref(null);
const before = computed(() => smaller.value.reduce((sum, file) => sum + file.size, 0));
const after = computed(() => smaller.value.reduce((sum, file) => sum + file.blob.size, 0));
const hero = computed(() => {
    const note = `De ${formatBytes(before.value)} a ${formatBytes(after.value)}`;
    const less = `${Math.round((1 - after.value / before.value) * 100)} % menos`;
    if (mode.value === 'level' || smaller.value.length > 1) return { label: 'Pesa menos', value: less, note };
    return { label: missed.value.length ? 'Lo más que bajó' : `Cabe en ${sizeLabel(target.value)}`, value: formatBytes(after.value), note: `Pesaba ${formatBytes(before.value)}: ${less}` };
});
</script>

<template>
    <ToolGrid :steps="[['Elige el PDF', files.length > 0], ['Elige el peso', results.length > 0], ['Descarga', smaller.length > 0]]" :ready="results.length > 0 && results.length === files.length" @example="async () => picker.add([await sampleScan()])">
        <Panel :step="1" title="Elige tu PDF" hint="Uno o varios. No salen de tu equipo.">
            <PdfPicker ref="picker" multiple :compact="files.length > 0" :title="files.length ? 'Agregar más PDF' : ''" @open="files.push({ ...$event, blob: null, done: false, choice: '' })" />
            <ul v-if="files.length" class="list-unstyled mt-3 mb-0">
                <li v-for="(file, index) in files" :key="file.id" class="file">
                    <div class="file-name"><p class="fw-semibold mb-0 text-break">{{ file.name }}</p>
                        <p class="small mb-0" :class="isDone(file) && file.blob ? 'text-body' : 'text-muted'" aria-live="polite">
                            <template v-if="busy && current === file.name">Comprimiendo… {{ Math.round(progress * 100) }} %</template>
                            <template v-else-if="isDone(file) && file.blob">{{ formatBytes(file.size) }} → <strong>{{ formatBytes(file.blob.size) }}</strong> ({{ Math.round((1 - file.blob.size / file.size) * 100) }} % menos)<template v-if="mode === 'size' && !file.fits">. No llegó a {{ sizeLabel(target) }}</template></template>
                            <template v-else-if="isDone(file) && file.fits">{{ formatBytes(file.size) }}. Ya cumple: puedes usar el original.</template>
                            <template v-else-if="isDone(file) && mode === 'size'">{{ formatBytes(file.size) }}. No se pudo reducir más.</template>
                            <template v-else-if="isDone(file)">{{ formatBytes(file.size) }}. Ya está optimizado: este nivel no lo reduce.</template>
                            <template v-else>{{ file.pdf.pages }} {{ file.pdf.pages === 1 ? 'página' : 'páginas' }} · {{ formatBytes(file.size) }}</template>
                        </p></div>
                    <div class="d-flex gap-2"><button v-if="file.blob && isDone(file)" type="button" class="btn btn-sm btn-primary" :aria-label="`Descargar ${file.name}`" @click="downloadBlob(file.blob, outputName(file))">Descargar</button><button type="button" class="btn btn-sm btn-outline-secondary" :disabled="busy" :aria-label="`Quitar ${file.name}`" @click="remove(index)">Quitar</button></div>
                </li>
            </ul>
        </Panel>
        <Panel :step="2" title="¿Cuánto debe pesar?" :hint="mode === 'size' ? 'Elige el máximo que te piden.' : 'Si dudas, deja la opción marcada.'">
            <Segmented v-model="mode" label="Cómo comprimir" class="mb-3" :options="[['size', 'A un peso máximo'], ['level', 'Por nivel']]" />
            <template v-if="mode === 'size'">
                <Segmented v-model="size" wrap label="Peso máximo" :options="[...preset.sizes.map((kb) => [String(kb), sizeLabel(kb)]), ['other', 'Otro']]" />
                <div v-if="size === 'other'" class="other mt-3">
                    <Field v-slot="{ id }" label="Peso máximo"><NumberInput :id="id" v-model="other" :max="100000" /></Field>
                    <Field v-slot="{ id }" label="Unidad"><select :id="id" v-model="unit" class="form-select"><option>KB</option><option>MB</option></select></Field>
                </div>
                <label class="form-check mt-3 mb-0"><input v-model="allowFlat" type="checkbox" class="form-check-input" /><span class="form-check-label">Si no alcanza, convertir las páginas en imágenes</span></label>
                <p class="small text-muted mt-1 mb-0">Buscamos la mejor calidad que quepa. Con páginas en imagen, el texto ya no se puede copiar ni buscar.</p>
            </template>
            <template v-else>
                <Segmented v-model="level" wrap label="Nivel de compresión" :options="Object.entries(compressionLevels).map(([key, item]) => [key, item.label])" />
                <p class="mt-3 mb-0" aria-live="polite">{{ notes[level] }}</p>
            </template>
        </Panel>
        <template #result>
            <Panel :step="3" result title="Comprime y descarga">
                <EmptyState v-if="!files.length" icon="file-earmark-zip" title="Aquí verás cuánto bajó de peso" text="Elige uno o varios PDF para empezar." />
                <ResultHero v-else-if="smaller.length && !busy" class="arrive mb-3" v-bind="hero" />
                <button v-if="!files.length || results.length < files.length" type="button" class="btn btn-primary btn-main" :disabled="!files.length || busy || (mode === 'size' && !target)" @click="compress">{{ busy ? 'Comprimiendo…' : mode === 'size' && target ? `Comprimir a ${sizeLabel(target)}` : 'Comprimir' }}</button>
                <button v-else-if="smaller.length" type="button" class="btn btn-primary btn-main" @click="smaller.length + already.length > 1 ? downloadAll() : downloadBlob(smaller[0].blob, outputName(smaller[0]))"><ToolIcon name="download" />{{ smaller.length + already.length > 1 ? 'Descargar todos en ZIP' : 'Descargar PDF' }}</button>
                <p v-else-if="already.length" class="mb-0"><strong>No hace falta comprimir.</strong> {{ already.length === files.length ? 'Tu PDF ya pesa' : 'Hay archivos que ya pesan' }} menos de {{ sizeLabel(target) }}.</p>
                <p v-else-if="mode === 'level'" class="mb-0">Tu PDF ya está optimizado: este nivel no lo reduce. Prueba uno más fuerte.</p>
                <TaskStatus :busy="busy" text="Comprimiendo tu PDF…" :progress="progress" :error="error" />
                <template v-if="!busy">
                    <p v-if="missed.length" class="alert alert-warning small mt-3 mb-0" role="status">{{ missed.length > 1 ? 'Algunos archivos no caben' : 'No cabe' }} en {{ sizeLabel(target) }} sin quedar ilegible. {{ allowFlat ? 'Quita las páginas que no te pidan o envíalo en partes con' : 'Marca la opción de convertir las páginas en imágenes, o envíalo en partes con' }} <Link href="/dividir-pdf">Dividir PDF</Link>.</p>
                    <p v-else-if="mode === 'size' && smaller.some((file) => file.flat || file.low)" class="alert alert-info small mt-3 mb-0" role="status">{{ smaller.some((file) => file.flat) ? 'Para llegar a ese peso convertimos las páginas en imágenes: el texto no se podrá copiar.' : 'Las fotos perdieron bastante detalle.' }} Ábrelo y revisa que se lea bien antes de enviarlo.</p>
                </template>
                <p class="small text-muted mt-3 mb-0">Reduce sobre todo las fotos y los escaneos. Un PDF que solo tiene texto casi no baja de peso.</p>
            </Panel>
        </template>
        <template v-if="preset.table" #below>
            <section class="limits">
                <h2 class="h4 fw-bold mb-1">{{ preset.table.title }}</h2>
                <p class="text-muted">{{ preset.table.note }}</p>
                <div class="table-responsive" tabindex="0" role="region" :aria-label="preset.table.title">
                    <table class="table mb-0">
                        <thead><tr><th v-for="(head, index) in preset.table.head" :key="head" scope="col" :class="{ 'text-end': index }">{{ head }}</th><th v-if="preset.table.rows[0].kb" scope="col"><span class="visually-hidden">Acción</span></th></tr></thead>
                        <tbody>
                            <tr v-for="row in preset.table.rows" :key="row.cells[0]">
                                <th scope="row" class="fw-normal"><a v-if="row.url" :href="row.url" target="_blank" rel="noopener">{{ row.cells[0] }}<span class="visually-hidden"> (se abre en otra pestaña)</span></a><template v-else>{{ row.cells[0] }}</template><span v-if="row.note" class="d-block small text-muted">{{ row.note }}</span></th>
                                <td v-for="cell in row.cells.slice(1)" :key="cell" class="text-end text-nowrap">{{ cell }}</td>
                                <td v-if="row.kb" class="text-end"><button type="button" class="btn btn-sm btn-outline-primary" :aria-label="`Usar ${sizeLabel(row.kb)}, ${row.cells[0]}`" @click="useLimit(row.kb)">Usar</button></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </section>
        </template>
    </ToolGrid>
</template>

<style scoped>
.file { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.6rem; padding: 0.8rem 0; border-bottom: 1px solid var(--tb-line); }
.file:last-child { border-bottom: 0; }
.other { display: grid; grid-template-columns: 1fr 7rem; gap: 0.75rem; max-width: 20rem; }
.limits { max-width: 60rem; }
/* Contiene los textos ocultos de la tabla, que si no ensanchan la página en el celular. */
.limits .table-responsive { position: relative; }
.file-name { flex: 1 1 12rem; min-width: 0; }
</style>
