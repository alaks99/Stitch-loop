# StitchLoop Cloud File Manager — Security Specification (Phase 0)

## Data Invariants

1. **Strict Account Isolation**: Every document under `/users/{userId}`, `/users/{userId}/folders/{folderId}`, and `/users/{userId}/patterns/{patternId}` can ONLY be read, listed, created, updated, or deleted by the authenticated user whose `request.auth.uid == userId` AND `request.auth.token.email_verified == true`.
2. **PII Privacy**: `/users/{userId}` contains `email` and `photoURL`; no other signed-in user may `get` or `list` any profile document.
3. **Referential Integrity (No Orphaned Moves/Creates)**:
   - A `Folder` with a non-null `parentId` MUST reference an existing folder in `/users/{userId}/folders/{parentId}` (verified via `existsAfter` to allow atomic recursive folder copies), and `parentId != folderId` (cannot be its own parent).
   - A `PatternFile` with a non-null `folderId` MUST reference an existing folder in `/users/{userId}/folders/{folderId}` (verified via `existsAfter`).
   - Folders and Patterns require the parent `/users/{userId}` document to exist (Master Gate).
4. **Immutability & Temporal Integrity**:
   - `uid`, `id`, `ownerId`, and `createdAt` are immutable after creation.
   - `createdAt == request.time` on `create`, and `updatedAt == request.time` on both `create` and `update`.
5. **Bounded Payloads & Strict Keys**:
   - All string fields enforce `maxLength` matching `firebase-blueprint.json`.
   - `rows` is bounded to `<= 300` entries and validated as a list of maps.
   - All document writes enforce `hasOnly(...)` / `affectedKeys().hasOnly(...)` to block shadow/ghost fields.

## The "Dirty Dozen" Adversarial Payloads (Must All Be Denied)

1. **Unauthenticated Read**: `GET /users/alice/patterns/pat-1` with `auth == null` → DENIED.
2. **Cross-User PII Read**: `GET /users/alice` authenticated as `bob` → DENIED.
3. **Cross-User Pattern List**: `LIST /users/alice/patterns` authenticated as `bob` → DENIED.
4. **Unverified Email Write**: `CREATE /users/alice/folders/f-1` with `auth.uid == 'alice'` and `email_verified == false` → DENIED.
5. **Identity Spoofing on Create**: `CREATE /users/alice/patterns/pat-1` with `{ ownerId: "bob", ... }` as `alice` → DENIED.
6. **Shadow / Ghost Field Injection**: `CREATE /users/alice/folders/f-1` including `{ isAdmin: true }` → DENIED (`hasOnly`).
7. **Immutable `createdAt` Tampering**: `UPDATE /users/alice/patterns/pat-1` modifying `createdAt` → DENIED.
8. **Client-Forged Timestamp**: `CREATE /users/alice/folders/f-1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` (`request.time`) → DENIED.
9. **Orphaned Folder Reference**: `CREATE /users/alice/patterns/pat-1` with `folderId: "nonexistent-folder"` → DENIED (`existsAfter`).
10. **Self-Parenting Folder**: `UPDATE /users/alice/folders/f-1` setting `parentId: "f-1"` → DENIED (`parentId != folderId`).
11. **Oversized String / Value Poisoning**: `UPDATE /users/alice/folders/f-1` with `name` of 500 characters (> 100) or non-string type → DENIED.
12. **ID Poisoning**: `CREATE /users/alice/patterns/bad..id/../../hack` (invalid characters or > 128 chars) → DENIED (`isValidId`).
