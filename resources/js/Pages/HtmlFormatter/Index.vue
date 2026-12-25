<script setup>
import { ref } from 'vue';
import { beautify, findHtmlError, minifyHtml } from '@/lib/formatters';
import CodeWorkbench from '@/Components/CodeWorkbench.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const input = ref(`<!DOCTYPE html>
<html lang="es">
<head><title>Ejemplo</title></head>
<body><div><h1>Hola mundo</h1><p>Texto sin formatear</p></div></body>
</html>`);
const mode = ref('format');

async function process(text, { mode: current, indent }) {
    // Aunque falte una etiqueta se entrega el resultado: el navegador también lo mostraría.
    const error = findHtmlError(text) || undefined;
    if (current === 'minify') return { output: minifyHtml(text), extension: 'html', error };
    return { output: await beautify('html', text, indent), extension: 'html', error };
}
</script>

<template>
    <div class="tool-page">
        <CodeWorkbench v-model="input" v-model:mode="mode" input-title="HTML de entrada" output-title="Resultado" placeholder="Pega tu HTML aquí..." accept=".html,.htm,.vue,.svg,.txt,text/html" file-name="html-formateado" language="html" mime="text/html" :modes="[['format', 'Formatear'], ['minify', 'Minificar'], ['preview', 'Vista previa']]" :process="process" history-key="htmlFormatterHistory">
            <template v-if="mode === 'preview'" #output>
                <!-- sandbox vacío: el HTML pegado no puede ejecutar scripts ni tocar esta página -->
                <iframe :srcdoc="input" sandbox="" title="Vista previa del HTML" class="w-100 bg-white border rounded" style="height: 460px"></iframe>
                <p class="small text-muted mt-2 mb-0">Se muestra sin ejecutar JavaScript.</p>
            </template>
        </CodeWorkbench>
    </div>
</template>
