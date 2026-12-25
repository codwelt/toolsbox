<script setup>
import { computed, nextTick, onMounted, reactive, ref, shallowRef, watch } from 'vue';
import { countries as allCountries } from '@/countries/countries.generated';
import { copyText, downloadBlob, downloadText } from '@/lib/files';
import { normalizeText } from '@/lib/text';
import { buttonHtml, formatMessage, internationalNumber, numberWarning, whatsappLink } from '@/lib/whatsapp';
import Segmented from '@/Components/Segmented.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const collator = new Intl.Collator('es');
const countries = allCountries.filter((country) => country.dialCode).sort((a, b) => collator.compare(a.nameEs, b.nameEs));

const purpose = ref('chat');
const iso = ref('CO');
const phone = ref('');
const message = ref('');
const messageArea = ref(null);
const button = reactive({ text: 'Escríbenos por WhatsApp', kind: 'floating', side: 'right' });
const feedback = ref('');
const qrSvg = ref('');
const pickerOpen = ref(false);
const emojiSearch = ref('');
const emojis = shallowRef([]);

const country = computed(() => countries.find((item) => item.iso2 === iso.value) || countries[0]);
const number = computed(() => (purpose.value === 'chat' ? internationalNumber(phone.value, country.value) : ''));
const warning = computed(() => numberWarning(number.value, country.value));
const ready = computed(() => (purpose.value === 'chat' ? number.value.length >= 8 && number.value.length <= 15 : !!message.value.trim()));
const link = computed(() => (ready.value ? whatsappLink(number.value, message.value) : ''));
const longLink = computed(() => (ready.value ? whatsappLink(number.value, message.value, 'api') : ''));
const code = computed(() => (link.value ? buttonHtml({ link: link.value, text: button.text, floating: button.kind === 'floating', side: button.side }) : ''));
const preview = computed(() => formatMessage(message.value));

const templates = [
    ['Pedir información', 'Hola 👋, me gustaría recibir más información sobre sus productos.'],
    ['Cotizar', 'Hola, vi su página web y quiero una cotización de:\n\n*Producto o servicio:* \n*Cantidad:* '],
    ['Agendar cita', 'Hola, quiero agendar una cita.\n\n*Nombre:* \n*Día y hora:* '],
    ['Hacer un pedido', 'Hola 😊, quiero hacer un pedido:\n\n*Producto:* \n*Dirección de entrega:* '],
    ['Soporte', 'Hola, necesito ayuda con un servicio que tengo activo.\n\n*Problema:* '],
];
const formats = [
    ['*', 'Negrita', 'B', 'fw-bold'],
    ['_', 'Cursiva', 'I', 'fst-italic'],
    ['~', 'Tachado', 'S', 'text-decoration-line-through'],
    ['```', 'Monoespaciado', '</>', 'font-monospace'],
];

const shownEmojis = computed(() => {
    const term = normalizeText(emojiSearch.value);
    return (term ? emojis.value.filter((item) => item.search.includes(term)) : emojis.value).slice(0, 240);
});
async function togglePicker() {
    pickerOpen.value = !pickerOpen.value;
    if (!pickerOpen.value || emojis.value.length) return;
    const { emojiCategories } = await import('@/emoji/emojiLibrary');
    emojis.value = emojiCategories.flatMap((category) => category.emojis.map((emoji) => ({ char: emoji.char, name: emoji.name, search: normalizeText(`${emoji.name} ${emoji.keywords.join(' ')}`) })));
}

function edit(change) {
    const area = messageArea.value;
    const { selectionStart: start, selectionEnd: end } = area;
    const [insert, cursor] = change(message.value.slice(start, end));
    message.value = message.value.slice(0, start) + insert + message.value.slice(end);
    nextTick(() => {
        area.focus();
        area.setSelectionRange(start + cursor, start + cursor);
    });
}
const wrap = (symbol) => edit((selected) => [symbol + selected + symbol, selected ? selected.length + symbol.length * 2 : symbol.length]);
const insert = (text) => edit(() => [text, text.length]);

async function copy(text, label) {
    feedback.value = (await copyText(text)) ? `${label} copiado` : 'No se pudo copiar: selecciona el texto y cópialo a mano';
    setTimeout(() => (feedback.value = ''), 2500);
}

let request = 0;
watch(link, async (value) => {
    const id = ++request;
    if (!value) return (qrSvg.value = '');
    const { default: QRCode } = await import('qrcode');
    try {
        const svg = await QRCode.toString(value, { type: 'svg', margin: 2, errorCorrectionLevel: value.length > 600 ? 'L' : 'M' });
        if (id === request) qrSvg.value = svg;
    } catch {
        if (id === request) qrSvg.value = ''; // mensaje demasiado largo para un QR
    }
});
async function downloadQr(type) {
    if (type === 'svg') return downloadText(qrSvg.value, 'qr-whatsapp.svg', 'image/svg+xml');
    const { default: QRCode } = await import('qrcode');
    const canvas = document.createElement('canvas');
    await QRCode.toCanvas(canvas, link.value, { width: 1024, margin: 2, errorCorrectionLevel: link.value.length > 600 ? 'L' : 'M' });
    canvas.toBlob((blob) => downloadBlob(blob, 'qr-whatsapp.png'), 'image/png');
}

onMounted(() => {
    const region = navigator.language?.split('-').pop()?.toUpperCase();
    // Si el país llegó en un enlace compartido o ya hay un número, no se toca.
    if (!phone.value && iso.value === 'CO' && countries.some((item) => item.iso2 === region)) iso.value = region;
});
</script>

<template>
    <div class="tool-page">
        <div class="container py-4">
            <div class="row g-4">
                <div class="col-lg-7">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Configura el enlace</h2>
                            <Segmented v-model="purpose" label="Tipo de enlace" :options="[['chat', 'Abrir chat con un número'], ['share', 'Compartir un mensaje']]" />
                            <p v-if="purpose === 'share'" class="small text-muted mt-2 mb-0">Quien lo abra elegirá a qué contacto enviar el mensaje.</p>

                            <div v-if="purpose === 'chat'" class="row g-3 mt-0">
                                <div class="col-sm-6">
                                    <label for="wa-country" class="form-label fw-semibold">País</label>
                                    <select id="wa-country" v-model="iso" class="form-select">
                                        <option v-for="item in countries" :key="item.iso2" :value="item.iso2">{{ item.flag }} {{ item.nameEs }} ({{ item.dialCode }})</option>
                                    </select>
                                </div>
                                <div class="col-sm-6">
                                    <label for="wa-phone" class="form-label fw-semibold">Número de WhatsApp</label>
                                    <input id="wa-phone" v-model="phone" type="tel" inputmode="tel" class="form-control" placeholder="Ej.: 300 123 4567" autocomplete="tel-national" />
                                </div>
                                <div class="col-12 mt-2">
                                    <p class="small mb-0" :class="warning ? 'text-danger' : 'text-muted'">
                                        <template v-if="warning">{{ warning.text }} <button v-if="warning.fix" type="button" class="btn btn-link btn-sm p-0 align-baseline" @click="phone = warning.fix">{{ warning.label }}</button></template>
                                        <template v-else-if="number">El enlace abrirá el chat con <strong>+{{ number }}</strong></template>
                                        <template v-else>Escríbelo como lo marcas en tu país, o completo con el signo +.</template>
                                    </p>
                                </div>
                            </div>

                            <label for="wa-message" class="form-label fw-semibold mt-3">Mensaje {{ purpose === 'chat' ? '(opcional)' : '' }}</label>
                            <div class="d-flex flex-wrap gap-2 mb-2">
                                <div class="btn-group btn-group-sm" role="group" aria-label="Formato del texto">
                                    <button v-for="[symbol, name, label, style] in formats" :key="name" type="button" class="btn btn-outline-secondary" :aria-label="name" :title="name" @click="wrap(symbol)"><span :class="style">{{ label }}</span></button>
                                </div>
                                <button type="button" class="btn btn-sm btn-outline-secondary" :aria-expanded="pickerOpen" @click="togglePicker">😊 Emojis</button>
                            </div>
                            <div v-if="pickerOpen" class="border rounded p-2 mb-2">
                                <input v-model="emojiSearch" type="search" class="form-control form-control-sm mb-2" aria-label="Buscar emoji" placeholder="Buscar: feliz, corazón, casa…" data-share-skip />
                                <div class="emoji-grid"><button v-for="emoji in shownEmojis" :key="emoji.char" type="button" class="btn btn-light btn-sm" :aria-label="emoji.name" :title="emoji.name" @click="insert(emoji.char)">{{ emoji.char }}</button></div>
                            </div>
                            <textarea id="wa-message" ref="messageArea" v-model="message" class="form-control" rows="5" placeholder="Hola, quiero más información…"></textarea>
                            <p class="small text-muted mt-3 mb-2">Plantillas:</p>
                            <div class="d-flex flex-wrap gap-2"><button v-for="[label, text] in templates" :key="label" type="button" class="btn btn-sm btn-outline-secondary" @click="message = text">{{ label }}</button></div>
                        </div>
                    </div>

                    <div class="card shadow-sm border-0 mt-4">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Botón para tu página web</h2>
                            <div class="row g-3">
                                <div class="col-sm-6"><label for="wa-button" class="form-label small">Texto del botón</label><input id="wa-button" v-model="button.text" type="text" class="form-control form-control-sm" placeholder="Vacío: solo el icono" /></div>
                                <div class="col-sm-6"><span class="form-label small d-block mb-2">Tipo</span><Segmented v-model="button.kind" label="Tipo de botón" :options="[['floating', 'Flotante'], ['inline', 'En el texto']]" /></div>
                                <div v-if="button.kind === 'floating'" class="col-sm-6"><span class="form-label small d-block mb-2">Lado de la pantalla</span><Segmented v-model="button.side" label="Lado" :options="[['left', 'Izquierda'], ['right', 'Derecha']]" /></div>
                            </div>
                            <template v-if="code">
                                <!-- El código solo contiene datos escapados en buttonHtml. -->
                                <div class="button-preview mt-3" aria-hidden="true" inert v-html="buttonHtml({ link, text: button.text, floating: false })"></div>
                                <pre class="tool-output small mt-2 mb-2" style="max-height: 9rem" tabindex="0" aria-label="Código HTML del botón">{{ code }}</pre>
                                <button type="button" class="btn btn-sm btn-outline-primary" @click="copy(code, 'Código')">Copiar HTML</button>
                            </template>
                            <p v-else class="small text-muted mt-3 mb-0">Completa el enlace para obtener el código.</p>
                        </div>
                    </div>
                </div>

                <div class="col-lg-5">
                    <div class="card shadow-sm border-0 mb-4">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Tu enlace</h2>
                            <template v-if="link">
                                <label for="wa-link" class="form-label small">Enlace corto (wa.me)</label>
                                <div class="input-group mb-2"><input id="wa-link" class="form-control" :value="link" readonly data-share-skip /><button type="button" class="btn btn-primary" @click="copy(link, 'Enlace')">Copiar</button></div>
                                <a :href="link" target="_blank" rel="noopener" class="btn btn-sm btn-outline-primary">Probar enlace</a>
                                <details class="small mt-3"><summary>Enlace alternativo (api.whatsapp.com)</summary><div class="input-group input-group-sm mt-2"><input aria-label="Enlace api.whatsapp.com" class="form-control" :value="longLink" readonly data-share-skip /><button type="button" class="btn btn-outline-primary" @click="copy(longLink, 'Enlace')">Copiar</button></div></details>
                                <div v-if="qrSvg" class="text-center border-top mt-3 pt-3">
                                    <div class="qr" role="img" aria-label="Código QR del enlace de WhatsApp" v-html="qrSvg"></div>
                                    <div class="d-flex justify-content-center gap-2 mt-2"><button type="button" class="btn btn-sm btn-outline-primary" @click="downloadQr('png')">QR en PNG</button><button type="button" class="btn btn-sm btn-outline-primary" @click="downloadQr('svg')">QR en SVG</button></div>
                                </div>
                                <p v-else class="small text-muted mt-3 mb-0">El mensaje es demasiado largo para guardarlo en un código QR.</p>
                            </template>
                            <p v-else class="small text-muted mb-0">{{ purpose === 'chat' ? 'Escribe un número para crear el enlace y su código QR.' : 'Escribe el mensaje que quieres compartir.' }}</p>
                            <p class="small text-success mb-0 mt-2" role="status">{{ feedback }}</p>
                        </div>
                    </div>
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Así se verá el mensaje</h2>
                            <div class="chat"><div v-if="message" class="bubble" v-html="preview"></div><div v-else class="bubble">Tu mensaje aparecerá aquí.</div></div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.emoji-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(2.4rem, 1fr)); gap: 0.25rem; max-height: 12rem; overflow: auto; }
.emoji-grid .btn { padding: 0.15rem; font-size: 1.25rem; }
.qr { width: 11rem; margin: 0 auto; }
.qr :deep(svg) { display: block; width: 100%; height: auto; }
.chat { padding: 1rem; background: #ece5dd; border-radius: 0.6rem; }
.bubble { width: fit-content; max-width: 90%; margin-left: auto; padding: 0.5rem 0.75rem; background: #dcf8c6; border-radius: 0.6rem 0 0.6rem 0.6rem; overflow-wrap: anywhere; }
</style>
