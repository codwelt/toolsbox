<script setup>
import { ref, watch } from 'vue';
import ToolIcon from '@/Components/ToolIcon.vue';
import WorkingScene from '@/Components/WorkingScene.vue';
import mascot from '../../images/logo.webp';

/** Avance, éxito o error de una acción, siempre en el mismo lugar y con las mismas palabras. */
const props = defineProps({ busy: { type: Boolean, default: false }, progress: { type: Number, default: 0 }, text: { type: String, default: undefined }, message: { type: String, default: '' }, error: { type: String, default: '' } });
// Tras un trabajo animado, la mascota aterriza junto al mensaje y ocupa lo mismo: nada salta.
const landed = ref(false);
watch(() => props.busy, (busy) => (landed.value = !busy));
</script>

<template>
    <WorkingScene v-if="busy" class="mt-3" :progress="progress" :text="text" />
    <p v-if="message && !busy" class="done" :class="{ landed }" role="status">
        <img v-if="landed" :src="mascot" class="lander" alt="" width="160" height="160" /><ToolIcon v-else name="check2" /><span>{{ message }}</span>
        <span v-if="landed" class="burst" aria-hidden="true"></span>
    </p>
    <p v-if="error" class="small text-danger mt-3 mb-0" role="alert">{{ error }}</p>
</template>

<style scoped>
.done { position: relative; display: flex; gap: 0.6rem; padding: 0.7rem 0.9rem; margin: 1rem 0 0; font-weight: 600; color: #0b4a35; background: #d9f3e4; border-radius: 0.6rem; }
.done :deep(svg) { margin-top: 0.25rem; }
.landed { align-items: center; min-height: 142px; padding: 1rem; font-size: 1.1rem; font-weight: 700; line-height: 1.35; border-radius: 0.8rem; }
.lander { flex: none; width: 84px; height: 84px; animation: land 0.6s cubic-bezier(0.2, 0.9, 0.3, 1.25); }
.landed .burst { left: calc(1rem + 42px); top: 50%; }
@keyframes land { from { opacity: 0; transform: translate(-60px, -40px) rotate(-18deg); } }
</style>
