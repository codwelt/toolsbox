<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import ToolIcon from '@/Components/ToolIcon.vue';

const props = defineProps({
    title: { type: String, default: 'Selecciona imágenes o suéltalas aquí' },
    hint: { type: String, default: '' },
    accept: { type: String, default: 'image/*,.heic,.heif' },
    multiple: { type: Boolean, default: false },
    paste: { type: Boolean, default: false },
    compact: { type: Boolean, default: false },
});
const emit = defineEmits(['files']);
const isDragging = ref(false);

function send(list) {
    const files = Array.from(list || []);
    if (files.length) emit('files', props.multiple ? files : files.slice(0, 1));
}

function onChange(event) {
    send(event.target.files);
    event.target.value = '';
}

function onDrop(event) {
    isDragging.value = false;
    send(event.dataTransfer?.files);
}

function onPaste(event) {
    if (event.clipboardData?.files.length) {
        event.preventDefault();
        send(event.clipboardData.files);
    }
}

onMounted(() => props.paste && window.addEventListener('paste', onPaste));
onBeforeUnmount(() => props.paste && window.removeEventListener('paste', onPaste));
</script>

<template>
    <label
        class="drop-zone"
        :class="{ 'is-dragging': isDragging, 'drop-zone-compact': compact }"
        @dragenter.prevent="isDragging = true"
        @dragover.prevent="isDragging = true"
        @dragleave="isDragging = false"
        @drop.prevent="onDrop"
    >
        <span class="drop-zone-icon"><ToolIcon name="cloud-arrow-up" /></span>
        <span class="drop-zone-title">{{ title }}</span>
        <span v-if="hint" class="small text-muted">{{ hint }}</span>
        <span v-if="!compact" class="btn btn-primary drop-zone-button" aria-hidden="true">{{ multiple ? 'Elegir archivos' : 'Elegir archivo' }}</span>
        <input type="file" class="visually-hidden" :accept="accept" :multiple="multiple" @change="onChange" />
    </label>
</template>
