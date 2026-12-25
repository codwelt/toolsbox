<script setup>
import { computed, ref, watch } from 'vue';
import { childPath } from '@/lib/json';

defineOptions({ name: 'JsonNode' });
const props = defineProps({
    node: { type: Object, required: true },
    label: { type: String, default: '' },
    path: { type: String, default: '$' },
    depth: { type: Number, default: 0 },
    openTo: { type: Number, default: 2 },
    query: { type: String, default: '' },
});
defineEmits(['pick']);

const LIMIT = 200;
const isOpen = ref(props.depth < props.openTo);
const visible = ref(LIMIT);
watch(() => props.openTo, (value) => (isOpen.value = props.depth < value));

const hits = (text) => Boolean(props.query) && String(text).toLowerCase().includes(props.query);
const contains = (node) => node.children?.some((child) => hits(child.key ?? '') || (child.node.children ? contains(child.node) : hits(child.node.raw)));
const isMatch = computed(() => hits(props.label) || (!props.node.children && hits(props.node.raw)));
watch(() => props.query, () => props.query && contains(props.node) && (isOpen.value = true), { immediate: true });
const count = computed(() => props.node.children?.length ?? 0);
const summary = computed(() => (props.node.type === 'array' ? `[${count.value}]` : `{${count.value}}`));
</script>

<template>
    <li>
        <div class="json-row" :class="{ match: isMatch }">
            <button v-if="node.children" type="button" class="json-toggle" :aria-expanded="isOpen" :aria-label="`${isOpen ? 'Cerrar' : 'Abrir'} ${label || 'raíz'}`" @click="isOpen = !isOpen">{{ isOpen ? '−' : '+' }}</button>
            <span v-else class="json-space"></span>
            <button type="button" class="json-label" :title="`Copiar ruta ${path}`" @click="$emit('pick', path)">
                <span v-if="label" class="json-key">{{ label }}: </span><span v-if="node.children" class="text-muted">{{ summary }}</span><span v-else :class="`json-${node.type}`">{{ node.raw }}</span>
            </button>
        </div>
        <ul v-if="node.children && isOpen">
            <JsonNode
                v-for="(child, index) in node.children.slice(0, visible)"
                :key="index"
                :node="child.node"
                :label="child.key ?? String(index)"
                :path="childPath(path, node.type, child.key ?? index)"
                :depth="depth + 1"
                :open-to="openTo"
                :query="query"
                @pick="$emit('pick', $event)"
            />
            <li v-if="count > visible"><button type="button" class="btn btn-link btn-sm" @click="visible += 500">Ver más ({{ count - visible }})</button></li>
        </ul>
    </li>
</template>

<style scoped>
ul {
    margin: 0 0 0 0.7rem;
    padding: 0 0 0 0.8rem;
    list-style: none;
    border-left: 1px solid var(--tb-line);
}

li {
    list-style: none;
}

.json-row {
    display: flex;
    align-items: flex-start;
    font: 14px/24px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.json-row.match {
    background: rgba(251, 191, 36, 0.35);
}

.json-toggle,
.json-space {
    flex: none;
    width: 24px;
    height: 24px;
    padding: 0;
    color: var(--bs-primary);
    background: none;
    border: 0;
}

.json-label {
    padding: 0;
    text-align: left;
    overflow-wrap: anywhere;
    background: none;
    border: 0;
}

.json-label:hover {
    text-decoration: underline;
}

.json-key {
    color: #0b4f5c;
    font-weight: 600;
}

.json-string {
    color: #9a3412;
}

.json-number {
    color: #6d28d9;
}

.json-boolean,
.json-null {
    color: #be123c;
}
</style>
