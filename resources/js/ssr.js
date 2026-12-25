import { createInertiaApp } from '@inertiajs/vue3';
import { renderToString } from '@vue/server-renderer';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createSSRApp, h } from 'vue';

/** HTML interior de una página, sin el contenedor #app. Se usa solo durante el build. */
export async function renderPage(page) {
    let html;

    await createInertiaApp({
        page,
        // Inertia renderiza primero la página y después su contenedor: nos quedamos con la primera.
        render: async (app) => {
            const output = await renderToString(app);
            html ??= output;
            return output;
        },
        resolve: (name) => resolvePageComponent(`./Pages/${name}.vue`, import.meta.glob('./Pages/**/*.vue')),
        setup: ({ App, props, plugin }) => createSSRApp({ render: () => h(App, props) }).use(plugin),
    });

    return html;
}
