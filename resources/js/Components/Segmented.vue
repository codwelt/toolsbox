<script setup>
import { useId } from 'vue';

/** Grupo de opciones con radios reales: funciona con teclado y se guarda en los enlaces compartidos. */
defineProps({
    label: { type: String, required: true },
    options: { type: Array, required: true }, // [[valor, texto], …]
    wrap: { type: Boolean, default: false },
});
const model = defineModel({ type: [String, Number], required: true });
const id = useId();
const slug = (text) => text.normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase();
</script>

<template>
    <div role="radiogroup" :aria-label="label" :class="wrap ? 'd-flex flex-wrap gap-2' : 'btn-group w-100'">
        <template v-for="[value, text] in options" :key="value">
            <input
                :id="`${id}-${value}`"
                type="radio"
                class="btn-check"
                :name="id"
                :data-share-key="`radio:${slug(label)}:${value}`"
                :value="value"
                :checked="model === value"
                @change="$event.target.checked && (model = value)"
            />
            <label class="btn btn-sm btn-outline-primary" :for="`${id}-${value}`">{{ text }}</label>
        </template>
    </div>
</template>

<style scoped>
.btn { display: inline-flex; align-items: center; justify-content: center; }
</style>
