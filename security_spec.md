# Security Specification — Property Desk (Gothic Console)

## 1. Data Invariants
1. **Verified Authentication**: Every collection requires `request.auth != null && request.auth.token.email_verified == true`.
2. **Role Separation (Admin vs Agent)**:
   - Bootstrapped desk admin (`ask.automotivemail@gmail.com`) and verified admin users hold full administrative access.
   - Non-admin users can only register themselves in `/users/{uid}` with `role: 'agent'` (never self-assigned `'admin'`).
3. **Strict PII Isolation**:
   - `/users/{userId}` is readable only by its owner or admin.
   - `/realtors/{realtorId}` is readable/writable only by admins.
   - `/agents/{agentId}` is readable only by admins or the matching agent (`existing().userUid == request.auth.uid || existing().email == request.auth.token.email`). Agents can only update their own `unavailableDates` and `userUid`.
   - `/clients/{clientId}` is readable only by admins or agents explicitly assigned to an appointment with that client (`request.auth.token.email in resource.data.assignedAgentEmails`).
4. **Visit Scoping & Relational Integrity**:
   - Creating a `/visits/{visitId}` verifies via `exists()` that `clientId`, `propertyId`, and `assignedAgentId` exist (and `realtorId` exists if non-empty).
   - Agents can only list/read visits where `assignedAgentEmail == request.auth.token.email || assignedAgentUid` matches, and can only update `status`, `notes`, and `updatedAt` (while visit is not already `completed` or `cancelled`).
5. **Temporal Integrity & Path Hardening**:
   - Document IDs must match `^[a-zA-Z0-9_\-]+$` (<= 128 chars).
   - `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on update.

## 2. Dirty Dozen Adversarial Payloads
1. Unverified email spoof trying to read `/clients`.
2. Agent trying to read `/realtors`.
3. Agent trying to read another agent's `/agents/{otherAgentId}` document.
4. Non-admin user creating `/users/{uid}` with `role: 'admin'`.
5. Agent trying to update another agent's `unavailableDates`.
6. Agent trying to read unassigned `/clients/{clientId}`.
7. Agent trying to modify `/properties/{propertyId}` price or active state.
8. Agent trying to reassign `assignedAgentId` on a `/visits/{visitId}` record.
9. Creating a `/visits/{visitId}` with non-existent `propertyId` or `assignedAgentId`.
10. Updating a `completed` visit back to `pending` as an agent.
11. Injecting oversized `notes` (>1000 chars) or >31 `unavailableDates` array items.
12. Unfiltered `list` query on `/visits` by an agent without scoping to their email.
