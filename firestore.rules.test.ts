// Phase 0 Security Rules Test Specification (Dirty Dozen Verification)
// Documents and validates the 12 adversarial payloads against firestore.rules invariants.

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  expected: 'PERMISSION_DENIED';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Create',
    collectionPath: 'devices/dev_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: null,
    payload: { deviceId: 'dev_1', ownerId: 'anon' },
  },
  {
    id: 2,
    name: 'Unverified Email Admin Spoof',
    collectionPath: 'devices',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'spoof_uid', email: 'vishal@appmakers.work.gd', email_verified: false },
  },
  {
    id: 3,
    name: 'Identity Spoofing on Create',
    collectionPath: 'devices/dev_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student_1', email: 's1@example.com', email_verified: true },
    payload: { deviceId: 'dev_1', ownerId: 'student_2' },
  },
  {
    id: 4,
    name: 'Self-Admin Escalation',
    collectionPath: 'admins/student_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student_1', email: 's1@example.com', email_verified: true },
    payload: { uid: 'student_1', email: 's1@example.com', grantedBy: 'student_1' },
  },
  {
    id: 5,
    name: 'Shadow Ghost Field on Create',
    collectionPath: 'devices/dev_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student_1', email: 's1@example.com', email_verified: true },
    payload: { deviceId: 'dev_1', ownerId: 'student_1', isAdmin: true },
  },
  {
    id: 6,
    name: 'Pre-Loaded Remote Lock on Create',
    collectionPath: 'devices/dev_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student_1', email: 's1@example.com', email_verified: true },
    payload: { deviceId: 'dev_1', ownerId: 'student_1', remoteLocked: true, remoteSpeechSeq: 1 },
  },
  {
    id: 7,
    name: 'Unauthorized Remote Speech Injection',
    collectionPath: 'devices/dev_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student_1', email: 's1@example.com', email_verified: true },
    payload: { remoteSpeechText: 'hijacked', remoteSpeechSeq: 2 },
  },
  {
    id: 8,
    name: 'Cross-User Device Tampering',
    collectionPath: 'devices/dev_2',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student_1', email: 's1@example.com', email_verified: true },
    payload: { boardLocked: true },
  },
  {
    id: 9,
    name: 'Immutable Owner Mutation',
    collectionPath: 'devices/dev_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student_1', email: 's1@example.com', email_verified: true },
    payload: { ownerId: 'student_2' },
  },
  {
    id: 10,
    name: 'Path ID Poisoning',
    collectionPath: 'devices/bad$id',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student_1', email: 's1@example.com', email_verified: true },
    payload: { deviceId: 'bad$id', ownerId: 'student_1' },
  },
  {
    id: 11,
    name: 'Value Poisoning / Oversized Speech',
    collectionPath: 'devices/dev_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'admin_1', email: 'vishal@appmakers.work.gd', email_verified: true },
    payload: { remoteSpeechText: 'x'.repeat(301), currentQuestionIndex: 999 },
  },
  {
    id: 12,
    name: 'Timestamp Forgery',
    collectionPath: 'devices/dev_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student_1', email: 's1@example.com', email_verified: true },
    payload: { updatedAt: '2020-01-01T00:00:00Z' },
  },
];
