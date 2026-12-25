<script setup>
import ToolIcon from '@/Components/ToolIcon.vue';

/** Lo que se ve antes de tener un resultado: qué aparecerá y qué hacer para lograrlo. */
defineProps({ icon: { type: String, default: 'magic' }, title: { type: String, required: true }, text: { type: String, default: '' } });
</script>

<template>
    <div class="empty">
        <span class="empty-icon"><ToolIcon :name="icon" /></span>
        <p class="empty-title">{{ title }}</p>
        <p v-if="text" class="mb-0">{{ text }}</p>
        <slot />
    </div>
</template>

<style scoped>
.empty { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 14rem; padding: 1.5rem 1rem; text-align: center; color: var(--bs-secondary-color); text-wrap: balance; }
.empty-icon { display: grid; place-items: center; width: 4rem; height: 4rem; margin-bottom: 0.9rem; font-size: 1.8rem; color: var(--tb-teal); background: #d6f3ee; border-radius: 1.1rem; }
.empty-title { margin: 0 0 0.2rem; font-size: 1.1rem; font-weight: 800; color: var(--tb-deep); }
@media (max-width: 991.98px) { .empty { min-height: 9rem; } }
</style>
