import { onBeforeUnmount, ref, watch } from 'vue';
import { formatBytes } from './files';
import { isHeic, isImageFile } from './images';
import { paced } from './pace';

let nextId = 0;

/**
 * Lista de imágenes, progreso y resultados compartidos por las herramientas que trabajan por lotes.
 * convert(item) devuelve { name, blob, width?, height?, note? }.
 * options: refs de los ajustes. Al cambiar uno, el resultado anterior deja de valer y se retira.
 */
export function useImageBatch(convert, options = []) {
    const files = ref([]);
    const results = ref([]);
    const isProcessing = ref(false);
    const progress = ref(0);
    const error = ref('');

    const release = (item) => item.preview && URL.revokeObjectURL(item.preview);

    function clearResults() {
        results.value.forEach(release);
        results.value = [];
    }

    function add(list) {
        const incoming = Array.from(list || []);
        const known = new Set(files.value.map(({ file }) => `${file.name}|${file.size}|${file.lastModified}`));
        const valid = incoming.filter(isImageFile);
        error.value = valid.length < incoming.length ? 'Se omitieron los archivos que no son imágenes.' : '';
        files.value.push(
            ...valid
                .filter((file) => !known.has(`${file.name}|${file.size}|${file.lastModified}`))
                .map((file) => ({
                    id: ++nextId,
                    file,
                    name: file.name,
                    size: formatBytes(file.size),
                    preview: isHeic(file) ? '' : URL.createObjectURL(file),
                }))
        );
    }

    function remove(id) {
        const index = files.value.findIndex((item) => item.id === id);
        if (index >= 0) release(files.value.splice(index, 1)[0]);
    }

    function clear() {
        files.value.forEach(release);
        files.value = [];
        clearResults();
        error.value = '';
    }

    async function run() {
        if (!files.value.length || isProcessing.value) return;
        isProcessing.value = true;
        progress.value = 0;
        error.value = '';
        clearResults();
        const failed = [];
        const finished = [];
        const queue = [...files.value];

        await paced(async () => {
            for (const [index, item] of queue.entries()) {
                try {
                    const result = await convert(item.file);
                    finished.push({
                        id: item.id,
                        source: item.name,
                        originalSize: item.file.size,
                        preview: URL.createObjectURL(result.blob),
                        ...result,
                    });
                } catch (reason) {
                    console.error(reason);
                    failed.push(reason?.userMessage ? `${item.name}: ${reason.userMessage}` : `${item.name}: no se pudo leer o es demasiado grande`);
                }
                progress.value = Math.round(((index + 1) / queue.length) * 100);
                // Cede el turno para que la página no se congele con lotes grandes.
                await new Promise((resolve) => setTimeout(resolve));
            }
        });

        results.value = finished; // todos a la vez: el resultado aparece cuando la animación termina
        if (failed.length) error.value = `No pudimos procesar ${failed.join('; ')}.`;
        isProcessing.value = false;
    }

    watch([() => files.value.length, ...options], () => isProcessing.value || clearResults());
    onBeforeUnmount(() => [...files.value, ...results.value].forEach(release));

    return { files, results, isProcessing, progress, error, add, remove, clear, clearResults, run };
}
