<script setup>
import CopyButton from '@/Components/CopyButton.vue';
import DocumentResult from '@/Components/DocumentResult.vue';

defineProps({ document: { type: Object, required: true }, text: { type: String, required: true }, html: { type: String, required: true }, missing: { type: Array, required: true } });
</script>

<template>
    <DocumentResult :document="document" :file-name="document.title">
        <div class="d-flex flex-wrap gap-2 mt-2"><CopyButton :text="text" label="Copiar texto" /><CopyButton :text="html" label="Copiar HTML" /></div>
        <p v-if="missing.length" class="small mt-3 mb-0" role="status"><strong>Falta completar:</strong> {{ missing.map((item) => item.slice(1, -1)).join(', ') }}.</p>
        <p class="small text-muted mt-3 mb-0">Es un borrador para empezar, no asesoría legal. Pide a un abogado que lo revise antes de publicarlo, y comprueba que describa lo que tu negocio hace de verdad.</p>
    </DocumentResult>
</template>
