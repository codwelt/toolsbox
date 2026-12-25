<script setup>
import { computed, ref } from 'vue';
import ToolIcon from '@/Components/ToolIcon.vue';
import { createZip, downloadBlob, formatBytes } from '@/lib/files';

const props = defineProps({
    results: { type: Array, required: true },
    zipName: { type: String, default: 'imagenes.zip' },
    savings: { type: Boolean, default: false },
});

const isZipping = ref(false);
const totals = computed(() => {
    const before = props.results.reduce((sum, item) => sum + (item.originalSize || 0), 0);
    const after = props.results.reduce((sum, item) => sum + item.blob.size, 0);
    return { before, after, percent: before ? Math.round((1 - after / before) * 100) : 0 };
});

function change(item) {
    const percent = Math.round((1 - item.blob.size / item.originalSize) * 100);
    return percent > 0 ? `${percent} % menos` : percent < 0 ? `${-percent} % más` : 'mismo peso';
}

async function downloadAll() {
    isZipping.value = true;
    try {
        downloadBlob(await createZip(props.results), props.zipName);
    } finally {
        isZipping.value = false;
    }
}
</script>

<template>
    <div v-if="results.length" class="arrive" aria-live="polite">
        <div v-if="savings && totals.percent > 0" class="result-hero">
            <p class="result-hero-label">Ahora {{ results.length > 1 ? 'pesan' : 'pesa' }}</p>
            <p class="result-hero-value">{{ totals.percent }} % menos</p>
            <p class="result-hero-note">Pasaste de {{ formatBytes(totals.before) }} a <strong>{{ formatBytes(totals.after) }}</strong>.</p>
        </div>
        <p v-else class="ready"><span class="spark"><ToolIcon name="check2-circle" /><span class="burst" aria-hidden="true"></span></span>{{ results.length === 1 ? 'Tu imagen está lista' : `Tus ${results.length} imágenes están listas` }}</p>
        <button v-if="results.length > 1" type="button" class="btn btn-primary btn-main mb-2" :disabled="isZipping" @click="downloadAll">
            <ToolIcon name="download" />{{ isZipping ? 'Creando ZIP...' : 'Descargar todas (ZIP)' }}
        </button>
        <button v-else type="button" class="btn btn-primary btn-main mb-2" @click="downloadBlob(results[0].blob, results[0].name)"><ToolIcon name="download" />Descargar imagen</button>
        <ul class="file-list list-unstyled mb-0">
            <li v-for="item in results" :key="item.id">
                <a :href="item.preview" target="_blank" rel="noopener" :aria-label="`Ver ${item.name}`"><img :src="item.preview" alt="" width="44" height="44" /></a>
                <span class="file-list-text">
                    <span class="d-block text-truncate small fw-semibold">{{ item.name }}</span>
                    <span class="small text-muted">
                        <template v-if="item.width">{{ item.width }} × {{ item.height }} px · </template><template v-if="item.originalSize">{{ formatBytes(item.originalSize) }} → </template>{{ formatBytes(item.blob.size) }}<template v-if="item.originalSize"> ({{ change(item) }})</template>
                        <template v-if="item.note"> · {{ item.note }}</template>
                    </span>
                </span>
                <button v-if="results.length > 1" type="button" class="btn btn-sm btn-outline-primary" :aria-label="`Descargar ${item.name}`" @click="downloadBlob(item.blob, item.name)">Descargar</button>
            </li>
        </ul>
    </div>
</template>

<style scoped>
.ready { display: flex; align-items: center; gap: 0.6rem; margin-bottom: 0.75rem; font-size: 1.15rem; font-weight: 800; color: #0b4a35; }
.spark { position: relative; display: grid; place-items: center; }
</style>
