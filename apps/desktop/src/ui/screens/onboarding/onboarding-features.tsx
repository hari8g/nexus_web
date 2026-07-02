import type { LucideIcon } from 'lucide-react';
import {
  AtSign,
  Bot,
  Code2,
  FolderTree,
  Globe,
  Rocket,
  Settings2,
  Slash,
  TerminalSquare,
  WandSparkles,
} from 'lucide-react';

export type OnboardingFeature = {
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
};

export const ONBOARDING_FEATURES: OnboardingFeature[] = [
  {
    id: 'agents',
    icon: Bot,
    title: 'Multiple AI agents',
    description:
      'Run several agents in parallel — each keeps its own chat, tools, and workspace context.',
  },
  {
    id: 'workspace',
    icon: FolderTree,
    title: 'Workspace access',
    description:
      'Connect local folders or Git repos so agents can read, edit, and run code in your project.',
  },
  {
    id: 'mentions',
    icon: AtSign,
    title: '@ file mentions',
    description:
      'Reference files and folders in chat so the agent knows exactly what to work on.',
  },
  {
    id: 'commands',
    icon: Slash,
    title: '/ slash commands',
    description: 'Use /plan and other commands to structure tasks without leaving the chat input.',
  },
  {
    id: 'preview',
    icon: Globe,
    title: 'Live browser preview',
    description:
      'Open a built-in browser tab to view running apps and verify changes at localhost.',
  },
  {
    id: 'terminal',
    icon: TerminalSquare,
    title: 'Integrated terminal',
    description: 'Run installs, scripts, and dev servers in a terminal tied to your workspace.',
  },
  {
    id: 'editor',
    icon: Code2,
    title: 'Editor & inline diffs',
    description:
      'Review agent edits in the editor with inline diffs before accepting or rejecting changes.',
  },
  {
    id: 'delivery',
    icon: Rocket,
    title: 'Automated delivery',
    description:
      'Agents can install dependencies, start dev servers, and confirm your preview is live.',
  },
  {
    id: 'models',
    icon: WandSparkles,
    title: 'Model selection',
    description:
      'Switch chat models from the input bar or configure providers in Settings → Models.',
  },
  {
    id: 'settings',
    icon: Settings2,
    title: 'Settings & onboarding',
    description:
      'Manage providers, models, and replay this feature tour anytime from Settings → About.',
  },
];
