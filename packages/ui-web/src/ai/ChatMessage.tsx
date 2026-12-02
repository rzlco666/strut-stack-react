import type { ReactNode } from "react";
import { cn } from "../foundation/cn";
import { Avatar } from "../primitives/Avatar";

export interface ChatMessageProps {
  sender: "user" | "assistant";
  content: ReactNode;
  timestamp?: string;
  actions?: ReactNode;
  className?: string;
}

export function ChatMessage({
  sender,
  content,
  timestamp,
  actions,
  className,
}: ChatMessageProps) {
  const isUser = sender === "user";

  return (
    <div
      className={cn(
        "flex items-start gap-3",
        isUser && "flex-row-reverse",
        className,
      )}
    >
      <Avatar name={isUser ? "You" : "AI"} size="sm" />
      <div
        className={cn(
          "max-w-[85%] space-y-1.5 rounded-panel px-3.5 py-2.5 text-body",
          isUser
            ? "bg-primary-bg text-primary-fg"
            : "border border-border-hairline bg-surface-elevated text-text-primary",
        )}
      >
        <div>{content}</div>
        {timestamp || actions ? (
          <div className="flex items-center justify-between gap-3 pt-1 text-[10px] opacity-75">
            {timestamp ? <span className="font-mono">{timestamp}</span> : null}
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}
