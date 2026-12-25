import { ref } from 'vue';
import { paced } from './pace';

/** Estado común de «crear archivo»: ocupado, avance de 0 a 1 y mensaje de error. */
export function usePdfTask() {
    const busy = ref(false);
    const progress = ref(0);
    const error = ref('');
    async function run(work) {
        busy.value = true;
        progress.value = 0;
        error.value = '';
        try {
            return await paced(() => work((value) => (progress.value = value)));
        } catch {
            error.value = 'No se pudo crear el archivo. Puede ser muy grande para la memoria de este equipo o tener un formato poco común.';
            return null;
        } finally {
            busy.value = false;
        }
    }
    return { busy, progress, error, run };
}

/** Mueve un elemento de una lista una posición. */
export function moveItem(list, index, step) {
    const target = index + step;
    if (target < 0 || target >= list.length) return;
    list.splice(target, 0, list.splice(index, 1)[0]);
}
