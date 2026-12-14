import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  BLUEPRINT_LIMITS,
  buildSafeCropScanPayload,
  buildSafeFarmerProfilePayload,
  isValidFirestoreDocId,
} from './src/utils/profilePayload';

const rulesSource = fs.readFileSync('firestore.rules', 'utf8');

test('firestore.rules includes default-deny safety net and verified owner gates', () => {
  assert.match(rulesSource, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rulesSource, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesSource, /allow list: if false;/);
  assert.match(rulesSource, /exists\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)/);
  assert.match(rulesSource, /resource\.data\.uid == request\.auth\.uid/);
  assert.match(rulesSource, /affectedKeys\(\)\.hasOnly/);
});

test('Dirty Dozen ID poisoning payloads fail isValidFirestoreDocId', () => {
  assert.equal(isValidFirestoreDocId('user_abc-123'), true);
  assert.equal(isValidFirestoreDocId('../../etc/passwd'), false);
  assert.equal(isValidFirestoreDocId('bad$id'), false);
  assert.equal(isValidFirestoreDocId('a'.repeat(129)), false);
  assert.equal(isValidFirestoreDocId(''), false);
});

test('buildSafeFarmerProfilePayload enforces blueprint string lengths and numeric bounds', () => {
  const payload = buildSafeFarmerProfilePayload({
    uid: 'farmer_01',
    displayName: 'A'.repeat(250),
    email: 'farmer@example.com',
    language: 'en',
    selectedCrop: 'Cotton'.repeat(40),
    growthStage: 'Flowering',
    location: {
      name: 'N'.repeat(250),
      villageOrCity: 'Nagpur',
      district: 'Nagpur',
      state: 'Maharashtra',
      country: 'India',
      lat: 120,
      lon: -210,
      source: 'preset',
    },
    soil: {
      texture: 'Black Cotton Soil',
      ph: 14.5,
      organicCarbonPct: 9.2,
      nitrogen: 'Low',
      phosphorus: 'Medium',
      potassium: 'High',
      regionLabel: 'Deccan',
      isCustomOverride: true,
    },
  });

  assert.equal(payload.displayName.length, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
  assert.equal(payload.selectedCrop.length, BLUEPRINT_LIMITS.SELECTED_CROP_MAX);
  assert.equal(payload.locationName.length, BLUEPRINT_LIMITS.LOCATION_NAME_MAX);
  assert.equal(payload.locationLat, 90);
  assert.equal(payload.locationLon, -180);
  assert.equal(payload.soilPh, BLUEPRINT_LIMITS.SOIL_PH_MAX);
  assert.equal(payload.soilOrganicCarbonPct, BLUEPRINT_LIMITS.SOIL_OC_MAX);
});

test('buildSafeCropScanPayload caps symptoms array and summary sizes', () => {
  const payload = buildSafeCropScanPayload('farmer_01', {
    cropName: 'Cotton',
    diagnosis: 'Bacterial Blight',
    confidence: 'High',
    confidencePercent: 140,
    imageQualityOk: true,
    visibleSymptoms: Array.from({ length: 12 }, (_, i) => `Symptom ${i + 1}`),
    organicAction: ['Action '.repeat(100)],
    chemicalGuidance: 'Copper oxychloride',
    kvkDisclaimer: 'Consult KVK',
    followUpQuestions: [],
  });

  assert.equal(payload.confidencePercent, 100);
  assert.equal(payload.symptoms.length, BLUEPRINT_LIMITS.SCAN_SYMPTOMS_MAX_COUNT);
  assert.ok(payload.organicSummary.length <= BLUEPRINT_LIMITS.SCAN_ORGANIC_SUMMARY_MAX);
});
