<script setup>
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue';
import Panel from '@/Components/Panel.vue';
import PdfPicker from '@/Components/PdfPicker.vue';
import PdfThumb from '@/Components/PdfThumb.vue';
import Segmented from '@/Components/Segmented.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import TaskStatus from '@/Components/TaskStatus.vue';
import EmptyState from '@/Components/EmptyState.vue';
import ResultHero from '@/Components/ResultHero.vue';
import { samplePdf } from '@/lib/samples';
import AppLayout from '@/Layouts/AppLayout.vue';
import { baseName, createZip, downloadBlob, formatBytes } from '@/lib/files';
import { exportCanvas } from '@/lib/images';
import { parseRanges, renderPage } from '@/lib/pdf';
import { usePdfTask } from '@/lib/usePdfTask';

defineOptions({ layout: AppLayout });

const file = shallowRef(null);
const format = ref('image/jpeg');
const dpi = ref(150);
const range = ref('');
const message = ref('');
const { busy, progress, error, run } = usePdfTask();

function open(next) {
    file.value?.pdf.close();
    file.value = next;
    range.value = '';
    message.value = '';
}
const pages = computed(() => {
    if (!file.value) return [];
    if (!range.value.trim()) return Array.from({ length: file.value.pdf.pages }, (_, index) => index + 1);
    const groups = parseRanges(range.value, file.value.pdf.pages);
    return groups && [...new Set(groups.flat())];
});
const image = async (number) => {
    const { canvas } = await renderPage(file.value.pdf, number, { scale: dpi.value / 72 });
    const { blob, extension } = await exportCanvas(canvas, format.value, format.value === 'image/png' ? 1 : 0.9);
    canvas.width = 0; // libera la memoria de la página antes de seguir
    return { name: `${baseName(file.value.name)}-${String(number).padStart(String(file.value.pdf.pages).length, '0')}.${extension}`, blob };
};
async function convert(list) {
    message.value = '';
    const output = await run(async (onProgress) => {
        const items = [];
        for (const [index, number] of list.entries()) {
            onProgress(index / list.length);
            items.push(await image(number));
        }
        return items.length > 1 ? { name: `${baseName(file.value.name)}-imagenes.zip`, blob: await createZip(items) } : items[0];
    });
    if (!output) return;
    downloadBlob(output.blob, output.name);
    message.value = `Listo: ${list.length} ${list.length === 1 ? 'imagen' : 'imágenes'}, ${formatBytes(output.blob.size)}.`;
}
onBeforeUnmount(() => file.value?.pdf.close());

const picker = ref(null);
</script>

<template>
    <ToolGrid :steps="[['Abre el PDF', !!file], ['Elige la calidad', !!file], ['Descarga las imágenes', !!message]]" :ready="!!message" @example="async () => picker.add([await samplePdf()])">
        <Panel :step="1" title="Abre tu PDF" hint="Cada página será una imagen.">
            <PdfPicker ref="picker" :compact="!!file" :title="file ? 'Abrir otro PDF' : ''" @open="open" />
            <p v-if="file" class="mt-3 mb-0 text-break"><strong>{{ file.name }}</strong> · {{ file.pdf.pages }} {{ file.pdf.pages === 1 ? 'página' : 'páginas' }} · {{ formatBytes(file.size) }}</p>
        </Panel>
        <Panel :step="2" optional title="¿Cómo las quieres?" hint="JPG normal sirve para casi todo.">
            <div class="mb-3"><span class="form-label small fw-semibold d-block mb-1">Formato</span><Segmented v-model="format" label="Formato" :options="[['image/jpeg', 'JPG'], ['image/png', 'PNG']]" /></div>
            <label for="pdf-dpi" class="form-label small fw-semibold mb-1">Calidad</label>
            <select id="pdf-dpi" v-model="dpi" class="form-select mb-3"><option :value="96">Pantalla (96 ppp)</option><option :value="150">Normal (150 ppp)</option><option :value="300">Impresión (300 ppp)</option></select>
            <label for="pdf-range" class="form-label small fw-semibold mb-1">Páginas (vacío = todas)</label>
            <input id="pdf-range" v-model="range" type="text" class="form-control" placeholder="1-3, 5" data-share-skip />
            <p v-if="!pages" class="small text-danger mt-1 mb-0" role="alert">Usa páginas entre 1 y {{ file.pdf.pages }}, por ejemplo 1-3, 5.</p>
        </Panel>
        <template #result>
            <Panel :step="3" result title="Descarga las imágenes">
                <EmptyState v-if="!file" icon="images" title="Aquí tendrás tus imágenes" text="Abre un PDF para empezar." />
                <ResultHero v-else-if="pages" class="mb-3" label="Vas a obtener" :value="`${pages.length} ${pages.length === 1 ? 'imagen' : 'imágenes'}`" />
                <button type="button" class="btn btn-primary btn-main" :disabled="!pages?.length || busy" @click="convert(pages)">{{ busy ? `Convirtiendo… ${Math.round(progress * 100)} %` : pages?.length > 1 ? `Descargar ${pages.length} imágenes` : 'Descargar imagen' }}</button>
                <TaskStatus :busy="busy" text="Convirtiendo las páginas…" :progress="progress" :message="message" :error="error" />
            </Panel>
        </template>
        <template v-if="pages?.length" #below>
            <Panel title="O descarga una sola página">
                <ul class="pages"><li v-for="number in pages" :key="`${file.id}-${number}`"><PdfThumb :pdf="file.pdf" :page="number" /><button type="button" class="btn btn-sm btn-outline-primary w-100 mt-2" :disabled="busy" @click="convert([number])">Descargar página {{ number }}</button></li></ul>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.pages { display: grid; grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr)); gap: 0.8rem; padding: 0; margin: 0; list-style: none; }
</style>
