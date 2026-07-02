import { getModelCapabilities, getIsReasoningEnabledState, getReservedOutputTokenSpace } from '@nexus/llm-gateway';
import { chat_systemMessage_stable, chat_systemMessage_volatile, chat_userMessageContent, } from './prompts.js';
import { getEffectiveRepoProfileMode, isLightAgentEnabled } from './light-agent.js';
import { prepareMessages, } from './convert-to-llm.js';
import { trimChatMessagesForContextWindow, getAgentEffectiveContextWindow } from './context-window-trim.js';
import { compactStaleToolResults } from './tool-result-compaction.js';
import { appendAgentTailHintsToMessages } from './anthropic-conversation.js';
const chatMessagesToSimpleMessages = async (chatMessages, deps) => {
    const simple = [];
    for (const m of chatMessages) {
        if (m.role === 'checkpoint' || m.role === 'interrupted_streaming_tool' || m.role === 'plan') {
            continue;
        }
        if (m.role === 'assistant') {
            simple.push({ role: 'assistant', content: m.displayContent, anthropicReasoning: m.anthropicReasoning });
        }
        else if (m.role === 'tool') {
            simple.push({
                role: 'tool',
                content: m.content,
                name: m.name,
                id: m.id,
                rawParams: m.rawParams,
            });
        }
        else if (m.role === 'user') {
            const content = m.stagingSelections && m.stagingSelections.length > 0
                ? await chat_userMessageContent(m.content, m.stagingSelections, {
                    directoryStrService: deps.directoryStrService,
                })
                : m.content;
            simple.push({ role: 'user', content });
        }
    }
    return simple;
};
export const createMessageConverter = (deps) => {
    const getGlobalAIInstructions = () => deps.getSettings().globalSettings.aiInstructions?.trim() ?? '';
    const buildRunContext = async ({ chatMode, modelSelection }) => {
        if (modelSelection === null) {
            return { stableBlock: '', volatileBlock: '' };
        }
        const { overridesOfModel } = deps.getSettings();
        const { specialToolFormat } = getModelCapabilities(modelSelection.providerName, modelSelection.modelName, overridesOfModel);
        const { globalSettings } = deps.getSettings();
        const lightweightDirectory = isLightAgentEnabled(globalSettings) && chatMode === 'agent';
        const repoProfileMode = getEffectiveRepoProfileMode(chatMode, globalSettings);
        const directoryStr = await deps.directoryStrService.getAllDirectoriesStr({
            openedPaths: deps.openedPaths ?? [],
            lightweight: lightweightDirectory,
            cutOffMessage: chatMode === 'agent' || chatMode === 'gather'
                ? '...Directories string cut off, use tools to read more...'
                : '...Directories string cut off, ask user for more if necessary...',
        });
        const includeXMLToolDefinitions = !specialToolFormat;
        const workspaceRoots = deps.getWorkspaceRoots();
        let repoProfile = null;
        if (workspaceRoots[0]) {
            repoProfile = await deps.riafService.getProfile(workspaceRoots[0]);
        }
        const workspaceRules = '';
        const userMemory = deps.riafService.getUserMemory();
        const stableBlock = chat_systemMessage_stable({
            workspaceFolders: workspaceRoots,
            chatMode,
            mcpTools: deps.mcpTools,
            includeXMLToolDefinitions,
            repoProfile,
            workspaceRules,
            userMemory,
            repoProfileMode,
        });
        const volatileBlock = chat_systemMessage_volatile({
            openedURIs: deps.openedPaths ?? [],
            directoryStr,
            activeURI: deps.activeFilePath ?? undefined,
            persistentTerminalIDs: deps.persistentTerminalIds ?? [],
            chatMode,
        });
        const { disableSystemMessage } = globalSettings;
        return disableSystemMessage ? { stableBlock: '', volatileBlock: '' } : { stableBlock, volatileBlock };
    };
    const prepareLLMSimpleMessages = ({ simpleMessages, systemMessage, modelSelection, featureName, }) => {
        if (modelSelection === null)
            return { messages: [], separateSystemMessage: undefined };
        const { overridesOfModel } = deps.getSettings();
        const { providerName, modelName } = modelSelection;
        const { specialToolFormat, contextWindow, supportsSystemMessage } = getModelCapabilities(providerName, modelName, overridesOfModel);
        const modelSelectionOptions = deps.getSettings().optionsOfModelSelection[featureName][modelSelection.providerName]?.[modelSelection.modelName];
        const aiInstructions = getGlobalAIInstructions();
        const isReasoningEnabled = getIsReasoningEnabledState(featureName, providerName, modelName, modelSelectionOptions, overridesOfModel);
        const reservedOutputTokenSpace = getReservedOutputTokenSpace(providerName, modelName, {
            isReasoningEnabled,
            overridesOfModel,
        });
        return prepareMessages({
            messages: simpleMessages,
            systemMessage,
            aiInstructions,
            supportsSystemMessage,
            specialToolFormat,
            supportsAnthropicReasoning: providerName === 'anthropic',
            contextWindow,
            reservedOutputTokenSpace,
            providerName,
        });
    };
    const prepareLLMChatMessages = async ({ chatMessages, chatMode, modelSelection, precomputedRunContext, agentTailHints, forceAggressiveTrim, }) => {
        if (modelSelection === null) {
            return {
                messages: [],
                separateSystemMessage: undefined,
                volatileSystemMessage: undefined,
                contextWasTrimmed: false,
            };
        }
        const { overridesOfModel } = deps.getSettings();
        const { providerName, modelName } = modelSelection;
        const { specialToolFormat, contextWindow, supportsSystemMessage } = getModelCapabilities(providerName, modelName, overridesOfModel);
        const runContext = precomputedRunContext ?? (await buildRunContext({ chatMode, modelSelection }));
        const systemMessage = [runContext.stableBlock, runContext.volatileBlock].filter(Boolean).join('\n\n\n');
        const aiInstructions = getGlobalAIInstructions();
        const effectiveContextWindow = getAgentEffectiveContextWindow({
            chatMode,
            providerName,
            contextWindow,
            forceAggressiveTrim,
        });
        const { messages: trimmedChatMessages, contextWasTrimmed } = trimChatMessagesForContextWindow({
            chatMessages,
            systemMessage,
            aiInstructions,
            contextWindow: effectiveContextWindow,
            forceAggressiveTrim,
        });
        const modelSelectionOptions = deps.getSettings().optionsOfModelSelection.Chat[modelSelection.providerName]?.[modelSelection.modelName];
        const isReasoningEnabled = getIsReasoningEnabledState('Chat', providerName, modelName, modelSelectionOptions, overridesOfModel);
        const reservedOutputTokenSpace = getReservedOutputTokenSpace(providerName, modelName, {
            isReasoningEnabled,
            overridesOfModel,
        });
        const compactedChatMessages = compactStaleToolResults(trimmedChatMessages);
        const llmMessages = await chatMessagesToSimpleMessages(compactedChatMessages, deps);
        appendAgentTailHintsToMessages(llmMessages, agentTailHints);
        const { messages } = prepareMessages({
            messages: llmMessages,
            systemMessage,
            aiInstructions,
            supportsSystemMessage,
            specialToolFormat,
            supportsAnthropicReasoning: providerName === 'anthropic',
            contextWindow: effectiveContextWindow,
            reservedOutputTokenSpace,
            providerName,
            forceAggressiveTrim,
        });
        return {
            messages,
            separateSystemMessage: runContext.stableBlock || undefined,
            volatileSystemMessage: runContext.volatileBlock || undefined,
            contextWasTrimmed,
        };
    };
    const prepareFIMMessage = ({ messages }) => {
        const combinedInstructions = getGlobalAIInstructions();
        const prefix = `${!combinedInstructions
            ? ''
            : `// Instructions:
// Do not output an explanation. Try to avoid outputting comments. Only output the middle code.
${combinedInstructions.split('\n').map((line) => `//${line}`).join('\n')}`}

${messages.prefix}`;
        return { prefix, suffix: messages.suffix, stopTokens: messages.stopTokens };
    };
    return { buildRunContext, prepareLLMSimpleMessages, prepareLLMChatMessages, prepareFIMMessage };
};
//# sourceMappingURL=message-converter.js.map