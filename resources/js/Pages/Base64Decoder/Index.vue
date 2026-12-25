<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { copyText, downloadBlob, downloadText, formatBytes } from '@/lib/files';
import { decodeBytes, detectFile } from '@/lib/base64';
import AppLayout from '../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const input = ref('SG9sYSwgbXVuZG8uIExhcyB0aWxkZXMgdGFtYmnDqW4gZnVuY2lvbmFuLg==');
const charset = ref('utf-8');
const eachLine = ref(false);
const copied = ref(false);
const INVALID = 'El texto no es Base64 válido. Revisa que esté completo y sin caracteres extraños.';

/** Cabecera y datos de un JWT: solo se leen, la firma no se comprueba. */
function readJwt(value) {
    const parts = value.trim().replace(/^Bearer\s+/i, '').split('.');
    if (parts.length !== 3 || !parts[0].startsWith('ey')) return null;
    try {
        const [header, payload] = parts.slice(0, 2).map((part) => JSON.parse(new TextDecoder().decode(decodeBytes(part).bytes)));
        const dates = [['iat', 'Emitido'], ['nbf', 'Válido desde'], ['exp', 'Vence']].filter(([key]) => Number.isFinite(payload[key])).map(([key, label]) => `${label}: ${new Date(payload[key] * 1000).toLocaleString('es')}`);
        if (Number.isFinite(payload.exp)) dates.push(payload.exp * 1000 < Date.now() ? 'Está vencido' : 'Sigue vigente');
        return { text: `${JSON.stringify(header, null, 2)}\n\n${JSON.stringify(payload, null, 2)}`, dates };
    } catch {
        return null;
    }
}

const decoded = computed(() => {
    const value = input.value;
    if (!value.trim()) return {};
    const jwt = readJwt(value);
    if (jwt) return { kind: 'jwt', ...jwt };

    if (eachLine.value) {
        const lines = value.split('\n').map((line) => {
            if (!line.trim()) return '';
            try {
                return new TextDecoder(charset.value).decode(decodeBytes(line).bytes);
            } catch {
                return '[no es Base64 válido]';
            }
        });
        return { kind: 'text', text: lines.join('\n') };
    }

    let data;
    try {
        data = decodeBytes(value);
    } catch {
        return { error: INVALID };
    }
    if (!data.bytes.length) return { error: INVALID };
    const file = detectFile(data.bytes, /^text\//.test(data.type) ? '' : data.type);
    if (file) return { kind: 'file', ...data, ...file };
    try {
        const text = new TextDecoder(charset.value, { fatal: true }).decode(data.bytes);
        // Los bytes de control casi nunca aparecen en un texto real.
        if (/[\u0000-\u0008\u000e-\u001f]/.test(text)) return { kind: 'file', ...data, type: 'application/octet-stream', extension: 'bin' };
        return { kind: 'text', text };
    } catch {
        return { kind: 'file', ...data, type: 'application/octet-stream', extension: 'bin', note: 'No es texto UTF-8. Si esperabas texto, prueba con la codificación de Windows.' };
    }
});

const fileUrl = ref('');
watch(decoded, (value) => {
    if (fileUrl.value) URL.revokeObjectURL(fileUrl.value);
    fileUrl.value = value.kind === 'file' ? URL.createObjectURL(new Blob([value.bytes], { type: value.type })) : '';
});
onBeforeUnmount(() => fileUrl.value && URL.revokeObjectURL(fileUrl.value));

function download() {
    const value = decoded.value;
    if (value.kind === 'file') downloadBlob(new Blob([value.bytes], { type: value.type }), `archivo.${value.extension}`);
    else downloadText(value.text, 'texto.txt');
}

async function copy() {
    copied.value = await copyText(decoded.value.text);
    setTimeout(() => (copied.value = false), 1500);
}

async function openFile(event) {
    const [file] = event.target.files;
    event.target.value = '';
    if (file) input.value = await file.text();
}
</script>

<template>
    <div class="tool-page">
        <div class="container py-4">
            <div class="row g-4">
                <div class="col-lg-6">
                    <div class="card border-0 shadow-sm h-100">
                        <div class="card-body p-4 d-flex flex-column gap-3">
                            <div class="d-flex flex-wrap gap-2 justify-content-between align-items-center">
                                <h2 class="h5 mb-0">Base64 de entrada</h2>
                                <div class="d-flex gap-2">
                                    <label class="btn btn-sm btn-outline-secondary mb-0 position-relative">Abrir archivo<input type="file" class="visually-hidden" accept=".txt,.b64,.pem,text/plain" @change="openFile" /></label>
                                    <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="!input" @click="input = ''">Limpiar</button>
                                </div>
                            </div>
                            <textarea v-model="input" aria-label="Base64 de entrada" class="form-control font-monospace flex-grow-1" rows="11" spellcheck="false" placeholder="Pega aquí tu Base64, Data URI o JWT"></textarea>
                            <div class="d-flex flex-wrap gap-3 align-items-center">
                                <div class="d-flex align-items-center gap-2">
                                    <label for="decode-charset" class="small fw-semibold">Codificación</label>
                                    <select id="decode-charset" v-model="charset" class="form-select form-select-sm w-auto">
                                        <option value="utf-8">UTF-8</option>
                                        <option value="windows-1252">Windows (latina)</option>
                                        <option value="utf-16le">UTF-16</option>
                                    </select>
                                </div>
                                <div class="form-check mb-0">
                                    <input id="decode-lines" v-model="eachLine" class="form-check-input" type="checkbox" />
                                    <label for="decode-lines" class="form-check-label small">Decodificar cada línea por separado</label>
                                </div>
                            </div>
                            <div v-if="decoded.error" class="alert alert-danger small mb-0" role="alert">{{ decoded.error }}</div>
                        </div>
                    </div>
                </div>
                <div class="col-lg-6">
                    <div class="card border-0 shadow-sm h-100">
                        <div class="card-body p-4 d-flex flex-column gap-3">
                            <div class="d-flex flex-wrap gap-2 justify-content-between align-items-center">
                                <h2 class="h5 mb-0">{{ { jwt: 'Contenido del JWT', file: 'Archivo encontrado' }[decoded.kind] || 'Texto decodificado' }}</h2>
                                <div class="d-flex gap-2">
                                    <button v-if="decoded.kind !== 'file'" type="button" class="btn btn-sm btn-primary" :disabled="!decoded.text" @click="copy">{{ copied ? 'Copiado' : 'Copiar' }}</button>
                                    <button type="button" class="btn btn-sm" :class="decoded.kind === 'file' ? 'btn-primary' : 'btn-outline-primary'" :disabled="!decoded.kind" @click="download">Descargar</button>
                                </div>
                            </div>
                            <template v-if="decoded.kind === 'file'">
                                <p class="mb-0"><strong>{{ decoded.type }}</strong> · {{ formatBytes(decoded.bytes.length) }}</p>
                                <img v-if="decoded.type.startsWith('image/')" :src="fileUrl" alt="Imagen decodificada" class="checkerboard rounded border align-self-start" style="max-width: 100%; max-height: 360px" />
                                <audio v-else-if="decoded.type.startsWith('audio/')" :src="fileUrl" controls></audio>
                                <p v-if="decoded.note" class="small text-muted mb-0">{{ decoded.note }}</p>
                            </template>
                            <template v-else>
                                <textarea aria-label="Texto decodificado" class="form-control font-monospace flex-grow-1" rows="13" :value="decoded.text || ''" readonly data-share-skip></textarea>
                                <p v-if="decoded.kind === 'jwt'" class="small mb-0">{{ decoded.dates.join(' · ') }}<template v-if="decoded.dates.length">. </template>La firma no se comprueba.</p>
                            </template>
                            <p class="small text-muted mb-0">Se decodifica en tu navegador; no enviamos el contenido.</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
