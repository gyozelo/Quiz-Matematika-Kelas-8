# Security Specification & Dirty Dozen Adversarial Payloads

## 1. Data Invariants
1. **Identity Integrity**: A student cannot create or modify a `UserProfile`, `LeaderboardEntry`, `QuizAttempt`, or `GameScore` with another user's `uid` or `studentId`.
2. **Role Escalation Prevention**: A student cannot self-assign `role: "teacher"` on `/users/{userId}` creation or escalate `role` during update; only the bootstrapped teacher email (`ratnawulandari96@guru.smp.belajar.id` with `email_verified == true`) or existing `/admins/{uid}` documents hold teacher privileges.
3. **PII Isolation**: Email addresses are strictly isolated under `/users/{userId}/private/info` and are never stored in `/leaderboard/{userId}` or readable via collection-wide `list` queries by non-teachers.
4. **Attempt & GameScore Immutability**: Once submitted, `/attempts/{attemptId}` and `/gameScores/{scoreId}` cannot be modified by students to inflate scores or erase wrong question records; only existing registered `/users/{uid}` accounts can log attempts.
5. **Temporal Integrity**: `createdAt` and `updatedAt` timestamps must match `request.time` on creation/update, and `createdAt` is immutable on update.
6. **Volumetric & Type Bounds**: All document IDs match `^[a-zA-Z0-9_\-]+$` ($\le 128$ chars), strings enforce `.size()` bounds, arrays enforce `.size() <= MAX` bounds, and maps enforce `keys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Assigned Teacher Role**: `POST /users/{myUid}` with `role: "teacher"` from a non-teacher account -> `PERMISSION_DENIED`.
2. **Role Escalation via Update**: `PATCH /users/{myUid}` changing `role` from `"student"` to `"teacher"` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection on Profile**: `POST /users/{myUid}` including extra field `isAdmin: true` -> `PERMISSION_DENIED`.
4. **UID Spoofing on QuizAttempt**: `POST /attempts/{id}` with `studentId: "victim_uid"` -> `PERMISSION_DENIED`.
5. **Orphaned Attempt Without Profile**: `POST /attempts/{id}` before creating `/users/{myUid}` -> `PERMISSION_DENIED`.
6. **Immutable Attempt Tampering**: `PATCH /attempts/{id}` changing `score` from `40` to `100` -> `PERMISSION_DENIED`.
7. **Timestamp Forgery**: `POST /users/{myUid}` with `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
8. **Resource Poisoning via Oversized ID**: `POST /attempts/<2000_char_string>` -> `PERMISSION_DENIED`.
9. **PII Blanket Scraping**: `LIST /users` or `GET /users/{otherUid}/private/info` by a student -> `PERMISSION_DENIED`.
10. **Unverified Email Spoofing**: Request with `email: "ratnawulandari96@guru.smp.belajar.id"` and `email_verified: false` -> `PERMISSION_DENIED`.
11. **Array Flood Attack**: `PATCH /users/{myUid}` with `badges` array of 50 strings (exceeds `size() <= 20`) -> `PERMISSION_DENIED`.
12. **Score Out-of-Range Poisoning**: `POST /attempts/{id}` with `score: 999` or `wrongQuestionIds` > 40 -> `PERMISSION_DENIED`.
