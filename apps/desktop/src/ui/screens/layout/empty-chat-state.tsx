import type { ReactNode } from 'react';
import { ArrowLeft, Bot, FolderOpen, FolderPlus, MessageSquare } from 'lucide-react';
import { MpsLogo } from '../../components/mps-logo';
import { Button } from '../../components/ui/button';

export function EmptyChatState({
  hasWorkspace,
  workspaceName,
  onConnectWorkspace,
  resumedConversationCount = 0,
}: {
  hasWorkspace: boolean;
  workspaceName?: string | null;
  onConnectWorkspace: () => void;
  resumedConversationCount?: number;
}) {
  if (!hasWorkspace) {
    return (
      <div className="relative flex h-full min-h-0 flex-col items-center justify-center overflow-hidden px-6 py-10" data-tour="chat-messages">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="absolute left-1/2 top-[38%] h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-nexus-blue/[0.06] blur-3xl" />
          <div className="absolute left-[62%] top-[58%] h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-nexus-purple/[0.04] blur-3xl" />
          <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-border-subtle to-transparent" />
        </div>

        <div className="relative flex w-full max-w-md flex-col items-center text-center">
          <div className="relative mb-4 h-52 w-52">
            <div className="absolute inset-0 rounded-[32px] border border-border-subtle/80 bg-bg-elevated/70 shadow-[0_8px_32px_rgba(0,0,0,0.04)] backdrop-blur-sm" />
            <div className="absolute inset-3 rounded-[24px] border border-dashed border-nexus-amber/25" />
            <div className="absolute inset-0 flex items-center justify-center p-5">
              <MpsLogo size="hero" framed interactive className="rounded-3xl shadow-md" />
            </div>
          </div>

          <p className="mt-4 text-[11px] font-medium uppercase tracking-[0.18em] text-fg-tertiary">
            Get started
          </p>
          <h2 className="mt-2 text-xl font-medium tracking-tight text-fg-primary">
            Connect a workspace first
          </h2>
          <p className="mt-2 max-w-[320px] text-sm leading-relaxed text-fg-tertiary">
            Agents need a project folder before they can read, edit, or run code. Connect one below,
            then create your first agent from the left rail.
          </p>

          <Button
            variant="primary"
            size="lg"
            onClick={onConnectWorkspace}
            className="mt-8 h-10 rounded-full px-6 shadow-lg shadow-nexus-blue/15 transition-shadow hover:shadow-nexus-blue/25"
          >
            <FolderPlus size={16} strokeWidth={2} />
            Connect workspace
          </Button>

          <div className="mt-8 w-full space-y-2 text-left">
            <StepCard
              step={1}
              active
              title="Connect a workspace"
              detail="Choose a project folder using the button above or the bar at the bottom."
            />
            <StepCard
              step={2}
              title="Create an agent"
              detail="Use New agent in the left rail once a workspace is connected."
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col items-center justify-center overflow-hidden px-6 py-10" data-tour="chat-messages">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute left-1/2 top-[38%] h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-nexus-blue/[0.06] blur-3xl" />
        <div className="absolute left-[62%] top-[58%] h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-nexus-purple/[0.04] blur-3xl" />
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-border-subtle to-transparent" />
      </div>

      <div className="relative flex w-full max-w-md flex-col items-center text-center">
        <div className="relative mb-8 h-28 w-28">
          <div className="absolute inset-0 rounded-[28px] border border-border-subtle/80 bg-bg-elevated/70 shadow-[0_8px_32px_rgba(0,0,0,0.04)] backdrop-blur-sm" />
          <div className="absolute inset-[10px] rounded-[20px] border border-dashed border-nexus-blue/15" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-white ring-1 ring-border-subtle/80">
              <MpsLogo size="lg" interactive />
            </div>
          </div>
          <div className="absolute -right-2 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-border-subtle bg-bg-base shadow-sm">
            <Bot size={14} className="text-fg-secondary" strokeWidth={1.75} />
          </div>
          <div className="absolute -left-1 bottom-4 flex h-7 w-7 items-center justify-center rounded-full border border-border-subtle bg-bg-base shadow-sm">
            <MessageSquare size={12} className="text-fg-tertiary" strokeWidth={1.75} />
          </div>
        </div>

        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-fg-tertiary">
          {workspaceName ? `Workspace · ${workspaceName}` : 'Workspace connected'}
        </p>
        {resumedConversationCount > 0 ? (
          <div className="mt-4 w-full rounded-xl border border-nexus-blue/20 bg-nexus-blue/5 px-4 py-3 text-left">
            <p className="text-sm font-medium text-fg-primary">Welcome back</p>
            <p className="mt-1 text-[12px] leading-relaxed text-fg-secondary">
              You have {resumedConversationCount} ongoing conversation
              {resumedConversationCount === 1 ? '' : 's'} in the left rail — select one to continue
              where you left off.
            </p>
          </div>
        ) : null}
        <h2 className="mt-2 text-xl font-medium tracking-tight text-fg-primary">
          Ready when you are
        </h2>
        <p className="mt-2 max-w-[300px] text-sm leading-relaxed text-fg-tertiary">
          Select an existing agent from the left rail, or use{' '}
          <span className="font-medium text-fg-secondary">New agent</span> there to start building.
        </p>

        <div className="mt-8 inline-flex items-center gap-2 rounded-full border border-border-subtle/80 bg-bg-elevated/60 px-3 py-2 text-[11px] text-fg-tertiary backdrop-blur-sm">
          <ArrowLeft size={13} className="shrink-0 text-nexus-blue" />
          <span>New agent is in the left sidebar</span>
        </div>

        <div className="mt-8 grid w-full grid-cols-2 gap-2 text-left">
          <HintCard
            icon={<MessageSquare size={14} className="text-nexus-blue/80" />}
            title="Existing agent"
            detail="Choose one from the left rail"
          />
          <HintCard
            icon={<FolderOpen size={14} className="text-nexus-purple/80" />}
            title="Switch workspace"
            detail="Use the folder bar below"
          />
        </div>
      </div>
    </div>
  );
}

function StepCard({
  step,
  active = false,
  title,
  detail,
}: {
  step: number;
  active?: boolean;
  title: string;
  detail: string;
}) {
  return (
    <div
      className={`rounded-xl border px-3 py-2.5 backdrop-blur-sm ${
        active
          ? 'border-nexus-blue/20 bg-nexus-blue/5'
          : 'border-border-subtle/80 bg-bg-elevated/40'
      }`}
    >
      <div className="mb-1 flex items-center gap-2">
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold ${
            active
              ? 'bg-nexus-blue text-white'
              : 'bg-bg-base text-fg-tertiary ring-1 ring-border-subtle'
          }`}
        >
          {step}
        </span>
        <span className="text-xs font-medium text-fg-secondary">{title}</span>
      </div>
      <p className="text-[11px] leading-snug text-fg-tertiary">{detail}</p>
    </div>
  );
}

function HintCard({
  icon,
  title,
  detail,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
}) {
  return (
    <div className="rounded-xl border border-border-subtle/80 bg-bg-elevated/50 px-3 py-2.5 backdrop-blur-sm">
      <div className="mb-1.5 flex items-center gap-2">
        {icon}
        <span className="text-xs font-medium text-fg-secondary">{title}</span>
      </div>
      <p className="text-[11px] leading-snug text-fg-tertiary">{detail}</p>
    </div>
  );
}
