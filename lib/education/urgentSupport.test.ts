import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { UrgentSupport, URGENT_SUPPORT_SEARCH_TERMS } from '@/components/UrgentSupport';

describe('UrgentSupport (SG-04)', () => {
  it('includes UK four-nation, under-19, text, accessibility, and international pathways', () => {
    const html = renderToStaticMarkup(createElement(UrgentSupport, { headingLevel: 3 }));
    expect(html).toContain('Need support now?');
    expect(html).toContain('tel:999');
    expect(html).toContain('tel:111');
    expect(html).toContain('https://111.nhs.uk/');
    expect(html).toContain('https://www.nhs24.scot/');
    expect(html).toContain('https://www.breathingspace.scot/');
    expect(html).toContain('0800 83 85 87');
    expect(html).toContain('https://www.callhelpline.org.uk/');
    expect(html).toContain('0800 132 737');
    expect(html).toContain('81066');
    expect(html).toContain('https://www.lifelinehelpline.info/');
    expect(html).toContain('0808 808 8000');
    expect(html).toContain('116 123');
    expect(html).toContain('85258');
    expect(html).toContain('https://giveusashout.org/');
    expect(html).toContain('https://www.childline.org.uk/');
    expect(html).toContain('0800 1111');
    expect(html).toContain('Relay UK');
    expect(html).toContain('18001');
    expect(html).toContain('SignHealth');
    expect(html).toContain('https://findahelpline.com/');
    expect(html).toContain('NHS urgent-help guidance');
  });

  it('omits permanently closed PAPYRUS HOPELINE247 helpline (closed 7 September 2026)', () => {
    const html = renderToStaticMarkup(createElement(UrgentSupport, { headingLevel: 2, dark: true }));
    expect(html).not.toMatch(/papyrus/i);
    expect(html).not.toMatch(/hopeline/i);
    expect(html).not.toContain('0800 068 4141');
    expect(URGENT_SUPPORT_SEARCH_TERMS).not.toMatch(/papyrus|0800 068 4141/i);
  });

  it('indexes four-nation, youth, and accessible terms for search', () => {
    expect(URGENT_SUPPORT_SEARCH_TERMS).toContain('Scotland');
    expect(URGENT_SUPPORT_SEARCH_TERMS).toContain('Wales');
    expect(URGENT_SUPPORT_SEARCH_TERMS).toContain('Northern Ireland');
    expect(URGENT_SUPPORT_SEARCH_TERMS).toContain('Childline');
    expect(URGENT_SUPPORT_SEARCH_TERMS).toContain('Shout');
    expect(URGENT_SUPPORT_SEARCH_TERMS).toContain('Relay UK');
  });
});
