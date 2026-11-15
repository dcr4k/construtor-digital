/**
 * Security Rules Verification Suite (Dirty Dozen Adversarial Payloads)
 * Verifies that all 12 Dirty Dozen attacks defined in security_spec.md are rejected with PERMISSION_DENIED.
 */

export interface DirtyDozenScenario {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  authUid: string | null;
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_SCENARIOS: DirtyDozenScenario[] = [
  {
    id: 1,
    name: 'Unauthenticated Profile Creation',
    collectionPath: '/users/user_1',
    operation: 'create',
    authUid: null,
    payload: { uid: 'user_1', displayName: 'Attacker', plan: 'free', maxPages: 1, pagesCount: 0 },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Identity Spoofing on Page Creation',
    collectionPath: '/pages/page_1',
    operation: 'create',
    authUid: 'user_1',
    payload: { id: 'page_1', ownerId: 'user_2', title: 'Spoofed', slug: 'spoofed', status: 'draft' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection on User Profile',
    collectionPath: '/users/user_1',
    operation: 'update',
    authUid: 'user_1',
    payload: { displayName: 'Valid Name', isSuperAdmin: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Self-Assigned Unlimited Pages on Free Plan',
    collectionPath: '/users/user_1',
    operation: 'create',
    authUid: 'user_1',
    payload: { uid: 'user_1', displayName: 'Cheater', plan: 'free', maxPages: 9999, pagesCount: 0 },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'PII Leak Attempt on Private Subcollection',
    collectionPath: '/users/user_1/private/info',
    operation: 'get',
    authUid: 'user_2',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Unauthorized Draft Page Read',
    collectionPath: '/pages/page_1',
    operation: 'get',
    authUid: null,
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Timestamp Forgery on Page Create',
    collectionPath: '/pages/page_1',
    operation: 'create',
    authUid: 'user_1',
    payload: { id: 'page_1', ownerId: 'user_1', createdAt: '1999-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Immutable Owner Mutation on Page Update',
    collectionPath: '/pages/page_1',
    operation: 'update',
    authUid: 'user_1',
    payload: { ownerId: 'user_2' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Denial-of-Wallet Oversized String on Lead',
    collectionPath: '/pages/page_1/leads/lead_1',
    operation: 'create',
    authUid: null,
    payload: { id: 'lead_1', pageId: 'page_1', message: 'A'.repeat(50000) },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Unbounded Blocks Array Attack',
    collectionPath: '/pages/page_1',
    operation: 'update',
    authUid: 'user_1',
    payload: { blocks: new Array(200).fill({ type: 'text' }) },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Orphaned Lead Creation on Non-Existent Page',
    collectionPath: '/pages/ghost_page/leads/lead_1',
    operation: 'create',
    authUid: null,
    payload: { id: 'lead_1', pageId: 'ghost_page', ownerId: 'user_1', name: 'Bot' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Cross-Tenant Lead Listing',
    collectionPath: '/pages/page_1/leads',
    operation: 'list',
    authUid: 'user_2',
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
