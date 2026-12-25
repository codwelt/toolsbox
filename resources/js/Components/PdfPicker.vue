<script setup>
import { onBeforeUnmount, ref } from 'vue';
import DropZone from '@/Components/DropZone.vue';
import { openPdf } from '@/lib/pdf';
import { newId } from '@/lib/saved';

/** Abre los PDF elegidos, pide la contraseña si hace falta y entrega { id, name, size, pdf }. */
const props = defineProps({ multiple: { type: Boolean, default: false }, compact: { type: Boolean, default: false }, title: { type: String, default: '' } });
const emit = defineEmits(['open']);
const locked = ref([]);
const errors = ref([]);
const busy = ref('');
let alive = true;
onBeforeUnmount(() => (alive = false));

async function open(file, entry) {
    busy.value = file.name;
    try {
        const pdf = await openPdf(file, entry?.password);
        if (!alive) return pdf.close();
        if (entry) locked.value = locked.value.filter((item) => item.id !== entry.id);
        emit('open', { id: newId(), name: file.name, size: file.size, pdf });
    } catch (error) {
        if (error.message !== 'PDF_PASSWORD') errors.value.push(error.message === 'PDF_INVALID' ? `${file.name}: no es un PDF válido o está dañado.` : `${file.name}: no se pudo abrir. Revisa tu conexión e inténtalo de nuevo.`);
        else if (entry) entry.wrong = true;
        else locked.value.push({ id: newId(), file, password: '', wrong: false });
    } finally {
        busy.value = '';
    }
}
async function add(files) {
    errors.value = [];
    if (!props.multiple) locked.value = [];
    for (const file of files) await open(file);
}
defineExpose({ add }); // para abrir el PDF de ejemplo
</script>

<template>
    <div data-share-skip>
        <DropZone :title="title || (multiple ? 'Selecciona archivos PDF o suéltalos aquí' : 'Selecciona un PDF o suéltalo aquí')" hint="No se sube a ningún servidor" accept="application/pdf,.pdf" :multiple="multiple" :compact="compact" @files="add" />
        <p v-if="busy" class="small text-muted mt-2 mb-0" role="status">Abriendo {{ busy }}…</p>
        <form v-for="item in locked" :key="item.id" class="mt-3" @submit.prevent="open(item.file, item)">
            <label :for="`password-${item.id}`" class="form-label small fw-semibold mb-1">Contraseña de {{ item.file.name }}</label>
            <div class="d-flex gap-2"><input :id="`password-${item.id}`" v-model="item.password" type="password" class="form-control" autocomplete="off" /><button type="submit" class="btn btn-primary" :disabled="!item.password || !!busy">Abrir</button></div>
            <p v-if="item.wrong" class="small text-danger mt-1 mb-0" role="alert">La contraseña no es correcta.</p>
        </form>
        <p v-for="error in errors" :key="error" class="small text-danger mt-2 mb-0" role="alert">{{ error }}</p>
    </div>
</template>
