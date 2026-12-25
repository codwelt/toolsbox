<script setup>
import { computed, reactive, ref } from 'vue';
import BoardDownload from '@/Components/BoardDownload.vue';
import BoardEditor from '@/Components/BoardEditor.vue';
import Field from '@/Components/Field.vue';
import Panel from '@/Components/Panel.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { canvasBlocks, ideas } from '@/lib/boards';

defineOptions({ layout: AppLayout });

const state = reactive({ name: '', values: Object.fromEntries(canvasBlocks.map((block) => [block.key, ''])), options: { paper: 'letter', accent: '#0a6b75' } });
const filled = computed(() => canvasBlocks.filter((block) => ideas(state.values[block.key]).length).length);
const count = computed(() => canvasBlocks.reduce((sum, block) => sum + ideas(state.values[block.key]).length, 0));
const pages = computed(() => [{ title: 'Modelo Canvas', name: state.name, blocks: canvasBlocks, values: state.values }]);
const used = ref(false);
function example() {
    state.name = 'Café a domicilio';
    Object.assign(state.values, {
        segments: 'Oficinas pequeñas del centro\nPersonas que trabajan desde casa', value: 'Café recién molido en menos de 30 minutos\nSuscripción sin permanencia\nCafé de productores de la región', channels: 'Página web\nWhatsApp\nInstagram',
        relations: 'Atención directa por WhatsApp\nPuntos por cada compra', revenue: 'Venta por taza\nSuscripción mensual para oficinas\nVenta de café en grano', resources: 'Barista\nMáquina de espresso\nBicicletas de reparto',
        activities: 'Preparar y entregar\nComprar café fresco\nConseguir oficinas nuevas', partners: 'Caficultores\nProveedor de vasos\nEspacios de trabajo compartido', costs: 'Café e insumos\nSueldos\nArriendo del local\nPublicidad',
    });
}
</script>

<template>
    <ToolGrid layout="single" :steps="[['Tu idea', !!state.name], ['Los 9 bloques', filled === 9], ['Descarga', used]]" :ready="used" @example="example">
        <SharedState :state="state" />
        <Panel :step="1" title="¿Cuál es tu negocio?" data-share-skip><Field v-slot="{ id }" label="Nombre del negocio o de la idea"><input :id="id" v-model="state.name" type="text" class="form-control" maxlength="90" /></Field></Panel>
        <Panel :step="2" title="Llena los 9 bloques" :hint="`Empieza por los clientes y la propuesta de valor. Llevas ${filled} de 9.`" data-share-skip><BoardEditor v-model="state.values" :blocks="canvasBlocks" /></Panel>
        <template #result><BoardDownload v-model="state.options" :step="3" title="Descarga tu Canvas" :pages="pages" :count="count" file-name="modelo-canvas" @downloaded="used = true" /></template>
    </ToolGrid>
</template>
