import { buildVerificationReminder, isDevServerCommand, isLongRunningTerminalCommand, isPackageInstallCommand, terminalCommandLooksSuccessful, } from './prompts.js';
const LOCALHOST_CURL_COMMAND_PATTERN = /\b(curl|wget|httpie|httpx)\b/i;
const LOCALHOST_HOST_PATTERN = /\b(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)\b/i;
const TEST_COMMAND_PATTERN = /\b(npm|pnpm|yarn|node)\s+(test|run\s+test)\b|\b(jest|vitest|mocha)\b/i;
export const MAX_SANDBOX_VERIFICATION_NUDGES = 3;
export const createSandboxVerificationTracker = () => ({
    codeChangesMade: false,
    sandboxVerified: false,
    nudgeCount: 0,
});
export const isLocalhostCurlCommand = (command) => LOCALHOST_CURL_COMMAND_PATTERN.test(command) && LOCALHOST_HOST_PATTERN.test(command);
export const isSandboxVerificationCommand = (command) => {
    const trimmed = command.trim();
    if (isLocalhostCurlCommand(trimmed)) {
        return true;
    }
    if (isDevServerCommand(trimmed)) {
        return true;
    }
    if (TEST_COMMAND_PATTERN.test(trimmed)) {
        return true;
    }
    if (isLongRunningTerminalCommand(trimmed) && !isPackageInstallCommand(trimmed)) {
        return true;
    }
    return false;
};
export const markSandboxCodeChange = (tracker) => {
    tracker.codeChangesMade = true;
};
export const markSandboxVerified = (tracker, command, output, resolveReason) => {
    if (!isSandboxVerificationCommand(command)) {
        return;
    }
    if (resolveReason.type === 'server_ready') {
        tracker.sandboxVerified = true;
        return;
    }
    if (resolveReason.type !== 'done') {
        return;
    }
    if (terminalCommandLooksSuccessful(command, output, resolveReason.exitCode)) {
        tracker.sandboxVerified = true;
    }
};
export const needsSandboxVerification = (tracker, fileEditCounts, profile) => {
    const hasEdits = fileEditCounts.size > 0 || tracker.codeChangesMade;
    if (!hasEdits || tracker.sandboxVerified) {
        return false;
    }
    const hasVerificationPath = Boolean(profile?.testCommands?.length
        || profile?.buildCommands.some(c => c.purpose === 'start' || c.purpose === 'build'));
    return hasVerificationPath;
};
export const buildSandboxVerificationHint = (profile) => {
    const reminder = buildVerificationReminder(profile).replace(/^\n\n/, '');
    return `\n\n<agent_hints>
SANDBOX VERIFICATION REQUIRED — you made code changes but have NOT verified them in the terminal sandbox yet.
${reminder}
Do NOT respond to the user until you complete the verification path above via run_command. This is mandatory.
</agent_hints>`;
};
//# sourceMappingURL=agent-verification-hints.js.map