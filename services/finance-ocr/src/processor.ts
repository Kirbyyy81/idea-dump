import { processRytReceipt } from './receiptFormat.js';
import { randomUUID } from 'node:crypto';
import { hashNormalizedFinanceText, normalizeFinanceOcrText } from '@/lib/finance/ocr/normalizer';
import { applyScreenshotReviewSuggestions } from '@/lib/finance/ocr/reviewSuggestions';
import { parseFinanceText } from '@/lib/finance/ocr/parser';
import { usesDistinctFinanceReferences } from '@/lib/finance/core/ruleMatching';
import type { ServiceConfig } from './config.js';
import type { BeginIntakeResult, FinanceRepository, OcrSuccessData } from './contracts.js';
import { RepositoryError } from './repository.js';
import { safeError, ServiceError, type FailureStage } from './errors.js';
import type { ValidatedImage } from './image.js';
import type { OcrResult } from './worker.js';

export interface ProcessingDependencies {
    repository: FinanceRepository;
    recognize(image: Buffer, mode?: 'block'): Promise<OcrResult>;
    onIntakeBegan?(begin: BeginIntakeResult): Promise<void>;
}

function persistenceError(error: RepositoryError) {
    const intakeOperation = error.operation.includes('begin');
    return safeError(
        503,
        intakeOperation ? 'intake_unavailable' : 'persistence_unavailable',
        'Screenshot processing is temporarily unavailable. Please retry.',
        true,
        intakeOperation ? 'intake' : 'persistence',
        5,
    );
}

function isOwnershipConflict(error: unknown): error is RepositoryError {
    if (!(error instanceof RepositoryError) || error.operation !== 'finalize_intake') return false;
    const cause = error.cause;
    return typeof cause === 'object' && cause !== null && 'code' in cause
        && (cause.code === 'PT409' || cause.code === '40001');
}

function failureDetails(error: unknown): {
    code: string;
    stage: FailureStage;
    message: string;
} {
    if (error instanceof ServiceError) {
        return { code: error.code, stage: error.stage, message: error.message };
    }
    if (error instanceof RepositoryError) {
        return {
            code: 'persistence_unavailable',
            stage: 'persistence',
            message: 'Screenshot processing was interrupted. Please retry.',
        };
    }
    return {
        code: 'processing_failed',
        stage: 'ocr',
        message: 'Screenshot processing was interrupted. Please retry.',
    };
}

export async function processScreenshot(
    userId: string,
    image: ValidatedImage,
    config: Pick<ServiceConfig, 'intakeLeaseSeconds' | 'processingVersion' | 'busyRetryAfterSeconds' | 'rytSharedReceiptOcrEnabled'>,
    dependencies: ProcessingDependencies,
): Promise<{ data: OcrSuccessData; statusCode: number }> {
    const processingDeadline = Date.now() + Math.max(0, config.intakeLeaseSeconds - 20) * 1000;
    const attemptId = randomUUID();
    let beginState: 'started' | 'recovered' | null = null;

    let begin;
    try {
        begin = await dependencies.repository.beginIntake({
            userId,
            imageHash: image.imageHash,
            originalFilename: image.originalFilename,
            attemptId,
            leaseSeconds: config.intakeLeaseSeconds,
            processingVersion: config.processingVersion,
        });
    } catch (error) {
        if (error instanceof RepositoryError) throw persistenceError(error);
        throw error;
    }

    const intakeId = begin.intake.id;
    if (begin.state === 'started' || begin.state === 'recovered') {
        await dependencies.onIntakeBegan?.(begin);
    }
    if (begin.state === 'busy' || !begin.shouldProcess && begin.state !== 'terminal') {
        const retryAfter = begin.retryAfterSeconds ?? config.busyRetryAfterSeconds;
        throw safeError(
            503,
            'intake_busy',
            'This screenshot is already being processed. Please retry shortly.',
            true,
            'intake',
            retryAfter,
            intakeId,
        );
    }
    if (begin.state === 'terminal') {
        if (!begin.candidate) {
            throw safeError(
                409,
                'intake_has_no_review_result',
                'This screenshot has a terminal intake without a review result.',
                false,
                'intake',
                undefined,
                intakeId,
            );
        }
        return {
            statusCode: 200,
            data: {
                intake: begin.intake,
                candidate: begin.candidate,
                transaction: begin.transaction,
                auto_confirmed: Boolean(begin.transaction),
                recovered: true,
            },
        };
    }
    beginState = begin.state;

    try {
        let ocr: OcrResult;
        let context;
        try {
            [ocr, context] = await Promise.all([
                dependencies.recognize(image.buffer),
                dependencies.repository.loadContext(userId),
            ]);
        } catch (error) {
            if (error instanceof RepositoryError) throw persistenceError(error);
            throw safeError(
                503,
                'ocr_unavailable',
                'Screenshot reading was interrupted. Please retry.',
                true,
                'ocr',
                config.busyRetryAfterSeconds,
                intakeId,
            );
        }
        if (!ocr.rawText.trim()) {
            throw safeError(
                422,
                'no_readable_text',
                'No readable text was found in the screenshot.',
                false,
                'ocr',
                undefined,
                intakeId,
            );
        }
        const receipt = config.rytSharedReceiptOcrEnabled && begin.intake.receipt_format_eligible === true
            ? await processRytReceipt(image, ocr, context, dependencies.recognize, processingDeadline)
            : null;
        const normalized = normalizeFinanceOcrText(receipt?.text ?? ocr.rawText);
        if (!normalized.text) {
            throw safeError(
                422,
                'no_readable_text',
                'No readable text remained after normalization.',
                false,
                'ocr',
                undefined,
                intakeId,
            );
        }

        const ocrTextHash = hashNormalizedFinanceText(normalized.text);
        const parsed = parseFinanceText(
            normalized.text,
            context.rules,
            context.sources,
            image.originalFilename,
            context.payees,
            context.sourceTemplates,
            context.fieldTemplates,
            receipt?.processing,
        );
        await applyScreenshotReviewSuggestions(parsed, userId, normalized.text,
            input => dependencies.repository.getScreenshotReviewSuggestions(input));
        const duplicate = await dependencies.repository.assessDuplicate({
            userId,
            intakeId,
            ocrTextHash,
            amount: parsed.payload.amount,
            direction: parsed.payload.direction,
            merchant: parsed.payload.merchant,
            transactionDate: parsed.payload.transaction_date,
            sourceId: parsed.payload.source_id,
            referenceNumber: parsed.payload.reference_number,
            distinctReferences: usesDistinctFinanceReferences(
                context.rules.find(rule => rule.id === parsed.matchedRuleId), parsed.payload,
            ),
        });
        parsed.payload.duplicate_transaction_id = duplicate.matchedTransactionId;

        const result = await dependencies.repository.finalize({
            userId,
            intakeId,
            attemptId: begin.attemptId,
            ocrRawText: ocr.rawText,
            ocrNormalizedText: normalized.text,
            ocrConfidence: ocr.confidence,
            ocrTextHash,
            normalizerVersion: normalized.version,
            ...(receipt ? { receiptProcessing: receipt.processing } : {}),
            detectedSourceId: parsed.payload.source_id,
            sourceDetectionSignals: parsed.sourceDetectionSignals,
            candidatePayload: parsed.payload,
            candidateConfidence: parsed.confidence,
            matchedRuleId: parsed.matchedRuleId,
            duplicate,
        });
        return {
            statusCode: beginState === 'recovered' || result.recovered ? 200 : 201,
            data: {
                ...result,
                ...(beginState === 'recovered' ? { recovered: true } : {}),
            },
        };
    } catch (error) {
        if (isOwnershipConflict(error)) {
            let current;
            try {
                current = await dependencies.repository.readIntakeState(userId, intakeId);
            } catch (readError) {
                if (readError instanceof RepositoryError) throw persistenceError(readError);
                throw readError;
            }
            if (current?.candidate) {
                return {
                    statusCode: 200,
                    data: {
                        ...current,
                        candidate: current.candidate,
                        auto_confirmed: Boolean(current.transaction),
                        recovered: true,
                    },
                };
            }
            if (current?.intake.status === 'processing') {
                throw safeError(
                    503, 'intake_busy',
                    'This screenshot is already being processed. Please retry shortly.',
                    true, 'intake', config.busyRetryAfterSeconds, intakeId,
                );
            }
            throw safeError(
                409, 'intake_ownership_changed',
                'This screenshot changed while it was being processed. Upload it again to retry.',
                false, 'intake', undefined, intakeId,
            );
        }
        const details = failureDetails(error);
        try {
            await dependencies.repository.fail({
                userId,
                intakeId,
                attemptId: begin.attemptId,
                failureCode: details.code,
                failureStage: details.stage,
                errorMessage: details.message,
            });
        } catch {
            // The attempt may have lost its fence or already finalized. A retry
            // recovers the authoritative intake rather than trusting this request.
        }
        if (error instanceof RepositoryError) throw persistenceError(error);
        throw error;
    }
}
