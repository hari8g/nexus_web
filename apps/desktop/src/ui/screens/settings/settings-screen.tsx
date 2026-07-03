import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MeetingPanel } from '../meeting/meeting-panel';
import { AgentSection } from './agent-section';
import { AboutSection } from './about-section';
import { AppearanceSection } from './appearance-section';
import { MCPSection } from './mcp-section';
import { NetworkSection } from './network-section';
import { ModelsSection } from './models-section';
import { NexusDeskSettingsSection } from './nexusdesk-settings-section';
import { RulesEditor } from './rules-editor';
import { RulesMemorySection } from './rules-memory-section';

const SECTIONS = [
  { id: 'appearance', label: 'Appearance' },
  { id: 'models', label: 'Models & Providers' },
  { id: 'agent', label: 'Agent Behavior' },
  { id: 'mcp', label: 'MCP Servers' },
  { id: 'network', label: 'Network' },
  { id: 'rules', label: 'Rules & Memory' },
  { id: 'meeting-minutes', label: 'Meeting Minutes' },
  { id: 'nexusdesk', label: 'NexusDesk' },
  { id: 'about', label: 'About' },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

export function SettingsScreen({
  onClose,
  embedded = false,
}: {
  onClose: () => void;
  embedded?: boolean;
}) {
  const [activeSection, setActiveSection] = useState<SectionId>('models');
  const [rulesEditorOpen, setRulesEditorOpen] = useState(false);

  useEffect(() => {
    const onOpenSection = (e: Event) => {
      const section = (e as CustomEvent<{ section?: SectionId }>).detail?.section;
      if (section) setActiveSection(section);
    };
    window.addEventListener('nexus:open-settings-section', onOpenSection);
    return () => window.removeEventListener('nexus:open-settings-section', onOpenSection);
  }, []);

  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden bg-bg-base">
      <div className="flex w-44 shrink-0 flex-col border-r border-border-subtle bg-bg-sidebar py-3">
        <button
          type="button"
          onClick={onClose}
          className="mx-2 mb-2 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-[12px] text-fg-secondary transition-colors hover:bg-bg-overlay hover:text-fg-primary titlebar-no-drag"
        >
          <ArrowLeft size={13} />
          {embedded ? 'Back to Chat' : 'Back'}
        </button>

        <div className="mb-1.5 px-3">
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-fg-tertiary">
            Settings
          </span>
        </div>

        <nav className="space-y-0.5 px-2">
          {SECTIONS.map((section) => (
            <button
              key={section.id}
              type="button"
              onClick={() => setActiveSection(section.id)}
              className={`w-full rounded-lg px-2.5 py-1.5 text-left text-[12px] font-medium transition-colors titlebar-no-drag ${
                activeSection === section.id
                  ? 'bg-bg-base text-fg-primary shadow-sm ring-1 ring-border-subtle/80'
                  : 'text-fg-tertiary hover:bg-bg-overlay/60 hover:text-fg-secondary'
              }`}
            >
              {section.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="min-w-0 flex-1 overflow-y-auto px-4 py-4 pb-16">
        {activeSection === 'appearance' && <AppearanceSection />}
        {activeSection === 'models' && <ModelsSection />}
        {activeSection === 'agent' && <AgentSection />}
        {activeSection === 'mcp' && <MCPSection />}
        {activeSection === 'network' && <NetworkSection />}
        {activeSection === 'rules' && (
          <div className="space-y-3">
            <div className="mx-auto flex w-full max-w-2xl justify-end">
              <button
                type="button"
                onClick={() => setRulesEditorOpen(true)}
                className="rounded-lg border border-border-subtle bg-bg-elevated px-3 py-1.5 text-[12px] font-medium text-fg-secondary transition-colors hover:bg-bg-overlay hover:text-fg-primary titlebar-no-drag"
              >
                Edit Workspace Rules
              </button>
            </div>
            <RulesMemorySection />
          </div>
        )}
        {activeSection === 'meeting-minutes' && (
          <div className="mx-auto h-[calc(100vh-6rem)] w-full max-w-6xl">
            <MeetingPanel />
          </div>
        )}
        {activeSection === 'nexusdesk' && <NexusDeskSettingsSection />}
        {activeSection === 'about' && <AboutSection />}
      </div>

      {rulesEditorOpen && <RulesEditor onClose={() => setRulesEditorOpen(false)} />}
    </div>
  );
}
