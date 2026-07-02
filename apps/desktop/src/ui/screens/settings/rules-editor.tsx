import { useEffect, useState } from 'react';
import { X, Plus, Trash2, ToggleLeft, ToggleRight, Globe, FolderOpen } from 'lucide-react';
import type { WorkspaceRule } from '@nexus/shared-types';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { cn } from '../../lib/utils';

export function RulesEditor({ onClose }: { onClose?: () => void }) {
  const { rules: rulesApi } = useKartonProcedure();
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const [rulesList, setRulesList] = useState<WorkspaceRule[]>([]);
  const [selected, setSelected] = useState<WorkspaceRule | null>(null);
  const [draftContent, setDraftContent] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void rulesApi.list().then(setRulesList);
  }, [rulesApi]);

  const handleClose = () => {
    onClose?.();
  };

  const handleCreate = async () => {
    const newRule = await rulesApi.create({
      workspacePath: workspaceMounts[0]?.rootPath ?? '',
      title: 'New Rule',
      content: '# Rule\n\nDescribe the rule here.',
      scope: 'workspace',
      enabled: true,
    });
    setRulesList((prev) => [...prev, newRule]);
    setSelected(newRule);
    setDraftContent(newRule.content);
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    await rulesApi.update(selected.id, { content: draftContent });
    setRulesList((prev) =>
      prev.map((r) => (r.id === selected.id ? { ...r, content: draftContent } : r)),
    );
    setSaving(false);
  };

  const handleToggle = async (rule: WorkspaceRule) => {
    await rulesApi.update(rule.id, { enabled: !rule.enabled });
    setRulesList((prev) =>
      prev.map((r) => (r.id === rule.id ? { ...r, enabled: !r.enabled } : r)),
    );
  };

  const handleDelete = async (ruleId: string) => {
    await rulesApi.delete(ruleId);
    setRulesList((prev) => prev.filter((r) => r.id !== ruleId));
    if (selected?.id === ruleId) setSelected(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <button
        type="button"
        aria-label="Close rules editor"
        className="absolute inset-0 bg-black/60 titlebar-no-drag"
        onClick={handleClose}
      />

      <div className="relative ml-auto flex h-full w-[700px] flex-col bg-bg-base shadow-2xl">
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-3">
          <h2 className="text-base font-semibold text-fg-primary">Workspace Rules</h2>
          <button
            type="button"
            onClick={handleClose}
            className="text-fg-tertiary hover:text-fg-primary titlebar-no-drag"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex flex-1 overflow-hidden">
          <div className="flex w-56 flex-col border-r border-border-subtle bg-bg-surface">
            <button
              type="button"
              onClick={() => void handleCreate()}
              className="flex items-center gap-2 border-b border-border-subtle px-3 py-2.5 text-xs text-fg-secondary hover:bg-bg-overlay hover:text-fg-primary titlebar-no-drag"
            >
              <Plus size={13} />
              Add Rule
            </button>
            <div className="flex-1 overflow-y-auto">
              {rulesList.map((rule) => (
                <div
                  key={rule.id}
                  className={cn(
                    'group flex cursor-pointer items-center gap-2 px-3 py-2.5 hover:bg-bg-overlay',
                    selected?.id === rule.id && 'bg-bg-elevated',
                  )}
                  onClick={() => {
                    setSelected(rule);
                    setDraftContent(rule.content);
                  }}
                >
                  {rule.scope === 'global' ? (
                    <Globe size={12} className="shrink-0 text-nexus-green" />
                  ) : (
                    <FolderOpen size={12} className="shrink-0 text-nexus-blue" />
                  )}
                  <span className={cn('flex-1 truncate text-xs', !rule.enabled && 'opacity-40')}>
                    {rule.title}
                  </span>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleToggle(rule);
                      }}
                      className="text-fg-tertiary hover:text-fg-primary titlebar-no-drag"
                    >
                      {rule.enabled ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDelete(rule.id);
                      }}
                      className="text-fg-tertiary hover:text-nexus-red titlebar-no-drag"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-border-subtle p-3">
              <p className="text-xs text-fg-tertiary">
                Rules are injected into every agent prompt. Create a{' '}
                <code className="font-mono">.nexusrules</code> file in your workspace root for
                version-controlled rules.
              </p>
            </div>
          </div>

          {selected ? (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="flex items-center justify-between border-b border-border-subtle px-4 py-2">
                <input
                  defaultValue={selected.title}
                  onBlur={(e) => void rulesApi.update(selected.id, { title: e.target.value })}
                  className="bg-transparent text-sm font-medium text-fg-primary outline-none titlebar-no-drag"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={selected.scope}
                    onChange={(e) =>
                      void rulesApi.update(selected.id, {
                        scope: e.target.value as WorkspaceRule['scope'],
                      })
                    }
                    className="rounded border border-border-subtle bg-bg-elevated px-2 py-1 text-xs text-fg-secondary titlebar-no-drag"
                  >
                    <option value="global">Global</option>
                    <option value="workspace">Workspace</option>
                    <option value="agent">Agent</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleSave()}
                    disabled={saving}
                    className="rounded-lg bg-nexus-blue px-3 py-1 text-xs text-white disabled:opacity-40 titlebar-no-drag"
                  >
                    {saving ? 'Saving…' : 'Save'}
                  </button>
                </div>
              </div>
              <textarea
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                className="flex-1 resize-none bg-transparent p-4 font-mono text-xs leading-relaxed text-fg-primary outline-none titlebar-no-drag"
                placeholder="Write your rule in plain text or markdown. It will be injected verbatim."
              />
              <div className="border-t border-border-subtle bg-bg-surface px-4 py-2">
                <p className="text-xs text-fg-tertiary">
                  Preview: this rule will be wrapped in{' '}
                  <code className="font-mono">&lt;workspace_rules&gt;</code> and injected into every
                  agent system prompt.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center text-sm text-fg-tertiary">
              Select a rule to edit, or create a new one.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
