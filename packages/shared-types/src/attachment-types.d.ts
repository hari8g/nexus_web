export type AttachmentType = 'pdf' | 'docx' | 'pptx' | 'image' | 'text' | 'unknown';
export type ProcessedAttachment = {
    id: string;
    originalName: string;
    type: AttachmentType;
    extractedText: string;
    thumbnailBase64?: string;
    sizeBytes: number;
    processedAt: number;
};
//# sourceMappingURL=attachment-types.d.ts.map