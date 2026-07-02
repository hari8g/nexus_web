export const EMPTY_ANTHROPIC_CONTINUATION = '(continue)';
/** Anthropic requires the final message to be role=user (no assistant prefill on most models). */
export const ensureAnthropicConversationEndsWithUser = (messages) => {
    if (messages.length === 0) {
        return;
    }
    const last = messages[messages.length - 1];
    if (last.role === 'assistant') {
        messages.push({ role: 'user', content: EMPTY_ANTHROPIC_CONTINUATION });
    }
};
/** Append agent hints without ending on an assistant message (Anthropic prefill error). */
export const appendAgentTailHintsToMessages = (messages, hints) => {
    if (!hints?.trim() || messages.length === 0) {
        return;
    }
    const last = messages[messages.length - 1];
    if (last.role === 'assistant') {
        messages.push({ role: 'user', content: hints });
        return;
    }
    last.content = last.content + hints;
};
//# sourceMappingURL=anthropic-conversation.js.map