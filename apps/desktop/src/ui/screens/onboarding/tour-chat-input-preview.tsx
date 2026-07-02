import { ArrowUp, Paperclip } from 'lucide-react';

/** Static chat input shell for empty state + feature tour spotlight. */
export function TourChatInputPreview() {
  return (
    <div data-tour="chat-input" className="flex-none border-t border-border-subtle p-3">
      <div className="rounded-xl border border-border-default bg-bg-base shadow-sm">
        <div className="relative px-3 py-2.5 pr-9">
          <p className="text-sm text-fg-tertiary">
            Use / to plan and run commands. Use @ for context.
          </p>
          <button
            type="button"
            tabIndex={-1}
            className="absolute right-2 top-2 rounded p-1 text-fg-tertiary"
            aria-hidden
          >
            <Paperclip size={14} />
          </button>
        </div>
        <div className="flex items-center justify-between border-t border-border-subtle px-2.5 py-1.5">
          <span data-tour="chat-model" className="text-[11px] text-fg-tertiary">
            Chat model
          </span>
          <button
            type="button"
            tabIndex={-1}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-nexus-blue text-white opacity-80"
            aria-hidden
          >
            <ArrowUp size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
