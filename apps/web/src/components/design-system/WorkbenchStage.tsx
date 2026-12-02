import { buildAgentThemePrompt } from "@strut/tokens";
import {
  Button,
  CodeBlock,
  cn,
  SegmentedControl,
  useToast,
} from "@strut/ui-web";
import { type ReactNode, useState } from "react";
import { usePreferences, useT } from "../../lib/preferences";

export function WorkbenchStage({
  children,
  codeSnippet,
  aiSpec,
}: {
  children: ReactNode;
  codeSnippet: string;
  aiSpec?: {
    imports: string;
    replacesNative: string;
    mcpHint: string;
  };
}) {
  const prefs = usePreferences();
  const { t } = useT();
  const { toast } = useToast();
  const [frame, setFrame] = useState<"desktop" | "phone">("desktop");
  const [stageTheme, setStageTheme] = useState<"inherit" | "light" | "dark">(
    "inherit",
  );
  const [mode, setMode] = useState<"preview" | "code" | "ai">("preview");

  const agentPrompt = [
    buildAgentThemePrompt(prefs),
    aiSpec ? `Imports: ${aiSpec.imports}` : "",
    aiSpec ? `Replaces native: ${aiSpec.replacesNative}` : "",
    aiSpec ? `MCP: ${aiSpec.mcpHint}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const copyAgent = async () => {
    try {
      await navigator.clipboard.writeText(agentPrompt);
      toast({ title: t("customizer.copied"), tone: "success" });
    } catch {
      toast({ title: t("common.errorTitle"), tone: "destructive" });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border-hairline bg-surface-elevated p-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden md:inline-flex">
            <SegmentedControl
              value={frame}
              onChange={setFrame}
              options={[
                { value: "desktop", label: "Desktop" },
                { value: "phone", label: "Phone" },
              ]}
            />
          </div>
          <SegmentedControl
            value={stageTheme}
            onChange={setStageTheme}
            options={[
              { value: "inherit", label: "Auto" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
          <SegmentedControl
            value={mode}
            onChange={setMode}
            options={[
              { value: "preview", label: "Preview" },
              { value: "code", label: "Code" },
              { value: "ai", label: "AI Spec" },
            ]}
          />
        </div>
        <Button size="sm" variant="accent" onClick={copyAgent}>
          {t("customizer.copyAgent")}
        </Button>
      </div>

      <div
        data-theme={stageTheme === "inherit" ? undefined : stageTheme}
        className={cn(
          "@container mx-auto overflow-hidden rounded-panel border border-border-hairline bg-surface p-4 text-text-primary transition-all md:p-6",
          frame === "phone" ? "max-w-[390px]" : "w-full",
        )}
      >
        {mode === "preview" ? (
          <div className="space-y-6">{children}</div>
        ) : mode === "code" ? (
          <CodeBlock
            code={codeSnippet}
            filename="ComponentDemo.tsx"
            aiPrompt={agentPrompt}
          />
        ) : (
          <CodeBlock
            code={agentPrompt}
            language="markdown"
            filename="strut-ai-contract.md"
            aiPrompt={agentPrompt}
          />
        )}
      </div>
    </div>
  );
}
