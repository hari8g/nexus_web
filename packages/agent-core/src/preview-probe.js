/** True when HTTP response body looks like an HTML page (not empty / JSON-only). */
export function looksLikeHtmlBody(body) {
    const trimmed = body.trim().toLowerCase();
    if (trimmed.length < 20)
        return false;
    return (trimmed.includes('<!doctype') ||
        trimmed.includes('<html') ||
        (trimmed.includes('<head') && trimmed.includes('<body')));
}
/** curl -w "%{http_code}" and similar probes must show HTTP 200. */
export function localhostCurlLooksSuccessful(output, exitCode) {
    if (exitCode !== 0)
        return false;
    const plain = output.trim();
    if (!plain)
        return false;
    if (plain === '200')
        return true;
    if (/^2\d{2}$/.test(plain))
        return true;
    return /\b200\b/.test(plain);
}
export function previewUrlsMatch(loaded, target) {
    if (!loaded || loaded === 'about:blank')
        return false;
    try {
        const a = new URL(loaded);
        const b = new URL(target);
        return a.origin === b.origin;
    }
    catch {
        return false;
    }
}
//# sourceMappingURL=preview-probe.js.map