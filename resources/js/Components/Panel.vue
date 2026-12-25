<script setup>
defineProps({ title: { type: String, required: true } });
</script>

<template>
    <section class="card shadow-sm border-0 panel">
        <div class="card-body p-3 p-md-4">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <h2 class="h6 fw-bold mb-0">{{ title }}</h2>
                <slot name="actions" />
            </div>
            <slot />
        </div>
    </section>
</template>

<style scoped>
.panel + .panel { margin-top: 1.5rem; }
</style>
