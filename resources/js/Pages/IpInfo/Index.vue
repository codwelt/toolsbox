<script setup>
import axios from 'axios';
import { computed, onMounted, ref } from 'vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });

const props = defineProps({ seo: { type: Object, required: true } });

const seoData = computed(() => props.seo || {});
const pageTitle = computed(() => seoData.value.title || 'Mi IP pública');
const pageDescription = computed(
    () =>
        seoData.value.description ||
        'Consulta tu IP pública, verifica si es IPv4 o IPv6, si es privada/reservada y revisa cabeceras básicas.'
);

const info = ref(null);
const loading = ref(false);
const error = ref('');
const ipVersionBadge = computed(() => {
    if (!info.value) return 'bg-secondary';
    return info.value.is_ipv6 ? 'bg-info text-dark' : 'bg-primary';
});

const ipPrivateBadge = computed(() => {
    if (!info.value) return 'bg-secondary';
    if (info.value.is_private) return 'bg-warning text-dark';
    if (info.value.is_reserved) return 'bg-secondary';
    return 'bg-success';
});

async function loadIpInfo() {
    loading.value = true;
    error.value = '';
    try {
        const { data } = await axios.get('/api/tools/ip-info');
        info.value = data;
    } catch (err) {
        console.error(err);
        error.value = 'No pudimos obtener tu IP. Intenta de nuevo.';
    } finally {
        loading.value = false;
    }
}

onMounted(() => {
    loadIpInfo();
});

</script>

<template>
    <div class="bg-light">

        <section class="py-5 bg-dark text-white">
            <div class="container">
                <div class="row align-items-center">
                    <div class="col-lg-9">
                        <p class="text-uppercase small mb-2 text-info fw-semibold">Red</p>
                        <h1 class="display-5 fw-bold mb-3">{{ seoData.h1 || pageTitle }}</h1>
                        <p class="lead text-white-50 mb-4">
                            {{ pageDescription }}
                        </p>
                        <div class="d-flex flex-wrap gap-2">
                            <span class="badge bg-info text-dark">IPv4 / IPv6</span>
                            <span class="badge bg-info text-dark">Privada o pública</span>
                            <span class="badge bg-info text-dark">Cabeceras básicas</span>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <div class="container py-5">
            <div class="row g-4 justify-content-center">
                <div class="col-lg-8">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-4">
                            <div class="d-flex justify-content-between align-items-center mb-3">
                                <div>
                                    <p class="small text-muted mb-1">Tu conexión actual</p>
                                    <h2 class="h5 fw-bold mb-0">IP y detalles</h2>
                                </div>
                                <button class="btn btn-outline-primary btn-sm" type="button" :disabled="loading" @click="loadIpInfo">
                                    <span v-if="loading" class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                                    Refrescar
                                </button>
                            </div>

                            <div v-if="error" class="alert alert-danger small" role="alert">
                                {{ error }}
                            </div>

                            <template v-else>
                                <div class="mb-3">
                                    <div class="d-flex align-items-center gap-2">
                                        <span class="display-6 fw-bold">{{ info?.ip || 'Consultando…' }}</span>
                                        <span v-if="info" class="badge" :class="ipVersionBadge">{{ info.is_ipv6 ? 'IPv6' : 'IPv4' }}</span>
                                        <span v-if="info" class="badge" :class="ipPrivateBadge">
                                            {{ info.is_private ? 'Privada/Proxy' : info.is_reserved ? 'Reservada' : 'Pública' }}
                                        </span>
                                    </div>
                                    <div class="small text-muted">Host: {{ info?.host || '—' }}</div>
                                </div>

                                <div class="row g-3">
                                    <div class="col-md-6">
                                        <div class="border rounded p-3 h-100">
                                            <p class="small text-muted mb-2">Datos de la petición</p>
                                            <ul class="list-unstyled small mb-0">
                                                <li class="mb-1">
                                                    <span class="fw-semibold">X-Forwarded-For:</span>
                                                    <span>{{ info?.headers?.x_forwarded_for || '—' }}</span>
                                                </li>
                                                <li class="mb-1">
                                                    <span class="fw-semibold">X-Real-IP:</span>
                                                    <span>{{ info?.headers?.x_real_ip || '—' }}</span>
                                                </li>
                                                <li class="mb-1" style="min-height: 6em;">
                                                    <span class="fw-semibold">User-Agent:</span>
                                                    <span>{{ info?.user_agent || '—' }}</span>
                                                </li>
                                                <li>
                                                    <span class="fw-semibold">Idioma:</span>
                                                    <span>{{ info?.headers?.accept_language || '—' }}</span>
                                                </li>
                                            </ul>
                                        </div>
                                    </div>
                                    <div class="col-md-6">
                                        <div class="border rounded p-3 h-100">
                                            <p class="small text-muted mb-2">Notas rápidas</p>
                                            <ul class="small text-muted mb-0">
                                                <li class="mb-2">Si usas VPN o proxy, verás la IP pública de ese servicio.</li>
                                                <li class="mb-2">Direcciones privadas (192.168.x.x, 10.x.x.x, etc.) indican red interna.</li>
                                                <li>Las IP reservadas no se enrutan en internet público.</li>
                                            </ul>
                                        </div>
                                    </div>
                                </div>
                            </template>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    </div>
</template>
