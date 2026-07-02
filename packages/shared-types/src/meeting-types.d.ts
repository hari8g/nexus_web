export type MeetingMinutesRequest = {
    id: string;
    transcriptText: string;
    templateType: 'enterprise' | 'standup' | 'decision-log' | 'custom';
    customTemplate?: string;
};
export type ActionItem = {
    owner: string;
    action: string;
    deadline?: string;
    priority: 'high' | 'medium' | 'low';
};
export type MeetingMinutesResult = {
    id: string;
    requestId: string;
    title: string;
    date: string;
    attendees: string[];
    executiveSummary: string;
    keyDecisions: string[];
    actionItems: ActionItem[];
    nextSteps: string;
    generatedAt: number;
};
//# sourceMappingURL=meeting-types.d.ts.map