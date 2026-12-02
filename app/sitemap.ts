import type { MetadataRoute } from 'next';
import { LEARNING_GUIDES, GUIDE_SOURCE_CHECKED_ON } from '@/lib/education/learningGuides';
import { approvedInteractiveToolsEnabled } from '@/lib/education/tools/publication';
import { SITE_URL } from '@/lib/siteMetadata';

export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = ['/', '/start', '/learn', ...(approvedInteractiveToolsEnabled() ? ['/learn/tools'] : []), '/engine', '/next-step', '/about', '/contact', '/storage', '/privacy'];
  return routes
    .map(path => ({ url: new URL(path, SITE_URL).toString() }))
    .concat(LEARNING_GUIDES.map(guide => ({ url: SITE_URL + '/learn/' + guide.slug, lastModified: GUIDE_SOURCE_CHECKED_ON })));
}
