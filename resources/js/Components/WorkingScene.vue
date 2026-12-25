<script setup>
import { onMounted, ref } from 'vue';
import mascot from '../../images/logo.webp';

/**
 * Lo que se ve mientras una herramienta trabaja: la mascota vuela y su posición es el avance real.
 * Sin avance conocido, va y viene. Solo anima transform y opacity, que siguen fluidos aunque el navegador esté ocupado.
 */
defineProps({
    text: { type: String, default: 'Trabajando en ello…' },
    note: { type: String, default: '' },
    progress: { type: Number, default: 0 }, // de 0 a 1
    tall: { type: Boolean, default: false },
});
const root = ref(null);

// En el celular el resultado queda más abajo: se acerca para que se vea que ya empezó.
onMounted(() => {
    const box = root.value.getBoundingClientRect();
    if (box.bottom > window.innerHeight || box.top < 0) root.value.scrollIntoView({ block: 'center' });
});
</script>

<template>
    <div ref="root" class="scene" :class="{ tall }">
        <div class="sky" aria-hidden="true">
            <span v-for="line in 7" :key="line" class="streak" :style="{ '--i': line }"></span>
            <div class="route" :class="{ roaming: !(progress > 0) }" :style="progress > 0 ? { transform: `translateX(${Math.min(progress, 1) * 100}%)` } : null">
                <img :src="mascot" class="hero" alt="" width="160" height="160" />
            </div>
        </div>
        <div class="caption">
            <p class="text">{{ text }}<span v-if="note" class="note">{{ note }}</span></p>
            <span v-if="progress > 0" class="percent" aria-hidden="true">{{ Math.round(progress * 100) }} %</span>
        </div>
        <div class="bar" role="progressbar" aria-label="Avance" :aria-valuenow="progress > 0 ? Math.round(progress * 100) : null" aria-valuemin="0" aria-valuemax="100">
            <span :class="{ unknown: !(progress > 0) }" :style="progress > 0 ? { transform: `scaleX(${Math.min(progress, 1)})` } : null"></span>
        </div>
    </div>
</template>

<style scoped>
.scene { --size: 84px; position: relative; overflow: hidden; color: #fff; background: var(--tb-teal); border-radius: 0.8rem; animation: enter 0.25s ease-out; }
.sky { position: relative; height: 96px; }
.tall { --size: 132px; display: flex; flex-direction: column; min-height: 17rem; }
.tall .sky { flex: 1; min-height: 156px; }

/* La ruta mide lo que la mascota puede recorrer: moverla un 100 % la lleva hasta la meta. */
.route { position: absolute; inset: 0 calc(var(--size) + 0.5rem) 0 0.5rem; display: flex; align-items: center; transition: transform 0.45s ease-out; }
.roaming { animation: roam 3.2s ease-in-out infinite alternate; }
.hero { flex: none; width: var(--size); height: var(--size); animation: bob 0.9s ease-in-out infinite alternate; }

.streak { position: absolute; top: calc(var(--i) * 12.5% - 2%); right: 0; width: calc(3rem + var(--i) * 0.6rem); height: 2px; background: linear-gradient(90deg, var(--tb-mint), transparent); border-radius: 2px; opacity: 0; animation: streak calc(0.55s + var(--i) * 0.07s) linear infinite; animation-delay: calc(var(--i) * -0.23s); }
.streak:nth-child(3n) { height: 3px; background: linear-gradient(90deg, var(--tb-amber), transparent); }

.caption { display: flex; align-items: flex-end; justify-content: space-between; gap: 1rem; padding: 0.2rem 1rem 0.75rem; }
.text { margin: 0; font-weight: 700; line-height: 1.3; }
.note { display: block; font-size: 0.925rem; font-weight: 400; color: #dceef0; }
.percent { flex: none; font-size: 1.35rem; font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; color: var(--tb-amber); }
.bar { height: 6px; background: rgb(255 255 255 / 0.18); }
.bar span { display: block; height: 100%; background: var(--tb-amber); transform-origin: left; transition: transform 0.45s ease-out; }
.bar .unknown { width: 35%; animation: sweep 1.3s ease-in-out infinite; }

@keyframes enter { from { opacity: 0; transform: scale(0.98); } }
@keyframes bob { from { transform: translateY(5px) rotate(-3deg); } to { transform: translateY(-5px) rotate(3deg); } }
@keyframes roam { from { transform: translateX(8%); } to { transform: translateX(92%); } }
@keyframes streak { 0% { opacity: 0; transform: translateX(100%); } 15% { opacity: 0.75; } 85% { opacity: 0.75; } 100% { opacity: 0; transform: translateX(-46rem); } }
@keyframes sweep { from { transform: translateX(-100%); } to { transform: translateX(290%); } }
@media (prefers-reduced-motion: reduce) {
    .scene, .scene * { animation: none !important; transition: none !important; }
    .bar .unknown { width: 100%; opacity: 0.6; }
}
</style>
