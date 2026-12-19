import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createFinanceTestDatabase } from './lib/finance-test-database.mjs';

const db = await createFinanceTestDatabase();
const owner = randomUUID();
const other = randomUUID();
const scalar = async (sql, args = []) => (await db.query('select ' + sql + ' as result', args)).rows[0].result;
const prepare = (user, count = 1, request = randomUUID()) => scalar(
    'finance_prepare_share_batch_v1($1,$2,$3)', [user, request, JSON.stringify(Array.from({ length: count }, (_, i) => ({
        original_filename: 'receipt-' + i + '.png', mime_type: 'image/png', file_size: 42, client_id: randomUUID(),
    })))]);
const commit = (user, batch) => scalar('finance_commit_share_batch_v1($1,$2,$3,$4,3)',
    [user, batch.reservation_id, batch.batch_id, batch.items.map(i => i.id)]);
const queue = (user = owner) => scalar('finance_get_share_queue_v1($1)', [user]);
const claim = () => scalar('finance_claim_share_queue_item_v1(3,420)');
const fail = item => scalar(`finance_complete_share_queue_item_v1($1,$2,'failed',
    p_failure_code=>'invalid_image',p_failure_stage=>'validation',p_error_message=>'Image could not be read')`,
    [item.id, item.processing_attempt_id]);
const cleanup = batch => scalar('finance_cleanup_share_batch_v1($1,$2)', [batch.batch_id, batch.cleanup_attempt_id]);

try {
    // Only the hosted extension is simulated. Exercise the actual RPCs, grants and constraints.
    await db.exec(`
        create function pgmq.send(text,jsonb,integer) returns bigint language sql as $$
          insert into pgmq.q_finance_share_ocr(message) values($2) returning msg_id $$;
        create function pgmq.read(text,integer,integer) returns setof pgmq.q_finance_share_ocr language sql as $$
          update pgmq.q_finance_share_ocr set vt=now()+make_interval(secs=>$2),read_ct=read_ct+1
          where msg_id in (select msg_id from pgmq.q_finance_share_ocr where vt<=now() order by msg_id limit $3)
          returning * $$;
        create function pgmq.delete(text,bigint) returns boolean language sql as $$
          delete from pgmq.q_finance_share_ocr where msg_id=$2 returning true $$;
        insert into public.dim_modules(modules,name,path,enabled) values('finance','Finance','/finance',true) on conflict do nothing;
        insert into auth.users(id) values('${owner}'),('${other}');
        insert into public.bridge_user_module_overrides(user_id,module_id,effect)
          select u.id,m.id,'allow' from auth.users u cross join public.dim_modules m where m.modules='finance';
        set search_path = public, pg_catalog; set role service_role;
    `);
    assert.equal(await scalar("has_function_privilege('authenticated','finance_get_share_queue_v1(uuid)','execute')"), false);
    const request = randomUUID();
    const single = await prepare(owner, 1, request);
    assert.equal((await prepare(owner, 1, request)).batch_id, single.batch_id);
    const first = await prepare(owner, 10);
    const last = await prepare(owner, 2);
    await commit(owner, first);
    const leased = (await claim()).item;
    await commit(owner, single);
    await commit(owner, last);
    await commit(owner, single);
    await assert.rejects(prepare(owner, 1, request), /ALREADY_COMMITTED/);
    assert.equal((await scalar('finance_get_active_share_batch_v1($1)', [owner])).id, first.batch_id);
    assert.equal(await scalar('finance_begin_direct_ocr_v1($1,$2)', [owner, randomUUID()]), false);
    assert.deepEqual((await queue()).map(b => b.status), ['PROCESSING', 'WAITING', 'WAITING']);
    assert.equal(await scalar('(select count(*)::int from pgmq.q_finance_share_ocr)'), 10);
    assert.deepEqual(await queue(other), []);
    await assert.rejects(commit(other, single), /RESERVATION_NOT_FOUND/);
    const parallel = await prepare(other);
    await commit(other, parallel);
    for (let i = 0; i < 9; i++) {
        const { item } = await claim();
        assert.equal(item.batch_id, first.batch_id);
        await fail(item);
    }
    const next = await claim();
    assert.equal(next.item.batch_id, parallel.batch_id);
    await cleanup((await fail(next.item)).cleanup);
    assert.deepEqual(await queue(other), []);
    assert.equal((await claim()).state, 'empty', 'a leased image must hold up the next batch');
    const retry = await scalar('finance_retry_share_queue_item_v1($1,$2,420)', [leased.id, leased.processing_attempt_id]);
    assert.equal((await fail(leased)).state, 'stale');
    const completed = await fail(retry.item);
    const second = (await claim()).item;
    assert.equal(second.batch_id, single.batch_id, 'cleanup must not gate the next batch');
    await cleanup(completed.cleanup);
    assert.deepEqual((await queue()).map(b => [b.status, b.failed_files]), [['COMPLETED', 10], ['PROCESSING', 0], ['WAITING', 0]]);
    // A pending candidate and a later duplicate must both count as finished.
    const hash = 'a'.repeat(64);
    const intake = randomUUID();
    await db.query(`insert into public.finance_intake_items(id,user_id,source,status,image_hash)
        values($1,$2,'screenshot','review',$3)`, [intake, owner, hash]);
    await db.query(`insert into public.finance_candidate_transactions(user_id,intake_item_id,payload,confidence,duplicate_outcome)
        values($1,$2,'{}'::jsonb,0.1,'none')`, [owner, intake]);
    const review = await scalar("finance_complete_share_queue_item_v1($1,$2,'review_required',$3,$2,$4)",
        [second.id, second.processing_attempt_id, intake, hash]);
    await cleanup(review.cleanup);
    await commit(owner, single);
    assert.equal((await queue())[1].review_files, 1);
    const duplicate = (await claim()).item;
    assert.equal(duplicate.batch_id, last.batch_id);
    const args = [duplicate.id, duplicate.processing_attempt_id, intake, hash];
    await scalar("finance_complete_share_queue_item_v1($1,$2,'processing',$3,$2,$4,true)", args);
    await scalar("finance_complete_share_queue_item_v1($1,$2,'duplicate',$3,$2,$4,true)", args);
    assert.equal((await queue())[2].duplicate_files, 1);
    const end = await fail((await claim()).item);
    assert.deepEqual(await queue(), []);
    await cleanup(end.cleanup);
    assert.equal(await scalar("(select status from public.finance_candidate_transactions where intake_item_id=$1)", [intake]), 'pending');
    await commit(owner, last);
    assert.deepEqual(await queue(), []);
    assert.equal(await scalar('(select count(*)::int from finance_private.finance_share_queue where summary is not null)'), 0);

    for (const expire of [false, true]) {
        const token = randomUUID();
        assert.equal(await scalar('finance_begin_direct_ocr_v1($1,$2)', [owner, token]), true);
        assert.equal(await scalar('finance_begin_direct_ocr_v1($1,$2)', [owner, randomUUID()]), false);
        const batch = await prepare(owner);
        await commit(owner, batch);
        assert.equal((await queue())[0].status, 'WAITING');
        assert.equal(await scalar('finance_end_direct_ocr_v1($1,$2)', [owner, randomUUID()]), false);
        assert.equal((await claim()).state, 'empty');
        if (expire) {
            await db.exec(`reset role; update finance_private.finance_direct_ocr_leases set expires_at = now() - interval '1 second';
                select finance_private.finance_recover_share_queue_v1(); set role service_role;`);
        } else {
            assert.equal(await scalar('finance_end_direct_ocr_v1($1,$2)', [owner, token]), true);
        }
        const { item } = await claim();
        assert.equal(item.batch_id, batch.batch_id);
        await cleanup((await fail(item)).cleanup);
        assert.deepEqual(await queue(), []);
    }
    console.log('Finance FIFO database checks passed');
} finally {
    await db.close();
}
