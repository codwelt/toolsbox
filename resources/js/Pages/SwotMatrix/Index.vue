<script setup>
import { computed, reactive, ref } from 'vue';
import BoardDownload from '@/Components/BoardDownload.vue';
import BoardEditor from '@/Components/BoardEditor.vue';
import Field from '@/Components/Field.vue';
import Panel from '@/Components/Panel.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { ideas, swotBlocks, swotPlans } from '@/lib/boards';

defineOptions({ layout: AppLayout });

const every = [...swotBlocks, ...swotPlans];
const state = reactive({ name: '', word: 'DOFA', values: Object.fromEntries(every.map((block) => [block.key, ''])), options: { paper: 'letter', accent: '#0a6b75' } });
const total = (blocks) => blocks.reduce((sum, block) => sum + ideas(state.values[block.key]).length, 0);
const done = (blocks) => blocks.every((block) => ideas(state.values[block.key]).length);
const count = computed(() => total(every));
const pages = computed(() => [{ title: `Matriz ${state.word}`, name: state.name, blocks: swotBlocks, values: state.values }, ...(total(swotPlans) ? [{ title: 'Estrategias', name: state.name, blocks: swotPlans, values: state.values }] : [])]);
const used = ref(false);
function example() {
    state.name = 'Tienda de ropa en línea';
    Object.assign(state.values, {
        strengths: 'Diseños propios\nEntregas en 24 horas en la ciudad\nClientes que recomiendan', weaknesses: 'Pocas fotos de los productos\nUna sola persona atiende los mensajes\nPoco dinero para inventario',
        opportunities: 'Más gente compra por internet\nFerias locales de emprendedores', threats: 'Sube el precio de las telas\nMarcas grandes con envío gratis',
        so: 'Mostrar los diseños propios en ferias y vender por la web', wo: 'Hacer fotos nuevas antes de la próxima temporada', st: 'Destacar la entrega rápida frente a las marcas grandes', wt: 'Negociar telas por cantidad con otros emprendedores',
    });
}
</script>

<template>
    <ToolGrid layout="single" :steps="[['Tu negocio', !!state.name], ['Las cuatro listas', done(swotBlocks)], ['Tus estrategias', done(swotPlans)], ['Descarga', used]]" :ready="used" @example="example">
        <SharedState :state="state" />
        <Panel :step="1" title="¿Qué vas a analizar?" hint="Un negocio, un proyecto, un producto o a ti." data-share-skip>
            <div class="row g-3">
                <Field v-slot="{ id }" label="Nombre" class="col-sm-8"><input :id="id" v-model="state.name" type="text" class="form-control" maxlength="90" /></Field>
                <Field v-slot="{ id }" label="Cómo la llamas" class="col-sm-4"><select :id="id" v-model="state.word" class="form-select"><option>DOFA</option><option>FODA</option></select></Field>
            </div>
        </Panel>
        <Panel :step="2" title="Las cuatro listas" hint="Arriba, lo que depende de ti. Abajo, lo que pasa afuera." data-share-skip><BoardEditor v-model="state.values" :blocks="swotBlocks" row="4rem" /></Panel>
        <Panel :step="3" optional title="Cruza las listas y saca un plan" hint="Aquí el análisis se convierte en acciones. Escribe pocas y concretas." data-share-skip><BoardEditor v-model="state.values" :blocks="swotPlans" row="3.4rem" /></Panel>
        <template #result><BoardDownload v-model="state.options" :step="4" title="Descarga tu matriz" :pages="pages" :count="count" :file-name="`matriz-${state.word.toLowerCase()}`" @downloaded="used = true" /></template>
    </ToolGrid>
</template>
