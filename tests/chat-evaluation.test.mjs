import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function run(mock, key = 'synthetic-test-key') {
    const dir = mkdtempSync(join(tmpdir(), 'hanuman-chat-eval-'));
    const output = join(dir, 'report.jsonl');
    const env = { ...process.env };
    delete env.NVIDIA_API_KEY;
    if (key) env.NVIDIA_API_KEY = key;
    const preload = `data:text/javascript,${encodeURIComponent(mock)}`;
    const result = spawnSync(process.execPath, ['--import', preload,
        'scripts/evaluate-chat-models.mjs', '--output', output], {
        cwd: new URL('..', import.meta.url), env, encoding: 'utf8'
    });
    return { ...result, output, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

test('live evaluation refuses to run without a public key and creates no report', () => {
    const r = run('globalThis.fetch = () => { throw Error("Must not call"); };', null);
    try {
        assert.equal(r.status, 2);
        assert.match(r.stderr, /No requests sent/);
        assert.equal(existsSync(r.output), false);
    } finally { r.cleanup(); }
});

test('evaluation compares both models and follows up with real previous answers', () => {
    const r = run(`globalThis.fetch = async (url, options) => {
        const body = JSON.parse(options.body);
        if (url !== 'https://integrate.api.nvidia.com/v1/chat/completions' || body.stream !== false)
            throw Error('Wrong request');
        if (body.messages.length > 2 && body.messages[2].content !== 'Synthetic answer हिंदी')
            throw Error('Previous answer missing');
        return Response.json({ choices: [{ message: { content: 'Synthetic answer हिंदी' }, finish_reason: 'stop' }],
            usage: { prompt_tokens: 10, completion_tokens: 5 } });
    };`);
    try {
        assert.equal(r.status, 0, r.stderr);
        const rows = readFileSync(r.output, 'utf8').trim().split('\n').map(JSON.parse);
        assert.equal(rows.length, 18);
        assert.equal(new Set(rows.map(row => row.model)).size, 2);
        assert.equal(rows.filter(row => row.turn === 2).length, 6);
        assert.ok(rows.every(row => row.usage.completion_tokens === 5 && row.costUsd === null && row.manualVerdict === null));
        assert.equal(statSync(r.output).mode & 0o777, 0o600);
    } finally { r.cleanup(); }
});

test('provider failures skip follow-ups and never persist raw error bodies or credentials', () => {
    const r = run(`globalThis.fetch = async () => new Response('raw error synthetic-test-key', { status: 429 });`);
    try {
        assert.equal(r.status, 1);
        const report = readFileSync(r.output, 'utf8');
        const rows = report.trim().split('\n').map(JSON.parse);
        assert.equal(rows.length, 12);
        assert.ok(rows.every(row => row.turn === 1 && row.httpStatus === 429));
        assert.doesNotMatch(report, /raw error|synthetic-test-key/);
    } finally { r.cleanup(); }
});
