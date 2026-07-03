import { useEditor as useTiptapEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { extractExportContent, formatExportContent } from '../../lib/conversation-export';
import { isChatModelSelectionActive, type StagingSelection } from '@nexus/shared-types';
import { ArrowUp, ClipboardList, File, FileText, Folder, Globe, Image, Paperclip, Square } from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import { useKartonProcedure, useKartonState } from '../../hooks/use-karton';
import { cn } from '../../lib/utils';
import { useLayout } from '../../lib/layout-context';
import { Button } from '../../components/ui/button';
import { ChatModelSelector } from '../../components/chat-model-selector';
import { ModeToggle } from '../../components/mode-toggle';
import { useEditor } from '../main-content/editor-context';
import { dispatchFileHighlight } from '../../lib/file-tree-events';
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
  SLASH_COMMANDS,
  type SlashCommand,
} from '../../lib/chat-slash-commands';

type PickerMode = 'mention' | 'slash' | null;

type MentionRow =
  | { kind: 'entry'; entry: WorkspaceEntry }
  | { kind: 'create'; path: string; label: string };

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
  const { agent, attachment, ui, fileSystem, workspace } = useKartonProcedure();
  const { openBrowser, openEditor } = useLayout();
  const { openFile } = useEditor();
  const settingsOfProvider = useKartonState((s) => s.settings.settingsOfProvider);
  const chatModelSelection = useKartonState((s) => s.settings.chatModelSelection);
  const chatModelActive = isChatModelSelectionActive(settingsOfProvider, chatModelSelection);
  const fileTree = useKartonState((s) => s.fileTree);
  const workspaceMounts = useKartonState((s) => s.workspaceMounts);
  const agentWorkspaceRoot = useKartonState((s) => s.agents[agentId]?.mountedWorkspacePaths[0]);
  const threadMessages = useKartonState((s) => s.agents[agentId]?.thread.messages ?? []);
  const chatMode = useKartonState((s) => s.agents[agentId]?.chatMode ?? s.settings.chatMode);
  const hasWorkspace = Boolean(agentWorkspaceRoot);
  const isBuildMode = chatMode === 'agent';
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
  const mentionRowsRef = useRef<MentionRow[]>([]);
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

  const mentionRows = useMemo((): MentionRow[] => {
    if (pickerMode !== 'mention') return [];
    const filtered = filterWorkspaceSuggestions(pickerQuery, workspaceEntries);
    const rows: MentionRow[] = filtered.map((entry) => ({ kind: 'entry', entry }));
    const q = pickerQuery.trim();
    if (
      q &&
      filtered.length === 0 &&
      agentWorkspaceRoot &&
      (q.includes('.') || q.includes('/'))
    ) {
      const rel = q.replace(/\\/g, '/').replace(/\/+$/, '');
      const full = `${agentWorkspaceRoot.replace(/\\/g, '/').replace(/\/+$/, '')}/${rel}`;
      rows.push({ kind: 'create', path: full, label: rel });
    }
    return rows;
  }, [agentWorkspaceRoot, pickerMode, pickerQuery, workspaceEntries]);

  const slashSuggestions = useMemo(() => {
    if (pickerMode !== 'slash') return [];
    return filterSlashCommands(pickerQuery);
  }, [pickerMode, pickerQuery]);

  const activeSuggestions =
    pickerMode === 'mention'
      ? mentionRows
      : pickerMode === 'slash'
        ? slashSuggestions
        : [];

  pickerModeRef.current = pickerMode;
  pickerIndexRef.current = pickerIndex;
  mentionRowsRef.current = mentionRows;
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

  const editor = useTiptapEditor({
    extensions: [
      StarterKit.configure({ bold: false, italic: false, code: false, heading: false }),
      Placeholder.configure({
        placeholder: 'Type / for commands (export, plan, new file) · @ for files',
      }),
    ],
    editorProps: {
      attributes: {
        class:
          'outline-none text-sm text-fg-primary leading-relaxed min-h-[44px] max-h-[200px] overflow-y-auto px-3 py-2.5 pr-16 prose-none',
      },
      handleKeyDown: (_view, event) => {
        const mode = pickerModeRef.current;
        const suggestions =
          mode === 'mention'
            ? mentionRowsRef.current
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
                const row = mentionRows[pickerIndexRef.current];
                if (row?.kind === 'create') {
                  insertCreateMentionRef.current(row);
                } else if (row?.kind === 'entry') {
                  insertMentionRef.current(row.entry);
                }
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

  const insertCreateMentionRef = useRef<(row: Extract<MentionRow, { kind: 'create' }>) => void>(() => {});

  const insertCreateMention = useCallback(
    async (row: Extract<MentionRow, { kind: 'create' }>) => {
      if (!editor) return;
      const isDirectory = !row.label.includes('.') || row.label.endsWith('/');
      await fileSystem.createEntry(row.path, isDirectory);
      dispatchFileHighlight(row.path);
      const mount = workspaceMounts.find((m) => m.rootPath === agentWorkspaceRoot);
      if (mount) await workspace.refreshTree(mount.key);

      if (!isDirectory) {
        openEditor();
        await openFile(row.path);
      }

      const label = row.label.replace(/\/+$/, '');
      const text = editor.getText();
      const match = /(?:^|\s)@([\w./-]*)$/.exec(text);
      if (match) {
        const before = text.slice(0, match.index! + (match[0].startsWith(' ') ? 1 : 0));
        const next = `${before}@${label} `;
        editor.commands.setContent(next);
        setContent(next);
      }

      setPickerMode(null);
      setPickerQuery('');

      if (!isDirectory) {
        const selection: StagingSelection = {
          type: 'File',
          path: row.path,
          language: row.path.endsWith('.ts') || row.path.endsWith('.tsx') ? 'typescript' : 'plaintext',
        };
        setAttachedSelections((prev) => {
          const key = stagingSelectionKey(selection);
          if (prev.some((s) => stagingSelectionKey(s) === key)) return prev;
          return [...prev, selection];
        });
      }
    },
    [
      agentWorkspaceRoot,
      editor,
      fileSystem,
      openEditor,
      openFile,
      workspace,
      workspaceMounts,
    ],
  );

  insertCreateMentionRef.current = (row) => {
    void insertCreateMention(row);
  };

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

  const openSlashMenu = useCallback(() => {
    if (!editor || disabled) return;
    const text = editor.getText();
    if (detectSlashQuery(text) === null) {
      const prefix = text.length === 0 || text.endsWith(' ') ? '/' : ' /';
      editor.commands.setContent(`${text}${prefix}`);
      setContent(`${text}${prefix}`);
    }
    setPickerMode('slash');
    setPickerQuery('');
    setPickerIndex(0);
    editor.commands.focus();
  }, [disabled, editor]);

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

    const parsed = parseSlashCommand(rawText, agentWorkspaceRoot ?? null);

    if (parsed.createEntry) {
      await fileSystem.createEntry(parsed.createEntry.path, parsed.createEntry.isDirectory);
      dispatchFileHighlight(parsed.createEntry.path);
      const mount = workspaceMounts.find((m) => m.rootPath === agentWorkspaceRoot);
      if (mount) await workspace.refreshTree(mount.key);
      const nextAttached: StagingSelection[] = [];
      if (!parsed.createEntry.isDirectory) {
        openEditor();
        await openFile(parsed.createEntry.path);
        nextAttached.push({
          type: 'File',
          path: parsed.createEntry.path,
          language:
            parsed.createEntry.path.endsWith('.ts') || parsed.createEntry.path.endsWith('.tsx')
              ? 'typescript'
              : 'plaintext',
        });
      }
      editor?.commands.clearContent();
      setContent('');
      setAttachedSelections(nextAttached);
      setPickerMode(null);
      setPickerQuery('');
      return;
    }

    if (parsed.exportFromConversation) {
      const rawContent = extractExportContent(threadMessages);
      if (!rawContent?.trim()) {
        setSendError('Nothing to export yet — chat with the agent first.');
        return;
      }
      const { path, format } = parsed.exportFromConversation;
      const fileContent = formatExportContent(rawContent, format);
      await fileSystem.createEntry(path, false);
      await fileSystem.writeFile(path, fileContent);
      dispatchFileHighlight(path);
      const mount = workspaceMounts.find((m) => m.rootPath === agentWorkspaceRoot);
      if (mount) await workspace.refreshTree(mount.key);
      openEditor();
      await openFile(path);
      editor?.commands.clearContent();
      setContent('');
      setAttachedSelections([]);
      setPickerMode(null);
      setPickerQuery('');
      return;
    }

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
    agentWorkspaceRoot,
    attachedSelections,
    chatModelActive,
    disabled,
    editor,
    fileSystem,
    openBrowser,
    openEditor,
    openFile,
    threadMessages,
    workspace,
    workspaceEntries,
    workspaceMounts,
  ]);

  const handleModeChange = useCallback(
    (mode: 'gather' | 'agent') => {
      void agent.setMode(agentId, mode);
    },
    [agent, agentId],
  );

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === '.') {
      e.preventDefault();
      if (!hasWorkspace || disabled || isRunning) return;
      void agent.setMode(agentId, isBuildMode ? 'gather' : 'agent');
      return;
    }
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
          'nexus-composer overflow-hidden border-2 transition-colors',
          isBuildMode ? 'border-nexus-amber/40' : 'border-nexus-blue/35',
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
          <div className="absolute right-2 top-2 flex items-center gap-0.5">
            <button
              type="button"
              title="Slash commands — type / or click to browse"
              disabled={disabled}
              onClick={() => openSlashMenu()}
              className="rounded-lg px-1.5 py-1 font-mono text-[11px] font-semibold text-fg-tertiary transition-colors hover:bg-bg-highlight hover:text-nexus-blue disabled:opacity-40"
            >
              /
            </button>
            <button
              type="button"
              title="Attach file"
              disabled={processingAttachment}
              onClick={() => void handleAttachFile()}
              className="rounded-lg p-1.5 text-fg-tertiary transition-colors hover:bg-bg-highlight hover:text-fg-secondary disabled:opacity-40"
            >
              <Paperclip size={14} />
            </button>
          </div>
        </div>

        {pickerMode === 'mention' && mentionRows.length > 0 && (
          <PickerList title="Files & folders">
            {mentionRows.map((row, i) => (
              <button
                key={row.kind === 'create' ? `create:${row.path}` : `${row.entry.kind}:${row.entry.path}`}
                type="button"
                className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs ${
                  i === pickerIndex ? 'bg-nexus-blue/15 text-fg-primary' : 'text-fg-secondary hover:bg-bg-overlay'
                }`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  if (row.kind === 'create') void insertCreateMention(row);
                  else insertMention(row.entry);
                }}
              >
                {row.kind === 'create' ? (
                  <>
                    <span className="shrink-0 font-semibold text-nexus-green">+</span>
                    <span className="truncate font-medium">Create `{row.label}`</span>
                  </>
                ) : (
                  <>
                    {row.entry.kind === 'folder' ? (
                      <Folder size={12} className="shrink-0 text-nexus-amber" />
                    ) : (
                      <File size={12} className="shrink-0 text-nexus-blue" />
                    )}
                    <span className="truncate font-medium">{mentionDisplayLabel(row.entry)}</span>
                    <span className="ml-auto truncate font-mono text-[10px] text-fg-tertiary">
                      {row.entry.path.split(/[/\\]/).slice(-2).join('/')}
                    </span>
                  </>
                )}
              </button>
            ))}
          </PickerList>
        )}

        {pickerMode === 'slash' && slashSuggestions.length > 0 && (
          <PickerList
            title="Slash commands"
            footer="↑↓ navigate · Enter select · type to filter e.g. /doc"
          >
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
                <SlashCommandIcon command={command} />
                <span className="min-w-0">
                  <span className="block font-mono text-xs font-medium text-fg-primary">
                    {command.label}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-fg-tertiary">
                    {command.description}
                  </span>
                  <span className="mt-1 block font-mono text-[10px] text-fg-tertiary/80">
                    e.g. {command.example}
                  </span>
                </span>
              </button>
            ))}
          </PickerList>
        )}

        {!content.trim() && pickerMode !== 'slash' && !disabled && (
          <div className="border-t border-border-subtle bg-bg-base/80 px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-fg-tertiary">
              Quick commands
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {SLASH_COMMANDS.slice(0, 4).map((command) => (
                <button
                  key={command.id}
                  type="button"
                  title={command.description}
                  onClick={() => {
                    if (!editor) return;
                    editor.commands.setContent(`${command.example} `);
                    setContent(`${command.example} `);
                    detectPicker(`${command.example} `);
                    editor.commands.focus();
                  }}
                  className="rounded-full border border-border-subtle bg-bg-elevated px-2 py-0.5 font-mono text-[10px] text-fg-secondary transition-colors hover:border-nexus-blue/30 hover:text-nexus-blue"
                >
                  {command.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => openSlashMenu()}
                className="rounded-full border border-border-subtle bg-bg-elevated px-2 py-0.5 text-[10px] text-fg-tertiary transition-colors hover:text-fg-secondary"
              >
                All commands…
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-border-subtle px-3 py-2">
          <div className="flex items-center gap-2">
            <ModeToggle
              mode={chatMode}
              disabled={disabled || isRunning || !hasWorkspace}
              onChange={handleModeChange}
            />
            <div data-tour="chat-model">
              <ChatModelSelector />
            </div>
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

function SlashCommandIcon({ command }: { command: SlashCommand }) {
  if (command.id === 'plan') {
    return <ClipboardList size={13} className="mt-0.5 shrink-0 text-nexus-blue" />;
  }
  if (command.id === 'new') {
    return <File size={13} className="mt-0.5 shrink-0 text-nexus-green" />;
  }
  if (command.id === 'doc' || command.id === 'md' || command.id === 'txt') {
    return <FileText size={13} className="mt-0.5 shrink-0 text-nexus-amber" />;
  }
  return <Globe size={13} className="mt-0.5 shrink-0 text-nexus-purple" />;
}

function PickerList({
  title,
  footer,
  children,
}: {
  title: string;
  footer?: string;
  children: ReactNode;
}) {
  return (
    <div className="border-t border-border-subtle bg-bg-base py-1">
      <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-fg-tertiary">
        {title}
      </p>
      <div className="max-h-48 overflow-y-auto">{children}</div>
      {footer && (
        <p className="border-t border-border-subtle/80 px-3 py-1.5 text-[10px] text-fg-tertiary">
          {footer}
        </p>
      )}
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
