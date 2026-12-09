/**
 * Security Rules Specification Verification Suite (Dirty Dozen Adversarial Cases)
 * Mirrors the invariants enforced in firestore.rules and firebase-blueprint.json.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; emailVerified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Read of Story',
    operation: 'get',
    path: '/users/user_a/stories/story_1',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Account Profile Create',
    operation: 'create',
    path: '/users/user_a',
    auth: { uid: 'user_a', emailVerified: false },
    payload: {
      ownerId: 'user_a',
      displayName: 'Spoofed User',
      email: 'spoof@gmail.com',
      preferredModel: 'gemini-3.8-flash-lite-tts',
      preferredVoice: 'Kore',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-User PII Profile Read',
    operation: 'get',
    path: '/users/user_victim',
    auth: { uid: 'user_attacker', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Blanket Users Collection List',
    operation: 'list',
    path: '/users',
    auth: { uid: 'user_a', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Identity Spoofing on Story Create',
    operation: 'create',
    path: '/users/user_a/stories/story_spoof',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      ownerId: 'user_victim',
      title: 'Spoofed Story',
      mode: 'single',
      model: 'gemini-3.8-flash-lite-tts',
      voiceName: 'Kore',
      stylePreset: 'custom',
      stylePrompt: 'Warm narrator',
      scriptText: 'একদিন...',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Shadow Field Injection on User Profile Create',
    operation: 'create',
    path: '/users/user_a',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      ownerId: 'user_a',
      displayName: 'User A',
      email: 'usera@gmail.com',
      preferredModel: 'gemini-3.8-flash-lite-tts',
      preferredVoice: 'Kore',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Shadow Field Injection on Story Update',
    operation: 'update',
    path: '/users/user_a/stories/story_1',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      title: 'Updated Title',
      isVerified: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Immutable ownerId Tampering on Update',
    operation: 'update',
    path: '/users/user_a/stories/story_1',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      ownerId: 'user_b',
      title: 'Hijacked Story',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Forged Backdated Timestamp on Create',
    operation: 'create',
    path: '/users/user_a/stories/story_time',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      ownerId: 'user_a',
      title: 'Backdated Story',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Volumetric Resource Poisoning (>12000 char script)',
    operation: 'create',
    path: '/users/user_a/stories/story_huge',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      ownerId: 'user_a',
      title: 'Oversized',
      scriptText: 'অ'.repeat(12500),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'ID Poisoning with Illegal Characters',
    operation: 'create',
    path: '/users/user_a/stories/bad$id!@#',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      ownerId: 'user_a',
      title: 'Invalid ID Story',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Invalid Model for Dialogue Mode & Orphaned Parent',
    operation: 'create',
    path: '/users/nonexistent_user/stories/story_orphan',
    auth: { uid: 'nonexistent_user', emailVerified: true },
    payload: {
      ownerId: 'nonexistent_user',
      title: 'Orphaned Dialogue',
      mode: 'dialogue',
      model: 'gemini-3.8-flash-lite-tts',
    },
    expected: 'PERMISSION_DENIED',
  },
];
