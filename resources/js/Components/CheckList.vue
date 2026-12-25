<script setup>
import { useId } from 'vue';

/** Casillas para elegir varias opciones: options = { clave: texto }. */
defineProps({ label: { type: String, required: true }, options: { type: Object, required: true } });
const model = defineModel({ type: Array, required: true });
const id = useId();
</script>

<template>
    <fieldset>
        <legend class="small fw-semibold mb-2">{{ label }}</legend>
        <div v-for="(text, key) in options" :key="key" class="form-check"><input :id="`${id}-${key}`" v-model="model" type="checkbox" class="form-check-input" :value="key" /><label :for="`${id}-${key}`" class="form-check-label small">{{ text }}</label></div>
    </fieldset>
</template>
