import { describe, expect, it } from 'vitest';
import {
  buildReportOnlyCsp,
  CSP_NONCE_HEADER,
  CSP_REPORT_ONLY_HEADER,
  extractCspNonce,
  generateCspNonce,
  isHttpsRequest,
  isValidCspNonce,
} from './csp';

function parseDirectives(policy: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const entry of policy.split(';')) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const spaceIndex = trimmed.indexOf(' ');
    if (spaceIndex === -1) {
      map.set(trimmed, '');
    } else {
      map.set(trimmed.slice(0, spaceIndex), trimmed.slice(spaceIndex + 1));
    }
  }
  return map;
}

describe('lib/security/csp', () => {
  it('exports expected header constants', () => {
    expect(CSP_NONCE_HEADER).toBe('x-nonce');
    expect(CSP_REPORT_ONLY_HEADER).toBe('Content-Security-Policy-Report-Only');
  });

  it('generates unique 16-byte base64 nonces across repeated calls', () => {
    const nonces = new Set<string>();
    for (let i = 0; i < 64; i += 1) {
      const nonce = generateCspNonce();
      expect(nonce).toMatch(/^[A-Za-z0-9+/]{22}==$/);
      expect(Buffer.from(nonce, 'base64')).toHaveLength(16);
      expect(isValidCspNonce(nonce)).toBe(true);
      nonces.add(nonce);
    }
    expect(nonces.size).toBe(64);
  });

  it('builds a strict production Report-Only CSP with no unsafe script directives', () => {
    const nonce = generateCspNonce();
    const policy = buildReportOnlyCsp({ nonce, isDev: false, isHttps: false });
    const directives = parseDirectives(policy);

    expect(directives.get('default-src')).toBe("'self'");
    expect(directives.get('script-src')).toBe(`'self' 'nonce-${nonce}' 'strict-dynamic'`);
    expect(directives.get('script-src')).not.toContain('unsafe-inline');
    expect(directives.get('script-src')).not.toContain('unsafe-eval');
    expect(directives.get('style-src')).toBe("'self' 'unsafe-inline'");
    expect(directives.get('style-src-elem')).toBe("'self'");
    expect(directives.get('style-src-attr')).toBe("'unsafe-inline'");
    expect(directives.get('img-src')).toBe("'self'");
    expect(directives.get('font-src')).toBe("'self'");
    expect(directives.get('media-src')).toBe("'self'");
    expect(directives.get('connect-src')).toBe("'self'");
    expect(directives.get('worker-src')).toBe("'self'");
    expect(directives.get('frame-src')).toBe("'none'");
    expect(directives.get('object-src')).toBe("'none'");
    expect(directives.get('base-uri')).toBe("'self'");
    expect(directives.get('form-action')).toBe("'self'");
    expect(directives.get('frame-ancestors')).toBe("'self'");
    expect(directives.has('upgrade-insecure-requests')).toBe(false);
  });

  it('adds unsafe-eval to script-src only when isDev is true', () => {
    const nonce = generateCspNonce();
    const devPolicy = buildReportOnlyCsp({ nonce, isDev: true, isHttps: false });
    const prodPolicy = buildReportOnlyCsp({ nonce, isDev: false, isHttps: false });

    expect(parseDirectives(devPolicy).get('script-src')).toBe(
      `'self' 'nonce-${nonce}' 'strict-dynamic' 'unsafe-eval'`,
    );
    expect(parseDirectives(devPolicy).get('script-src')).not.toContain('unsafe-inline');
    expect(parseDirectives(prodPolicy).get('script-src')).not.toContain('unsafe-eval');
  });

  it('adds upgrade-insecure-requests only on HTTPS requests', () => {
    const nonce = generateCspNonce();
    const httpsPolicy = buildReportOnlyCsp({ nonce, isDev: false, isHttps: true });
    const httpPolicy = buildReportOnlyCsp({ nonce, isDev: false, isHttps: false });

    expect(parseDirectives(httpsPolicy).has('upgrade-insecure-requests')).toBe(true);
    expect(parseDirectives(httpPolicy).has('upgrade-insecure-requests')).toBe(false);
  });

  it('rejects malformed nonces to prevent CSP directive injection', () => {
    for (const invalid of ['', 'abc def', "abc'; object-src *", 'abc\r\nX-Injected: 1', 'bad===']) {
      expect(isValidCspNonce(invalid)).toBe(false);
      expect(() => buildReportOnlyCsp({ nonce: invalid })).toThrow(RangeError);
    }
  });

  it('detects HTTPS from x-forwarded-proto before falling back to request protocol', () => {
    expect(isHttpsRequest('https:', null)).toBe(true);
    expect(isHttpsRequest('http:', null)).toBe(false);
    expect(isHttpsRequest('http:', 'https')).toBe(true);
    expect(isHttpsRequest('http:', 'https, http')).toBe(true);
    expect(isHttpsRequest('https:', 'http')).toBe(false);
    expect(isHttpsRequest('HTTP:', '  HTTPS  ')).toBe(true);
  });

  it('extracts the script-src nonce from a built policy and returns null when absent', () => {
    const nonce = generateCspNonce();
    const policy = buildReportOnlyCsp({ nonce, isDev: false, isHttps: true });
    expect(extractCspNonce(policy)).toBe(nonce);
    expect(extractCspNonce("base-uri 'self'; object-src 'none'")).toBeNull();
    expect(extractCspNonce(null)).toBeNull();
    expect(extractCspNonce(undefined)).toBeNull();
  });
});
