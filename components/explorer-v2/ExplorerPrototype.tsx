"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Activity,
  Leaf,
  Moon,
  HeartHandshake,
  ArrowUpRight,
} from "lucide-react";
import {
  useEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { SceneId } from "@/state/PillarsStateTypes";
import {
  journeyAction,
  journeyPlannerHref,
  type JourneyConstraint,
} from "@/lib/education/startJourney";
import { ModalDialog } from "@/components/ModalDialog";
import { UrgentSupport } from "@/components/UrgentSupport";
import { useReducedMotion } from "@/lib/accessibility/useReducedMotion";
import {
  pillarsReducer,
  initialPillarsState,
} from "@/state/PillarsStateMachine";
import { PILLAR_GUIDES } from "@/lib/education/healthGuide";
import type { ExplorerGuideLinks } from "@/lib/education/explorerGuideLinks";
import { FALLBACK_PRESETS } from "@/lib/presets/fallback";
import { settingDelta } from "@/lib/education/settingComparison";
import { HABITS, STEPS, validSetting } from "./model";
import { HabitIllustration } from "./HabitIllustration";
const OptionalScene = dynamic(() => import("./OptionalScene"), { ssr: false });
const OriginalBodyScanner = dynamic(
  () =>
    import("@/components/BodyScanExplorer").then(
      (module) => module.BodyScanExplorer,
    ),
  {
    ssr: false,
    loading: () => (
      <p role="status" className="px-6 pt-24 text-slate-100">
        Loading original Body Scanner…
      </p>
    ),
  },
);

// This is an initial navigation preference, not stored health data. React's
// hydration snapshot avoids postponing the introduction by an extra frame.
const noIntroductionSubscription = () => () => {};
const serverIntroductionSnapshot = () => "pending" as const;

export function ExplorerPrototype({
  reviewMode = true,
  initialScene,
  journeyConstraint,
  guideLinks,
}: {
  guideLinks: ExplorerGuideLinks;
  reviewMode?: boolean;
  initialScene?: SceneId;
  journeyConstraint?: JourneyConstraint;
}) {
  const openingHabit = Math.max(
    0,
    HABITS.findIndex((habit) => habit.scene === initialScene),
  );
  const [state, dispatch] = useReducer(pillarsReducer, {
    ...initialPillarsState,
    renderMode: "2d-canvas",
    activeScene: HABITS[openingHabit].scene,
    activePillar: HABITS[openingHabit].pillar,
  });
  // Scanner ranges differ from V2. Seed a separate state so original scanner
  // controls remain intact without replacing unsaved V2 values or lesson state.
  const [scannerState, scannerDispatch] = useReducer(
    pillarsReducer,
    initialPillarsState,
  );
  const [scannerOpen, setScannerOpen] = useState(false);
  const scannerReturn = useRef<HTMLButtonElement>(null);
  const scannerTrigger = useRef<HTMLButtonElement>(null);
  const explorerScroll = useRef(0);
  const returningFromScanner = useRef(false);
  const [habit, setHabit] = useState(openingHabit);
  const [step, setStep] = useState(0);
  const lessonHeading = useRef<HTMLHeadingElement>(null);
  const [habitSelection, setHabitSelection] = useState(0);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const focusStep = useRef(false);
  useEffect(() => {
    if (habitSelection === 0) return;
    lessonHeading.current?.focus({ preventScroll: true });
    document.getElementById("ev2-lesson")?.scrollIntoView({ block: "start" });
  }, [habitSelection]);
  useEffect(() => {
    if (focusStep.current) {
      focusStep.current = false;
      stepHeading.current?.focus();
    }
  }, [step]);
  function navigateStep(next: number) {
    if (next === step) return;
    focusStep.current = true;
    setStep(next);
  }
  const [entryIntroduction] = useState<"show" | "skip">(() =>
    typeof window !== "undefined" && location.hash === "#explore"
      ? "skip"
      : "show",
  );
  const introductionPhase = useSyncExternalStore(
    noIntroductionSubscription,
    () => entryIntroduction,
    serverIntroductionSnapshot,
  );
  const [introChoice, setIntro] = useState<boolean | null>(null);
  const intro = introChoice ?? introductionPhase !== "skip";
  const [drawer, setDrawer] = useState(false);
  const [three, setThree] = useState(false);
  const [paused, setPaused] = useState(true);
  const prefersReducedMotion = useReducedMotion();
  const motionPlaying = !paused && !prefersReducedMotion;
  const [support, setSupport] = useState("Talk with someone you trust");
  const [notice, setNotice] = useState("");
  const icons = [Activity, Leaf, Moon, HeartHandshake];
  const h = HABITS[habit];
  const guide = PILLAR_GUIDES[h.pillar];
  const value = state.parameters[h.key];
  const beginning = initialPillarsState.parameters[h.key];
  useEffect(() => {
    if ((!intro || introductionPhase === "pending") && !drawer) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [intro, drawer, introductionPhase]);
  useEffect(() => {
    if (scannerOpen) {
      scannerReturn.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    } else if (returningFromScanner.current) {
      returningFromScanner.current = false;
      scannerTrigger.current?.focus({ preventScroll: true });
      window.scrollTo(0, explorerScroll.current);
    }
  }, [scannerOpen]);
  function openScanner() {
    explorerScroll.current = window.scrollY;
    scannerDispatch({ type: "RESTORE_PARAMETERS", payload: state.parameters });
    scannerDispatch({ type: "SET_SCENE", payload: h.scene });
    setScannerOpen(true);
  }
  function returnToExplorer() {
    returningFromScanner.current = true;
    setScannerOpen(false);
  }
  function closeIntro() {
    setIntro(false);
    history.replaceState(
      null,
      "",
      location.pathname + location.search + "#explore",
    );
  }
  function change(index: number, next: number) {
    if (validSetting(index, next))
      dispatch({
        type: "UPDATE_PARAM",
        payload: { key: HABITS[index].key, value: next },
      });
  }
  function control(index: number, prefix: string) {
    const setting = HABITS[index];
    return (
      <div className="ev2-control" key={setting.key}>
        <label htmlFor={prefix + setting.key}>
          {setting.label}{" "}
          <strong>
            {state.parameters[setting.key]} {setting.unit}
          </strong>
        </label>
        <input
          id={prefix + setting.key}
          type="range"
          min={setting.min}
          max={setting.max}
          step={setting.step}
          value={state.parameters[setting.key]}
          aria-label={setting.label}
          aria-describedby={prefix + setting.key + "-help"}
          aria-valuetext={`${state.parameters[setting.key]} ${setting.unit}`}
          onChange={(e) => change(index, Number(e.target.value))}
        />
        <p id={prefix + setting.key + "-help"}>
          {setting.min}–{setting.max} {setting.unit}.{" "}
          {index === 3
            ? "Subjective rating, not a diagnosis."
            : index === 1
              ? "Illustrative setting, not a validated diet target."
              : "Scenario input, not a personal recommendation."}
        </p>
      </div>
    );
  }
  function reset() {
    dispatch({
      type: "RESTORE_PARAMETERS",
      payload: initialPillarsState.parameters,
    });
    setNotice("All example values reset to the opening scenario.");
  }
  if (scannerOpen)
    return (
      <main className="hc-engine relative w-full h-dvh bg-slate-950 text-slate-100 font-sans overflow-hidden select-none xl:h-screen">
        <nav
          aria-label="Body Scanner navigation"
          className="absolute inset-x-0 top-0 z-20 flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-slate-700 bg-slate-950 px-4 py-2 text-slate-100 sm:px-6"
        >
          <button
            ref={scannerReturn}
            type="button"
            onClick={returnToExplorer}
            className="min-h-11 rounded-lg border border-emerald-500/60 px-3 text-sm text-emerald-200 focus-visible:outline-2 focus-visible:outline-emerald-300"
          >
            ← Back to Habit Explorer
          </button>
          <p className="hidden text-xs text-slate-300 sm:block">
            Scanner settings are separate. Your Explorer choices are preserved.
          </p>
        </nav>
        <OriginalBodyScanner
          activePillar={scannerState.activePillar}
          parameters={scannerState.parameters}
          dispatch={scannerDispatch}
          onOriginalView={returnToExplorer}
        />
        <aside
          aria-label="Body Scanner educational and age scope"
          className="absolute inset-x-0 bottom-0 z-20 border-t border-slate-700 bg-slate-950/95 px-4 py-2 text-xs leading-snug text-slate-200 sm:px-6"
        >
          Illustrative adult educational model only — not a medical scan,
          diagnostic tool or paediatric assessment (not designed for under-18s).
        </aside>
      </main>
    );
  return (
    <div
      className="ev2"
      data-habit={habit}
      data-intro-ready={introductionPhase !== "pending"}
    >
      <span id="explore" hidden />
      <a className="ev2-skip" href="#ev2-lesson">
        Skip to lesson
      </a>
      <header className="ev2-header">
        <Link
          href="/"
          prefetch={false}
          className="ev2-brand"
          aria-label="Healthcrest home"
        >
          healthcrest<span>Small habits. A clearer picture.</span>
        </Link>
        <div>
          <span className="ev2-tag">
            {reviewMode
              ? "Explorer / Design preview"
              : "Explorer / Four habits"}
          </span>
          <button onClick={() => setIntro(true)}>Introduction</button>
        </div>
      </header>
      <main className="ev2-main">
        <div className="ev2-heading">
          <p className="ev2-eyebrow">THE HABIT EXPLORER</p>
          <h1>Small habits. A bigger picture.</h1>
          <p>
            A little understanding can go a long way. Choose a habit and make it
            your own learning journey.
          </p>
        </div>
        <nav aria-label="Choose a habit" className="ev2-habits">
          {HABITS.map((item, index) => (
            <button
              key={item.key}
              aria-pressed={habit === index}
              onClick={() => {
                setHabit(index);
                setStep(0);
                dispatch({ type: "SET_SCENE", payload: item.scene });
                setNotice("");
                setHabitSelection((count) => count + 1);
              }}
            >
              <span className="ev2-icon" aria-hidden="true">
                {(() => {
                  const Icon = icons[index];
                  return <Icon size={26} />;
                })()}
              </span>
              <strong>{item.name}</strong>
              <span>{item.description}</span>
              <span className="ev2-explore">
                {habit === index ? "Exploring now" : "Explore habit"}{" "}
                <ArrowUpRight aria-hidden="true" size={14} />
              </span>
            </button>
          ))}
        </nav>
        <section
          id="ev2-lesson"
          aria-labelledby="ev2-title"
          className="ev2-lesson"
          tabIndex={-1}
        >
          <div className="ev2-section-head">
            <div>
              <p className="ev2-eyebrow">YOUR GUIDED LESSON</p>
              <h2 id="ev2-title" ref={lessonHeading} tabIndex={-1}>
                {h.name}
              </h2>
            </div>
            <div className="ev2-lesson-actions">
              <button ref={scannerTrigger} type="button" onClick={openScanner}>
                Open Body Scanner
              </button>
              <button onClick={() => setDrawer(true)} aria-haspopup="dialog">
                Settings & scenarios
              </button>
            </div>
          </div>
          <nav aria-label="Lesson steps" className="ev2-steps">
            {STEPS.map((name, index) => (
              <button
                key={name}
                aria-current={index === step ? "step" : undefined}
                onClick={() => navigateStep(index)}
              >
                <span>{index + 1}</span> {name}
              </button>
            ))}
          </nav>
          <div className="ev2-workspace">
            <div className="ev2-stage">
              <div className="ev2-section-head">
                <div>
                  <p className="ev2-eyebrow">ILLUSTRATIVE INPUT COMPARISON</p>
                  <h3>{h.label}</h3>
                </div>
                <button aria-pressed={three} onClick={() => setThree(!three)}>
                  {three ? "Hide optional 3D" : "Explore optional 3D"}
                </button>
              </div>
              {three && (
                <>
                  <OptionalScene state={state} paused={paused} />
                  <button
                    type="button"
                    aria-pressed={motionPlaying}
                    aria-describedby={
                      prefersReducedMotion ? "ev2-motion-note" : undefined
                    }
                    onClick={() => {
                      const nextPaused = !paused;
                      setPaused(nextPaused);
                      if (prefersReducedMotion && !nextPaused) {
                        setNotice(
                          "Automatic 3D motion stays paused because your device requests reduced motion.",
                        );
                      }
                    }}
                  >
                    {paused
                      ? "Play illustration motion"
                      : prefersReducedMotion
                        ? "Motion paused by reduced-motion setting"
                        : "Pause illustration motion"}
                  </button>
                  {prefersReducedMotion && (
                    <p id="ev2-motion-note">
                      Automatic 3D motion stays paused while your device’s
                      reduced-motion setting is active.
                    </p>
                  )}
                  <p>{guide.visual}</p>
                </>
              )}
              <HabitIllustration
                habit={habit}
                value={value}
                beginning={beginning}
              />
              <div className="ev2-values">
                <p>
                  ○ Opening example{" "}
                  <strong>
                    {beginning} {h.unit}
                  </strong>
                </p>
                <p>
                  ◆ Current example{" "}
                  <strong>
                    {value} {h.unit}
                  </strong>
                </p>
              </div>
              <p className="ev2-delta" role={drawer ? undefined : "status"}>
                {settingDelta(beginning, value, h.changeUnit)} from opening
                example.
              </p>
              <p className="ev2-limit">
                These are selected inputs, not measured changes in health. Scale
                ends are slider limits, not targets. Higher is not always
                better. The optional 3D shapes are abstract metaphors, not
                anatomy or predictions.
              </p>
            </div>
            <div className="ev2-copy">
              <div className="ev2-lesson-icon" aria-hidden="true">
                {(() => {
                  const Icon = icons[habit];
                  return <Icon size={26} />;
                })()}
              </div>
              <p className="ev2-eyebrow">STEP {step + 1} OF 5</p>
              <h3 ref={stepHeading} tabIndex={-1}>
                {STEPS[step]}
              </h3>
              {step === 0 && (
                <>
                  <p className="ev2-lead">{guide.goal}</p>
                  <p>
                    Select any lesson step, or choose another habit at any time.
                    Your example settings stay in place until you reset or
                    reload.
                  </p>
                </>
              )}
              {step === 1 && (
                <>
                  <p>
                    The outlined circle marks the opening example. The diamond
                    shows your current setting on the curved input scale. Change
                    the setting in Experiment or open Settings & scenarios to
                    compare examples.
                  </p>
                  <p>
                    Evidence describes general guidance; this diagram only
                    displays the numbers you choose. It does not estimate
                    benefits, risk or a combined health score.
                  </p>
                </>
              )}
              {step === 2 && (
                <>
                  {control(habit, "lesson-")}
                  <p>
                    Try another example and observe the marker. These example
                    values are not treatment goals.
                  </p>
                  <button
                    onClick={() => {
                      change(habit, h.examples[0]);
                      setNotice("Example A loaded for this habit only.");
                    }}
                  >
                    Example A · {h.examples[0]} {h.unit}
                  </button>
                  <button
                    onClick={() => {
                      change(habit, h.examples[1]);
                      setNotice("Example B loaded for this habit only.");
                    }}
                  >
                    Example B · {h.examples[1]} {h.unit}
                  </button>
                </>
              )}
              {step === 3 && (
                <>
                  <p className="ev2-lead">
                    {journeyConstraint
                      ? journeyAction(h.pillar, journeyConstraint)
                      : guide.firstStep}
                  </p>
                  {!reviewMode && (
                    <p>
                      <Link
                        href={journeyPlannerHref(h.pillar, journeyConstraint)}
                        prefetch={false}
                      >
                        Make a manageable next step
                      </Link>
                    </p>
                  )}
                  {habit === 3 && (
                    <label className="ev2-support">
                      Choose a support example (does not change the numeric
                      model)
                      <select
                        value={support}
                        onChange={(e) => setSupport(e.target.value)}
                      >
                        <option>Talk with someone you trust</option>
                        <option>
                          Try a short, comfortable breathing practice
                        </option>
                        <option>Choose one manageable priority</option>
                      </select>
                      <span>
                        Example to consider: {support}. Choose what fits your
                        circumstances.
                      </span>
                    </label>
                  )}
                  <p>
                    Consider what would make this manageable in your day. This
                    is an educational example, not a personalised prescription.
                  </p>
                </>
              )}
              {step === 4 && (
                <>
                  <p>{guide.guidance}</p>
                  <p>
                    <a href={guideLinks[h.pillar]}>
                      Read the {h.name.toLowerCase()} guide →
                    </a>
                  </p>
                  <p>
                    <a href={guide.sourceUrl}>{guide.sourceLabel}</a>
                  </p>
                  {!reviewMode && (
                    <p>
                      <Link href="/learn" prefetch={false}>
                        Browse health topics and terms
                      </Link>
                    </p>
                  )}
                  <p>
                    General adult guidance checked 28 October 2026. The source
                    supports the guidance, not our slider values or illustrative
                    rules.
                  </p>
                </>
              )}
              {step < 4 && (
                <button
                  className="ev2-primary"
                  onClick={() => navigateStep(step + 1)}
                >
                  {
                    [
                      "Explore the illustration",
                      "Try an example",
                      "Find a practical idea",
                      "Go a little deeper",
                    ][step]
                  }{" "}
                  <span aria-hidden="true">→</span>
                </button>
              )}
              <div className="ev2-pagination">
                <button disabled={step === 0} onClick={() => navigateStep(step - 1)}>
                  ← Previous
                </button>
                <span>{step + 1} / 5</span>
                <button disabled={step === 4} onClick={() => navigateStep(step + 1)}>
                  Next →
                </button>
              </div>
            </div>
          </div>
          {habit === 3 && (
            <div className="ev2-urgent-support">
              <UrgentSupport headingLevel={3} />
            </div>
          )}
          <div className="ev2-deeper-heading">
            <h3>A little more context</h3>
            <p>Open what interests you. Leave the rest for later.</p>
          </div>
          <div className="ev2-accordion">
            <details>
              <summary>Why this matters</summary>
              <p>{guide.goal}</p>
            </details>
            <details>
              <summary>How the illustration works</summary>
              <p>
                The default diagram displays input values without a health
                formula.
              </p>
              <p>{guide.visual}</p>
            </details>
            <details>
              <summary>Practical guidance</summary>
              <p>{guide.firstStep}</p>
            </details>
            <details>
              <summary>Scientific evidence and limits</summary>
              <p>{guide.guidance}</p>
              <a href={guide.sourceUrl}>{guide.sourceLabel}</a>
              <p>
                General adult guidance checked 28 October 2026; illustrative
                settings and thresholds are not clinically validated.
              </p>
            </details>
          </div>
        </section>
        <p role={drawer ? undefined : "status"} className="ev2-notice">
          {drawer ? "" : notice}
        </p>
        <footer className="ev2-footer">
          {reviewMode ? "Educational prototype" : "Educational Explorer"} · adult
          educational reference (children and young people aged 5–18 have
          different UK CMO movement and NHS sleep ranges) · no account required
          · example settings stay in page memory only. Reload resets them. Not a
          medical assessment.{" "}
          <details className="ev2-original-link">
            <summary>Compare with the original Explorer</summary>
            <p>
              The <a href="/engine?view=original">original Explorer</a> retains
              the connected-habits view, full scenario catalogue and camera
              presets.
            </p>
          </details>
        </footer>
      </main>
      {intro && (
        <ModalDialog
          labelledBy="ev2-intro-title"
          onClose={closeIntro}
          className="ev2-modal ev2-intro-dialog"
          initiallyOpen
          ready={introductionPhase !== "pending"}
          fallbackFocusId="ev2-title"
        >
          <div className="ev2-dialog-content">
            <p className="ev2-eyebrow">WELCOME TO THE EXPLORER</p>
            <h2 id="ev2-intro-title">Four habits. Room to explore.</h2>
            <p>
              Movement, food, sleep, and stress and social support are starting
              points for learning, not a complete model of health.
            </p>
            <ol>
              <li>Choose a habit card to open its five-step lesson.</li>
              <li>
                Compare opening and current example values in the central
                diagram.
              </li>
              <li>
                Try a slider in Experiment. Open Settings & scenarios for more
                options.
              </li>
            </ol>
            <p>
              Illustrations show selected settings, not your body, diagnosis or
              predicted health. Optional 3D is an abstract metaphor.
            </p>
            <p>
              Start or Skip adds #explore to this URL so returning to it skips
              the introduction. No preference or health values are saved to
              device storage. Reopen with Introduction at any time.
            </p>
            <button
              disabled={introductionPhase === "pending"}
              onClick={closeIntro}
            >
              Start exploring
            </button>
            <button
              disabled={introductionPhase === "pending"}
              onClick={closeIntro}
            >
              Skip introduction
            </button>
          </div>
        </ModalDialog>
      )}
      {drawer && (
        <ModalDialog
          labelledBy="ev2-drawer-title"
          onClose={() => setDrawer(false)}
          className="ev2-modal ev2-drawer"
        >
          <div className="ev2-dialog-content">
            <button onClick={() => setDrawer(false)}>Close settings</button>
            <h2 id="ev2-drawer-title">{h.name} settings</h2>
            <p>
              Illustrative example inputs. Closing this panel keeps your changes
              in page memory.
            </p>
            {control(habit, "drawer-")}
            <h3>Compare this habit only</h3>
            <p>
              Neutral comparisons drawn from existing scenario values; not
              recommended targets. Other settings stay unchanged.
            </p>
            {h.examples.map((n, index) => (
              <button
                key={n}
                onClick={() => {
                  change(habit, n);
                  setNotice(
                    `Example ${index === 0 ? "A" : "B"} loaded for this habit only.`,
                  );
                }}
              >
                Example {index === 0 ? "A" : "B"} · {n} {h.unit}
              </button>
            ))}
            <button
              onClick={() => {
                change(habit, beginning);
                setNotice("This habit reset to its opening value.");
              }}
            >
              Reset this habit
            </button>
            <details>
              <summary>Advanced · other inputs and full scenarios</summary>
              <p>
                These are the original Explorer’s four bounded controls.
                Changing another habit here does not switch the lesson.
              </p>
              {HABITS.map(
                (_, index) => index !== habit && control(index, "advanced-"),
              )}
              <h3>Reviewed built-in scenarios</h3>
              <p>
                Loading a full scenario replaces ALL example inputs. Evidence
                labels apply to general guidance, not predicted outcomes.
                Experimental sleep examples remain research-only.
              </p>
              {FALLBACK_PRESETS.filter((p) => p.pillar === h.pillar).map(
                (p) => (
                  <div key={p.id}>
                    <button
                      onClick={() => {
                        dispatch({
                          type: "APPLY_CANONICAL_PRESET",
                          payload: p,
                        });
                        dispatch({ type: "SET_SCENE", payload: h.scene });
                        setNotice(
                          `Loaded full scenario: ${p.title}. All example inputs replaced.`,
                        );
                      }}
                    >
                      {p.title} · {p.evidenceLevel}
                    </button>
                    <details>
                      <summary>{p.title}: sources and limits</summary>
                      <p>{p.education?.limitations}</p>
                      <p>
                        Source check: {p.education?.checkedOn ?? "Not recorded"}
                      </p>
                      {p.education?.sources.map((source) => (
                        <section key={source.url}>
                          <a href={source.url}>{source.title}</a>
                          <p>Population: {source.population}</p>
                          <p>Supports: {source.supports}</p>
                          <p>Limits: {source.limitations}</p>
                        </section>
                      ))}
                    </details>
                  </div>
                ),
              )}
              {habit === 1 && (
                <p>
                  No reviewed Food built-in scenario is available; use the
                  neutral comparisons above.
                </p>
              )}
              <button onClick={reset}>Reset all example values</button>
            </details>
            <p role="status">{notice}</p>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}
