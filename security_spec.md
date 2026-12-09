# KothaKatha Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Identity & Email Verification**: Every read and write requires an authenticated Firebase user with `request.auth.token.email_verified == true`.
2. **PII Isolation**: `/users/{userId}` stores the user's verified Gmail address (`email`), `displayName`, and `photoURL`. Only the owner (`request.auth.uid == userId`) can `get`, `create`, or `update` their own profile. Collection listing on `/users` is permanently denied.
3. **Master Gate (Relational Sync)**: Every story under `/users/{userId}/stories/{storyId}` belongs strictly to the parent `/users/{userId}` document. Access requires that the parent `/users/{userId}` document exists and its `ownerId == request.auth.uid`.
4. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` (and `email` on `UserProfile`) can never be altered after creation. `createdAt` and `updatedAt` must equal `request.time` on create; `updatedAt` must equal `request.time` on update.
5. **Volumetric Bounds & Enum Integrity**: Every string has strict min/max length bounds synced with `firebase-blueprint.json`. Document IDs match `^[a-zA-Z0-9_-]+$` and `<= 128` chars. Models and voices are strictly allowlisted (`gemini-3.8-flash-lite-tts`, `gemini-3.8-flash-tts`; `Kore`, `Zephyr`, `Charon`, `Puck`, `Fenrir`). Dialogue mode requires `gemini-3.8-flash-tts`.
6. **Zero Shadow Fields**: Both `create` (`hasAll` + `hasOnly`) and `update` (`affectedKeys().hasOnly(...)`) reject any undeclared or unauthorized fields.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Adversarial Payload / Condition | Expected |
|---|---|---|---|---|
| 1 | Unauthenticated Read | `/users/u1/stories/s1` | `auth = null` | PERMISSION_DENIED |
| 2 | Unverified Email Spoof | `/users/u1` | `auth = { uid: "u1", token: { email_verified: false } }` | PERMISSION_DENIED |
| 3 | Cross-User PII Theft | `/users/victim` | `auth.uid = "attacker"`, `get` | PERMISSION_DENIED |
| 4 | Blanket Collection List | `/users` | `auth.uid = "u1"`, `list` | PERMISSION_DENIED |
| 5 | Identity Spoofing on Create | `/users/u1/stories/s1` | `ownerId: "victim"` while `auth.uid = "u1"` | PERMISSION_DENIED |
| 6 | Shadow Field Injection (Create) | `/users/u1` | Valid profile + `isAdmin: true` | PERMISSION_DENIED |
| 7 | Shadow Field Injection (Update) | `/users/u1/stories/s1` | Valid update + `role: "admin"` | PERMISSION_DENIED |
| 8 | Immutable Field Tampering | `/users/u1/stories/s1` | Update changing `createdAt` or `ownerId` | PERMISSION_DENIED |
| 9 | Client Timestamp Forgery | `/users/u1/stories/s1` | Create with `createdAt: Timestamp(2020-01-01)` != `request.time` | PERMISSION_DENIED |
| 10 | Resource Poisoning (1MB Script) | `/users/u1/stories/s1` | `scriptText` length `> 12000` chars | PERMISSION_DENIED |
| 11 | ID Poisoning | `/users/u1/stories/bad$$id!@#` | Document ID failing `^[a-zA-Z0-9_-]+$` | PERMISSION_DENIED |
| 12 | Orphaned Story Write & Invalid Model | `/users/ghost/stories/s1` | Parent `/users/ghost` missing OR `mode: "dialogue"` with `model: "gemini-3.8-flash-lite-tts"` | PERMISSION_DENIED |
