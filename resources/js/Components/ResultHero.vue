<script setup>
/** La cifra que la persona vino a buscar, dicha en grande. */
defineProps({ label: { type: String, required: true }, value: { type: String, required: true }, note: { type: String, default: '' } });
</script>

<template>
    <div class="result-hero" aria-live="polite">
        <p class="result-hero-label">{{ label }}</p>
        <p class="result-hero-value">{{ value }}</p>
        <p v-if="note" class="result-hero-note">{{ note }}</p>
    </div>
</template>
