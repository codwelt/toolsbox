<script setup>
import { ref } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import Panel from '@/Components/Panel.vue';
import TaskStatus from '@/Components/TaskStatus.vue';
import ToolIcon from '@/Components/ToolIcon.vue';
import { boardDocument, boardPdf, boardText } from '@/lib/boards';
import { documentDocx } from '@/lib/document';
import { downloadBlob } from '@/lib/files';
import { paced } from '@/lib/pace';

/** Descarga de un lienzo en PDF horizontal, en Word o como texto. */
const props = defineProps({ step: { type: Number, required: true }, title: { type: String, required: true }, pages: { type: Array, required: true }, fileName: { type: String, required: true }, count: { type: Number, required: true } });
const options = defineModel({ type: Object, required: true });
const emit = defineEmits(['downloaded']);
const [busy, done, error] = [ref(''), ref(''), ref('')];

async function save(kind, empty = false) {
    busy.value = kind;
    [done.value, error.value] = ['', ''];
    const source = { pages: props.pages.map((page) => (empty ? { ...page, name: '', values: {} } : page)), ...options.value };
    try {
        await paced(async () => downloadBlob(kind === 'pdf' ? await boardPdf(source) : await documentDocx(boardDocument(source)), `${props.fileName}${empty ? '-en-blanco' : ''}.${kind}`));
        done.value = `Listo: el ${kind === 'pdf' ? 'PDF' : 'Word'} está en tus descargas.`;
        emit('downloaded');
    } catch {
        error.value = 'No se pudo crear el archivo. Inténtalo de nuevo.';
    } finally {
        busy.value = '';
    }
}
</script>

<template>
    <Panel :step="step" result :title="title" :hint="count ? `Llevas ${count} ${count === 1 ? 'idea' : 'ideas'}.` : 'También puedes imprimirlo en blanco y llenarlo a mano.'">
        <div class="row g-3 align-items-start">
            <div class="col-md-6">
                <button type="button" class="btn btn-primary btn-main" :disabled="!!busy || !count" @click="save('pdf')"><ToolIcon name="download" />Descargar PDF</button>
                <div class="d-flex flex-wrap gap-2 mt-2"><button type="button" class="btn btn-outline-primary flex-fill" :disabled="!!busy || !count" @click="save('docx')">Word</button><CopyButton class="flex-fill" :text="count ? boardText(pages) : ''" label="Copiar texto" /></div>
                <button type="button" class="btn btn-outline-primary w-100 mt-2" :disabled="!!busy" @click="save('pdf', true)">Plantilla en blanco (PDF)</button>
                <TaskStatus :busy="!!busy" text="Creando tu archivo…" :message="done" :error="error" />
            </div>
            <div class="col-md-6"><div class="row g-3" data-share-skip>
                <Field v-slot="{ id }" label="Hoja" class="col-6"><select :id="id" v-model="options.paper" class="form-select"><option value="letter">Carta</option><option value="a4">A4</option><option value="tabloid">Doble carta</option><option value="a3">A3</option></select></Field>
                <Field v-slot="{ id }" label="Color" class="col-6"><input :id="id" v-model="options.accent" type="color" class="form-control form-control-color w-100" /></Field>
            </div></div>
        </div>
    </Panel>
</template>
