<script setup>
import { computed } from 'vue';
import { accentInks, cleanDocument } from '@/lib/document';

const props = defineProps({ document: { type: Object, required: true } });
const doc = computed(() => cleanDocument(props.document));
const inks = computed(() => accentInks(doc.value.accent));
const total = (columns) => columns.reduce((sum, column) => sum + column.width, 0);
</script>

<template>
    <div class="sheet" :style="{ '--accent': doc.accent, '--accent-text': inks.text, '--accent-on': inks.on }">
        <div class="sheet-header">
            <div>
                <img v-if="doc.logo" :src="doc.logo.data" alt="Logo" class="sheet-logo" />
                <p class="sheet-name">{{ doc.business.name }}</p>
                <p v-for="(line, index) in doc.business.lines" :key="index" class="sheet-muted">{{ line }}</p>
            </div>
            <div class="text-end">
                <p class="sheet-title">{{ doc.title }}</p>
                <p v-if="doc.number" class="fw-bold">{{ doc.numberLabel || 'N.º' }} {{ doc.number }}</p>
                <p v-for="[label, value] in doc.meta" :key="label" class="sheet-muted">{{ label }}: {{ value }}</p>
            </div>
        </div>
        <template v-for="(block, index) in doc.blocks" :key="index">
            <div v-if="block.type === 'columns'" class="sheet-columns">
                <div v-for="item in block.items" :key="item.title">
                    <p class="sheet-label">{{ item.title }}</p>
                    <p v-for="(line, position) in item.lines" :key="position" :class="{ 'fw-bold': position === 0 }">{{ line }}</p>
                </div>
            </div>
            <div v-else-if="block.type === 'text'">
                <p v-if="block.title" class="sheet-label">{{ block.title }}</p>
                <p class="sheet-text" :class="{ 'fw-bold': block.bold }" :style="{ textAlign: block.align, fontSize: `${(block.size || 10) / 10}em` }">{{ block.text }}</p>
            </div>
            <table v-else-if="block.type === 'table'" :class="{ wide: block.columns.length > 2 }">
                <thead><tr><th v-for="column in block.columns" :key="column.label" scope="col" :style="{ width: `${(column.width / total(block.columns)) * 100}%`, textAlign: column.align }">{{ column.label }}</th></tr></thead>
                <tbody><tr v-for="(row, position) in block.rows" :key="position"><td v-for="(value, cell) in row" :key="cell" :class="{ amount: block.columns[cell].align === 'right' }" :style="{ textAlign: block.columns[cell].align }">{{ value }}</td></tr></tbody>
            </table>
            <dl v-else-if="block.type === 'totals'" class="sheet-totals">
                <div v-for="[label, value, strong] in block.rows" :key="label" :class="{ strong }"><dt>{{ label }}</dt><dd>{{ value }}</dd></div>
            </dl>
            <div v-else-if="block.type === 'photos'">
                <p v-if="block.title" class="sheet-label">{{ block.title }}</p>
                <div class="sheet-photos"><figure v-for="(item, position) in block.items" :key="position"><img :src="item.data" :alt="item.caption || `Foto ${position + 1}`" loading="lazy" /><figcaption class="sheet-muted">{{ item.caption }}</figcaption></figure></div>
            </div>
            <div v-else class="sheet-columns sheet-signatures">
                <div v-for="(item, position) in block.items" :key="position"><p class="fw-bold">{{ item.name }}</p><p v-for="(line, row) in item.lines" :key="row" class="sheet-muted">{{ line }}</p></div>
            </div>
        </template>
    </div>
</template>

<style scoped>
.sheet-photos { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6em; margin-bottom: 1em; }
.sheet-photos figure { margin: 0; }
.sheet-photos img { max-width: 100%; max-height: 14em; }
.sheet { padding: 1.5rem; font-family: Arial, Helvetica, sans-serif; font-size: 0.8rem; line-height: 1.4; color: #14282d; background: #fff; border: 1px solid var(--tb-line); border-radius: 0.4rem; overflow-wrap: anywhere; }
.sheet p { margin: 0; }
.sheet-header { display: grid; grid-template-columns: 1.3fr 1fr; gap: 1rem; padding-bottom: 0.8rem; margin-bottom: 1rem; border-bottom: 2px solid var(--accent); }
.sheet-logo { display: block; max-width: 9rem; max-height: 4rem; margin-bottom: 0.5rem; }
.sheet-name { font-size: 1.15em; font-weight: 700; }
.sheet-title { font-size: 1.4em; font-weight: 700; line-height: 1.15; color: var(--accent-text); }
.sheet-muted { color: #4d6268; font-size: 0.92em; }
.sheet-label { font-size: 0.82em; font-weight: 700; color: var(--accent-text); }
.sheet-columns { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 1rem; margin-bottom: 1rem; }
.sheet-text { margin-bottom: 0.9rem !important; white-space: pre-line; }
.sheet table { width: 100%; margin-bottom: 1rem; table-layout: fixed; }
.sheet th { padding: 0.35rem 0.4rem; color: var(--accent-on); background: var(--accent); }
.sheet td { padding: 0.35rem 0.4rem; vertical-align: top; white-space: pre-line; border-bottom: 1px solid var(--tb-line); }
@media (max-width: 575.98px) { .sheet .wide .amount { white-space: nowrap; } }
.sheet-totals { width: 60%; min-width: 12rem; margin: 0 0 1rem auto; }
.sheet-totals > div { display: flex; justify-content: space-between; gap: 1rem; padding: 0.1rem 0; }
.sheet-totals dt { font-weight: 400; overflow-wrap: break-word; }
.sheet-totals dd { margin: 0; text-align: right; }
.sheet-totals .strong { margin-top: 0.2rem; padding-top: 0.3rem; font-size: 1.2em; border-top: 1px solid var(--accent); }
.sheet-totals .strong > * { font-weight: 700; }
.sheet-signatures { margin-top: 3rem; }
.sheet-signatures > div { max-width: 16rem; padding-top: 0.3rem; border-top: 1px solid #14282d; }
@media (max-width: 575.98px) {
    .sheet { padding: 1rem; font-size: 0.72rem; }
    .sheet table.wide { table-layout: auto; overflow-wrap: break-word; }
    .sheet th, .sheet td { padding: 0.35rem 0.25rem; }
}
</style>
