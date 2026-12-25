import { computed, onMounted, reactive } from 'vue';
import { isoDate, readSaved, writeSaved } from './saved';

const emptyProfile = () => ({ name: '', document: '', phone: '', email: '', address: '', accent: '#0a6b75', logo: null });

/** Datos del emisor, fecha de hoy y consecutivo sugerido para cotizaciones, cuentas de cobro y recibos. */
export function useBusinessDocument(kind, state) {
    const profile = reactive(emptyProfile());

    onMounted(() => {
        state.date ||= isoDate();
        const last = readSaved('consecutivos')?.[kind];
        if (last && state.number === '1') state.number = next(last);
    });

    const next = (value) => String(value).replace(/\d+(?!.*\d)/, (digits) => String(Number(digits) + 1).padStart(digits.length, '0'));

    /** Solo se recuerda el consecutivo si la persona decidió guardar sus datos. */
    function rememberNumber() {
        if (readSaved('negocio') && /\d/.test(state.number)) writeSaved('consecutivos', { ...readSaved('consecutivos'), [kind]: state.number });
    }

    const business = computed(() => ({
        name: profile.name || 'Tu nombre o empresa',
        lines: [profile.document, profile.address, [profile.phone, profile.email].filter(Boolean).join(' · ')].filter(Boolean),
    }));

    return { profile, business, rememberNumber };
}
