<script setup>
import { computed, reactive } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import Panel from '@/Components/Panel.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { currencies, getCurrency } from '@/lib/money';
import { amountInWords, MAX_DIGITS, splitAmount } from '@/lib/numberWords';
import { downloadText } from '@/lib/files';

defineOptions({ layout: AppLayout });

const state = reactive({ text: '1.250.000', currency: 'COP', style: 'upper', cents: 'auto', full: true, ending: '' });
const options = computed(() => ({ style: state.style, cents: state.cents, full: state.full, suffix: state.ending }));
const rows = computed(() => state.text.split('\n').filter((line) => line.trim()).slice(0, 1000).map((line) => {
    const amount = splitAmount(line);
    const words = amount && !line.includes('-') ? amountInWords(amount, state.currency, options.value) : '';
    const error = !amount ? 'No es un número' : line.includes('-') ? 'Escribe el valor sin signo' : words ? '' : `Máximo ${MAX_DIGITS} cifras`;
    return { line: line.trim(), words, error };
}));
const output = computed(() => rows.value.map((row) => row.words || row.error).join('\n'));
const examples = computed(() => (state.currency === 'MXN' ? [['fraction', 'M.N.', '50/100 M.N.']] : state.currency === 'COP' ? [['auto', 'M/CTE', 'M/CTE']] : []));
const csv = () => downloadText(`\ufeffValor;En letras\n${rows.value.map((row) => `"${row.line.replace(/"/g, '""')}";"${row.words || row.error}"`).join('\n')}`, 'valores-en-letras.csv', 'text/csv');
</script>

<template>
    <ToolGrid>
        <SharedState :state="state" />
        <Panel title="Valor en números" data-share-skip>
            <Field v-slot="{ id }" label="Escribe un valor por línea" help="Acepta puntos y comas: 1.250.000, 1,250,000.50 o 1250,5."><textarea :id="id" v-model="state.text" class="form-control form-control-lg" rows="3"></textarea></Field>
            <div class="row g-3 mt-1">
                <Field v-slot="{ id }" label="Moneda" class="col-sm-6"><select :id="id" v-model="state.currency" class="form-select"><option value="">Solo el número</option><option v-for="item in currencies" :key="item.code" :value="item.code">{{ item.label }} ({{ item.code }})</option></select></Field>
                <Field v-slot="{ id }" label="Texto al final (opcional)" class="col-sm-6"><input :id="id" v-model="state.ending" type="text" class="form-control" placeholder="Ej.: M/CTE, M.N." maxlength="20" /></Field>
                <div class="col-12"><span class="form-label small fw-semibold d-block mb-1">Letra</span><Segmented v-model="state.style" label="Letra" :options="[['upper', 'MAYÚSCULAS'], ['title', 'Primera mayúscula'], ['lower', 'minúsculas']]" /></div>
                <template v-if="state.currency">
                    <div class="col-12"><span class="form-label small fw-semibold d-block mb-1">Centavos</span><Segmented v-model="state.cents" label="Centavos" :options="[['auto', 'En letras'], ['fraction', '50/100'], ['none', 'Omitir']]" /></div>
                    <div class="col-12 d-flex flex-wrap align-items-center gap-3">
                        <div v-if="getCurrency(state.currency).full" class="form-check mb-0"><input id="words-full" v-model="state.full" type="checkbox" class="form-check-input" /><label for="words-full" class="form-check-label">Decir «{{ getCurrency(state.currency).words[1] }} {{ getCurrency(state.currency).full }}{{ /[aeiouo]$/.test(getCurrency(state.currency).full) ? 's' : 'es' }}»</label></div>
                        <button v-for="[cents, ending, label] in examples" :key="label" type="button" class="btn btn-sm btn-outline-secondary" @click="Object.assign(state, { cents, ending, full: false })">Formato {{ label }}</button>
                    </div>
                </template>
            </div>
        </Panel>
        <template #result>
            <Panel title="En letras">
                <template #actions><CopyButton :text="output" /></template>
                <p v-if="!rows.length" class="text-muted small mb-0">Escribe un valor para verlo en letras.</p>
                <ul v-else class="list-unstyled mb-0 words" aria-live="polite">
                    <li v-for="(row, index) in rows.slice(0, 50)" :key="index"><span class="small text-muted">{{ row.line }}</span><strong :class="{ 'text-danger': row.error }">{{ row.words || row.error }}</strong></li>
                </ul>
                <button v-if="rows.length > 1" type="button" class="btn btn-sm btn-outline-primary mt-3" @click="csv">Descargar lista en CSV</button>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.words { max-height: 30rem; overflow: auto; }
.words li { display: grid; gap: 0.15rem; padding: 0.6rem 0; border-bottom: 1px solid var(--tb-line); }
.words li:last-child { border: 0; }
.words strong { font-size: 1.1rem; overflow-wrap: anywhere; }
</style>
