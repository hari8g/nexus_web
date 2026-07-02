import { describe, expect, it } from 'vitest';
import {
  localhostCurlLooksSuccessful,
  looksLikeHtmlBody,
  previewUrlsMatch,
} from '../preview-probe.js';

describe('preview-probe', () => {
  it('detects HTML bodies', () => {
    expect(looksLikeHtmlBody('<!DOCTYPE html><html><body>hi</body></html>')).toBe(true);
    expect(looksLikeHtmlBody('200')).toBe(false);
    expect(looksLikeHtmlBody('')).toBe(false);
  });

  it('accepts curl http_code 200 output', () => {
    expect(localhostCurlLooksSuccessful('200', 0)).toBe(true);
    expect(localhostCurlLooksSuccessful('', 0)).toBe(false);
    expect(localhostCurlLooksSuccessful('200', 1)).toBe(false);
  });

  it('matches preview URLs by origin', () => {
    expect(previewUrlsMatch('http://localhost:3000/', 'http://localhost:3000')).toBe(true);
    expect(previewUrlsMatch('about:blank', 'http://localhost:3000')).toBe(false);
  });
});
