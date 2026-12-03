# Security Specification — Classroom Smart Board Firebase Rules

## 1. Data Invariants
1. **Default Deny**: All unspecified Firestore paths are denied read and write access.
2. **Verified Identity**: All reads and writes require `request.auth != null` and `request.auth.token.email_verified == true`.
3. **Owner & Admin Separation**:
   - A device document `/devices/{deviceId}` must belong to `ownerId == request.auth.uid` at creation and `ownerId`, `deviceId`, and `createdAt` are immutable thereafter.
   - Non-admin device owners may only read/list/delete their own device documents and may only update live device telemetry/state fields (`status`, `currentQuestionIndex`, `currentQuestionNumber`, `currentView`, `questionSection`, `timerRemainingSec`, `timerRunning`, `boardLocked`, `answersUnlocked`, `theme`, `zoom`, `settingsSnapshot`, `lastAckCommandId`, `lastSeenAt`, `updatedAt`).
   - Non-admin users cannot set or mutate remote admin control fields (`remoteCommandId`, `remoteQuestionIndex`, `remoteQuestionSeq`, `remoteLocked`, `remoteLockOverrideSeq`, `remoteSpeechText`, `remoteSpeechSeq`, `remoteSettings`, `remoteSettingsSeq`) or promote themselves into `/admins/{userId}`.
4. **Bootstrapped & Trusted Admin**: Only the verified bootstrapped admin (`vishal@appmakers.work.gd` with `email_verified == true`) or UIDs explicitly added to `/admins/{userId}` by an admin may inspect or issue remote commands to other devices.
5. **Query & Cost Protection**: `allow list` never executes `get()` or `exists()` and strictly filters `resource.data.ownerId == request.auth.uid || isBootstrappedAdmin()`.
6. **Temporal & Payload Bounds**: Every string enforces `.size()` limits, every integer/number enforces valid range bounds, and `createdAt`/`updatedAt`/`lastSeenAt` enforce `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Create**: Creating `/devices/dev_1` without auth -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Auth email equals `vishal@appmakers.work.gd` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Create**: User A creates `/devices/dev_1` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
4. **Self-Admin Escalation**: Non-admin user writes `/admins/<ownUid>` -> `PERMISSION_DENIED`.
5. **Shadow Ghost Field**: Creating `/devices/dev_1` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Pre-Loaded Remote Lock on Create**: Non-admin creates `/devices/dev_1` with `remoteLocked: true` or `remoteSpeechSeq: 1` -> `PERMISSION_DENIED`.
7. **Unauthorized Remote Speech Injection**: Non-admin updates `remoteSpeechText` on `/devices/dev_1` -> `PERMISSION_DENIED`.
8. **Cross-User Screen Tampering**: Non-admin updates or deletes User B's `/devices/dev_2` -> `PERMISSION_DENIED`.
9. **Immutable Owner Mutation**: Owner attempts to change `ownerId` or `createdAt` on `/devices/dev_1` -> `PERMISSION_DENIED`.
10. **Path ID Poisoning**: Document ID with >128 chars or invalid symbols (`/devices/bad$id`) -> `PERMISSION_DENIED`.
11. **Value Poisoning / Oversized Speech**: `remoteSpeechText` exceeding 300 characters or `currentQuestionIndex: 999` -> `PERMISSION_DENIED`.
12. **Timestamp Forgery / Blanket List**: Client sends backdated `updatedAt` != `request.time` or non-admin attempts unfiltered `list` on `/devices` -> `PERMISSION_DENIED`.
