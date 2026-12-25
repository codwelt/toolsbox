<script setup>
import { ref, watch } from 'vue';
import { downloadBlob, downloadText } from '@/lib/files';
import { plainQr, svgToPng } from '@/lib/print';

const props = defineProps({ content: { type: String, required: true }, fileName: { type: String, required: true }, label: { type: String, default: 'Código QR del enlace' } });
const emit = defineEmits(['downloaded']);
const svg = ref('');
let request = 0;
watch(() => props.content, async (content) => {
    const current = ++request;
    const result = content ? await plainQr(content).catch(() => '') : '';
    if (current === request) svg.value = result;
}, { immediate: true });

async function download(kind) {
    emit('downloaded');
    if (kind === 'svg') downloadText(svg.value, `${props.fileName}.svg`, 'image/svg+xml');
    else downloadBlob(await svgToPng(svg.value, 1200, 1200), `${props.fileName}.png`);
}
</script>

<template>
    <div class="text-center">
        <template v-if="svg">
            <div class="qr" role="img" :aria-label="label" v-html="svg"></div>
            <div class="d-flex justify-content-center gap-2 mt-2"><button type="button" class="btn btn-sm btn-outline-primary" @click="download('png')">QR en PNG</button><button type="button" class="btn btn-sm btn-outline-primary" @click="download('svg')">QR en SVG</button></div>
        </template>
        <p v-else-if="content" class="small text-muted mb-0">El contenido es demasiado largo para un código QR.</p>
    </div>
</template>

<style scoped>
.qr { width: 11rem; min-height: 11rem; margin: 0 auto; }
.qr :deep(svg) { display: block; width: 100%; height: auto; }
</style>
