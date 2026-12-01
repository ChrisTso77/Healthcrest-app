import { headers } from 'next/headers';
import "./globals.css";
import { pageMetadata, SITE_URL, SITE_DESCRIPTION, WEBSITE_SCHEMA } from "@/lib/siteMetadata";
import { MeasurementProvider } from '@/components/MeasurementProvider';
import { PlannerNavigationGuardProvider } from '@/components/PlannerNavigationGuard';
import { deploymentAllowsMeasurement } from '@/lib/privacy/measurement';
import { CSP_NONCE_HEADER } from '@/lib/security/csp';

export const metadata = {
  ...pageMetadata('Healthcrest', SITE_DESCRIPTION, '/'),
  metadataBase: new URL(SITE_URL),
  referrer: 'no-referrer' as const,
  authors: [{ name: 'Chris Tsoto', url: SITE_URL + '/about' }],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const nonce = (await headers()).get(CSP_NONCE_HEADER) ?? undefined;
  return (
    <html lang="en">
      <head>
        <noscript>
          {/* eslint-disable-next-line @next/next/no-css-tags -- progressive-enhancement stylesheet loaded only when JS is disabled */}
          <link rel="stylesheet" href="/no-script.css" />
        </noscript>
      </head>
      <body>
        <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: JSON.stringify(WEBSITE_SCHEMA).replace(/</g, '\\u003c') }} />
        <MeasurementProvider enabled={deploymentAllowsMeasurement(process.env.HEALTHCREST_TELEMETRY_ENABLED, process.env.VERCEL_ENV)}>
          <PlannerNavigationGuardProvider>
            {children}
          </PlannerNavigationGuardProvider>
        </MeasurementProvider>
      </body>
    </html>
  );
}
