# KrishiAI Firestore Security Specification

## 1. Data Invariants
1. **Verified Ownership Only**: Every document under `/users/{userId}` and `/users/{userId}/scans/{scanId}` is strictly owned by `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
2. **PII Isolation**: `/users/{userId}` contains `email` (PII). Collection listing on `/users` is strictly denied (`allow list: if false`), and `get` is strictly restricted to the verified owner.
3. **Master Gate**: A `CropScanRecord` under `/users/{userId}/scans/{scanId}` cannot be created or accessed unless its parent `/users/{userId}` profile document exists.
4. **Strict Keys & No Shadow Fields**: Both `create` and `update` enforce exact schema key sets (`hasAll`/`hasOnly` on create; named action `affectedKeys().hasOnly(...)` on update).
5. **Temporal Integrity & Immutability**: `createdAt` must equal `request.time` on create and is immutable on update. `uid` is immutable on update. `updatedAt` must equal `request.time`.
6. **Bounded Resource Sizes**: Every string has an explicit `.size()` upper bound matching `firebase-blueprint.json`, IDs match `^[a-zA-Z0-9_\-]+$`, and `symptoms` arrays are capped at 6 items with element type validation.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Identity Spoofing on Create**: User `uid_A` creates `/users/uid_A` with `{"uid": "uid_B", ...}`.
2. **Shadow Field Injection (Ghost Field)**: User `uid_A` creates or updates `/users/uid_A` including `{"isAdmin": true}` or `{"role": "superadmin"}`.
3. **Unverified Email Spoofing**: Request with `auth.uid == "uid_A"` and `auth.token.email_verified == false` attempts read/write on `/users/uid_A`.
4. **Cross-User PII Read**: Authenticated verified user `uid_B` attempts `get` on `/users/uid_A` or `list` on `/users`.
5. **Document ID Poisoning**: User attempts to create `/users/uid_A/scans/../../malicious$id` or a 200-char junk ID.
6. **Denial-of-Wallet Oversized String**: User creates scan with `organicSummary` > 400 characters or `cropName` > 100 characters.
7. **Immutable Field Tampering**: User updates `/users/uid_A` attempting to change `createdAt` or `uid`.
8. **Timestamp Forgery**: User creates `/users/uid_A` or `/users/uid_A/scans/scan_1` with a client-supplied past/future timestamp instead of `request.time`.
9. **Array Flooding / Type Poisoning**: User creates scan with `symptoms` containing 15 entries or non-string entries (`[123]`).
10. **Cross-User Scan List Scraping**: User `uid_B` attempts `list` on `/users/uid_A/scans`.
11. **Orphaned Subcollection Write**: User `uid_A` attempts to create `/users/uid_A/scans/scan_1` before `/users/uid_A` exists.
12. **Enum & Numeric Range Poisoning**: User updates `/users/uid_A` with `soilPh: 18.0`, `language: "fr"`, or `soilNitrogen: "Extreme"`.
