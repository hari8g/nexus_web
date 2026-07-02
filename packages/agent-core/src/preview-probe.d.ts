/** True when HTTP response body looks like an HTML page (not empty / JSON-only). */
export declare function looksLikeHtmlBody(body: string): boolean;
/** curl -w "%{http_code}" and similar probes must show HTTP 200. */
export declare function localhostCurlLooksSuccessful(output: string, exitCode: number): boolean;
export declare function previewUrlsMatch(loaded: string, target: string): boolean;
//# sourceMappingURL=preview-probe.d.ts.map