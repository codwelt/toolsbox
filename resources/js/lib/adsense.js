let loading;

/** Descarga AdSense una sola vez, y solo cuando un anuncio está por verse. */
export function loadAdsense(client) {
    loading ??= new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.async = true;
        script.crossOrigin = 'anonymous';
        script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
    });
    return loading;
}
