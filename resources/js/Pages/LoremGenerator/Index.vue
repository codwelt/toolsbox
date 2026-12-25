<script setup>
import { computed, reactive, ref } from 'vue';
import { copyText, downloadText } from '@/lib/files';
import { generateLorem } from '@/lib/lorem';
import { getWords } from '@/lib/textStats';
import Segmented from '@/Components/Segmented.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import Panel from '@/Components/Panel.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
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

const used = ref(false);
</script>

<template>
    <ToolGrid layout="preview" :steps="[['Elige qué necesitas', true], ['Copia el texto', used]]" :ready="used">
        <Panel :step="1" title="¿Qué necesitas?" hint="El texto cambia al instante.">
            <Segmented v-model="mode" label="Tipo de texto" wrap :options="Object.entries(modes).map(([key, item]) => [key, item.label])" />
            <label for="lorem-count" class="form-label fw-semibold mt-3">Cantidad</label>
            <div class="d-flex flex-wrap gap-2">
                <input id="lorem-count" v-model.number="counts[mode]" type="number" min="1" :max="modes[mode].max" class="form-control" style="width: 7rem" />
                <button v-for="preset in modes[mode].presets" :key="preset" type="button" class="btn" :class="count === preset ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="count === preset" @click="counts[mode] = preset">{{ preset }}</button>
            </div>
            <p class="form-text mb-0">Hasta {{ modes[mode].max.toLocaleString('es') }}.</p>
            <p class="form-label fw-semibold mt-3">Idioma</p>
            <Segmented v-model="options.language" label="Idioma" :options="[['latin', 'Lorem ipsum'], ['spanish', 'Español']]" />
            <MoreOptions label="Formato y detalles" hint="HTML, Markdown, títulos y largo">
                <p class="form-label fw-semibold">Formato</p>
                <Segmented v-model="options.format" label="Formato" :options="[['text', 'Texto'], ['html', 'HTML'], ['markdown', 'Markdown']]" />
                <template v-if="mode === 'paragraphs'">
                                                <p class="form-label fw-semibold mt-3">Largo de los párrafos</p>
                                                <Segmented v-model="options.size" label="Largo de los párrafos" :options="[['short', 'Corto'], ['medium', 'Medio'], ['long', 'Largo']]" />
                                            </template>
                <div v-if="options.language === 'latin' && mode !== 'list'" class="form-check mt-3 mb-0">
                                                <input id="lorem-classic" v-model="options.classic" class="form-check-input" type="checkbox" />
                                                <label for="lorem-classic" class="form-check-label">Empezar con «Lorem ipsum dolor sit amet…»</label>
                                            </div>
                                            <div v-if="mode === 'paragraphs'" class="form-check mt-2 mb-0">
                                                <input id="lorem-titles" v-model="options.titles" class="form-check-input" type="checkbox" />
                                                <label for="lorem-titles" class="form-check-label">Añadir un título a cada párrafo</label>
                                            </div>
            </MoreOptions>
        </Panel>
        <template #result>
            <Panel :step="2" result title="Copia el texto" :hint="summary">
                <div class="tool-output" style="max-height: 24rem" tabindex="0" role="region" aria-label="Texto generado">{{ output }}</div>
                <button type="button" class="btn btn-primary btn-main mt-3" @click="copy(), (used = true)">{{ feedback || 'Copiar' }}</button>
                <div class="d-flex gap-2 mt-2">
                    <button type="button" class="btn btn-outline-primary flex-fill" @click="seed = (Number(seed) || 1) + 1">Generar otro</button>
                    <button type="button" class="btn btn-outline-primary flex-fill" @click="downloadText(output, `texto-de-relleno.${extension}`), (used = true)">Descargar</button>
                </div>
            </Panel>
        </template>
    </ToolGrid>
</template>
