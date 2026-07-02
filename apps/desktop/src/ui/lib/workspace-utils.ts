import type { AgentInstanceState, WorkspaceMount } from '@nexus/shared-types';

export function agentWorkspaceRoot(agent: AgentInstanceState): string | null {
  return agent.mountedWorkspacePaths[0] ?? null;
}

export function resolveActiveMount(
  workspaceMounts: WorkspaceMount[],
  activeWorkspaceKey: string | null,
): WorkspaceMount | null {
  if (activeWorkspaceKey) {
    return workspaceMounts.find((m) => m.key === activeWorkspaceKey) ?? workspaceMounts[0] ?? null;
  }
  return workspaceMounts[0] ?? null;
}

export function resolveNewAgentMount(
  workspaceMounts: WorkspaceMount[],
  activeWorkspaceKey: string | null,
  railNewAgentWorkspaceKey: string | null,
): WorkspaceMount | null {
  if (railNewAgentWorkspaceKey) {
    return workspaceMounts.find((m) => m.key === railNewAgentWorkspaceKey) ?? null;
  }
  return resolveActiveMount(workspaceMounts, activeWorkspaceKey);
}

export function mountForAgent(
  agent: AgentInstanceState,
  workspaceMounts: WorkspaceMount[],
): WorkspaceMount | null {
  if (agent.workspaceMountKey) {
    const byKey = workspaceMounts.find((m) => m.key === agent.workspaceMountKey);
    if (byKey) return byKey;
  }
  const root = agentWorkspaceRoot(agent);
  if (!root) return null;
  return workspaceMounts.find((m) => m.rootPath === root) ?? null;
}

export function workspaceLabel(rootPath: string | null | undefined): string {
  if (!rootPath) return 'No workspace';
  return rootPath.split(/[/\\]/).pop() ?? rootPath;
}

export function getAgentWorkspaceLabel(
  agent: AgentInstanceState,
  workspaceMounts: WorkspaceMount[],
): string {
  const mount = mountForAgent(agent, workspaceMounts);
  if (mount) return mount.displayName;
  const root = agentWorkspaceRoot(agent);
  if (!root) return 'No workspace';
  return workspaceLabel(root);
}

export function agentBelongsToWorkspace(
  agent: AgentInstanceState,
  rootPath: string | null,
): boolean {
  if (!rootPath) return true;
  const root = agentWorkspaceRoot(agent);
  return root === rootPath;
}

export function groupAgentsByWorkspace(
  agents: AgentInstanceState[],
  workspaceMounts: WorkspaceMount[],
): { key: string; label: string; rootPath: string | null; items: AgentInstanceState[] }[] {
  const buckets = new Map<string, AgentInstanceState[]>();

  for (const agent of agents) {
    const mount = mountForAgent(agent, workspaceMounts);
    const root = agentWorkspaceRoot(agent);
    const key = mount?.key ?? root ?? '__none__';
    const list = buckets.get(key) ?? [];
    list.push(agent);
    buckets.set(key, list);
  }

  const orderedMounts = workspaceMounts.map((m) => m.key);
  const groups: {
    key: string;
    label: string;
    rootPath: string | null;
    items: AgentInstanceState[];
  }[] = [];

  for (const mount of workspaceMounts) {
    const items = buckets.get(mount.key);
    if (items?.length) {
      groups.push({
        key: mount.key,
        label: mount.displayName,
        rootPath: mount.rootPath,
        items,
      });
      buckets.delete(mount.key);
    }
  }

  for (const [key, items] of buckets) {
    if (key === '__none__') {
      groups.push({ key, label: 'No workspace', rootPath: null, items });
      continue;
    }
    const rootPath = items[0]?.mountedWorkspacePaths[0] ?? null;
    groups.push({
      key,
      label: workspaceLabel(rootPath),
      rootPath,
      items,
    });
  }

  groups.sort((a, b) => {
    const ai = orderedMounts.indexOf(a.key);
    const bi = orderedMounts.indexOf(b.key);
    if (ai >= 0 && bi >= 0) return ai - bi;
    if (ai >= 0) return -1;
    if (bi >= 0) return 1;
    return a.label.localeCompare(b.label);
  });

  return groups;
}
