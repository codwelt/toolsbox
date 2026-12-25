<script setup>
// Solo entran en el paquete los iconos listados aquí. Los de cada herramienta se eligen en config/tools.php.
const icons = import.meta.glob(
    '/node_modules/bootstrap-icons/icons/{file-zip,scissors,aspect-ratio,arrow-left-right,droplet-half,qr-code,upc-scan,star,palette,file-text,braces,unlock,image,code-slash,filetype-css,filetype-xml,filetype-json,filetype-js,list-nested,robot,graph-up-arrow,type-h1,globe2,whatsapp,emoji-smile,flag,123,text-paragraph,clipboard-data,spellcheck,search,share,check2,grid,x-lg,cloud-arrow-up,file-earmark-text,cash-coin,receipt,calculator,percent,sort-numeric-down,graph-up,bank,shop,upc,star-half,menu-button-wide,envelope-at,person-vcard,lightbulb,bullseye,link-45deg,trophy,files,file-earmark-break,file-earmark-zip,pen,file-earmark-image,file-image,file-earmark-check,people,clock-history,shield-check,file-earmark-ruled,receipt-cutoff,arrow-counterclockwise,arrow-right,check2-circle,chevron-down,download,eye,images,magic,sliders,wifi,telephone,chat-dots,geo-alt,calendar-event,building,cart,table,printer,eyedropper,card-text,clipboard-check,house-up,house-door,calendar3,calendar-check,piggy-bank,sun,gift,patch-check,box-seam,credit-card,file-earmark-person,heart-pulse,briefcase,box-arrow-right,clipboard2-check,cart-check,wallet2,cash-stack,egg-fried,columns-gap,crosshair,bag,question-circle,building-check,facebook,instagram,tiktok,youtube,linkedin,twitter-x}.svg',
    { query: '?raw', import: 'default', eager: true }
);

defineProps({ name: { type: String, required: true } });

const markup = (name) => icons[`/node_modules/bootstrap-icons/icons/${name}.svg`] || '';
</script>

<template>
    <span class="tool-icon" aria-hidden="true" v-html="markup(name)"></span>
</template>

<style scoped>
.tool-icon {
    display: inline-flex;
    flex: none;
}

.tool-icon :deep(svg) {
    width: 1em;
    height: 1em;
}
</style>
