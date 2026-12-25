<script setup>
import { computed, reactive, ref } from 'vue';
import { Link } from '@inertiajs/vue3';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { downloadText } from '@/lib/files';
import { skuCode, skuCombinations } from '@/lib/marketing';
import { newId } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const LIMIT = 2000;
const state = reactive({
    products: [{ id: 'a', name: 'Camiseta básica', code: '' }], length: 3, separator: '-', serial: false, start: 1,
    attributes: [{ id: 'c', name: 'Color', values: 'Blanco, Negro, Azul' }, { id: 't', name: 'Talla', values: 'S, M, L' }],
});
const total = computed(() => state.products.length * state.attributes.reduce((sum, item) => sum * Math.max(1, item.values.split(/[,\n;]/).filter((value) => value.trim()).length), 1));
const list = computed(() => {
    if (total.value > LIMIT) return [];
    let next = state.start ?? 1;
    return state.products.filter((item) => item.name.trim() || item.code.trim()).flatMap((item) => {
        const rows = skuCombinations({ ...state, product: item.name, code: item.code, start: next });
        next += rows.length;
        return rows;
    });
});
const repeated = computed(() => {
    const seen = new Set();
    return new Set(list.value.filter(({ sku }) => seen.size === seen.add(sku).size).map(({ sku }) => sku));
});
const text = computed(() => list.value.map((item) => item.sku).join('\n'));
const csv = () => downloadText(`\ufeffSKU;Producto\n${list.value.map((item) => `${item.sku};"${item.name.replace(/"/g, '""')}"`).join('\n')}`, 'sku.csv', 'text/csv');

const used = ref(false);
</script>

<template>
    <ToolGrid sample :steps="[['Tus productos', state.products.some((item) => item.name.trim())], ['Sus variantes', state.attributes.some((item) => item.values.trim())], ['Formato', true], ['Descarga la lista', used]]" :ready="used">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Qué productos vendes?" hint="El código propio es opcional: si lo dejas vacío, lo creamos.">
                <ul class="list-unstyled mb-0"><li v-for="(item, index) in state.products" :key="item.id" class="line">
                    <Field v-slot="{ id }" :label="`Producto ${index + 1}`"><input :id="id" v-model="item.name" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Código propio"><input :id="id" v-model="item.code" type="text" class="form-control" :placeholder="skuCode(item.name, state.length)" maxlength="12" /></Field>
                    <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="state.products.length === 1" :aria-label="`Quitar producto ${index + 1}`" @click="state.products.splice(index, 1)">Quitar</button>
                </li></ul>
                <button type="button" class="btn btn-sm btn-outline-primary mt-2" @click="state.products.push({ id: newId(), name: '', code: '' })">Agregar producto</button>
            </Panel>
            <Panel :step="2" optional title="¿En qué cambian?" hint="Color, talla, tamaño… Hacemos todas las combinaciones.">
                <ul class="list-unstyled mb-0"><li v-for="(item, index) in state.attributes" :key="item.id" class="line variant">
                    <Field v-slot="{ id }" label="Característica"><input :id="id" v-model="item.name" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Opciones, separadas por comas"><input :id="id" v-model="item.values" type="text" class="form-control" /></Field>
                    <button type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Quitar característica ${index + 1}`" @click="state.attributes.splice(index, 1)">Quitar</button>
                </li></ul>
                <button v-if="state.attributes.length < 5" type="button" class="btn btn-sm btn-outline-primary mt-2" @click="state.attributes.push({ id: newId(), name: '', values: '' })">Agregar característica</button>
            </Panel>
            <Panel :step="3" optional title="Formato del código" hint="Así ya funciona bien.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Letras por parte" class="col-6"><select :id="id" v-model="state.length" class="form-select"><option v-for="size in [2, 3, 4, 5]" :key="size" :value="size">{{ size }}</option></select></Field>
                    <Field v-slot="{ id }" label="Separador" class="col-6"><select :id="id" v-model="state.separator" class="form-select"><option value="-">Guion (-)</option><option value=".">Punto (.)</option><option value="_">Guion bajo (_)</option><option value="">Ninguno</option></select></Field>
                    <div class="col-6 d-flex align-items-end"><div class="form-check"><input id="sku-serial" v-model="state.serial" type="checkbox" class="form-check-input" /><label for="sku-serial" class="form-check-label">Agregar consecutivo</label></div></div>
                    <Field v-if="state.serial" v-slot="{ id }" label="Empezar en" class="col-6"><NumberInput :id="id" v-model="state.start" /></Field>
                </div>
            </Panel>
        </div>
        <template #result>
            <Panel :step="4" result :title="`${list.length} SKU listos`">
                <p v-if="total > LIMIT" class="text-danger mb-0" role="alert">Son {{ total }} combinaciones y el máximo es {{ LIMIT }}. Divide el catálogo en partes.</p>
                <p v-if="repeated.size" class="text-danger small" role="alert">Hay {{ repeated.size }} SKU repetidos: escribe un código propio para diferenciar esos productos.</p>
                <div v-if="list.length" class="table-responsive" style="max-height: 28rem" tabindex="0" role="region" aria-label="Lista de SKU"><table class="table table-sm mb-0"><thead><tr><th scope="col">SKU</th><th scope="col">Producto</th></tr></thead><tbody><tr v-for="(item, index) in list.slice(0, 300)" :key="index"><td class="fw-bold text-nowrap" :class="{ 'text-danger': repeated.has(item.sku) }">{{ item.sku }}</td><td>{{ item.name }}</td></tr></tbody></table></div>
                <p v-if="list.length > 300" class="small text-muted mt-2 mb-0">Se muestran 300. El archivo los incluye todos.</p>
                <button type="button" class="btn btn-primary btn-main mt-3" :disabled="!list.length" @click="csv(), (used = true)">Descargar CSV para Excel</button>
                <div class="d-flex flex-wrap gap-2 mt-2"><CopyButton :text="text" label="Copiar lista" @copied="used = true" /><Link href="/generador-codigo-barras-online" class="btn btn-sm btn-outline-primary">Crear códigos de barras</Link></div>
                <p class="small text-muted mt-2 mb-0">Para las etiquetas, copia la lista y pégala en el modo de varios códigos con el formato Code 128.</p>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.line { display: grid; grid-template-columns: 1fr 9rem auto; align-items: end; gap: 0.5rem; margin-bottom: 0.75rem; }
.variant { grid-template-columns: 9rem 1fr auto; }
@media (max-width: 575.98px) {
    .line { grid-template-columns: 1fr auto; }
    .line > :first-child { grid-column: 1 / -1; }
}
</style>
