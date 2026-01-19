// Polyfill for Edge Runtime
if (typeof process === 'undefined') {
    (globalThis as any).process = {
        env: {},
        version: 'v20.0.0',
        versions: { node: '20.0.0' },
        nextTick: (cb: any) => setTimeout(cb, 0),
    };
} else {
    // Check if we are in a limited environment
    try {
        if (!(process as any).version) (process as any).version = 'v20.0.0';
        if (!(process as any).versions) (process as any).versions = { node: '20.0.0' };
    } catch (e) {
        // Fallback for extremely restrictive environments
    }
}

export { };
