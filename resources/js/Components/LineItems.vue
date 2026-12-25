<script setup>
import NumberInput from '@/Components/NumberInput.vue';
import { formatMoney } from '@/lib/money';
import { newId } from '@/lib/saved';

const items = defineModel({ type: Array, required: true });
defineProps({ currency: { type: String, required: true }, lines: { type: Array, required: true }, prices: { type: Boolean, default: true } });
const add = () => items.value.push({ id: newId(), description: '', quantity: 1, price: null });
</script>

<template>
    <ol class="list-unstyled mb-0">
        <li v-for="(item, index) in items" :key="item.id" class="item">
            <div class="item-description"><label :for="`item-${item.id}`" class="form-label small mb-1">Descripción {{ index + 1 }}</label><textarea :id="`item-${item.id}`" v-model="item.description" rows="1" class="form-control grows" placeholder="Producto o servicio"></textarea></div>
            <div><label :for="`quantity-${item.id}`" class="form-label small mb-1">Cantidad</label><NumberInput :id="`quantity-${item.id}`" v-model="item.quantity" /></div>
            <div v-if="prices"><label :for="`price-${item.id}`" class="form-label small mb-1">Valor unitario</label><NumberInput :id="`price-${item.id}`" v-model="item.price" :currency="currency" /></div>
            <div class="item-end"><strong>{{ prices ? formatMoney(lines[index], currency) : '' }}</strong><button type="button" class="btn btn-sm btn-outline-secondary" :disabled="items.length === 1" :aria-label="`Quitar descripción ${index + 1}`" @click="items.splice(index, 1)">Quitar</button></div>
        </li>
    </ol>
    <button type="button" class="btn btn-sm btn-outline-primary mt-3" @click="add">Agregar otra línea</button>
</template>

<style scoped>
.item { display: grid; grid-template-columns: 6rem 1fr; gap: 0.6rem; padding: 0.8rem 0; border-bottom: 1px solid var(--tb-line); }
.item:first-child { padding-top: 0; }
.item-description, .item-end { grid-column: 1 / -1; }
.item-end { display: flex; justify-content: space-between; align-items: center; }
</style>
