import {
  Card,
  CardContent,
  Checkbox,
  ColorPicker,
  Combobox,
  DatePicker,
  DateRangePicker,
  FileDropzone,
  FormField,
  Input,
  MultiSelect,
  NumberInput,
  OtpInput,
  PasswordInput,
  RadioGroup,
  SearchInput,
  Select,
  Slider,
  Switch,
  TagInput,
  Textarea,
  TimePicker,
  Toggle,
  ToggleGroup,
} from "@strut/ui-web";
import { useState } from "react";

const ROLE_OPTIONS = [
  { value: "super_admin", label: "Super Admin" },
  { value: "ops_lead", label: "Ops Lead" },
  { value: "auditor", label: "Security Auditor" },
  { value: "member", label: "Workspace Member" },
];

export function FormsShowcase() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("active");
  const [role, setRole] = useState("ops_lead");
  const [roles, setRoles] = useState<string[]>(["super_admin", "auditor"]);
  const [amount, setAmount] = useState<number | null>(1250);
  const [plan, setPlan] = useState<"starter" | "growth" | "enterprise">(
    "enterprise",
  );
  const [limit, setLimit] = useState(65);
  const [date, setDate] = useState<string | undefined>("2026-11-28");
  const [range, setRange] = useState<{ dateFrom?: string; dateTo?: string }>(
    {},
  );
  const [otp, setOtp] = useState("482910");
  const [files, setFiles] = useState<File[]>([]);
  const [checked, setChecked] = useState(true);
  const [enabled, setEnabled] = useState(true);
  const [pw, setPw] = useState("Strut@2026");
  const [time, setTime] = useState<string | undefined>("09:30");
  const [color, setColor] = useState("oklch(0.51 0.22 268)");
  const [tags, setTags] = useState<string[]>(["oklch", "base-ui", "rbac"]);
  const [align, setAlign] = useState<string | string[]>("center");
  const [pinned, setPinned] = useState(true);

  return (
    <Card>
      <CardContent className="space-y-5 p-5">
        <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-3">
          <FormField label="Workspace name" htmlFor="ds-input" required>
            <Input id="ds-input" placeholder="Strut Core HQ" />
          </FormField>
          <FormField label="Quick search">
            <SearchInput value={search} onChange={setSearch} showShortcut />
          </FormField>
          <FormField label="Monthly budget" htmlFor="ds-num">
            <NumberInput
              id="ds-num"
              prefix="$"
              step={50}
              min={0}
              value={amount}
              onValueChange={setAmount}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-3">
          <FormField label="Status (Select)">
            <Select
              value={status}
              onValueChange={setStatus}
              className="w-full"
              options={[
                { value: "active", label: "Active", dotTone: "success" },
                { value: "draft", label: "Draft", dotTone: "warning" },
                { value: "archived", label: "Archived", dotTone: "neutral" },
              ]}
            />
          </FormField>
          <FormField label="Primary role (Combobox)">
            <Combobox
              options={ROLE_OPTIONS}
              value={role}
              onValueChange={setRole}
            />
          </FormField>
          <FormField label="Assigned roles (MultiSelect)">
            <MultiSelect
              options={ROLE_OPTIONS}
              values={roles}
              onValuesChange={setRoles}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
          <FormField label="Effective date (DatePicker)">
            <DatePicker value={date} onChange={setDate} />
          </FormField>
          <FormField label="Audit window (DateRangePicker)">
            <DateRangePicker
              dateFrom={range.dateFrom}
              dateTo={range.dateTo}
              onChange={setRange}
            />
          </FormField>
        </div>

        <FormField label="Tier selection (RadioGroup cards)">
          <RadioGroup
            variant="cards"
            columns={3}
            value={plan}
            onValueChange={setPlan}
            options={[
              { value: "starter", label: "Starter", description: "10 seats" },
              { value: "growth", label: "Growth", description: "50 seats" },
              {
                value: "enterprise",
                label: "Enterprise",
                description: "Unlimited",
                badge: "Pro",
              },
            ]}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
          <Slider
            label="Rate limit threshold"
            value={limit}
            onValueChange={setLimit}
            formatValue={(v) => `${v}k req/m`}
          />
          <FormField label="2FA verification (OtpInput)">
            <OtpInput value={otp} onChange={setOtp} />
          </FormField>
        </div>

        <FormField label="Notes (Textarea)">
          <Textarea rows={2} placeholder="Operational context..." />
        </FormField>

        <FormField label="Attachments (FileDropzone)">
          <FileDropzone files={files} onFilesChange={setFiles} />
        </FormField>

        <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-3">
          <FormField label="Password (PasswordInput)">
            <PasswordInput
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              showStrength
            />
          </FormField>
          <FormField label="Schedule time (replaces &lt;input type=time&gt;)">
            <TimePicker value={time} onChange={setTime} />
          </FormField>
          <FormField label="Token color (replaces &lt;input type=color&gt;)">
            <ColorPicker value={color} onChange={setColor} />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
          <FormField label="Tags (TagInput)">
            <TagInput values={tags} onValuesChange={setTags} />
          </FormField>
          <FormField label="Toggle &amp; ToggleGroup">
            <div className="flex flex-wrap items-center gap-2">
              <Toggle
                pressed={pinned}
                onPressedChange={setPinned}
                variant="outline"
              >
                Pinned
              </Toggle>
              <ToggleGroup
                value={align}
                onValueChange={setAlign}
                options={[
                  { value: "left", label: "Left" },
                  { value: "center", label: "Center" },
                  { value: "right", label: "Right" },
                ]}
              />
            </div>
          </FormField>
        </div>

        <div className="flex flex-wrap items-center gap-6 pt-1">
          <Checkbox
            checked={checked}
            onCheckedChange={setChecked}
            label="Require approval"
          />
          <Switch
            checked={enabled}
            onCheckedChange={setEnabled}
            label="HMAC signing active"
          />
        </div>
      </CardContent>
    </Card>
  );
}
