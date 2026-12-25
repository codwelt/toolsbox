<script setup>
import ToolIcon from '@/Components/ToolIcon.vue';

/** Ajustes que casi nadie necesita: siguen ahí, pero no estorban al empezar. */
defineProps({ label: { type: String, default: 'Más opciones' }, hint: { type: String, default: '' }, open: { type: Boolean, default: false } });
</script>

<template>
    <details class="more" :open="open">
        <summary><ToolIcon name="sliders" /><span><strong>{{ label }}</strong><span v-if="hint" class="more-hint">{{ hint }}</span></span><ToolIcon name="chevron-down" class="more-arrow" /></summary>
        <div class="more-body"><slot /></div>
    </details>
</template>

<style scoped>
.more { margin-top: 1.25rem; border: 1px solid var(--tb-line); border-radius: 0.7rem; }
summary { display: flex; align-items: center; gap: 0.7rem; min-height: 48px; padding: 0.55rem 0.9rem; color: var(--tb-teal); list-style: none; cursor: pointer; border-radius: 0.7rem; }
summary::-webkit-details-marker { display: none; }
summary:hover { background: #eef5f5; }
summary > span:nth-child(2) { flex: 1; line-height: 1.3; }
.more-hint { display: block; font-size: 0.875rem; color: var(--bs-secondary-color); }
.more-arrow { transition: transform 0.18s ease; }
.more[open] .more-arrow { transform: rotate(180deg); }
.more-body { padding: 0.5rem 0.9rem 1rem; }
</style>
