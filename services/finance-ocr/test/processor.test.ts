import { describe, expect, it, vi } from 'vitest';
import type { FinanceRepository } from '../src/contracts.js';
import type { ValidatedImage } from '../src/image.js';
import { processScreenshot } from '../src/processor.js';
import { RepositoryError } from '../src/repository.js';

const config = {
    intakeLeaseSeconds: 300,
    processingVersion: 2,
    busyRetryAfterSeconds: 5,
};

const image: ValidatedImage = {
    buffer: Buffer.from('image'),
    originalFilename: 'Screenshot_Ryt_Bank.png',
    mimeType: 'image/png',
    width: 10,
    height: 10,
    imageHash: 'a'.repeat(64),
};

function repository(overrides: Partial<FinanceRepository> = {}) {
    return {
        authenticate: vi.fn(),
        canAccessFinance: vi.fn(),
        beginIntake: vi.fn(),
        loadContext: vi.fn().mockResolvedValue({
            sources: [],
            sourceTemplates: [],
            fieldTemplates: [],
            rules: [],
            payees: [],
        }),
        getScreenshotReviewSuggestions: vi.fn().mockResolvedValue(null),
        assessDuplicate: vi.fn().mockResolvedValue({
            outcome: 'none',
            matchedTransactionId: null,
            score: 0,
            signals: [],
            explanation: 'No deterministic duplicate signals matched.',
        }),
        finalize: vi.fn(),
        readIntakeState: vi.fn(),
        fail: vi.fn().mockResolvedValue(undefined),
        ...overrides,
    } as unknown as FinanceRepository;
}

describe('fenced screenshot processing', () => {
    it('recovers an existing confirmed result without running OCR again', async () => {
        const repo = repository({
            beginIntake: vi.fn().mockResolvedValue({
                state: 'terminal',
                shouldProcess: false,
                intake: { id: 'intake-1' },
                candidate: { id: 'candidate-1' },
                transaction: { id: 'transaction-1' },
                attemptId: 'attempt-new',
            }),
        });
        const recognize = vi.fn();

        const result = await processScreenshot('user-1', image, config, { repository: repo, recognize });

        expect(result.statusCode).toBe(200);
        expect(result.data).toMatchObject({
            auto_confirmed: true,
            recovered: true,
            transaction: { id: 'transaction-1' },
        });
        expect(recognize).not.toHaveBeenCalled();
        expect(repo.finalize).not.toHaveBeenCalled();
    });

    it('finalizes a new review candidate with the lease attempt token', async () => {
        const repo = repository({
            beginIntake: vi.fn().mockResolvedValue({
                state: 'started',
                shouldProcess: true,
                intake: { id: 'intake-1' },
                candidate: null,
                transaction: null,
                attemptId: 'attempt-1',
            }),
            finalize: vi.fn().mockResolvedValue({
                intake: { id: 'intake-1', status: 'review' },
                candidate: { id: 'candidate-1', status: 'pending' },
                transaction: null,
                auto_confirmed: false,
            }),
        });

        const result = await processScreenshot('user-1', image, config, {
            repository: repo,
            recognize: vi.fn().mockResolvedValue({
                rawText: 'Paid RM 12.50\n15/07/2026\nCoffee Shop',
                confidence: 91,
            }),
        });

        expect(result.statusCode).toBe(201);
        expect(result.data).toMatchObject({
            auto_confirmed: false,
            candidate: { id: 'candidate-1', status: 'pending' },
        });
        expect(repo.finalize).toHaveBeenCalledWith(expect.objectContaining({
            userId: 'user-1',
            intakeId: 'intake-1',
            attemptId: 'attempt-1',
        }));
    });

    it('passes active source-template matches through parsing and durable source evidence', async () => {
        const sourceId = '11111111-1111-4111-8111-111111111111';
        const templateId = '33333333-3333-4333-8333-333333333333';
        const fieldTemplateId = '44444444-4444-4444-8444-444444444444';
        const repo = repository({
            beginIntake: vi.fn().mockResolvedValue({
                state: 'started',
                shouldProcess: true,
                intake: { id: 'intake-1' },
                candidate: null,
                transaction: null,
                attemptId: 'attempt-1',
            }),
            loadContext: vi.fn().mockResolvedValue({
                sources: [{
                    id: sourceId,
                    name: 'Synthetic Wallet',
                    filename_aliases: [],
                    ocr_aliases: [],
                    is_archived: false,
                }],
                sourceTemplates: [{
                    id: templateId,
                    user_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
                    target_source_id: sourceId,
                    scope_source_id: null,
                    field_name: 'source_id',
                    template_type: 'source_phrase',
                    configuration: { type: 'source_phrase', phrase: 'wallet transfer complete', location: 'header' },
                    algorithm_version: 1,
                    template_version: 1,
                    status: 'active',
                    evidence_count: 5,
                    contradiction_count: 0,
                    evaluation_count: 5,
                    precision: 1,
                    coverage: 0.8,
                    predecessor_template_id: null,
                    status_reason: null,
                    created_at: '2026-01-01T00:00:00Z',
                    evaluated_at: '2026-01-02T00:00:00Z',
                    activated_at: '2026-01-03T00:00:00Z',
                    disabled_at: null,
                    updated_at: '2026-01-03T00:00:00Z',
                }],
                fieldTemplates: [{
                    id: fieldTemplateId,
                    user_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
                    target_source_id: null,
                    scope_source_id: sourceId,
                    field_name: 'reference_number',
                    template_type: 'same_line_label',
                    configuration: { type: 'same_line_label', label: 'Reference' },
                    algorithm_version: 1,
                    template_version: 1,
                    status: 'active',
                    evidence_count: 5,
                    contradiction_count: 0,
                    evaluation_count: 5,
                    precision: 1,
                    coverage: 0.8,
                    predecessor_template_id: null,
                    status_reason: null,
                    created_at: '2026-01-01T00:00:00Z',
                    evaluated_at: '2026-01-02T00:00:00Z',
                    activated_at: '2026-01-03T00:00:00Z',
                    disabled_at: null,
                    updated_at: '2026-01-03T00:00:00Z',
                }],
                rules: [],
                payees: [],
            }),
            finalize: vi.fn().mockResolvedValue({
                intake: { id: 'intake-1', status: 'review' },
                candidate: { id: 'candidate-1', status: 'pending' },
                transaction: null,
                auto_confirmed: false,
            }),
        });

        await processScreenshot('user-1', { ...image, originalFilename: 'Screenshot.png' }, config, {
            repository: repo,
            recognize: vi.fn().mockResolvedValue({
                rawText: 'Wallet Transfer Complete\nPaid RM 12.50\n15/07/2026\nReference: syn-12345',
                confidence: 91,
            }),
        });

        expect(repo.finalize).toHaveBeenCalledWith(expect.objectContaining({
            detectedSourceId: sourceId,
            sourceDetectionSignals: expect.arrayContaining([
                expect.objectContaining({
                    kind: 'learned_source_active',
                    template_id: templateId,
                }),
            ]),
            candidatePayload: expect.objectContaining({
                reference_number: 'SYN-12345',
                matched_parser_template_ids: [fieldTemplateId],
                parser_template_evaluations: [expect.objectContaining({
                    template_id: fieldTemplateId,
                    outcome: 'applied',
                })],
            }),
        }));
    });

    it('records a safe failed state when OCR is interrupted', async () => {
        const repo = repository({
            beginIntake: vi.fn().mockResolvedValue({
                state: 'started',
                shouldProcess: true,
                intake: { id: 'intake-1' },
                candidate: null,
                transaction: null,
                attemptId: 'attempt-1',
            }),
        });

        await expect(processScreenshot('user-1', image, config, {
            repository: repo,
            recognize: vi.fn().mockRejectedValue(new Error('worker crashed')),
        })).rejects.toMatchObject({ code: 'ocr_unavailable', statusCode: 503 });

        expect(repo.fail).toHaveBeenCalledWith({
            userId: 'user-1',
            intakeId: 'intake-1',
            attemptId: 'attempt-1',
            failureCode: 'ocr_unavailable',
            failureStage: 'ocr',
            errorMessage: 'Screenshot reading was interrupted. Please retry.',
        });
    });
});

describe('obsolete screenshot attempt recovery', () => {
    function conflictedRepository(code = 'PT409') {
        return repository({
            beginIntake: vi.fn().mockResolvedValue({
                state: 'started', shouldProcess: true, intake: { id: 'intake-1' },
                candidate: null, transaction: null, attemptId: 'obsolete-attempt',
            }),
            finalize: vi.fn().mockRejectedValue(new RepositoryError('finalize_intake', { code })),
        });
    }

    const recognize = () => vi.fn().mockResolvedValue({ rawText: 'Paid RM 12.50\n15/07/2026', confidence: 91 });

    it.each(['PT409', '40001'])('recovers the authoritative result after %s without another write', async (code) => {
        const repo = conflictedRepository(code);
        const ocr = recognize();
        vi.mocked(repo.readIntakeState).mockResolvedValue({
            intake: { id: 'intake-1', status: 'completed' },
            candidate: { id: 'candidate-current' }, transaction: { id: 'transaction-current' },
        } as Awaited<ReturnType<FinanceRepository['readIntakeState']>>);

        const result = await processScreenshot('user-1', image, config, { repository: repo, recognize: ocr });

        expect(result).toMatchObject({ statusCode: 200, data: { recovered: true, auto_confirmed: true, candidate: { id: 'candidate-current' } } });
        expect(repo.readIntakeState).toHaveBeenCalledExactlyOnceWith('user-1', 'intake-1');
        expect(repo.finalize).toHaveBeenCalledTimes(1);
        expect(ocr).toHaveBeenCalledTimes(1);
        expect(repo.fail).not.toHaveBeenCalled();
    });

    it('leaves an active replacement attempt for later recovery', async () => {
        const repo = conflictedRepository();
        vi.mocked(repo.readIntakeState).mockResolvedValue({
            intake: { id: 'intake-1', status: 'processing' }, candidate: null, transaction: null,
        } as Awaited<ReturnType<FinanceRepository['readIntakeState']>>);
        await expect(processScreenshot('user-1', image, config, { repository: repo, recognize: recognize() }))
            .rejects.toMatchObject({ statusCode: 503, code: 'intake_busy', retryable: true, retryAfterSeconds: 5 });
        expect(repo.finalize).toHaveBeenCalledTimes(1);
        expect(repo.fail).not.toHaveBeenCalled();
    });

    it.each(['failed', 'rejected', null])('stops after a conflict on a %s intake', async (status) => {
        const repo = conflictedRepository();
        vi.mocked(repo.readIntakeState).mockResolvedValue(status ? {
            intake: { id: 'intake-1', status }, candidate: null, transaction: null,
        } as Awaited<ReturnType<FinanceRepository['readIntakeState']>> : null);
        await expect(processScreenshot('user-1', image, config, { repository: repo, recognize: recognize() }))
            .rejects.toMatchObject({ statusCode: 409, code: 'intake_ownership_changed', retryable: false });
        expect(repo.fail).not.toHaveBeenCalled();
    });

    it('preserves the replacement attempt when the recovery read fails', async () => {
        const repo = conflictedRepository();
        vi.mocked(repo.readIntakeState).mockRejectedValue(new RepositoryError('read_intake_state'));
        await expect(processScreenshot('user-1', image, config, { repository: repo, recognize: recognize() }))
            .rejects.toMatchObject({ statusCode: 503, code: 'persistence_unavailable' });
        expect(repo.fail).not.toHaveBeenCalled();
    });

    it('handles unrelated persistence errors through the normal fenced failure path', async () => {
        const repo = conflictedRepository('23503');
        await expect(processScreenshot('user-1', image, config, { repository: repo, recognize: recognize() }))
            .rejects.toMatchObject({ statusCode: 503, code: 'persistence_unavailable' });
        expect(repo.readIntakeState).not.toHaveBeenCalled();
        expect(repo.fail).toHaveBeenCalledTimes(1);
    });
});

describe('new-intake receipt format rollout', () => {
    it.each([false, true])('preserves baseline processing for historical uploads with flag %s', async (enabled) => {
        const repo = repository({
            beginIntake: vi.fn().mockResolvedValue({ state: 'recovered', shouldProcess: true, intake: { id: 'old', receipt_format_eligible: false }, attemptId: 'attempt' }),
            finalize: vi.fn().mockResolvedValue({ intake: { id: 'old' }, candidate: { id: 'candidate' }, transaction: null, auto_confirmed: false }),
        });
        const recognize = vi.fn().mockResolvedValue({ rawText: 'Paid RM 17.25\n9 Sep 2026', confidence: 90 });
        await processScreenshot('user-1', image, { ...config, rytSharedReceiptOcrEnabled: enabled }, { repository: repo, recognize });
        expect(recognize).toHaveBeenCalledTimes(1);
        expect(vi.mocked(repo.finalize).mock.calls[0][0].receiptProcessing).toBeUndefined();
    });

    it('persists reconstructed text and bounded metadata while retaining original full-image OCR', async () => {
        const { sharedImage, receiptContext, baselineText, regionTexts } = await import('./fixtures/rytShared.js');
        const repo = repository({
            beginIntake: vi.fn().mockResolvedValue({ state: 'started', shouldProcess: true, intake: { id: 'new', receipt_format_eligible: true }, attemptId: 'attempt' }),
            loadContext: vi.fn().mockResolvedValue(receiptContext),
            finalize: vi.fn().mockResolvedValue({ intake: { id: 'new' }, candidate: { id: 'candidate' }, transaction: null, auto_confirmed: false }),
        });
        let index = 0;
        const texts = [baselineText, ...regionTexts];
        const recognize = vi.fn(async () => ({ rawText: texts[index++], confidence: 85 }));
        await processScreenshot('user-1', await sharedImage(), { ...config, rytSharedReceiptOcrEnabled: true }, { repository: repo, recognize });
        const input = vi.mocked(repo.finalize).mock.calls[0][0];
        expect(input.ocrRawText).toBe(baselineText);
        expect(input.ocrNormalizedText).toContain('RM 17.25');
        expect(input.ocrNormalizedText).not.toContain('paid daily');
        expect(input.receiptProcessing).toEqual({ format: 'ryt_shared_v1', detector_version: 1, failed_regions: [], conflicts: [] });
        expect(input.candidatePayload).toMatchObject({ amount: 17.25, payee_name: 'SYNTHETIC CORNER SHOP', direction: null, receipt_processing: input.receiptProcessing });
    });
});

it('uses source-specific review suggestions before assessing duplicates without changing the OCR baseline', async () => {
    const rawText = '< Bonus Details\n+m15.00\nBonus Reason\nSample Voucher\nRewarded By\nSample Wallet';
    const repo = repository({
        beginIntake: vi.fn().mockResolvedValue({ state: 'started', shouldProcess: true, intake: { id: 'intake' }, attemptId: 'attempt' }),
        loadContext: vi.fn().mockResolvedValue({
            sources: [{ id: 'wallet', name: 'Sample Wallet', is_archived: false }], rules: [], payees: [],
            sourceTemplates: [], fieldTemplates: [],
        }),
        getScreenshotReviewSuggestions: vi.fn().mockResolvedValue({ merchant: 'Sample Voucher', direction: 'income' }),
        finalize: vi.fn().mockResolvedValue({ intake: { id: 'intake' }, candidate: { id: 'candidate' }, auto_confirmed: false }),
    });
    await processScreenshot('owner', { ...image, originalFilename: 'receipt.png' }, config, {
        repository: repo, recognize: vi.fn().mockResolvedValue({ rawText, confidence: 91 }),
    });
    expect(repo.getScreenshotReviewSuggestions).toHaveBeenCalledWith({
        p_user_id: 'owner', p_source_id: 'wallet', p_text: rawText, p_format: 'unknown', p_merchant: '< Bonus Details', p_direction: null,
    });
    expect(repo.assessDuplicate).toHaveBeenCalledWith(expect.objectContaining({
        sourceId: 'wallet', merchant: 'Sample Voucher', direction: 'income',
    }));
    expect(vi.mocked(repo.finalize).mock.calls[0][0].candidatePayload).toMatchObject({
        source_id: 'wallet', merchant: 'Sample Voucher', direction: 'income', screenshot_suggestions: ['merchant', 'direction'],
        parser_template_baseline: { merchant: '< Bonus Details', direction: null },
    });
});
