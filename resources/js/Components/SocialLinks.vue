<script setup>
import ToolIcon from '@/Components/ToolIcon.vue';
import networks from '../../catalog/social.json';

// Se abren en otra pestaña para no perder lo que la persona lleva hecho en la herramienta.
defineProps({ labels: { type: Boolean, default: false } });
</script>

<template>
    <ul class="social-links" :class="{ 'has-labels': labels }">
        <li v-for="network in networks" :key="network.icon">
            <a
                :href="network.url"
                target="_blank"
                rel="noopener"
                :title="labels ? null : network.name"
                :aria-label="`${network.name} de Codwelt (se abre en otra pestaña)`"
            >
                <ToolIcon :name="network.icon" />
                <span v-if="labels">{{ network.name }}</span>
            </a>
        </li>
    </ul>
</template>

<style scoped>
.social-links {
    display: flex;
    flex-wrap: wrap;
    list-style: none;
    padding: 0;
    margin: 0;
}

.social-links a {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.6rem;
    min-width: 40px;
    min-height: 40px;
    border-radius: 0.6rem;
    color: #fff;
    font-size: 1.05rem;
    text-decoration: none;
    transition: background-color 0.15s;
}

.social-links a:hover,
.social-links a:focus-visible {
    background: rgba(255, 255, 255, 0.16);
}

.social-links a:focus-visible {
    outline: 2px solid #fff;
    outline-offset: -2px;
}

.has-labels {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
}

.has-labels a {
    display: flex;
    justify-content: flex-start;
    min-height: 44px;
    padding: 0 0.9rem;
    border: 1px solid #6fa5ae;
    font-size: 1rem;
}
</style>
