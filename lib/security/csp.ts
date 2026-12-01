export const CSP_NONCE_HEADER = 'x-nonce';
export const CSP_REPORT_ONLY_HEADER = 'Content-Security-Policy-Report-Only';

const VALID_NONCE_PATTERN = /^[A-Za-z0-9+/_-]+={0,2}$/;

export interface ReportOnlyCspOptions {
  nonce: string;
  isDev?: boolean;
  isHttps?: boolean;
}

/**
 * Generates a cryptographically random 16-byte (128-bit) base64 nonce.
 * Compatible with both Edge and Node.js Web Crypto runtimes.
 */
export function generateCspNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export function isValidCspNonce(nonce: string): boolean {
  return nonce.length > 0 && VALID_NONCE_PATTERN.test(nonce);
}

/**
 * Determines whether the incoming request arrived over HTTPS, honoring the
 * first hop of `x-forwarded-proto` when present (e.g., behind a reverse proxy).
 */
export function isHttpsRequest(protocol: string, forwardedProto?: string | null): boolean {
  const forwarded = forwardedProto?.split(',')[0]?.trim().toLowerCase();
  if (forwarded) return forwarded === 'https';
  return protocol.toLowerCase() === 'https:';
}

/**
 * Builds the strict nonce-based Content-Security-Policy-Report-Only header value.
 * Emitted in Report-Only mode alongside the baseline enforced containment CSP
 * configured in next.config.ts.
 */
export function buildReportOnlyCsp({ nonce, isDev = false, isHttps = false }: ReportOnlyCspOptions): string {
  if (!isValidCspNonce(nonce)) {
    throw new RangeError('Invalid CSP nonce: must be a non-empty base64/base64url token.');
  }

  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    ...(isDev ? ["'unsafe-eval'"] : []),
  ].join(' ');

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "style-src-elem 'self'",
    "style-src-attr 'unsafe-inline'",
    "img-src 'self'",
    "font-src 'self'",
    "media-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ];

  if (isHttps) {
    directives.push('upgrade-insecure-requests');
  }

  return directives.join('; ');
}

/**
 * Extracts the first valid nonce from script-src (falling back to default-src)
 * in a CSP header value.
 */
export function extractCspNonce(cspHeader: string | null | undefined): string | null {
  if (!cspHeader) return null;
  const directives = cspHeader.split(';').map(part => part.trim());
  const target =
    directives.find(dir => dir.startsWith('script-src')) ??
    directives.find(dir => dir.startsWith('default-src'));
  if (!target) return null;
  for (const token of target.split(/\s+/).slice(1)) {
    const match = token.match(/^'nonce-([A-Za-z0-9+/_-]+={0,2})'$/);
    if (match) return match[1];
  }
  return null;
}
