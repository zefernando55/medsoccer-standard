// Shared memory for WebAuthn challenges
// In a serverless environment or distributed system, use Redis or a database.
// For Next.js in single instance mode (like local development), global variable works.

const globalForWebAuthn = global as unknown as {
    registrationChallenges: Map<string, string>;
    authenticationChallenges: Map<string, string>;
};

if (!globalForWebAuthn.registrationChallenges) {
    globalForWebAuthn.registrationChallenges = new Map();
}

if (!globalForWebAuthn.authenticationChallenges) {
    globalForWebAuthn.authenticationChallenges = new Map();
}

export const registrationChallenges = globalForWebAuthn.registrationChallenges;
export const authenticationChallenges = globalForWebAuthn.authenticationChallenges;
