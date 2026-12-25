<script setup>
import { basicSalary } from '@/lib/ecuadorLabor';
import { formatMoney } from '@/lib/money';

/** Avisos comunes de las calculadoras laborales de Ecuador. bonuses: la herramienta paga décimos. */
defineProps({ year: { type: Number, required: true }, bonuses: { type: Boolean, default: false } });
</script>

<template>
    <p v-if="year >= 2027" class="small mb-2"><strong>Datos de 2027.</strong> Usamos el salario básico de {{ formatMoney(basicSalary(2027), 'USD') }} que ordenó el Decreto 538. Al 25 de diciembre de 2026 no encontramos publicado el acuerdo del Ministerio del Trabajo.<template v-if="bonuses"> También falta la sanción de la ley que cobraría aporte al IESS sobre los décimos: activa la casilla para ver cómo quedaría.</template></p>
    <p class="small text-muted mb-0">Para el sector privado de Ecuador. Salario básico de {{ year }}: {{ formatMoney(basicSalary(year), 'USD') }}. Es una estimación: confirma el pago con tu contador o con el Ministerio del Trabajo.</p>
</template>
