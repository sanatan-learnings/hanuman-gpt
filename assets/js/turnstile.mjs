let turnstileScript;
export function loadTurnstile() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (!turnstileScript) turnstileScript = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.onload = () => window.turnstile ? resolve(window.turnstile) : reject(Error('Verification unavailable'));
        script.onerror = () => { turnstileScript = null; reject(Error('Verification unavailable')); };
        document.head.appendChild(script);
    });
    return turnstileScript;
}
