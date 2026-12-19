import type {
    FinanceCandidatePayload,
    FinanceScreenshotReviewInput,
    FinanceReceiptProcessing,
    FinanceCandidateTransaction,
    FinanceDuplicateOutcome,
    FinanceDuplicateSignal,
    FinanceOcrFieldTemplate,
    FinanceOcrPayee,
    FinanceOcrRule,
    FinanceOcrSource,
    FinanceOcrSourceTemplate,
    FinanceIntakeItem,
    FinanceSourceDetectionSignal,
    FinanceTransaction,
} from '@/lib/types';

export interface AuthenticatedUser {
    id: string;
}

export interface FinanceContext {
    sources: FinanceOcrSource[];
    sourceTemplates: FinanceOcrSourceTemplate[];
    fieldTemplates: FinanceOcrFieldTemplate[];
    rules: FinanceOcrRule[];
    payees: FinanceOcrPayee[];
}

export interface BeginIntakeResult {
    state: 'started' | 'recovered' | 'busy' | 'terminal';
    shouldProcess: boolean;
    intake: FinanceIntakeItem;
    candidate: FinanceCandidateTransaction | null;
    transaction: FinanceTransaction | null;
    attemptId: string;
    retryAfterSeconds?: number;
}

export interface DuplicateAssessment {
    outcome: FinanceDuplicateOutcome;
    matchedTransactionId: string | null;
    score: number;
    signals: FinanceDuplicateSignal[];
    explanation: string;
}

export interface FinalizeInput {
    userId: string;
    intakeId: string;
    attemptId: string;
    ocrRawText: string;
    ocrNormalizedText: string;
    ocrConfidence: number | null;
    ocrTextHash: string;
    normalizerVersion: number;
    receiptProcessing?: FinanceReceiptProcessing;
    detectedSourceId: string | null;
    sourceDetectionSignals: FinanceSourceDetectionSignal[];
    candidatePayload: FinanceCandidatePayload;
    candidateConfidence: number;
    matchedRuleId: string | null;
    duplicate: DuplicateAssessment;
}

export interface OcrSuccessData {
    intake: FinanceIntakeItem;
    candidate: FinanceCandidateTransaction;
    transaction: FinanceTransaction | null;
    auto_confirmed: boolean;
    recovered?: boolean;
}

export interface FinanceRepository {
    authenticate(accessToken: string): Promise<AuthenticatedUser | null>;
    canAccessFinance(userId: string): Promise<boolean>;
    beginDirectOcr(userId: string, attemptId: string): Promise<boolean>;
    endDirectOcr(userId: string, attemptId: string): Promise<boolean>;
    beginIntake(input: {
        userId: string;
        imageHash: string;
        originalFilename: string;
        attemptId: string;
        leaseSeconds: number;
        processingVersion: number;
    }): Promise<BeginIntakeResult>;
    loadContext(userId: string): Promise<FinanceContext>;
    getScreenshotReviewSuggestions(input: FinanceScreenshotReviewInput): Promise<unknown>;
    assessDuplicate(input: {
        userId: string;
        intakeId: string;
        ocrTextHash: string;
        direction?: 'expense' | 'income' | null;
        amount: number | null;
        merchant: string | null;
        transactionDate: string | null;
        sourceId: string | null;
        referenceNumber: string | null;
        distinctReferences?: boolean;
    }): Promise<DuplicateAssessment>;
    finalize(input: FinalizeInput): Promise<OcrSuccessData>;
    readIntakeState(userId: string, intakeId: string): Promise<
        Pick<BeginIntakeResult, 'intake' | 'candidate' | 'transaction'> | null
    >;
    fail(input: {
        userId: string;
        intakeId: string;
        attemptId: string;
        failureCode: string;
        failureStage: string;
        errorMessage: string;
    }): Promise<void>;
}
