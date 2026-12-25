<script setup>
import { computed } from 'vue';
import { mergeKnown } from '@/lib/saved';

/**
 * Guarda el estado completo en un solo campo oculto, para que «Compartir» funcione con listas de filas.
 * El formulario va aparte, dentro de un elemento con data-share-skip.
 */
const props = defineProps({ state: { type: Object, required: true }, omit: { type: Array, default: () => [] } });
const visible = (source) => Object.fromEntries(Object.entries(source).filter(([key]) => !props.omit.includes(key)));
const json = computed(() => JSON.stringify(visible(props.state)));

function restore(event) {
    try {
        mergeKnown(props.state, visible(JSON.parse(event.target.value)));
    } catch {
        // Enlace dañado: se conservan los valores actuales.
    }
}
</script>

<template>
    <textarea class="d-none" aria-hidden="true" tabindex="-1" data-share-key="estado" :value="json" @input="restore"></textarea>
</template>
