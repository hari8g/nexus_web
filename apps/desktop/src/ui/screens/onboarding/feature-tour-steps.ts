export type FeatureTourStep = {
  id: string;
  title: string;
  description: string;
  target?: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
  showStatusLegend?: boolean;
};

export const FEATURE_TOUR_STEPS: FeatureTourStep[] = [
  {
    id: 'intro',
    title: 'Welcome to NexusDesk',
    description:
      'This quick tour highlights the main parts of your AI coding workspace. Use Next to walk through each area.',
  },
  {
    id: 'workspace',
    title: 'Connect workspaces',
    description:
      'Connect agents to one or more workspaces — regular folders or Git repositories. Always connect a workspace before creating agents.',
    target: '[data-tour="workspace-connect"]',
    placement: 'top',
  },
  {
    id: 'new-agent',
    title: 'Create an agent',
    description:
      'Once a workspace is connected, use New agent to start a dedicated chat that can read, edit, and run code in that project.',
    target: '[data-tour="new-agent"]',
    placement: 'right',
  },
  {
    id: 'agent-rail',
    title: 'Agent sidebar',
    description:
      'All agents live in the left rail. Filter by workspace, search by name, and switch between active conversations.',
    target: '[data-tour="agent-rail"]',
    placement: 'right',
  },
  {
    id: 'chat-input',
    title: 'Chat input',
    description:
      'Send tasks here, attach files with the paperclip, and drag selections into the conversation.',
    target: '[data-tour="chat-input"]',
    placement: 'top',
  },
  {
    id: 'mentions-commands',
    title: '@ mentions & / commands',
    description:
      'Type @ to mention workspace files and folders. Type / to open planning and workspace commands like /plan.',
    target: '[data-tour="chat-input"]',
    placement: 'top',
  },
  {
    id: 'chat-model',
    title: 'Chat model picker',
    description:
      'Switch the AI model used for this chat from the selector below the input. Configure providers in Settings → Models.',
    target: '[data-tour="chat-model"]',
    placement: 'top',
  },
  {
    id: 'content-tools',
    title: 'Browser, terminal & file tree',
    description:
      'Open browser or terminal tabs in the content pane, and toggle the file tree to browse workspace files.',
    target: '[data-tour="content-tools"]',
    placement: 'bottom',
  },
  {
    id: 'agent-status',
    title: 'Agent status',
    description:
      'While an agent runs, a colored status dot appears next to its name in the rail:',
    target: '[data-tour="agent-list"]',
    placement: 'right',
    showStatusLegend: true,
  },
  {
    id: 'settings',
    title: 'Settings',
    description:
      'Open Settings from the gear icon at the bottom of the left agent rail to manage AI providers, models, and workspace preferences.',
    target: '[data-tour="agent-rail-footer"]',
    placement: 'right',
  },
  {
    id: 'delivery',
    title: 'Build & preview delivery',
    description:
      'When an agent finishes building, a delivery card appears in the chat summarizing install/start steps and linking to the live preview so you can verify before approving.',
  },
];
