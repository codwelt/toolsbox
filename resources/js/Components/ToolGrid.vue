<script setup>
defineProps({ wide: { type: Boolean, default: false } });
</script>

<template>
    <div class="tool-page">
        <div class="container py-4">
            <div class="row g-4">
                <div :class="wide ? 'col-lg-6' : 'col-lg-7'"><slot /></div>
                <div :class="wide ? 'col-lg-6' : 'col-lg-5'"><slot name="result" /></div>
                <div v-if="$slots.below" class="col-12"><slot name="below" /></div>
            </div>
        </div>
    </div>
</template>
