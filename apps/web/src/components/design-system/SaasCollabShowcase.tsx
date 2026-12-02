import {
  Card,
  ChecklistCard,
  CommentThread,
  InvoiceRow,
  MemberRow,
  PresenceStack,
  PricingTierCard,
  ReactionBar,
  UsageSummaryCard,
  WorkspaceBadge,
} from "@strut/ui-web";
import { useState } from "react";

export function SaasCollabShowcase() {
  const [reactions, setReactions] = useState([
    { id: "ship", label: "Ship", count: 6, reacted: true },
    { id: "clean", label: "Clean", count: 4, reacted: false },
  ]);
  const [tasks, setTasks] = useState([
    { id: "t1", label: "Verify zero-hex gate", done: true },
    { id: "t2", label: "Publish 150 components", done: false },
  ]);

  const toggleReaction = (id: string) =>
    setReactions((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              reacted: !r.reacted,
              count: r.reacted ? r.count - 1 : r.count + 1,
            }
          : r,
      ),
    );

  const toggleTask = (id: string) =>
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    );

  return (
    <Card className="space-y-6 p-4 @sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <WorkspaceBadge name="Karya Health" plan="Pro" />
        <PresenceStack
          users={[
            { id: "u1", name: "Aria", online: true },
            { id: "u2", name: "Bima", online: true },
            { id: "u3", name: "Citra" },
            { id: "u4", name: "Dian" },
            { id: "u5", name: "Eka" },
          ]}
        />
      </div>

      <div className="grid gap-4 @md:grid-cols-2">
        <PricingTierCard
          name="Pro"
          price="$29"
          description="For production teams"
          features={[
            "150+ UI components",
            "Postgres RLS multi-tenancy",
            "AI-ready MCP catalog",
          ]}
          highlighted
        />
        <UsageSummaryCard
          plan="Pro"
          seatsUsed={7}
          seatsLimit={10}
          storageUsedGb={18}
          storageLimitGb={50}
          onUpgrade={() => {}}
        />
      </div>

      <div className="space-y-2">
        <InvoiceRow
          id="INV-2026-041"
          date="Dec 01"
          amount="$29.00"
          status="paid"
          onDownload={() => {}}
        />
        <MemberRow
          name="Aria Pratama"
          email="aria@karya.health"
          memberRole="Admin"
        />
      </div>

      <div className="grid gap-4 @md:grid-cols-2">
        <div className="space-y-3">
          <CommentThread
            author="Aria Pratama"
            timestamp="2m ago"
            body="Header badge and phone-frame pagination look crisp now."
            replyCount={3}
          />
          <ReactionBar reactions={reactions} onToggle={toggleReaction} />
        </div>
        <ChecklistCard
          title="Release checklist"
          items={tasks}
          onToggle={toggleTask}
        />
      </div>
    </Card>
  );
}
