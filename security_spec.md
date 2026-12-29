# Security Specification — PharmaSO Firestore Rules

## 1. Data Invariants
1. **Per-User Isolation**: Every document lives under `/users/{userId}` and can only be read, listed, created, updated, or deleted by the authenticated owner (`request.auth.uid == userId`).
2. **Verified Identity on Writes**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Identifiers**: `id`, `ownerId`, `uid`, `sessionId`, and `createdAt` can never change after creation.
4. **Master Gate & Atomicity**: A `StockOpnameItem` cannot exist without an existing parent `StockOpnameSession` at `/users/{userId}/sessions/{sessionId}` (verified via `existsAfter` so atomic session+item creation batches succeed).
5. **Terminal State Locking**: Once a `StockOpnameSession` reaches `status == 'final'`, neither the session header nor its items may be updated (users can view, print, export CSV, duplicate as a new draft, or delete).
6. **Strict Schema & Bounds**: Every string field has explicit min/max length bounds matching `firebase-blueprint.json`, every numeric field is bounded against absurd poisoning values, and unknown shadow keys are rejected via `hasOnly`.

## 2. Dirty Dozen Adversarial Payloads
1. **Cross-user read/list**: User B tries to list `/users/{userA}/sessions` -> DENIED (`isOwner(userId)`).
2. **Owner ID spoofing**: User A creates session with `ownerId: userB` -> DENIED (`data.ownerId == request.auth.uid`).
3. **Unverified email write**: Token with `email_verified: false` attempts `create` -> DENIED (`isVerifiedUser()`).
4. **Shadow field injection**: Session payload includes extra key `isAdmin: true` -> DENIED (`keys().hasOnly(...)`).
5. **ID poisoning**: Document ID containing spaces/symbols or > 128 chars -> DENIED (`isValidId(id)`).
6. **Orphaned item write**: Creating `/users/{uid}/sessions/nonexistent/items/item1` -> DENIED (`existsAfter(...)`).
7. **Timestamp spoofing**: Creating item with backdated client `createdAt` -> DENIED (`data.createdAt == request.time`).
8. **Finalized session tampering**: Updating a session whose existing `status == 'final'` -> DENIED (`existing().status == 'draft'`).
9. **Finalized item tampering**: Updating an item under a finalized session -> DENIED (`get(...session).data.status == 'draft'`).
10. **Value poisoning (type)**: Setting `stockFisik: "999"` (string instead of number) -> DENIED (`data.stockFisik is number`).
11. **Value poisoning (size)**: Setting `ket` to a 2000-character string -> DENIED (`data.ket.size() <= 300`).
12. **Immutable field mutation**: Updating `createdAt` or `sessionId` on an existing item -> DENIED (`affectedKeys().hasOnly(...)`).
