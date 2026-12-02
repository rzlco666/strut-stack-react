import { Layers, Shield } from "@gravity-ui/icons";
import {
  BentoCard,
  BentoGrid,
  Button,
  Card,
  CardFooter,
  CardHeader,
  CodeBlock,
  ConcentricFrame,
  ConcentricInner,
  DitherBackground,
  InspectorSection,
  KeyValueList,
  LiquidGlass,
  PropertyList,
  SettingRow,
  SplitWorkspace,
} from "@strut/ui-web";
import { useState } from "react";

export function LayoutProShowcase() {
  const [inspectorOpen, setInspectorOpen] = useState(
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true,
  );

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-body font-semibold text-text-primary">
            SplitWorkspace &amp; PropertyList
          </p>
          <Button
            size="sm"
            variant="secondary"
            className="shrink-0 whitespace-nowrap"
            onClick={() => setInspectorOpen((v) => !v)}
          >
            {inspectorOpen ? "Hide inspector" : "Show inspector"}
          </Button>
        </div>
        <SplitWorkspace
          inspectorOpen={inspectorOpen}
          onInspectorOpenChange={setInspectorOpen}
          inspector={
            <InspectorSection title="Metadata">
              <PropertyList
                items={[
                  { label: "Preset", value: "Strut Obsidian" },
                  { label: "Tokens", value: "OKLCH 4-layer", mono: true },
                  { label: "RLS", value: "Enforced" },
                ]}
              />
            </InspectorSection>
          }
        >
          <KeyValueList
            items={[
              { label: "Architecture", value: "Clean 4-layer", mono: true },
              { label: "UI primitives", value: "50+ components" },
            ]}
          />
        </SplitWorkspace>
      </Card>

      <Card className="p-4">
        <SettingRow
          title="SettingRow &amp; ConcentricFrame"
          description="Standardized 2-column settings layout with concentric outer/inner geometry."
        >
          <ConcentricFrame className="bg-surface-secondary">
            <ConcentricInner className="bg-surface-elevated p-3">
              <CardHeader>
                <p className="text-body font-semibold text-text-primary">
                  ConcentricInner
                </p>
                <p className="text-meta text-text-muted">
                  calc(var(--radius-outer) - var(--radius-padding))
                </p>
              </CardHeader>
              <CardFooter className="mt-2">
                <span className="font-mono text-meta text-text-muted">
                  radius-inner
                </span>
              </CardFooter>
            </ConcentricInner>
          </ConcentricFrame>
        </SettingRow>
      </Card>

      <BentoGrid>
        <BentoCard
          title="BentoCard + DitherBackground"
          description="Theme-adaptive SVG dither wave."
          icon={<Layers className="h-4 w-4" />}
          className="relative overflow-hidden"
        >
          <DitherBackground variant="wave" tone="accent" opacity={0.18} />
        </BentoCard>
        <BentoCard
          title="LiquidGlass Chrome"
          description="Opt-in optical refraction &amp; rim."
          icon={<Shield className="h-4 w-4" />}
        >
          <LiquidGlass
            variant="control"
            refraction
            className="mt-2 rounded-control px-3 py-2 text-meta"
          >
            Floating glass surface
          </LiquidGlass>
        </BentoCard>
      </BentoGrid>

      <CodeBlock
        filename="CraftedCard.tsx"
        code={`import { Modal, Drawer, Spinner } from "@strut/ui-web";`}
        aiPrompt="Use @strut/ui-web Modal, Drawer, and Spinner with semantic OKLCH tokens."
      />
    </div>
  );
}
