import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySoilOverride,
  calculatePhGaugeMetrics,
  classifyTotalNitrogenGPerKg,
  classifyUsdaSoilTexture,
  estimateRegionalSoilProfile,
  evaluateSprayWindow,
  isBotanicalCropArticle,
  matchLocalCropAliases,
  moistureToPercent,
  resolveCropAlias,
  sanitizeExternalUrl,
  scoreCropCandidate,
} from './agronomy';
import type { WeatherTelemetry } from '../types/krishi';

test('resolveCropAlias maps Indian regional crop aliases to canonical crops', () => {
  const tur = resolveCropAlias('Tur');
  assert.equal(tur.canonicalName, 'Pigeon Pea');
  assert.equal(tur.matchedAlias, 'Tur');

  const arhar = resolveCropAlias('arhar');
  assert.equal(arhar.canonicalName, 'Pigeon Pea');

  const kapas = resolveCropAlias('Kapas');
  assert.equal(kapas.canonicalName, 'Cotton');

  const kanda = resolveCropAlias('kanda');
  assert.equal(kanda.canonicalName, 'Onion');

  const santra = resolveCropAlias('Santra');
  assert.equal(santra.canonicalName, 'Orange');
  assert.equal(santra.wikiTitle, 'Orange (fruit)');

  const avocado = resolveCropAlias('hass avocado');
  assert.equal(avocado.canonicalName, 'Hass Avocado');
  assert.equal(avocado.matchedAlias, undefined);
});

test('matchLocalCropAliases returns relevant matches for partial alias typing', () => {
  const matches = matchLocalCropAliases('kan');
  assert.ok(matches.some((m) => m.canonical === 'Onion'));
});

test('estimateRegionalSoilProfile reflects distinct Indian agro-climatic zones', () => {
  const nagpur = estimateRegionalSoilProfile(21.1458, 79.0882, 'Maharashtra', 'Nagpur');
  assert.match(nagpur.texture, /Black Cotton/i);
  assert.equal(nagpur.isCustomOverride, false);

  const ludhiana = estimateRegionalSoilProfile(30.901, 75.8573, 'Punjab', 'Ludhiana');
  assert.match(ludhiana.texture, /Alluvial/i);

  const kerala = estimateRegionalSoilProfile(10.85, 76.27, 'Kerala', 'Thrissur');
  assert.ok(kerala.ph < 6.0);
});

test('calculatePhGaugeMetrics enforces acidic lime and alkaline gypsum rules', () => {
  const acidic = calculatePhGaugeMetrics(5.4);
  assert.equal(acidic.zone, 'Acidic');
  assert.equal(acidic.amendmentRule, 'lime');
  assert.equal(acidic.positionPct, 18);

  const optimal = calculatePhGaugeMetrics(7.0);
  assert.equal(optimal.zone, 'Optimal');
  assert.equal(optimal.amendmentRule, 'maintain');
  assert.equal(optimal.positionPct, 50);

  const alkaline = calculatePhGaugeMetrics(8.8);
  assert.equal(alkaline.zone, 'Alkaline');
  assert.equal(alkaline.amendmentRule, 'gypsum-drainage');
  assert.equal(alkaline.positionPct, 86);

  // Clamping out-of-range inputs
  assert.equal(calculatePhGaugeMetrics(2.0).positionPct, 0);
  assert.equal(calculatePhGaugeMetrics(12.0).positionPct, 100);
});

test('applySoilOverride clamps values and marks profile as custom override', () => {
  const base = estimateRegionalSoilProfile(21.1458, 79.0882, 'Maharashtra', 'Nagpur');
  const updated = applySoilOverride(base, {
    texture: 'Red Clay Loam',
    ph: 5.5,
    nitrogen: 'High',
    organicCarbonPct: 0.92,
  });
  assert.equal(updated.isCustomOverride, true);
  assert.equal(updated.ph, 5.5);
  assert.equal(updated.nitrogen, 'High');
  assert.equal(updated.organicCarbonPct, 0.92);
  assert.equal(updated.texture, 'Red Clay Loam');
});

test('evaluateSprayWindow switches between Spray-Safe and Hold Spraying', () => {
  const calmWeather: WeatherTelemetry = {
    current: {
      temperature: 29,
      humidity: 55,
      precipitation: 0,
      windSpeed: 8,
      soilTemperature: 27,
      soilMoistureTop: 0.22,
      soilMoistureRoot: 0.3,
    },
    daily: [
      {
        date: '2026-12-12',
        dayLabel: 'Today',
        tempMax: 31,
        tempMin: 18,
        precipitationSum: 0,
        precipitationProbMax: 15,
        et0: 4.5,
        windSpeedMax: 12,
      },
      {
        date: '2026-12-13',
        dayLabel: 'Sun',
        tempMax: 32,
        tempMin: 19,
        precipitationSum: 0,
        precipitationProbMax: 20,
        et0: 4.7,
        windSpeedMax: 14,
      },
    ],
    source: 'open-meteo',
    fetchedAt: '2026-12-12T00:00:00Z',
  };

  const safeResult = evaluateSprayWindow(calmWeather);
  assert.equal(safeResult.status, 'Spray-Safe');
  assert.equal(safeResult.maxRainProb48h, 20);

  const rainyWeather: WeatherTelemetry = {
    ...calmWeather,
    daily: [
      { ...calmWeather.daily[0], precipitationProbMax: 72 },
      calmWeather.daily[1],
    ],
  };

  const holdResult = evaluateSprayWindow(rainyWeather);
  assert.equal(holdResult.status, 'Hold Spraying');
  assert.match(holdResult.reason, /72%/);
});

test('moistureToPercent converts volumetric water content to 0-100 scale', () => {
  assert.equal(moistureToPercent(0), 0);
  assert.equal(moistureToPercent(0.225), 50);
  assert.equal(moistureToPercent(0.55), 100);
});

test('sanitizeExternalUrl blocks javascript and data protocols', () => {
  assert.equal(
    sanitizeExternalUrl('https://en.wikipedia.org/wiki/Cotton'),
    'https://en.wikipedia.org/wiki/Cotton',
  );
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>'), undefined);
});

test('resolveCropAlias supports Devanagari Hindi/Marathi and disambiguated crops', () => {
  assert.equal(resolveCropAlias('कांदा').canonicalName, 'Onion');
  assert.equal(resolveCropAlias('गेहूं').canonicalName, 'Wheat');
  assert.equal(resolveCropAlias('कापूस').canonicalName, 'Cotton');
  assert.equal(resolveCropAlias('Bhindi').canonicalName, 'Okra');
  assert.equal(resolveCropAlias('Ragi').canonicalName, 'Finger Millet');
  assert.equal(resolveCropAlias('Kiwi').wikiTitle, 'Kiwifruit');
  assert.equal(resolveCropAlias('Date').wikiTitle, 'Date palm');
});

test('isBotanicalCropArticle filters out tech companies, places, and birds', () => {
  assert.equal(
    isBotanicalCropArticle('Apple Inc.', 'American multinational technology company headquartered in Cupertino.'),
    false,
  );
  assert.equal(
    isBotanicalCropArticle('Orange County, California', 'County in the Los Angeles metropolitan area.'),
    false,
  );
  assert.equal(
    isBotanicalCropArticle('Kiwi (bird)', 'Flightless bird native to New Zealand.'),
    false,
  );
  assert.equal(
    isBotanicalCropArticle('List of U.S. state foods', 'List of state fruits, vegetables, and crops.'),
    false,
  );
  assert.equal(
    isBotanicalCropArticle('Apple', 'An apple is a round, edible fruit produced by an apple tree (Malus domestica).'),
    true,
  );
  assert.equal(
    isBotanicalCropArticle('Kiwifruit', 'Edible berry of several species of woody vines in the genus Actinidia.'),
    true,
  );
  assert.ok(
    scoreCropCandidate('Apple', 'Apple', 'Edible fruit produced by an apple tree') >
      scoreCropCandidate('Apple', 'Apple Inc.', 'Multinational technology company'),
  );
  assert.ok(
    scoreCropCandidate('Apple', 'Herbal tea', 'Infusion or decoction in water of herbs, spices, or plant material') < 20,
  );
});

test('classifyUsdaSoilTexture and classifyTotalNitrogenGPerKg compute accurate classes', () => {
  assert.equal(classifyUsdaSoilTexture(44, 16, 40), 'Silty Clay');
  assert.equal(classifyUsdaSoilTexture(45, 25, 30), 'Clay');
  assert.equal(classifyUsdaSoilTexture(30, 35, 35), 'Clay Loam');
  assert.equal(classifyUsdaSoilTexture(23, 40, 37), 'Loam');
  assert.equal(classifyUsdaSoilTexture(10, 70, 20), 'Sandy Loam');

  assert.equal(classifyTotalNitrogenGPerKg(0.85), 'Low');
  assert.equal(classifyTotalNitrogenGPerKg(1.25), 'Medium');
  assert.equal(classifyTotalNitrogenGPerKg(2.1), 'High');
});

test('estimateRegionalSoilProfile handles international coordinates without mislabeling as India', () => {
  const london = estimateRegionalSoilProfile(51.5074, -0.1278, 'England', 'London');
  assert.doesNotMatch(london.regionLabel, /Indo-Gangetic/i);
  assert.match(london.regionLabel, /Temperate/i);

  const customNpk = applySoilOverride(london, {
    texture: 'Clay Loam',
    ph: 6.8,
    nitrogen: 'Medium',
    phosphorus: 'High',
    potassium: 'Low',
    organicCarbonPct: 1.25,
  });
  assert.equal(customNpk.phosphorus, 'High');
  assert.equal(customNpk.potassium, 'Low');
  assert.equal(customNpk.source, 'soil-card');
});
