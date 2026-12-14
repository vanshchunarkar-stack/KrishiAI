import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatGeminiApiError,
  normalizeAdvisoryResponse,
  normalizeScanCropResponse,
  parseModelJson,
} from './server';

test('parseModelJson strips markdown fences and extracts outermost JSON object', () => {
  const fenced = '```json\n{"suitability":{"verdict":"Suitable"}}\n```';
  assert.deepEqual(parseModelJson(fenced), { suitability: { verdict: 'Suitable' } });

  const withPreamble = 'Here is the JSON:\n{"diagnosis":"Healthy","confidence":"High"}\nDone.';
  assert.deepEqual(parseModelJson(withPreamble), { diagnosis: 'Healthy', confidence: 'High' });

  assert.throws(() => parseModelJson('not json at all'), SyntaxError);
});

test('formatGeminiApiError maps invalid key, quota, not found, and transient errors cleanly', () => {
  const invalidKey = formatGeminiApiError(
    new Error(
      '{"error":{"code":400,"message":"API key not valid. Please pass a valid API key.","status":"INVALID_ARGUMENT"}}',
    ),
  );
  assert.equal(invalidKey.status, 403);
  assert.match(invalidKey.message, /Settings > Secrets/);

  const quota = formatGeminiApiError(
    new Error('{"error":{"code":429,"message":"Quota exceeded","status":"RESOURCE_EXHAUSTED"}}'),
  );
  assert.equal(quota.status, 429);
  assert.match(quota.message, /limit reached/i);

  const busy = formatGeminiApiError(new Error('503 Service UNAVAILABLE'));
  assert.equal(busy.status, 503);
  assert.match(busy.message, /temporarily busy/i);

  const notFound = formatGeminiApiError(
    new Error('{"error":{"code":404,"message":"Model not found","status":"NOT_FOUND"}}'),
  );
  assert.equal(notFound.status, 404);
});

test('normalizeAdvisoryResponse fills safe defaults for partial objects and validates enums', () => {
  const normalized = normalizeAdvisoryResponse(
    {
      suitability: { verdict: 'InvalidEnum', reason: 'Good growth window.' },
      soilNutrientPlan: { npkSplitPlan: ['Basal DAP'] },
      irrigationSprayPlan: { sprayStatus: 'Unknown' },
      pestDiseaseWatch: { riskLevel: 'High', watchItems: ['Whitefly'] },
    },
    'Hold Spraying',
  );

  assert.equal(normalized.suitability.verdict, 'Moderate Risk');
  assert.equal(normalized.irrigationSprayPlan.sprayStatus, 'Hold Spraying');
  assert.equal(normalized.pestDiseaseWatch.riskLevel, 'High');
  assert.deepEqual(normalized.soilNutrientPlan.npkSplitPlan, ['Basal DAP']);
  assert.ok(normalized.pestDiseaseWatch.kvkDisclaimer.includes('KVK'));
});

test('normalizeScanCropResponse clamps confidencePercent and ensures arrays', () => {
  const normalized = normalizeScanCropResponse(
    {
      cropName: 'Cotton',
      diagnosis: 'Bacterial Blight',
      confidence: 'High',
      confidencePercent: 140,
      visibleSymptoms: ['Angular spots'],
    },
    'Cotton',
  );

  assert.equal(normalized.confidence, 'High');
  assert.equal(normalized.confidencePercent, 100);
  assert.deepEqual(normalized.visibleSymptoms, ['Angular spots']);
  assert.ok(Array.isArray(normalized.organicAction) && normalized.organicAction.length > 0);
  assert.ok(Array.isArray(normalized.followUpQuestions));
});
