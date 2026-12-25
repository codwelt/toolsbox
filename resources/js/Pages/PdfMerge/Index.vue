<script setup>
import { computed, onBeforeUnmount, ref } from 'vue';
import Panel from '@/Components/Panel.vue';
import PdfPicker from '@/Components/PdfPicker.vue';
import PdfThumb from '@/Components/PdfThumb.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { downloadBlob, formatBytes } from '@/lib/files';
import { buildPdf, parseRanges } from '@/lib/pdf';
import { moveItem, usePdfTask } from '@/lib/usePdfTask';

defineOptions({ layout: AppLayout });

const files = ref([]);
const name = ref('');
const done = ref(null);
const { busy, error, run } = usePdfTask();

const plan = computed(() => files.value.map((file) => (file.range.trim() ? parseRanges(file.range, file.pdf.pages)?.flat() || null : Array.from({ length: file.pdf.pages }, (_, index) => index + 1))));
const valid = computed(() => files.value.length > 0 && plan.value.every(Boolean));
const total = computed(() => plan.value.reduce((sum, pages) => sum + (pages?.length || 0), 0));

function remove(index) {
    files.value.splice(index, 1)[0].pdf.close();
}
const sortByName = () => files.value.sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
async function merge() {
    done.value = await run(() => buildPdf(files.value.map((file, index) => ({ pdf: file.pdf, pages: plan.value[index].map((number) => ({ number, turn: 0 })) }))));
    if (done.value) downloadBlob(done.value, `${name.value.trim().replace(/[\\/:*?"<>|]+/g, '-') || 'documento-unido'}.pdf`);
}
const add = (file) => files.value.push({ ...file, range: '' });
onBeforeUnmount(() => files.value.forEach((file) => file.pdf.close()));
</script>

<template>
    <ToolGrid>
        <Panel title="Archivos en orden">
            <template v-if="files.length > 1" #actions><button type="button" class="btn btn-sm btn-outline-secondary" @click="sortByName">Ordenar por nombre</button></template>
            <ol v-if="files.length" class="list-unstyled mb-3" data-share-skip>
                <li v-for="(file, index) in files" :key="file.id" class="file">
                    <PdfThumb :pdf="file.pdf" :page="plan[index]?.[0] || 1" :width="160" />
                    <div class="file-body">
                        <p class="fw-semibold mb-0 text-break">{{ index + 1 }}. {{ file.name }}</p>
                        <p class="small text-muted mb-2">{{ file.pdf.pages }} {{ file.pdf.pages === 1 ? 'página' : 'páginas' }} · {{ formatBytes(file.size) }}</p>
                        <label :for="`range-${file.id}`" class="form-label small mb-1">Páginas (vacío = todas)</label>
                        <input :id="`range-${file.id}`" v-model="file.range" type="text" class="form-control form-control-sm" placeholder="1-3, 5" />
                        <p v-if="!plan[index]" class="small text-danger mb-0" role="alert">Escribe páginas entre 1 y {{ file.pdf.pages }}, por ejemplo 1-3, 5.</p>
                        <div class="d-flex flex-wrap gap-2 mt-2">
                            <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="index === 0" :aria-label="`Subir ${file.name}`" @click="moveItem(files, index, -1)">Subir</button>
                            <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="index === files.length - 1" :aria-label="`Bajar ${file.name}`" @click="moveItem(files, index, 1)">Bajar</button>
                            <button type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Quitar ${file.name}`" @click="remove(index)">Quitar</button>
                        </div>
                    </div>
                </li>
            </ol>
            <PdfPicker multiple :compact="files.length > 0" :title="files.length ? 'Agregar más PDF' : ''" @open="add" />
        </Panel>
        <template #result>
            <Panel title="PDF unido">
                <p class="mb-3" aria-live="polite">{{ files.length ? `${files.length} ${files.length === 1 ? 'archivo' : 'archivos'}, ${total} ${total === 1 ? 'página' : 'páginas'}` : 'Agrega los archivos que quieres unir.' }}</p>
                <label for="merged-name" class="form-label small fw-semibold mb-1">Nombre del archivo</label>
                <input id="merged-name" v-model="name" type="text" class="form-control mb-3" placeholder="documento-unido" data-share-skip />
                <button type="button" class="btn btn-primary" :disabled="!valid || busy" @click="merge">{{ busy ? 'Uniendo…' : 'Unir y descargar' }}</button>
                <p v-if="done && !busy" class="small text-muted mt-2 mb-0" role="status">Listo: {{ formatBytes(done.size) }}.</p>
                <p v-if="error" class="small text-danger mt-2 mb-0" role="alert">{{ error }}</p>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.file { display: grid; grid-template-columns: 6rem 1fr; gap: 1rem; padding: 0.9rem 0; border-bottom: 1px solid var(--tb-line); }
.file:first-child { padding-top: 0; }
.file-body { min-width: 0; }
</style>
