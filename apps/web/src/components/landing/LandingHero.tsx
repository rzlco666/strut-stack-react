import { Button } from "@strut/ui-web";
import { DitherBackground, TextReveal } from "@strut/ui-web/showcase";
import { Link } from "@tanstack/react-router";
import { useT } from "../../lib/preferences";
import { WorkspacePreviewPane } from "./WorkspacePreviewPane";

export interface LandingHeroProps {
  title: string;
  isAuthenticated?: boolean;
}

export function LandingHero({
  title,
  isAuthenticated = false,
}: LandingHeroProps) {
  const { t } = useT();
  const words = title.trim().split(/\s+/);
  const splitIdx = words.length >= 4 ? Math.ceil(words.length / 2) : 0;
  const line1 = splitIdx > 0 ? words.slice(0, splitIdx).join(" ") : title;
  const line2 = splitIdx > 0 ? words.slice(splitIdx).join(" ") : "";

  return (
    <section className="relative overflow-hidden bg-surface pb-16 pt-12 md:pb-24 md:pt-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[700px] overflow-hidden"
      >
        <img
          src="/hero-strut.jpg"
          alt=""
          className="hidden h-full w-full object-cover object-bottom opacity-65 dark:block"
        />
        <img
          src="/hero-strut-light.jpg"
          alt=""
          className="block h-full w-full object-cover object-bottom opacity-75 dark:hidden"
        />
        <DitherBackground variant="wave" tone="accent" opacity={0.22} />
        <div className="absolute inset-0 bg-gradient-to-b from-surface/35 via-surface/30 to-surface" />
      </div>

      <div className="relative z-10 mx-auto flex max-w-[1200px] flex-col items-center px-4 text-center">
        <h1 className="font-display text-[clamp(3.25rem,6.8vw,5.75rem)] font-normal leading-[0.98] tracking-[-0.025em] text-text-primary">
          <span className="block">
            <TextReveal
              text={line1}
              className="justify-center gap-x-[0.22em]"
            />
          </span>
          {line2 ? (
            <span className="block italic text-text-primary">
              <TextReveal
                text={line2}
                className="justify-center gap-x-[0.22em]"
              />
            </span>
          ) : null}
        </h1>
        <p className="mt-5 max-w-[54ch] text-balance text-[16px] leading-7 text-text-secondary">
          {t("landing.heroSubtitle")}
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link to="/dashboard">
            <Button variant="primary" size="lg">
              {t("landing.openDashboard")}
            </Button>
          </Link>
          {!isAuthenticated ? (
            <Link to="/login">
              <Button variant="rim" size="lg">
                {t("nav.signIn")}
              </Button>
            </Link>
          ) : null}
        </div>
        <p className="mt-5 font-mono text-[11px] tracking-[0.02em] text-text-muted">
          React 19 · Hono RPC · Drizzle PG · Better Auth
        </p>
      </div>

      <div className="relative z-10 mx-auto mt-12 w-[min(1200px,94vw)]">
        <div className="rounded-panel border border-border-strong bg-surface-secondary/75 p-1.5 shadow-[var(--strut-shadow-overlay)] backdrop-blur-md">
          <div className="overflow-hidden rounded-card border border-border-hairline bg-surface-elevated">
            <div className="flex h-9 items-center justify-between border-b border-border-hairline bg-surface px-3.5">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
                <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
                <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
              </div>
              <div className="rounded-control border border-border-hairline bg-surface-elevated px-3 py-0.5 font-mono text-[11px] text-text-muted">
                app.strut.dev/records
              </div>
              <span className="hidden font-mono text-[11px] text-text-muted sm:inline">
                React 19 · Hono
              </span>
            </div>
            <WorkspacePreviewPane mode="table" />
          </div>
        </div>
      </div>
    </section>
  );
}
