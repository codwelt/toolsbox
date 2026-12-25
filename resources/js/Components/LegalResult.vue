<script setup>
import CopyButton from '@/Components/CopyButton.vue';
import DocumentResult from '@/Components/DocumentResult.vue';

defineProps({ document: { type: Object, required: true }, text: { type: String, required: true }, html: { type: String, required: true }, missing: { type: Array, required: true }, step: { type: Number, default: 0 } });
defineEmits(['downloaded']);
</script>

<template>
    <DocumentResult :document="document" :file-name="document.title" :step="step" @downloaded="$emit('downloaded')">
        <div class="d-flex flex-wrap gap-2 mt-2"><CopyButton class="flex-fill" :text="text" label="Copiar texto" /><CopyButton class="flex-fill" :text="html" label="Copiar HTML" /></div>
        <p v-if="missing.length" class="missing" role="status"><strong>Falta completar:</strong> {{ missing.map((item) => item.slice(1, -1)).join(', ') }}.</p>
        <p class="small text-muted mt-3 mb-0">Es un borrador para empezar, no asesoría legal. Pide a un abogado que lo revise antes de publicarlo, y comprueba que describa lo que tu negocio hace de verdad.</p>
    </DocumentResult>
</template>

<style scoped>
.missing { padding: 0.7rem 0.9rem; margin: 1rem 0 0; background: #fff3cf; border-radius: 0.6rem; }
</style>
