import type { FinanceOcrSuccess, UploadFinanceScreenshotOptions } from '../../lib/finance/ocr/client';
import { FinanceOcrClientError } from '../../lib/finance/ocr/client';
export { FinanceOcrClientError };

// The UI fixture never sends screenshots to the real OCR service.
export async function warmFinanceOcr() {}
export async function uploadFinanceScreenshot(_file: File, options: UploadFinanceScreenshotOptions = {}): Promise<FinanceOcrSuccess> {
    options.onUploadProgress?.(100);
    options.onUploadComplete?.();
    const response = await fetch('/test-ocr', { method: 'POST', signal: options.signal });
    if (response.status === 409) throw new FinanceOcrClientError({ status: 409, code: 'finance_queue_active', message: 'Queue active' });
    if (!response.ok) throw new Error('Connection interrupted. Try again.');
    return response.json();
}
