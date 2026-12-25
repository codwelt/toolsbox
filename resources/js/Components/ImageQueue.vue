<script setup>
defineProps({ files: { type: Array, required: true }, disabled: { type: Boolean, default: false } });
defineEmits(['remove', 'clear']);
</script>

<template>
    <div v-if="files.length" class="mt-3">
        <div class="d-flex justify-content-between align-items-center mb-2">
            <p class="fw-bold mb-0" role="status">{{ files.length }} {{ files.length === 1 ? 'imagen lista' : 'imágenes listas' }}</p>
            <button type="button" class="btn btn-link btn-sm" :disabled="disabled" @click="$emit('clear')">Quitar todas</button>
        </div>
        <ul class="file-list list-unstyled mb-0">
            <li v-for="item in files" :key="item.id">
                <img v-if="item.preview" :src="item.preview" alt="" width="44" height="44" loading="lazy" />
                <span v-else class="file-list-type">HEIC</span>
                <span class="file-list-text">
                    <span class="d-block text-truncate small fw-semibold">{{ item.name }}</span>
                    <span class="small text-muted">{{ item.size }}</span>
                </span>
                <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="disabled" :aria-label="`Quitar ${item.name}`" @click="$emit('remove', item.id)">Quitar</button>
            </li>
        </ul>
    </div>
</template>
