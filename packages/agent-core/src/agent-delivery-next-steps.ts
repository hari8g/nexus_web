import type { AgentDeliverySummary } from '@nexus/shared-types';

export const buildDeliveryNextStepsMessage = (delivery: AgentDeliverySummary): string => {
  const lines: string[] = ['**What to do next**', ''];

  if (delivery.previewUrl) {
    lines.push(
      `- **Preview the app** — NexusDesk opened \`${delivery.previewUrl}\` in the browser tab after running install + dev server in the sandbox.`,
    );
  } else if (delivery.previewPhase === 'failed') {
    lines.push(
      '- **Preview failed** — check the delivery card error output. Ask the agent to fix build/start errors, then it will retry verification.',
    );
  } else if (delivery.previewPhase && delivery.previewPhase !== 'ready') {
    lines.push('- **Preview in progress** — NexusDesk is installing dependencies and starting the dev server.');
  }

  const pending = delivery.pendingDiffCount ?? 0;
  if (pending > 0) {
    lines.push(
      `- **Review edits** — approve or reject the ${pending} pending change${pending === 1 ? '' : 's'} in the delivery card.`,
    );
  } else if (delivery.filesChanged?.length) {
    lines.push('- **Review edits** — open the changed files in the editor and confirm they look right.');
  }

  if (delivery.buildLabel && delivery.status !== 'verified') {
    lines.push(`- **Build** — \`${delivery.buildLabel}\` completed in the agent sandbox.`);
  }

  lines.push(
    '- **Iterate** — tell me what to fix, add tests, or refine styling based on what you see in the preview.',
  );

  return lines.join('\n');
};
