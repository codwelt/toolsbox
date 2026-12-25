<script setup>
import axios from 'axios';
import { computed, onMounted, ref } from 'vue';
import { copyText, downloadText } from '@/lib/files';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const info = ref(null);
const device = ref(null);
const loading = ref(false);
const error = ref('');
const feedback = ref('');

const kind = computed(() => {
    if (!info.value) return '';
    if (info.value.is_private) return 'Privada';
    return info.value.is_reserved ? 'Reservada' : 'Pública';
});
const countryName = computed(() => {
    if (info.value?.is_tor) return 'Red Tor';
    if (!info.value?.country) return '';
    try {
        return new Intl.DisplayNames(['es'], { type: 'region' }).of(info.value.country);
    } catch {
        return info.value.country;
    }
});
const formats = computed(() => {
    if (!info.value) return [];
    const { ip, is_ipv6: v6, host } = info.value;
    if (v6) return [['Nombre de host', host], ['Red /64', `${expandIpv6(ip).split(':').slice(0, 4).map((part) => part.replace(/^0+(?=.)/, '')).join(':')}::/64`], ['Forma completa', expandIpv6(ip)]].filter(([, value]) => value);
    const bytes = ip.split('.').map(Number);
    return [
        ['Nombre de host', host],
        ['En decimal', String(bytes.reduce((sum, byte) => sum * 256 + byte, 0))],
        ['En hexadecimal', `0x${bytes.map((byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase()}`],
        ['DNS inverso', `${[...bytes].reverse().join('.')}.in-addr.arpa`],
    ].filter(([, value]) => value);
});

function expandIpv6(ip) {
    const [head, tail] = ip.split('::');
    const left = head ? head.split(':') : [];
    const right = tail ? tail.split(':') : [];
    const middle = tail === undefined ? [] : Array(8 - left.length - right.length).fill('0');
    return [...left, ...middle, ...right].map((part) => part.padStart(4, '0')).join(':');
}

function browserName(agent) {
    const rules = [['Edg', 'Microsoft Edge'], ['OPR', 'Opera'], ['SamsungBrowser', 'Samsung Internet'], ['Firefox', 'Firefox'], ['FxiOS', 'Firefox'], ['CriOS', 'Chrome'], ['Chrome', 'Chrome']];
    for (const [token, name] of rules) {
        const match = agent.match(new RegExp(`${token}/(\\d+)`));
        if (match) return `${name} ${match[1]}`;
    }
    const safari = agent.match(/Version\/([\d.]+).*Safari/);
    return safari ? `Safari ${safari[1]}` : 'No identificado';
}
function systemName(agent) {
    if (/iPhone|iPod/.test(agent)) return 'iOS (iPhone)';
    if (/iPad/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)) return 'iPadOS';
    if (/Android/.test(agent)) return `Android ${agent.match(/Android ([\d.]+)/)?.[1] || ''}`.trim();
    if (/Windows/.test(agent)) return 'Windows';
    if (/CrOS/.test(agent)) return 'ChromeOS';
    if (/Mac OS X/.test(agent)) return 'macOS';
    return /Linux/.test(agent) ? 'Linux' : 'No identificado';
}
function readDevice() {
    const agent = navigator.userAgent;
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    device.value = [
        ['Navegador', browserName(agent)],
        ['Sistema', systemName(agent)],
        ['Pantalla', `${screen.width} × ${screen.height} px (densidad ${Math.round(devicePixelRatio * 100) / 100})`],
        ['Ventana', `${innerWidth} × ${innerHeight} px`],
        ['Idiomas', navigator.languages?.join(', ') || navigator.language],
        ['Zona horaria', timeZone],
        ['Núcleos del procesador', navigator.hardwareConcurrency],
        ['Pantalla táctil', navigator.maxTouchPoints > 0 ? 'Sí' : 'No'],
        ['Tipo de red', { 'slow-2g': 'Muy lenta', '2g': 'Similar a 2G', '3g': 'Similar a 3G', '4g': 'Similar a 4G o mejor' }[navigator.connection?.effectiveType]],
        ['Cookies', navigator.cookieEnabled ? 'Activadas' : 'Bloqueadas'],
    ].filter(([, value]) => value);
}

const report = computed(() =>
    [
        ['IP', info.value?.ip],
        ['Versión', info.value?.is_ipv6 ? 'IPv6' : 'IPv4'],
        ['Tipo', kind.value],
        ['País aproximado', countryName.value],
        ...formats.value,
        ...(device.value || []),
        ['User-Agent', info.value?.user_agent],
    ]
        .filter(([, value]) => value)
        .map(([label, value]) => `${label}: ${value}`)
        .join('\n')
);

async function copy(text, message) {
    feedback.value = (await copyText(text)) ? message : 'No se pudo copiar';
    setTimeout(() => (feedback.value = ''), 2000);
}
async function load() {
    loading.value = true;
    error.value = '';
    readDevice();
    try {
        info.value = (await axios.get('/api/tools/ip-info')).data;
    } catch {
        error.value = 'No pudimos obtener tu IP. Comprueba la conexión e inténtalo de nuevo.';
    } finally {
        loading.value = false;
    }
}
onMounted(load);
</script>

<template>
    <div class="tool-page">
        <div class="container py-4">
            <div class="card shadow-sm border-0 mb-4">
                <div class="card-body p-3 p-md-4 text-center">
                    <p class="text-muted mb-1">Tu dirección IP pública es</p>
                    <p class="ip fw-bold mb-2" aria-live="polite">{{ info?.ip || (error ? '—' : 'Consultando…') }}</p>
                    <div class="badges d-flex flex-wrap justify-content-center gap-2 mb-3">
                        <template v-if="info">
                            <span class="badge text-bg-primary">{{ info.is_ipv6 ? 'IPv6' : 'IPv4' }}</span>
                            <span class="badge" :class="kind === 'Pública' ? 'text-bg-success' : 'text-bg-warning'">{{ kind }}</span>
                            <span v-if="countryName" class="badge bg-light text-dark border">{{ countryName }}</span>
                        </template>
                    </div>
                    <div class="d-flex flex-wrap justify-content-center gap-2">
                        <button type="button" class="btn btn-primary" :disabled="!info" @click="copy(info.ip, 'IP copiada')">Copiar IP</button>
                        <button type="button" class="btn btn-outline-primary" :disabled="!info" @click="copy(report, 'Informe copiado')">Copiar informe para soporte</button>
                        <button type="button" class="btn btn-outline-primary" :disabled="!info" @click="downloadText(report, 'mi-conexion.txt')">Descargar</button>
                        <button type="button" class="btn btn-outline-secondary" :disabled="loading" @click="load">Actualizar</button>
                    </div>
                    <p class="small text-success mb-0 mt-2" role="status">{{ feedback }}</p>
                    <div v-if="error" class="alert alert-danger small mb-0 mt-2" role="alert">{{ error }}</div>
                </div>
            </div>

            <div class="row g-4">
                <div class="col-lg-6">
                    <div class="card shadow-sm border-0 h-100">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Detalles de la IP</h2>
                            <dl class="rows small mb-0" style="min-height: 11.5rem">
                                <div v-for="[label, value] in formats" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div>
                                <div><dt>País aproximado</dt><dd>{{ countryName || 'No disponible' }}</dd></div>
                            </dl>
                            <p class="small text-muted mt-3 mb-0">Se muestra la dirección con la que tu navegador se conectó. Si tu red tiene IPv4 e IPv6, el navegador elige una; la otra no aparece aquí. El país se deduce de la IP y con una VPN será el del servidor de la VPN.</p>
                        </div>
                    </div>
                </div>
                <div class="col-lg-6">
                    <div class="card shadow-sm border-0 h-100">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Tu navegador y dispositivo</h2>
                            <dl class="rows small mb-0 device">
                                <div v-for="[label, value] in device || []" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div>
                                <div><dt>User-Agent</dt><dd>{{ info?.user_agent || '…' }}</dd></div>
                            </dl>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.ip { font-size: clamp(1.4rem, 6vw, 2.75rem); overflow-wrap: anywhere; min-height: 1.5em; line-height: 1.5; }
.badges { min-height: 1.5rem; }
.device { min-height: 31rem; }
.rows > div { display: flex; gap: 1rem; padding: 0.4rem 0; border-top: 1px solid var(--tb-line); }
.rows > div:first-child { border-top: 0; }
dt { flex: 0 0 9rem; color: #5b6670; font-weight: 500; }
dd { margin: 0; overflow-wrap: anywhere; min-width: 0; }
</style>
