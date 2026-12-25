<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { renderPage } from '@/lib/pdf';

/** Miniatura que solo se dibuja al acercarse a la pantalla. */
const props = defineProps({ pdf: { type: Object, required: true }, page: { type: Number, default: 1 }, turn: { type: Number, default: 0 }, width: { type: Number, default: 240 } });
const frame = ref(null);
const holder = ref(null);
const failed = ref(false);
let observer;
let visible = false;
let version = 0;

async function draw() {
    if (!visible) return;
    const current = ++version;
    try {
        const { canvas } = await renderPage(props.pdf, props.page, { width: props.width, turn: props.turn });
        if (current === version) holder.value?.replaceChildren(canvas);
    } catch {
        failed.value = current === version;
    }
}
onMounted(() => {
    observer = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        visible = true;
        draw();
    }, { rootMargin: '300px' });
    observer.observe(frame.value);
});
onBeforeUnmount(() => {
    version = -1;
    observer?.disconnect();
});
watch(() => [props.pdf, props.page, props.turn], draw);
</script>

<template>
    <span ref="frame" class="thumb" aria-hidden="true"><span ref="holder"></span><span v-if="failed" class="small text-muted">Sin vista previa</span></span>
</template>

<style scoped>
.thumb { display: flex; align-items: center; justify-content: center; aspect-ratio: 1; padding: 0.4rem; background: var(--tb-line); border-radius: 0.4rem; }
.thumb :deep(canvas) { display: block; max-width: 100%; max-height: 100%; background: #fff; box-shadow: 0 1px 4px rgba(6, 42, 51, 0.25); }
.thumb > span:first-child { display: contents; }
</style>
