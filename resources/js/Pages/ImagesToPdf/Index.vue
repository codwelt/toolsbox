<script setup>
import { onBeforeUnmount, reactive, ref } from 'vue';
import DropZone from '@/Components/DropZone.vue';
import Field from '@/Components/Field.vue';
import Panel from '@/Components/Panel.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import TaskStatus from '@/Components/TaskStatus.vue';
import EmptyState from '@/Components/EmptyState.vue';
import ResultHero from '@/Components/ResultHero.vue';
import { sampleImages } from '@/lib/samples';
import AppLayout from '@/Layouts/AppLayout.vue';
import { createZip, downloadBlob, formatBytes } from '@/lib/files';
import { isHeic, isImageFile, loadImage } from '@/lib/images';
import { imagesToPdf, pageFormats } from '@/lib/pdf';
import { newId } from '@/lib/saved';
import { moveItem, usePdfTask } from '@/lib/usePdfTask';

defineOptions({ layout: AppLayout });

const files = ref([]);
const options = reactive({ format: 'letter', orientation: 'auto', margin: 28, quality: 'original', separate: false });
const errors = ref([]);
const message = ref('');
const { busy, progress, error, run } = usePdfTask();

async function add(list) {
    errors.value = [];
    for (const file of list) {
        if (!isImageFile(file)) {
            errors.value.push(`${file.name}: no es una imagen.`);
            continue;
        }
        try {
            // Se abre antes de aceptarla, para avisar de inmediato si está dañada.
            (await loadImage(file)).release();
            files.value.push({ id: newId(), file, url: isHeic(file) ? '' : URL.createObjectURL(file) });
        } catch {
            errors.value.push(`${file.name}: no se pudo abrir.`);
        }
    }
}
function remove(index) {
    URL.revokeObjectURL(files.value.splice(index, 1)[0].url);
}
const sortByName = () => files.value.sort((a, b) => a.file.name.localeCompare(b.file.name, 'es', { numeric: true }));
async function create() {
    message.value = '';
    const list = files.value.map((item) => item.file);
    const separate = options.separate && list.length > 1;
    const blob = await run(async (onProgress) => {
        if (!separate) return imagesToPdf(list, options, onProgress);
        const items = [];
        for (const [index, file] of list.entries()) {
            onProgress(index / list.length);
            items.push({ name: `${file.name.replace(/\.[^.]+$/, '')}.pdf`, blob: await imagesToPdf([file], options) });
        }
        return createZip(items);
    });
    if (!blob) return;
    downloadBlob(blob, separate ? 'imagenes-en-pdf.zip' : 'imagenes.pdf');
    message.value = `Listo: ${formatBytes(blob.size)}.`;
}
onBeforeUnmount(() => files.value.forEach((item) => URL.revokeObjectURL(item.url)));
</script>

<template>
    <ToolGrid :steps="[['Elige las imágenes', files.length > 0], ['Ajusta la hoja', files.length > 0], ['Crea el PDF', !!message]]" :ready="!!message" @example="async () => add(await sampleImages())">
        <Panel :step="1" :title="files.length ? 'Ponlas en orden' : 'Elige tus imágenes'" hint="Cada imagen será una página.">
            <template v-if="files.length > 1" #actions><button type="button" class="btn btn-sm btn-outline-secondary" @click="sortByName">Ordenar por nombre</button></template>
            <ol v-if="files.length" class="images mb-3">
                <li v-for="(item, index) in files" :key="item.id">
                    <img v-if="item.url" :src="item.url" alt="" /><span v-else class="small text-muted heic">HEIC</span>
                    <p class="small text-truncate my-2" :title="item.file.name">{{ index + 1 }}. {{ item.file.name }}</p>
                    <div class="d-flex justify-content-between gap-1">
                        <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="index === 0" :aria-label="`Mover antes ${item.file.name}`" @click="moveItem(files, index, -1)">‹</button>
                        <button type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Quitar ${item.file.name}`" @click="remove(index)">Quitar</button>
                        <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="index === files.length - 1" :aria-label="`Mover después ${item.file.name}`" @click="moveItem(files, index, 1)">›</button>
                    </div>
                </li>
            </ol>
            <DropZone multiple paste :compact="files.length > 0" :title="files.length ? 'Agregar más imágenes' : 'Selecciona imágenes o suéltalas aquí'" hint="JPG, PNG, WebP o HEIC. No se suben a ningún servidor" @files="add" />
            <p v-for="item in errors" :key="item" class="small text-danger mt-2 mb-0" role="alert">{{ item }}</p>
        </Panel>
        <Panel :step="2" optional title="¿Cómo quieres las hojas?" hint="Así ya sirve para enviar o imprimir.">
            <div class="row g-3">
                <Field v-slot="{ id }" label="Tamaño" class="col-sm-6"><select :id="id" v-model="options.format" class="form-select"><option v-for="(item, key) in pageFormats" :key="key" :value="key">{{ item.label }}</option></select></Field>
                <Field v-if="options.format !== 'fit'" v-slot="{ id }" label="Orientación" class="col-sm-6"><select :id="id" v-model="options.orientation" class="form-select"><option value="auto">Según la imagen</option><option value="portrait">Vertical</option><option value="landscape">Horizontal</option></select></Field>
                <Field v-slot="{ id }" label="Margen" class="col-sm-6"><select :id="id" v-model="options.margin" class="form-select"><option :value="0">Sin margen</option><option :value="28">1 cm</option><option :value="57">2 cm</option></select></Field>
                <Field v-slot="{ id }" label="Calidad" class="col-sm-6"><select :id="id" v-model="options.quality" class="form-select"><option value="original">Original</option><option value="light">Menos peso</option></select></Field>
                <div v-if="files.length > 1" class="col-12"><div class="form-check"><input id="separate-pdf" v-model="options.separate" type="checkbox" class="form-check-input" /><label for="separate-pdf" class="form-check-label">Un PDF por imagen</label></div></div>
            </div>
        </Panel>
        <template #result>
            <Panel :step="3" result title="Crea tu PDF">
                <EmptyState v-if="!files.length" icon="file-earmark-image" title="Todas en un solo PDF" text="Elige tus fotos, capturas o escaneos." />
                <ResultHero v-else class="mb-3" label="Tu PDF tendrá" :value="options.separate && files.length > 1 ? `${files.length} archivos` : `${files.length} ${files.length === 1 ? 'página' : 'páginas'}`" />
                <button type="button" class="btn btn-primary btn-main" :disabled="!files.length || busy" @click="create">{{ busy ? `Creando… ${Math.round(progress * 100)} %` : 'Crear PDF' }}</button>
                <TaskStatus :busy="busy" text="Creando tu PDF…" :progress="progress" :message="message" :error="error" />
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.images { display: grid; grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr)); gap: 0.8rem; padding: 0; list-style: none; }
.images li { min-width: 0; padding: 0.6rem; border: 1px solid var(--tb-line); border-radius: 0.6rem; }
.images img, .heic { display: flex; align-items: center; justify-content: center; width: 100%; aspect-ratio: 1; object-fit: contain; background: var(--tb-line); border-radius: 0.4rem; }
</style>
