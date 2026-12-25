<script setup>
import { usePage } from '@inertiajs/vue3';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { loadAdsense } from '@/lib/adsense';

const props = defineProps({ name: { type: String, required: true } });

const page = usePage();
const box = ref(null);
const unit = ref(null);
const blocked = ref(false);

const ads = computed(() => page.props.ads);
const slotId = computed(() => ads.value?.slots?.[props.name]);
// Los enlaces compartidos llevan datos del usuario en la dirección, y AdSense la recibe.
const hasSharedData = computed(() => /[?&]report=/.test(page.url || ''));
const visible = computed(() => !!slotId.value && !hasSharedData.value && !blocked.value);

let observer;
onMounted(() => {
    if (!visible.value) return;
    observer = new IntersectionObserver(
        async ([entry]) => {
            if (!entry.isIntersecting) return;
            observer.disconnect();
            try {
                await loadAdsense(ads.value.client);
                if (unit.value?.isConnected) (window.adsbygoogle = window.adsbygoogle || []).push({});
            } catch {
                blocked.value = true; // sin conexión o con un bloqueador: no queda un hueco vacío
            }
        },
        { rootMargin: '300px' }
    );
    observer.observe(box.value);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
    <aside v-if="visible" ref="box" class="ad-slot" aria-label="Anuncios">
        <p>Anuncios</p>
        <ins ref="unit" class="adsbygoogle" :data-ad-client="ads.client" :data-ad-slot="slotId" :data-adtest="ads.test ? 'on' : null"></ins>
    </aside>
</template>

<style scoped>
/* La altura se reserva desde el principio para que la página no salte al llegar el anuncio. */
.ad-slot { max-width: 970px; margin: 0 auto; padding: 3rem 1rem; text-align: center; }
.ad-slot p { margin: 0 0 0.4rem; font-size: 0.75rem; color: var(--bs-secondary-color); }
.ad-slot ins { display: block; width: 100%; max-width: 100%; height: 280px; overflow: hidden; text-decoration: none; }
.ad-slot:has(ins[data-ad-status='unfilled']) { display: none; }
@media (min-width: 992px) {
    .ad-slot ins { height: 250px; }
}
</style>
