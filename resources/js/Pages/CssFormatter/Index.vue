<script setup>
import { ref } from 'vue';
import { beautify, findCssErrors, minifyCss } from '@/lib/formatters';
import CodeWorkbench from '@/Components/CodeWorkbench.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const input = ref('body{margin:0;padding:0;background:#f8fafc;}h1{color:#1e3a8a;font-weight:bold;}@media (max-width:600px){h1{font-size:1.4rem}}');
const mode = ref('format');

function firstError(css) {
    const [first] = findCssErrors(css);
    if (!first) return undefined;
    const [, message, line, column] = first.match(/^([\s\S]*) \(línea (\d+), columna (\d+)\)\.$/);
    return { message, line: Number(line), column: Number(column) };
}

async function process(text, { mode: current, indent }) {
    const error = firstError(text);
    if (current === 'minify') {
        if (error) return { output: '', error };
        return { output: minifyCss(text), extension: 'css' };
    }
    const output = await beautify('css', text, indent);
    const rules = (output.match(/\{/g) || []).length;
    return { output, extension: 'css', error, note: `${rules} ${rules === 1 ? 'bloque' : 'bloques'}` };
}
</script>

<template>
    <div class="tool-page">
        <CodeWorkbench v-model="input" v-model:mode="mode" input-title="CSS de entrada" output-title="Resultado" placeholder="Pega tu CSS, SCSS o LESS aquí..." accept=".css,.scss,.less,.txt,text/css" file-name="css-formateado" language="css" mime="text/css" :modes="[['format', 'Formatear'], ['minify', 'Minificar']]" :process="process" history-key="cssFormatterHistory" />
    </div>
</template>
