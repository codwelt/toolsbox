<script setup>
import { ref } from 'vue';
import DocumentPreview from '@/Components/DocumentPreview.vue';
import Panel from '@/Components/Panel.vue';
import { documentDocx, documentPdf } from '@/lib/document';
import { downloadBlob } from '@/lib/files';

const props = defineProps({ document: { type: Object, required: true }, fileName: { type: String, required: true }, missing: { type: String, default: '' } });
const emit = defineEmits(['downloaded']);
const busy = ref('');
const error = ref('');

async function download(kind) {
    busy.value = kind;
    error.value = '';
    try {
        const blob = await (kind === 'pdf' ? documentPdf(props.document) : documentDocx(props.document));
        downloadBlob(blob, `${props.fileName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '')}.${kind}`);
        emit('downloaded');
    } catch {
        error.value = 'No se pudo crear el archivo. Revisa tu conexión e inténtalo de nuevo.';
    } finally {
        busy.value = '';
    }
}
</script>

<template>
    <Panel title="Vista previa">
        <DocumentPreview :document="document" />
        <p v-if="missing" class="small text-muted mt-3 mb-0">{{ missing }}</p>
        <div class="d-flex flex-wrap gap-2 mt-3">
            <button type="button" class="btn btn-primary" :disabled="!!busy" @click="download('pdf')">{{ busy === 'pdf' ? 'Creando…' : 'Descargar PDF' }}</button>
            <button type="button" class="btn btn-outline-primary" :disabled="!!busy" @click="download('docx')">{{ busy === 'docx' ? 'Creando…' : 'Descargar Word' }}</button>
        </div>
        <p v-if="error" class="small text-danger mt-2 mb-0" role="alert">{{ error }}</p>
        <slot />
    </Panel>
</template>
