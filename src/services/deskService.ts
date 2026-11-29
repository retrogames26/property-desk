import type { User } from 'firebase/auth';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, getAuthToken, handleFirestoreError, OperationType } from '../firebase';
import type {
  DeskAgent,
  DeskClient,
  DeskProperty,
  DeskRealtor,
  DeskUser,
  DeskVisit,
  PropertyImageKey,
  PropertyType,
  VisitStatus,
} from '../types';
import { clampNumber, clampText, LIMITS, normalizeEmail } from '../validation/schemas';
import { addMinutesToTime } from '../utils/schedulingEngine';
import { timestampToMillis } from '../utils/formatters';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'ask.automotivemail@gmail.com';

export function generateId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  return `${prefix}_${rand}`;
}

export async function ensureUserProfile(user: User): Promise<DeskUser> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const email = normalizeEmail(user.email || 'operator@blackthorn.local');
  const name = clampText(user.displayName || email.split('@')[0] || 'Desk User', LIMITS.NAME_MAX);
  const defaultRole = email === BOOTSTRAPPED_ADMIN_EMAIL ? 'admin' : 'agent';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload = {
        uid: user.uid,
        name,
        email,
        role: defaultRole,
        phone: clampText(user.phoneNumber || '', LIMITS.PHONE_MAX),
        createdAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
      return {
        uid: user.uid,
        name,
        email,
        role: defaultRole,
        phone: payload.phone,
      };
    }
    const data = snap.data() as DeskUser;
    return {
      uid: data.uid,
      name: data.name,
      email: data.email,
      role: email === BOOTSTRAPPED_ADMIN_EMAIL ? 'admin' : data.role,
      phone: data.phone,
      createdAt: data.createdAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ============================================================================
// Real-time Subscriptions
// ============================================================================

export function subscribeProperties(
  onData: (items: DeskProperty[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'properties';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as DeskProperty);
      list.sort((a, b) => a.propertyName.localeCompare(b.propertyName));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeAgents(
  userEmail: string,
  isAdmin: boolean,
  onData: (items: DeskAgent[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'agents';
  const q = isAdmin
    ? collection(db, path)
    : query(collection(db, path), where('email', '==', normalizeEmail(userEmail)));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as DeskAgent);
      list.sort((a, b) => a.fullName.localeCompare(b.fullName));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeRealtors(
  onData: (items: DeskRealtor[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'realtors';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as DeskRealtor);
      list.sort((a, b) => a.fullName.localeCompare(b.fullName));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeClients(
  userEmail: string,
  isAdmin: boolean,
  onData: (items: DeskClient[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'clients';
  const q = isAdmin
    ? collection(db, path)
    : query(
        collection(db, path),
        where('assignedAgentEmails', 'array-contains', normalizeEmail(userEmail)),
      );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as DeskClient);
      list.sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeVisits(
  userEmail: string,
  isAdmin: boolean,
  onData: (items: DeskVisit[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'visits';
  const q = isAdmin
    ? collection(db, path)
    : query(collection(db, path), where('assignedAgentEmail', '==', normalizeEmail(userEmail)));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as DeskVisit);
      list.sort((a, b) => {
        const cmp = a.visitDate.localeCompare(b.visitDate);
        return cmp !== 0 ? cmp : a.startTime.localeCompare(b.startTime);
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

// ============================================================================
// CRUD Operations (Properties, Agents, Realtors, Clients, Visits)
// ============================================================================

export async function saveProperty(
  input: {
    propertyId?: string;
    propertyName: string;
    address: string;
    propertyType: PropertyType;
    price: number;
    visitDuration: number;
    availability: { days: string[]; startTime: string; endTime: string };
    imageKey: PropertyImageKey;
    active: boolean;
  },
): Promise<string> {
  const propertyId = input.propertyId || generateId('prop');
  const path = `properties/${propertyId}`;
  const payload = {
    propertyId,
    propertyName: clampText(input.propertyName, LIMITS.PROPERTY_NAME_MAX),
    address: clampText(input.address, LIMITS.ADDRESS_MAX),
    propertyType: input.propertyType,
    price: clampNumber(input.price, 0, LIMITS.PRICE_MAX),
    visitDuration: clampNumber(input.visitDuration, LIMITS.DURATION_MIN, LIMITS.DURATION_MAX),
    availability: {
      days: input.availability.days.slice(0, 7),
      startTime: input.availability.startTime,
      endTime: input.availability.endTime,
    },
    imageKey: input.imageKey,
    active: input.active,
  };

  try {
    if (input.propertyId) {
      await updateDoc(doc(db, 'properties', propertyId), payload);
    } else {
      await setDoc(doc(db, 'properties', propertyId), payload);
    }
    return propertyId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProperty(propertyId: string): Promise<void> {
  const path = `properties/${propertyId}`;
  try {
    await deleteDoc(doc(db, 'properties', propertyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveAgent(input: {
  agentId?: string;
  userUid?: string;
  fullName: string;
  phoneNumber: string;
  email: string;
  workingDays: string[];
  workingHours: { start: string; end: string };
  unavailableDates: string[];
  active: boolean;
}): Promise<string> {
  const agentId = input.agentId || generateId('agent');
  const path = `agents/${agentId}`;
  const baseFields = {
    userUid: input.userUid || '',
    fullName: clampText(input.fullName, LIMITS.NAME_MAX),
    phoneNumber: clampText(input.phoneNumber, LIMITS.PHONE_MAX),
    email: normalizeEmail(input.email),
    workingDays: input.workingDays.slice(0, 7),
    workingHours: {
      start: input.workingHours.start,
      end: input.workingHours.end,
    },
    unavailableDates: input.unavailableDates.slice(0, LIMITS.UNAVAILABLE_DATES_MAX),
    active: input.active,
  };

  try {
    if (input.agentId) {
      await updateDoc(doc(db, 'agents', agentId), baseFields);
    } else {
      await setDoc(doc(db, 'agents', agentId), {
        agentId,
        ...baseFields,
        createdAt: serverTimestamp(),
      });
    }
    return agentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateAgentUnavailableDates(
  agentId: string,
  unavailableDates: string[],
  userUid?: string,
): Promise<void> {
  const path = `agents/${agentId}`;
  const cleanDates = Array.from(
    new Set(unavailableDates.filter((d) => LIMITS.DATE_REGEX.test(d))),
  )
    .sort()
    .slice(0, LIMITS.UNAVAILABLE_DATES_MAX);

  try {
    const updatePayload: Record<string, unknown> = {
      unavailableDates: cleanDates,
    };
    if (userUid) {
      updatePayload.userUid = userUid;
    }
    await updateDoc(doc(db, 'agents', agentId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAgent(agentId: string): Promise<void> {
  const path = `agents/${agentId}`;
  try {
    await deleteDoc(doc(db, 'agents', agentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveRealtor(input: {
  realtorId?: string;
  fullName: string;
  agencyName: string;
  phoneNumber: string;
  email: string;
}): Promise<string> {
  const realtorId = input.realtorId || generateId('realtor');
  const path = `realtors/${realtorId}`;
  const fields = {
    fullName: clampText(input.fullName, LIMITS.NAME_MAX),
    agencyName: clampText(input.agencyName, LIMITS.AGENCY_MAX),
    phoneNumber: clampText(input.phoneNumber, LIMITS.PHONE_MAX),
    email: normalizeEmail(input.email),
  };

  try {
    if (input.realtorId) {
      await updateDoc(doc(db, 'realtors', realtorId), fields);
    } else {
      await setDoc(doc(db, 'realtors', realtorId), {
        realtorId,
        ...fields,
        createdAt: serverTimestamp(),
      });
    }
    return realtorId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteRealtor(realtorId: string): Promise<void> {
  const path = `realtors/${realtorId}`;
  try {
    await deleteDoc(doc(db, 'realtors', realtorId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveClient(input: {
  clientId?: string;
  fullName: string;
  phoneNumber: string;
  email: string;
  realtorId: string;
  propertyId: string;
  requirements: string;
  preferredVisitDate: string;
  preferredTime: string;
  assignedAgentEmails?: string[];
}): Promise<string> {
  const clientId = input.clientId || generateId('client');
  const path = `clients/${clientId}`;
  const fields = {
    fullName: clampText(input.fullName, LIMITS.NAME_MAX),
    phoneNumber: clampText(input.phoneNumber, LIMITS.PHONE_MAX),
    email: normalizeEmail(input.email),
    realtorId: input.realtorId,
    propertyId: input.propertyId,
    requirements: clampText(input.requirements, LIMITS.REQUIREMENTS_MAX),
    preferredVisitDate: input.preferredVisitDate,
    preferredTime: input.preferredTime,
    assignedAgentEmails: (input.assignedAgentEmails ?? [])
      .map(normalizeEmail)
      .slice(0, LIMITS.ASSIGNED_AGENT_EMAILS_MAX),
  };

  try {
    if (input.clientId) {
      await updateDoc(doc(db, 'clients', clientId), fields);
    } else {
      await setDoc(doc(db, 'clients', clientId), {
        clientId,
        ...fields,
        createdAt: serverTimestamp(),
      });
    }
    return clientId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteClient(clientId: string): Promise<void> {
  const path = `clients/${clientId}`;
  try {
    await deleteDoc(doc(db, 'clients', clientId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// Backend-Validated Visit Booking & Management
// ============================================================================

export async function validateBookingWithBackend(params: {
  property: DeskProperty;
  agent: DeskAgent;
  visitDate: string;
  startTime: string;
  existingVisits: DeskVisit[];
  ignoreVisitId?: string;
}): Promise<{ approved: boolean; endTime: string; error?: string }> {
  const token = await getAuthToken();
  const response = await fetch('/api/ai/validate-booking', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      property: params.property,
      agent: params.agent,
      visitDate: params.visitDate,
      startTime: params.startTime,
      existingVisits: params.existingVisits,
      ignoreVisitId: params.ignoreVisitId,
    }),
  });

  const data = (await response.json()) as {
    approved?: boolean;
    endTime?: string;
    error?: string;
  };

  if (!response.ok || !data.approved) {
    return {
      approved: false,
      endTime: addMinutesToTime(params.startTime, params.property.visitDuration || 45),
      error: data.error || 'Backend availability check rejected this slot.',
    };
  }

  return {
    approved: true,
    endTime: data.endTime || addMinutesToTime(params.startTime, params.property.visitDuration || 45),
  };
}

export async function createValidatedVisit(params: {
  clientId: string;
  property: DeskProperty;
  realtorId: string;
  agent: DeskAgent;
  visitDate: string;
  startTime: string;
  status: VisitStatus;
  notes: string;
  existingVisits: DeskVisit[];
}): Promise<string> {
  const validation = await validateBookingWithBackend({
    property: params.property,
    agent: params.agent,
    visitDate: params.visitDate,
    startTime: params.startTime,
    existingVisits: params.existingVisits,
  });

  if (!validation.approved) {
    throw new Error(validation.error || 'Slot conflict detected.');
  }

  const visitId = generateId('visit');
  const agentEmail = normalizeEmail(params.agent.email);
  const path = `visits/${visitId}`;

  try {
    await setDoc(doc(db, 'visits', visitId), {
      visitId,
      clientId: params.clientId,
      propertyId: params.property.propertyId,
      realtorId: params.realtorId,
      assignedAgentId: params.agent.agentId,
      assignedAgentEmail: agentEmail,
      visitDate: params.visitDate,
      startTime: params.startTime,
      endTime: validation.endTime,
      status: params.status,
      notes: clampText(params.notes, LIMITS.NOTES_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Grant assigned viewing agent access to the relevant client contact
    await updateDoc(doc(db, 'clients', params.clientId), {
      assignedAgentEmails: arrayUnion(agentEmail),
    });

    return visitId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function rescheduleValidatedVisit(params: {
  visit: DeskVisit;
  property: DeskProperty;
  agent: DeskAgent;
  visitDate: string;
  startTime: string;
  status: VisitStatus;
  notes: string;
  existingVisits: DeskVisit[];
}): Promise<void> {
  if (params.status !== 'cancelled') {
    const validation = await validateBookingWithBackend({
      property: params.property,
      agent: params.agent,
      visitDate: params.visitDate,
      startTime: params.startTime,
      existingVisits: params.existingVisits,
      ignoreVisitId: params.visit.visitId,
    });
    if (!validation.approved) {
      throw new Error(validation.error || 'Slot conflict detected on reschedule.');
    }
  }

  const endTime = addMinutesToTime(params.startTime, params.property.visitDuration || 45);
  const agentEmail = normalizeEmail(params.agent.email);
  const path = `visits/${params.visit.visitId}`;

  try {
    await updateDoc(doc(db, 'visits', params.visit.visitId), {
      propertyId: params.property.propertyId,
      assignedAgentId: params.agent.agentId,
      assignedAgentEmail: agentEmail,
      visitDate: params.visitDate,
      startTime: params.startTime,
      endTime,
      status: params.status,
      notes: clampText(params.notes, LIMITS.NOTES_MAX),
      updatedAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'clients', params.visit.clientId), {
      assignedAgentEmails: arrayUnion(agentEmail),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateVisitStatusAndNotes(
  visitId: string,
  status: VisitStatus,
  notes: string,
): Promise<void> {
  const path = `visits/${visitId}`;
  try {
    await updateDoc(doc(db, 'visits', visitId), {
      status,
      notes: clampText(notes, LIMITS.NOTES_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVisit(visitId: string): Promise<void> {
  const path = `visits/${visitId}`;
  try {
    await deleteDoc(doc(db, 'visits', visitId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// Sample Data Seeding (Two-phase batch to satisfy exists() rules on visits)
// ============================================================================

export async function seedPropertyDeskData(): Promise<void> {
  const today = new Date();
  const isoDay = (offset: number) => {
    const dt = new Date(today.getTime() + offset * 86400000);
    return dt.toISOString().slice(0, 10);
  };

  const propIds = [generateId('prop'), generateId('prop'), generateId('prop'), generateId('prop')];
  const agentIds = [generateId('agent'), generateId('agent'), generateId('agent')];
  const realtorIds = [generateId('realtor'), generateId('realtor')];
  const clientIds = [generateId('client'), generateId('client'), generateId('client')];

  const batch1 = writeBatch(db);

  const properties: DeskProperty[] = [
    {
      propertyId: propIds[0],
      propertyName: 'Ravenscroft Stone Manor',
      address: '412 Ashlar Ridge Road, Newport, RI',
      propertyType: 'Manor',
      price: 2450000,
      visitDuration: 60,
      availability: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], startTime: '09:00', endTime: '17:30' },
      imageKey: 'manor',
      active: true,
    },
    {
      propertyId: propIds[1],
      propertyName: 'Bramwell Rowhouse Terrace',
      address: '88 Lantern Alley, Boston, MA',
      propertyType: 'Townhouse',
      price: 1680000,
      visitDuration: 45,
      availability: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], startTime: '09:30', endTime: '18:00' },
      imageKey: 'townhouse',
      active: true,
    },
    {
      propertyId: propIds[2],
      propertyName: 'Mercer Gothic Iron Foundry',
      address: '190 Canal Wharf, Providence, RI',
      propertyType: 'Foundry Loft',
      price: 3120000,
      visitDuration: 60,
      availability: { days: ['Tue', 'Wed', 'Thu', 'Fri', 'Sat'], startTime: '10:00', endTime: '17:00' },
      imageKey: 'loft',
      active: true,
    },
    {
      propertyId: propIds[3],
      propertyName: 'Whitmore Abbey Estate',
      address: '14 Priory Lane, Hudson Valley, NY',
      propertyType: 'Abbey Estate',
      price: 3890000,
      visitDuration: 60,
      availability: { days: ['Mon', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], startTime: '09:00', endTime: '17:00' },
      imageKey: 'abbey',
      active: true,
    },
  ];

  for (const p of properties) {
    batch1.set(doc(db, 'properties', p.propertyId), p);
  }

  const agents = [
    {
      agentId: agentIds[0],
      userUid: '',
      fullName: 'Julian Thorne',
      phoneNumber: '+1-401-555-0131',
      email: 'julian.thorne@blackthorn-desk.com',
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      workingHours: { start: '09:00', end: '17:30' },
      unavailableDates: [isoDay(4)],
      active: true,
      createdAt: serverTimestamp(),
    },
    {
      agentId: agentIds[1],
      userUid: '',
      fullName: 'Elena Vance',
      phoneNumber: '+1-617-555-0148',
      email: 'elena.vance@blackthorn-desk.com',
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sun'],
      workingHours: { start: '09:30', end: '18:00' },
      unavailableDates: [],
      active: true,
      createdAt: serverTimestamp(),
    },
    {
      agentId: agentIds[2],
      userUid: '',
      fullName: 'Marcus Holloway',
      phoneNumber: '+1-212-555-0182',
      email: 'marcus.holloway@blackthorn-desk.com',
      workingDays: ['Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      workingHours: { start: '10:00', end: '17:00' },
      unavailableDates: [isoDay(3)],
      active: true,
      createdAt: serverTimestamp(),
    },
  ];

  for (const a of agents) {
    batch1.set(doc(db, 'agents', a.agentId), a);
  }

  const realtors = [
    {
      realtorId: realtorIds[0],
      fullName: 'Priya Nair',
      agencyName: 'Sterling Heritage Brokerage',
      phoneNumber: '+1-617-555-0194',
      email: 'priya.nair@sterlingheritage.com',
      createdAt: serverTimestamp(),
    },
    {
      realtorId: realtorIds[1],
      fullName: 'Arthur Pendelton',
      agencyName: 'Northbridge Estates Realty',
      phoneNumber: '+1-401-555-0167',
      email: 'arthur@northbridgeestates.com',
      createdAt: serverTimestamp(),
    },
  ];

  for (const r of realtors) {
    batch1.set(doc(db, 'realtors', r.realtorId), r);
  }

  const clients = [
    {
      clientId: clientIds[0],
      fullName: 'Rahul Sharma',
      phoneNumber: '+1-617-555-0211',
      email: 'rahul.sharma@example.com',
      realtorId: realtorIds[0],
      propertyId: propIds[0],
      requirements: 'Needs carriage-house roof inspection access and historic preservation covenant briefing.',
      preferredVisitDate: isoDay(1),
      preferredTime: '11:00',
      assignedAgentEmails: [agents[0].email],
      createdAt: serverTimestamp(),
    },
    {
      clientId: clientIds[1],
      fullName: 'Clara Kensington',
      phoneNumber: '+1-401-555-0244',
      email: 'clara.k@example.com',
      realtorId: realtorIds[1],
      propertyId: propIds[1],
      requirements: 'Prefers afternoon walkthrough; evaluating garden courtyard and cellar waterproofing.',
      preferredVisitDate: isoDay(1),
      preferredTime: '14:30',
      assignedAgentEmails: [agents[1].email],
      createdAt: serverTimestamp(),
    },
    {
      clientId: clientIds[2],
      fullName: 'Vikram Mehta',
      phoneNumber: '+1-212-555-0289',
      email: 'vikram.mehta@example.com',
      realtorId: realtorIds[0],
      propertyId: propIds[3],
      requirements: 'Architectural restoration team accompanying; require 60-minute gate access.',
      preferredVisitDate: isoDay(2),
      preferredTime: '10:30',
      assignedAgentEmails: [agents[2].email],
      createdAt: serverTimestamp(),
    },
  ];

  for (const c of clients) {
    batch1.set(doc(db, 'clients', c.clientId), c);
  }

  try {
    await batch1.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed-entities');
  }

  // Batch 2: Commit visits now that parent client/property/agent documents exist in Firestore
  const batch2 = writeBatch(db);
  const visits = [
    {
      visitId: generateId('visit'),
      clientId: clientIds[0],
      propertyId: propIds[0],
      realtorId: realtorIds[0],
      assignedAgentId: agentIds[0],
      assignedAgentEmail: agents[0].email,
      visitDate: isoDay(1),
      startTime: '11:00',
      endTime: '12:00',
      status: 'confirmed',
      notes: 'Carriage house keys staged at west gate; referral realtor Priya Nair attending.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    {
      visitId: generateId('visit'),
      clientId: clientIds[1],
      propertyId: propIds[1],
      realtorId: realtorIds[1],
      assignedAgentId: agentIds[1],
      assignedAgentEmail: agents[1].email,
      visitDate: isoDay(1),
      startTime: '14:30',
      endTime: '15:15',
      status: 'pending',
      notes: 'Awaiting client confirmation of afternoon slot.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    {
      visitId: generateId('visit'),
      clientId: clientIds[2],
      propertyId: propIds[3],
      realtorId: realtorIds[0],
      assignedAgentId: agentIds[2],
      assignedAgentEmail: agents[2].email,
      visitDate: isoDay(2),
      startTime: '10:30',
      endTime: '11:30',
      status: 'confirmed',
      notes: 'Full estate tour including cloister wing and conservatory.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
  ];

  for (const v of visits) {
    batch2.set(doc(db, 'visits', v.visitId), v);
  }

  try {
    await batch2.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'visits');
  }
}
