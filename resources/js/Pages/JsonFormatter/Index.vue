<script setup>
import { computed, reactive, ref, shallowRef } from 'vue';
import { copyText } from '@/lib/files';
import { formatJsonText } from '@/lib/formatters';
import { describe, findJsonError, parseTree, sortKeys, stringify, toCsv, toTypeScript } from '@/lib/json';
import CodeWorkbench from '@/Components/CodeWorkbench.vue';
import JsonNode from '@/Components/JsonNode.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const input = ref('{"nombre":"Ada Lovelace","habilidades":["matemáticas","programación"],"activa":true,"contacto":{"ciudad":"Londres","id":9007199254740993}}');
const mode = ref('format');
const options = reactive({ sort: false, delimiter: ';' });
const tree = shallowRef(null);
const query = ref('');
const openTo = ref(2);
const pickedPath = ref('');

const modes = [['format', 'Formatear'], ['tree', 'Árbol'], ['minify', 'Minificar'], ['csv', 'CSV'], ['yaml', 'YAML'], ['ts', 'TypeScript']];

async function process(text, { mode: current, indent }) {
    const clean = text.replace(/^\uFEFF/, '');
    const error = findJsonError(clean);
    if (error) {
        tree.value = null;
        return { output: '', error };
    }
    let node = parseTree(clean);
    if (options.sort) node = sortKeys(node);
    tree.value = node;
    const { keys, depth, duplicates } = describe(node);
    const note = [`${keys} ${keys === 1 ? 'clave' : 'claves'}`, `${depth} ${depth === 1 ? 'nivel' : 'niveles'}`, duplicates.length && `claves repetidas: ${duplicates.slice(0, 3).join(', ')}`].filter(Boolean).join(' · ');
    if (current === 'minify') return { output: stringify(node), extension: 'json', note };
    if (current === 'csv') return { output: toCsv(node, options.delimiter), language: 'csv', extension: 'csv', note };
    if (current === 'ts') return { output: toTypeScript(node), language: 'ts', extension: 'ts', note };
    if (current === 'yaml') {
        const { parseDocument, stringify: toYaml } = await import('yaml');
        // JSON es YAML válido: al leerlo con enteros grandes no se pierden cifras.
        const value = parseDocument(clean, { intAsBigInt: true, uniqueKeys: false }).toJS();
        return { output: toYaml(value, { indent: indent === '\t' ? 2 : indent.length, sortMapEntries: options.sort, lineWidth: 0 }).trimEnd(), language: 'yaml', extension: 'yaml', note };
    }
    return { output: options.sort ? stringify(node, indent) : formatJsonText(clean, indent), extension: 'json', note };
}

const repairError = ref('');
async function repair() {
    repairError.value = '';
    try {
        const { jsonrepair } = await import('jsonrepair');
        input.value = formatJsonText(jsonrepair(input.value));
    } catch {
        repairError.value = 'No pudimos repararlo de forma automática.';
    }
}

async function pick(path) {
    pickedPath.value = (await copyText(path)) ? `Ruta copiada: ${path}` : path;
}
const search = computed(() => query.value.trim().toLowerCase());
</script>

<template>
    <div class="tool-page">
        <CodeWorkbench v-model="input" v-model:mode="mode" input-title="JSON de entrada" output-title="Resultado" placeholder="Pega tu JSON aquí..." accept=".json,.txt,application/json" file-name="json-formateado" language="json" mime="application/json" :modes="modes" :process="process" :watch-options="options" history-key="jsonFormatterHistory">
            <template #options>
                <div class="form-check mb-0">
                    <input id="json-sort" v-model="options.sort" class="form-check-input" type="checkbox" />
                    <label for="json-sort" class="form-check-label small">Ordenar claves</label>
                </div>
                <div v-if="mode === 'csv'" class="d-flex align-items-center gap-2">
                    <label for="json-delimiter" class="small fw-semibold">Separador</label>
                    <select id="json-delimiter" v-model="options.delimiter" class="form-select form-select-sm w-auto">
                        <option value=";">Punto y coma (Excel en español)</option>
                        <option value=",">Coma</option>
                        <option value="&#9;">Tabulador</option>
                    </select>
                </div>
            </template>
            <template #error>
                <button type="button" class="btn btn-sm btn-primary" @click="repair">Intentar reparar</button>
                <span v-if="repairError" class="align-self-center">{{ repairError }}</span>
            </template>
            <template v-if="mode === 'tree' && tree" #output>
                <div class="d-flex flex-wrap gap-2 mb-2">
                    <input v-model="query" type="search" class="form-control form-control-sm w-auto flex-grow-1" placeholder="Buscar clave o valor" aria-label="Buscar en el árbol" />
                    <button type="button" class="btn btn-sm btn-outline-secondary" @click="openTo = 99">Abrir todo</button>
                    <button type="button" class="btn btn-sm btn-outline-secondary" @click="openTo = openTo === 1 ? 0 : 1">Cerrar todo</button>
                </div>
                <div class="tool-output" style="max-height: 560px; min-height: 360px"><ul class="list-unstyled mb-0"><JsonNode :node="tree" :open-to="openTo" :query="search" @pick="pick" /></ul></div>
                <p class="small text-muted mt-2 mb-0" role="status">{{ pickedPath || 'Toca una clave para copiar su ruta.' }}</p>
            </template>
        </CodeWorkbench>
    </div>
</template>
