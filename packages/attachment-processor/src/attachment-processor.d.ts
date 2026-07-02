import type { ProcessedAttachment } from '@nexus/shared-types';
export declare class AttachmentProcessorService {
    processFile(filePath: string): Promise<ProcessedAttachment>;
    processBase64(base64: string, fileName: string): Promise<ProcessedAttachment>;
    private processBuffer;
    private detectType;
    private extractDocx;
    private extractPdf;
    private extractPptx;
    private renderPdfThumbnail;
}
//# sourceMappingURL=attachment-processor.d.ts.map