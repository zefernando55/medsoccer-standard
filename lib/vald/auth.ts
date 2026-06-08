export async function getVALDToken(clientId: string, clientSecret: string) {
    console.log('[VALD Auth] Solicitando token (según script funcional)...');

    try {
        const response = await fetch(`https://auth.prd.vald.com/oauth/token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                grant_type: 'client_credentials',
                client_id: clientId,
                client_secret: clientSecret,
                audience: 'vald-api-external'
            })
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Error VALD Auth: ${error}`);
        }

        const data = await response.json();
        return data.access_token;
    } catch (e: any) {
        console.error('[VALD Auth] Error crítico:', e.message);
        throw e;
    }
}
