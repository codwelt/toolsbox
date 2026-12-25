import { nextTick } from 'vue';

const MINIMUM = 900;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Ejecuta una tarea dejando ver la animación de trabajo: espera a que se pinte antes de ocupar
 * el navegador y la mantiene un momento si la tarea fue instantánea. Un error sale enseguida.
 */
export async function paced(work) {
    if (calm()) return work();
    const minimum = new Promise((resolve) => setTimeout(resolve, MINIMUM));
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 40));
    const result = await work();
    await minimum;
    return result;
}
