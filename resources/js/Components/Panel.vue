<script setup>
import { computed, inject } from 'vue';
import ToolIcon from '@/Components/ToolIcon.vue';

/**
 * Bloque de una herramienta. Con «step» lleva número, se marca al completarlo
 * y, en los formularios por pasos, se abre y se cierra. «result» destaca el resultado.
 */
const props = defineProps({
    title: { type: String, required: true },
    hint: { type: String, default: '' },
    step: { type: Number, default: 0 },
    optional: { type: Boolean, default: false },
    result: { type: Boolean, default: false },
    summary: { type: String, default: '' }, // lo que ya se escribió; se ve con el paso cerrado
    pinned: { type: Boolean, default: false }, // nunca se cierra (el resultado)
});
const guide = inject('guide', null);
const done = computed(() => Boolean(props.step && guide?.steps.value[props.step - 1]?.[1]));
const folds = computed(() => Boolean(props.step && !props.pinned && !props.result && guide?.wizard.value));
const isOpen = computed(() => !folds.value || guide.open.value === props.step);
const next = computed(() => guide?.steps.value[props.step]?.[0]);
const toggle = () => (isOpen.value ? (guide.open.value = 0) : guide.go(props.step));
</script>

<template>
    <section :id="step ? `paso-${step}` : null" class="card shadow-sm border-0 panel" :class="{ 'panel-result': result, 'panel-closed': !isOpen }">
        <div class="card-body p-3 p-md-4">
            <div class="panel-head">
                <span v-if="step" class="step-number" :class="{ done }" aria-hidden="true"><ToolIcon v-if="done" name="check2" /><template v-else>{{ step }}</template></span>
                <div class="panel-heading">
                    <h2 class="panel-title" tabindex="-1">
                        <button v-if="folds" type="button" class="panel-toggle" :aria-expanded="isOpen" @click="toggle">{{ title }}</button>
                        <template v-else>{{ title }}</template>
                        <span v-if="optional" class="panel-optional">Opcional</span>
                    </h2>
                    <p v-if="!isOpen && summary" class="panel-hint text-truncate">{{ summary }}</p>
                    <p v-else-if="hint && isOpen" class="panel-hint">{{ hint }}</p>
                </div>
                <div v-if="$slots.actions && isOpen" class="panel-actions"><slot name="actions" /></div>
            </div>
            <div v-show="isOpen" class="panel-body">
                <slot />
                <button v-if="folds && next" type="button" class="btn btn-primary panel-next" @click="guide.go(step + 1)">Continuar: {{ next.toLowerCase() }}<ToolIcon name="arrow-right" /></button>
            </div>
        </div>
    </section>
</template>

<style scoped>
.panel { scroll-margin-top: 0.75rem; }
.panel + .panel { margin-top: 1.25rem; }
.panel-closed + .panel { margin-top: 0.75rem; }
.panel-head { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 0.5rem 0.75rem; }
.panel-heading { flex: 1 1 10rem; min-width: 0; }
.panel-title { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; min-height: 2rem; margin: 0; font-size: 1.15rem; font-weight: 800; line-height: 1.25; letter-spacing: -0.01em; }
.panel-title:focus { outline: 0; }
.panel-toggle { padding: 0; font: inherit; letter-spacing: inherit; color: inherit; text-align: left; background: none; border: 0; }
/* Toda la cabecera del paso responde al toque. */
.panel-head:has(.panel-toggle) { position: relative; }
.panel-toggle::after { content: ''; position: absolute; inset: -0.5rem; }
.panel-toggle:hover { color: var(--bs-primary); }
.panel-optional { padding: 0.1rem 0.5rem; font-size: 0.75rem; font-weight: 600; letter-spacing: 0; color: var(--bs-secondary-color); background: #edf2f3; border-radius: 0.4rem; }
.panel-hint { max-width: 62ch; margin: 0.1rem 0 0; font-size: 0.95rem; color: var(--bs-secondary-color); }
.panel-body { margin-top: 1rem; }
.panel-actions { position: relative; z-index: 1; display: flex; flex-wrap: wrap; gap: 0.5rem; }
.panel-next { display: inline-flex; align-items: center; gap: 0.5rem; min-height: 44px; margin-top: 1.25rem; }
</style>
