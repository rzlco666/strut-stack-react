import {
  ChatMessage,
  CitationChip,
  ConfidenceMeter,
  PromptInput,
  PromptSuggestions,
  StreamingText,
  ThinkingIndicator,
  ToolCallCard,
} from "@strut/ui-web";
import { useState } from "react";
import { ShowcaseCard } from "./ShowcaseCard";

export function AiAgenticShowcase() {
  const [prompt, setPrompt] = useState("");
  const [streaming, setStreaming] = useState(false);

  return (
    <div className="space-y-4">
      <ShowcaseCard
        title="AI Conversation, Streaming & Citations"
        description="ChatMessage, StreamingText, ThinkingIndicator, CitationChip, and ConfidenceMeter."
      >
        <ThinkingIndicator
          durationLabel="Thought for 1.8s"
          steps={[
            "Checked @strut/tokens 4-layer OKLCH contract",
            "Verified 0 hardcoded hex across ui-web",
          ]}
        />
        <div className="space-y-3">
          <ChatMessage
            sender="user"
            timestamp="14:20"
            content="Audit the Design System for mobile overflow."
          />
          <ChatMessage
            sender="assistant"
            timestamp="14:20"
            content={
              <div className="space-y-2">
                <StreamingText
                  streaming={false}
                  text="All 103 components use container queries (@container) so Phone preview and 390px mobile stack cleanly."
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  <CitationChip
                    index={1}
                    title="tokens.css"
                    excerpt="OKLCH 4-layer tokens"
                  />
                  <ConfidenceMeter score={96} />
                </div>
              </div>
            }
          />
        </div>
      </ShowcaseCard>

      <ShowcaseCard
        title="Prompt Composer, Suggestions & Tool Calls"
        description="PromptInput, PromptSuggestions, and ToolCallCard."
      >
        <PromptSuggestions
          items={[
            { label: "Check hex", prompt: "Run check:hex across ui-web" },
            { label: "List AI components", prompt: "Search AI components" },
          ]}
          onSelect={setPrompt}
        />
        <PromptInput
          value={prompt}
          onChange={setPrompt}
          streaming={streaming}
          onStop={() => setStreaming(false)}
          onSubmit={() => {
            setStreaming(true);
            window.setTimeout(() => setStreaming(false), 1200);
          }}
        />
        <ToolCallCard
          name="search_ui"
          status="success"
          durationMs={14}
          summary="Found 103 components in catalog.json"
          output='{ "count": 103, "zeroHex": true }'
        />
      </ShowcaseCard>
    </div>
  );
}
