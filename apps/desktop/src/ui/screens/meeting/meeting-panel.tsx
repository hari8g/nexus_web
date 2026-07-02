import { useState } from 'react';
import { ClipboardList, Zap, FileDown, ChevronRight } from 'lucide-react';
import type { MeetingMinutesResult } from '@nexus/shared-types';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { ActionItemsTable } from './action-items-table';
import { AgentProgressIndicator } from './agent-progress-indicator';
import { TemplateSelector, type MeetingTemplate } from './template-selector';
import { TranscriptInput } from './transcript-input';

export function MeetingPanel() {
  const [transcript, setTranscript] = useState('');
  const [template, setTemplate] = useState<MeetingTemplate>('enterprise');
  const [customTemplate, setCustomTemplate] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState<MeetingMinutesResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { meeting } = useKartonProcedure();
  const allMinutes = useKartonState((s) => s.meetingMinutes);

  const handleGenerate = async () => {
    if (!transcript.trim()) return;
    setIsGenerating(true);
    setError(null);
    try {
      const { jobId } = await meeting.generateMinutes({
        id: crypto.randomUUID(),
        transcriptText: transcript,
        templateType: template,
        customTemplate: template === 'custom' ? customTemplate : undefined,
      });

      let attempts = 0;
      const poll = setInterval(async () => {
        attempts++;
        const r = await meeting.getResult(jobId);
        if (r) {
          setResult(r);
          setIsGenerating(false);
          clearInterval(poll);
        } else if (attempts > 120) {
          setError('Generation timed out. Please try again.');
          setIsGenerating(false);
          clearInterval(poll);
        }
      }, 2000);
    } catch (err) {
      setError((err as Error).message);
      setIsGenerating(false);
    }
  };

  const handleExportMarkdown = async () => {
    if (!result) return;
    const md = await meeting.exportMarkdown(result.id);
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${result.title.replace(/\s+/g, '_')}_minutes.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex min-h-[560px] w-full overflow-hidden rounded-xl border border-border-subtle">
      <div className="flex w-96 flex-col border-r border-border-subtle bg-bg-surface">
        <div className="flex items-center gap-2 border-b border-border-subtle px-4 py-3">
          <ClipboardList size={16} className="text-nexus-blue" />
          <h2 className="text-sm font-semibold text-fg-primary">Meeting Minutes</h2>
        </div>

        <div className="flex flex-col gap-4 overflow-y-auto p-4">
          <TemplateSelector
            selected={template}
            onChange={setTemplate}
            customTemplate={customTemplate}
            onCustomTemplateChange={setCustomTemplate}
          />

          <TranscriptInput value={transcript} onChange={setTranscript} />

          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={isGenerating || !transcript.trim()}
            className="flex items-center justify-center gap-2 rounded-lg bg-nexus-blue px-4 py-2.5 text-sm font-medium text-white hover:bg-nexus-blue/90 disabled:opacity-40 titlebar-no-drag"
          >
            <Zap size={15} />
            {isGenerating ? 'Generating…' : 'Generate Minutes'}
          </button>

          {error && (
            <p className="rounded-lg border border-nexus-red/30 bg-nexus-red/10 px-3 py-2 text-xs text-nexus-red">
              {error}
            </p>
          )}

          {allMinutes.length > 0 && (
            <section>
              <p className="mb-2 text-xs text-fg-tertiary">Past meetings</p>
              {allMinutes
                .slice()
                .reverse()
                .map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setResult(m)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left hover:bg-bg-overlay titlebar-no-drag"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-fg-primary">{m.title}</p>
                      <p className="text-xs text-fg-tertiary">{m.date}</p>
                    </div>
                    <ChevronRight size={12} className="shrink-0 text-fg-tertiary" />
                  </button>
                ))}
            </section>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col overflow-hidden bg-bg-base">
        {isGenerating && (
          <AgentProgressIndicator
            stages={[
              'Parsing transcript segments…',
              'Identifying speakers & decisions…',
              'Extracting action items…',
              'Composing executive summary…',
              'Enforcing 5-7 action item constraint…',
              'Finalising minutes…',
            ]}
          />
        )}

        {!isGenerating && result && (
          <div className="flex h-full flex-col gap-6 overflow-y-auto p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-xl font-semibold text-fg-primary">{result.title}</h1>
                <p className="mt-0.5 text-sm text-fg-secondary">
                  {result.date} · {result.attendees.join(', ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleExportMarkdown()}
                className="flex shrink-0 items-center gap-1.5 rounded-lg border border-border-subtle px-3 py-1.5 text-xs text-fg-secondary hover:bg-bg-overlay hover:text-fg-primary titlebar-no-drag"
              >
                <FileDown size={13} />
                Export MD
              </button>
            </div>

            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-fg-tertiary">
                Executive Summary
              </h3>
              <p className="text-sm leading-relaxed text-fg-primary">{result.executiveSummary}</p>
            </section>

            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-fg-tertiary">
                Key Decisions
              </h3>
              <ul className="space-y-1">
                {result.keyDecisions.map((d, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-fg-primary">
                    <span className="mt-0.5 shrink-0 text-nexus-blue">✓</span>
                    {d}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-fg-tertiary">
                Action Items ({result.actionItems.length})
              </h3>
              <ActionItemsTable items={result.actionItems} />
            </section>

            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-fg-tertiary">
                Next Steps
              </h3>
              <p className="text-sm leading-relaxed text-fg-primary">{result.nextSteps}</p>
            </section>
          </div>
        )}

        {!isGenerating && !result && (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <ClipboardList size={40} className="text-fg-tertiary" />
            <p className="text-sm text-fg-secondary">
              Paste your meeting transcript on the left and click Generate.
            </p>
            <p className="max-w-sm text-xs text-fg-tertiary">
              The agent will extract exactly 5–7 action items with owners, priorities, and an
              executive summary — regardless of transcript length.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
