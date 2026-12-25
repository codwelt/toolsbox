<script setup>
import { computed, onMounted, ref } from 'vue';
import { contrast, dominantColors, formats, hexToRgb, hslToRgb, parseColor, readableOn, rgbToHex, rgbToHsl, shades } from '@/lib/color';
import { copyText, downloadText } from '@/lib/files';
import { createCanvas, loadImage } from '@/lib/images';
import DropZone from '@/Components/DropZone.vue';
import Segmented from '@/Components/Segmented.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const colorInput = ref('#2563EB');
const lastValid = ref('#2563EB');
const parsed = computed(() => parseColor(colorInput.value));
const base = computed(() => {
    if (parsed.value) lastValid.value = parsed.value;
    return lastValid.value;
});
const setBase = (hex) => (colorInput.value = hex);

const canPick = ref(false);
onMounted(() => (canPick.value = 'EyeDropper' in window));
async function pickFromScreen() {
    try {
        setBase((await new window.EyeDropper().open()).sRGBHex.toUpperCase());
    } catch {
        // La persona canceló la selección.
    }
}

const copied = ref('');
async function copy(value) {
    copied.value = (await copyText(value)) ? value : '';
    setTimeout(() => (copied.value = ''), 1500);
}

// -------------------- ARMONÍAS --------------------
const harmony = ref('analogous');
const harmonies = {
    analogous: { label: 'Análogos', help: 'Tonos vecinos en la rueda: tranquilos y fáciles de combinar.', deltas: [-60, -30, 0, 30, 60] },
    complementary: { label: 'Complementario', help: 'El color opuesto, para lograr el mayor contraste de tono.', deltas: [0, 180] },
    triad: { label: 'Tríada', help: 'Tres tonos a la misma distancia: vivos y equilibrados.', deltas: [0, 120, 240] },
    split: { label: 'Complementario dividido', help: 'Los dos vecinos del opuesto: contraste más suave.', deltas: [0, 150, 210] },
    square: { label: 'Cuadrado', help: 'Cuatro tonos cada 90°. Funciona mejor si uno domina.', deltas: [0, 90, 180, 270] },
    mono: { label: 'Monocromático', help: 'Un solo tono con distinta luminosidad.', lights: [-30, -15, 0, 15, 30] },
};
const harmonyColors = computed(() => {
    const { h, s, l } = rgbToHsl(hexToRgb(base.value));
    const { deltas, lights } = harmonies[harmony.value];
    if (lights) return lights.map((delta) => (delta ? rgbToHex(hslToRgb({ h, s, l: Math.min(96, Math.max(6, l + delta)) })) : base.value));
    return deltas.map((delta) => (delta ? rgbToHex(hslToRgb({ h: (h + delta + 360) % 360, s, l })) : base.value));
});
const scale = computed(() => shades(base.value));

// -------------------- PALETA PROPIA --------------------
const palette = ref([]);
function toPalette(colors) {
    palette.value = colors.slice(0, 8).map((hex) => ({ hex, locked: palette.value.find((item) => item.hex === hex)?.locked || false }));
}
toPalette(harmonyColors.value);
function shuffle() {
    const size = palette.value.length || 5;
    const anchor = palette.value.find((item) => item.locked);
    const hue = anchor ? rgbToHsl(hexToRgb(anchor.hex)).h : Math.random() * 360;
    const spread = [25, 40, 120, 150, 180][Math.floor(Math.random() * 5)];
    const saturation = 35 + Math.random() * 45;
    palette.value = Array.from({ length: size }, (_, index) => {
        const current = palette.value[index];
        if (current?.locked) return current;
        const l = 22 + (index / Math.max(1, size - 1)) * 66 + (Math.random() * 8 - 4);
        return { hex: rgbToHex(hslToRgb({ h: (hue + spread * (index % 3) + 360) % 360, s: saturation, l })), locked: false };
    });
}

// -------------------- DESDE UNA IMAGEN --------------------
const imageColors = ref([]);
const imageError = ref('');
const imageUrl = ref('');
const amount = ref(6);
let imagePixels = null;
async function openImage([file]) {
    imageError.value = '';
    try {
        const { image, width, height, release } = await loadImage(file);
        const ratio = Math.min(1, 240 / Math.max(width, height));
        const { canvas, context } = createCanvas(width * ratio, height * ratio);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        release();
        imagePixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        imageUrl.value = canvas.toDataURL();
        extract();
    } catch {
        imageError.value = 'No pudimos leer la imagen.';
    }
}
function extract() {
    if (imagePixels) imageColors.value = dominantColors(imagePixels, amount.value);
}

// -------------------- CONTRASTE --------------------
const textInput = ref('#FFFFFF');
const backgroundInput = ref('#2563EB');
const textColor = computed(() => parseColor(textInput.value));
const backgroundColor = computed(() => parseColor(backgroundInput.value));
const ratio = computed(() => (textColor.value && backgroundColor.value ? contrast(textColor.value, backgroundColor.value) : 0));
const levels = computed(() => [
    ['Texto normal, AA', 4.5], ['Texto normal, AAA', 7], ['Texto grande, AA', 3], ['Texto grande, AAA', 4.5], ['Botones e iconos', 3],
].map(([label, minimum]) => ({ label, minimum, passes: ratio.value >= minimum })));
/** Aclara u oscurece el texto lo justo para llegar a 4,5. */
const suggestion = computed(() => {
    if (!textColor.value || !backgroundColor.value || ratio.value >= 4.5) return '';
    const hsl = rgbToHsl(hexToRgb(textColor.value));
    for (let step = 1; step <= 100; step++) {
        for (const l of [hsl.l - step, hsl.l + step]) {
            if (l < 0 || l > 100) continue;
            const hex = rgbToHex(hslToRgb({ ...hsl, l }));
            if (contrast(hex, backgroundColor.value) >= 4.5) return hex;
        }
    }
    return '';
});

// -------------------- EXPORTAR --------------------
const exportSource = ref('scale');
const exportFormat = ref('css');
const exportText = computed(() => {
    const isScale = exportSource.value === 'scale';
    const items = isScale ? scale.value.map(({ step, hex }) => [step, hex]) : palette.value.map(({ hex }, index) => [index + 1, hex]);
    const line = (build) => items.map(([key, hex]) => build(key, hex)).join('\n');
    switch (exportFormat.value) {
        case 'scss':
            return line((key, hex) => `$color-${key}: ${hex};`);
        case 'tailwind4':
            return `@theme {\n${line((key, hex) => `    --color-marca-${key}: ${hex};`)}\n}`;
        case 'tailwind3':
            return `// tailwind.config.js → theme.extend.colors\nmarca: {\n${line((key, hex) => `    ${key}: '${hex}',`)}\n},`;
        case 'json':
            return JSON.stringify(Object.fromEntries(items), null, 2);
        case 'list':
            return items.map(([, hex]) => hex).join(', ');
        default:
            return `:root {\n${line((key, hex) => `    --color-${key}: ${hex};`)}\n}`;
    }
});
const extensions = { css: 'css', scss: 'scss', tailwind4: 'css', tailwind3: 'js', json: 'json', list: 'txt' };
</script>

<template>
    <div class="tool-page">
        <div class="container py-4 d-grid gap-4">
            <div class="row g-4">
                <div class="col-lg-5">
                    <section class="card shadow-sm border-0 h-100">
                        <div class="card-body p-4">
                            <h2 class="h5 mb-3">Color base</h2>
                            <label for="color-input" class="form-label small fw-semibold">HEX, RGB, HSL o CMYK</label>
                            <div class="d-flex gap-2">
                                <input :value="base" type="color" class="form-control form-control-color flex-none" aria-label="Selector de color" data-share-skip @input="setBase($event.target.value.toUpperCase())" />
                                <input id="color-input" v-model="colorInput" type="text" class="form-control" placeholder="#1A2B3C o rgb(26, 43, 60)" autocomplete="off" />
                                <button v-if="canPick" type="button" class="btn btn-outline-primary flex-none" @click="pickFromScreen">Cuentagotas</button>
                            </div>
                            <p v-if="colorInput && !parsed" class="text-danger small mt-2 mb-0" role="alert">Ingresa un color válido, por ejemplo #2563EB, rgb(37, 99, 235) o hsl(221, 83%, 53%).</p>
                            <div class="color-sample mt-3" :style="{ background: base, color: readableOn(base) }">{{ base }}</div>
                        </div>
                    </section>
                </div>
                <div class="col-lg-7">
                    <section class="card shadow-sm border-0 h-100">
                        <div class="card-body p-4">
                            <h2 class="h5 mb-2">Conversiones</h2>
                            <ul class="list-group list-group-flush">
                                <li v-for="format in formats(base)" :key="format.label" class="list-group-item px-0 d-flex align-items-center gap-3">
                                    <span class="text-muted small" style="width: 3.8rem">{{ format.label }}</span>
                                    <span class="fw-semibold flex-grow-1 font-monospace small">{{ format.value }}</span>
                                    <button type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Copiar ${format.label}`" @click="copy(format.value)">{{ copied === format.value ? 'Copiado' : 'Copiar' }}</button>
                                </li>
                            </ul>
                        </div>
                    </section>
                </div>
            </div>

            <section class="card shadow-sm border-0">
                <div class="card-body p-4">
                    <h2 class="h5 mb-1">Escala de tonos</h2>
                    <p class="text-muted small">Lista para botones, fondos y bordes. Toca un tono para copiarlo.</p>
                    <div class="swatches">
                        <button v-for="item in scale" :key="item.step" type="button" :style="{ background: item.hex, color: readableOn(item.hex) }" :aria-label="`Copiar ${item.hex}, tono ${item.step}`" @click="copy(item.hex)">
                            <strong>{{ item.step }}</strong><span>{{ copied === item.hex ? 'Copiado' : item.hex }}</span><span v-if="item.isBase">base</span>
                        </button>
                    </div>
                </div>
            </section>

            <section class="card shadow-sm border-0">
                <div class="card-body p-4 d-grid gap-3">
                    <h2 class="h5 mb-0">Combinaciones</h2>
                    <Segmented v-model="harmony" label="Tipo de armonía" wrap :options="Object.entries(harmonies).map(([value, item]) => [value, item.label])" />
                    <p class="text-muted small mb-0">{{ harmonies[harmony].help }}</p>
                    <div class="swatches">
                        <button v-for="hex in harmonyColors" :key="hex" type="button" :style="{ background: hex, color: readableOn(hex) }" :aria-label="`Copiar ${hex}`" @click="copy(hex)"><strong>{{ copied === hex ? 'Copiado' : hex }}</strong></button>
                    </div>
                    <div><button type="button" class="btn btn-sm btn-outline-primary" @click="toPalette(harmonyColors)">Usar en mi paleta</button></div>
                </div>
            </section>

            <div class="row g-4">
                <div class="col-lg-6">
                    <section class="card shadow-sm border-0 h-100">
                        <div class="card-body p-4 d-grid gap-3 align-content-start">
                            <div class="d-flex flex-wrap gap-2 justify-content-between align-items-center">
                                <h2 class="h5 mb-0">Mi paleta</h2>
                                <button type="button" class="btn btn-sm btn-primary" @click="shuffle">Generar otra</button>
                            </div>
                            <p class="small text-muted mb-0">Fija los colores que te gusten y genera el resto.</p>
                            <ul class="list-unstyled d-grid gap-2 mb-0">
                                <li v-for="(item, index) in palette" :key="index" class="palette-row">
                                    <button type="button" :style="{ background: item.hex, color: readableOn(item.hex) }" :aria-label="`Copiar ${item.hex}`" @click="copy(item.hex)">{{ copied === item.hex ? 'Copiado' : item.hex }}</button>
                                    <button type="button" class="btn btn-sm" :class="item.locked ? 'btn-primary' : 'btn-outline-secondary'" :aria-pressed="item.locked" :aria-label="`Fijar ${item.hex}`" @click="item.locked = !item.locked">{{ item.locked ? 'Fijo' : 'Fijar' }}</button>
                                </li>
                            </ul>
                        </div>
                    </section>
                </div>
                <div class="col-lg-6">
                    <section class="card shadow-sm border-0 h-100">
                        <div class="card-body p-4 d-grid gap-3 align-content-start">
                            <h2 class="h5 mb-0">Colores de una imagen</h2>
                            <DropZone :compact="Boolean(imageUrl)" title="Sube una foto o un logo" hint="Se analiza en tu navegador" @files="openImage" />
                            <div v-if="imageError" class="alert alert-danger small mb-0" role="alert">{{ imageError }}</div>
                            <template v-if="imageColors.length">
                                <div class="d-flex gap-3 align-items-center">
                                    <img :src="imageUrl" alt="Imagen analizada" class="rounded" style="max-width: 110px; max-height: 90px" />
                                    <div class="flex-grow-1">
                                        <label for="image-amount" class="form-label small mb-0">Cantidad de colores: {{ amount }}</label>
                                        <input id="image-amount" v-model.number="amount" type="range" class="form-range" min="3" max="8" @input="extract" />
                                    </div>
                                </div>
                                <div class="swatches">
                                    <button v-for="item in imageColors" :key="item.hex" type="button" :style="{ background: item.hex, color: readableOn(item.hex) }" :aria-label="`Usar ${item.hex} como color base`" @click="setBase(item.hex)"><strong>{{ item.hex }}</strong><span>{{ item.percent }} %</span></button>
                                </div>
                                <div><button type="button" class="btn btn-sm btn-outline-primary" @click="toPalette(imageColors.map((item) => item.hex))">Usar en mi paleta</button></div>
                            </template>
                        </div>
                    </section>
                </div>
            </div>

            <div class="row g-4">
                <div class="col-lg-6">
                    <section class="card shadow-sm border-0 h-100">
                        <div class="card-body p-4 d-grid gap-3 align-content-start">
                            <h2 class="h5 mb-0">Contraste para leer bien (WCAG)</h2>
                            <div class="row g-2">
                                <div class="col-6">
                                    <label for="contrast-text" class="form-label small fw-semibold">Texto</label>
                                    <div class="d-flex gap-2"><input :value="textColor || '#000000'" type="color" class="form-control form-control-color flex-none" aria-label="Elegir color del texto" data-share-skip @input="textInput = $event.target.value.toUpperCase()" /><input id="contrast-text" v-model="textInput" type="text" class="form-control" /></div>
                                </div>
                                <div class="col-6">
                                    <label for="contrast-background" class="form-label small fw-semibold">Fondo</label>
                                    <div class="d-flex gap-2"><input :value="backgroundColor || '#ffffff'" type="color" class="form-control form-control-color flex-none" aria-label="Elegir color de fondo" data-share-skip @input="backgroundInput = $event.target.value.toUpperCase()" /><input id="contrast-background" v-model="backgroundInput" type="text" class="form-control" /></div>
                                </div>
                            </div>
                            <template v-if="ratio">
                                <div class="p-3 rounded" aria-hidden="true" :style="{ color: textColor, background: backgroundColor }"><span class="fs-4 fw-bold d-block">Título de ejemplo</span>Texto normal para comprobar la lectura.</div>
                                <p class="mb-0">Relación de contraste: <strong>{{ ratio.toFixed(2) }} : 1</strong></p>
                                <ul class="list-unstyled small mb-0">
                                    <li v-for="level in levels" :key="level.label" class="d-flex justify-content-between border-bottom py-1"><span>{{ level.label }} (mínimo {{ level.minimum }})</span><strong :class="level.passes ? 'text-success' : 'text-danger'">{{ level.passes ? 'Cumple' : 'No cumple' }}</strong></li>
                                </ul>
                                <p v-if="suggestion" class="small mb-0">Prueba el texto en <button type="button" class="btn btn-sm btn-outline-primary" @click="textInput = suggestion">{{ suggestion }}</button> para cumplir AA.</p>
                            </template>
                        </div>
                    </section>
                </div>
                <div class="col-lg-6">
                    <section class="card shadow-sm border-0 h-100">
                        <div class="card-body p-4 d-grid gap-3 align-content-start">
                            <div class="d-flex flex-wrap gap-2 justify-content-between align-items-center">
                                <h2 class="h5 mb-0">Exportar</h2>
                                <div class="d-flex gap-2">
                                    <button type="button" class="btn btn-sm btn-primary" @click="copy(exportText)">{{ copied === exportText ? 'Copiado' : 'Copiar' }}</button>
                                    <button type="button" class="btn btn-sm btn-outline-primary" @click="downloadText(exportText, `colores.${extensions[exportFormat]}`)">Descargar</button>
                                </div>
                            </div>
                            <Segmented v-model="exportSource" label="Colores que se exportan" :options="[['scale', 'Escala de tonos'], ['palette', 'Mi paleta']]" />
                            <Segmented v-model="exportFormat" label="Formato de exportación" wrap :options="[['css', 'CSS'], ['scss', 'SCSS'], ['tailwind4', 'Tailwind 4'], ['tailwind3', 'Tailwind 3'], ['json', 'JSON'], ['list', 'Lista']]" />
                            <pre class="tool-output small" tabindex="0">{{ exportText }}</pre>
                        </div>
                    </section>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.flex-none {
    flex: none;
}

.color-sample {
    display: grid;
    place-items: center;
    min-height: 150px;
    font-size: 1.6rem;
    font-weight: 700;
    border: 1px solid var(--tb-line);
    border-radius: 0.8rem;
}

.swatches {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(84px, 1fr));
    gap: 0.4rem;
}

.swatches button {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 74px;
    padding: 0.4rem 0.2rem;
    font-size: 0.8rem;
    border: 1px solid rgba(6, 42, 51, 0.15);
    border-radius: 0.6rem;
}

.palette-row {
    display: flex;
    gap: 0.5rem;
}

.palette-row > :first-child {
    flex: 1;
    min-height: 44px;
    font-weight: 600;
    border: 1px solid rgba(6, 42, 51, 0.15);
    border-radius: 0.6rem;
}
</style>
