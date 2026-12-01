import type { EvidenceLevel, PillarType } from '@/lib/presets/types';

// General adult guidance checked against the linked NHS sources on 2026-10-28.
// Visual explanations describe this app's illustrative model, not clinical rules.
export const PILLAR_GUIDES = {
  Fitness: {
    heading: 'Move more and build capacity',
    goal: 'Movement and strength activity support fitness and everyday function.',
    firstStep: 'Choose a manageable walk, cycle or other activity you enjoy, then build gradually.',
    guidance: 'For adults aged 19–64 (and 65+ alongside balance and flexibility), UK CMO and NHS guidance describes at least 150 minutes of moderate activity or 75 minutes of vigorous activity each week, plus strengthening activity on at least 2 days. Children and young people aged 5–18 follow different UK CMO guidance: an average of at least 60 minutes of moderate-to-vigorous movement per day across the week, plus activities that strengthen muscles and bones. Adapt activity to your health and ability.',
    visual: 'This scene changes colour and movement with weekly aerobic minutes. Its cut-offs below 60 and above 350 minutes are illustrative choices, not exercise limits or personal risk estimates. Strength activity is not represented by this scene.',
    sourceLabel: 'NHS: adult physical activity guidance (19–64)',
    sourceUrl: 'https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-for-adults-aged-19-to-64/',
  },
  Nutrition: {
    heading: 'Build a balanced eating pattern',
    goal: 'Food choices work together across the day and week; a single percentage cannot describe diet quality.',
    firstStep: 'Try adding vegetables, beans or a higher-fibre starchy food to a familiar meal.',
    guidance: 'The NHS Eatwell Guide describes variety and balance across food groups. It does not set a diet-quality percentage or purity grade for this illustrative setting.',
    visual: 'The nutrition scene responds to food-pattern inputs, including the food variety setting. Its neutral blue tones illustrate those settings, not a good/bad food rating, nutrient intake or metabolic health.',
    sourceLabel: 'NHS: the Eatwell Guide',
    sourceUrl: 'https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/the-eatwell-guide/',
  },
  Sleep: {
    heading: 'Support sleep and recovery',
    goal: 'Sleep duration, routines and how you feel during the day all matter.',
    firstStep: 'Choose a consistent getting-up time and a regular wind-down routine.',
    guidance: 'Adults generally need 7–9 hours of sleep, with individual variation. Children and young people generally need more sleep: typically 9–12 hours for ages 6–12 and 8–10 hours for ages 13–18. Seek support if persistent sleep problems affect daily life; duration alone does not establish sleep quality.',
    visual: 'Below 6 hours, the 3D core becomes slower and dimmer; otherwise it brightens. This illustrates the chosen duration, not sleep stages, brain clearance or measured recovery.',
    sourceLabel: 'NHS: sleep needs and insomnia support',
    sourceUrl: 'https://www.nhs.uk/conditions/insomnia/',
  },
  Stress: {
    heading: 'Make room for coping and recovery',
    goal: 'Managing stress can include practical changes, rest, relaxation and support from other people.',
    firstStep: 'Try a short, comfortable breathing practice, or talk with someone you trust.',
    guidance: 'NHS advice includes manageable targets, breathing exercises and seeking support. A stress rating is a personal description, not a diagnosis.',
    visual: 'A chosen stress rating above 6 changes the seesaw tilt and colour. The seesaw is a metaphor; it does not measure hormones or nervous-system activity.',
    sourceLabel: 'NHS: getting help with stress',
    sourceUrl: 'https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/stress/',
  },
  Systems: {
    heading: 'Connect the habits',
    goal: 'Explore movement, food, sleep and stress together. Social connection and support matter too.',
    firstStep: 'Pick one manageable habit to repeat this week, perhaps an activity with someone else.',
    guidance: 'NHS wellbeing guidance brings together activity, relationships, learning, giving and mindfulness. Sustainable habits and daily function matter more than maximising every slider.',
    visual: 'The combined 3D scene currently responds to activity, sleep, stress and the scenario’s relaxation-practice input. Nutrition and strength do not change its combined colour. It is not a complete model of health or an overall health score.',
    sourceLabel: 'NHS: five steps to mental wellbeing',
    sourceUrl: 'https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/five-steps-to-mental-wellbeing/',
  },
} satisfies Record<PillarType, {
  heading: string;
  goal: string;
  firstStep: string;
  guidance: string;
  visual: string;
  sourceLabel: string;
  sourceUrl: string;
}>;

export const PARAMETER_GUIDES = {
  aerobic: {
    label: 'Weekly aerobic activity',
    hint: 'Weekly adult movement minutes (19+ reference; ages 5–18 average 60 min/day). Intensity matters; see the Guide.',
    meaning: 'MVPA means moderate-to-vigorous physical activity. Moderate activity makes you breathe faster while still allowing conversation. Reference ranges here follow adult UK CMO and NHS guidance (19–64 and 65+); children and young people aged 5–18 follow different UK CMO guidance (an average of 60 minutes per day plus muscle and bone strengthening). This simplified slider does not convert vigorous minutes into moderate-equivalent minutes.',
  },
  sleep: {
    label: 'Sleep Duration',
    hint: 'Adults often need 7–9 hours (ages 6–12: 9–12h; ages 13–18: 8–10h); quality and routine also matter.',
    meaning: 'Hours of sleep per night in the scenario. Adult reference ranges are typically 7–9 hours; children aged 6–12 typically need 9–12 hours and young people aged 13–18 typically need 8–10 hours. This setting does not measure sleep quality, regularity or sleep disorders.',
  },
  nutrition: {
    label: 'Food variety setting',
    hint: 'An illustrative setting, not a diet-quality percentage or purity grade.',
    meaning: 'An illustrative setting for exploring food variety across meals in the scenario. It is not a diet-quality percentage, purity grade or measured score; use the NHS Eatwell Guide for balanced food variety.',
  },
  stress: {
    label: 'Perceived Stress Level',
    hint: 'A chosen rating: 1 is lower stress, 10 is higher stress.',
    meaning: 'A subjective stress rating for exploring the scene. It is not a clinical test or a measurement of cortisol, heart-rate variability or nervous-system balance.',
  },
} as const;

export const EVIDENCE_GUIDES: Record<EvidenceLevel, string> = {
  'Guideline-level': 'General habit guidance is linked to published guidance. This label does not validate the example parameter values or visual rules.',
  Unreviewed: 'Content has not been checked against the reviewed catalogue. Clinical wording and unsupported evidence tags are withheld.',
  'High-quality review': 'Tagged as drawing on a research review. Relevance depends on the studies and how their findings are used.',
  Emerging: 'Early or developing evidence; conclusions may change.',
  'Emerging / Review': 'Developing evidence or a review of it; check the original research and its limits.',
  Experimental: 'Exploratory content. It does not establish a proven health intervention or a routine recommendation.',
};

export const ENGINE_GLOSSARY = [
  ['Core and lattice', 'The central shape and outer mesh are visual metaphors for interacting habits. They are not an anatomical scan or a picture of tissue damage.'],
  ['Colour and movement', 'Colours are specific to each scene. Blue or purple can identify a scene rather than a warning. Movement and glow respond to selected inputs; they are not measured body signals.'],
  ['Particles', 'Visual texture. Lite 3D uses fewer particles to reduce graphics work; their number is not a health measure.'],
  ['2D shapes', 'Labelled scales and markers show the selected control values. Their ends are the slider limits, not recommended targets. Read the values with the guidance; a higher value is not automatically better.'],
  ['CBT-I', 'Cognitive behavioural therapy for insomnia: a structured approach to thoughts and behaviours that keep sleep problems going.'],
  ['Circadian', 'Relating to the roughly 24-hour body clock and daily rhythms.'],
  ['HRV', 'Heart-rate variability: variation in the time between heartbeats. This app does not measure it.'],
  ['Allostatic resilience', 'A term about coping with demands and recovering. The app does not calculate or measure this capacity.'],
  ['Shield, fog, micro-cracks and resonance', 'Visual-metaphor terms used in earlier scenario copy. They are not observations of hormones, tissue damage or a physical structure in your body.'],
] as const;
