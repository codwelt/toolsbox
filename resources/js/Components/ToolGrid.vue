<script setup>
import { router } from '@inertiajs/vue3';
import { computed, nextTick, provide, ref, watch } from 'vue';
import NextSteps from '@/Components/NextSteps.vue';
import ToolGuide from '@/Components/ToolGuide.vue';

/**
 * Área de trabajo común: barra de pasos, columna para llenar y columna de resultado.
 * steps = [[texto, hecho], …]; con «wizard» solo se abre un paso a la vez.
 */
const props = defineProps({
    wide: { type: Boolean, default: false },
    layout: { type: String, default: '' }, // 'half', 'preview' (resultado grande) o 'single'
    steps: { type: Array, default: () => [] },
    wizard: { type: Boolean, default: false },
    sample: { type: Boolean, default: false },
    ready: { type: Boolean, default: false }, // ya hay un resultado útil: se sugiere qué hacer después
    onExample: { type: Function, default: null },
    exampleLabel: { type: String, default: undefined },
});

const columns = computed(() => ({ half: ['col-lg-6', 'col-lg-6'], preview: ['col-lg-5', 'col-lg-7'], single: ['col-12', 'col-12'] })[props.layout || (props.wide ? 'half' : '')] || ['col-lg-7', 'col-lg-5']);
const root = ref(null);
const open = ref(1);
const showAll = ref(false);
const dirty = ref(false);
const loading = ref(false);

async function go(step) {
    open.value = step;
    await nextTick();
    const panel = root.value?.querySelector(`#paso-${step}`);
    if (!panel) return;
    panel.scrollIntoView({ block: 'start' });
    panel.querySelector('.panel-title')?.focus({ preventScroll: true });
}

async function runExample() {
    loading.value = true;
    try {
        await props.onExample();
        dirty.value = true;
    } finally {
        loading.value = false;
    }
}
/** Mientras se ve el ejemplo, tocar un campo lo selecciona entero: al escribir o pegar se reemplaza. */
function selectSample(event) {
    if (!props.sample || dirty.value || !event.target.matches('textarea:not([readonly]), input[type=text], input[type=url], input[type=number], input[type=tel], input[type=email]')) return;
    const field = event.target;
    setTimeout(() => document.activeElement === field && field.select());
}
/** Vuelve a abrir la herramienta sin los datos escritos. */
const reset = () => router.visit(window.location.pathname, { preserveState: false, preserveScroll: true, replace: true });

// En el celular el resultado queda más abajo: se muestra solo, salvo que la persona siga escribiendo.
watch(() => props.ready, async (ready) => {
    if (!ready || window.innerWidth >= 992 || document.activeElement?.matches('input:not([type=file], [type=radio], [type=checkbox]), textarea, select')) return;
    await nextTick();
    root.value?.querySelector('.panel-result')?.scrollIntoView({ block: 'start' });
});

provide('guide', {
    steps: computed(() => props.steps),
    wizard: computed(() => props.wizard && !showAll.value),
    open,
    go,
});
</script>

<template>
    <div ref="root" class="tool-page" @input="dirty = true" @change="dirty = true" @focusin="selectSample">
        <div class="container py-3 py-lg-4">
            <ToolGuide v-if="steps.length" :steps="steps" :wizard="wizard" :show-all="showAll" :open="open" :sample="sample" :dirty="dirty" :has-example="!!onExample" :example-label="exampleLabel" :loading="loading" @go="go" @example="runExample" @reset="reset" @toggle-all="showAll = !showAll" />
            <slot name="top" />
            <div class="row g-4">
                <div :class="columns[0]"><slot /></div>
                <div v-if="$slots.result" :class="columns[1]"><div class="result-column"><slot name="result" /></div></div>
                <div v-if="$slots.below" class="col-12"><slot name="below" /></div>
            </div>
            <NextSteps v-if="ready && dirty" />
        </div>
    </div>
</template>
