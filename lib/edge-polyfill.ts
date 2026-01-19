// Polyfill for Edge Runtime
if (typeof process === 'undefined') {
    (globalThis as any).process = {
        env: {},
        version: 'v16.0.0',
        nextTick: (cb: any) => setTimeout(cb, 0),
    };
} else if (!process.version) {
    (process as any).version = 'v16.0.0';
}

export { };
