# Security Specification — Digit4l Builder (`security_spec.md`)

## 1. Data Invariants

1. **Identity & Ownership Isolation**:
   - Every `/users/{userId}` and `/users/{userId}/private/{docId}` document can only be read, created, updated, or deleted by `request.auth.uid == userId` (or an admin).
   - PII (`email`, `phone`, `companyName`) is strictly isolated in `/users/{userId}/private/info` and never exposed on `/users/{userId}` or `/pages/{pageId}`.
2. **Plan & Page Limit Enforcement**:
   - Standard (`free`) users cannot self-assign `pro` or `premium` plans with arbitrary limits upon registration (`maxPages` is strictly validated: `free` -> `1`, `pro` -> `5`, `premium` -> `25`).
   - Creating a page `/pages/{pageId}` requires `ownerId == request.auth.uid` and verifies the parent user document `/users/$(request.auth.uid)` exists and its `pagesCount <= maxPages`.
   - For the standard `free` plan, we also support deterministic single-page IDs or strict server-side verification that `get(/databases/$(database)/documents/users/$(request.auth.uid)).data.pagesCount < get(/databases/$(database)/documents/users/$(request.auth.uid)).data.maxPages` (or `pageId == 'page_' + request.auth.uid`).
3. **Public vs. Private Page Visibility**:
   - A `/pages/{pageId}` document is readable by unauthenticated visitors **only** when `resource.data.status == 'published'`.
   - Draft or suspended pages (`status == 'draft'` or `'suspended'`) can only be read by `resource.data.ownerId == request.auth.uid`.
4. **Subcollection Master Gate**:
   - `/pages/{pageId}/leads/{leadId}` and `/pages/{pageId}/analytics/{eventId}` can only be read or deleted by the owner of the parent `/pages/{pageId}` document (`get(/databases/$(database)/documents/pages/$(pageId)).data.ownerId == request.auth.uid`).
   - Visitors can create a lead or analytics event **only** if the parent `/pages/{pageId}` exists, is `'published'`, and the payload's `ownerId` matches the parent page's `ownerId`.
5. **Temporal & Structural Integrity**:
   - Every `create` operation requires `createdAt == request.time`.
   - Every `update` operation requires `updatedAt == request.time` and preserves immutable fields (`uid`, `id`, `ownerId`, `createdAt`).
   - All strings have explicit `.size()` upper bounds, and all arrays (`blocks`) have explicit `.size() <= 50` bounds.

---

## 2. The "Dirty Dozen" Payloads

1. **Unverified / Unauthenticated Profile Creation**: Attempting to create `/users/user_1` with `request.auth == null`.
2. **Identity Spoofing on Page Creation**: Authenticated as `user_1`, attempting to create `/pages/page_1` with `ownerId: "user_2"`.
3. **Shadow Field Injection on User Profile**: Updating `/users/user_1` with an undeclared field `isSuperAdmin: true`.
4. **Self-Assigned Unlimited Pages on Free Plan**: Creating `/users/user_1` with `plan: "free"` and `maxPages: 9999`.
5. **PII Leak Attempt on Private Subcollection**: Authenticated as `user_2`, attempting `get` on `/users/user_1/private/info`.
6. **Unauthorized Draft Page Scraping**: Unauthenticated user attempting `list` or `get` on `/pages/page_1` where `status == "draft"`.
7. **Timestamp Forgery on Page Create**: Creating `/pages/page_1` with a past client timestamp `createdAt` instead of `request.time`.
8. **Immutable Owner Mutation on Page Update**: Updating `/pages/page_1` to change `ownerId` from `user_1` to `user_2`.
9. **Denial-of-Wallet Oversized String**: Creating a Lead on `/pages/page_1/leads/lead_1` with a 50,000-character `message`.
10. **Unbounded Blocks Array Attack**: Updating `/pages/page_1` with a `blocks` list containing 200 items (`blocks.size() > 50`).
11. **Orphaned Lead Creation on Non-Existent or Draft Page**: Creating `/pages/ghost_page/leads/lead_1` where `/pages/ghost_page` does not exist or has `status == "draft"`.
12. **Cross-Tenant Lead Listing**: Authenticated as `user_2`, attempting `list` on `/pages/page_1/leads` where `page_1` belongs to `user_1`.
