import './bootstrap';

// Del JavaScript de Bootstrap solo se usan los menús desplegables. Los estilos van en css/app.css.
import 'bootstrap/js/dist/dropdown';

import { createApp, h } from 'vue';
import { createInertiaApp, router } from '@inertiajs/vue3';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { syncHead } from './lib/head';

createInertiaApp({
    resolve: (name) => resolvePageComponent(`./Pages/${name}.vue`, import.meta.glob('./Pages/**/*.vue')),
    setup({ el, App, props, plugin }) {
        createApp({ render: () => h(App, props) })
            .use(plugin)
            .mount(el);
    },
});

router.on('navigate', (event) => {
    syncHead(event.detail.page.props.meta);

    // Aviso a Google Tag Manager en cada navegación sin recarga
    if (window.dataLayer) {
        window.dataLayer.push({
            event: 'inertia_page_view',
            path: window.location.pathname + window.location.search,
            title: document.title,
        });
    }
});
