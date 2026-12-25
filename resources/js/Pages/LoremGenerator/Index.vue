<script setup>
import { computed, reactive, ref } from 'vue';
import { copyText, downloadText } from '@/lib/files';
import { generateLorem } from '@/lib/lorem';
import { getWords } from '@/lib/textStats';
import Segmented from '@/Components/Segmented.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const modes = {
    paragraphs: { label: 'Párrafos', max: 100, value: 3, presets: [1, 3, 5, 10] },
    sentences: { label: 'Oraciones', max: 500, value: 5, presets: [1, 3, 5, 10] },
    words: { label: 'Palabras', max: 10000, value: 100, presets: [50, 100, 300, 500] },
    characters: { label: 'Caracteres', max: 50000, value: 155, presets: [60, 155, 280, 1000] },
    list: { label: 'Lista', max: 200, value: 5, presets: [3, 5, 8, 12] },
};
const mode = ref('paragraphs');
const counts = reactive(Object.fromEntries(Object.entries(modes).map(([key, item]) => [key, item.value])));
const options = reactive({ language: 'latin', classic: true, size: 'medium', titles: false, format: 'text' });
const seed = ref(1);
const feedback = ref('');

const count = computed(() => Math.min(modes[mode.value].max, Math.max(1, Math.round(Number(counts[mode.value])) || 1)));
const output = computed(() => generateLorem({ ...options, mode: mode.value, count: count.value, seed: Number(seed.value) || 1 }));
const plain = computed(() => (options.format === 'html' ? output.value.replace(/<[^>]+>/g, '') : output.value));
const summary = computed(() => `${getWords(plain.value).length.toLocaleString('es')} palabras · ${plain.value.length.toLocaleString('es')} caracteres`);
const extension = computed(() => ({ text: 'txt', html: 'html', markdown: 'md' })[options.format]);

async function copy() {
    feedback.value = (await copyText(output.value)) ? 'Copiado' : 'No se pudo copiar';
    setTimeout(() => (feedback.value = ''), 2000);
}
</script>

<template>
    <div class="tool-page">
        <div class="container py-4">
            <div class="row g-4">
                <div class="col-lg-5">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-2">¿Qué necesitas?</h2>
                            <Segmented v-model="mode" label="Tipo de texto" wrap :options="Object.entries(modes).map(([key, item]) => [key, item.label])" />

                            <label for="lorem-count" class="form-label fw-semibold mt-3">Cantidad</label>
                            <div class="d-flex flex-wrap gap-2">
                                <input id="lorem-count" v-model.number="counts[mode]" type="number" min="1" :max="modes[mode].max" class="form-control" style="width: 8rem" />
                                <button v-for="preset in modes[mode].presets" :key="preset" type="button" class="btn btn-outline-secondary btn-sm" @click="counts[mode] = preset">{{ preset }}</button>
                            </div>
                            <p class="form-text mb-0">Hasta {{ modes[mode].max.toLocaleString('es') }}.</p>

                            <template v-if="mode === 'paragraphs'">
                                <p class="form-label fw-semibold mt-3">Largo de los párrafos</p>
                                <Segmented v-model="options.size" label="Largo de los párrafos" :options="[['short', 'Corto'], ['medium', 'Medio'], ['long', 'Largo']]" />
                            </template>

                            <p class="form-label fw-semibold mt-3">Idioma</p>
                            <Segmented v-model="options.language" label="Idioma" :options="[['latin', 'Lorem ipsum'], ['spanish', 'Español']]" />

                            <p class="form-label fw-semibold mt-3">Formato</p>
                            <Segmented v-model="options.format" label="Formato" :options="[['text', 'Texto'], ['html', 'HTML'], ['markdown', 'Markdown']]" />

                            <div v-if="options.language === 'latin' && mode !== 'list'" class="form-check mt-3 mb-0">
                                <input id="lorem-classic" v-model="options.classic" class="form-check-input" type="checkbox" />
                                <label for="lorem-classic" class="form-check-label">Empezar con «Lorem ipsum dolor sit amet…»</label>
                            </div>
                            <div v-if="mode === 'paragraphs'" class="form-check mt-2 mb-0">
                                <input id="lorem-titles" v-model="options.titles" class="form-check-input" type="checkbox" />
                                <label for="lorem-titles" class="form-check-label">Añadir un título a cada párrafo</label>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-lg-7">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-3 p-md-4">
                            <div class="d-flex flex-wrap justify-content-between gap-2 mb-3">
                                <h2 class="h6 fw-bold mb-0">Resultado</h2>
                                <span class="small text-muted">{{ summary }}</span>
                            </div>
                            <div class="tool-output" tabindex="0" role="region" aria-label="Texto generado">{{ output }}</div>
                            <div class="d-flex flex-wrap gap-2 mt-3">
                                <button type="button" class="btn btn-primary" @click="copy">Copiar</button>
                                <button type="button" class="btn btn-outline-primary" @click="seed = (Number(seed) || 1) + 1">Generar otro</button>
                                <button type="button" class="btn btn-outline-primary" @click="downloadText(output, `texto-de-relleno.${extension}`)">Descargar</button>
                                <span class="small text-success align-self-center" role="status">{{ feedback }}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
