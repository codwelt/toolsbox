<script setup>
import { useId } from 'vue';
import ToolIcon from '@/Components/ToolIcon.vue';

/** Como Segmented, pero cada opción explica para qué sirve: options = [[valor, título, explicación, icono?], …] */
defineProps({ label: { type: String, required: true }, options: { type: Array, required: true }, min: { type: String, default: '9rem' } });
const model = defineModel({ type: [String, Number], required: true });
const id = useId();
const slug = (text) => text.normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase();
</script>

<template>
    <div role="radiogroup" :aria-label="label" class="choice-grid" :style="{ gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}, 100%), 1fr))` }">
        <template v-for="[value, title, text, icon] in options" :key="value">
            <label class="choice" :class="{ active: model === value }">
                <input :id="`${id}-${value}`" type="radio" class="visually-hidden" :name="id" :data-share-key="`radio:${slug(label)}:${value}`" :value="value" :checked="model === value" @change="$event.target.checked && (model = value)" />
                <ToolIcon v-if="icon" :name="icon" class="choice-icon" />
                <strong>{{ title }}</strong>
                <span v-if="text">{{ text }}</span>
            </label>
        </template>
    </div>
</template>

<style scoped>
.choice { position: relative; display: flex; flex-direction: column; gap: 0.1rem; padding: 0.7rem 0.85rem; line-height: 1.3; background: #fff; border: 2px solid var(--tb-line); border-radius: 0.7rem; cursor: pointer; }
.choice:hover { border-color: #8fb8bd; }
.choice.active { background: #e4f5f2; border-color: var(--bs-primary); }
.choice:has(input:focus-visible) { outline: 3px solid var(--tb-amber); outline-offset: 2px; }
.choice span:not(.choice-icon) { font-size: 0.875rem; color: var(--bs-secondary-color); }
.choice-icon { margin-bottom: 0.25rem; font-size: 1.4rem; color: var(--bs-primary); }
</style>
