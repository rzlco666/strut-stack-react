import {
  Bell,
  Book,
  Bookmark,
  Box,
  Briefcase,
  Calendar,
  ChartColumn,
  CircleCheck,
  Clock,
  Code,
  Compass,
  Database,
  FileText,
  Flag,
  Folder,
  Gear,
  Globe,
  House,
  Layers,
  Link as LinkIcon,
  Lock,
  Palette,
  Person,
  Persons,
  PlugConnection,
  Rocket,
  Shield,
  Sparkles,
  Star,
  Tag,
  Terminal,
  Thunderbolt,
} from "@gravity-ui/icons";
import { type NavIconName, REFERENCE_NAV_SPECS } from "@strut/core";
import type { ComponentType, SVGProps } from "react";

export type NavIconComponent = ComponentType<SVGProps<SVGSVGElement>>;

export const NAV_ICON_MAP: Record<NavIconName, NavIconComponent> = {
  house: House,
  database: Database,
  "circle-check": CircleCheck,
  bell: Bell,
  layers: Layers,
  plug: PlugConnection,
  persons: Persons,
  folder: Folder,
  shield: Shield,
  "file-text": FileText,
  gear: Gear,
  person: Person,
  palette: Palette,
  star: Star,
  bookmark: Bookmark,
  chart: ChartColumn,
  terminal: Terminal,
  globe: Globe,
  link: LinkIcon,
  bolt: Thunderbolt,
  inbox: Box,
  tag: Tag,
  lock: Lock,
  compass: Compass,
  code: Code,
  rocket: Rocket,
  briefcase: Briefcase,
  calendar: Calendar,
  clock: Clock,
  sparkles: Sparkles,
  flag: Flag,
  book: Book,
};

const PATH_ICON_HINTS: [string, NavIconName][] = REFERENCE_NAV_SPECS.flatMap(
  (spec) =>
    spec.dashboardPath
      ? ([[spec.dashboardPath, spec.icon]] as [string, NavIconName][])
      : [],
).sort((a, b) => b[0].length - a[0].length);

export function inferIconName(
  to: string,
  icon?: NavIconComponent,
): NavIconName {
  if (icon) {
    for (const [name, comp] of Object.entries(NAV_ICON_MAP)) {
      if (comp === icon) return name as NavIconName;
    }
  }
  for (const [prefix, name] of PATH_ICON_HINTS) {
    if (to === prefix || (prefix !== "/dashboard" && to.startsWith(prefix))) {
      return name;
    }
  }
  return "link";
}

export function NavIcon({
  name,
  className = "h-4 w-4 shrink-0",
}: {
  name: NavIconName;
  className?: string;
}) {
  const Icon = NAV_ICON_MAP[name] ?? LinkIcon;
  return <Icon className={className} />;
}
