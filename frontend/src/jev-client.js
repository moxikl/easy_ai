export const keyConsole = 'https://console.typesafe.ai/keys';
export const missingKey = 'Connect your TypeSafe API key to use Jev.';

export async function jevPost(base, path, key, payload, signal = AbortSignal.timeout(30000)) {
    if (!key) throw Object.assign(new Error(missingKey), { status: 401 });
    const url = new URL(base + path, globalThis.location?.origin);
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) {
        throw new Error('Use an HTTPS EasyAI API to connect your key.');
    }
    let response;
    try {
        response = await fetch(url, {
            method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
            cache: 'no-store', signal,
            headers: { Authorization: 'Bearer ' + key, ...(payload && { 'Content-Type': 'application/json' }) },
            body: payload && JSON.stringify(payload),
        });
    } catch {
        throw new Error('Could not reach the Jev service. Check your connection and try again.');
    }
    const body = await response.json().catch(() => null);
    if (response.status === 404) throw new Error('The EasyAI API needs the personal-key update.');
    if (!response.ok) throw Object.assign(new Error(typeof body?.detail === 'string' ? body.detail : 'Jev is unavailable.'), { status: response.status });
    return body;
}

export async function verifyJevKey(base, key) {
    const body = await jevPost(base, '/jev/connection', key);
    if (body?.connected !== true) throw new Error('The API could not confirm access to Jev.');
}

export async function requestJevReview(base, mode, text, key) {
    const body = await jevPost(base, '/review', key, { mode, text });
    if (!Array.isArray(body?.findings)) throw new Error('Incomplete Jev review.');
    return body;
}
