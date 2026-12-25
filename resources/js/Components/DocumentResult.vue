<script setup>
import { paced } from '@/lib/pace';
import { ref } from 'vue';
import DocumentPreview from '@/Components/DocumentPreview.vue';
import Panel from '@/Components/Panel.vue';
import TaskStatus from '@/Components/TaskStatus.vue';
import ToolIcon from '@/Components/ToolIcon.vue';
import { documentDocx, documentPdf } from '@/lib/document';
import { downloadBlob } from '@/lib/files';

const props = defineProps({ document: { type: Object, required: true }, fileName: { type: String, required: true }, missing: { type: String, default: '' }, step: { type: Number, default: 0 }, title: { type: String, default: 'Descarga tu documento' } });
const emit = defineEmits(['downloaded']);
const busy = ref('');
const error = ref('');
const done = ref('');

async function download(kind) {
    busy.value = kind;
    error.value = '';
    done.value = '';
    try {
        await paced(async () => {
            const blob = await (kind === 'pdf' ? documentPdf(props.document) : documentDocx(props.document));
            downloadBlob(blob, `${props.fileName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '')}.${kind}`);
        });
        done.value = kind === 'pdf' ? 'Listo: el PDF está en tus descargas.' : 'Listo: el Word está en tus descargas.';
        emit('downloaded');
    } catch {
        error.value = 'No se pudo crear el archivo. Revisa tu conexión e inténtalo de nuevo.';
    } finally {
        busy.value = '';
    }
}
</script>

<template>
    <Panel :title="title" :step="step" result hint="Se actualiza mientras escribes.">
        <button type="button" class="btn btn-primary btn-main" :disabled="!!busy" @click="download('pdf')"><ToolIcon name="download" />{{ busy === 'pdf' ? 'Creando…' : 'Descargar PDF' }}</button>
        <button type="button" class="btn btn-outline-primary w-100 mt-2" :disabled="!!busy" @click="download('docx')">{{ busy === 'docx' ? 'Creando…' : 'Descargar Word' }}</button>
        <TaskStatus :busy="!!busy" :text="`Creando tu ${busy === 'docx' ? 'Word' : 'PDF'}…`" :message="done" :error="error" />
        <slot />
        <p v-if="missing" class="small text-muted mt-3 mb-0">{{ missing }}</p>
        <div class="preview mt-3" tabindex="0" role="region" aria-label="Vista previa del documento"><DocumentPreview :document="document" /></div>
    </Panel>
</template>

<style scoped>
/* Los textos legales son largos: se recorren aquí, sin alargar la página. */
.preview { max-height: 44rem; overflow: auto; }
</style>
