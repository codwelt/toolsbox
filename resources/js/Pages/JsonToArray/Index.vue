<script setup>
import { reactive, ref } from 'vue';
import { findJsonError, parseTree, stringify, toCsv, toLiteral, toTable } from '@/lib/json';
import CodeWorkbench from '@/Components/CodeWorkbench.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const input = ref('[{"id":1,"nombre":"Ada Lovelace","activa":true},{"id":2,"nombre":"Alan Turing","activa":false}]');
const mode = ref('php');
const options = reactive({ shape: 'same', delimiter: ';', variable: 'datos' });
const table = ref(null);

/** Transforma el objeto principal; las listas quedan igual. */
function reshape(node) {
    if (node.type !== 'object' || options.shape === 'same') return node;
    if (options.shape === 'values') return { type: 'array', children: node.children.map(({ node: child }) => ({ node: child })) };
    if (options.shape === 'keys') return { type: 'array', children: node.children.map(({ key }) => ({ node: { type: 'string', raw: JSON.stringify(key) } })) };
    return { type: 'array', children: node.children.map(({ key, node: child }) => ({ node: { type: 'array', children: [{ node: { type: 'string', raw: JSON.stringify(key) } }, { node: child }] } })) };
}

function process(text, { mode: current, indent }) {
    const clean = text.replace(/^\uFEFF/, '');
    const error = findJsonError(clean);
    table.value = null;
    if (error) return { output: '', error };
    const node = reshape(parseTree(clean));
    const total = node.children?.length ?? 1;
    const note = `${total} ${total === 1 ? 'elemento' : 'elementos'}`;
    const name = options.variable.replace(/[^\p{L}\w]/gu, '') || 'datos';
    if (current === 'php') return { output: `<?php\n\n$${name} = ${toLiteral(node, 'php', indent)};`, language: 'php', extension: 'php', note };
    if (current === 'js') return { output: `const ${name} = ${toLiteral(node, 'js', indent)};`, language: 'js', extension: 'js', note };
    if (current === 'python') return { output: `${name} = ${toLiteral(node, 'python', indent)}`, language: 'python', extension: 'py', note };
    if (current === 'json') return { output: stringify(node.type === 'array' ? node : { type: 'array', children: [{ node }] }, indent), language: 'json', extension: 'json', note };
    table.value = toTable(node);
    return { output: toCsv(node, options.delimiter), language: 'csv', extension: 'csv', note };
}
</script>

<template>
    <div class="tool-page">
        <CodeWorkbench v-model="input" v-model:mode="mode" action="Convertir y validar" input-title="JSON de entrada" output-title="Array" placeholder="Pega tu JSON aquí..." accept=".json,.txt,application/json" file-name="array" :modes="[['php', 'PHP'], ['js', 'JavaScript'], ['python', 'Python'], ['json', 'Array JSON'], ['table', 'Tabla y CSV']]" :has-indent="mode !== 'table'" :process="process" :watch-options="options" history-key="jsonToArrayHistory">
            <template #options>
                <div class="d-flex align-items-center gap-2">
                    <label for="array-shape" class="small fw-semibold">Si es un objeto</label>
                    <select id="array-shape" v-model="options.shape" class="form-select form-select-sm w-auto">
                        <option value="same">Conservar claves</option>
                        <option value="entries">Pares [clave, valor]</option>
                        <option value="values">Solo valores</option>
                        <option value="keys">Solo claves</option>
                    </select>
                </div>
                <div v-if="['php', 'js', 'python'].includes(mode)" class="d-flex align-items-center gap-2">
                    <label for="array-variable" class="small fw-semibold">Variable</label>
                    <input id="array-variable" v-model="options.variable" type="text" class="form-control form-control-sm" style="width: 7rem" />
                </div>
                <div v-if="mode === 'table'" class="d-flex align-items-center gap-2">
                    <label for="array-delimiter" class="small fw-semibold">Separador</label>
                    <select id="array-delimiter" v-model="options.delimiter" class="form-select form-select-sm w-auto">
                        <option value=";">Punto y coma (Excel en español)</option>
                        <option value=",">Coma</option>
                        <option value="&#9;">Tabulador</option>
                    </select>
                </div>
            </template>
            <template v-if="mode === 'table' && table" #output>
                <div class="table-responsive border rounded" style="max-height: 560px" tabindex="0">
                    <table class="table table-sm table-striped small mb-0">
                        <thead class="sticky-top"><tr><th v-for="column in table.columns" :key="column" scope="col">{{ column }}</th></tr></thead>
                        <tbody><tr v-for="(row, index) in table.rows.slice(0, 200)" :key="index"><td v-for="(cell, position) in row" :key="position">{{ cell }}</td></tr></tbody>
                    </table>
                </div>
                <p v-if="table.rows.length > 200" class="small text-muted mt-2 mb-0">Se muestran 200 de {{ table.rows.length }} filas; la descarga las incluye todas.</p>
            </template>
        </CodeWorkbench>
    </div>
</template>
