/** Mensaje de error del servidor, también cuando la petición esperaba un archivo (blob). */
export async function serverErrorMessage(error, fallback) {
    let data = error?.response?.data;
    if (data instanceof Blob) {
        try {
            data = JSON.parse(await data.text());
        } catch {
            return fallback;
        }
    }
    const firstFieldError = data?.errors ? Object.values(data.errors)[0]?.[0] : null;
    return firstFieldError || data?.message || fallback;
}
