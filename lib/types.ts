// Database types matching Supabase schema

export interface DocumentationPage {
    id: string;
    title: string;
    type: string | null;
    version: string | null;
    lastEditedTime: string;
    projectId: string | null;
    projectName: string | null;
    notionUrl: string;
}

export interface DocumentationRichText {
    text: string;
    href: string | null;
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strikethrough: boolean;
    code: boolean;
}

export interface DocumentationBlock {
    id: string;
    type: string;
    hasChildren: boolean;
    richText: DocumentationRichText[];
    language?: string;
    checked?: boolean;
    icon?: string;
    url?: string;
    isAsset?: boolean;
    title?: string;
    tableWidth?: number;
    tableHeader?: boolean;
    cells?: DocumentationRichText[][];
}

export interface DocumentationTreeBlock extends DocumentationBlock {
    children: DocumentationTreeBlock[];
}

export interface DocumentationBranchState {
    status: 'idle' | 'loading' | 'error';
    complete: boolean;
    hasLoaded: boolean;
    error: string | null;
}

export interface DocumentationContentSnapshot {
    outlineComplete: boolean;
    outlineFailures: number;
    blocks: DocumentationTreeBlock[];
    branches: Record<string, DocumentationBranchState>;
    count: number;
    complete: boolean;
    failures: number;
}

export interface DocumentationBlockPage {
    blocks: DocumentationBlock[];
    nextCursor: string | null;
}

export type Status = 'ideation' | 'development' | 'deployed' | 'archived';

export type Priority = 'low' | 'medium' | 'high';

export type ProjectType = 'hackathon' | 'personal' | 'academic';

export interface ProjectTimeline {
    project_type: ProjectType;
    hackathon_name: string | null;
    start_date: string;
    end_date: string | null;
}

export interface Project {
    project_type: ProjectType | null;
    hackathon_name: string | null;
    start_date: string | null;
    end_date: string | null;
    id: string;
    user_id: string;
    title: string;
    description: string | null;
    prd_content: string | null;
    github_url: string | null;
    deploy_url?: string | null;
    priority: Priority;
    completed: boolean;
    archived: boolean;
    created_at: string;
    updated_at: string;
}

export interface Note {
    id: string;
    project_id: string;
    content: string;
    created_at: string;
}

export interface ApiKey {
    id: string;
    user_id: string;
    key_hash: string;
    name: string;
    created_at: string;
    last_used_at: string | null;
    revoked_at: string | null;
}

// Status inference logic from PRD
export function inferStatus(project: Project): Status {
    if (project.archived) return 'archived';
    if (project.deploy_url) return 'deployed';
    if (project.github_url) return 'development';
    return 'ideation';
}

// Status display configuration - using icon names instead of emojis
export const statusConfig: Record<Status, { label: string; color: string; icon: string }> = {
    ideation: { label: 'Ideation', color: 'var(--status-idea)', icon: 'Lightbulb' },
    development: { label: 'Development', color: 'var(--status-dev)', icon: 'Code' },
    deployed: { label: 'Deployed', color: 'var(--status-deployed)', icon: 'Rocket' },
    archived: { label: 'Archived', color: 'var(--status-archived)', icon: 'Archive' },
};

export const priorityConfig: Record<Priority, { label: string; color: string; textClass: string; indicatorClass: string }> = {
    low: { label: 'Low', color: 'var(--border-strong)', textClass: 'text-text-primary', indicatorClass: 'bg-border-strong' },
    medium: { label: 'Medium', color: 'var(--warning)', textClass: 'text-warning', indicatorClass: 'bg-warning' },
    high: { label: 'High', color: 'var(--error)', textClass: 'text-error', indicatorClass: 'bg-error' },
};

// Form types
export interface CreateProjectInput extends ProjectTimeline {
    title: string;
    description?: string;
    prd_content?: string;
    github_url?: string;
    deploy_url?: string;
    priority?: Priority;
}

export interface UpdateProjectInput extends Partial<CreateProjectInput> {
    completed?: boolean;
    archived?: boolean;
}

export interface CreateNoteInput {
    project_id: string;
    content: string;
}

// API response types
export interface ApiResponse<T> {
    data: T | null;
    error: string | null;
}

// Ingest API types
export interface IngestPayload {
    title: string;
    description?: string;
    prd_content?: string;
}

// Daily Log types
export type LogSource = 'agent' | 'human';

export interface DailyLogContent {
    date: string;
    day?: string;
    operation_task?: string;
    tools_used?: string;
    lesson_learned?: string;
}

export interface DailyLogEntry {
    id: string;
    user_id: string | null;
    source: LogSource;
    content: DailyLogContent;
    effective_date: string;
    created_at: string;
    updated_at: string;
}

export interface CreateDailyLogInput {
    content: DailyLogContent;
    effective_date?: string;
}

export interface UpdateDailyLogInput {
    content: DailyLogContent;
}

export type TicketStatus = 'todo' | 'in_progress' | 'to_review' | 'done' | 'closed';
export type TicketSource = 'self' | 'user_tester';

export interface Ticket {
    id: string;
    project_id: string;
    user_id: string;
    title: string;
    description: string | null;
    notes: string | null;
    status: TicketStatus;
    priority: Priority;
    source: TicketSource;
    tags: string[];
    created_at: string;
    updated_at: string;
}

export interface CreateTicketInput {
    project_id: string;
    title: string;
    description?: string;
    notes?: string;
    status?: TicketStatus;
    priority?: Priority;
    source?: TicketSource;
    tags?: string[];
}

export interface UpdateTicketInput {
    title?: string;
    description?: string;
    notes?: string;
    status?: TicketStatus;
    priority?: Priority;
    source?: TicketSource;
    tags?: string[];
}

export const ticketStatusConfig: Record<TicketStatus, { label: string; color: string }> = {
    todo: { label: 'To Do', color: 'var(--text-muted)' },
    in_progress: { label: 'In Progress', color: 'var(--accent-blue)' },
    to_review: { label: 'To Review', color: 'var(--accent-apricot)' },
    done: { label: 'Done', color: 'var(--accent-sage)' },
    closed: { label: 'Closed', color: 'var(--status-archived)' },
};

export const ticketSourceConfig: Record<TicketSource, { label: string }> = {
    self: { label: 'Self' },
    user_tester: { label: 'User/Tester' },
};

export type FilmProductType = 'ROLL' | 'DISPOSABLE';

export type FilmRollStatus =
    | 'UNUSED'
    | 'SHOOTING'
    | 'FINISHED'
    | 'PROCESSING'
    | 'PROCESSED';

export type FilmFormat = '35mm' | '120' | 'Large Format';

export type FilmType = 'NEGATIVE' | 'REVERSAL' | 'BW_NEGATIVE';

export type FilmProcessType = 'C41' | 'E6' | 'BW' | 'ECN2';

export interface FilmCamera {
    id: string;
    user_id: string;
    name: string;
    brand: string | null;
    model: string | null;
    purchase_date: string | null;
    notes: string | null;
    created_at: string;
    updated_at: string;
}

export interface FilmMaintenanceRecord {
    id: string;
    user_id: string;
    camera_id: string;
    service_date: string | null;
    service_type: string | null;
    provider_name: string | null;
    maintenance_cost: number;
    notes: string | null;
    created_at: string;
    updated_at: string;
}

export interface FilmPhoto {
    id: string;
    user_id: string;
    film_roll_id: string;
    drive_file_id: string;
    name: string;
    mime_type: string;
    web_view_link: string | null;
    thumbnail_link: string | null;
    width: number | null;
    height: number | null;
    is_favorite: boolean;
    synced_at: string;
    created_at: string;
    updated_at: string;
}

export interface FilmRoll {
    product_type: FilmProductType;
    exposures: number | null;
    has_flash: boolean | null;
    purchase_date: string | null;
    id: string;
    user_id: string;
    camera_id: string | null;
    film_name: string;
    brand: string;
    format: FilmFormat;
    film_type: FilmType;
    process_type: FilmProcessType | null;
    iso: number;
    status: FilmRollStatus;
    purchase_price: number;
    lab_name: string | null;
    processing_cost: number;
    scanning_cost: number;
    shipping_cost: number;
    processing_date: string | null;
    location_name: string | null;
    frames_taken: number;
    successful_photos: number;
    notes: string | null;
    drive_folder_id: string | null;
    cover_photo_id: string | null;
    cover_image_url: string | null;
    cover_image_path: string | null;
    created_at: string;
    updated_at: string;
    camera?: FilmCamera | null;
    cover_photo?: FilmPhoto | null;
    photos?: FilmPhoto[];
}

// Browser responses deliberately exclude ownership and provider storage metadata.
export type FilmCameraView = Pick<FilmCamera, 'id' | 'name' | 'brand' | 'model' | 'purchase_date' | 'notes'>;
export type FilmMaintenanceView = Pick<FilmMaintenanceRecord,
    'id' | 'camera_id' | 'service_date' | 'service_type' | 'provider_name' | 'maintenance_cost' | 'notes'>;
export type FilmPhotoView = Pick<FilmPhoto,
    'id' | 'name' | 'mime_type' | 'web_view_link' | 'width' | 'height' | 'is_favorite'>;
export type FilmRollView = Omit<FilmRoll,
    'user_id' | 'created_at' | 'updated_at' | 'cover_image_path' | 'camera' | 'cover_photo' | 'photos'> & {
    photos?: FilmPhotoView[];
};
export type FilmRollSummary = Pick<FilmRollView,
    'product_type' | 'exposures' | 'has_flash' | 'id' | 'camera_id' | 'film_name' | 'brand' | 'format' | 'film_type' | 'process_type' | 'iso' |
    'status' | 'purchase_price' | 'location_name' | 'frames_taken' | 'notes' | 'cover_photo_id' | 'cover_image_url'> & {
    camera: Pick<FilmCameraView, 'name'> | null;
};

export interface CreateFilmCameraInput {
    name: string;
    brand?: string;
    model?: string;
    purchase_date?: string;
    notes?: string;
}

export interface UpdateFilmCameraInput extends Partial<CreateFilmCameraInput> {
    id: string;
}

export interface CreateFilmRollInput {
    product_type?: FilmProductType;
    exposures?: number | null;
    has_flash?: boolean | null;
    purchase_date?: string | null;
    film_name: string;
    brand: string;
    format: FilmFormat;
    film_type?: FilmType;
    process_type?: FilmProcessType | null;
    iso: number;
    camera_id?: string | null;
    purchase_price?: number;
    lab_name?: string;
    processing_cost?: number;
    scanning_cost?: number;
    shipping_cost?: number;
    processing_date?: string;
    location_name?: string;
    frames_taken?: number;
    successful_photos?: number;
    notes?: string;
    drive_folder_id?: string | null;
    cover_photo_id?: string | null;
}

export type UpdateFilmRollInput =
    | (Partial<Omit<CreateFilmRollInput, 'product_type'>> & { id: string; status?: never })
    | { id: string; status: FilmRollStatus };

export interface CreateFilmMaintenanceInput {
    camera_id: string;
    service_date?: string;
    service_type?: string;
    provider_name?: string;
    maintenance_cost?: number;
    notes?: string;
}

export interface UpdateFilmMaintenanceInput extends Partial<CreateFilmMaintenanceInput> {
    id: string;
}

export interface UpdateFilmPhotoInput {
    id: string;
    film_roll_id?: string;
    is_favorite?: boolean;
    set_as_cover?: boolean;
}

export interface FilmDashboardSummary {
    total_pictures_taken: number;
    total_money_spent: number;
    total_rolls: number;
    favorite_photos: number;
    successful_photos: number;
    status_breakdown: Array<{
        status: FilmRollStatus;
        label: string;
        count: number;
        percentage: number;
    }>;
    cost_breakdown: Array<{
        key: 'film' | 'processing' | 'scanning' | 'shipping' | 'maintenance';
        label: string;
        amount: number;
    }>;
    format_breakdown: Array<{
        format: FilmFormat;
        label: string;
        count: number;
        percentage: number;
    }>;
    camera_usage: Array<{
        label: string;
        roll_count: number;
    }>;
    activity_trend: Array<{
        month: string;
        label: string;
        roll_count: number;
        frames_taken: number;
        spend: number;
    }>;
}

export const filmRollStatusConfig: Record<FilmRollStatus, { label: string; colorClass: string }> = {
    UNUSED: { label: 'Unused', colorClass: 'bg-bg-hover text-text-secondary border-border-default' },
    SHOOTING: { label: 'Shooting', colorClass: 'bg-accent-apricot/20 text-text-primary border-accent-apricot' },
    FINISHED: { label: 'Finished', colorClass: 'bg-pastel-pink-soft text-text-primary' },
    PROCESSING: { label: 'Processing', colorClass: 'bg-accent-rose/10 text-accent-rose border-accent-rose/40' },
    PROCESSED: { label: 'Processed', colorClass: 'bg-accent-sage/20 text-text-primary border-accent-sage' },
};

export const filmFormats: FilmFormat[] = ['35mm', '120', 'Large Format'];

export const filmTypeConfig: Record<FilmType, { label: string }> = {
    NEGATIVE: { label: 'Film negative' },
    REVERSAL: { label: 'Reversal film' },
    BW_NEGATIVE: { label: 'B&W negative' },
};

export const filmProcessTypeConfig: Record<FilmProcessType, { label: string }> = {
    C41: { label: 'C-41' },
    E6: { label: 'E-6' },
    BW: { label: 'B&W' },
    ECN2: { label: 'ECN-2' },
};

export const filmTypes: FilmType[] = ['NEGATIVE', 'REVERSAL', 'BW_NEGATIVE'];

export const filmProcessTypes: FilmProcessType[] = ['C41', 'E6', 'BW', 'ECN2'];

export type FinanceTransactionDirection = 'expense' | 'income';
export interface FinanceInternalTransfer {
    id: string;
    created_at: string;
    outgoing_transaction_id: string;
    incoming_transaction_id: string;
    outgoing_source: FinanceReferenceOption;
    incoming_source: FinanceReferenceOption;
}

export interface FinanceTransferMetadata {
    transfer_id?: string | null;
    transfer?: FinanceInternalTransfer | null;
}

export interface FinanceTransferEntry {
    kind: 'transaction' | 'candidate';
    id: string;
    version: string;
    transaction_id: string | null;
    transfer_id: string | null;
    source_id: string;
    source_name?: string;
    direction: FinanceTransactionDirection;
    amount: number;
    currency: FinanceCurrency;
    transaction_date: string;
    party_name: string | null;
    party_kind: 'payee' | 'merchant';
}

export interface FinanceTransferOptions {
    entry: FinanceTransferEntry;
    options: FinanceTransferEntry[];
}

export interface FinanceInternalTransferRule {
    id: string;
    updated_at: string;
    outgoing_source_name: string;
    incoming_source_name: string;
    outgoing_party_name: string;
    incoming_party_name: string;
    is_active: boolean;
}

export type FinanceEntryMode = 'manual' | 'screenshot';
export type FinanceTransactionSource = 'manual' | 'screenshot' | 'notification';
export type FinanceTransactionStatus = 'confirmed' | 'review' | 'duplicate' | 'rejected';
export type FinanceCurrency = 'MYR';
export type FinanceDuplicateOutcome = 'none' | 'possible' | 'strong';
export type FinanceDuplicateSignal =
    | 'image_hash'
    | 'ocr_text_hash'
    | 'reference_number'
    | 'amount'
    | 'transaction_date'
    | 'source'
    | 'merchant';

export interface FinanceReferenceOption {
    id: string;
    name: string;
}

export interface FinanceTagFilter {
    tagIds?: string[];
    tagMode?: 'include' | 'exclude';
}

export interface FinanceTag extends FinanceReferenceOption {
    is_archived: boolean;
}

export interface FinanceReferenceData {
    tags?: FinanceTag[];
    sources: FinanceReferenceOption[];
    categories: FinanceReferenceOption[];
}

export interface FinanceSourceDetail extends FinanceReferenceOption {
    balance_tracking_start_date: string | null;
    filename_aliases: string[];
    ocr_aliases: string[];
    is_archived: boolean;
}

export interface FinanceCategoryDetail extends FinanceReferenceOption {
    is_archived: boolean;
}

export interface FinanceSource {
    id: string;
    user_id: string;
    name: string;
    filename_aliases: string[];
    ocr_aliases: string[];
    is_archived: boolean;
    created_at: string;
    updated_at: string;
}

export interface FinanceCategory {
    id: string;
    user_id: string;
    name: string;
    is_archived: boolean;
    created_at: string;
    updated_at: string;
}

export interface FinancePayee {
    id: string;
    user_id: string;
    name: string;
    normalized_name: string;
    is_archived: boolean;
    created_at: string;
    updated_at: string;
}

export interface FinanceForeignDetails {
    foreign_amount?: string | null;
    foreign_currency?: string | null;
}

export interface FinanceTransaction extends FinanceForeignDetails, FinanceTransferMetadata {
    is_split?: boolean;
    split_payment_id?: string;
    tags?: FinanceTag[];
    tag_links?: Array<{ tag: FinanceTag | null }>;
    id: string;
    user_id: string;
    source_id: string;
    category_id: string | null;
    intake_item_id: string | null;
    manual_idempotency_key: string | null;
    direction: FinanceTransactionDirection;
    amount: number;
    currency: FinanceCurrency;
    merchant: string | null;
    payee_id: string | null;
    reference_number: string | null;
    transaction_date: string;
    notes: string | null;
    source: FinanceTransactionSource;
    status: FinanceTransactionStatus;
    created_at: string;
    updated_at: string;
    finance_source?: FinanceSource | null;
    category?: FinanceCategory | null;
    finance_payee?: FinancePayee | null;
}

export interface FinanceTransactionView extends FinanceForeignDetails, FinanceTransferMetadata {
    split_payment_id?: string;
    tags?: FinanceTag[];
    id: string;
    source_id: string;
    category_id: string | null;
    direction: FinanceTransactionDirection;
    amount: number;
    currency: FinanceCurrency;
    merchant: string | null;
    payee_id: string | null;
    reference_number: string | null;
    transaction_date: string;
    notes: string | null;
    created_at: string;
    finance_source?: FinanceReferenceOption | null;
    category?: FinanceCategoryDetail | null;
    finance_payee?: FinanceReferenceOption | null;
}

export interface FinanceDashboardRecentTransaction extends FinanceTransferMetadata {
    split_payment_id?: string;
    tags?: FinanceTag[];
    category?: Pick<FinanceReferenceOption, 'name'> | null;
    id: string;
    direction: FinanceTransactionDirection;
    amount: number;
    merchant: string | null;
    transaction_date: string;
    finance_source?: Pick<FinanceReferenceOption, 'name'> | null;
    finance_payee?: Pick<FinanceReferenceOption, 'name'> | null;
}

export interface FinanceSplitAllocation {
    amount: string;
    category_id: string | null;
    notes: string | null;
    tag_ids: string[];
}

export interface FinanceTransactionSplit {
    version: string;
    payment: Pick<FinanceTransaction, 'id' | 'currency' | 'direction' | 'transaction_date' | 'reference_number' | 'foreign_currency' | 'foreign_amount' | 'transfer_id'> & {
        amount: string;
        party: string | null;
        source_name: string | null;
        category: FinanceCategoryDetail | null;
        notes: string | null;
        tags: FinanceTag[];
    };
    parts: Array<Omit<FinanceSplitAllocation, 'tag_ids' | 'category_id'> & {
        id: string;
        category: FinanceCategoryDetail | null;
        tags: FinanceTag[];
    }>;
}

export interface FinanceSplitTransactionEdit {
    transaction: FinanceTransaction;
    split: FinanceTransactionSplit;
}

export interface FinanceSourceBalance {
    source_id: string;
    name: string;
    start_date: string;
    as_of: string;
    balance: string;
}

export interface FinanceDashboardSummary {
    source_balances?: FinanceSourceBalance[];
    budget_cycles?: FinanceDashboardBudget[];
    total_expense: number;
    total_income: number;
    net_cash_flow: number;
    recent_transactions: FinanceDashboardRecentTransaction[];
    net_by_category: Array<{
        category_id: string | null;
        label: string;
        amount: number;
    }>;
    daily_cash_flow: Array<{
        date: string;
        label: string;
        income: number;
        expense: number;
    }>;
}

export type FinanceBudgetCycleType = 'weekly' | 'monthly' | 'custom' | 'one_time';
export type FinanceBudgetState = 'active' | 'scheduled' | 'archived';
export type FinanceBudgetStatus = FinanceBudgetState | 'over_budget' | 'limit_reached' | 'needs_attention' | 'on_track';
export type FinanceBudgetMoney = string;
export type FinanceBudgetFilterDimension = 'source' | 'category' | 'tag';
export interface FinanceBudgetFilterGroup {
    dimensions: [FinanceBudgetFilterDimension, FinanceBudgetFilterDimension];
    logic: 'and' | 'or';
}
export interface FinanceBudgetFilters {
    filter_logic: 'and' | 'or';
    filter_group?: FinanceBudgetFilterGroup | null;
    source_ids: string[];
    category_ids: string[];
    tag_ids?: string[];
    excluded_tag_ids?: string[];
    include_uncategorised: boolean;
}
export interface FinanceBudgetConfiguration extends FinanceBudgetFilters {
    name: string;
    amount: FinanceBudgetMoney;
    cycle_type: FinanceBudgetCycleType;
    start_date: string | null;
    custom_days: number | null;
    anchor_day: number | null;
    time_zone: string;
}
export interface FinanceBudgetSelection {
    id: string | null;
    original_id: string;
    name: string;
    is_archived: boolean;
}
export interface FinanceBudgetSettings extends FinanceBudgetConfiguration {
    sources: FinanceBudgetSelection[];
    categories: FinanceBudgetSelection[];
    tags?: FinanceBudgetSelection[];
    excluded_tags?: FinanceBudgetSelection[];
}
export interface FinanceBudgetMetrics {
    expense: FinanceBudgetMoney;
    income: FinanceBudgetMoney;
    net_spending: FinanceBudgetMoney;
    used_amount: FinanceBudgetMoney;
    remaining: FinanceBudgetMoney;
    over_amount: FinanceBudgetMoney;
    amount: FinanceBudgetMoney;
    usage_percentage: string;
    pace_percentage: string;
    status: FinanceBudgetStatus;
}
export interface FinanceBudgetCycle {
    id: string;
    start_date: string | null;
    end_date: string | null;
    state: 'scheduled' | 'active' | 'completed' | 'partial';
    close_reason: 'completed' | 'schedule' | 'archived' | null;
    frozen_at: string | null;
    // Older RPCs omit cycle settings during the release 15 migration rollout.
    configuration?: FinanceBudgetSettings;
    metrics: FinanceBudgetMetrics;
}
export interface FinanceDashboardBudget {
    budget_id: string;
    name: string;
    cycle: FinanceBudgetCycle;
}

export interface FinanceBudgetSummary {
    id: string;
    name: string;
    revision: number;
    state: FinanceBudgetState;
    status: FinanceBudgetStatus;
    today: string;
    configuration: FinanceBudgetSettings;
    current_cycle: FinanceBudgetCycle | null;
    archived_cycle?: FinanceBudgetCycle | null;
}
export interface FinanceBudgetPage<T> {
    data: T[];
    page: number;
    page_size: number;
    total: number;
}
export interface FinanceBudgetTransaction {
    split_payment_id?: string | null;
    id: string;
    transaction_date: string;
    direction: FinanceTransactionDirection;
    amount: FinanceBudgetMoney;
    merchant: string | null;
    source_name: string;
    category_name: string;
}
export interface FinanceBudgetDetail {
    budget: FinanceBudgetSummary;
    history: FinanceBudgetPage<FinanceBudgetCycle>;
    transactions: FinanceBudgetPage<FinanceBudgetTransaction>;
}
export interface FinanceBudgetListQuery {
    state: FinanceBudgetState | 'all';
    page: number;
    page_size: number;
}
export interface FinanceBudgetDetailQuery {
    history_page: number;
    history_page_size: number;
    transactions_page: number;
    transactions_page_size: number;
}
export interface FinanceBudgetMutation {
    action: 'create' | 'update' | 'archive' | 'restore';
    id: string | null;
    revision: number | null;
    request_id: string | null;
    configuration: FinanceBudgetConfiguration | null;
}

export interface FinanceBudgetDeletion {
    id: string;
    revision: number;
    confirmed: boolean;
}

export type FinanceBudgetDeletionResult = 'deleted' | 'confirmation_required';
export type FinanceBudgetFieldErrors = Partial<Record<keyof FinanceBudgetConfiguration | 'request_id' | 'revision', string>>;

export type FinanceIntakeStatus =
    | 'pending'
    | 'processing'
    | 'review'
    | 'completed'
    | 'duplicate'
    | 'failed'
    | 'rejected';

export type FinanceReceiptFormat = 'unknown' | 'ryt_screenshot_v1' | 'ryt_shared_v1';
export type FinanceReceiptConflictField = 'amount' | 'transaction_date' | 'payee_name' | 'reference_number' | 'direction' | 'notes';
export interface FinanceReceiptProcessing {
    format: FinanceReceiptFormat;
    detector_version: 1;
    failed_regions: Array<'header' | 'recipient' | 'details'>;
    conflicts: FinanceReceiptConflictField[];
}

export interface FinanceIntakeItem {
    notification?: FinanceNotificationReview | null;
    id: string;
    user_id: string;
    source: 'screenshot' | 'notification';
    status: FinanceIntakeStatus;
    image_hash: string | null;
    original_filename: string | null;
    detected_source_id: string | null;
    source_detection_signals: FinanceSourceDetectionSignal[];
    ocr_text: string | null;
    ocr_raw_text: string | null;
    ocr_normalized_text: string | null;
    ocr_confidence: number | null;
    ocr_text_hash: string | null;
    normalizer_version: number | null;
    receipt_format?: FinanceReceiptFormat;
    receipt_format_eligible?: boolean;
    receipt_detector_version?: number | null;
    receipt_processing?: FinanceReceiptProcessing | null;
    processing_attempt_id: string | null;
    processing_started_at: string | null;
    processing_lease_expires_at: string | null;
    processing_attempt_count: number;
    processing_version: number;
    failure_code: string | null;
    failure_stage: string | null;
    received_at: string;
    processed_at: string | null;
    error_message: string | null;
    created_at: string;
    updated_at: string;
}

export type FinanceScreenshotReviewInput = {
    p_user_id: string;
    p_source_id: string;
    p_format: FinanceReceiptFormat;
    p_text: string;
    p_merchant: string | null;
    p_direction: FinanceTransactionDirection | null;
};

export interface FinanceCandidatePayload extends FinanceForeignDetails {
    screenshot_suggestions?: ('merchant' | 'direction')[];
    category_assignment?: {
        origin: 'manual' | 'learned' | 'payee_default' | 'payee_mapping' | 'internal_transfer';
        status?: 'applied' | 'disabled' | 'conflict' | 'category_unavailable';
        rule_id?: string;
        memory_id?: string;
        revision?: number;
    };
    notification_extraction?: FinanceNotificationExtractionTrace;
    amount: number | null;
    currency: FinanceCurrency;
    merchant: string | null;
    payee_id: string | null;
    payee_name: string | null;
    direction: FinanceTransactionDirection | null;
    transaction_date: string | null;
    source_id: string | null;
    category_id: string | null;
    reference_number: string | null;
    notes: string | null;
    /** Compatibility key retained for candidates created before the OCR contract migration. */
    reference?: string | null;
    matched_rule_names: string[];
    learned_field_rule_ids?: string[];
    matched_parser_template_ids?: string[];
    parser_template_evaluations?: FinanceParserTemplateEvaluation[];
    parser_template_baseline?: FinanceParserTemplateBaseline;
    receipt_processing?: FinanceReceiptProcessing;
    duplicate_transaction_id: string | null;
}

export interface FinancePayeeMapping {
    id: string;
    name: string;
    expense: string | null;
    income: string | null;
}

export interface FinancePayeeCategoryUpdate {
    payee_id: string;
    direction: FinanceTransactionDirection;
    category_id: string | null;
}

export interface FinanceCategoryMemory {
    id: string;
    party_kind: 'merchant' | 'payee';
    party_name: string;
    direction: FinanceTransactionDirection;
    is_active: boolean;
    override_category_id: string | null;
    category_id: string | null;
    revision: number;
    evidence_count: number;
    has_conflict: boolean;
}

export interface FinanceCandidateTransaction {
    id: string;
    user_id: string;
    intake_item_id: string;
    payload: FinanceCandidatePayload;
    confidence: number | null;
    matched_rule_id: string | null;
    confirmed_transaction_id: string | null;
    duplicate_outcome: FinanceDuplicateOutcome;
    duplicate_score: number | null;
    duplicate_signals: FinanceDuplicateSignal[];
    duplicate_explanation: string | null;
    duplicate_checked_at: string | null;
    status: 'pending' | 'accepted' | 'rejected' | 'duplicate';
    created_at: string;
    updated_at: string;
    intake?: FinanceIntakeItem | null;
    duplicate_transaction?: FinanceTransaction | null;
}

export interface FinanceReviewIntake {
    source?: 'screenshot' | 'notification';
    notification?: FinanceNotificationReview | null;
    ocr_text: string | null;
    ocr_raw_text: string | null;
    ocr_normalized_text: string | null;
    ocr_confidence: number | null;
    normalizer_version: number | null;
}

export type FinanceLinkField = 'amount' | 'direction' | 'source_id' | 'category_id' | 'transaction_date'
    | 'merchant' | 'payee_name' | 'reference_number' | 'notes';
export type FinanceLinkChanges = Partial<Record<FinanceLinkField, string | number>>;
export interface FinanceLinkOption {
    field: FinanceLinkField;
    label: string;
    saved: string | number | null;
    incoming: string | number;
    isGap: boolean;
}

export interface FinanceReviewDuplicateTransaction {
    source_id: string;
    category_id: string | null;
    direction: FinanceTransactionDirection;
    reference_number: string | null;
    notes: string | null;
    updated_at: string;
    category?: Pick<FinanceReferenceOption, 'name'> | null;
    id: string;
    amount: number;
    currency: FinanceCurrency;
    merchant: string | null;
    transaction_date: string;
    finance_source?: Pick<FinanceReferenceOption, 'name'> | null;
    finance_payee?: Pick<FinanceReferenceOption, 'name'> | null;
}

export interface FinanceReviewCandidate {
    id: string;
    payload: FinanceCandidatePayload;
    confidence: number | null;
    duplicate_outcome: FinanceDuplicateOutcome;
    duplicate_signals: FinanceDuplicateSignal[];
    duplicate_explanation: string | null;
    intake?: FinanceReviewIntake | null;
    duplicate_transaction?: FinanceReviewDuplicateTransaction | null;
}

export type FinanceFailedIntake = Pick<
    FinanceIntakeItem,
    | 'id'
    | 'original_filename'
    | 'processing_attempt_count'
    | 'failure_code'
    | 'failure_stage'
    | 'error_message'
>;

export interface FinanceRule {
    id: string;
    user_id: string;
    name: string;
    match_type: 'exact_phrase' | 'merchant_alias' | 'keyword' | 'account_hint' | 'screenshot_text';
    pattern: string;
    screenshot_markers?: string[];
    merchant_name?: string | null;
    distinct_references?: boolean;
    category_id: string | null;
    source_id: string | null;
    direction: FinanceTransactionDirection | null;
    priority: number;
    is_active: boolean;
    source: 'manual' | 'learning' | 'screenshot';
    auto_created_at: string | null;
    learning_evidence_count: number | null;
    created_at: string;
    updated_at: string;
}

export interface FinanceRuleView extends Pick<
    FinanceRule,
    | 'id'
    | 'name'
    | 'match_type'
    | 'pattern'
    | 'screenshot_markers'
    | 'merchant_name'
    | 'distinct_references'
    | 'category_id'
    | 'source_id'
    | 'direction'
    | 'priority'
    | 'is_active'
    | 'source'
    | 'auto_created_at'
    | 'learning_evidence_count'
    | 'created_at'
> {
    finance_source?: Pick<FinanceReferenceOption, 'name'> | null;
    category?: Pick<FinanceReferenceOption, 'name'> | null;
}

export type FinanceParserTemplateField =
    | 'source_id'
    | 'reference_number'
    | 'merchant'
    | 'transaction_date'
    | 'direction'
    | 'payee_name'
    | 'notes'
    | 'recipient_reference'
    | 'amount';

export type FinanceParserTemplateStatus =
    | 'proposed'
    | 'shadow'
    | 'active'
    | 'rejected'
    | 'disabled';

export interface FinanceLearningTemplateCounts {
    active_source: number;
    active_field: number;
    proposed: number;
    shadow: number;
    rejected: number;
    disabled: number;
}

export interface FinanceLearningActiveMetric {
    field_name: FinanceParserTemplateField;
    template_count: number;
    minimum_precision: number | null;
    average_coverage: number | null;
}

export interface FinanceLearningRecentOutcome {
    field_name: FinanceParserTemplateField;
    status: 'rejected' | 'disabled';
    reason: string;
    updated_at: string;
}

export interface FinanceLearningLatestRun {
    status: 'succeeded' | 'failed';
    finished_at: string;
    failure_code: string | null;
    corrections_examined: number;
    category_rules_created: number;
    category_rules_updated: number;
    category_rules_disabled: number;
    reference_rules_created: number;
    reference_rules_updated: number;
    reference_rules_disabled: number;
}

export type FinanceLearningSummary =
    | { availability: 'never_run' }
    | { availability: 'unavailable' }
    | {
        availability: 'available';
        latest_run: FinanceLearningLatestRun;
        template_counts: FinanceLearningTemplateCounts;
        active_reference_rules: number;
        active_metrics: FinanceLearningActiveMetric[];
        recent_outcomes: FinanceLearningRecentOutcome[];
    };

export interface FinanceShadowRule {
    id: string;
    source_name: string | null;
    field_name: FinanceParserTemplateField;
    template_type: FinanceParserTemplateType;
    algorithm_version: number;
    template_version: number;
    evidence_count: number;
    evaluation_count: number;
    contradiction_count: number;
    precision: number | null;
    coverage: number | null;
    shadow_started_at: string | null;
    evaluated_at: string | null;
}

export type FinanceShadowRulesSummary =
    | { availability: 'unavailable' }
    | { availability: 'available'; rules: FinanceShadowRule[]; total: number };

export type FinanceParserTemplateEvidenceOutcome =
    | 'supported'
    | 'contradicted'
    | 'not_applicable'
    | 'invalid_output'
    | 'unresolved_missing_context';

export type FinanceParserTemplateType =
    | 'source_phrase'
    | 'same_line_label'
    | 'next_non_empty_line'
    | 'bounded_line_window'
    | 'allowlisted_regex_capture'
    | 'strip_prefix'
    | 'strip_suffix'
    | 'character_filter'
    | 'date_format'
    | 'numeric_separator'
    | 'direction_phrase'
    | 'saved_payee_match'
    | 'filename_date'
    | 'reference_label'
    | 'receipt_pattern'
    | 'source_signature'
    | 'guarded_merchant';

export type FinanceParserTemplateSourceLocation =
    | 'filename'
    | 'ocr_line'
    | 'header'
    | 'footer';

export type FinanceParserTemplatePatternId =
    | 'reference_token'
    | 'iso_date'
    | 'day_first_numeric_date'
    | 'day_first_named_date'
    | 'myr_amount';

export type FinanceParserTemplateDateFormat =
    | 'yyyy-mm-dd'
    | 'dd/mm/yyyy'
    | 'dd-mm-yyyy'
    | 'dd.mm.yyyy'
    | 'dd mmm yyyy';

export interface FinanceSourcePhraseTemplateConfiguration {
    type: 'source_phrase';
    phrase: string;
    location: FinanceParserTemplateSourceLocation;
}

export interface FinanceTemplateLineCondition {
    mode: 'exact' | 'prefix' | 'label';
    text: string;
}

export interface FinanceSourceSignatureTemplateConfiguration {
    type: 'source_signature';
    conditions: FinanceTemplateLineCondition[];
    replaces_source_id: string;
}

export interface FinanceGuardedMerchantTemplateConfiguration {
    type: 'guarded_merchant';
    conditions: FinanceTemplateLineCondition[];
    extraction:
        | { type: 'same_line_label'; label: string }
        | { type: 'before_label'; label: string; strip_prefixes: string[] };
    clear_matching_payee: boolean;
}

export interface FinanceSameLineLabelTemplateConfiguration {
    type: 'same_line_label';
    label: string;
}

export interface FinanceNextNonEmptyLineTemplateConfiguration {
    type: 'next_non_empty_line';
    label: string;
    max_lines: number;
}

export interface FinanceBoundedLineWindowTemplateConfiguration {
    type: 'bounded_line_window';
    anchor: string;
    direction: 'before' | 'after';
    max_lines: number;
}

export interface FinanceAllowlistedRegexCaptureTemplateConfiguration {
    type: 'allowlisted_regex_capture';
    pattern_id: FinanceParserTemplatePatternId;
    anchor: string | null;
}

export interface FinanceStripPrefixTemplateConfiguration {
    type: 'strip_prefix';
    value: string;
}

export interface FinanceStripSuffixTemplateConfiguration {
    type: 'strip_suffix';
    value: string;
}

export interface FinanceCharacterFilterTemplateConfiguration {
    type: 'character_filter';
    mode: 'digits_only' | 'alphanumeric_only';
}

export interface FinanceDateFormatTemplateConfiguration {
    type: 'date_format';
    input_format: FinanceParserTemplateDateFormat;
}

export interface FinanceNumericSeparatorTemplateConfiguration {
    type: 'numeric_separator';
    decimal_separator: '.' | ',';
    grouping_separator: ',' | '.' | ' ' | null;
}

export interface FinanceDirectionPhraseTemplateConfiguration {
    type: 'direction_phrase';
    phrases: string[];
    direction: FinanceTransactionDirection;
}

export interface FinanceSavedPayeeMatchTemplateConfiguration {
    type: 'saved_payee_match';
    normalization: 'canonical';
}

export interface FinanceFilenameDateTemplateConfiguration {
    type: 'filename_date';
    relative_day: 'today';
}

export interface FinanceReferenceLabelTemplateConfiguration {
    type: 'reference_label';
    label: 'wallet ref' | 'reference id' | 'reference no' | 'transaction no';
    placement: 'inline' | 'before' | 'after';
    max_lines: number;
    join: 'space' | 'concat';
}

export type FinanceApprovedReceiptPattern = 'tng_date' | 'ryt_date' | 'signed_direction' | 'tng_wallet_before' | 'tng_wallet_wrapped';

export interface FinanceReceiptPatternTemplateConfiguration {
    type: 'receipt_pattern';
    pattern: FinanceApprovedReceiptPattern;
}

export type FinanceParserTemplateConfiguration =
    | FinanceSourcePhraseTemplateConfiguration
    | FinanceSourceSignatureTemplateConfiguration
    | FinanceGuardedMerchantTemplateConfiguration
    | FinanceSameLineLabelTemplateConfiguration
    | FinanceNextNonEmptyLineTemplateConfiguration
    | FinanceBoundedLineWindowTemplateConfiguration
    | FinanceAllowlistedRegexCaptureTemplateConfiguration
    | FinanceStripPrefixTemplateConfiguration
    | FinanceStripSuffixTemplateConfiguration
    | FinanceCharacterFilterTemplateConfiguration
    | FinanceDateFormatTemplateConfiguration
    | FinanceNumericSeparatorTemplateConfiguration
    | FinanceDirectionPhraseTemplateConfiguration
    | FinanceSavedPayeeMatchTemplateConfiguration
    | FinanceFilenameDateTemplateConfiguration
    | FinanceReferenceLabelTemplateConfiguration
    | FinanceReceiptPatternTemplateConfiguration;

export interface FinanceParserTemplateContract {
    id: string;
    user_id: string;
    target_source_id: string | null;
    scope_source_id: string | null;
    scope_receipt_format?: Exclude<FinanceReceiptFormat, 'unknown'> | null;
    field_name: FinanceParserTemplateField;
    template_type: FinanceParserTemplateType;
    configuration: FinanceParserTemplateConfiguration;
    algorithm_version: number;
    template_version: number;
    status: FinanceParserTemplateStatus;
    evidence_count: number;
    contradiction_count: number;
    evaluation_count: number;
    precision: number | null;
    coverage: number | null;
    predecessor_template_id: string | null;
    status_reason: string | null;
    created_at: string;
    evaluated_at: string | null;
    activated_at: string | null;
    disabled_at: string | null;
    updated_at: string;
}

export type FinanceParserTemplateBaseline = Partial<Record<FinanceParserTemplateField, string | number | null>>;
export type FinanceTemplateExtraction =
    | { outcome: 'value'; value: string }
    | { outcome: 'not_applicable' | 'invalid_output' | 'unresolved_missing_context' };

export type FinanceParserTemplateEvaluationOutcome =
    | 'applied'
    | 'shadow'
    | 'conflict'
    | 'unresolved_missing_context'
    | 'not_applicable'
    | 'invalid_output';

export interface FinanceParserTemplateEvaluation {
    template_id: string;
    field_name: FinanceParserTemplateField;
    status: Extract<FinanceParserTemplateStatus, 'active' | 'shadow'>;
    outcome: FinanceParserTemplateEvaluationOutcome;
    algorithm_version?: number;
    template_version?: number;
    value_hash?: string;
}

export type FinanceOcrSource = Pick<
    FinanceSource,
    'id' | 'name' | 'filename_aliases' | 'ocr_aliases' | 'is_archived'
>;

export type FinanceOcrRule = Pick<
    FinanceRule,
    | 'id'
    | 'name'
    | 'match_type'
    | 'pattern'
    | 'screenshot_markers'
    | 'merchant_name'
    | 'distinct_references'
    | 'category_id'
    | 'source_id'
    | 'direction'
    | 'priority'
    | 'is_active'
    | 'source'
    | 'auto_created_at'
    | 'created_at'
>;

export type FinanceOcrPayee = Pick<
    FinancePayee,
    'id' | 'name' | 'normalized_name' | 'is_archived'
>;

export type FinanceOcrSourceTemplate = FinanceParserTemplateContract;
export type FinanceOcrFieldTemplate = FinanceParserTemplateContract;

export interface FinanceSourceDetectionSignal {
    source_id: string;
    source_name: string;
    kind:
        | 'filename_alias'
        | 'ocr_alias'
        | 'learned_source_active'
        | 'learned_source_shadow'
        | 'rule_match';
    alias: string;
    score: number;
    template_id?: string;
    template_status?: Extract<FinanceParserTemplateStatus, 'active' | 'shadow'>;
}

export type FinanceShareBatchStatus = 'WAITING' | 'COMPLETED' | 'QUEUED' | 'PROCESSING' | 'CLEANING_UP';

export type FinanceShareBatchItemStatus =
    | 'QUEUED'
    | 'PROCESSING'
    | 'AUTO_CONFIRMED'
    | 'REVIEW_REQUIRED'
    | 'DUPLICATE'
    | 'FAILED';

export interface FinanceShareBatchItem {
    id: string;
    original_filename: string | null;
    status: FinanceShareBatchItemStatus;
}

export interface FinanceShareBatch {
    id: string;
    status: FinanceShareBatchStatus;
    total_files: number;
    queued_files: number;
    processing_files: number;
    completed_files: number;
    review_files: number;
    duplicate_files: number;
    failed_files: number;
    items: FinanceShareBatchItem[];
}

// Client-only Log Viewer records.
export type LogViewerSource = 'yes-shop' | 'ussp' | 'unknown';

export type LogViewerRecord = {
  bodyText?: string;
  bodyPrefix?: string;
  endpointName?: string;
  functionName?: string;
  httpStatus?: number;
};

export type LogContentMatch = {
  confidence: PairingConfidence;
  method: 'id' | 'dictionary' | 'proximity';
};

export type LogBodyKind = 'json' | 'text' | 'none';
export type LogLineType = 'request' | 'response' | 'content_data' | 'crash' | 'error' | 'info' | 'other';
export type OrphanKind = 'request' | 'response' | 'content_data' | null;

export type LogTableField = { name: string; value: string };
export type LogTableRow = { rawText: string; fields?: LogTableField[] };
export type LogTableDump = { name: string; empty: boolean; rows: LogTableRow[] };

export type LogEvent = {
  id: string;
  rawLine: string;
  lineNumber: number;
  endLineNumber?: number;
  timestamp: string;
  timestampMs?: number;
  lineType: LogLineType;
  eventType: string;
  source?: LogViewerSource;
  sourceSegment?: number;
  endpointName?: string;
  method?: string;
  url?: string;
  endpointKey?: string;
  host?: string;
  path?: string;
  httpStatus?: number;
  functionName?: string;
  requestId?: string;
  responseId?: string;
  clientRequestId?: string;
  durationMs?: number;
  bodyKind?: LogBodyKind;
  bodyRaw?: string;
  bodyJson?: unknown;
  bodyParseError?: boolean;
  bodyPrefix?: string;
  bodySuffix?: string;
  tableDump?: LogTableDump;
};

export type PairingConfidence = 'high' | 'medium' | 'low' | 'unknown';

export type Transaction = {
  id: string;
  url?: string;
  endpointKey?: string;
  host?: string;
  path?: string;
  correlationId?: string;
  method?: string;
  request?: LogEvent;
  responses: LogEvent[];
  contentData?: LogEvent;
  contentMatch?: LogContentMatch;
  tableBatch?: LogTableDump[];
  lineRefs: number[];
  orphanKind: OrphanKind;
  orphanResponse?: boolean;
  startedAtMs?: number;
  endedAtMs?: number;
  confidence: PairingConfidence;
  hadConcurrency: boolean;
  closedReason?: 'paired' | 'timeout' | 'eof' | 'orphan';
};

export type UnparsedLogLine = {
  rawLine: string;
  lineNumber: number;
  endLineNumber?: number;
  lineType?: LogLineType;
  source?: LogViewerSource;
  sourceSegment?: number;
  reason?: string;
};

export type LogViewerFilters = {
  query: string;
  errorsOnly: boolean;
  endpoint: string;
  lineType: string;
  status: string;
  source: string;
  section: 'all' | 'unmatched' | 'unparsed';
};

export type LogTimelineRow = { kind: 'transaction' | 'auth' | 'reader'; transactions: Transaction[] };

export type BuildTransactionsOptions = {
  inactivityTimeoutMs: number;
  nowMs?: number;
};

export interface FinanceNotificationEventInput {
    client_event_id: string;
    source_id: string;
    source_package: string;
    captured_at: string;
    notification_key_hash: string;
    notification: { title: string | null; text: string; subtext: string | null; posted_at: string };
}
export type FinanceNotificationDateProvenance = 'notification_text' | 'posted_at' | 'unavailable';
export interface FinanceNotificationParseResult {
    status: 'review' | 'ignored';
    failure_code: 'sensitive_notification' | 'not_transaction' | null;
    payload: FinanceCandidatePayload | null;
    date_provenance: FinanceNotificationDateProvenance;
}

export interface CompanionDevice {
    id: string; label: string; created_at: string; last_seen_at: string | null; revoked_at: string | null;
}
export type CompanionPairingResult = { status: "pending" } | { status: "paired"; device_id: string; user_id: string };

export interface FinanceNotificationReview {
    title: string | null; body: string | null; subtext: string | null;
    source_package: FinanceNotificationEventInput["source_package"];
    posted_at: string; date_provenance: FinanceNotificationDateProvenance;
}
export interface FinanceNotificationRecord extends FinanceNotificationReview {
    source_id: string; captured_at: string; client_event_id: string; notification_key_hash: string;
}

export interface FinanceNotificationRetryResult {
    confirmed: boolean;
    candidate?: FinanceCandidateTransaction;
}

export interface FinanceNotificationPrepared extends FinanceNotificationParseResult {
    matched_rule_id?: string | null;
    duplicate_outcome?: FinanceDuplicateOutcome; duplicate_score?: number; duplicate_signals?: FinanceDuplicateSignal[];
    duplicate_explanation?: string; duplicate_checked_at?: string;
}
export type FinanceNotificationField = 'amount' | 'direction' | 'merchant' | 'payee_name' | 'transaction_date' | 'reference_number' | 'foreign_amount' | 'foreign_currency' | 'notes' | 'category_id';
export type FinanceNotificationPart = string | {
    kind: 'amount' | 'date' | 'time' | 'text' | 'reference' | 'foreign_money' | 'notes' | 'quoted_group';
    field?: Exclude<FinanceNotificationField, 'direction' | 'foreign_currency' | 'category_id'>;
};
export interface FinanceNotificationPatternDefinition {
    version: 1;
    fixed_merchant?: string;
    category_id?: string;
    action?: 'ignore';
    parts: FinanceNotificationPart[];
    direction?: FinanceTransactionDirection;
    trailing_sentence?: boolean;
    match?: "contains";
}
export interface FinanceNotificationIgnoreRuleInput {
    id: string | null;
    revision: number | null;
    source_id: string;
    source_package: string;
    name: string;
    prefix: string;
    is_active: boolean;
}
export type FinanceNotificationPatternEditInput = {
    source_id: string; name: string;
    definition: FinanceNotificationPatternDefinition; is_active: boolean;
} & ({ id: string; revision: number } | { id: null; revision: null; source_package: string });
export interface FinanceNotificationPattern {
    origin?: 'starter' | 'learned' | 'override';
    id: string;
    user_id: string | null;
    source_id: string | null;
    source_package: string;
    format_key: string;
    name: string;
    definition: FinanceNotificationPatternDefinition;
    is_active: boolean;
    evidence_valid: boolean;
    revision: number;
}
export interface FinanceNotificationExtractionTrace {
    date_provenance?: FinanceNotificationDateProvenance;
    version: 1;
    fields: Partial<Record<FinanceNotificationField, { pattern_id: string; revision: number; learned: boolean }>>;
    conflicts: FinanceNotificationField[];
}

// Personal inventory. Quantities use ml, g, or individual usable items.
export type InventoryUnit = 'ml' | 'g' | 'count';
export interface InventoryVariantInput {
    id: string;
    label: string;
    size: number;
    pack_quantity: number;
    sheets_per_item: number | null;
}
export interface InventoryProductInput {
    id: string;
    revision: number;
    name: string;
    brand: string | null;
    category: string;
    subcategory: string | null;
    unit: InventoryUnit;
    item_label: string;
    variants: InventoryVariantInput[];
}
export interface InventoryProduct extends Omit<InventoryProductInput, 'variants'> { created_at: string; }
export interface InventoryVariant extends InventoryVariantInput { product_id: string; }
export interface InventorySnapshot {
    product_name: string;
    variant_label: string;
    unit: InventoryUnit;
    item_label: string;
    size: number;
    pack_quantity: number;
    sheets_per_item: number | null;
}
export interface InventoryOrderDetails {
    bundle_title?: string | null;
    store_name?: string | null;
    order_reference?: string | null;
    notes?: string | null;
}
export interface InventoryPurchase extends InventoryOrderDetails {
    id: string;
    receipt_id: string;
    product_id: string;
    variant_id: string;
    revision: number;
    kind: 'purchase' | 'existing';
    purchased_on: string | null;
    currency: 'MYR';
    finance_transaction_id: string | null;
    purchased_quantity: number;
    original_units: number;
    unopened_units: number;
    total_paid: number | null;
    snapshot: InventorySnapshot;
    created_at: string;
    receipt_created_at: string;
}
export interface InventoryReceipt extends InventoryOrderDetails {
    id: string;
    revision: number;
    kind: InventoryPurchase['kind'];
    purchased_on: string | null;
    currency: 'MYR';
    finance_transaction_id: string | null;
    created_at: string;
}
export interface InventoryUsage {
    id: string;
    purchase_id: string;
    status: 'in_use' | 'finished';
    started_on: string | null;
    finished_on: string | null;
    revision: number;
    created_at: string;
}
// Shared inventory taxonomy. Category rows are module-wide, not per user.
export interface InventoryCategory { id: string; name: string; is_archived: boolean; }
export interface InventorySubcategory { id: string; category_id: string; name: string; is_archived: boolean; }
export interface InventoryData {
    products: InventoryProduct[];
    variants: InventoryVariant[];
    purchases: InventoryPurchase[];
    usages: InventoryUsage[];
    categories: InventoryCategory[];
    subcategories: InventorySubcategory[];
}
export interface InventoryReceiptLine {
    variant_id: string;
    product_revision: number;
    quantity: number;
    price_mode: 'unit' | 'total';
    price: number | null;
    in_use_quantity: number;
    started_on: string | null;
}
export interface InventoryReceiptInput extends InventoryOrderDetails {
    kind: 'purchase' | 'existing';
    purchased_on: string | null;
    lines: InventoryReceiptLine[];
}
export type InventoryMutation = (
    | { action: 'save_product'; payload: InventoryProductInput }
    | { action: 'delete_product'; payload: { id: string; revision: number } }
    | { action: 'receive'; payload: InventoryReceiptInput }
    | { action: 'edit_purchase'; payload: InventoryOrderDetails & { finance_transaction_id?: string; receipt_id: string; revision: number; kind: InventoryPurchase['kind']; purchased_on: string | null; lines: { purchase_id: string; quantity: number; total_paid: number | null }[] } }
    | { action: 'delete_purchase'; payload: { receipt_id: string; revision: number } }
    | { action: 'merge_purchases'; payload: { receipt_id: string; revision: number; source_receipt_id: string; source_revision: number } }
    | { action: 'start'; payload: { purchase_id: string; started_on: string } }
    | { action: 'finish' | 'edit_usage'; payload: { usage_id: string; revision: number; started_on: string | null; finished_on: string | null } }
    | { action: 'link_finance'; payload: { receipt_id: string; finance_transaction_id: string | null } }
);
export interface InventoryExpense {
    id: string;
    merchant: string | null;
    amount: number;
    transaction_date: string;
    currency: string;
}
