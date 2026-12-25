<script setup>
import { ref } from 'vue';
import { copyText } from '@/lib/files';

const props = defineProps({ text: { type: String, required: true }, label: { type: String, default: 'Copiar' }, main: { type: Boolean, default: false } });
const emit = defineEmits(['copied']);
const status = ref('');
async function copy() {
    status.value = (await copyText(props.text)) ? 'Copiado' : 'No se pudo copiar';
    emit('copied');
    setTimeout(() => (status.value = ''), 1800);
}
</script>

<template>
    <button type="button" class="btn" :class="main ? 'btn-primary btn-main' : 'btn-sm btn-outline-primary'" :disabled="!text" @click="copy"><span aria-live="polite">{{ status || label }}</span></button>
</template>
