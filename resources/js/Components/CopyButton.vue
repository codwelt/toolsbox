<script setup>
import { ref } from 'vue';
import { copyText } from '@/lib/files';

const props = defineProps({ text: { type: String, required: true }, label: { type: String, default: 'Copiar' } });
const status = ref('');
async function copy() {
    status.value = (await copyText(props.text)) ? 'Copiado' : 'No se pudo copiar';
    setTimeout(() => (status.value = ''), 1800);
}
</script>

<template>
    <button type="button" class="btn btn-sm btn-outline-primary" :disabled="!text" @click="copy"><span aria-live="polite">{{ status || label }}</span></button>
</template>
