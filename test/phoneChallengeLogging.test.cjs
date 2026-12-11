const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const key_directory = fs.mkdtempSync(path.join(os.tmpdir(), 'phone-challenge-log-'));
const key_path = path.join(key_directory, 'keys.json');
fs.writeFileSync(key_path, JSON.stringify({
  current: 'test-v1',
  keys: { 'test-v1': crypto.randomBytes(32).toString('base64') },
}), { mode: 0o600 });
process.env.PHONE_VERIFICATION_HMAC_KEY_FILE = key_path;
process.env.PHONE_AUTH_FIREBASE_PROJECT_ID = 'phone-test-project';
process.env.AUTH_RATE_LIMIT_MAX = '1';
test.after(() => fs.rmSync(key_directory, { recursive: true, force: true }));

const { logPhoneChallengeResult } = require('../dist/utils/phoneChallengeLogger');
const { PhoneVerificationError } = require('../dist/services/phoneVerificationError');
const verification = require('../dist/services/phoneVerificationService');
const { createPhoneChallenge, verifyPhoneChallenge } = require('../dist/controllers/phoneVerificationController');

function captureLogs() {
  const output = [];
  const original = { log: console.log, error: console.error };
  console.log = line => output.push(JSON.parse(line));
  console.error = line => output.push(JSON.parse(line));
  return { output, restore() { Object.assign(console, original); } };
}

test('same normalized number correlates across success and conflict without retaining raw numbers, tokens or identifiers', () => {
  const captured = captureLogs();
  try {
    const forbidden = {
      firebase_id_token: 'private-firebase-token',
      token: 'private-token',
      user_id: 'private-user',
      email: 'private@example.test',
    };
    logPhoneChallengeResult('request-1', { phone: '01012345678', purpose: 'SIGNUP', ...forbidden });
    logPhoneChallengeResult('request-2', { phone: '010-1234-5678', purpose: 'PHONE_CHANGE', ...forbidden },
      new PhoneVerificationError(409, 'PHONE_ALREADY_EXISTS', 'private-detail'));
    logPhoneChallengeResult('request-3', { phone: '01098765432', purpose: 'SIGNUP' });
    logPhoneChallengeResult('request-4', { phone: 'not-a-phone-private', purpose: 'private-purpose' },
      new PhoneVerificationError(400, 'INVALID_PHONE'));
    const [success, conflict, other, invalid] = captured.output;
    assert.equal(success.request_body.phone_fingerprint, conflict.request_body.phone_fingerprint);
    assert.notEqual(success.request_body.phone_fingerprint, other.request_body.phone_fingerprint);
    assert.match(success.request_body.phone_fingerprint, /^[0-9a-f]{64}$/);
    assert.equal(success.request_body.phone_fingerprint_key_version, 'test-v1');
    assert.equal(success.response_body.success, true);
    assert.equal(conflict.context, 'phone_challenge_failed');
    assert.equal(conflict.level, 'error');
    assert.equal(conflict.http_status, 409);
    assert.deepEqual(conflict.response_body, {success: false, error: {code: 'PHONE_ALREADY_EXISTS'}});
    assert.deepEqual(invalid.request_body, {purpose: null, valid_phone: false, phone_fingerprint: null, phone_fingerprint_key_version: null});
    const serialized = JSON.stringify(captured.output);
    for (const value of ['01012345678','010-1234-5678','+821012345678','01098765432','private-','private@example.test']) {
      assert.ok(!serialized.includes(value), 'raw input or internal detail leaked');
    }
  } finally { captured.restore(); }
});

test('diagnostic key failure preserves the safe event without falling back to an unhashed number', () => {
  const captured = captureLogs();
  const original = process.env.PHONE_VERIFICATION_HMAC_KEY_FILE;
  process.env.PHONE_VERIFICATION_HMAC_KEY_FILE = path.join(key_directory, 'missing.json');
  try {
    logPhoneChallengeResult('request-key-missing', {phone: '01012345678', purpose: 'SIGNUP'},
      new PhoneVerificationError(503, 'PHONE_VERIFICATION_UNAVAILABLE'));
    assert.equal(captured.output.length, 1);
    const event = captured.output[0];
    assert.equal(event.http_status, 503);
    assert.equal(event.request_body.valid_phone, true);
    assert.equal(event.request_body.phone_fingerprint, null);
    assert.equal(event.request_body.phone_fingerprint_key_version, null);
    assert.ok(!JSON.stringify(event).includes('01012345678'));
  } finally {
    process.env.PHONE_VERIFICATION_HMAC_KEY_FILE = original;
    captured.restore();
  }
});

function makeResponse() {
  return {
    status_code: 200, headers: {}, body: undefined,
    setHeader(name, value) { this.headers[name] = value; },
    status(value) { this.status_code = value; return this; },
    json(value) { this.body = value; return this; },
  };
}

test('actual controller records challenge 200, 409 and rate-limit 429 with only safe request/response summaries', async () => {
  const originals = { limit: verification.enforcePhoneRateLimit, create: verification.phoneVerificationService.createChallenge, verify: verification.phoneVerificationService.verify };
  const captured = captureLogs();
  const request = { user: { user_id: 'private-user' }, body: { phone: '01012345678', purpose: 'SIGNUP', token: 'private-input' }, ip: '192.0.2.1', request_id: 'request-id', headers: { 'idempotency-key': crypto.randomUUID() } };
  let failure;
  let limited = false;
  let create_count = 0;
  const challenge = { challenge_id: 'private-challenge', phone: '01012345678', phone_e164: '+821012345678' };
  verification.enforcePhoneRateLimit = async () => {
    if (limited) throw new PhoneVerificationError(429, 'PHONE_VERIFICATION_RATE_LIMITED', '휴대폰 인증 요청이 너무 많습니다.', 2240);
  };
  verification.phoneVerificationService.createChallenge = async () => {
    create_count++;
    if (failure) throw failure;
    return challenge;
  };
  verification.phoneVerificationService.verify = async () => {
    throw new PhoneVerificationError(400, 'PHONE_FIREBASE_TOKEN_INVALID');
  };
  try {
    const success = makeResponse();
    await createPhoneChallenge(request, success);
    assert.equal(success.status_code, 200);
    assert.deepEqual(success.body, { success: true, data: challenge, request_id: 'request-id' });
    failure = new PhoneVerificationError(409, 'PHONE_ALREADY_EXISTS', '이미 사용 중인 전화번호입니다.');
    const conflict = makeResponse();
    await createPhoneChallenge(request, conflict);
    assert.equal(conflict.status_code, 409);
    assert.equal(conflict.body.error.message, failure.message);
    limited = true;
    const throttle = makeResponse();
    await createPhoneChallenge(request, throttle);
    assert.equal(throttle.status_code, 429);
    assert.equal(throttle.headers['Retry-After'], 2240);
    assert.equal(throttle.body.error.retry_after_seconds, 2240);
    assert.equal(create_count, 2);
    assert.deepEqual(captured.output.map(event => event.http_status), [200, 409, 429]);
    assert.equal(new Set(captured.output.map(event => event.request_body.phone_fingerprint)).size, 1);
    assert.equal(captured.output[2].response_body.error.retry_after_seconds, 2240);
    const logged = JSON.stringify(captured.output);
    for (const value of ['01012345678','+821012345678','private-','192.0.2.1',request.headers['idempotency-key']]) {
      assert.ok(!logged.includes(value));
    }
    limited = false;
    const exchange = makeResponse();
    await verifyPhoneChallenge({...request, body: { challenge_id: 'private-challenge', firebase_id_token: 'private-firebase' }}, exchange);
    assert.equal(exchange.status_code, 400);
    assert.equal(captured.output[3].context, 'phone_exchange_failed');
    assert.equal(captured.output[3].request_body, undefined);
    assert.ok(!JSON.stringify(captured.output).includes('private-'));
  } finally {
    captured.restore();
    verification.enforcePhoneRateLimit = originals.limit;
    verification.phoneVerificationService.createChallenge = originals.create;
    verification.phoneVerificationService.verify = originals.verify;
  }
});

test('실제 챌린지 라우트의 공통 429도 Retry-After를 본문이나 fingerprint 없이 기록한다', async () => {
  const express = require('express');
  const { requestContextMiddleware } = require('../dist/middlewares/requestContext');
  const { default: auth_routes } = require('../dist/routes/authRoutes');
  const app = express();
  app.use(express.json(), requestContextMiddleware);
  app.use('/api/v1/auth', auth_routes);
  const server = await new Promise((resolve, reject) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
    listening.once('error', reject);
  });
  const captured = captureLogs();
  try {
    const url = `http://127.0.0.1:${server.address().port}/api/v1/auth/phone/challenges`;
    const post = () => fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Request-ID': 'early-limit-test' },
      body: JSON.stringify({ phone: '01012345678', purpose: 'SIGNUP', token: 'private-token' }),
    });
    const unauthorized = await post();
    assert.equal(unauthorized.status, 401);
    await unauthorized.json();
    assert.equal(captured.output.length, 0);

    const limited = await post();
    assert.equal(limited.status, 429);
    const body = await limited.json();
    assert.equal(body.error.code, 'AUTH_RATE_LIMIT_EXCEEDED');
    assert.equal(body.error.retry_after_seconds, undefined);
    assert.equal(captured.output.length, 1);
    const [event] = captured.output;
    assert.equal(event.event, 'phone_challenge_result');
    assert.equal(event.source, 'auth_rate_limit');
    assert.equal(event.http_status, 429);
    assert.equal(event.request_id, 'early-limit-test');
    assert.equal(event.request_body, null);
    assert.deepEqual(event.response_body, {
      success: false,
      error: {
        code: 'AUTH_RATE_LIMIT_EXCEEDED',
        retry_after_seconds: Number(limited.headers.get('Retry-After')),
      },
    });
    assert.ok(event.response_body.error.retry_after_seconds > 0);
    assert.doesNotMatch(JSON.stringify(event), /01012345678|private-token|SIGNUP/);
  } finally {
    captured.restore();
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
