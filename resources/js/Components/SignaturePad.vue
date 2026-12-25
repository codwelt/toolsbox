<script setup>
import { nextTick, onMounted, ref, watch } from 'vue';
import DropZone from '@/Components/DropZone.vue';
import Segmented from '@/Components/Segmented.vue';
import { createCanvas, loadImage } from '@/lib/images';

/** Crea una firma dibujada, escrita o tomada de una foto. Entrega { data, ratio } como PNG transparente. */
const emit = defineEmits(['create']);
const mode = ref('draw');
const color = ref('#14285a');
const text = ref('');
const font = ref(0);
const error = ref('');
const pad = ref(null);
const strokes = ref([]);
const fonts = ['"Snell Roundhand", "Segoe Script", "Dancing Script", cursive', '"Bradley Hand", "Ink Free", "Comic Sans MS", cursive', 'Georgia, "Times New Roman", serif'];
let current = null;

function paint(context, scale) {
    context.lineCap = context.lineJoin = 'round';
    context.strokeStyle = context.fillStyle = color.value;
    context.lineWidth = 2.6 * scale;
    for (const points of strokes.value) {
        context.beginPath();
        if (points.length === 1) {
            context.arc(points[0][0] * scale, points[0][1] * scale, 1.6 * scale, 0, Math.PI * 2);
            context.fill();
            continue;
        }
        context.moveTo(points[0][0] * scale, points[0][1] * scale);
        for (let index = 1; index < points.length; index++) {
            const [x, y] = points[index - 1];
            const [nextX, nextY] = points[index];
            context.quadraticCurveTo(x * scale, y * scale, ((x + nextX) / 2) * scale, ((y + nextY) / 2) * scale);
        }
        context.lineTo(points.at(-1)[0] * scale, points.at(-1)[1] * scale);
        context.stroke();
    }
}
function redraw() {
    if (!pad.value) return;
    const box = pad.value.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    pad.value.width = box.width * ratio;
    pad.value.height = box.height * ratio;
    paint(pad.value.getContext('2d'), ratio);
}
const point = (event) => {
    const box = pad.value.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
};
function start(event) {
    pad.value.setPointerCapture(event.pointerId);
    strokes.value.push([point(event)]);
    current = strokes.value.at(-1);
    redraw();
}
function move(event) {
    if (!current) return;
    (event.getCoalescedEvents?.() || [event]).forEach((item) => current.push(point(item)));
    redraw();
}
const stop = () => (current = null);
onMounted(redraw);
watch([color, mode], () => nextTick(redraw));

/** Recorta los bordes transparentes. */
function trim(canvas) {
    const context = canvas.getContext('2d');
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let [left, top, right, bottom] = [canvas.width, canvas.height, -1, -1];
    for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < canvas.width; x++) {
            if (data[(y * canvas.width + x) * 4 + 3] < 12) continue;
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
        }
    }
    if (right < 0) return null;
    const output = createCanvas(right - left + 9, bottom - top + 9);
    output.context.drawImage(canvas, 4 - left, 4 - top);
    return { data: output.canvas.toDataURL('image/png'), ratio: output.canvas.width / output.canvas.height };
}
function finish(canvas) {
    const image = trim(canvas);
    if (image) emit('create', image);
    else error.value = 'La firma está vacía.';
}
function useDrawing() {
    const box = pad.value.getBoundingClientRect();
    const { canvas, context } = createCanvas(box.width * 3, box.height * 3);
    paint(context, 3);
    finish(canvas);
}
function useText() {
    const { canvas, context } = createCanvas(1600, 300);
    let size = 150;
    const family = fonts[font.value];
    context.font = `${size}px ${family}`;
    size = Math.min(size, (size * 1500) / context.measureText(text.value).width);
    context.font = `${size}px ${family}`;
    context.fillStyle = color.value;
    context.textBaseline = 'middle';
    context.fillText(text.value, 40, 150);
    finish(canvas);
}
async function useImage([file]) {
    error.value = '';
    try {
        const { image, width, height, release } = await loadImage(file);
        const scale = Math.min(1, 1400 / Math.max(width, height));
        const { canvas, context } = createCanvas(width * scale, height * scale);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        release();
        // El papel claro se vuelve transparente y la tinta se conserva.
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        for (let index = 0; index < pixels.data.length; index += 4) {
            const light = Math.min(pixels.data[index], pixels.data[index + 1], pixels.data[index + 2]);
            pixels.data[index + 3] = Math.min(pixels.data[index + 3], Math.max(0, Math.min(255, (185 - light) * 4)));
        }
        context.putImageData(pixels, 0, 0);
        finish(canvas);
    } catch {
        error.value = 'No se pudo abrir esa imagen. Prueba con un PNG o JPG.';
    }
}
</script>

<template>
    <div data-share-skip>
        <Segmented v-model="mode" label="Cómo crear la firma" :options="[['draw', 'Dibujar'], ['type', 'Escribir'], ['photo', 'Subir foto']]" />
        <div v-if="mode !== 'photo'" class="d-flex align-items-center gap-2 mt-3"><label for="ink" class="small fw-semibold">Tinta</label><input id="ink" v-model="color" type="color" class="form-control form-control-color" /></div>
        <template v-if="mode === 'draw'">
            <canvas ref="pad" class="pad mt-2" role="img" aria-label="Espacio para dibujar la firma con el dedo o el ratón" @pointerdown.prevent="start" @pointermove="move" @pointerup="stop" @pointercancel="stop"></canvas>
            <div class="d-flex gap-2 mt-2"><button type="button" class="btn btn-sm btn-primary" :disabled="!strokes.length" @click="useDrawing">Usar esta firma</button><button type="button" class="btn btn-sm btn-outline-secondary" :disabled="!strokes.length" @click="(strokes = []), redraw()">Borrar</button></div>
        </template>
        <template v-else-if="mode === 'type'">
            <label for="typed-signature" class="form-label small fw-semibold mt-2 mb-1">Tu nombre</label>
            <input id="typed-signature" v-model="text" type="text" class="form-control" maxlength="60" autocomplete="name" />
            <div class="styles mt-2" role="radiogroup" aria-label="Estilo de letra"><label v-for="(family, index) in fonts" :key="family" :class="{ chosen: font === index }"><input v-model="font" type="radio" name="signature-font" :value="index" :aria-label="`Estilo ${index + 1}: ${text || 'Tu nombre'}`" class="form-check-input" /><span :style="{ fontFamily: family, color }">{{ text || 'Tu nombre' }}</span></label></div>
            <button type="button" class="btn btn-sm btn-primary mt-2" :disabled="!text.trim()" @click="useText">Usar esta firma</button>
        </template>
        <template v-else>
            <DropZone compact class="mt-3" title="Foto de tu firma en papel blanco" hint="Quitamos el fondo claro" @files="useImage" />
        </template>
        <p v-if="error" class="small text-danger mt-2 mb-0" role="alert">{{ error }}</p>
    </div>
</template>

<style scoped>
.pad { display: block; width: 100%; height: 11rem; touch-action: none; cursor: crosshair; background: #fff; border: 1px dashed #6f878d; border-radius: 0.5rem; }
.styles { display: grid; gap: 0.4rem; }
.styles label { display: flex; align-items: center; gap: 0.6rem; padding: 0.4rem 0.7rem; overflow: hidden; border: 1px solid var(--tb-line); border-radius: 0.5rem; cursor: pointer; }
.styles .chosen { border-color: #0a6b75; }
.styles span { font-size: 1.6rem; line-height: 1.3; white-space: nowrap; }
</style>
