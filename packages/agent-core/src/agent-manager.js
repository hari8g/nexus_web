import { AgentLoop } from './agent-loop.js';
import path from 'path';
import { ToolsService } from './tools-service.js';
import { createMessageConverter } from './message-converter.js';
import { createLlmMessageAdapter } from './llm-adapter.js';
import { DirectoryStrService } from './directory-str.js';
import { createNoopUsageMetering } from './usage-metering.js';
import { AgentDeliveryService, } from './agent-delivery.js';
import { canBootstrapPreview, inferDefaultPreviewUrl, readPackageJsonProfile, } from './preview-bootstrap.js';
export class AgentManager {
    agents = new Map();
    workspaceDeliveries = new Map();
    llmGateway;
    riafService;
    ptyManager;
    callbacks;
    settings;
    usageMetering;
    previewAdapter;
    terminalAdapter;
    onDeliveryNotify;
    constructor(opts) {
        this.llmGateway = opts.llmGateway;
        this.riafService = opts.riafService;
        this.ptyManager = opts.ptyManager;
        this.callbacks = opts.callbacks;
        this.settings = opts.settings;
        this.usageMetering = opts.usageMetering ?? createNoopUsageMetering();
        this.previewAdapter = opts.previewAdapter;
        this.terminalAdapter = opts.terminalAdapter;
        this.onDeliveryNotify = opts.onDeliveryNotify;
    }
    createAgent(opts) {
        const workspaceRoots = opts.workspaceRoots.map((p) => path.resolve(p));
        const directoryStrService = new DirectoryStrService(workspaceRoots);
        const toolsService = new ToolsService({
            ptyManager: this.ptyManager,
            riafService: this.riafService,
            workspaceRoots,
            directoryStrService,
            settings: this.settings,
            onFileChanged: this.callbacks.onFileChanged,
        });
        const messageConverter = createMessageConverter({
            getSettings: () => this.settings,
            riafService: this.riafService,
            directoryStrService,
            getWorkspaceRoots: () => workspaceRoots,
        });
        const llmAdapter = createLlmMessageAdapter(this.llmGateway, () => this.settings.settingsOfProvider);
        const runtime = {
            workspaceRoots,
            streamState: { type: 'idle' },
            idleStatus: null,
            pendingApproval: null,
            delivery: null,
        };
        const deliveryService = new AgentDeliveryService({
            getWorkspaceProfile: async () => {
                const root = workspaceRoots[0];
                if (!root)
                    return null;
                try {
                    return await this.riafService.getWorkspaceProfile(root);
                }
                catch {
                    return null;
                }
            },
            preview: this.previewAdapter,
            terminal: this.terminalAdapter,
            onNotify: this.onDeliveryNotify,
        });
        const agent = new AgentLoop({
            settings: this.settings,
            llmGateway: this.llmGateway,
            toolsService,
            messageConverter,
            llmAdapter,
            riafService: this.riafService,
            usageMetering: this.usageMetering,
            deliveryService,
            callbacks: {
                onStateChange: (thread) => {
                    const rt = this.agents.get(agent.id);
                    if (rt)
                        this._notify(agent.id, rt, thread);
                },
                onStreamStateChange: (state) => {
                    const rt = this.agents.get(agent.id);
                    if (rt) {
                        rt.streamState = state;
                        if (state.type !== 'awaiting_user') {
                            rt.pendingApproval = null;
                        }
                        this._notify(agent.id, rt, agent.currentThread);
                    }
                },
                onIdleStatusChange: (status) => {
                    const rt = this.agents.get(agent.id);
                    if (rt) {
                        rt.idleStatus = status;
                        this._notify(agent.id, rt, agent.currentThread);
                    }
                },
                onDeliveryChange: (delivery) => {
                    const rt = this.agents.get(agent.id);
                    if (!rt)
                        return;
                    rt.delivery = delivery;
                    this.callbacks.onAgentDeliveryChange?.(agent.id, delivery);
                },
                onError: () => {
                    const rt = this.agents.get(agent.id);
                    if (rt)
                        this._notify(agent.id, rt, agent.currentThread);
                },
                onApprovalRequired: async (toolName, toolId, description) => {
                    const rt = this.agents.get(agent.id);
                    if (rt) {
                        rt.pendingApproval = { toolName, toolId, description };
                        rt.streamState = { type: 'awaiting_user', approvalType: 'edits' };
                        this._notify(agent.id, rt, agent.currentThread);
                    }
                },
            },
        });
        runtime.loop = agent;
        runtime.deliveryService = deliveryService;
        this.agents.set(agent.id, runtime);
        return agent.id;
    }
    async ensurePreviewLive(agentId) {
        const rt = this.agents.get(agentId);
        if (!rt)
            return { opened: false, restartedServer: false };
        return rt.deliveryService.ensurePreviewLive(rt.loop.currentThread.id);
    }
    async resolveWorkspaceProfileForPreview(rootPath) {
        const normalized = path.resolve(rootPath);
        try {
            const fromRiaf = await this.riafService.getWorkspaceProfile(normalized);
            if (fromRiaf && canBootstrapPreview(fromRiaf)) {
                return fromRiaf;
            }
        }
        catch {
            // fall through to package.json
        }
        try {
            await this.riafService.indexWorkspace(normalized);
            const scanned = await this.riafService.getWorkspaceProfile(normalized);
            if (scanned && canBootstrapPreview(scanned)) {
                return scanned;
            }
        }
        catch {
            // fall through to package.json
        }
        return readPackageJsonProfile(normalized);
    }
    getOrCreateWorkspaceDelivery(rootPath, onChange) {
        const normalized = path.resolve(rootPath);
        const existing = this.workspaceDeliveries.get(normalized);
        if (existing) {
            if (onChange) {
                existing.setOnChange(onChange);
            }
            return existing;
        }
        const deliveryService = new AgentDeliveryService({
            getWorkspaceProfile: () => this.resolveWorkspaceProfileForPreview(normalized),
            preview: this.previewAdapter,
            terminal: this.terminalAdapter,
            onNotify: this.onDeliveryNotify,
            onChange,
        });
        this.workspaceDeliveries.set(normalized, deliveryService);
        return deliveryService;
    }
    async bootstrapWorkspacePreview(rootPath, sessionId, onChange) {
        const profile = await this.resolveWorkspaceProfileForPreview(rootPath);
        if (!profile || !canBootstrapPreview(profile)) {
            return { opened: false, profileFound: false };
        }
        const previewUrl = inferDefaultPreviewUrl(profile);
        const deliveryService = this.getOrCreateWorkspaceDelivery(rootPath, onChange);
        const result = await deliveryService.ensurePreviewLive(sessionId);
        const delivery = deliveryService.getDelivery(sessionId);
        return {
            opened: result.opened,
            previewUrl: delivery?.previewUrl ?? previewUrl,
            profileFound: true,
        };
    }
    clearDeliveryPendingDiffs(agentId) {
        const rt = this.agents.get(agentId);
        if (!rt)
            return;
        rt.deliveryService.setPendingDiffs(rt.loop.currentThread.id, 0, []);
    }
    getAgent(id) {
        return this.agents.get(id)?.loop;
    }
    deleteAgent(id) {
        const rt = this.agents.get(id);
        if (rt) {
            rt.loop.clearDelivery();
            rt.loop.cancel();
            this.agents.delete(id);
        }
    }
    updateSettings(settings) {
        this.settings = settings;
        for (const rt of this.agents.values()) {
            rt.loop.updateSettings(settings);
        }
    }
    mergeAgentWorkspaceRoots(agentId, paths) {
        const root = paths[0];
        if (!root)
            return;
        this.setAgentWorkspaceRoot(agentId, root);
    }
    setAgentWorkspaceRoot(agentId, rootPath) {
        const rt = this.agents.get(agentId);
        if (!rt)
            return;
        const normalized = path.resolve(rootPath);
        rt.workspaceRoots = [normalized];
        rt.loop.setWorkspaceRoot(normalized);
        this._notify(agentId, rt, rt.loop.currentThread);
    }
    async rewindToCheckpoint(agentId, checkpointIdx) {
        const rt = this.agents.get(agentId);
        if (!rt)
            throw new Error(`Agent ${agentId} not found`);
        await rt.loop.rewindToCheckpoint(checkpointIdx);
        this._notify(agentId, rt, rt.loop.currentThread);
    }
    async editUserMessage(agentId, messageIdx, content) {
        const rt = this.agents.get(agentId);
        if (!rt)
            throw new Error(`Agent ${agentId} not found`);
        await rt.loop.editUserMessage(messageIdx, content);
        this._notify(agentId, rt, rt.loop.currentThread);
    }
    _notify(agentId, rt, thread) {
        this.callbacks.onAgentStateChange(agentId, {
            id: agentId,
            thread,
            streamState: rt.streamState,
            idleStatus: rt.idleStatus,
            pendingApproval: rt.pendingApproval,
            workspaceRoots: rt.workspaceRoots,
            delivery: rt.delivery,
        });
    }
}
//# sourceMappingURL=agent-manager.js.map