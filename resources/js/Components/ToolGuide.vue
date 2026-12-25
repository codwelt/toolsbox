<script setup>
import { computed } from 'vue';
import ToolIcon from '@/Components/ToolIcon.vue';

/** Barra de pasos: dice en qué paso va la persona y lleva a cada uno. steps = [[texto, hecho], …] */
const props = defineProps({
    steps: { type: Array, required: true },
    wizard: { type: Boolean, default: false },
    showAll: { type: Boolean, default: false },
    open: { type: Number, default: 0 },
    hasExample: { type: Boolean, default: false },
    exampleLabel: { type: String, default: 'Probar con un ejemplo' },
    loading: { type: Boolean, default: false },
    dirty: { type: Boolean, default: false },
    sample: { type: Boolean, default: false },
});
defineEmits(['go', 'example', 'reset', 'toggle-all']);

const current = computed(() => {
    if (props.wizard && !props.showAll) return props.open;
    const index = props.steps.findIndex(([, done]) => !done);
    return index < 0 ? props.steps.length : index + 1;
});
</script>

<template>
    <div class="guide">
        <ol class="guide-steps" aria-label="Pasos para usar la herramienta">
            <li v-for="([label, done], index) in steps" :key="label" :class="{ done, current: current === index + 1 }">
                <a :href="`#paso-${index + 1}`" :aria-current="current === index + 1 ? 'step' : null" @click.prevent="$emit('go', index + 1)">
                    <span class="step-number"><ToolIcon v-if="done" name="check2" /><template v-else>{{ index + 1 }}</template></span>
                    <span class="guide-label">{{ label }}<span v-if="done" class="visually-hidden"> (listo)</span></span>
                </a>
            </li>
        </ol>
        <div class="guide-actions">
            <button v-if="wizard" type="button" class="btn btn-sm guide-link" :aria-pressed="showAll" @click="$emit('toggle-all')">{{ showAll ? 'Ir paso a paso' : 'Ver todo junto' }}</button>
            <button v-if="dirty" type="button" class="btn btn-sm guide-link" @click="$emit('reset')"><ToolIcon name="arrow-counterclockwise" />Empezar de nuevo</button>
            <button v-else-if="hasExample" type="button" class="btn btn-sm guide-link" :disabled="loading" @click="$emit('example')"><ToolIcon name="magic" />{{ loading ? 'Preparando…' : exampleLabel }}</button>
            <span v-else-if="sample" class="guide-note"><ToolIcon name="magic" />Es un ejemplo: escribe tus datos</span>
        </div>
    </div>
</template>

<style scoped>
.guide { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem 1.5rem; margin-bottom: 1.25rem; }
.guide-steps { display: flex; flex: 1; gap: 0.5rem; max-width: 52rem; padding: 0; margin: 0; list-style: none; }
.guide-steps li { position: relative; display: flex; align-items: center; flex: 0 1 auto; }
.guide-steps li + li::before { content: ''; flex: none; width: clamp(0.75rem, 2vw, 2rem); height: 2px; margin-right: 0.5rem; background: #b4c6ca; border-radius: 1px; }
.guide-steps li.done + li::before { background: var(--bs-primary); }
.guide-steps a { display: inline-flex; align-items: center; gap: 0.55rem; min-height: 44px; font-size: 0.95rem; font-weight: 600; line-height: 1.2; color: var(--bs-secondary-color); text-decoration: none; }
.guide-steps a:hover { color: var(--tb-deep); }
.guide-steps .current a { font-weight: 800; color: var(--tb-deep); }
.step-number { width: 1.75rem; height: 1.75rem; font-size: 0.9rem; color: var(--bs-secondary-color); background: #fff; border: 2px solid #b4c6ca; }
.current .step-number { color: #fff; background: var(--bs-primary); border-color: var(--bs-primary); }
.done .step-number { color: var(--tb-deep); background: var(--tb-mint); border-color: var(--tb-mint); }
.guide-actions { display: flex; flex: none; align-items: center; gap: 0.25rem; min-height: 44px; }
.guide-link { display: inline-flex; align-items: center; gap: 0.45rem; min-height: 40px; color: var(--bs-primary); }
.guide-link:hover { color: var(--tb-deep); background: #e3eeee; }
.guide-note { display: inline-flex; align-items: center; gap: 0.45rem; padding: 0.3rem 0.7rem; font-size: 0.875rem; font-weight: 600; color: #5c4300; background: #fff3cf; border-radius: 0.5rem; }
@media (max-width: 991.98px) {
    .guide { flex-direction: column; align-items: stretch; margin-bottom: 1rem; }
    .guide-actions { justify-content: flex-start; min-height: 40px; }
    .guide-steps li { flex: 0 0 auto; }
    .guide-steps li.current { flex: 0 1 auto; min-width: 0; }
    /* En pantallas pequeñas solo se escribe el paso actual; los demás quedan como números. */
    .guide-steps li:not(.current) .guide-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
}
</style>
