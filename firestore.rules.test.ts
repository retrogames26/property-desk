/**
 * Phase 0: Payload-First Security TDD Test Suite for Blackthorn Property Desk
 * Verifies the "Dirty Dozen" adversarial payloads against firestore.rules.
 */

export interface AdversarialTestCase {
  id: string;
  name: string;
  actorUid: string;
  actorEmail: string;
  emailVerified: boolean;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: AdversarialTestCase[] = [
  {
    id: 'DD-01',
    name: 'Unverified Email Spoof',
    actorUid: 'attacker_1',
    actorEmail: 'ask.automotivemail@gmail.com',
    emailVerified: false,
    operation: 'get',
    path: 'clients/client_01',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Agent Reading Realtors Directory',
    actorUid: 'agent_1',
    actorEmail: 'julian.thorne@blackthorn-desk.com',
    emailVerified: true,
    operation: 'list',
    path: 'realtors',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Agent Reading Another Agent Profile',
    actorUid: 'agent_1',
    actorEmail: 'julian.thorne@blackthorn-desk.com',
    emailVerified: true,
    operation: 'get',
    path: 'agents/agent_elena',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Self-Assigned Admin Role Escalation',
    actorUid: 'agent_1',
    actorEmail: 'julian.thorne@blackthorn-desk.com',
    emailVerified: true,
    operation: 'create',
    path: 'users/agent_1',
    payload: {
      uid: 'agent_1',
      name: 'Julian Thorne',
      email: 'julian.thorne@blackthorn-desk.com',
      role: 'admin',
      phone: '+1-555-0100',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Agent Updating Another Agent Unavailable Dates',
    actorUid: 'agent_1',
    actorEmail: 'julian.thorne@blackthorn-desk.com',
    emailVerified: true,
    operation: 'update',
    path: 'agents/agent_elena',
    payload: { unavailableDates: ['2026-12-01'] },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Agent Reading Unassigned Client PII',
    actorUid: 'agent_1',
    actorEmail: 'julian.thorne@blackthorn-desk.com',
    emailVerified: true,
    operation: 'get',
    path: 'clients/client_unassigned',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Agent Modifying Property Price',
    actorUid: 'agent_1',
    actorEmail: 'julian.thorne@blackthorn-desk.com',
    emailVerified: true,
    operation: 'update',
    path: 'properties/prop_01',
    payload: { price: 1 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Agent Reassigning Visit Ownership',
    actorUid: 'agent_1',
    actorEmail: 'julian.thorne@blackthorn-desk.com',
    emailVerified: true,
    operation: 'update',
    path: 'visits/visit_01',
    payload: { assignedAgentId: 'agent_elena', assignedAgentEmail: 'elena.vance@blackthorn-desk.com' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Orphaned Visit Create (Missing Property)',
    actorUid: 'admin_1',
    actorEmail: 'ask.automotivemail@gmail.com',
    emailVerified: true,
    operation: 'create',
    path: 'visits/visit_orphan',
    payload: {
      visitId: 'visit_orphan',
      clientId: 'client_01',
      propertyId: 'nonexistent_prop',
      realtorId: '',
      assignedAgentId: 'agent_01',
      assignedAgentEmail: 'julian.thorne@blackthorn-desk.com',
      visitDate: '2026-12-01',
      startTime: '11:00',
      endTime: '12:00',
      status: 'confirmed',
      notes: '',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Agent Reopening Completed Visit',
    actorUid: 'agent_1',
    actorEmail: 'julian.thorne@blackthorn-desk.com',
    emailVerified: true,
    operation: 'update',
    path: 'visits/visit_completed',
    payload: { status: 'pending' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Oversized Notes Exhaustion',
    actorUid: 'admin_1',
    actorEmail: 'ask.automotivemail@gmail.com',
    emailVerified: true,
    operation: 'update',
    path: 'visits/visit_01',
    payload: { notes: 'X'.repeat(2500) },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Unfiltered Visits List by Agent',
    actorUid: 'agent_1',
    actorEmail: 'julian.thorne@blackthorn-desk.com',
    emailVerified: true,
    operation: 'list',
    path: 'visits',
    expectedResult: 'PERMISSION_DENIED',
  },
];
