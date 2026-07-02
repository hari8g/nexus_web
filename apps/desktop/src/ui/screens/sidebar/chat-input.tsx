import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { isChatModelSelectionActive, type StagingSelection } from '@nexus/shared-types';
import { ArrowUp, ClipboardList, File, Folder, Globe, Image, Paperclip, Square } from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { cn } from '../../lib/utils';
import { useLayout } from '../../lib/layout-context';
import { Button } from '../../components/ui/button';
import { ChatModelSelector } from '../../components/chat-model-selector';
import {
  buildStagingSelectionsFromText,
  collectWorkspaceEntries,
  filterWorkspaceSuggestions,
  mentionDisplayLabel,
  stagingSelectionKey,
  stagingSelectionLabel,
  type WorkspaceEntry,
} from '../../lib/chat-staging';
import {
  detectSlashQuery,
  filterSlashCommands,
  parseSlashCommand,
  type SlashCommand,
} from '../../lib/chat-slash-commands';

type PickerMode = 'mention' | 'slash' | null;

export function ChatInput({
  agentId,
  disabled,
  onCancel,
  isRunning,
}: {
  agentId: string;
  disabled?: boolean;
  onCancel: () => void;
  isRunning: boolean;
}) {
  const { agent, attachment, ui } = useKartonProcedure();
  const { openBrowser } = useLayout();
  const settingsOfProvider = useKartonState((s) => s.settings.settingsOfProvider);
  const chatModelSelection = useKartonState((s) => s.settings.chatModelSelection);
  const chatModelActive = isChatModelSelectionActive(settingsOfProvider, chatModelSelection);
  const fileTree = useKartonState((s) => s.fileTree);
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const agentWorkspaceRoot = useKartonState((s) => s.agents[agentId]?.mountedWorkspacePaths[0]);
  const [content, setContent] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const [attachedSelections, setAttachedSelections] = useState<StagingSelection[]>([]);
  const [pickerMode, setPickerMode] = useState<PickerMode>(null);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerIndex, setPickerIndex] = useState(0);
  const [processingAttachment, setProcessingAttachment] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const pickerModeRef = useRef<PickerMode>(null);
  const pickerIndexRef = useRef(0);
  const mentionSuggestionsRef = useRef<WorkspaceEntry[]>([]);
  const slashSuggestionsRef = useRef<SlashCommand[]>([]);
  const insertMentionRef = useRef<(entry: WorkspaceEntry) => void>(() => {});
  const insertSlashRef = useRef<(command: SlashCommand) => void>(() => {});

  const workspaceEntries = useMemo(() => {
    const entries: WorkspaceEntry[] = [];
    const mounts = agentWorkspaceRoot
      ? workspaceMounts.filter((m) => m.rootPath === agentWorkspaceRoot)
      : workspaceMounts;
    for (const mount of mounts) {
      const nodes = fileTree[mount.key];
      if (Array.isArray(nodes)) collectWorkspaceEntries(nodes, entries);
    }
    return entries;
  }, [agentWorkspaceRoot, fileTree, workspaceMounts]);

  const mentionSuggestions = useMemo(() => {
    if (pickerMode !== 'mention') return [];
    return filterWorkspaceSuggestions(pickerQuery, workspaceEntries);
  }, [pickerMode, pickerQuery, workspaceEntries]);

  const slashSuggestions = useMemo(() => {
    if (pickerMode !== 'slash') return [];
    return filterSlashCommands(pickerQuery);
  }, [pickerMode, pickerQuery]);

  const activeSuggestions =
    pickerMode === 'mention'
      ? mentionSuggestions
      : pickerMode === 'slash'
        ? slashSuggestions
        : [];

  pickerModeRef.current = pickerMode;
  pickerIndexRef.current = pickerIndex;
  mentionSuggestionsRef.current = mentionSuggestions;
  slashSuggestionsRef.current = slashSuggestions;

  const detectPicker = useCallback((text: string) => {
    const slashMatch = detectSlashQuery(text);
    if (slashMatch !== null) {
      setPickerMode('slash');
      setPickerQuery(slashMatch);
      setPickerIndex(0);
      return;
    }

    const mentionMatch = /(?:^|\s)@([\w./-]*)$/.exec(text);
    if (mentionMatch) {
      setPickerMode('mention');
      setPickerQuery(mentionMatch[1] ?? '');
      setPickerIndex(0);
      return;
    }

    setPickerMode(null);
    setPickerQuery('');
  }, []);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ bold: false, italic: false, code: false, heading: false }),
      Placeholder.configure({
        placeholder: 'Use / to plan and run commands. Use @ for context.',
      }),
    ],
    editorProps: {
      attributes: {
        class:
          'outline-none text-sm text-fg-primary leading-relaxed min-h-[44px] max-h-[200px] overflow-y-auto px-3 py-2.5 pr-9 prose-none',
      },
      handleKeyDown: (_view, event) => {
        const mode = pickerModeRef.current;
        const suggestions =
          mode === 'mention'
            ? mentionSuggestionsRef.current
            : mode === 'slash'
              ? slashSuggestionsRef.current
              : [];
        if (suggestions.length > 0) {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setPickerIndex((i) => Math.min(i + 1, suggestions.length - 1));
            return true;
          }
          if (event.key === 'ArrowUp') {
            event.preventDefault();
            setPickerIndex((i) => Math.max(i - 1, 0));
            return true;
          }
          if (event.key === 'Tab' || (event.key === 'Enter' && !event.shiftKey)) {
            event.preventDefault();
            const picked = suggestions[pickerIndexRef.current];
            if (picked) {
              if (mode === 'mention') {
                insertMentionRef.current(picked as WorkspaceEntry);
              } else if (mode === 'slash') {
                insertSlashRef.current(picked as SlashCommand);
              }
            }
            return true;
          }
          if (event.key === 'Escape') {
            setPickerMode(null);
            return true;
          }
        }
        return false;
      },
    },
    onUpdate: ({ editor: ed }) => {
      const text = ed.getText();
      setContent(text);
      detectPicker(text);
    },
  });

  const insertMention = useCallback(
    (entry: WorkspaceEntry) => {
      if (!editor) return;
      const label = mentionDisplayLabel(entry);
      const text = editor.getText();
      const match = /(?:^|\s)@([\w./-]*)$/.exec(text);
      if (match) {
        const before = text.slice(0, match.index! + (match[0].startsWith(' ') ? 1 : 0));
        const next = `${before}@${label} `;
        editor.commands.setContent(next);
        setContent(next);
      } else {
        editor.commands.insertContent(`@${label} `);
        setContent(editor.getText());
      }

      setPickerMode(null);
      setPickerQuery('');

      const selection: StagingSelection =
        entry.kind === 'folder'
          ? { type: 'Folder', path: entry.path }
          : {
              type: 'File',
              path: entry.path,
              language:
                entry.path.endsWith('.ts') || entry.path.endsWith('.tsx')
                  ? 'typescript'
                  : entry.path.endsWith('.js')
                    ? 'javascript'
                    : 'plaintext',
            };

      setAttachedSelections((prev) => {
        const key = stagingSelectionKey(selection);
        if (prev.some((s) => stagingSelectionKey(s) === key)) {
          return prev;
        }
        return [...prev, selection];
      });
    },
    [editor],
  );

  const insertSlashCommand = useCallback(
    (command: SlashCommand) => {
      if (!editor) return;
      const text = editor.getText();
      const match = /(?:^|\s)\/([\w-]*)$/.exec(text);
      const insertion = `${command.label} `;
      if (match) {
        const before = text.slice(0, match.index! + (match[0].startsWith(' ') ? 1 : 0));
        const next = `${before}${insertion}`;
        editor.commands.setContent(next);
        setContent(next);
      } else {
        editor.commands.insertContent(insertion);
        setContent(editor.getText());
      }
      setPickerMode(null);
      setPickerQuery('');
    },
    [editor],
  );

  insertMentionRef.current = insertMention;
  insertSlashRef.current = insertSlashCommand;

  useEffect(() => {
    if (!editor || !disabled) return;
    editor.setEditable(false);
    return () => {
      editor.setEditable(true);
    };
  }, [editor, disabled]);

  const handleSubmit = useCallback(async () => {
    const rawText = editor?.getText().trim() ?? '';
    if (!rawText || disabled) return;
    if (!chatModelActive) {
      setSendError('Chat model is not active. Open Settings → Models & Providers to configure one.');
      return;
    }
    setSendError(null);

    const parsed = parseSlashCommand(rawText);
    const fromMentions = buildStagingSelectionsFromText(rawText, workspaceEntries);
    const stagingMap = new Map<string, StagingSelection>();
    for (const sel of [...attachedSelections, ...fromMentions]) {
      stagingMap.set(stagingSelectionKey(sel), sel);
    }
    const stagingSelections = [...stagingMap.values()];

    editor?.commands.clearContent();
    setContent('');
    setAttachedSelections([]);
    setPickerMode(null);
    setPickerQuery('');

    try {
      if (parsed.openPreview) {
        openBrowser();
        void agent.ensurePreviewLive(agentId);
      }
      await agent.sendMessage(
        agentId,
        parsed.message,
        stagingSelections.length > 0 ? stagingSelections : undefined,
        parsed.forceAgentPlan ? { forceAgentPlan: true } : undefined,
      );
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Failed to send message');
    }
  }, [
    agent,
    agentId,
    attachedSelections,
    chatModelActive,
    disabled,
    editor,
    openBrowser,
    workspaceEntries,
  ]);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && activeSuggestions.length === 0) {
      e.preventDefault();
      if (!isRunning) void handleSubmit();
    }
  };

  const handleAttachFile = async () => {
    const filePath = window.nexusApi?.openFilePicker
      ? await window.nexusApi.openFilePicker()
      : null;
    if (!filePath) return;
    await attachFromPath(filePath);
  };

  const attachFromPath = async (filePath: string) => {
    setProcessingAttachment(true);
    try {
      const processed = await attachment.process(filePath);
      setAttachedSelections((prev) => [
        ...prev,
        {
          type: 'Attachment',
          attachmentId: processed.id,
          fileName: processed.originalName,
          extractedText: processed.extractedText,
        },
      ]);
      setSendError(null);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Failed to attach file');
    } finally {
      setProcessingAttachment(false);
    }
  };

  const attachFromFile = async (file: File) => {
    setProcessingAttachment(true);
    try {
      const base64 = await fileToBase64(file);
      const processed = await attachment.processBase64(base64, file.name);
      setAttachedSelections((prev) => [
        ...prev,
        {
          type: 'Attachment',
          attachmentId: processed.id,
          fileName: processed.originalName,
          extractedText: processed.extractedText,
        },
      ]);
      setSendError(null);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Failed to attach file');
    } finally {
      setProcessingAttachment(false);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (acceptedFiles) => {
      void (async () => {
        for (const file of acceptedFiles) {
          await attachFromFile(file);
        }
      })();
    },
    noClick: true,
    noKeyboard: true,
    disabled: processingAttachment || isRunning,
  });

  const removeAttachedSelection = (selection: StagingSelection) => {
    setAttachedSelections((prev) =>
      prev.filter((s) => {
        if (selection.type === 'Attachment' && s.type === 'Attachment') {
          return s.attachmentId !== selection.attachmentId;
        }
        if (selection.type === 'Folder' && s.type === 'Folder') return s.path !== selection.path;
        if (selection.type === 'File' && s.type === 'File') return s.path !== selection.path;
        return true;
      }),
    );
    if (selection.type === 'Attachment') {
      void attachment.delete(selection.attachmentId);
    }
  };

  return (
    <div ref={containerRef} className="relative flex flex-col gap-1.5">
      {!chatModelActive && (
        <button
          type="button"
          onClick={() => void ui.setActivePanel('settings')}
          className="flex items-center justify-between gap-2 rounded-lg border border-nexus-amber/25 bg-nexus-amber/8 px-3 py-2 text-left text-[11px] text-nexus-amber transition-colors hover:bg-nexus-amber/12 titlebar-no-drag"
        >
          <span>Chat model is not active. Configure a provider and select a model.</span>
          <span className="shrink-0 font-semibold">Open Settings</span>
        </button>
      )}
      {sendError && <p className="px-1 text-xs text-nexus-red">{sendError}</p>}

      {attachedSelections.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-0.5">
          {attachedSelections.map((sel) => (
            <span
              key={
                sel.type === 'Attachment'
                  ? `attachment:${sel.attachmentId}`
                  : sel.type === 'Folder'
                    ? `folder:${sel.path}`
                    : `file:${sel.path}`
              }
              className="nexus-chip"
            >
              {sel.type === 'Attachment' ? (
                <Image size={10} className="shrink-0 text-nexus-purple" />
              ) : sel.type === 'Folder' ? (
                <Folder size={10} className="shrink-0 text-nexus-amber" />
              ) : (
                <File size={10} className="shrink-0 text-nexus-blue" />
              )}
              {stagingSelectionLabel(sel)}
              <button
                type="button"
                className="text-fg-tertiary hover:text-fg-primary"
                onClick={() => removeAttachedSelection(sel)}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <div
        {...getRootProps()}
        className={cn(
          'nexus-composer overflow-hidden',
          isDragActive && 'border-nexus-blue bg-nexus-blue/5',
        )}
      >
        <input {...getInputProps()} />
        {isDragActive && (
          <div className="px-4 py-2.5 text-center text-xs font-medium text-nexus-blue">
            Drop files to attach
          </div>
        )}
        <div className="relative px-1 pt-1" onKeyDown={handleKeyDown}>
          <EditorContent editor={editor} />
          <button
            type="button"
            title="Attach file"
            disabled={processingAttachment}
            onClick={() => void handleAttachFile()}
            className="absolute right-3 top-2.5 rounded-lg p-1.5 text-fg-tertiary transition-colors hover:bg-bg-highlight hover:text-fg-secondary disabled:opacity-40"
          >
            <Paperclip size={14} />
          </button>
        </div>

        {pickerMode === 'mention' && mentionSuggestions.length > 0 && (
          <PickerList title="Files & folders">
            {mentionSuggestions.map((entry, i) => (
              <button
                key={`${entry.kind}:${entry.path}`}
                type="button"
                className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs ${
                  i === pickerIndex ? 'bg-nexus-blue/15 text-fg-primary' : 'text-fg-secondary hover:bg-bg-overlay'
                }`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  insertMention(entry);
                }}
              >
                {entry.kind === 'folder' ? (
                  <Folder size={12} className="shrink-0 text-nexus-amber" />
                ) : (
                  <File size={12} className="shrink-0 text-nexus-blue" />
                )}
                <span className="truncate font-medium">{mentionDisplayLabel(entry)}</span>
                <span className="ml-auto truncate font-mono text-[10px] text-fg-tertiary">
                  {entry.path.split(/[/\\]/).slice(-2).join('/')}
                </span>
              </button>
            ))}
          </PickerList>
        )}

        {pickerMode === 'slash' && slashSuggestions.length > 0 && (
          <PickerList title="Commands">
            {slashSuggestions.map((command, i) => (
              <button
                key={command.id}
                type="button"
                className={`flex w-full items-start gap-2 px-3 py-2 text-left ${
                  i === pickerIndex ? 'bg-nexus-blue/15' : 'hover:bg-bg-overlay'
                }`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  insertSlashCommand(command);
                }}
              >
                {command.id === 'plan' ? (
                  <ClipboardList size={13} className="mt-0.5 shrink-0 text-nexus-blue" />
                ) : (
                  <Globe size={13} className="mt-0.5 shrink-0 text-nexus-purple" />
                )}
                <span className="min-w-0">
                  <span className="block font-mono text-xs font-medium text-fg-primary">
                    {command.label}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-fg-tertiary">
                    {command.description}
                  </span>
                </span>
              </button>
            ))}
          </PickerList>
        )}

        <div className="flex items-center justify-between border-t border-border-subtle px-3 py-2">
          <div data-tour="chat-model">
            <ChatModelSelector />
          </div>

          <div className="flex items-center gap-1.5">
            {isRunning ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={onCancel}
                className="gap-1.5 rounded-lg text-nexus-red hover:bg-nexus-red/10 hover:text-nexus-red"
              >
                <Square size={13} fill="currentColor" /> Stop
              </Button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSubmit()}
                disabled={!content.trim() || disabled || !chatModelActive}
                title="Send (Enter)"
                className="nexus-btn-primary flex h-8 w-8 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowUp size={15} strokeWidth={2.25} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function PickerList({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-t border-border-subtle bg-bg-base py-1">
      <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-fg-tertiary">
        {title}
      </p>
      <div className="max-h-40 overflow-y-auto">{children}</div>
    </div>
  );
}

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      if (!base64) reject(new Error('Failed to read file'));
      else resolve(base64);
    };
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}
