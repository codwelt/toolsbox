<script setup>
/** Cuadrícula de bloques para escribir: una idea por línea. Se usa en el lienzo Canvas y en la matriz DOFA. */
defineProps({ blocks: { type: Array, required: true }, row: { type: String, default: '8.5rem' } }); // row: alto mínimo de cada una de las 6 filas
const values = defineModel({ type: Object, required: true });
</script>

<template>
    <div class="board" :style="{ '--row': row }">
        <div v-for="block in blocks" :key="block.key" class="block" :style="{ '--area': `${block.box[1] + 1} / ${block.box[0] + 1} / span ${block.box[3]} / span ${block.box[2]}`, '--tone': block.color || 'var(--tb-teal)' }">
            <label :for="`block-${block.key}`">{{ block.title }}</label>
            <p :id="`ask-${block.key}`">{{ block.ask }}</p>
            <textarea :id="`block-${block.key}`" v-model="values[block.key]" rows="4" :aria-describedby="`ask-${block.key}`" placeholder="Una idea por línea"></textarea>
        </div>
    </div>
</template>

<style scoped>
.board { display: grid; gap: 0.75rem; }
.block { display: flex; flex-direction: column; overflow: hidden; background: #fff; border: 1px solid var(--tb-line); border-top: 5px solid var(--tone); border-radius: 0.7rem; }
.block:focus-within { box-shadow: 0 0 0 2px var(--tone); }
.block label { padding: 0.6rem 0.75rem 0; font-weight: 800; color: var(--tone); }
.block p { padding: 0 0.75rem; margin: 0.15rem 0 0; font-size: 0.82rem; color: #4d6268; }
.block textarea { flex: 1; min-height: 7rem; padding: 0.6rem 0.75rem; resize: vertical; background: transparent; border: 0; outline: 0; field-sizing: content; }
@media (min-width: 992px) {
    .board { grid-template-columns: repeat(10, 1fr); grid-auto-rows: minmax(var(--row), auto); }
    .block { grid-area: var(--area); }
}
</style>
