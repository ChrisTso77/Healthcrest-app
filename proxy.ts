import { NextResponse, type NextRequest } from 'next/server';
import {
  buildReportOnlyCsp,
  CSP_NONCE_HEADER,
  CSP_REPORT_ONLY_HEADER,
  generateCspNonce,
  isHttpsRequest,
} from '@/lib/security/csp';

export function proxy(request: NextRequest) {
  const nonce = generateCspNonce();
  const isDev = process.env.NODE_ENV === 'development';
  const isHttps = isHttpsRequest(
    request.nextUrl.protocol,
    request.headers.get('x-forwarded-proto'),
  );
  const reportOnlyCsp = buildReportOnlyCsp({ nonce, isDev, isHttps });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(CSP_NONCE_HEADER, nonce);
  // Overwrite any inbound Content-Security-Policy request header with our
  // generated nonce policy (request-only — never emitted on response.headers)
  // so Next.js's getScriptNonceFromHeaders() reliably extracts our nonce on
  // both local Node and Vercel Serverless runtimes while next.config.ts keeps
  // owning the enforced baseline containment Content-Security-Policy response.
  requestHeaders.set('content-security-policy', reportOnlyCsp);
  requestHeaders.set(CSP_REPORT_ONLY_HEADER, reportOnlyCsp);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  // Emit ONLY Report-Only here so next.config.ts continues owning the enforced
  // baseline Content-Security-Policy and X-Healthcrest-Commit headers intact.
  response.headers.set(CSP_REPORT_ONLY_HEADER, reportOnlyCsp);
  return response;
}

export const config = {
  matcher: [
    {
      source:
        '/((?!api|_next/static|_next/image|media|favicon\\.ico|icon|opengraph-image|robots\\.txt|sitemap\\.xml|no-script\\.css|_vercel).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
