export const URGENT_SUPPORT_SEARCH_TERMS =
  'urgent help mental health NHS 111 option 2 NHS 24 Scotland Breathing Space 0800 83 85 87 Wales CALL 0800 132 737 81066 Northern Ireland Lifeline 0808 808 8000 Samaritans 116 123 116123 Shout 85258 Childline 0800 1111 Relay UK 18001 BSL SignHealth emergency 999 A&E findahelpline';

export function UrgentSupport({ dark = false, headingLevel = 3 }: { dark?: boolean; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <aside
      aria-label="Urgent mental health support"
      className={
        dark
          ? 'hc-urgent-support-dark space-y-2 rounded-xl border border-[#c3d99f]/35 bg-[#11372b]/90 p-4 text-sm leading-relaxed text-[#edf2e7] [&_a]:underline [&_a]:underline-offset-4 [&_a:focus-visible]:outline-[3px] [&_a:focus-visible]:outline-solid [&_a:focus-visible]:outline-offset-[3px] [&_a:focus-visible]:outline-[color:var(--hc-focus-ring-on-dark,#c3d99f)]'
          : 'hc-urgent-support'
      }
    >
      <Heading>Need support now?</Heading>
      <p>
        <strong>Immediate danger:</strong> If a life is at risk or you cannot keep yourself or someone else safe, call{' '}
        <a href="tel:999">999</a> (or your local emergency number) or go to A&amp;E.
      </p>
      <p>
        <strong>Urgent UK mental health help (24/7, free, all ages):</strong> In England and Wales, call{' '}
        <a href="tel:111">111</a> and select option 2 for mental health (in England, ages 5+, you can also{' '}
        <a href="https://111.nhs.uk/">use NHS 111 online</a>). In Scotland, call{' '}
        <a href="https://www.nhs24.scot/">NHS 24</a> on 111 and select the mental health option. In Northern Ireland, call{' '}
        <a href="https://www.lifelinehelpline.info/">Lifeline</a> on <a href="tel:08088088000">0808 808 8000</a>.
      </p>
      <p>
        <strong>Talk, text &amp; under-19s (UK):</strong>{' '}
        <a href="https://www.samaritans.org/how-we-can-help/contact-samaritan/">Samaritans</a> offers free listening
        support, day or night, on <a href="tel:116123">116 123</a> in the UK and Ireland. For free 24/7 confidential
        crisis text support (all ages), text <strong>SHOUT</strong> to <strong>85258</strong> (
        <a href="https://giveusashout.org/">Shout</a>). Under 19s in the UK can call{' '}
        <a href="https://www.childline.org.uk/">Childline</a> free, 24/7, on <a href="tel:08001111">0800 1111</a> (does
        not show on phone bills). See{' '}
        <a href="https://www.nhs.uk/nhs-services/mental-health-services/where-to-get-urgent-help-for-mental-health/">
          NHS urgent-help guidance
        </a>
        .
      </p>
      <details className="hc-urgent-more">
        <summary>More UK nations, accessible &amp; international options</summary>
        <ul>
          <li>
            <strong>Scotland (age 16+):</strong>{' '}
            <a href="https://www.breathingspace.scot/">Breathing Space</a> on <a href="tel:0800838587">0800 83 85 87</a>{' '}
            (free, Mon–Thu 6pm–2am and Fri 6pm–Mon 6am).
          </li>
          <li>
            <strong>Wales (all ages, English &amp; Welsh):</strong>{' '}
            <a href="https://www.callhelpline.org.uk/">C.A.L.L. Mental Health Helpline</a> on{' '}
            <a href="tel:0800132737">0800 132 737</a> or text <strong>help</strong> to <strong>81066</strong> (free, 24/7).
          </li>
          <li>
            <strong>Deaf / hard of hearing / BSL:</strong> Use <strong>Relay UK</strong> (dial <code>18001</code> before
            the number, such as <code>18001 111</code> or Lifeline textphone <code>18001 0808 808 8000</code>), text{' '}
            <strong>DEAF</strong> to <strong>85258</strong> (SignHealth crisis text), or use <strong>999 BSL</strong> and
            NHS BSL video relay (SignVideo / Contact Scotland BSL).
          </li>
          <li>
            <strong>Outside the UK:</strong> Use your local emergency services or find free confidential support at{' '}
            <a href="https://findahelpline.com/">Find A Helpline</a>.
          </li>
        </ul>
      </details>
    </aside>
  );
}

