<script setup>
import { reactive, ref } from 'vue';
import { htmlLinks, htmlToMarkdown, htmlToText } from '@/lib/htmlText';
import CodeWorkbench from '@/Components/CodeWorkbench.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const input = ref(`<section>
    <h1>Hola mundo</h1>
    <p>Un <strong>ejemplo</strong> con <a href="https://toolsbox.codwelt.com">un enlace</a>,<br>saltos de línea y listas.</p>
    <ul>
        <li>Primer punto</li>
        <li>Segundo punto</li>
    </ul>
</section>`);
const mode = ref('text');
const options = reactive({ keepLines: true, bullets: true, links: false, images: false });

async function process(text, { mode: current }) {
    const output = current === 'markdown' ? await htmlToMarkdown(text) : current === 'links' ? htmlLinks(text) : htmlToText(text, options);
    const words = (output.match(/[\p{L}\p{N}]+/gu) || []).length;
    const total = output ? output.split('\n').length : 0;
    if (!output) return { output, error: { message: current === 'links' ? 'No encontramos enlaces en este HTML' : 'El HTML no contiene texto visible' } };
    return { output, extension: current === 'markdown' ? 'md' : 'txt', note: current === 'links' ? `${total} ${total === 1 ? 'enlace' : 'enlaces'}` : `${words} palabras · ${output.length} caracteres` };
}
</script>

<template>
    <div class="tool-page">
        <CodeWorkbench v-model="input" v-model:mode="mode" action="Convertir a texto" input-title="HTML de entrada" output-title="Resultado" placeholder="Pega tu HTML aquí..." accept=".html,.htm,.txt,.eml,text/html" file-name="texto" :has-indent="false" :modes="[['text', 'Texto'], ['markdown', 'Markdown'], ['links', 'Solo enlaces']]" :process="process" :watch-options="options">
            <template v-if="mode === 'text'" #options>
                <div v-for="[key, label] in [['keepLines', 'Saltos de línea'], ['bullets', 'Viñetas'], ['links', 'Incluir enlaces'], ['images', 'Texto de imágenes']]" :key="key" class="form-check mb-0">
                    <input :id="`text-${key}`" v-model="options[key]" class="form-check-input" type="checkbox" />
                    <label :for="`text-${key}`" class="form-check-label small">{{ label }}</label>
                </div>
            </template>
        </CodeWorkbench>
    </div>
</template>
