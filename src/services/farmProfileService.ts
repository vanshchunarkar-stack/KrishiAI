import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type {
  CropStage,
  Language,
  LocationInfo,
  NitrogenLevel,
  ScanCropResult,
  SoilProfile,
} from '../types/krishi';
import {
  buildSafeCropScanPayload,
  buildSafeFarmerProfilePayload,
  isValidFirestoreDocId,
} from '../utils/profilePayload';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface SavedFarmerProfile {
  uid: string;
  displayName: string;
  email: string;
  language: Language;
  selectedCrop: string;
  growthStage: CropStage;
  locationName: string;
  locationDistrict: string;
  locationState: string;
  locationLat: number;
  locationLon: number;
  hasSoilOverride: boolean;
  soilTexture: string;
  soilPh: number;
  soilNitrogen: NitrogenLevel;
  soilOrganicCarbonPct: number;
}

export interface SavedCropScan {
  id: string;
  uid: string;
  cropName: string;
  diagnosis: string;
  confidence: 'High' | 'Medium' | 'Low';
  confidencePercent: number;
  symptoms: string[];
  organicSummary: string;
  createdAtIso: string;
}

export async function loadFarmerProfile(user: User): Promise<SavedFarmerProfile | null> {
  if (!user.uid || !isValidFirestoreDocId(user.uid)) return null;
  const path = `users/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid ?? user.uid),
      displayName: String(data.displayName ?? user.displayName ?? 'Farmer'),
      email: String(data.email ?? user.email ?? ''),
      language: (data.language as Language) || 'en',
      selectedCrop: String(data.selectedCrop ?? 'Cotton'),
      growthStage: (data.growthStage as CropStage) || 'Vegetative',
      locationName: String(data.locationName ?? 'Nagpur, Maharashtra'),
      locationDistrict: String(data.locationDistrict ?? 'Nagpur'),
      locationState: String(data.locationState ?? ''),
      locationLat: Number(data.locationLat ?? 21.1458),
      locationLon: Number(data.locationLon ?? 79.0882),
      hasSoilOverride: Boolean(data.hasSoilOverride),
      soilTexture: String(data.soilTexture ?? 'Black Cotton Soil (Vertisol Clay)'),
      soilPh: Number(data.soilPh ?? 7.5),
      soilNitrogen: (data.soilNitrogen as NitrogenLevel) || 'Low',
      soilOrganicCarbonPct: Number(data.soilOrganicCarbonPct ?? 0.56),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveFarmerProfile(args: {
  user: User;
  language: Language;
  selectedCrop: string;
  growthStage: CropStage;
  location: LocationInfo;
  soil: SoilProfile;
  existsAlready: boolean;
}): Promise<void> {
  const { user, existsAlready } = args;
  if (!user.uid || !user.email || !isValidFirestoreDocId(user.uid)) return;

  const path = `users/${user.uid}`;
  const docRef = doc(db, 'users', user.uid);
  const safe = buildSafeFarmerProfilePayload({
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    language: args.language,
    selectedCrop: args.selectedCrop,
    growthStage: args.growthStage,
    location: args.location,
    soil: args.soil,
  });

  if (existsAlready) {
    try {
      await updateDoc(docRef, {
        displayName: safe.displayName,
        language: safe.language,
        selectedCrop: safe.selectedCrop,
        growthStage: safe.growthStage,
        locationName: safe.locationName,
        locationDistrict: safe.locationDistrict,
        locationState: safe.locationState,
        locationLat: safe.locationLat,
        locationLon: safe.locationLon,
        hasSoilOverride: safe.hasSoilOverride,
        soilTexture: safe.soilTexture,
        soilPh: safe.soilPh,
        soilNitrogen: safe.soilNitrogen,
        soilOrganicCarbonPct: safe.soilOrganicCarbonPct,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(docRef, {
        ...safe,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function listFarmerScans(user: User): Promise<SavedCropScan[]> {
  if (!user.uid || !isValidFirestoreDocId(user.uid)) return [];
  const path = `users/${user.uid}/scans`;
  try {
    const q = query(
      collection(db, 'users', user.uid, 'scans'),
      where('uid', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(10),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((item) => {
      const d = item.data();
      const ts = d.createdAt as Timestamp | undefined;
      return {
        id: item.id,
        uid: String(d.uid ?? user.uid),
        cropName: String(d.cropName ?? 'Crop'),
        diagnosis: String(d.diagnosis ?? 'Leaf Inspection'),
        confidence: (d.confidence as 'High' | 'Medium' | 'Low') || 'Medium',
        confidencePercent: Number(d.confidencePercent ?? 75),
        symptoms: Array.isArray(d.symptoms) ? d.symptoms.map(String) : [],
        organicSummary: String(d.organicSummary ?? ''),
        createdAtIso: ts?.toDate ? ts.toDate().toISOString() : new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveFarmerScan(
  user: User,
  scan: ScanCropResult,
): Promise<SavedCropScan | null> {
  if (!user.uid || !isValidFirestoreDocId(user.uid)) return null;
  const scanId = `scan_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `users/${user.uid}/scans/${scanId}`;
  const safe = buildSafeCropScanPayload(user.uid, scan);

  try {
    await setDoc(doc(db, 'users', user.uid, 'scans', scanId), {
      ...safe,
      createdAt: serverTimestamp(),
    });
    return {
      id: scanId,
      ...safe,
      createdAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteFarmerScan(user: User, scanId: string): Promise<void> {
  if (!user.uid || !isValidFirestoreDocId(user.uid) || !isValidFirestoreDocId(scanId)) return;
  const path = `users/${user.uid}/scans/${scanId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'scans', scanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
