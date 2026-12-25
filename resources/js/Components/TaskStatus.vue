<script setup>
import ToolIcon from '@/Components/ToolIcon.vue';

/** Avance, éxito o error de una acción, siempre en el mismo lugar y con las mismas palabras. */
defineProps({ busy: { type: Boolean, default: false }, progress: { type: Number, default: 0 }, message: { type: String, default: '' }, error: { type: String, default: '' } });
</script>

<template>
    <div v-if="busy && progress > 0" class="progress mt-3" role="progressbar" aria-label="Avance" :aria-valuenow="Math.round(progress * 100)" aria-valuemin="0" aria-valuemax="100"><div class="progress-bar" :style="{ width: `${Math.round(progress * 100)}%` }"></div></div>
    <p v-if="message && !busy" class="done" role="status"><ToolIcon name="check2" /><span>{{ message }}</span></p>
    <p v-if="error" class="small text-danger mt-3 mb-0" role="alert">{{ error }}</p>
</template>

<style scoped>
.progress { height: 0.6rem; }
.progress-bar { background: var(--bs-primary); }
.done { display: flex; gap: 0.6rem; padding: 0.7rem 0.9rem; margin: 1rem 0 0; font-weight: 600; color: #0b4a35; background: #d9f3e4; border-radius: 0.6rem; }
.done :deep(svg) { margin-top: 0.25rem; }
</style>
