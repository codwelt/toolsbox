<script setup>
import { currencies } from '@/lib/money';

const model = defineModel({ type: String, required: true });
</script>

<template>
    <select v-model="model" class="form-select">
        <option v-for="item in currencies" :key="item.code" :value="item.code">{{ item.label }} ({{ item.code }})</option>
    </select>
</template>
