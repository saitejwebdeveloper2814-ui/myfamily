# Security Specification — My Family Archive

## 1. Data Invariants
1. **Strict Document Shapes**: Every document in `profiles`, `folders`, `subfolders`, and `photos` must contain the exact required fields and no unapproved shadow/ghost fields.
2. **Path & Reference Integrity**: Every `subfolder` must reference an existing `folderId` in `/folders/`. Every `photo` must reference both an existing `folderId` in `/folders/` and an existing `subfolderId` in `/subfolders/`.
3. **Bounded Payloads**: Every string field enforces strict `.size()` bounds so no document can exceed Firestore's 1MB limit or trigger resource exhaustion.
4. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and remain immutable on updates.
5. **Query Enforcement**: All `allow list` rules require `resource.data.isPublic == true` so clients cannot perform unscoped collection scans without matching the public visibility invariant.

## 2. The "Dirty Dozen" Attack Payloads
1. **Ghost Field on Profile**: `{ id: "p1", name: "Maya", dateOfBirth: "2000-05-01", photoDataUrl: "data:image/jpeg;base64,abc", isPublic: true, isAdmin: true, createdAt: <serverTimestamp> }` -> Rejected (`hasOnly` check).
2. **Oversized ID Poisoning**: Document ID of 200 characters or containing slashes/spaces -> Rejected (`isValidId`).
3. **Empty Name Profile**: `{ ..., name: "", ... }` -> Rejected (`name.size() >= 1`).
4. **Invalid Date Format**: `{ ..., dateOfBirth: "May 1st", ... }` -> Rejected (`matches('^\\d{4}-\\d{2}-\\d{2}$')`).
5. **Spoofed Past Timestamp**: `{ ..., createdAt: Timestamp(2010-01-01) }` -> Rejected (`createdAt == request.time`).
6. **Orphaned Subfolder**: Subfolder referencing nonexistent `folderId: "missing_folder"` -> Rejected (`exists()` check).
7. **Orphaned Photo**: Photo referencing nonexistent `subfolderId: "missing_sub"` -> Rejected (`exists()` check).
8. **Oversized Image Blob (>650KB)**: Photo with `imageDataUrl.size() > 650000` -> Rejected.
9. **Wrong Type on `sortOrder`**: Folder with `sortOrder: "first"` (string instead of number) -> Rejected.
10. **Mismatched Document `id` vs Path ID**: Writing doc with `data.id != docId` -> Rejected.
11. **Mutating Immutable `createdAt` on Update**: Updating a folder or profile while changing `createdAt` -> Rejected.
12. **Arbitrary Collection Write**: Writing to `/admins/hacker` or `/secret/data` -> Rejected by global deny catch-all.
