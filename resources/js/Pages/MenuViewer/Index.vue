<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { attachCart, cartOptions, catalogMarkup, decodeCatalog } from '@/lib/catalog';
import { decodeMenu, menuMarkup } from '@/lib/menu';

/** Muestra un menú o un catálogo guardado en el enlace. */
const props = defineProps({ kind: { type: String, default: 'menu' } });
const catalog = props.kind === 'catalog';
const root = ref(null);
const markup = ref('');
const failed = ref(false);

async function load() {
    try {
        const token = window.location.hash.slice(1);
        const data = await (catalog ? decodeCatalog(token) : decodeMenu(token));
        markup.value = catalog ? catalogMarkup(data) : menuMarkup(data);
        failed.value = false;
        if (data.name) document.title = `${catalog ? 'Catálogo' : 'Menú'} de ${data.name}`;
        await nextTick();
        if (catalog) attachCart(root.value, cartOptions(data));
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
    <main ref="root" class="viewer">
        <!-- menuMarkup y catalogMarkup escapan todos los textos del enlace. -->
        <div v-if="markup" v-html="markup"></div>
        <div v-else-if="failed" class="container py-5 text-center">
            <h1 class="h3">Este {{ catalog ? 'catálogo' : 'menú' }} no se pudo abrir</h1>
            <p>El enlace está incompleto. Pide al negocio que te lo envíe de nuevo.</p>
        </div>
        <p class="viewer-end">{{ catalog ? 'Catálogo publicado' : 'Menú publicado' }} por el negocio con <a :href="catalog ? '/catalogo-digital-whatsapp' : '/menu-digital-qr'">ToolsBox</a></p>
    </main>
</template>

<style scoped>
.viewer { min-height: 100vh; background: #f1f2f3; }
.viewer-end { margin: 0; padding: 1rem; text-align: center; font-size: 0.85rem; color: #565e66; }
</style>
