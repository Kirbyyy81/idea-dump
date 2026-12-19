import { NextRequest, NextResponse } from 'next/server';
import { authorizeFinance, jsonError, readFinanceJsonObject } from '@/lib/finance/core/auth';
import { isFinanceUuid } from '@/lib/finance/core/schemas';
import { isFinanceServiceError } from '@/lib/finance/core/errors';
import { payeeCategorySettings } from '@/lib/finance/categoryLearning';

export const dynamic = 'force-dynamic';

function failure(error: unknown) {
    return isFinanceServiceError(error)
        ? jsonError(error.message, error.status)
        : jsonError('Could not load payee mappings', 503);
}

export async function GET() {
    try {
        const session = await authorizeFinance();
        if ('response' in session) return session.response;
        return NextResponse.json({ data: await payeeCategorySettings(session.user.id) }, {
            headers: { 'Cache-Control': 'private, no-store' },
        });
    } catch (error) { return failure(error); }
}

export async function PATCH(request: NextRequest) {
    try {
        const session = await authorizeFinance(request, { requireJson: true });
        if ('response' in session) return session.response;
        const body = await readFinanceJsonObject(request);
        if (!body || typeof body.payee_id !== 'string' || !isFinanceUuid(body.payee_id)
            || (body.direction !== 'expense' && body.direction !== 'income')
            || (body.category_id !== null && (typeof body.category_id !== 'string' || !isFinanceUuid(body.category_id)))) {
            return jsonError('Invalid payee mapping', 422);
        }
        return NextResponse.json({ data: await payeeCategorySettings(session.user.id, {
            payee_id: body.payee_id, direction: body.direction, category_id: body.category_id,
        }) });
    } catch (error) { return failure(error); }
}
