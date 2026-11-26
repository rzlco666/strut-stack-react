import {
  AccentPicker,
  Badge,
  Button,
  Card,
  CardContent,
  Checkbox,
  Dialog,
  DropdownMenu,
  Input,
  LocaleSwitcher,
  Popover,
  SearchInput,
  SegmentedControl,
  Select,
  Sheet,
  StatusPill,
  Switch,
  ThemeSwitcher,
  Tooltip,
  useToast,
} from "@strut/ui-web";
import { useState } from "react";
import { MotionPlayground } from "../components/design-system/MotionPlayground";
import { usePreferences, useT } from "../lib/preferences";

export function DesignSystemPage() {
  const { theme, setTheme, accent, setAccent, locale, setLocale } =
    usePreferences();
  const { t } = useT();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [checked, setChecked] = useState(true);
  const [sw, setSw] = useState(true);
  const [sel, setSel] = useState("active");
  const [seg, setSeg] = useState<"a" | "b">("a");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("nav.designSystem")}
        </h1>
        <div className="flex items-center gap-2">
          <AccentPicker value={accent} onChange={setAccent} />
          <ThemeSwitcher value={theme} onChange={setTheme} />
          <LocaleSwitcher value={locale} onChange={setLocale} />
        </div>
      </div>

      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => toast({ title: t("common.saved") })}>
              Primary + Toast
            </Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="glass">Glass</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Destructive</Button>
            <Button variant="secondary" onClick={() => setDialogOpen(true)}>
              Dialog
            </Button>
            <Button variant="secondary" onClick={() => setSheetOpen(true)}>
              Sheet
            </Button>
            <Popover trigger={<Button variant="secondary">Popover</Button>}>
              <p className="text-xs">Vibrancy popover content</p>
            </Popover>
            <DropdownMenu
              trigger={<Button variant="secondary">Menu</Button>}
              items={[
                { id: "1", label: "Action one", onSelect: () => {} },
                {
                  id: "2",
                  label: "Delete",
                  destructive: true,
                  onSelect: () => {},
                },
              ]}
            />
            <Tooltip content="Tooltip hint">
              <Button variant="ghost">Hover tooltip</Button>
            </Tooltip>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Input placeholder="Input..." />
            <SearchInput value={search} onChange={setSearch} showShortcut />
            <Select
              value={sel}
              onValueChange={setSel}
              options={[
                { value: "active", label: "Active" },
                { value: "draft", label: "Draft" },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Checkbox
              checked={checked}
              onCheckedChange={setChecked}
              label="Checkbox"
            />
            <Switch checked={sw} onCheckedChange={setSw} label="Switch" />
            <SegmentedControl
              value={seg}
              onChange={setSeg}
              options={[
                { value: "a", label: "Alpha" },
                { value: "b", label: "Beta" },
              ]}
            />
            <StatusPill status="active" />
            <Badge tone="accent">Accent</Badge>
          </div>
        </CardContent>
      </Card>

      <MotionPlayground />

      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title="Dialog preview"
      >
        <p className="text-xs text-text-muted">Apple Glass modal surface.</p>
      </Dialog>
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen} title="Sheet preview">
        <p className="text-xs text-text-muted">Slide-over sheet surface.</p>
      </Sheet>
    </div>
  );
}
