<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { decodeMenu, menuMarkup } from '@/lib/menu';

const markup = ref('');
const failed = ref(false);

async function load() {
    try {
        const menu = await decodeMenu(window.location.hash.slice(1));
        markup.value = menuMarkup(menu);
        failed.value = false;
        if (menu.name) document.title = `Menú de ${menu.name}`;
    } catch {
        markup.value = '';
        failed.value = true;
    }
}
onMounted(() => {
    load();
    window.addEventListener('hashchange', load);
});
onBeforeUnmount(() => window.removeEventListener('hashchange', load));
</script>

<template>
    <main class="viewer">
        <!-- menuMarkup escapa todos los textos del enlace. -->
        <div v-if="markup" v-html="markup"></div>
        <div v-else-if="failed" class="container py-5 text-center">
            <h1 class="h3">Este menú no se pudo abrir</h1>
            <p>El enlace está incompleto. Pide al negocio que te lo envíe de nuevo.</p>
        </div>
        <p class="viewer-end">Menú publicado por el negocio con <a href="/menu-digital-qr">ToolsBox</a></p>
    </main>
</template>

<style scoped>
.viewer { min-height: 100vh; background: #f1f2f3; }
.viewer-end { margin: 0; padding: 1rem; text-align: center; font-size: 0.85rem; color: #565e66; }
</style>
