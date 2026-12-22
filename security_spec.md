# Scheme 2U Security Specification

## Entities & Access Model
- **Master Admin**: Identified exclusively by Firebase Auth UID present in `/adminUsers/{uid}` OR verified bootstrap email `rahulkumarhanumanji@gmail.com` (`request.auth.token.email_verified == true`). No custom claims, no hardcoded client passwords, no public registration.
- **`/posts/{postId}`**:
  - Public `get`/`list`: strictly allowed only when `publicationStatus == 'published'` AND `verificationStatus == 'verified'`.
  - Master Admin: full `read`, `create`, `update`, `delete`.
  - Invariants: valid ID regex, required `slug`/`titleEn`/`category`/`publicationStatus`/`verificationStatus`/`createdBy`/`createdAt`/`updatedAt`, bounded string lengths, `http://` or `https://` URLs only, immutable `createdBy` & `createdAt`, `updatedAt == request.time`.
- **`/adminUsers/{uid}`**:
  - Self `get`: signed-in user may check their own document (`request.auth.uid == uid`).
  - Master Admin: full `read`/`create`/`update`/`delete` with role strictly `'master_admin'`.
- **`/siteSettings/{settingId}`**:
  - Public `get` ONLY for `settingId == 'main'`.
  - Master Admin: full `read`/`create`/`update`/`delete` with safe URL checks.
- **`/activityLogs/{logId}`**:
  - Master Admin: `read`, `create` only (`actorUid == request.auth.uid`, `createdAt == request.time`).
  - Updates and deletes denied (immutable audit trail).
- **`/test/connection`**:
  - Public `get` allowed for startup connectivity verification. All writes denied.

## Adversarial Test Cases ("Dirty Dozen")
1. Unauthenticated read of draft/pending/archived post -> DENIED.
2. Unauthenticated list of `/posts` without `publicationStatus == 'published' && verificationStatus == 'verified'` constraint -> DENIED.
3. Unauthenticated create/update/delete on `/posts`, `/siteSettings`, `/activityLogs`, `/adminUsers` -> DENIED.
4. Authenticated non-admin user trying to read drafts or write posts -> DENIED.
5. Authenticated non-admin user trying to write their own `/adminUsers/{uid}` doc -> DENIED.
6. Non-admin user reading another user's `/adminUsers/{otherUid}` doc -> DENIED.
7. Master Admin trying to create a post with `javascript:` URL in `officialSourceUrl` -> DENIED.
8. Master Admin trying to create a post with oversized `fullContentEn` (> 60000 chars) -> DENIED.
9. Master Admin trying to tamper with `createdBy` or `createdAt` on post update -> DENIED.
10. Master Admin trying to update or delete an `/activityLogs/{logId}` entry -> DENIED.
11. Master Admin publishing a post (`publicationStatus == 'published'`) without `verificationStatus == 'verified'` or without valid `officialSourceUrl` -> DENIED.
12. Unauthenticated user trying to write to `/test/connection` -> DENIED.
