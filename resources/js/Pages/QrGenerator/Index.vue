<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineProps({ seo: { type: Object, required: true } });

defineOptions({ layout: AppLayout });

const form = ref({
    type: 'url',
    data: {
        url: 'https://toolsbox.codwelt.com',
        text: 'Texto de ejemplo',
        email: { to: 'hola@ejemplo.com', subject: 'Hola', body: 'Mensaje desde mi QR' },
        location: { query: 'Bogotá, Colombia', lat: '', lng: '' },
        phone: '+573001112233',
        sms: { number: '+573001112233', message: 'Hola desde SMS QR' },
        whatsapp: { number: '+573001112233', message: 'Hola desde WhatsApp QR' },
        zoom: { url: 'https://zoom.us/j/123456789' },
        wifi: { ssid: 'MiWiFi', password: 'contraseña', security: 'WPA', hidden: false },
        vcard: {
            firstName: 'Ada',
            lastName: 'Lovelace',
            org: 'Analytical Engines',
            title: 'Matemática',
            phone: '+573001112233',
            email: 'ada@example.com',
            url: 'https://example.com',
            address: 'Londres, Reino Unido',
            note: 'Pionera de la computación',
        },
        event: {
            title: 'Demo Toolsbox',
            location: 'Online',
            description: 'Presentación de herramientas',
            start: '2025-01-10T10:00',
            end: '2025-01-10T11:00',
        },
    },
    size: 360,
    margin: 4,
    errorCorrection: 'M',
    darkColor: '#0b2239',
    lightColor: '#ffffff',
    useGradient: true,
    gradientType: 'linear',
    gradientStart: '#0b2239',
    gradientEnd: '#00bcd4',
    backgroundColor: '#ffffff',
    frame: false,
    frameColor: '#ffffff',
    framePadding: 16,
    logoUrl: '',
});

const canvasRef = ref(null);
const downloadUrl = ref('');
const copied = ref(false);
const errorMessage = ref('');
const errorCorrectionOptions = [
    { value: 'L', label: 'L (baja, más datos)' },
    { value: 'M', label: 'M (media)' },
    { value: 'Q', label: 'Q (alta)' },
    { value: 'H', label: 'H (máxima precisión)' },
];

function buildDataString() {
    const t = form.value.type;
    const d = form.value.data;
    switch (t) {
        case 'url':
            return d.url || '';
        case 'text':
            return d.text || '';
        case 'email':
            return `MATMSG:TO:${d.email.to};SUB:${d.email.subject};BODY:${d.email.body};;`;
        case 'location':
            if (d.location.lat && d.location.lng) return `geo:${d.location.lat},${d.location.lng}`;
            return d.location.query ? `geo:0,0?q=${encodeURIComponent(d.location.query)}` : '';
        case 'phone':
            return d.phone ? `tel:${d.phone}` : '';
        case 'sms':
            return d.sms.number ? `SMSTO:${d.sms.number}:${d.sms.message || ''}` : '';
        case 'whatsapp':
            return d.whatsapp.number ? `https://wa.me/${d.whatsapp.number.replace(/\D/g, '')}?text=${encodeURIComponent(d.whatsapp.message || '')}` : '';
        case 'zoom':
            return d.zoom.url || '';
        case 'wifi':
            return `WIFI:T:${d.wifi.security || 'WPA'};S:${escapeWifi(d.wifi.ssid)};P:${escapeWifi(d.wifi.password)};${d.wifi.hidden ? 'H:true;' : ''};`;
        case 'vcard':
            return `BEGIN:VCARD\nVERSION:3.0\nN:${d.vcard.lastName};${d.vcard.firstName};;;\nFN:${d.vcard.firstName} ${d.vcard.lastName}\nORG:${d.vcard.org}\nTITLE:${d.vcard.title}\nTEL;TYPE=CELL:${d.vcard.phone}\nEMAIL:${d.vcard.email}\nURL:${d.vcard.url}\nADR;TYPE=HOME:;;${d.vcard.address};;;;\nNOTE:${d.vcard.note}\nEND:VCARD`;
        case 'event':
            return `BEGIN:VEVENT\nSUMMARY:${d.event.title}\nLOCATION:${d.event.location}\nDESCRIPTION:${d.event.description}\nDTSTART:${formatDateICS(d.event.start)}\nDTEND:${formatDateICS(d.event.end)}\nEND:VEVENT`;
        default:
            return '';
    }
}

function escapeWifi(value) {
    return (value || '').replace(/([\\;,:"])/g, '\\$1');
}

function formatDateICS(value) {
    if (!value) return '';
    const date = new Date(value);
    const pad = (n) => `${n}`.padStart(2, '0');
    return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

let drawId = 0;

function showQrError(message) {
    errorMessage.value = message;
    // Sin esto se podría descargar el código anterior creyendo que es el nuevo.
    canvasRef.value.width = 0;
    downloadUrl.value = '';
}

async function generateQr() {
    drawId++;
    errorMessage.value = '';
    const data = buildDataString();
    if (!data) {
        showQrError('Completa los datos del código antes de generarlo.');
        return;
    }

    const { default: QRCode } = await import('qrcode');
    try {
        // Con un logo encima hace falta la máxima corrección de errores para que siga siendo legible.
        const errorCorrectionLevel = form.value.logoUrl ? 'H' : form.value.errorCorrection;
        drawQr(QRCode.create(data, { errorCorrectionLevel }).modules);
    } catch (error) {
        console.error(error);
        showQrError('El contenido es demasiado largo para un código QR. Acórtalo o usa la corrección L.');
    }
}

function drawQr(modules) {
    const margin = Math.max(0, Number(form.value.margin) || 0);
    const moduleCount = modules.size;
    const totalModules = moduleCount + margin * 2;
    // Módulos de píxeles enteros y nunca menores de 4 px: un código muy denso sale más grande, pero se puede leer.
    const requestedSize = Math.max(180, Number(form.value.size) || 320);
    const moduleSize = Math.max(4, Math.floor(requestedSize / totalModules));
    const size = Math.max(requestedSize, moduleSize * totalModules);
    const framePadding = form.value.frame ? Math.max(6, Number(form.value.framePadding) || 0) : 0;
    const totalSize = size + framePadding * 2;

    const canvas = canvasRef.value;
    if (!canvas) return;
    canvas.width = totalSize;
    canvas.height = totalSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = form.value.backgroundColor || '#ffffff';
    ctx.fillRect(0, 0, totalSize, totalSize);

    if (form.value.frame) {
        ctx.strokeStyle = form.value.frameColor || '#ffffff';
        ctx.lineWidth = framePadding;
        ctx.strokeRect(framePadding / 2, framePadding / 2, totalSize - framePadding, totalSize - framePadding);
    }

    const offset = framePadding + Math.floor((size - moduleCount * moduleSize) / 2);
    let gradient = null;
    if (form.value.useGradient) {
        gradient =
            form.value.gradientType === 'radial'
                ? ctx.createRadialGradient(totalSize / 2, totalSize / 2, totalSize * 0.1, totalSize / 2, totalSize / 2, totalSize * 0.6)
                : ctx.createLinearGradient(0, 0, totalSize, totalSize);
        gradient.addColorStop(0, form.value.gradientStart || '#000000');
        gradient.addColorStop(1, form.value.gradientEnd || '#000000');
    }

    for (let r = 0; r < moduleCount; r++) {
        for (let c = 0; c < moduleCount; c++) {
            const isDark = modules.get(r, c);
            ctx.fillStyle = isDark ? gradient || form.value.darkColor || '#000000' : form.value.lightColor || '#ffffff';
            ctx.fillRect(offset + c * moduleSize, offset + r * moduleSize, moduleSize, moduleSize);
        }
    }

    if (form.value.logoUrl) {
        const currentDraw = drawId;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            if (currentDraw !== drawId) return;
            const logoSize = size * 0.2;
            const x = (totalSize - logoSize) / 2;
            const y = (totalSize - logoSize) / 2;
            ctx.save();
            ctx.fillStyle = '#ffffffcc';
            ctx.fillRect(x - 6, y - 6, logoSize + 12, logoSize + 12);
            ctx.drawImage(img, x, y, logoSize, logoSize);
            ctx.restore();
            updateDownloadUrl();
        };
        img.onerror = () => {
            if (currentDraw !== drawId) return;
            errorMessage.value = 'No pudimos cargar el logo: su sitio no permite usarlo. El código se generó sin logo.';
            updateDownloadUrl();
        };
        img.src = form.value.logoUrl;
    } else {
        updateDownloadUrl();
    }
}

function updateDownloadUrl() {
    const canvas = canvasRef.value;
    if (!canvas) return;
    canvas.toBlob((blob) => {
        if (!blob) return;
        if (downloadUrl.value) URL.revokeObjectURL(downloadUrl.value);
        downloadUrl.value = URL.createObjectURL(blob);
    });
}

function downloadPng() {
    if (!downloadUrl.value) return;
    const a = document.createElement('a');
    a.href = downloadUrl.value;
    a.download = 'codigo-qr.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
}

function copyPng() {
    const canvas = canvasRef.value;
    if (!canvas || !navigator.clipboard || !window.ClipboardItem) return;
    canvas.toBlob((blob) => {
        if (!blob) return;
        navigator.clipboard
            .write([new ClipboardItem({ 'image/png': blob })])
            .then(() => {
                copied.value = true;
                setTimeout(() => (copied.value = false), 1500);
            })
            .catch((error) => console.error(error));
    });
}

const typeOptions = [
    { value: 'url', label: 'Enlace' },
    { value: 'text', label: 'Texto' },
    { value: 'email', label: 'Correo' },
    { value: 'location', label: 'Ubicación' },
    { value: 'phone', label: 'Teléfono' },
    { value: 'sms', label: 'SMS' },
    { value: 'whatsapp', label: 'WhatsApp' },
    { value: 'zoom', label: 'Zoom' },
    { value: 'wifi', label: 'WiFi' },
    { value: 'vcard', label: 'vCard' },
    { value: 'event', label: 'Evento' },
];

// La vista previa se actualiza sola mientras se edita.
let previewTimer = null;
watch(
    form,
    () => {
        clearTimeout(previewTimer);
        previewTimer = setTimeout(generateQr, 250);
    },
    { deep: true }
);
onBeforeUnmount(() => clearTimeout(previewTimer));

onMounted(() => {
    generateQr();
});

onBeforeUnmount(() => {
    if (downloadUrl.value) URL.revokeObjectURL(downloadUrl.value);
});
</script>

<template>
    <div class="tool-page">

        <section class="py-4">
            <div class="container">
                <div class="row g-4">
                    <div class="col-lg-6">
                        <div class="card shadow-sm border-0 h-100">
                            <div class="card-body">
                                <div class="d-flex flex-wrap gap-2 justify-content-between align-items-start mb-3">
                                    <div>
                                        <h2 class="h5 fw-semibold mb-1">Configura tu código QR</h2>
                                        <p class="text-muted small mb-0">Elige el tipo de contenido y estilo.</p>
                                    </div>
                                    <button class="btn btn-outline-secondary btn-sm" type="button" @click="generateQr">Generar</button>
                                </div>

                                <div class="mb-3">
                                    <label for="qr-generator-campo-1" class="form-label small fw-semibold">Tipo de QR</label>
                                    <select id="qr-generator-campo-1" class="form-select" v-model="form.type">
                                        <option v-for="opt in typeOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                                    </select>
                                </div>

                                <div v-if="form.type === 'url'" class="mb-3">
                                    <label for="qr-generator-campo-2" class="form-label small fw-semibold">Enlace de destino</label>
                                    <input id="qr-generator-campo-2" type="url" class="form-control" v-model="form.data.url" />
                                </div>

                                <div v-if="form.type === 'text'" class="mb-3">
                                    <label for="qr-generator-campo-3" class="form-label small fw-semibold">Texto</label>
                                    <textarea id="qr-generator-campo-3" class="form-control" rows="2" v-model="form.data.text"></textarea>
                                </div>

                                <div v-if="form.type === 'email'" class="row g-3 mb-3">
                                    <div class="col-12">
                                        <label for="qr-generator-campo-4" class="form-label small fw-semibold">Correo destinatario</label>
                                        <input id="qr-generator-campo-4" type="email" class="form-control" v-model="form.data.email.to" />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-5" class="form-label small fw-semibold">Asunto</label>
                                        <input id="qr-generator-campo-5" type="text" class="form-control" v-model="form.data.email.subject" />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-6" class="form-label small fw-semibold">Mensaje</label>
                                        <input id="qr-generator-campo-6" type="text" class="form-control" v-model="form.data.email.body" />
                                    </div>
                                </div>

                                <div v-if="form.type === 'location'" class="row g-3 mb-3">
                                    <div class="col-12">
                                        <label for="qr-generator-campo-7" class="form-label small fw-semibold">Dirección o lugar</label>
                                        <input id="qr-generator-campo-7" type="text" class="form-control" v-model="form.data.location.query" />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-8" class="form-label small fw-semibold">Latitud (opcional)</label>
                                        <input id="qr-generator-campo-8" type="text" class="form-control" v-model="form.data.location.lat" />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-9" class="form-label small fw-semibold">Longitud (opcional)</label>
                                        <input id="qr-generator-campo-9" type="text" class="form-control" v-model="form.data.location.lng" />
                                    </div>
                                </div>

                                <div v-if="form.type === 'phone'" class="mb-3">
                                    <label for="qr-generator-campo-10" class="form-label small fw-semibold">Teléfono</label>
                                    <input id="qr-generator-campo-10" type="text" class="form-control" v-model="form.data.phone" />
                                </div>

                                <div v-if="form.type === 'sms'" class="row g-3 mb-3">
                                    <div class="col-6">
                                        <label for="qr-generator-campo-11" class="form-label small fw-semibold">Número</label>
                                        <input id="qr-generator-campo-11" type="text" class="form-control" v-model="form.data.sms.number" />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-12" class="form-label small fw-semibold">Mensaje</label>
                                        <input id="qr-generator-campo-12" type="text" class="form-control" v-model="form.data.sms.message" />
                                    </div>
                                </div>

                                <div v-if="form.type === 'whatsapp'" class="row g-3 mb-3">
                                    <div class="col-6">
                                        <label for="qr-generator-campo-13" class="form-label small fw-semibold">Número</label>
                                        <input id="qr-generator-campo-13" type="text" class="form-control" v-model="form.data.whatsapp.number" />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-14" class="form-label small fw-semibold">Mensaje</label>
                                        <input id="qr-generator-campo-14" type="text" class="form-control" v-model="form.data.whatsapp.message" />
                                    </div>
                                </div>

                                <div v-if="form.type === 'zoom'" class="mb-3">
                                    <label for="qr-generator-campo-15" class="form-label small fw-semibold">Enlace de Zoom</label>
                                    <input id="qr-generator-campo-15" type="url" class="form-control" v-model="form.data.zoom.url" />
                                </div>

                                <div v-if="form.type === 'wifi'" class="row g-3 mb-3">
                                    <div class="col-6">
                                        <label for="qr-generator-campo-16" class="form-label small fw-semibold">SSID</label>
                                        <input id="qr-generator-campo-16" type="text" class="form-control" v-model="form.data.wifi.ssid" />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-17" class="form-label small fw-semibold">Password</label>
                                        <input id="qr-generator-campo-17" type="text" class="form-control" v-model="form.data.wifi.password" data-share-skip />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-18" class="form-label small fw-semibold">Seguridad</label>
                                        <select id="qr-generator-campo-18" class="form-select" v-model="form.data.wifi.security">
                                            <option value="WPA">WPA/WPA2</option>
                                            <option value="WEP">WEP</option>
                                            <option value="nopass">Sin contraseña</option>
                                        </select>
                                    </div>
                                    <div class="col-6 d-flex align-items-center">
                                        <div class="form-check mt-3">
                                            <input class="form-check-input" type="checkbox" v-model="form.data.wifi.hidden" id="hiddenWifi" />
                                            <label class="form-check-label small" for="hiddenWifi">Red oculta</label>
                                        </div>
                                    </div>
                                </div>

                                <div v-if="form.type === 'vcard'" class="row g-3 mb-3">
                                    <div class="col-6">
                                        <label for="qr-generator-campo-19" class="form-label small fw-semibold">Nombre</label>
                                        <input id="qr-generator-campo-19" type="text" class="form-control" v-model="form.data.vcard.firstName" />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-20" class="form-label small fw-semibold">Apellido</label>
                                        <input id="qr-generator-campo-20" type="text" class="form-control" v-model="form.data.vcard.lastName" />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-21" class="form-label small fw-semibold">Teléfono</label>
                                        <input id="qr-generator-campo-21" type="text" class="form-control" v-model="form.data.vcard.phone" />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-22" class="form-label small fw-semibold">Correo</label>
                                        <input id="qr-generator-campo-22" type="email" class="form-control" v-model="form.data.vcard.email" />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-23" class="form-label small fw-semibold">Empresa</label>
                                        <input id="qr-generator-campo-23" type="text" class="form-control" v-model="form.data.vcard.org" />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-24" class="form-label small fw-semibold">Cargo</label>
                                        <input id="qr-generator-campo-24" type="text" class="form-control" v-model="form.data.vcard.title" />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-25" class="form-label small fw-semibold">Sitio web</label>
                                        <input id="qr-generator-campo-25" type="url" class="form-control" v-model="form.data.vcard.url" />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-26" class="form-label small fw-semibold">Dirección</label>
                                        <input id="qr-generator-campo-26" type="text" class="form-control" v-model="form.data.vcard.address" />
                                    </div>
                                    <div class="col-12">
                                        <label for="qr-generator-campo-27" class="form-label small fw-semibold">Nota</label>
                                        <textarea id="qr-generator-campo-27" class="form-control" rows="2" v-model="form.data.vcard.note"></textarea>
                                    </div>
                                </div>

                                <div v-if="form.type === 'event'" class="row g-3 mb-3">
                                    <div class="col-6">
                                        <label for="qr-generator-campo-28" class="form-label small fw-semibold">Título</label>
                                        <input id="qr-generator-campo-28" type="text" class="form-control" v-model="form.data.event.title" />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-29" class="form-label small fw-semibold">Lugar</label>
                                        <input id="qr-generator-campo-29" type="text" class="form-control" v-model="form.data.event.location" />
                                    </div>
                                    <div class="col-12">
                                        <label for="qr-generator-campo-30" class="form-label small fw-semibold">Descripción</label>
                                        <textarea id="qr-generator-campo-30" class="form-control" rows="2" v-model="form.data.event.description"></textarea>
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-31" class="form-label small fw-semibold">Inicio</label>
                                        <input id="qr-generator-campo-31" type="datetime-local" class="form-control" v-model="form.data.event.start" />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-32" class="form-label small fw-semibold">Fin</label>
                                        <input id="qr-generator-campo-32" type="datetime-local" class="form-control" v-model="form.data.event.end" />
                                    </div>
                                </div>

                                <div class="row g-3 mb-3">
                                    <div class="col-6">
                                        <label for="qr-generator-campo-33" class="form-label small fw-semibold">Tamaño (px)</label>
                                        <input id="qr-generator-campo-33" type="number" class="form-control" v-model.number="form.size" min="180" max="1024" />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-34" class="form-label small fw-semibold">Margen (módulos)</label>
                                        <input id="qr-generator-campo-34" type="number" class="form-control" v-model.number="form.margin" min="0" max="12" />
                                    </div>
                                </div>

                                <div class="row g-3 mb-3">
                                    <div class="col-6">
                                        <label for="qr-generator-campo-35" class="form-label small fw-semibold">Precisión</label>
                                        <select id="qr-generator-campo-35" class="form-select" v-model="form.errorCorrection">
                                            <option v-for="opt in errorCorrectionOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                                        </select>
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-36" class="form-label small fw-semibold">Color de fondo</label>
                                        <input id="qr-generator-campo-36" type="color" class="form-control form-control-color" v-model="form.backgroundColor" />
                                    </div>
                                </div>

                                <div class="row g-3 mb-3">
                                    <div class="col-6">
                                        <label for="qr-generator-campo-37" class="form-label small fw-semibold">Color principal</label>
                                        <input id="qr-generator-campo-37" type="color" class="form-control form-control-color" v-model="form.darkColor" />
                                    </div>
                                    <div class="col-6">
                                        <label for="qr-generator-campo-38" class="form-label small fw-semibold">Color claro</label>
                                        <input id="qr-generator-campo-38" type="color" class="form-control form-control-color" v-model="form.lightColor" />
                                    </div>
                                </div>

                                <div class="mb-3">
                                    <div class="form-check form-switch">
                                        <input class="form-check-input" type="checkbox" v-model="form.useGradient" id="useGradient" />
                                        <label class="form-check-label small" for="useGradient">Usar degradado</label>
                                    </div>
                                    <div v-if="form.useGradient" class="row g-3 mt-2">
                                        <div class="col-6">
                                            <label for="qr-generator-campo-39" class="form-label small fw-semibold">Color inicio</label>
                                            <input id="qr-generator-campo-39" type="color" class="form-control form-control-color" v-model="form.gradientStart" />
                                        </div>
                                        <div class="col-6">
                                            <label for="qr-generator-campo-40" class="form-label small fw-semibold">Color fin</label>
                                            <input id="qr-generator-campo-40" type="color" class="form-control form-control-color" v-model="form.gradientEnd" />
                                        </div>
                                        <div class="col-12">
                                            <label for="qr-generator-campo-41" class="form-label small fw-semibold">Tipo</label>
                                            <select id="qr-generator-campo-41" class="form-select" v-model="form.gradientType">
                                                <option value="linear">Lineal</option>
                                                <option value="radial">Radial</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                <div class="mb-3">
                                    <label for="qr-generator-campo-42" class="form-label small fw-semibold">Logo dentro del QR (URL)</label>
                                    <input id="qr-generator-campo-42" type="url" class="form-control" v-model="form.logoUrl" placeholder="https://..." />
                                </div>

                                <div class="row g-3 mb-3">
                                    <div class="col-6">
                                        <div class="form-check form-switch">
                                            <input class="form-check-input" type="checkbox" v-model="form.frame" id="frameCheck" />
                                            <label class="form-check-label small" for="frameCheck">Agregar marco</label>
                                        </div>
                                    </div>
                                    <div class="col-6" v-if="form.frame">
                                        <label for="qr-generator-campo-43" class="form-label small fw-semibold">Color marco</label>
                                        <input id="qr-generator-campo-43" type="color" class="form-control form-control-color" v-model="form.frameColor" />
                                    </div>
                                    <div class="col-12" v-if="form.frame">
                                        <label for="qr-generator-campo-44" class="form-label small fw-semibold">Grosor marco (px)</label>
                                        <input id="qr-generator-campo-44" type="number" class="form-control" v-model.number="form.framePadding" min="6" max="60" />
                                    </div>
                                </div>

                                <button class="btn btn-primary w-100" type="button" @click="generateQr">Generar código QR</button>
                                <div v-if="errorMessage" class="alert alert-danger small mt-3 mb-0" role="alert">{{ errorMessage }}</div>
                            </div>
                        </div>
                    </div>

                    <div class="col-lg-6">
                        <div class="card shadow-sm border-0 preview-card">
                            <div class="card-body d-flex flex-column">
                                <div class="d-flex flex-wrap gap-2 justify-content-between align-items-start mb-3">
                                    <div>
                                        <h2 class="h5 fw-semibold mb-1">Vista previa</h2>
                                        <p class="text-muted small mb-0">Personaliza y descarga tu QR.</p>
                                    </div>
                                    <div class="d-flex gap-2 align-items-center">
                                        <button class="btn btn-outline-primary btn-sm" type="button" @click="copyPng" :disabled="!downloadUrl">
                                            {{ copied ? 'Copiado' : 'Copiar' }}
                                        </button>
                                        <button class="btn btn-outline-success btn-sm" type="button" @click="downloadPng" :disabled="!downloadUrl">
                                            Descargar
                                        </button>
                                    </div>
                                </div>

                                <div class="qr-preview mb-3 d-flex justify-content-center align-items-center flex-grow-1">
                                    <canvas ref="canvasRef" class="img-fluid shadow-sm"></canvas>
                                </div>

                                <p class="text-muted small mb-0">Todo se genera en tu navegador. No almacenamos tu información.</p>
                            </div>
                        </div>
                    </div>
                </div>

            </div>
        </section>
    </div>
</template>

<style scoped>
.qr-preview {
    min-height: 360px;
    background: #f8f9fa;
    border-radius: 12px;
    padding: 16px;
}

canvas {
    max-width: 100%;
    height: auto;
}
</style>
