import { ArrowRight } from "@gravity-ui/icons";
import { Button } from "@strut/ui-web";
import { Link } from "@tanstack/react-router";
import { useT } from "../../lib/preferences";

export interface LandingHeroProps {
  title: string;
}

const STACK_ITEMS = [
  "React 19",
  "TanStack Router & Table",
  "Hono RPC",
  "Drizzle ORM",
  "Better Auth",
  "Base UI",
];

export function LandingHero({ title }: LandingHeroProps) {
  const { t } = useT();
  const dotIdx = title.indexOf(".");
  const firstLine = dotIdx > 0 ? title.slice(0, dotIdx + 1) : title;
  const secondLine =
    dotIdx > 0 && dotIdx + 1 < title.length
      ? title.slice(dotIdx + 1).trim()
      : "Zero bloat.";

  return (
    <section className="mx-auto max-w-3xl px-4 pt-14 pb-10 text-center md:pt-20 md:pb-14">
      <h1 className="text-4xl font-semibold leading-[1.06] tracking-[-0.03em] sm:text-5xl md:text-[56px]">
        <span className="block text-text-primary">{firstLine}</span>
        <span className="block text-text-muted">{secondLine}</span>
      </h1>
      <p className="mx-auto mt-5 max-w-xl text-[15px] leading-relaxed text-text-secondary md:text-base">
        {t("landing.heroSubtitle")}
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Link to="/dashboard">
          <Button variant="primary" size="lg" pill>
            {t("landing.openDashboard")}
          </Button>
        </Link>
        <a href="#components">
          <Button variant="secondary" size="lg" pill>
            {t("landing.designSystem")}
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </a>
      </div>
      <div className="mt-12 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-text-muted">
        {STACK_ITEMS.map((item) => (
          <span key={item}>{item}</span>
        ))}
      </div>
    </section>
  );
}
