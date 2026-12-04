import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ArrowForward from "@mui/icons-material/ArrowForward";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import FolderOutlined from "@mui/icons-material/FolderOutlined";
import LockOutlined from "@mui/icons-material/LockOutlined";
import MemoryOutlined from "@mui/icons-material/MemoryOutlined";
import StorageOutlined from "@mui/icons-material/StorageOutlined";
import { useSession } from "@/auth/SessionContext";
import { AvocadoMark, Wordmark } from "@/components/AvocadoMark";
import { LocaleSelect, ThemeButton } from "@/components/Controls";
import { SiteFooter } from "@/components/SiteFooter";
import { usePreferences } from "@/lib/preferences";

/** The pictures in public/tour, in the order of the tour copy. */
const TOUR = ["dashboard", "document"];
const FACT_ICONS = [MemoryOutlined, StorageOutlined, FolderOutlined, DescriptionOutlined];
const PRIVACY_ICONS = [StorageOutlined, MemoryOutlined, LockOutlined];
/** How ripe the avocado of each demo scene and each step is. */
const RIPENESS = [0.3, 0.65, 1];

/** An avocado that fills from the bottom: a grey one with the coloured one clipped above it. */
function Fruit({ ratio, size }: { ratio: number; size: number }) {
  return (
    <span
      className={`fruit ${ratio >= 1 ? "is-ripe" : ""}`}
      style={{ width: size, height: size, ["--crop" as string]: `${Math.round((1 - ratio) * 100)}%` }}
      aria-hidden="true"
    >
      <span className="fruit-ghost">
        <AvocadoMark size={size} />
      </span>
      <span className="fruit-fill">
        <AvocadoMark size={size} />
      </span>
    </span>
  );
}

/** Ripens once it scrolls into view. */
function RipeningFruit({ ratio }: { ratio: number }) {
  const holder = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && setVisible(true), {
      threshold: 0.6
    });
    observer.observe(holder.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={holder} className="phase-fruit">
      <Fruit ratio={visible ? ratio : 0} size={68} />
    </div>
  );
}

type Stage = "listening" | "thinking" | "answering" | "idle";

/** A scripted miniature of avvado at work. It plays by itself and every question can be picked. */
function LiveDemo() {
  const { copy, locale } = usePreferences();
  const { demo } = copy.landing;
  const reduced = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState<Stage>("listening");
  const [heard, setHeard] = useState(0);
  const [said, setSaid] = useState(0);
  const scene = demo.scenes[index]!;
  const answered = stage === "answering" || stage === "idle";
  // Until avvado has answered, the card still shows the state before this question.
  const shown = answered ? scene : (demo.scenes[index - 1] ?? scene);
  const ratio = answered ? RIPENESS[index]! : (RIPENESS[index - 1] ?? 0.1);

  const play = (next: number) => {
    setIndex(next % demo.scenes.length);
    setHeard(0);
    setSaid(0);
    setStage("listening");
  };

  useEffect(() => {
    let delay: number;
    let advance: () => void;
    if (stage === "listening") {
      const done = heard >= scene.say.length;
      delay = done ? 600 : 38;
      advance = done ? () => setStage("thinking") : () => setHeard(reduced ? scene.say.length : heard + 1);
    } else if (stage === "thinking") {
      delay = reduced ? 300 : 1200;
      advance = () => setStage("answering");
    } else if (stage === "answering") {
      const done = said >= scene.reply.length;
      delay = done ? 0 : 18;
      advance = done ? () => setStage("idle") : () => setSaid(reduced ? scene.reply.length : said + 2);
    } else {
      delay = reduced ? 10000 : 5200;
      advance = () => play(index + 1);
    }
    const timer = window.setTimeout(advance, delay);
    return () => window.clearTimeout(timer);
    // `play` only reads the scene count, which never changes while the page is open.
  }, [heard, index, reduced, said, scene, stage]);

  return (
    <div className="showcase" role="group" aria-label={demo.label}>
      <div className="project-preview" aria-hidden="true">
        <Fruit ratio={ratio} size={76} />
        <div>
          <span className="tag" key={shown.badge}>
            {shown.badge}
          </span>
          <h2>{demo.title}</h2>
          <p className="meta">{shown.meta}</p>
        </div>
        <div className="next">
          <span className="tiny">{demo.nextStep}</span>
          <strong key={shown.step}>{shown.step}</strong>
        </div>
      </div>
      <div className={`dialogue is-${stage}`} aria-hidden="true">
        <span className="orb">
          <AvocadoMark size={34} />
        </span>
        <div>
          <p className="said">
            <b>{demo.you}</b> {scene.say.slice(0, heard)}
            {stage === "listening" && <i className="caret" />}
          </p>
          {answered && <span className="tag good">✓ {scene.action}</span>}
          <p className="reply">
            {stage === "thinking" ? (
              <>
                {demo.thinking}
                <span className="typing" />
              </>
            ) : (
              scene.reply.slice(0, said)
            )}
          </p>
        </div>
      </div>
      <div className="picker">
        <p className="hint">{demo.caption}</p>
        <div className="chip-list">
          {demo.scenes.map((entry, position) => (
            <button
              key={entry.say}
              type="button"
              className="chip"
              aria-pressed={position === index}
              onClick={() => play(position)}
            >
              {locale === "de" ? `„${entry.say}“` : `“${entry.say}”`}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  const { landing } = usePreferences().copy;
  const signedIn = Boolean(useSession().account);
  const start = signedIn ? { to: "/dashboard", label: landing.open } : { to: "/signup", label: landing.signup };

  return (
    <div className="landing">
      <header className="landing-header">
        <Link to="/" className="home-link">
          <Wordmark />
        </Link>
        <div className="header-actions">
          <LocaleSelect />
          <ThemeButton />
          <Link className="pill" to={signedIn ? "/dashboard" : "/login"}>
            {signedIn ? landing.open : landing.login}
          </Link>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">{landing.eyebrow}</p>
            <h1>
              <span>{landing.titleLead}</span>
              {landing.titleNext} <em>{landing.titleAccent}</em>
            </h1>
            <p className="lead">{landing.lead}</p>
            <div className="hero-actions">
              <Link className="button large" to={start.to}>
                {start.label}
              </Link>
              {!signedIn && (
                <Link className="pill large" to="/login">
                  {landing.login}
                </Link>
              )}
            </div>
            <a className="tour-link" href="#tour">
              {landing.tourLink} <ArrowForward className="icon" sx={{ fontSize: 16 }} />
            </a>
          </div>
          <LiveDemo />
        </section>

        <section className="landing-section how">
          <h2 className="section-title">{landing.stepsTitle}</h2>
          <ol className="phases">
            {landing.steps.map((step, index) => (
              <li key={step.title}>
                <RipeningFruit ratio={RIPENESS[index]!} />
                <h3>
                  <b>{index + 1}.</b> {step.title}
                </h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
          <ul className="proof">
            {landing.facts.map((fact, index) => {
              const Icon = FACT_ICONS[index]!;
              return (
                <li key={fact}>
                  <Icon className="icon" sx={{ fontSize: 17 }} />
                  {fact}
                </li>
              );
            })}
          </ul>
        </section>

        <section id="tour" className="landing-section tour">
          <p className="eyebrow">{landing.tour.eyebrow}</p>
          <h2 className="section-title">{landing.tour.title}</h2>
          <p className="section-lead">{landing.tour.lead}</p>
          <ol className="tour-list">
            {landing.tour.items.map((item, index) => (
              <li key={item.title} className="tour-item">
                <div className="tour-text">
                  <span className="tour-number">{String(index + 1).padStart(2, "0")}</span>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </div>
                <figure className="tour-shot">
                  <div className="window-bar" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </div>
                  <img src={`/tour/${TOUR[index]}.png`} alt={item.alt} width={1200} height={750} loading="lazy" />
                </figure>
              </li>
            ))}
          </ol>
        </section>

        <section className="landing-section privacy">
          <p className="eyebrow">{landing.privacy.eyebrow}</p>
          <h2 className="section-title">{landing.privacy.title}</h2>
          <ul className="privacy-grid">
            {landing.privacy.items.map((item, index) => {
              const Icon = PRIVACY_ICONS[index]!;
              return (
                <li key={item.title}>
                  <span className="privacy-icon">
                    <Icon sx={{ fontSize: 22 }} />
                  </span>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="landing-section call">
          <Fruit ratio={1} size={64} />
          <h2 className="section-title">{landing.call.title}</h2>
          <p>{landing.call.lead}</p>
          <Link className="button large" to={start.to}>
            {start.label}
          </Link>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
