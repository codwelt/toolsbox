<script setup>
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue';
import Panel from '@/Components/Panel.vue';
import PdfPicker from '@/Components/PdfPicker.vue';
import PdfThumb from '@/Components/PdfThumb.vue';
import Segmented from '@/Components/Segmented.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { baseName, createZip, downloadBlob, formatBytes } from '@/lib/files';
import { buildPdf, parseRanges } from '@/lib/pdf';
import { moveItem, usePdfTask } from '@/lib/usePdfTask';

defineOptions({ layout: AppLayout });

const file = shallowRef(null);
const pages = ref([]); // en el orden final: { number, turn, picked }
const mode = ref('extract');
const ranges = ref('');
const every = ref(1);
const message = ref('');
const { busy, progress, error, run } = usePdfTask();

function open(next) {
    file.value?.pdf.close();
    file.value = next;
    pages.value = Array.from({ length: next.pdf.pages }, (_, index) => ({ number: index + 1, turn: 0, picked: false }));
    ranges.value = '';
    message.value = '';
}
const picked = computed(() => pages.value.filter((page) => page.picked));
/** Los intervalos se cuentan sobre el orden que se ve en pantalla. */
const groups = computed(() => {
    const list = pages.value;
    if (mode.value === 'extract') return picked.value.length ? [picked.value] : null;
    if (mode.value === 'remove') return picked.value.length < list.length ? [list.filter((page) => !page.picked)] : null;
    if (mode.value === 'ranges') return parseRanges(ranges.value, list.length)?.map((group) => group.map((position) => list[position - 1])) || null;
    const size = Math.max(1, Math.floor(every.value || 1));
    return Array.from({ length: Math.ceil(list.length / size) }, (_, index) => list.slice(index * size, (index + 1) * size));
});
const hint = computed(() => ({
    extract: picked.value.length ? `Se creará un PDF con ${picked.value.length} de ${pages.value.length} páginas.` : 'Marca las páginas que quieres conservar.',
    remove: picked.value.length ? `Se quitarán ${picked.value.length} páginas.` : 'Marca las páginas que sobran, o descarga con el orden y los giros que hiciste.',
    ranges: groups.value ? `Se crearán ${groups.value.length} archivos.` : 'Escribe un intervalo por archivo, separados por comas.',
    every: `Se crearán ${groups.value?.length || 0} archivos.`,
})[mode.value]);

async function save() {
    message.value = '';
    const name = baseName(file.value.name);
    const list = groups.value;
    const blob = await run(async (onProgress) => {
        const items = [];
        for (const [index, group] of list.entries()) {
            onProgress(index / list.length);
            const numbers = group.map((page) => page.number);
            const label = numbers.length > 1 ? `${numbers[0]}-${numbers.at(-1)}` : numbers[0];
            items.push({ name: `${name}-paginas-${label}.pdf`, blob: await buildPdf([{ pdf: file.value.pdf, pages: group.map(({ number, turn }) => ({ number, turn })) }]) });
        }
        return items.length > 1 ? createZip(items) : items[0].blob;
    });
    if (!blob) return;
    downloadBlob(blob, list.length > 1 ? `${name}-dividido.zip` : `${name}-${mode.value === 'extract' ? 'extraido' : 'editado'}.pdf`);
    message.value = `Listo: ${formatBytes(blob.size)}.`;
}
const pickAll = (value) => pages.value.forEach((page) => (page.picked = value));
onBeforeUnmount(() => file.value?.pdf.close());
</script>

<template>
    <ToolGrid>
        <Panel title="Tu PDF">
            <PdfPicker :compact="!!file" :title="file ? 'Abrir otro PDF' : ''" @open="open" />
            <p v-if="file" class="mt-3 mb-0 text-break"><strong>{{ file.name }}</strong> · {{ file.pdf.pages }} {{ file.pdf.pages === 1 ? 'página' : 'páginas' }} · {{ formatBytes(file.size) }}</p>
        </Panel>
        <template #result>
            <Panel title="Qué quieres hacer">
                <Segmented v-model="mode" wrap label="Qué quieres hacer" :options="[['extract', 'Extraer páginas'], ['remove', 'Quitar o girar'], ['ranges', 'Dividir por intervalos'], ['every', 'Dividir cada tantas']]" />
                <div v-if="mode === 'ranges'" class="mt-3"><label for="split-ranges" class="form-label small fw-semibold mb-1">Intervalos</label><input id="split-ranges" v-model="ranges" type="text" class="form-control" placeholder="1-3, 4-6, 7-" /></div>
                <div v-if="mode === 'every'" class="mt-3"><label for="split-every" class="form-label small fw-semibold mb-1">Páginas por archivo</label><input id="split-every" v-model.number="every" type="number" min="1" class="form-control" /></div>
                <p v-if="mode === 'ranges' && ranges.trim() && file && !groups" class="small text-danger mt-2 mb-0" role="alert">Usa páginas entre 1 y {{ pages.length }}, por ejemplo 1-3, 5.</p>
                <p class="small text-muted my-3" aria-live="polite">{{ file ? hint : 'Primero abre un PDF.' }}</p>
                <button type="button" class="btn btn-primary" :disabled="!file || !groups || busy" @click="save">{{ busy ? `Creando… ${Math.round(progress * 100)} %` : groups?.length > 1 ? 'Descargar ZIP' : 'Descargar PDF' }}</button>
                <p v-if="message" class="small text-muted mt-2 mb-0" role="status">{{ message }}</p>
                <p v-if="error" class="small text-danger mt-2 mb-0" role="alert">{{ error }}</p>
            </Panel>
        </template>
        <template v-if="file" #below>
            <Panel title="Páginas">
                <template #actions><div class="d-flex gap-2"><button type="button" class="btn btn-sm btn-outline-secondary" @click="pickAll(true)">Marcar todas</button><button type="button" class="btn btn-sm btn-outline-secondary" @click="pickAll(false)">Desmarcar</button></div></template>
                <ol class="pages" data-share-skip>
                    <li v-for="(page, index) in pages" :key="`${file.id}-${page.number}`" :class="{ picked: page.picked, off: mode === 'remove' && page.picked }">
                        <label><PdfThumb :pdf="file.pdf" :page="page.number" :turn="page.turn" /><span class="d-flex gap-2 mt-2"><input v-model="page.picked" type="checkbox" class="form-check-input" /><span class="small">Página {{ page.number }}</span></span></label>
                        <div class="actions">
                            <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="index === 0" :aria-label="`Mover antes la página ${page.number}`" @click="moveItem(pages, index, -1)">‹</button>
                            <button type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Girar la página ${page.number}`" @click="page.turn = (page.turn + 90) % 360">Girar</button>
                            <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="index === pages.length - 1" :aria-label="`Mover después la página ${page.number}`" @click="moveItem(pages, index, 1)">›</button>
                        </div>
                    </li>
                </ol>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.pages { display: grid; grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr)); gap: 0.8rem; padding: 0; margin: 0; list-style: none; }
.pages li { padding: 0.6rem; border: 2px solid var(--tb-line); border-radius: 0.6rem; }
.pages .picked { border-color: #0a6b75; }
.pages .off { border-color: #b42318; }
.pages .off :deep(.thumb) { opacity: 0.45; }
.pages label { display: block; cursor: pointer; }
.actions { display: flex; justify-content: space-between; gap: 0.25rem; margin-top: 0.5rem; }
</style>
