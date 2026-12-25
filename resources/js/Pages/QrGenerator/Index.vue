<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { contrast, luminance } from '@/lib/color';
import { createZip, downloadBlob, downloadText } from '@/lib/files';
import { createCanvas, exportCanvas, loadImage } from '@/lib/images';
import { buildContent, buildQrSvg, contentTypes, drawSvg } from '@/lib/qr';
import DropZone from '@/Components/DropZone.vue';
import Segmented from '@/Components/Segmented.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const mode = ref('one'); // one | many
const type = ref('url');
const data = reactive({
    url: 'https://toolsbox.codwelt.com', text: '', waNumber: '', waMessage: '',
    ssid: '', password: '', security: 'WPA', hidden: false,
    firstName: '', lastName: '', mobile: '', workPhone: '', cardEmail: '', cardUrl: '', org: '', jobTitle: '', address: '', note: '',
    emailTo: '', emailSubject: '', emailBody: '', phone: '', smsNumber: '', smsMessage: '',
    place: '', lat: '', lng: '', eventTitle: '', eventStart: '', eventEnd: '', eventPlace: '', eventNotes: '',
});
const style = reactive({
    shape: 'square', eyeShape: 'square', color: '#062a33', customEyes: false, eyeColor: '#0a6b75',
    useGradient: false, gradientType: 'linear', gradientTo: '#0a6b75', transparent: false, background: '#ffffff',
    margin: 4, size: 1000, errorCorrection: 'M', logoSize: 22, caption: '', captionBackground: '#062a33', captionColor: '#ffffff',
});
const many = ref('');
const logo = ref('');
const logoName = ref('');

const currentType = computed(() => contentTypes.find((item) => item.value === type.value));
const fields = computed(() => currentType.value.fields.filter(({ unless }) => !unless || data[unless[0]] !== unless[1]));
const lines = computed(() => many.value.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 500));
const content = computed(() => (mode.value === 'one' ? buildContent(type.value, data) : lines.value[0] || ''));

const themes = [
    { name: 'Clásico', shape: 'square', eyeShape: 'square', color: '#000000', useGradient: false, customEyes: false, background: '#ffffff' },
    { name: 'Suave', shape: 'rounded', eyeShape: 'rounded', color: '#062a33', useGradient: true, gradientTo: '#0a6b75', customEyes: false, background: '#ffffff' },
    { name: 'Puntos', shape: 'dots', eyeShape: 'circle', color: '#1e3a8a', useGradient: false, customEyes: true, eyeColor: '#be123c', background: '#ffffff' },
    { name: 'Cálido', shape: 'rounded', eyeShape: 'rounded', color: '#7c2d12', useGradient: true, gradientTo: '#b45309', customEyes: false, background: '#fffbeb' },
];

const view = ref(null);
const error = ref('');
const check = ref(''); // '' | ok | fail
const status = ref('');
const isReady = ref(false);
const isWorking = ref(false);
let logoImage = null;
let renderId = 0;

const warning = computed(() => {
    const paper = style.transparent ? '#ffffff' : style.background;
    const inks = [style.color, style.useGradient && style.gradientTo, style.customEyes && style.eyeColor].filter(Boolean);
    if (inks.some((ink) => luminance(ink) > luminance(paper))) return 'El código es más claro que el fondo. Muchas cámaras no leen los códigos invertidos.';
    if (inks.some((ink) => contrast(ink, paper) < 4)) return 'Hay poco contraste entre el código y el fondo. Usa un color más oscuro.';
    return '';
});

async function openLogo([file]) {
    try {
        const { image, width, height, release } = await loadImage(file);
        const ratio = Math.min(1, 512 / Math.max(width, height));
        const { canvas, context } = createCanvas(width * ratio, height * ratio);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        release();
        logoImage = canvas;
        logo.value = canvas.toDataURL('image/png');
        logoName.value = file.name;
        error.value = '';
    } catch {
        error.value = 'No pudimos leer el logo. Puede estar dañado.';
    }
}

function removeLogo() {
    logo.value = '';
    logoName.value = '';
    logoImage = null;
}

async function build(text) {
    const { default: QRCode } = await import('qrcode');
    // Con un logo encima hace falta la máxima corrección de errores para que siga siendo legible.
    const { modules } = QRCode.create(text, { errorCorrectionLevel: logo.value ? 'H' : style.errorCorrection });
    return buildQrSvg(modules, {
        margin: Math.min(12, Math.max(0, Math.round(style.margin) || 0)),
        shape: style.shape,
        eyeShape: style.eyeShape,
        color: style.color,
        eyeColor: style.customEyes ? style.eyeColor : '',
        gradient: style.useGradient ? { type: style.gradientType, from: style.color, to: style.gradientTo } : null,
        background: style.transparent ? '' : style.background,
        logo: logo.value,
        logoSize: style.logoSize,
        caption: style.caption.trim(),
        captionBackground: style.captionBackground,
        captionColor: style.captionColor,
    });
}

async function rasterize(code, requested) {
    // Módulos de píxeles enteros y nunca menores de 4 px: un código muy denso sale más grande, pero se puede leer.
    const unit = Math.max(4, Math.round(Math.min(4000, Math.max(100, requested || 0)) / code.width));
    const width = unit * code.width;
    const image = await drawSvg(code.svg(false, width));
    const { canvas, context } = createCanvas(width, Math.round(unit * code.height));
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (code.logoBox && logoImage) {
        const box = code.logoBox.size * unit;
        const ratio = Math.min(box / logoImage.width, box / logoImage.height);
        const [w, h] = [logoImage.width * ratio, logoImage.height * ratio];
        context.drawImage(logoImage, code.logoBox.x * unit + (box - w) / 2, code.logoBox.y * unit + (box - h) / 2, w, h);
    }
    return canvas;
}

/** Lee el código generado con un decodificador real, para avisar si el diseño lo dejó ilegible. */
async function verify(canvas, expected, code) {
    const { default: jsQR } = await import('jsqr');
    // Se prueba a varias distancias, como al acercar o alejar la cámara.
    return [8, 5, 14].some((unit) => {
        const { canvas: flat, context } = createCanvas(code.width * unit, code.height * unit);
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, flat.width, flat.height);
        context.drawImage(canvas, 0, 0, flat.width, flat.height);
        const pixels = context.getImageData(0, 0, flat.width, flat.height);
        return jsQR(pixels.data, flat.width, flat.height, { inversionAttempts: 'dontInvert' })?.data === expected;
    });
}

function clearView() {
    // Sin esto se podría descargar el código anterior creyendo que es el nuevo.
    if (view.value) view.value.width = 0;
    isReady.value = false;
    check.value = '';
}

const isTooLong = (reason) => /too big|too long|amount of data/i.test(reason?.message || '');

async function render() {
    const id = ++renderId;
    const text = content.value;
    error.value = '';
    if (!text) {
        clearView();
        return;
    }
    try {
        const code = await build(text);
        const canvas = await rasterize(code, 640);
        if (id !== renderId || !view.value) return;
        view.value.width = canvas.width;
        view.value.height = canvas.height;
        view.value.getContext('2d').drawImage(canvas, 0, 0);
        isReady.value = true;
        const readable = await verify(canvas, text, code);
        if (id === renderId) check.value = readable ? 'ok' : 'fail';
    } catch (reason) {
        if (id !== renderId) return;
        clearView();
        error.value = isTooLong(reason) ? 'El contenido es demasiado largo para un código QR. Acórtalo o usa la corrección L.' : 'No se pudo generar el código.';
    }
}

let timer;
watch([type, mode, data, style, many, logo], () => {
    clearTimeout(timer);
    timer = setTimeout(render, 200);
}, { deep: true });
onMounted(render);
onBeforeUnmount(() => clearTimeout(timer));

async function download(format) {
    isWorking.value = true;
    status.value = '';
    try {
        const code = await build(content.value);
        if (format === 'svg') downloadText(code.svg(true, style.size), 'codigo-qr.svg', 'image/svg+xml');
        else {
            const { blob, extension } = await exportCanvas(await rasterize(code, style.size), format, 1);
            downloadBlob(blob, `codigo-qr.${extension}`);
        }
    } catch {
        error.value = 'No se pudo crear el archivo.';
    } finally {
        isWorking.value = false;
    }
}

async function copyImage() {
    try {
        const png = build(content.value).then((code) => rasterize(code, style.size)).then((canvas) => exportCanvas(canvas, 'image/png', 1)).then(({ blob }) => blob);
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
        status.value = 'Imagen copiada.';
    } catch {
        status.value = 'Tu navegador no permitió copiar. Usa Descargar.';
    }
}

async function downloadMany(format) {
    isWorking.value = true;
    status.value = '';
    try {
        const items = [];
        for (const [index, line] of lines.value.entries()) {
            const code = await build(line);
            const blob = format === 'svg' ? new Blob([code.svg(true, style.size)], { type: 'image/svg+xml' }) : (await exportCanvas(await rasterize(code, style.size), 'image/png', 1)).blob;
            const label = line.replace(/^https?:\/\//, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40);
            items.push({ name: `${String(index + 1).padStart(3, '0')}-${label || 'qr'}.${format}`, blob });
            status.value = `Creando ${index + 1} de ${lines.value.length}...`;
        }
        downloadBlob(await createZip(items), 'codigos-qr.zip');
        status.value = `ZIP listo con ${items.length} códigos.`;
    } catch (reason) {
        error.value = isTooLong(reason) ? 'Una de las líneas es demasiado larga para un código QR.' : 'No se pudo crear el ZIP.';
        status.value = '';
    } finally {
        isWorking.value = false;
    }
}
</script>

<template>
    <div class="tool-page">
        <div class="container py-4">
            <div class="row g-4">
                <div class="col-lg-7 d-grid gap-4 align-content-start">
                    <section class="card shadow-sm border-0">
                        <div class="card-body p-4 d-grid gap-3">
                            <div class="d-flex flex-wrap gap-2 justify-content-between align-items-center">
                                <h2 class="h5 mb-0">1. Contenido</h2>
                                <div style="width: 15rem"><Segmented v-model="mode" label="Cantidad de códigos" :options="[['one', 'Un código'], ['many', 'Varios']]" /></div>
                            </div>
                            <template v-if="mode === 'one'">
                                <Segmented v-model="type" label="Tipo de QR" wrap :options="contentTypes.map((item) => [item.value, item.label])" />
                                <div class="row g-3">
                                    <div v-for="field in fields" :key="field.key" :class="field.half ? 'col-sm-6' : 'col-12'">
                                        <div v-if="field.type === 'checkbox'" class="form-check">
                                            <input :id="`qr-${field.key}`" v-model="data[field.key]" type="checkbox" class="form-check-input" />
                                            <label :for="`qr-${field.key}`" class="form-check-label">{{ field.label }}</label>
                                        </div>
                                        <template v-else>
                                            <label :for="`qr-${field.key}`" class="form-label small fw-semibold">{{ field.label }}</label>
                                            <select v-if="field.options" :id="`qr-${field.key}`" v-model="data[field.key]" class="form-select">
                                                <option v-for="[value, label] in field.options" :key="value" :value="value">{{ label }}</option>
                                            </select>
                                            <textarea v-else-if="field.type === 'textarea'" :id="`qr-${field.key}`" v-model="data[field.key]" class="form-control" rows="3"></textarea>
                                            <input v-else :id="`qr-${field.key}`" v-model="data[field.key]" :type="field.type || 'text'" :placeholder="field.placeholder" :data-share-skip="field.secret || null" class="form-control" autocomplete="off" />
                                        </template>
                                    </div>
                                </div>
                            </template>
                            <div v-else>
                                <label for="qr-many" class="form-label small fw-semibold">Un enlace o texto por línea (hasta 500)</label>
                                <textarea id="qr-many" v-model="many" class="form-control" rows="7" placeholder="https://mitienda.com/producto-1&#10;https://mitienda.com/producto-2"></textarea>
                                <p class="small text-muted mt-1 mb-0">Todos llevan el mismo diseño. La vista previa muestra el primero.</p>
                            </div>
                        </div>
                    </section>

                    <section class="card shadow-sm border-0">
                        <div class="card-body p-4 d-grid gap-3">
                            <h2 class="h5 mb-0">2. Diseño</h2>
                            <div class="d-flex flex-wrap gap-2">
                                <button v-for="{ name, ...values } in themes" :key="name" type="button" class="btn btn-sm btn-outline-secondary" @click="Object.assign(style, values, { transparent: false })">{{ name }}</button>
                            </div>
                            <div class="row g-3">
                                <div class="col-sm-6">
                                    <label for="qr-shape" class="form-label small fw-semibold">Forma de los puntos</label>
                                    <select id="qr-shape" v-model="style.shape" class="form-select">
                                        <option value="square">Cuadrados</option>
                                        <option value="rounded">Redondeados</option>
                                        <option value="dots">Círculos</option>
                                    </select>
                                </div>
                                <div class="col-sm-6">
                                    <label for="qr-eyes" class="form-label small fw-semibold">Forma de las esquinas</label>
                                    <select id="qr-eyes" v-model="style.eyeShape" class="form-select">
                                        <option value="square">Cuadradas</option>
                                        <option value="rounded">Redondeadas</option>
                                        <option value="circle">Circulares</option>
                                    </select>
                                </div>
                            </div>
                            <div class="d-grid gap-2">
                                <div class="color-row">
                                    <label for="qr-color">Color del código</label>
                                    <input id="qr-color" v-model="style.color" type="color" class="form-control form-control-color" />
                                </div>
                                <div class="color-row">
                                    <div class="form-check"><input id="qr-gradient" v-model="style.useGradient" class="form-check-input" type="checkbox" /><label for="qr-gradient" class="form-check-label">Degradado hacia</label></div>
                                    <select v-if="style.useGradient" id="qr-gradient-type" v-model="style.gradientType" class="form-select form-select-sm w-auto" aria-label="Tipo de degradado">
                                        <option value="linear">Lineal</option>
                                        <option value="radial">Radial</option>
                                    </select>
                                    <input id="qr-gradient-to" v-model="style.gradientTo" type="color" class="form-control form-control-color" aria-label="Color final del degradado" :disabled="!style.useGradient" />
                                </div>
                                <div class="color-row">
                                    <div class="form-check"><input id="qr-custom-eyes" v-model="style.customEyes" class="form-check-input" type="checkbox" /><label for="qr-custom-eyes" class="form-check-label">Otro color en las esquinas</label></div>
                                    <input id="qr-eye-color" v-model="style.eyeColor" type="color" class="form-control form-control-color" aria-label="Color de las esquinas" :disabled="!style.customEyes" />
                                </div>
                                <div class="color-row">
                                    <span>Fondo</span>
                                    <div class="form-check"><input id="qr-transparent" v-model="style.transparent" class="form-check-input" type="checkbox" /><label for="qr-transparent" class="form-check-label">Transparente</label></div>
                                    <input id="qr-background" v-model="style.background" type="color" class="form-control form-control-color" aria-label="Color de fondo" :disabled="style.transparent" />
                                </div>
                            </div>
                            <div>
                                <DropZone compact :title="logoName || 'Agregar tu logo al centro'" hint="PNG, JPG o SVG" @files="openLogo" />
                                <div v-if="logo" class="d-flex align-items-center gap-3 mt-2">
                                    <div class="flex-grow-1">
                                        <label for="qr-logo-size" class="form-label small mb-0">Tamaño del logo: {{ style.logoSize }} %</label>
                                        <input id="qr-logo-size" v-model.number="style.logoSize" type="range" class="form-range" min="12" max="28" />
                                    </div>
                                    <button type="button" class="btn btn-sm btn-outline-secondary" @click="removeLogo">Quitar logo</button>
                                </div>
                            </div>
                            <div class="row g-3 align-items-end">
                                <div class="col">
                                    <label for="qr-caption" class="form-label small fw-semibold">Texto debajo (opcional)</label>
                                    <input id="qr-caption" v-model="style.caption" type="text" class="form-control" maxlength="40" placeholder="Escanéame" />
                                </div>
                                <div v-if="style.caption" class="col-auto d-flex gap-2">
                                    <input id="qr-caption-bg" v-model="style.captionBackground" type="color" class="form-control form-control-color" aria-label="Fondo del texto" />
                                    <input id="qr-caption-color" v-model="style.captionColor" type="color" class="form-control form-control-color" aria-label="Color del texto" />
                                </div>
                            </div>
                            <div class="row g-3">
                                <div class="col-sm-4">
                                    <label for="qr-size" class="form-label small fw-semibold">Ancho en PNG (px)</label>
                                    <input id="qr-size" v-model.number="style.size" type="number" class="form-control" min="100" max="4000" />
                                </div>
                                <div class="col-sm-4">
                                    <label for="qr-margin" class="form-label small fw-semibold">Margen (módulos)</label>
                                    <input id="qr-margin" v-model.number="style.margin" type="number" class="form-control" min="0" max="12" />
                                </div>
                                <div class="col-sm-4">
                                    <label for="qr-correction" class="form-label small fw-semibold">Corrección de errores</label>
                                    <select id="qr-correction" v-model="style.errorCorrection" class="form-select" :disabled="Boolean(logo)">
                                        <option value="L">L (más datos)</option>
                                        <option value="M">M (normal)</option>
                                        <option value="Q">Q (alta)</option>
                                        <option value="H">H (máxima)</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                    </section>
                </div>

                <div class="col-lg-5">
                    <section class="card shadow-sm border-0 preview-card">
                        <div class="card-body p-4">
                            <h2 class="h5 mb-3">Tu código QR</h2>
                            <div class="qr-stage" :class="{ checkerboard: style.transparent }">
                                <canvas v-show="isReady" ref="view" role="img" aria-label="Código QR generado"></canvas>
                                <p v-if="!isReady && !error" class="text-muted text-center mb-0">Completa los datos y el código aparecerá aquí.</p>
                            </div>
                            <div aria-live="polite">
                                <p v-if="check === 'ok'" class="text-success small fw-semibold mt-3 mb-0">✓ Comprobado: el código se lee bien.</p>
                                <div v-else-if="check === 'fail'" class="alert alert-warning small mt-3 mb-0">No logramos leer este diseño. Usa más contraste, un logo más pequeño o más margen.</div>
                                <div v-if="warning && check !== 'fail'" class="alert alert-warning small mt-2 mb-0">{{ warning }}</div>
                                <div v-if="error" class="alert alert-danger small mt-3 mb-0" role="alert">{{ error }}</div>
                            </div>
                            <div v-if="mode === 'one'" class="d-grid gap-2 mt-3">
                                <button type="button" class="btn btn-primary" :disabled="!isReady || isWorking" @click="download('image/png')">Descargar PNG</button>
                                <div class="d-flex gap-2">
                                    <button type="button" class="btn btn-outline-primary flex-fill" :disabled="!isReady || isWorking" @click="download('svg')">SVG</button>
                                    <button type="button" class="btn btn-outline-primary flex-fill" :disabled="!isReady || isWorking" @click="download('image/jpeg')">JPG</button>
                                    <button type="button" class="btn btn-outline-primary flex-fill" :disabled="!isReady || isWorking" @click="copyImage">Copiar</button>
                                </div>
                                <p class="small text-muted mb-0">Para imprimir en grande usa SVG: no pierde nitidez.</p>
                            </div>
                            <div v-else class="d-flex gap-2 mt-3">
                                <button type="button" class="btn btn-primary flex-fill" :disabled="!lines.length || isWorking" @click="downloadMany('png')">ZIP con {{ lines.length }} PNG</button>
                                <button type="button" class="btn btn-outline-primary flex-fill" :disabled="!lines.length || isWorking" @click="downloadMany('svg')">ZIP con SVG</button>
                            </div>
                            <p v-if="status" class="small mt-2 mb-0" role="status">{{ status }}</p>
                            <p class="small text-muted mt-3 mb-0">Se crea en tu navegador. El código es estático: no caduca ni pasa por nuestro sitio.</p>
                        </div>
                    </section>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.qr-stage {
    display: grid;
    place-items: center;
    min-height: 320px;
    padding: 1rem;
    background-color: #f8fafa;
    border-radius: 0.8rem;
}

.qr-stage canvas {
    max-width: 100%;
    max-height: 440px;
}

.color-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
}

.color-row > :last-child {
    margin-left: auto;
}
</style>
