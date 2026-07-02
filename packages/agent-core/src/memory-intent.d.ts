export declare const MEMORY_SAVED_CONFIRMATION = "Saved to your NexusDesk memory. I'll keep that in mind for future sessions.";
/** Extract the fact to store from a natural-language remember request, or null. */
export declare const extractRememberIntent: (text: string) => string | null;
/** True when the message is only asking NexusDesk to remember something (no other task). */
export declare const isRememberOnlyMessage: (text: string) => boolean;
//# sourceMappingURL=memory-intent.d.ts.map