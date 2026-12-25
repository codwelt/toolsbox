<script setup>
import { Link, usePage } from '@inertiajs/vue3';
import { computed } from 'vue';
import ToolIcon from '@/Components/ToolIcon.vue';

/** Al terminar, propone las herramientas que suelen usarse después. */
const page = usePage();
const related = computed(() => (page.props.toolContent?.related || []).slice(0, 3));
</script>

<template>
    <nav v-if="related.length" class="next" aria-label="Qué puedes hacer ahora">
        <p>¿Qué sigue?</p>
        <ul>
            <li v-for="tool in related" :key="tool.path"><Link :href="tool.path"><ToolIcon :name="tool.icon" />{{ tool.name }}</Link></li>
        </ul>
    </nav>
</template>

<style scoped>
.next { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1.25rem; padding: 0.75rem 1.25rem; margin-top: 1.5rem; background: #e0f3f0; border-radius: 0.9rem; }
.next p { margin: 0; font-weight: 800; color: var(--tb-deep); }
.next ul { display: flex; flex-wrap: wrap; gap: 0.25rem 1.25rem; padding: 0; margin: 0; list-style: none; }
.next a { display: inline-flex; align-items: center; gap: 0.5rem; min-height: 44px; font-weight: 600; color: var(--tb-teal); }
</style>
