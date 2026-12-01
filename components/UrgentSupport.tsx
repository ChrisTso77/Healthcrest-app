export const URGENT_SUPPORT_SEARCH_TERMS = 'urgent help mental health NHS 111 Samaritans 116 123 116123 emergency 999 A&E';

export function UrgentSupport({ dark = false, headingLevel = 3 }: { dark?: boolean; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <aside aria-label="Urgent mental health support" className={dark
      ? 'hc-urgent-support-dark space-y-2 rounded-xl border border-[#c3d99f]/35 bg-[#11372b]/90 p-4 text-sm leading-relaxed text-[#edf2e7] [&_a]:underline [&_a]:underline-offset-4 [&_a:focus-visible]:outline-[3px] [&_a:focus-visible]:outline-solid [&_a:focus-visible]:outline-offset-[3px] [&_a:focus-visible]:outline-[color:var(--hc-focus-ring-on-dark,#c3d99f)]'
      : 'hc-urgent-support'}>
      <Heading>Need support now?</Heading>
      <p>In England, for urgent mental health help, <a href="https://111.nhs.uk/">use NHS 111 online</a> or call <a href="tel:111">111</a> and select the mental health option. <a href="https://www.samaritans.org/how-we-can-help/contact-samaritan/">Samaritans</a> offers free listening support, day or night, on <a href="tel:116123">116 123</a> in the UK and Ireland.</p>
      <p>If a life is at risk or you cannot keep yourself or someone else safe, call <a href="tel:999">999</a> or go to A&amp;E. Outside the UK, use your local urgent services. <a href="https://www.nhs.uk/nhs-services/mental-health-services/where-to-get-urgent-help-for-mental-health/">NHS urgent-help guidance</a>.</p>
    </aside>
  );
}
