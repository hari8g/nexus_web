import { AttachmentProcessorService } from '@nexus/attachment-processor';
import type { ProcessedAttachment } from '@nexus/shared-types';
import type { KartonService } from './karton-service.js';
import path from 'path';
import { mkdtemp, writeFile } from 'fs/promises';
import { tmpdir } from 'os';

export class AttachmentBackendService {
  private processor = new AttachmentProcessorService();
  private cache = new Map<string, ProcessedAttachment>();

  constructor(private kartonService: KartonService) {}

  async processFile(filePath: string): Promise<ProcessedAttachment> {
    const result = await this.processor.processFile(filePath);
    this.cache.set(result.id, result);
    this.kartonService.setState(draft => {
      draft.attachments[result.id] = result;
    });
    return result;
  }

  async processBase64(base64: string, fileName: string): Promise<ProcessedAttachment> {
    const tmpDir = await mkdtemp(path.join(tmpdir(), 'nexus-attach-'));
    const tmpPath = path.join(tmpDir, fileName);
    await writeFile(tmpPath, Buffer.from(base64, 'base64'));
    return this.processFile(tmpPath);
  }

  deleteAttachment(attachmentId: string): void {
    this.cache.delete(attachmentId);
    this.kartonService.setState(draft => {
      delete draft.attachments[attachmentId];
    });
  }

  getAttachment(attachmentId: string): ProcessedAttachment | undefined {
    return this.cache.get(attachmentId);
  }
}
