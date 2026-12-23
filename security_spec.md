# Security Specification & Data Invariants — Cadence

## Data Invariants
1. **Strict Single-Tenant Isolation**: Every document in `/users/{userId}`, `/campaigns/{campaignId}`, `/leads/{leadId}`, and `/emails/{emailId}` belongs exclusively to one authenticated, email-verified user (`ownerId == request.auth.uid`). No cross-user reads or list queries are allowed.
2. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Path Variable Hardening**: Every single-document target (`get`, `create`, `update`, `delete`) validates `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
4. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` are immutable after creation. `createdAt` and `updatedAt` must equal `request.time`.
5. **Relational Integrity**: Non-empty `campaignId` references on `/leads` and `/emails`, and non-empty `leadId` references on `/emails`, must exist and be owned by `request.auth.uid` on creation.
6. **Strict Schema & No Shadow Fields**: Every create enforces `hasAll` and `hasOnly`. Every update runs the entity validation helper AND restricts mutations via `affectedKeys().hasOnly(...)` action branches.
7. **State Integrity**: Email drafts move forward (`draft` -> `sent` -> `replied` | `bounced`). Once `replied` or `bounced`, an email cannot revert to `draft` or `sent`.

## The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Identity Spoofing (Lead Create)**: `{ "ownerId": "victim_uid", "fullName": "Jane", "company": "Acme", "status": "new" }`
2. **Shadow Field Injection (Campaign Create)**: `{ "ownerId": "self", "name": "Q1", "isAdmin": true, ... }`
3. **Cross-Tenant List Query (Leads)**: `getDocs(collection(db, "leads"))` without `where("ownerId", "==", uid)`
4. **Unverified Email Write (Email Create)**: Authenticated user with `email_verified: false` creating `/emails/e1`
5. **Forged Timestamp (Lead Create)**: `{ ..., "createdAt": "2020-01-01T00:00:00Z" }` instead of `request.time`
6. **ID Poisoning (Campaign Create)**: Writing to `/campaigns/<1500-char-junk-id>`
7. **Orphaned Campaign Link (Lead Create)**: `{ ..., "campaignId": "nonexistent_or_victim_campaign" }`
8. **Ownership Hijack (Campaign Update)**: Updating `ownerId` to another UID
9. **Value Poisoning (Email Update)**: Updating `subject` to a 5000-character string or non-string boolean
10. **PII Cross-Read (Lead Get)**: Reading `/leads/victim_lead_id` as another signed-in user
11. **Terminal State Regression (Email Update)**: Reverting an email from `status: "replied"` back to `status: "draft"`
12. **Shadow Update (User Profile Update)**: Updating `/users/self` with `{ "role": "superadmin", "updatedAt": request.time }`
