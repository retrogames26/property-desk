import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'agent';
export type PropertyType = 'Manor' | 'Townhouse' | 'Foundry Loft' | 'Abbey Estate' | 'Commercial';
export type PropertyImageKey = 'manor' | 'townhouse' | 'loft' | 'abbey';
export type VisitStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export type AdminSection = 'overview' | 'schedule' | 'ai-scheduler' | 'directory';
export type DirectoryTab = 'visits' | 'properties' | 'clients' | 'realtors' | 'agents';

export interface DeskUser {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  createdAt?: Timestamp | null;
}

export interface DeskClient {
  clientId: string;
  fullName: string;
  phoneNumber: string;
  email: string;
  realtorId: string;
  propertyId: string;
  requirements: string;
  preferredVisitDate: string;
  preferredTime: string;
  assignedAgentEmails: string[];
  createdAt?: Timestamp | null;
}

export interface DeskRealtor {
  realtorId: string;
  fullName: string;
  agencyName: string;
  phoneNumber: string;
  email: string;
  createdAt?: Timestamp | null;
}

export interface DeskAgent {
  agentId: string;
  userUid: string;
  fullName: string;
  phoneNumber: string;
  email: string;
  workingDays: string[];
  workingHours: {
    start: string;
    end: string;
  };
  unavailableDates: string[];
  active: boolean;
  createdAt?: Timestamp | null;
}

export interface DeskProperty {
  propertyId: string;
  propertyName: string;
  address: string;
  propertyType: PropertyType;
  price: number;
  visitDuration: number;
  availability: {
    days: string[];
    startTime: string;
    endTime: string;
  };
  imageKey: PropertyImageKey;
  active: boolean;
}

export interface DeskVisit {
  visitId: string;
  clientId: string;
  propertyId: string;
  realtorId: string;
  assignedAgentId: string;
  assignedAgentEmail: string;
  visitDate: string;
  startTime: string;
  endTime: string;
  status: VisitStatus;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CandidateSlot {
  visitDate: string;
  startTime: string;
  endTime: string;
  agentId: string;
  agentName: string;
  agentEmail: string;
  propertyId: string;
  propertyName: string;
  matchesPreferredDate: boolean;
  matchesPreferredTime: boolean;
  score: number;
  reason: string;
}

export interface AIScheduleResponse {
  status: 'slot_found' | 'conflict_with_alternatives' | 'no_availability';
  recommendedSlot: CandidateSlot | null;
  alternatives: CandidateSlot[];
  conflictsDetected: string[];
  explanation: string;
}

export interface AIChatBookingProposal {
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  realtorName: string;
  realtorAgency: string;
  realtorPhone: string;
  realtorEmail: string;
  propertyId: string;
  propertyName: string;
  requirements: string;
  preferredDate: string;
  preferredTime: string;
  recommendedSlot: CandidateSlot | null;
  alternatives: CandidateSlot[];
  conflictsDetected: string[];
}

export interface AIChatResponse {
  reply: string;
  needsClarification: boolean;
  missingFields: string[];
  proposal: AIChatBookingProposal | null;
}
