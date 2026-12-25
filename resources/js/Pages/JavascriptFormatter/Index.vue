<script setup>
import { reactive, ref } from 'vue';
import { beautify, findJsError } from '@/lib/formatters';
import CodeWorkbench from '@/Components/CodeWorkbench.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const input = ref('function saludar(nombre){const mensaje="Hola "+nombre;console.log(mensaje);return mensaje;}');
const mode = ref('format');
const options = reactive({ mangle: true, dropConsole: false });

function translate(message) {
    if (/unexpected token/i.test(message)) return 'Hay un símbolo inesperado o falta cerrar una llave o un paréntesis';
    if (/unterminated (string|template|regular|comment)/i.test(message)) return 'Hay un texto, comentario o expresión regular sin cerrar';
    if (/already been declared/i.test(message)) return 'Se declara dos veces la misma variable';
    if (/reserved|keyword/i.test(message)) return 'Se usa una palabra reservada como nombre';
    if (/assigning to|assignment/i.test(message)) return 'La asignación no es válida';
    return `Error de sintaxis: ${message}`;
}

async function process(text, { mode: current, indent }) {
    const found = await findJsError(text);
    const error = found ? { message: translate(found.message), line: found.line, column: found.column } : undefined;
    if (error) return { output: '', error };
    if (current === 'minify') {
        const { minify } = await import('terser');
        const isModule = /^\s*(import|export)\b/m.test(text);
        const { code } = await minify(text, { module: isModule, mangle: options.mangle, compress: { drop_console: options.dropConsole } });
        return { output: code, extension: 'min.js' };
    }
    return { output: await beautify('js', text, indent), extension: 'js' };
}
</script>

<template>
    <div class="tool-page">
        <CodeWorkbench v-model="input" v-model:mode="mode" input-title="JavaScript de entrada" output-title="Resultado" placeholder="Pega tu JavaScript aquí..." accept=".js,.mjs,.cjs,.txt,text/javascript" file-name="javascript-formateado" language="js" mime="text/javascript" :modes="[['format', 'Formatear'], ['minify', 'Minificar']]" :process="process" :watch-options="options" history-key="jsFormatterHistory">
            <template v-if="mode === 'minify'" #options>
                <div class="form-check mb-0"><input id="js-mangle" v-model="options.mangle" class="form-check-input" type="checkbox" /><label for="js-mangle" class="form-check-label small">Acortar nombres de variables</label></div>
                <div class="form-check mb-0"><input id="js-console" v-model="options.dropConsole" class="form-check-input" type="checkbox" /><label for="js-console" class="form-check-label small">Quitar console.log</label></div>
            </template>
        </CodeWorkbench>
    </div>
</template>
