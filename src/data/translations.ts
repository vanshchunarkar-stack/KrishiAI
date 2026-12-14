import type { CropStage, Language, SymptomTag } from '../types/krishi';

export interface UIStrings {
  brandSubtitle: string;
  liveBadge: string;
  tabAdvisory: string;
  tabScan: string;
  heroEyebrow: string;
  detectGps: string;
  detectingGps: string;
  changePlace: string;
  closeSearch: string;
  searchLocationPlaceholder: string;
  searchButton: string;
  quickDistricts: string;
  cropSearchTitle: string;
  cropSearchPlaceholder: string;
  cropStageLabel: string;
  liveCropBadge: string;
  readMoreReference: string;
  popularCrops: string;
  telemetryTitle: string;
  telemetrySubtitle: string;
  tempLabel: string;
  humidityLabel: string;
  windLabel: string;
  rainNowLabel: string;
  soilTempLabel: string;
  et0Label: string;
  topsoilMoisture: string;
  rootZoneMoisture: string;
  soilCardTitle: string;
  soilEstimatedBadge: string;
  soilCustomBadge: string;
  editSoilCard: string;
  resetSoilCard: string;
  soilTexture: string;
  soilPh: string;
  organicCarbon: string;
  npkBaseline: string;
  phAcidic: string;
  phOptimal: string;
  phAlkaline: string;
  applySoilCard: string;
  nitrogenLabel: string;
  advisorySectionTitle: string;
  regenerateAdvisory: string;
  generatingAdvisory: string;
  cardSuitability: string;
  cardSoilNutrient: string;
  cardIrrigationSpray: string;
  cardPestWatch: string;
  idealPh: string;
  idealTemp: string;
  waterNeed: string;
  phAmendmentLabel: string;
  organicCarbonLabel: string;
  npkPlanLabel: string;
  irrigationScheduleLabel: string;
  preventiveStepsLabel: string;
  forecastChartTitle: string;
  forecastChartSubtitle: string;
  maxTempSeries: string;
  rainProbSeries: string;
  scanTitle: string;
  scanSubtitle: string;
  takePhoto: string;
  uploadPhoto: string;
  optionalCropLabel: string;
  optionalCropPlaceholder: string;
  symptomChipsLabel: string;
  analyzeCropCta: string;
  analyzingCrop: string;
  instantSamplesTitle: string;
  instantSamplesHint: string;
  diagnosisHeader: string;
  visibleSymptomsTitle: string;
  organicActionTitle: string;
  chemicalGuidanceTitle: string;
  followUpTitle: string;
  tryAnotherPhoto: string;
  signInGoogle: string;
  signingIn: string;
  signOut: string;
  profileSynced: string;
  saveScanCta: string;
  scanSaved: string;
  savedScansTitle: string;
  signInToSaveScans: string;
  stageLabels: Record<CropStage, string>;
  symptomLabels: Record<SymptomTag, string>;
}

export const TRANSLATIONS: Record<Language, UIStrings> = {
  en: {
    brandSubtitle: 'Agri Advisory',
    liveBadge: 'Live',
    tabAdvisory: 'Advisory',
    tabScan: 'Scan Crop',
    heroEyebrow: 'Active Farm Coordinates',
    detectGps: 'Detect Farm GPS',
    detectingGps: 'Locating...',
    changePlace: 'Change Place',
    closeSearch: 'Hide Search',
    searchLocationPlaceholder: 'Search village, taluka, city or district...',
    searchButton: 'Search',
    quickDistricts: 'Quick Indian Districts',
    cropSearchTitle: 'Search Any Crop Worldwide',
    cropSearchPlaceholder: 'Type crop or local name (e.g. Kapas, Tur, Kanda, Santra, Wheat...)',
    cropStageLabel: 'Current Crop Stage',
    liveCropBadge: 'Live Internet Crop Data',
    readMoreReference: 'Wikipedia Reference',
    popularCrops: 'Quick Picks',
    telemetryTitle: 'Live Weather & Soil Telemetry',
    telemetrySubtitle: 'Hyperlocal Open-Meteo readings updated for active coordinates',
    tempLabel: 'Air Temp',
    humidityLabel: 'Humidity',
    windLabel: 'Wind Speed',
    rainNowLabel: 'Precipitation',
    soilTempLabel: 'Soil Temp (0 cm)',
    et0Label: 'Today ET₀',
    topsoilMoisture: 'Topsoil Moisture (0–1 cm)',
    rootZoneMoisture: 'Root-Zone Moisture (9–27 cm)',
    soilCardTitle: 'Location Soil Profile',
    soilEstimatedBadge: 'Estimated from public regional soil data',
    soilCustomBadge: 'Custom Soil Health Card applied',
    editSoilCard: 'Edit Soil Card',
    resetSoilCard: 'Reset Estimate',
    soilTexture: 'Soil Texture',
    soilPh: 'Soil pH',
    organicCarbon: 'Organic Carbon',
    npkBaseline: 'N–P–K Baseline',
    phAcidic: '4.5 Acidic',
    phOptimal: '6.5–7.5 Optimal',
    phAlkaline: '9.5 Alkaline',
    applySoilCard: 'Apply & Recalculate',
    nitrogenLabel: 'Available Nitrogen',
    advisorySectionTitle: 'AI Crop Advisory',
    regenerateAdvisory: 'Refresh Advisory',
    generatingAdvisory: 'Updating advisory...',
    cardSuitability: 'Crop Suitability Verdict',
    cardSoilNutrient: 'Soil & Nutrient Plan',
    cardIrrigationSpray: '7-Day Irrigation & Spray Plan',
    cardPestWatch: 'Pest & Disease Risk Watch',
    idealPh: 'Ideal pH',
    idealTemp: 'Ideal Temp',
    waterNeed: 'Water Need',
    phAmendmentLabel: 'pH Amendment',
    organicCarbonLabel: 'Organic Matter',
    npkPlanLabel: 'Split N-P-K Guidance',
    irrigationScheduleLabel: 'Irrigation Schedule',
    preventiveStepsLabel: 'Preventive Watch',
    forecastChartTitle: '7-Day Temperature & Rain Probability',
    forecastChartSubtitle: 'Daily max temperature (°C) alongside peak rain chance (%)',
    maxTempSeries: 'Max Temp (°C)',
    rainProbSeries: 'Rain Prob (%)',
    scanTitle: 'Visual Crop Health Scanner',
    scanSubtitle: 'Capture or upload a close-up leaf or stem photo for instant multimodal diagnosis',
    takePhoto: 'Open Camera',
    uploadPhoto: 'Upload Photo',
    optionalCropLabel: 'Crop Name (Optional)',
    optionalCropPlaceholder: 'e.g. Cotton, Tomato, Wheat...',
    symptomChipsLabel: 'Observed Symptoms (Optional)',
    analyzeCropCta: 'Diagnose Leaf Photo',
    analyzingCrop: 'Inspecting leaf symptoms...',
    instantSamplesTitle: 'Instant Field Sample Cases',
    instantSamplesHint: 'Tap any real leaf specimen to test instant AI diagnosis',
    diagnosisHeader: 'AI Field Diagnosis Report',
    visibleSymptomsTitle: 'Visible Symptoms',
    organicActionTitle: 'Immediate Organic / Low-Cost Action',
    chemicalGuidanceTitle: 'Targeted Chemical Guidance',
    followUpTitle: 'Quick Follow-Up Checks',
    tryAnotherPhoto: 'Scan Another Leaf',
    signInGoogle: 'Sign in',
    signingIn: 'Signing in...',
    signOut: 'Sign out',
    profileSynced: 'Farm profile synced to Google account',
    saveScanCta: 'Save to Farm History',
    scanSaved: 'Saved to History',
    savedScansTitle: 'Recent Saved Scans',
    signInToSaveScans: 'Sign in with Google to save scan history and sync your Soil Health Card across devices.',
    stageLabels: {
      'Pre-Sowing': 'Pre-Sowing',
      Sowing: 'Sowing',
      Vegetative: 'Vegetative',
      Flowering: 'Flowering',
      'Fruiting/Pod Filling': 'Fruiting / Pod Filling',
      Harvest: 'Harvest',
    },
    symptomLabels: {
      'Brown/Black Spots': 'Brown/Black Spots',
      'Leaf Yellowing': 'Leaf Yellowing',
      'Leaf Curling': 'Leaf Curling',
      'Chewed Holes / Pests': 'Chewed Holes / Pests',
    },
  },
  hi: {
    brandSubtitle: 'कृषि सलाहकार',
    liveBadge: 'लाइव',
    tabAdvisory: 'सलाह (Advisory)',
    tabScan: 'फसल स्कैन',
    heroEyebrow: 'सक्रिय खेत स्थान',
    detectGps: 'खेत GPS खोजें',
    detectingGps: 'स्थान खोजा जा रहा...',
    changePlace: 'स्थान बदलें',
    closeSearch: 'खोज बंद करें',
    searchLocationPlaceholder: 'गाँव, तहसील, शहर या जिला खोजें...',
    searchButton: 'खोजें',
    quickDistricts: 'प्रमुख भारतीय जिले',
    cropSearchTitle: 'कोई भी फसल खोजें',
    cropSearchPlaceholder: 'फसल या स्थानीय नाम लिखें (जैसे कपास, तूर, कांदा, संतरा, गेहूं...)',
    cropStageLabel: 'वर्तमान फसल अवस्था',
    liveCropBadge: 'लाइव इंटरनेट फसल डेटा',
    readMoreReference: 'विकिपीडिया संदर्भ',
    popularCrops: 'त्वरित चयन',
    telemetryTitle: 'लाइव मौसम और मिट्टी नमी डेटा',
    telemetrySubtitle: 'सक्रिय स्थान के लिए ताज़ा Open-Meteo मौसम व मिट्टी रीडिंग',
    tempLabel: 'वायु तापमान',
    humidityLabel: 'नमी (Humidity)',
    windLabel: 'हवा की गति',
    rainNowLabel: 'वर्षा',
    soilTempLabel: 'मिट्टी तापमान',
    et0Label: 'आज ET₀',
    topsoilMoisture: 'ऊपरी मिट्टी नमी (0–1 सेमी)',
    rootZoneMoisture: 'जड़ क्षेत्र नमी (9–27 सेमी)',
    soilCardTitle: 'क्षेत्रीय मिट्टी प्रोफ़ाइल',
    soilEstimatedBadge: 'सार्वजनिक क्षेत्रीय मिट्टी डेटा से अनुमानित',
    soilCustomBadge: 'सॉइल हेल्थ कार्ड मान लागू',
    editSoilCard: 'सॉइल कार्ड संपादित करें',
    resetSoilCard: 'अनुमान रीसेट करें',
    soilTexture: 'मिट्टी का प्रकार',
    soilPh: 'मिट्टी pH',
    organicCarbon: 'जैविक कार्बन',
    npkBaseline: 'N–P–K आधार स्तर',
    phAcidic: '4.5 अम्लीय',
    phOptimal: '6.5–7.5 आदर्श',
    phAlkaline: '9.5 क्षारीय',
    applySoilCard: 'लागू करें व सलाह अपडेट करें',
    nitrogenLabel: 'उपलब्ध नाइट्रोजन',
    advisorySectionTitle: 'AI कृषि सलाह',
    regenerateAdvisory: 'सलाह ताज़ा करें',
    generatingAdvisory: 'सलाह तैयार हो रही है...',
    cardSuitability: 'फसल उपयुक्तता निष्कर्ष',
    cardSoilNutrient: 'मिट्टी व पोषक तत्व योजना',
    cardIrrigationSpray: '7-दिन सिंचाई व छिड़काव योजना',
    cardPestWatch: 'कीट व रोग जोखिम चेतावनी',
    idealPh: 'आदर्श pH',
    idealTemp: 'आदर्श तापमान',
    waterNeed: 'पानी की जरूरत',
    phAmendmentLabel: 'pH सुधार',
    organicCarbonLabel: 'जैविक पदार्थ',
    npkPlanLabel: 'विभाजित N-P-K खुराक',
    irrigationScheduleLabel: 'सिंचाई समय-सारिणी',
    preventiveStepsLabel: 'बचाव के उपाय',
    forecastChartTitle: '7-दिन अधिकतम तापमान व वर्षा संभावना',
    forecastChartSubtitle: 'दैनिक अधिकतम तापमान (°C) और वर्षा संभावना (%)',
    maxTempSeries: 'अधिकतम तापमान (°C)',
    rainProbSeries: 'वर्षा संभावना (%)',
    scanTitle: 'फसल पत्ती स्वास्थ्य स्कैनर',
    scanSubtitle: 'तुरंत AI रोग पहचान के लिए पत्ती या तने की साफ फोटो लें या अपलोड करें',
    takePhoto: 'कैमरा खोलें',
    uploadPhoto: 'फोटो अपलोड करें',
    optionalCropLabel: 'फसल का नाम (वैकल्पिक)',
    optionalCropPlaceholder: 'जैसे कपास, टमाटर, गेहूं...',
    symptomChipsLabel: 'दिखने वाले लक्षण (वैकल्पिक)',
    analyzeCropCta: 'फोटो की जांच करें',
    analyzingCrop: 'पत्ती लक्षणों का विश्लेषण...',
    instantSamplesTitle: 'त्वरित परीक्षण नमूने',
    instantSamplesHint: 'तुरंत AI जांच देखने के लिए किसी भी नमूने पर टैप करें',
    diagnosisHeader: 'AI फसल निदान रिपोर्ट',
    visibleSymptomsTitle: 'दिखाई देने वाले लक्षण',
    organicActionTitle: 'तत्काल जैविक / कम लागत उपाय',
    chemicalGuidanceTitle: 'लक्षित रासायनिक मार्गदर्शन',
    followUpTitle: 'अतिरिक्त जांच प्रश्न',
    tryAnotherPhoto: 'नई फोटो स्कैन करें',
    signInGoogle: 'साइन इन',
    signingIn: 'लॉगिन हो रहा...',
    signOut: 'साइन आउट',
    profileSynced: 'खेत प्रोफ़ाइल Google खाते से सिंक है',
    saveScanCta: 'इतिहास में सहेजें',
    scanSaved: 'सहेजा गया',
    savedScansTitle: 'सहेजे गए हालिया स्कैन',
    signInToSaveScans: 'स्कैन इतिहास और सॉइल हेल्थ कार्ड सहेजने के लिए Google से साइन इन करें।',
    stageLabels: {
      'Pre-Sowing': 'बुवाई पूर्व',
      Sowing: 'बुवाई',
      Vegetative: 'वानस्पतिक वृद्धि',
      Flowering: 'फूल अवस्था',
      'Fruiting/Pod Filling': 'फल / फली भराव',
      Harvest: 'कटाई अवस्था',
    },
    symptomLabels: {
      'Brown/Black Spots': 'भूरे/काले धब्बे',
      'Leaf Yellowing': 'पत्तियों का पीलापन',
      'Leaf Curling': 'पत्तियों का मुड़ना',
      'Chewed Holes / Pests': 'छेद / कीट नुकसान',
    },
  },
  mr: {
    brandSubtitle: 'कृषी सल्लागार',
    liveBadge: 'लाइव्ह',
    tabAdvisory: 'सल्ला (Advisory)',
    tabScan: 'पीक स्कॅन',
    heroEyebrow: 'सक्रिय शेत स्थान',
    detectGps: 'शेत GPS शोधा',
    detectingGps: 'स्थान शोधत आहे...',
    changePlace: 'ठिकाण बदला',
    closeSearch: 'शोध बंद करा',
    searchLocationPlaceholder: 'गाव, तालुका, शहर किंवा जिल्हा शोधा...',
    searchButton: 'शोधा',
    quickDistricts: 'प्रमुख भारतीय जिल्हे',
    cropSearchTitle: 'कोणतेही पीक शोधा',
    cropSearchPlaceholder: 'पीक किंवा स्थानिक नाव लिहा (उदा. कापूस, तूर, कांदा, संत्रा, गहू...)',
    cropStageLabel: 'सध्याची पीक अवस्था',
    liveCropBadge: 'लाइव्ह इंटरनेट पीक माहिती',
    readMoreReference: 'विकिपीडिया संदर्भ',
    popularCrops: 'त्वरित निवड',
    telemetryTitle: 'लाइव्ह हवामान व माती ओलावा',
    telemetrySubtitle: 'सक्रिय स्थानासाठी ताजी Open-Meteo हवामान व जमिनीची माहिती',
    tempLabel: 'हवा तापमान',
    humidityLabel: 'आर्द्रता',
    windLabel: 'वाऱ्याचा वेग',
    rainNowLabel: 'पाऊस',
    soilTempLabel: 'माती तापमान',
    et0Label: 'आज ET₀',
    topsoilMoisture: 'वरच्या थरातील ओलावा (0–1 सेमी)',
    rootZoneMoisture: 'मुळांच्या क्षेत्रातील ओलावा (9–27 सेमी)',
    soilCardTitle: 'स्थानिक माती प्रोफाइल',
    soilEstimatedBadge: 'सार्वजनिक प्रादेशिक माती डेटावरून अंदाजित',
    soilCustomBadge: 'सॉइल हेल्थ कार्ड मूल्ये लागू',
    editSoilCard: 'माती कार्ड संपादित करा',
    resetSoilCard: 'अंदाज रीसेट करा',
    soilTexture: 'मातीचा पोत',
    soilPh: 'मातीचा pH',
    organicCarbon: 'सेंद्रिय कर्ब',
    npkBaseline: 'N–P–K पातळी',
    phAcidic: '4.5 आम्लधर्मी',
    phOptimal: '6.5–7.5 आदर्श',
    phAlkaline: '9.5 अल्कधर्मी',
    applySoilCard: 'लागू करा व सल्ला अद्ययावत करा',
    nitrogenLabel: 'उपलब्ध नत्र (Nitrogen)',
    advisorySectionTitle: 'AI पीक सल्ला',
    regenerateAdvisory: 'सल्ला ताजा करा',
    generatingAdvisory: 'सल्ला तयार होत आहे...',
    cardSuitability: 'पीक अनुकूलता निष्कर्ष',
    cardSoilNutrient: 'माती व अन्नद्रव्य नियोजन',
    cardIrrigationSpray: '7-दिवस सिंचन व फवारणी नियोजन',
    cardPestWatch: 'कीड व रोग धोका सूचना',
    idealPh: 'आदर्श pH',
    idealTemp: 'आदर्श तापमान',
    waterNeed: 'पाण्याची गरज',
    phAmendmentLabel: 'pH सुधारणा',
    organicCarbonLabel: 'सेंद्रिय पदार्थ',
    npkPlanLabel: 'विभागून N-P-K मात्रा',
    irrigationScheduleLabel: 'सिंचन वेळापत्रक',
    preventiveStepsLabel: 'प्रतिबंधात्मक उपाय',
    forecastChartTitle: '7-दिवस कमाल तापमान व पाऊस शक्यता',
    forecastChartSubtitle: 'दैनिक कमाल तापमान (°C) आणि पावसाची शक्यता (%)',
    maxTempSeries: 'कमाल तापमान (°C)',
    rainProbSeries: 'पाऊस शक्यता (%)',
    scanTitle: 'पीक पान आरोग्य स्कॅनर',
    scanSubtitle: 'त्वरित AI रोग तपासणीसाठी पानाचा किंवा खोडाचा स्पष्ट फोटो घ्या किंवा अपलोड करा',
    takePhoto: 'कॅमेरा उघडा',
    uploadPhoto: 'फोटो अपलोड करा',
    optionalCropLabel: 'पिकाचे नाव (ऐच्छिक)',
    optionalCropPlaceholder: 'उदा. कापूस, टोमॅटो, गहू...',
    symptomChipsLabel: 'दिसणारी लक्षणे (ऐच्छिक)',
    analyzeCropCta: 'पानाची तपासणी करा',
    analyzingCrop: 'लक्षणांचे विश्लेषण सुरू आहे...',
    instantSamplesTitle: 'त्वरित नमुना प्रकरणे',
    instantSamplesHint: 'त्वरित AI निदान पाहण्यासाठी कोणत्याही नमुन्यावर टॅप करा',
    diagnosisHeader: 'AI पीक निदान अहवाल',
    visibleSymptomsTitle: 'दिसणारी लक्षणे',
    organicActionTitle: 'तात्काळ सेंद्रिय / कमी खर्चाचा उपाय',
    chemicalGuidanceTitle: 'लक्ष्यित रासायनिक मार्गदर्शन',
    followUpTitle: 'अतिरिक्त तपासणी प्रश्न',
    tryAnotherPhoto: 'नवीन फोटो स्कॅन करा',
    signInGoogle: 'साइन इन',
    signingIn: 'लॉगिन सुरू...',
    signOut: 'साइन आउट',
    profileSynced: 'शेत प्रोफाइल Google खात्याशी सिंक आहे',
    saveScanCta: 'इतिहासात जतन करा',
    scanSaved: 'जतन झाले',
    savedScansTitle: 'जतन केलेले अलीकडील स्कॅन',
    signInToSaveScans: 'स्कॅन इतिहास आणि माती कार्ड जतन करण्यासाठी Google ने साइन इन करा.',
    stageLabels: {
      'Pre-Sowing': 'पेरणीपूर्व',
      Sowing: 'पेरणी',
      Vegetative: 'वाढीची अवस्था',
      Flowering: 'फुलोरा अवस्था',
      'Fruiting/Pod Filling': 'फळ / शेंगा भरणे',
      Harvest: 'काढणी अवस्था',
    },
    symptomLabels: {
      'Brown/Black Spots': 'तपकिरी/काळे ठिपके',
      'Leaf Yellowing': 'पाने पिवळी पडणे',
      'Leaf Curling': 'पाने मुरडणे',
      'Chewed Holes / Pests': 'छिद्रे / कीड प्रादुर्भाव',
    },
  },
};
