<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import ChoiceCards from '@/Components/ChoiceCards.vue';
import CopyButton from '@/Components/CopyButton.vue';
import DocumentResult from '@/Components/DocumentResult.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import Panel from '@/Components/Panel.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { missingFields } from '@/lib/lease';
import { resignation } from '@/lib/letters';
import { addDays, isDateText, isoDate, longDate } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const personal = ['person', 'document', 'contact', 'company', 'boss', 'reason'];
const state = reactive({ tone: 'simple', person: '', document: '', contact: '', company: '', boss: '', position: '', city: '', date: '', last: '', reason: '', handover: true, paper: 'letter' });
onMounted(() => {
    state.date ||= isoDate();
    state.last ||= addDays(state.date, 30);
});
const notice = computed(() => (isDateText(state.date) && isDateText(state.last) ? Math.round((new Date(state.last) - new Date(state.date)) / 86400000) : null));

const parts = computed(() => resignation(state));
const missing = computed(() => missingFields(parts.value.map((item) => ['', item])));
const text = computed(() => [[state.city, longDate(state.date)].filter(Boolean).join(', '), ...parts.value].join('\n\n'));
const document = computed(() => ({
    title: 'Carta de renuncia', number: '', accent: '#0a6b75', paper: state.paper, logo: null,
    business: { name: state.person || 'Tu nombre', lines: [state.document, state.contact].filter(Boolean) },
    meta: [['Ciudad', state.city], ['Fecha', longDate(state.date)]].filter(([, value]) => value),
    blocks: [
        ...parts.value.slice(0, -1).map((item, index) => ({ type: 'text', text: item, size: 11, bold: index === 1 })),
        { type: 'signatures', items: [{ name: state.person || 'Tu nombre', lines: [state.document].filter(Boolean) }, { name: 'Recibido por la empresa', lines: ['Nombre:', 'Fecha:'] }] },
    ],
}));

const used = ref(false);
function example() {
    Object.assign(state, { tone: 'thanks', person: 'Ana Ejemplo', document: 'C.C. 10.000.001', contact: '300 000 0001', company: 'Taller Luna', boss: 'Gestión humana', position: 'Asesora comercial', city: 'Medellín' });
}
</script>

<template>
    <ToolGrid wide :steps="[['Elige el tono', true], ['Tus datos', !!(state.person && state.company && state.position)], ['Descarga', used]]" :ready="used" @example="example">
        <SharedState :state="state" :omit="personal" />
        <div data-share-skip>
            <Panel :step="1" title="¿Qué carta quieres?" hint="Las tres sirven para una renuncia voluntaria.">
                <ChoiceCards v-model="state.tone" label="Tipo de carta" :options="[['simple', 'Sencilla', 'Corta y directa', 'file-text'], ['thanks', 'Con agradecimiento', 'Para dejar la puerta abierta', 'emoji-smile'], ['now', 'Sin preaviso', 'Te vas de inmediato', 'clock-history']]" />
            </Panel>
            <Panel :step="2" title="Tus datos y los de la empresa" hint="No guardamos estos datos ni se incluyen al compartir.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Tu nombre" class="col-sm-6"><input :id="id" v-model="state.person" type="text" class="form-control" autocomplete="name" /></Field>
                    <Field v-slot="{ id }" label="Tipo y número de documento" class="col-sm-6"><input :id="id" v-model="state.document" type="text" class="form-control" autocomplete="off" /></Field>
                    <Field v-slot="{ id }" label="Empresa" class="col-sm-6"><input :id="id" v-model="state.company" type="text" class="form-control" autocomplete="off" /></Field>
                    <Field v-slot="{ id }" label="Tu cargo" class="col-sm-6"><input :id="id" v-model="state.position" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Fecha de la carta" class="col-sm-6"><input :id="id" v-model="state.date" type="date" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Último día de trabajo" class="col-sm-6"><input :id="id" v-model="state.last" type="date" class="form-control" :min="state.date" /></Field>
                </div>
                <p v-if="notice !== null && notice < 0" class="small text-danger mt-3 mb-0" role="alert">El último día debe ser igual o posterior a la fecha de la carta.</p>
                <p v-else-if="notice !== null && notice < 30" class="small text-muted mt-3 mb-0" role="status">Avisas con {{ notice }} {{ notice === 1 ? 'día' : 'días' }}. En Colombia la ley habla de 30 días en contratos indefinidos, pero no permite pactar una sanción si no los cumples. En otros países, revisa tu contrato.</p>
                <MoreOptions label="Motivo, jefe y ciudad" hint="Todo es opcional">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Nombre del jefe o área" class="col-sm-6"><input :id="id" v-model="state.boss" type="text" class="form-control" autocomplete="off" /></Field>
                        <Field v-slot="{ id }" label="Ciudad" class="col-sm-6"><input :id="id" v-model="state.city" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Teléfono o correo" class="col-sm-6"><input :id="id" v-model="state.contact" type="text" class="form-control" autocomplete="off" /></Field>
                        <Field v-slot="{ id }" label="Hoja" class="col-sm-6"><select :id="id" v-model="state.paper" class="form-select"><option value="letter">Carta</option><option value="a4">A4</option></select></Field>
                        <Field v-slot="{ id }" label="Motivo" help="No estás obligado a decirlo." class="col-12"><textarea :id="id" v-model="state.reason" rows="2" class="form-control grows"></textarea></Field>
                        <div class="col-12"><div class="form-check"><input id="handover" v-model="state.handover" type="checkbox" class="form-check-input" /><label for="handover" class="form-check-label">Ofrecer la entrega de pendientes</label></div></div>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <DocumentResult :step="3" title="Descarga tu carta" :document="document" :file-name="`Carta de renuncia ${state.person}`" @downloaded="used = true">
                <CopyButton class="w-100 mt-2" :text="text" label="Copiar texto para un correo" />
                <p v-if="missing.length" class="missing" role="status"><strong>Falta completar:</strong> {{ missing.join(', ') }}.</p>
                <p class="small text-muted mt-3 mb-0">¿Renuncias porque la empresa no te paga o incumplió? Esta carta no sirve para ese caso: habla antes con un abogado, porque podrías perder la indemnización.</p>
            </DocumentResult>
        </template>
    </ToolGrid>
</template>

<style scoped>
.missing { padding: 0.7rem 0.9rem; margin: 1rem 0 0; background: #fff3cf; border-radius: 0.6rem; }
</style>
