<script setup>
import { computed, ref, watch } from 'vue';
import { formatNumber, getCurrency, parseNumber } from '@/lib/money';

/** Campo numérico que acepta puntos y comas como se escriben en cada país. El modelo es un número o null. */
defineOptions({ inheritAttrs: false });
const props = defineProps({ currency: { type: String, default: '' }, percent: { type: Boolean, default: false }, unit: { type: String, default: '' }, max: { type: Number, default: 1e15 } });
const model = defineModel({ type: Number, default: null });

const comma = computed(() => Boolean(props.currency) && getCurrency(props.currency).comma);
const show = (value) => (value === null || value === undefined ? '' : formatNumber(value, { decimals: props.percent ? 4 : 2, comma: comma.value }));
const text = ref(show(model.value));
let typing = false;

watch([model, comma], () => typing || (text.value = show(model.value)));

function onInput() {
    typing = true;
    const value = parseNumber(text.value, { decimal: props.percent });
    model.value = value === null ? null : Math.min(props.max, Math.max(0, value));
}
function onBlur() {
    typing = false;
    text.value = show(model.value);
}
const before = computed(() => (props.currency ? getCurrency(props.currency).symbol : ''));
const after = computed(() => props.unit || (props.percent ? '%' : ''));
</script>

<template>
    <div v-if="before || after" class="input-group flex-nowrap">
        <span v-if="before" class="input-group-text">{{ before }}</span>
        <input v-bind="$attrs" v-model="text" type="text" inputmode="decimal" autocomplete="off" class="form-control" @input="onInput" @blur="onBlur" />
        <span v-if="after" class="input-group-text">{{ after }}</span>
    </div>
    <input v-else v-bind="$attrs" v-model="text" type="text" inputmode="decimal" autocomplete="off" class="form-control" @input="onInput" @blur="onBlur" />
</template>
