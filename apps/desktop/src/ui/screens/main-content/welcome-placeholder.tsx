import { Bot } from 'lucide-react';
import { MpsLogo } from '../../components/mps-logo';

export function WelcomePlaceholder() {
  return (
    <div className="absolute inset-0 flex min-h-0 w-full flex-1 flex-col items-center justify-center overflow-hidden bg-bg-base p-8 text-center">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-nexus-blue/[0.05] blur-3xl" />
      </div>

      <div className="relative flex flex-col items-center">
        <div className="relative mb-6 flex h-20 w-20 items-center justify-center">
          <div className="absolute inset-0 rounded-3xl border border-border-subtle bg-bg-elevated/60 shadow-sm backdrop-blur-sm" />
          <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-white ring-1 ring-border-subtle/80">
            <MpsLogo size="md" />
          </div>
          <div className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-border-subtle bg-bg-base shadow-sm">
            <Bot size={13} className="text-fg-secondary" />
          </div>
        </div>

        <p className="font-medium tracking-tight text-fg-primary">Welcome to NexusDesk</p>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-fg-tertiary">
          Start a conversation below, or open the file tree to browse your workspace.
        </p>
      </div>
    </div>
  );
}
