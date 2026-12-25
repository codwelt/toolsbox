<script setup>
import { formatMoney } from '@/lib/money';
import { yearValues } from '@/lib/labor';

defineProps({ year: { type: Number, required: true } });
const money = (value) => formatMoney(value, 'COP');
</script>

<template>
    <p class="small text-muted mb-0">Valores de {{ year }}: salario mínimo {{ money(yearValues(year).wage) }} y auxilio de transporte {{ money(yearValues(year).transport) }}. Es una estimación: confirma el pago con tu contador o con el Ministerio del Trabajo.</p>
</template>
