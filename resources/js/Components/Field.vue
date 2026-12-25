<script setup>
import { useId } from 'vue';

/** Etiqueta unida a su campo: <Field label="…" v-slot="{ id }"><input :id="id" /></Field> */
defineProps({ label: { type: String, required: true }, help: { type: String, default: '' } });
const id = useId();
</script>

<template>
    <div>
        <label :for="id" class="form-label small fw-semibold mb-1">{{ label }}</label>
        <slot :id="id" />
        <p v-if="help" class="small text-muted mt-1 mb-0">{{ help }}</p>
    </div>
</template>
