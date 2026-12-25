import { computed } from 'vue';
import { longDate } from './saved';
import { useBusinessDocument } from './useBusinessDocument';

/** Modelo del documento, texto para copiar y campos por completar de los borradores legales. */
export function useLegalDocument(title, state, build) {
    const { profile, business } = useBusinessDocument('legal', state);
    const sections = computed(() => build({ ...state, business: { ...profile, area: state.area }, since: longDate(state.date) }));
    const text = computed(() => [title.toUpperCase(), ...sections.value.map(([heading, body], index) => `${index + 1}. ${heading}\n${body}`)].join('\n\n'));
    const escape = (value) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    /** HTML sencillo para pegar en WordPress u otro editor. */
    const html = computed(() => `<h1>${title}</h1>\n${sections.value.map(([heading, body], index) => `<h2>${index + 1}. ${escape(heading)}</h2>\n${body.split('\n\n').map((part) => {
        const lines = part.split('\n').map(escape);
        const start = lines.findIndex((line) => line.startsWith('• '));
        if (start < 0) return `<p>${lines.join('<br>')}</p>`;
        return `${start ? `<p>${lines.slice(0, start).join('<br>')}</p>\n` : ''}<ul>${lines.slice(start).map((line) => `<li>${line.slice(2)}</li>`).join('')}</ul>`;
    }).join('\n')}`).join('\n')}`);
    const missing = computed(() => [...new Set(text.value.match(/\[[^\]\n]+\]/g) || [])]);
    const document = computed(() => ({
        title, number: '', accent: profile.accent, paper: state.paper, logo: profile.logo, business: { ...business.value, name: profile.name || 'Nombre del negocio' }, meta: [],
        blocks: sections.value.map(([heading, body], index) => ({ type: 'text', title: `${index + 1}. ${heading.toUpperCase()}`, text: body, size: 10 })),
    }));
    return { profile, text, html, missing, document };
}
