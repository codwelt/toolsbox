<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import ChoiceCards from '@/Components/ChoiceCards.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { randomInt, shuffle } from '@/lib/random';

defineOptions({ layout: AppLayout });

const state = reactive({ mode: 'wheel', title: '', names: 'Ana\nCarlos\nDiana\nEsteban\nFernanda\nGabriel\nHelena\nIván', unique: true, winners: 1, reserves: 0, teams: 2, from: 1, to: 100 });
const all = computed(() => state.names.split(/[\n;,\t]/).map((name) => name.trim()).filter(Boolean).slice(0, 20000));
const entries = computed(() => {
    if (!state.unique) return all.value;
    const seen = new Set();
    return all.value.filter((name) => {
        const key = name.toLocaleLowerCase('es');
        return !seen.has(key) && seen.add(key);
    });
});
const fillNumbers = () => {
    const [from, to] = [Math.round(state.from ?? 1), Math.round(state.to ?? 1)].sort((a, b) => a - b);
    state.names = Array.from({ length: Math.min(20000, to - from + 1) }, (_, index) => from + index).join('\n');
};

// -------------------- RULETA --------------------
const WHEEL_LIMIT = 80;
const colors = ['#0a6b75', '#fbbf24', '#7c2d12', '#a7ece2', '#3b4a8f', '#f3a683'];
const inks = ['#ffffff', '#14282d', '#ffffff', '#14282d', '#ffffff', '#14282d'];
const slices = computed(() => {
    const total = entries.value.length;
    if (!total || total > WHEEL_LIMIT) return [];
    const angle = 360 / total;
    const point = (degrees) => [Math.sin((degrees * Math.PI) / 180) * 100, -Math.cos((degrees * Math.PI) / 180) * 100].map((value) => value.toFixed(3));
    return entries.value.map((name, index) => {
        // El último sector no repite el color del primero.
        const color = index === total - 1 && index % colors.length === 0 && index ? 3 : index % colors.length;
        const path = total === 1 ? 'M0 -100A100 100 0 1 1 -0.01 -100Z' : `M0 0L${point(index * angle)}A100 100 0 ${angle > 180 ? 1 : 0} 1 ${point((index + 1) * angle)}Z`;
        return { path, fill: colors[color], ink: inks[color], middle: (index + 0.5) * angle, label: name.length > 14 ? `${name.slice(0, 13)}…` : name };
    });
});
const labelSize = computed(() => Math.min(9, Math.max(2.6, 330 / Math.max(entries.value.length, 1) / 1.6)));
const rotation = ref(0);
const spinning = ref(false);
const result = ref(null);
let timer;
onBeforeUnmount(() => clearTimeout(timer));

const stamp = () => new Intl.DateTimeFormat('es', { dateStyle: 'long', timeStyle: 'medium' }).format(new Date());
function removeWinner(name) {
    const index = all.value.indexOf(name);
    state.names = all.value.filter((item, position) => (state.unique ? item.toLocaleLowerCase('es') !== name.toLocaleLowerCase('es') : position !== index)).join('\n');
}
function spin() {
    if (spinning.value || !entries.value.length) return;
    const list = entries.value;
    const index = randomInt(list.length);
    const angle = 360 / list.length;
    // La flecha está arriba: el sector ganador termina allí, en un punto cualquiera de su ancho.
    const stop = 360 - (index + 0.15 + (randomInt(700) / 1000)) * angle;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    result.value = null;
    spinning.value = true;
    rotation.value += 360 * 6 + ((stop - (rotation.value % 360) + 360) % 360);
    timer = setTimeout(() => {
        spinning.value = false;
        result.value = { kind: 'winners', winners: [list[index]], reserves: [], total: list.length, date: stamp() };
    }, reduced || !slices.value.length ? 50 : 4600);
}
function draw() {
    const list = shuffle(entries.value);
    const winners = Math.max(1, Math.round(state.winners ?? 1));
    result.value = { kind: 'winners', winners: list.slice(0, winners), reserves: list.slice(winners, winners + Math.round(state.reserves ?? 0)), total: list.length, date: stamp() };
}
function makeTeams() {
    const count = Math.min(entries.value.length, Math.max(2, Math.round(state.teams ?? 2)));
    const teams = Array.from({ length: count }, () => []);
    shuffle(entries.value).forEach((name, index) => teams[index % count].push(name));
    result.value = { kind: 'teams', teams, total: entries.value.length, date: stamp() };
}
watch(() => state.mode, () => {
    clearTimeout(timer);
    spinning.value = false;
    result.value = null;
});
const text = computed(() => {
    const data = result.value;
    if (!data) return '';
    const head = [state.title.trim(), `${data.date} · ${data.total} participantes`].filter(Boolean);
    if (data.kind === 'teams') return [...head, ...data.teams.map((team, index) => `Equipo ${index + 1}: ${team.join(', ')}`)].join('\n');
    return [...head, ...data.winners.map((name, index) => `${data.winners.length > 1 ? `Ganador ${index + 1}` : 'Ganador'}: ${name}`), ...data.reserves.map((name, index) => `Suplente ${index + 1}: ${name}`)].join('\n');
});
</script>

<template>
    <ToolGrid layout="half" sample :steps="[['Escribe los participantes', entries.length > 0], ['Elige el sorteo', !!result], ['Mira quién ganó', !!result]]" :ready="!!result">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Quiénes participan?" hint="Pega la lista desde Excel, Instagram o WhatsApp.">
                <template #actions><strong role="status">{{ entries.length }} {{ entries.length === 1 ? 'participante' : 'participantes' }}</strong></template>
                <Field v-slot="{ id }" label="Un nombre por línea o separados por comas"><textarea :id="id" v-model="state.names" rows="9" class="form-control"></textarea></Field>
                <p v-if="all.length !== entries.length" class="small text-muted mt-2 mb-0">Se quitaron {{ all.length - entries.length }} repetidos.</p>
                <div class="d-flex flex-wrap gap-2 mt-2"><button type="button" class="btn btn-sm btn-outline-secondary" @click="state.names = shuffle(all).join('\n')">Mezclar</button><button type="button" class="btn btn-sm btn-outline-secondary" @click="state.names = ''">Borrar lista</button></div>
                <div class="form-check mt-3"><input id="raffle-unique" v-model="state.unique" type="checkbox" class="form-check-input" /><label for="raffle-unique" class="form-check-label">Contar una sola vez los nombres repetidos</label></div>
                <MoreOptions label="Sortear números o poner nombre" hint="Rifas, boletas y turnos"><div class="row g-2 mt-1 align-items-end"><Field v-slot="{ id }" label="Desde" class="col-4"><NumberInput :id="id" v-model="state.from" :max="9999999" /></Field><Field v-slot="{ id }" label="Hasta" class="col-4"><NumberInput :id="id" v-model="state.to" :max="9999999" /></Field><div class="col-4"><button type="button" class="btn btn-outline-primary w-100" @click="fillNumbers">Usar</button></div></div>
                    <Field v-slot="{ id }" label="Nombre del sorteo (opcional)" class="mt-3"><input :id="id" v-model="state.title" type="text" class="form-control" maxlength="80" /></Field>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="2" result title="Haz el sorteo">
                <div data-share-skip>
                    <ChoiceCards v-model="state.mode" label="Tipo de sorteo" min="7rem" :options="[['wheel', 'Ruleta', 'Un ganador'], ['list', 'Varios ganadores', 'Con suplentes'], ['teams', 'Equipos', 'Grupos al azar']]" />
                </div>
                <div v-if="state.mode === 'wheel'" class="text-center mt-3">
                    <div v-if="slices.length" class="wheel" role="img" :aria-label="`Ruleta con ${entries.length} participantes`">
                        <span class="arrow"></span>
                        <svg viewBox="-102 -102 204 204" :style="{ transform: `rotate(${rotation}deg)` }" :class="{ spinning }"><g v-for="(slice, index) in slices" :key="index"><path :d="slice.path" :fill="slice.fill" stroke="#fff" stroke-width="0.6" /><text x="94" y="0" text-anchor="end" dominant-baseline="central" :font-size="labelSize" :fill="slice.ink" :transform="`rotate(${slice.middle - 90})`">{{ slice.label }}</text></g><circle r="11" fill="#fff" stroke="#14282d" stroke-width="1.5" /></svg>
                    </div>
                    <p v-else-if="entries.length > WHEEL_LIMIT" class="small text-muted">Con más de {{ WHEEL_LIMIT }} participantes no se dibuja la ruleta, pero el sorteo funciona igual.</p>
                    <button type="button" class="btn btn-primary btn-main mt-3" :disabled="spinning || !entries.length" @click="spin">{{ spinning ? 'Girando…' : 'Girar' }}</button>
                </div>
                <div v-else class="row g-3 mt-0 align-items-end" data-share-skip>
                    <template v-if="state.mode === 'list'">
                        <Field v-slot="{ id }" label="Ganadores" class="col-6"><NumberInput :id="id" v-model="state.winners" :max="1000" /></Field>
                        <Field v-slot="{ id }" label="Suplentes" class="col-6"><NumberInput :id="id" v-model="state.reserves" :max="1000" /></Field>
                        <div class="col-12"><button type="button" class="btn btn-primary btn-main" :disabled="!entries.length" @click="draw">Elegir ganadores</button></div>
                    </template>
                    <template v-else>
                        <Field v-slot="{ id }" label="Número de equipos" class="col-6"><NumberInput :id="id" v-model="state.teams" :max="1000" /></Field>
                        <div class="col-6"><button type="button" class="btn btn-primary w-100" :disabled="entries.length < 2" @click="makeTeams">Crear equipos</button></div>
                    </template>
                </div>
                <div :id="result ? 'paso-3' : null" class="outcome mt-3" aria-live="assertive">
                    <template v-if="result">
                        <template v-if="result.kind === 'winners'">
                            <p class="small text-muted mb-1">{{ result.winners.length > 1 ? 'Ganadores' : 'Ganador' }}</p>
                            <ol class="winners" :class="{ single: result.winners.length === 1 }"><li v-for="(name, index) in result.winners" :key="index">{{ name }}</li></ol>
                            <template v-if="result.reserves.length"><p class="small text-muted mb-1 mt-3">Suplentes, en orden</p><ol class="mb-0"><li v-for="(name, index) in result.reserves" :key="index">{{ name }}</li></ol></template>
                        </template>
                        <div v-else class="teams"><div v-for="(team, index) in result.teams" :key="index"><strong>Equipo {{ index + 1 }}</strong><ul class="list-unstyled mb-0"><li v-for="(name, position) in team" :key="position">{{ name }}</li></ul></div></div>
                        <p class="small text-muted mt-3">{{ result.date }} · {{ result.total }} participantes</p>
                    </template>
                </div>
                <div v-if="result" class="d-flex flex-wrap gap-2"><CopyButton :text="text" label="Copiar resultado" /><button v-if="result.kind === 'winners' && result.winners.length === 1 && entries.includes(result.winners[0])" type="button" class="btn btn-sm btn-outline-secondary" @click="removeWinner(result.winners[0])">Quitar de la lista</button></div>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.wheel { position: relative; max-width: 24rem; margin: 0 auto; padding-top: 0.6rem; overflow: hidden; }
.wheel svg { display: block; width: 100%; }
.wheel svg.spinning { transition: transform 4.5s cubic-bezier(0.12, 0.7, 0.12, 1); }
.wheel text { font-weight: 700; }
.arrow { position: absolute; z-index: 1; top: 0; left: 50%; border: 0.8rem solid transparent; border-top: 1.5rem solid #14282d; border-bottom: 0; transform: translateX(-50%); }
.winners { margin: 0; font-size: 1.15rem; font-weight: 700; }
.outcome:not(:empty) { scroll-margin-top: 1rem; }
.winners.single { padding: 1rem; color: #fff; text-align: center; background: var(--tb-deep); border-radius: 0.8rem; list-style: none; font-size: 2rem; line-height: 1.15; overflow-wrap: anywhere; }
.teams { display: grid; grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr)); gap: 0.75rem; }
.teams > div { padding: 0.7rem; border: 1px solid var(--tb-line); border-radius: 0.6rem; }
</style>
