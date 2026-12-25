<script setup>
import { computed, reactive, ref } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import Segmented from '@/Components/Segmented.vue';
import ChoiceCards from '@/Components/ChoiceCards.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { dayLabel } from '@/lib/calendar';
import { addWorkdays, countDays, countries, daysBetween, holidayNotes, isDate } from '@/lib/holidays';
import { longDate } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const LIMIT = 3660;
const state = reactive({ mode: 'count', from: '2027-01-04', to: '2027-01-29', amount: 15, direction: 'after', country: 'co', saturday: false, includeStart: false, extra: [] });
const extraDate = ref('');
function addExtra() {
    if (isDate(extraDate.value) && !state.extra.includes(extraDate.value)) state.extra = [...state.extra, extraDate.value].sort();
    extraDate.value = '';
}
const problem = computed(() => {
    if (!isDate(state.from)) return 'Escribe la primera fecha.';
    if (state.mode === 'add') return state.amount ? (state.amount > LIMIT ? `Escribe hasta ${LIMIT} días.` : '') : 'Escribe cuántos días hábiles.';
    if (!isDate(state.to)) return 'Escribe la segunda fecha.';
    if (state.to < state.from) return 'La segunda fecha debe ser posterior a la primera.';
    return daysBetween(state.from, state.to) > LIMIT ? 'Usa un periodo de hasta diez años.' : '';
});
const counted = computed(() => (!problem.value && state.mode === 'count' ? countDays(state.from, state.to, state, state.includeStart) : null));
const added = computed(() => (!problem.value && state.mode === 'add' ? addWorkdays(state.from, state.amount, state, { step: state.direction === 'after' ? 1 : -1, includeStart: state.includeStart }) : null));
const skipped = computed(() => (counted.value || added.value)?.skipped || []);
const plural = (value, one, many) => `${value} ${value === 1 ? one : many}`;
const weekendLabel = computed(() => (state.saturday ? 'Domingos' : 'Sábados y domingos'));
const text = computed(() => (counted.value
    ? `Del ${longDate(state.from)} al ${longDate(state.to)}: ${plural(counted.value.work, 'día hábil', 'días hábiles')} y ${plural(counted.value.calendar, 'día calendario', 'días calendario')}.`
    : added.value ? `${plural(state.amount, 'día hábil', 'días hábiles')} ${state.direction === 'after' ? 'después' : 'antes'} del ${longDate(state.from)}: ${longDate(added.value.date)}.` : ''));
</script>

<template>
    <ToolGrid sample :steps="[['Qué necesitas', true], ['Las fechas', !problem], ['Mira el resultado', !problem]]" :ready="!problem">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Qué quieres saber?">
                <ChoiceCards v-model="state.mode" label="Qué quieres saber" :options="[['count', 'Cuántos días hay', 'Entre dos fechas', 'calendar3'], ['add', 'Cuándo se vence', 'Suma o resta días hábiles', 'calendar-check']]" />
            </Panel>
            <Panel :step="2" title="Las fechas y el país" hint="Descontamos los fines de semana y los festivos.">
                <div class="row g-3">
                    <Field v-slot="{ id }" :label="state.mode === 'count' ? 'Desde' : 'Fecha de partida'" class="col-sm-6"><input :id="id" v-model="state.from" type="date" class="form-control" /></Field>
                    <Field v-if="state.mode === 'count'" v-slot="{ id }" label="Hasta" class="col-sm-6"><input :id="id" v-model="state.to" type="date" class="form-control" /></Field>
                    <Field v-else v-slot="{ id }" label="Días hábiles" class="col-sm-6"><NumberInput :id="id" v-model="state.amount" /></Field>
                    <div v-if="state.mode === 'add'" class="col-12"><Segmented v-model="state.direction" label="Dirección" :options="[['after', 'Hacia adelante'], ['before', 'Hacia atrás']]" /></div>
                    <Field v-slot="{ id }" label="País" class="col-sm-6"><select :id="id" v-model="state.country" class="form-select"><option v-for="(label, key) in countries" :key="key" :value="key">{{ label }}</option></select></Field>
                    <div class="col-12">
                        <div class="form-check"><input id="saturday" v-model="state.saturday" type="checkbox" class="form-check-input" /><label for="saturday" class="form-check-label">El sábado es hábil</label></div>
                        <div class="form-check"><input id="include-start" v-model="state.includeStart" type="checkbox" class="form-check-input" /><label for="include-start" class="form-check-label">Contar también el primer día</label></div>
                    </div>
                </div>
                <MoreOptions label="Otros días sin trabajo" hint="Vacaciones colectivas, puentes o festivos locales" :open="state.country === 'other'">
                    <Field v-slot="{ id }" label="Fecha que no se trabaja"><div class="d-flex gap-2"><input :id="id" v-model="extraDate" type="date" class="form-control" /><button type="button" class="btn btn-outline-primary" :disabled="!isDate(extraDate)" @click="addExtra">Agregar</button></div></Field>
                    <ul v-if="state.extra.length" class="extras"><li v-for="date in state.extra" :key="date">{{ longDate(date) }}<button type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Quitar ${longDate(date)}`" @click="state.extra = state.extra.filter((item) => item !== date)">Quitar</button></li></ul>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result :title="state.mode === 'count' ? 'Días hábiles' : 'Fecha final'">
                <template v-if="!problem" #actions><CopyButton :text="text" /></template>
                <p v-if="problem" class="text-danger mb-0" role="alert">{{ problem }}</p>
                <template v-else>
                    <ResultHero v-if="counted" class="mb-3" label="Entre las dos fechas hay" :value="plural(counted.work, 'día hábil', 'días hábiles')" :note="`${plural(counted.calendar, 'día calendario', 'días calendario')} en total`" />
                    <ResultHero v-else class="mb-3" :label="`${plural(state.amount, 'día hábil', 'días hábiles')} ${state.direction === 'after' ? 'después' : 'antes'}`" :value="longDate(added.date)" :note="dayLabel(added.date)" />
                    <dl class="result-list">
                        <div v-if="counted"><dt>{{ weekendLabel }}</dt><dd>{{ counted.weekend }}</dd></div>
                        <div v-for="[date, name] in skipped.slice(0, 30)" :key="date"><dt>{{ name }}</dt><dd>{{ longDate(date) }}</dd></div>
                    </dl>
                    <p v-if="skipped.length > 30" class="small text-muted">Y {{ skipped.length - 30 }} festivos más.</p>
                    <p class="small text-muted mb-0">{{ state.includeStart ? 'El primer día también cuenta.' : 'El conteo empieza al día siguiente de la primera fecha.' }} {{ holidayNotes[state.country] }}</p>
                </template>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.extras { padding: 0; margin: 0.75rem 0 0; list-style: none; }
.extras li { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 0.4rem 0; border-bottom: 1px solid var(--tb-line); }
</style>
