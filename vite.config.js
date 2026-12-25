import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import vue from '@vitejs/plugin-vue';

const aiDownloadBytes = ['ort-runtime.bin', 'u2netp.onnx'].reduce((sum, name) => sum + statSync(`resources/models/${name}`).size, 0);

export default defineConfig({
    // Para mostrar el avance real de la descarga del recorte con IA.
    define: { __AI_DOWNLOAD_BYTES__: aiDownloadBytes },
    resolve: {
        alias: Object.fromEntries(['html2canvas', 'canvg', 'dompurify'].map((name) => [name, resolve('resources/js/lib/empty.js')])),
    },
    optimizeDeps: { exclude: ['@jsquash/avif', '@jsquash/webp'] },
    worker: { format: 'es' },
    plugins: [
        laravel({
            input: [
                'resources/css/app.css',
                'resources/js/app.js',
            ],
            ssr: 'resources/js/ssr.js',
            refresh: true,
        }),
        vue(),
        {
            // El recorte con IA usa resources/models/ort-runtime.bin: la copia sin comprimir (15 MB) sobra.
            name: 'omit-raw-onnx-runtime',
            generateBundle(_, bundle) {
                Object.keys(bundle)
                    .filter((file) => /ort-wasm.*\.wasm$/.test(file))
                    .forEach((file) => delete bundle[file]);
            },
        },
    ],
});
