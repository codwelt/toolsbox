<script setup>
import { ref } from 'vue';
import DropZone from '@/Components/DropZone.vue';
import { createCanvas, loadImage } from '@/lib/images';

/** Logo reducido a PNG para incrustarlo en documentos: { data, width, height } o null. */
const logo = defineModel({ type: Object, default: null });
const error = ref('');

async function load([file]) {
    error.value = '';
    try {
        const { image, width, height, release } = await loadImage(file);
        const scale = Math.min(1, 700 / Math.max(width, height));
        const { canvas, context } = createCanvas(width * scale, height * scale);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        release();
        logo.value = { data: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
    } catch {
        error.value = 'No se pudo abrir esa imagen. Prueba con un PNG o JPG.';
    }
}
</script>

<template>
    <div>
        <div v-if="logo" class="d-flex align-items-center gap-3"><img :src="logo.data" alt="Tu logo" class="logo" /><button type="button" class="btn btn-sm btn-outline-secondary" @click="logo = null">Quitar logo</button></div>
        <DropZone v-else compact title="Agregar logo (opcional)" @files="load" />
        <p v-if="error" class="small text-danger mb-0" role="alert">{{ error }}</p>
    </div>
</template>

<style scoped>
.logo { max-width: 9rem; max-height: 4rem; }
</style>
