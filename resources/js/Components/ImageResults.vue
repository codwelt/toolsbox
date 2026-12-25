<script setup>
import { computed, ref } from 'vue';
import { createZip, downloadBlob, formatBytes } from '@/lib/files';

const props = defineProps({
    results: { type: Array, required: true },
    zipName: { type: String, default: 'imagenes.zip' },
    savings: { type: Boolean, default: false },
});

const isZipping = ref(false);
const totals = computed(() => {
    const before = props.results.reduce((sum, item) => sum + item.originalSize, 0);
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
    <div v-if="results.length" aria-live="polite">
        <div class="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-2">
            <h3 class="h6 fw-bold mb-0">Resultado</h3>
            <button v-if="results.length > 1" type="button" class="btn btn-sm btn-primary" :disabled="isZipping" @click="downloadAll">
                {{ isZipping ? 'Creando ZIP...' : 'Descargar todas (ZIP)' }}
            </button>
        </div>
        <p v-if="savings && totals.percent > 0" class="mb-2">
            Pasaste de {{ formatBytes(totals.before) }} a <strong>{{ formatBytes(totals.after) }}</strong>: {{ totals.percent }} % menos.
        </p>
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
                <button type="button" class="btn btn-sm btn-outline-primary" :aria-label="`Descargar ${item.name}`" @click="downloadBlob(item.blob, item.name)">Descargar</button>
            </li>
        </ul>
    </div>
</template>
