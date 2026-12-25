<script setup>
import { usePage } from '@inertiajs/vue3';
import { computed, reactive, ref } from 'vue';
import Field from '@/Components/Field.vue';
import LogoField from '@/Components/LogoField.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import Panel from '@/Components/Panel.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import TaskStatus from '@/Components/TaskStatus.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import ToolIcon from '@/Components/ToolIcon.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { calendarIcs, calendarPdf, dayLabel, longWeekends, monthCells, monthNames, shortDay, weekHeader } from '@/lib/calendar';
import { downloadBlob, downloadText } from '@/lib/files';
import { countries, holidayNotes, namedHolidays } from '@/lib/holidays';
import { paced } from '@/lib/pace';
import { safeHex } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const state = reactive({ year: 2027, country: usePage().props.toolContent?.country?.code || 'co', first: 1, layout: 'year', paper: 'letter', accent: '#0a6b75', name: '' });
const logo = ref(null);
const [busy, message, error] = [ref(false), ref(''), ref('')];
const options = Object.fromEntries(Object.entries(countries).filter(([key]) => key !== 'other'));
// En Ecuador, Argentina y Perú se dice feriados.
const word = computed(() => (['ec', 'ar', 'pe'].includes(state.country) ? 'feriados' : 'festivos'));
const holidays = computed(() => [...namedHolidays(state.country, Number(state.year))]);
const breaks = computed(() => longWeekends(state.country, Number(state.year)));
const months = computed(() => monthNames.map((name, index) => ({ name, cells: monthCells(Number(state.year), index, state.first, state.country) })));
const capital = (text) => text[0].toUpperCase() + text.slice(1);

async function download() {
    busy.value = true;
    message.value = error.value = '';
    try {
        await paced(async () => downloadBlob(await calendarPdf({ ...state, year: Number(state.year), accent: safeHex(state.accent), countryName: countries[state.country], logo: logo.value }), `calendario-${state.year}-${state.country}.pdf`));
        message.value = 'Listo: tu calendario está en tus descargas.';
    } catch {
        error.value = 'No se pudo crear el PDF. Inténtalo de nuevo.';
    } finally {
        busy.value = false;
    }
}
function saveDates() {
    downloadText(calendarIcs(state.country, Number(state.year)), `${word.value}-${state.year}-${state.country}.ics`, 'text/calendar');
    message.value = `Listo: abre el archivo para agregar los ${word.value} a tu calendario.`;
}
</script>

<template>
    <ToolGrid wide :steps="[['Año y país', true], ['Hazlo tuyo', !!(state.name || logo)], ['Descarga', !!message]]" :ready="!!message">
        <SharedState :state="state" :omit="['name']" />
        <div data-share-skip>
            <Panel :step="1" title="Elige el año y el país">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Año" class="col-6"><select :id="id" v-model.number="state.year" class="form-select"><option v-for="year in [2026, 2027, 2028]" :key="year" :value="year">{{ year }}</option></select></Field>
                    <Field v-slot="{ id }" label="País" class="col-6"><select :id="id" v-model="state.country" class="form-select"><option v-for="(label, key) in options" :key="key" :value="key">{{ label }}</option></select></Field>
                    <div class="col-12"><Segmented v-model="state.first" label="La semana empieza el" :options="[[1, 'Lunes primero'], [0, 'Domingo primero']]" /></div>
                </div>
            </Panel>
            <Panel :step="2" optional title="Ponle tu marca" hint="Útil para regalar a tus clientes.">
                <Field v-slot="{ id }" label="Nombre de tu negocio" class="mb-3"><input :id="id" v-model="state.name" type="text" maxlength="50" class="form-control" autocomplete="organization" /></Field>
                <LogoField v-model="logo" />
                <MoreOptions label="Color y tamaño de hoja" hint="Carta, A4 y color del encabezado">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Color" class="col-6"><input :id="id" v-model="state.accent" type="color" class="form-control form-control-color w-100" /></Field>
                        <Field v-slot="{ id }" label="Hoja" class="col-6"><select :id="id" v-model="state.paper" class="form-select"><option value="letter">Carta</option><option value="a4">A4</option></select></Field>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Descarga e imprime">
                <Segmented v-model="state.layout" label="Formato" :options="[['year', 'Todo el año en una hoja'], ['months', 'Una hoja por mes']]" />
                <button type="button" class="btn btn-primary btn-main mt-3" :disabled="busy" @click="download"><ToolIcon name="download" />Descargar PDF</button>
                <button type="button" class="btn btn-outline-primary w-100 mt-2" :disabled="busy" @click="saveDates">Agregar {{ word }} a mi calendario (.ics)</button>
                <TaskStatus :busy="busy" text="Dibujando tu calendario…" :message="message" :error="error" />
                <p class="small text-muted mt-3 mb-0">{{ holidayNotes[state.country] }}</p>
            </Panel>
        </template>
        <template #below>
            <h2 class="h4 fw-bold">Calendario {{ state.year }} de {{ countries[state.country] }}</h2>
            <div class="year">
                <section v-for="month in months" :key="month.name" class="month">
                    <h3>{{ month.name }}</h3>
                    <div class="days">
                        <span v-for="day in weekHeader(state.first)" :key="day" class="head" aria-hidden="true">{{ shortDay(day) }}</span>
                        <span v-for="(cell, index) in month.cells" :key="index" :class="cell && { holiday: cell.holiday, sunday: cell.sunday }" :title="cell?.holiday || null">{{ cell?.day }}</span>
                    </div>
                </section>
            </div>
            <div class="row g-4 mt-1">
                <div class="col-lg-7"><Panel :title="`${holidays.length} ${word} en ${state.year}`"><dl class="result-list"><div v-for="[date, name] in holidays" :key="date"><dt>{{ capital(dayLabel(date)) }}</dt><dd>{{ name }}</dd></div></dl></Panel></div>
                <div class="col-lg-5"><Panel :title="`${breaks.length} puentes para planear`" hint="Tres o más días seguidos de descanso, si no trabajas los sábados."><dl class="result-list"><div v-for="[from, to, length] in breaks" :key="from"><dt>{{ capital(dayLabel(from)) }} al {{ dayLabel(to) }}</dt><dd>{{ length }} días</dd></div></dl></Panel></div>
            </div>
        </template>
    </ToolGrid>
</template>

<style scoped>
.year { display: grid; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); gap: 1rem; }
@media (max-width: 575px) { .year { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.6rem; } .year .month { padding: 0.6rem; } }
.month { padding: 1rem; background: #fff; border: 1px solid var(--tb-line); border-radius: 0.9rem; }
.month h3 { margin: 0 0 0.5rem; font-size: 1.05rem; font-weight: 800; color: var(--tb-teal); }
.days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; text-align: center; font-size: 0.9rem; font-variant-numeric: tabular-nums; }
.days span { padding: 0.25rem 0; border-radius: 0.4rem; }
.days .head { font-size: 0.75rem; color: #4d6268; }
.days .sunday { color: #b02a37; }
.days .holiday { font-weight: 700; color: #fff; background: #b02a37; }
</style>
