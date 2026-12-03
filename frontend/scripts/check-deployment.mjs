// Read-only check for the API used by a release. No Jev key or contribution is needed.
const base = process.argv[2]?.replace(/\/+$/, '');
if (!base) {
    console.error('Usage: npm run check:deployment -- https://your-site.example/api');
    process.exit(1);
}

async function read(path) {
    const response = await fetch(base + path, { signal: AbortSignal.timeout(15000), redirect: 'error' });
    if (!response.ok) throw new Error(path + ' returned HTTP ' + response.status);
    if (!response.headers.get('content-type')?.includes('application/json')) {
        throw new Error(path + ' did not return JSON. Check the API proxy.');
    }
    return response.json();
}

try {
    const health = await read('/health');
    if (health.status !== 'ok' || health.api_version !== 2) throw new Error('Deploy the v2 API at ' + base);
    const schema = await read('/openapi.json');
    for (const path of ['/jev/connection', '/score', '/review', '/analyze', '/community/contributions', '/community/agent-usage']) {
        if (!schema.paths?.[path]?.post) throw new Error('Missing POST ' + path);
    }
    const summary = await read('/community/summary?days=1');
    if (summary.days !== 1 || summary.daily?.length !== 1 || !summary.totals) {
        throw new Error('Community storage did not return a daily summary.');
    }
    console.log('Verified EasyAI v2 routes and community storage at ' + base);
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
