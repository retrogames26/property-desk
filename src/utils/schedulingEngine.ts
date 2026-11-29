export interface EngineAgent {
  agentId: string;
  fullName: string;
  email: string;
  workingDays: string[];
  workingHours: { start: string; end: string };
  unavailableDates: string[];
  active: boolean;
}

export interface EngineProperty {
  propertyId: string;
  propertyName: string;
  visitDuration: number;
  availability: { days: string[]; startTime: string; endTime: string };
  active: boolean;
}

export interface EngineVisit {
  visitId: string;
  propertyId: string;
  assignedAgentId: string;
  visitDate: string;
  startTime: string;
  endTime: string;
  status: string;
}

export interface AvailabilitySlot {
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

export interface AvailabilityResult {
  preferredSlotAvailable: boolean;
  recommendedSlot: AvailabilitySlot | null;
  alternatives: AvailabilitySlot[];
  conflictsDetected: string[];
}

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function getWeekdayName(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 'Mon';
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return WEEKDAY_NAMES[dt.getUTCDay()] ?? 'Mon';
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function addMinutesToTime(hhmm: string, minutesToAdd: number): string {
  return minutesToTime(timeToMinutes(hhmm) + minutesToAdd);
}

export function intervalsOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  const a0 = timeToMinutes(aStart);
  const a1 = timeToMinutes(aEnd);
  const b0 = timeToMinutes(bStart);
  const b1 = timeToMinutes(bEnd);
  return a0 < b1 && b0 < a1;
}

export function checkSlotConflicts(params: {
  property: EngineProperty;
  agent: EngineAgent;
  visitDate: string;
  startTime: string;
  endTime: string;
  existingVisits: EngineVisit[];
  ignoreVisitId?: string;
}): string[] {
  const { property, agent, visitDate, startTime, endTime, existingVisits, ignoreVisitId } = params;
  const conflicts: string[] = [];
  const weekday = getWeekdayName(visitDate);

  if (!property.active) {
    conflicts.push(`${property.propertyName} is currently marked inactive.`);
  }
  if (!property.availability.days.includes(weekday)) {
    conflicts.push(`${property.propertyName} does not allow visits on ${weekday}.`);
  }
  if (
    timeToMinutes(startTime) < timeToMinutes(property.availability.startTime) ||
    timeToMinutes(endTime) > timeToMinutes(property.availability.endTime)
  ) {
    conflicts.push(
      `${property.propertyName} visiting hours are ${property.availability.startTime}–${property.availability.endTime}.`,
    );
  }

  if (!agent.active) {
    conflicts.push(`Agent ${agent.fullName} is currently inactive.`);
  }
  if (!agent.workingDays.includes(weekday)) {
    conflicts.push(`Agent ${agent.fullName} does not work on ${weekday}.`);
  }
  if (agent.unavailableDates.includes(visitDate)) {
    conflicts.push(`Agent ${agent.fullName} is marked unavailable on ${visitDate}.`);
  }
  if (
    timeToMinutes(startTime) < timeToMinutes(agent.workingHours.start) ||
    timeToMinutes(endTime) > timeToMinutes(agent.workingHours.end)
  ) {
    conflicts.push(
      `Agent ${agent.fullName} works ${agent.workingHours.start}–${agent.workingHours.end}.`,
    );
  }

  for (const visit of existingVisits) {
    if (visit.visitId === ignoreVisitId) continue;
    if (visit.status === 'cancelled') continue;
    if (visit.visitDate !== visitDate) continue;

    if (
      visit.propertyId === property.propertyId &&
      intervalsOverlap(startTime, endTime, visit.startTime, visit.endTime)
    ) {
      conflicts.push(
        `${property.propertyName} already has a ${visit.status} visit (${visit.startTime}–${visit.endTime}) on ${visitDate}.`,
      );
    }

    if (
      visit.assignedAgentId === agent.agentId &&
      intervalsOverlap(startTime, endTime, visit.startTime, visit.endTime)
    ) {
      conflicts.push(
        `Agent ${agent.fullName} is already booked (${visit.startTime}–${visit.endTime}) on ${visitDate}.`,
      );
    }
  }

  return conflicts;
}

export function findAvailableSlots(params: {
  property: EngineProperty;
  agents: EngineAgent[];
  existingVisits: EngineVisit[];
  preferredDate: string;
  preferredTime: string;
  alternativeDates?: string[];
  preferredAgentId?: string;
}): AvailabilityResult {
  const {
    property,
    agents,
    existingVisits,
    preferredDate,
    preferredTime,
    alternativeDates = [],
    preferredAgentId,
  } = params;

  const duration = Math.max(15, property.visitDuration || 45);
  const candidateDates = Array.from(
    new Set([preferredDate, ...alternativeDates].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))),
  );

  // Add next 3 calendar days as fallback search horizon
  if (candidateDates.length > 0) {
    const [y, m, d] = candidateDates[0].split('-').map(Number);
    for (let offset = 1; offset <= 3; offset++) {
      const next = new Date(Date.UTC(y, m - 1, d + offset));
      const iso = next.toISOString().slice(0, 10);
      if (!candidateDates.includes(iso)) candidateDates.push(iso);
    }
  }

  const activeAgents = agents.filter((a) => a.active);
  const preferredEndTime = addMinutesToTime(preferredTime, duration);
  const preferredConflicts: string[] = [];
  let preferredSlotAvailable = false;

  // Check exact preferred slot across eligible agents
  const orderedAgents = preferredAgentId
    ? [
        ...activeAgents.filter((a) => a.agentId === preferredAgentId),
        ...activeAgents.filter((a) => a.agentId !== preferredAgentId),
      ]
    : activeAgents;

  if (orderedAgents.length === 0) {
    return {
      preferredSlotAvailable: false,
      recommendedSlot: null,
      alternatives: [],
      conflictsDetected: ['No active viewing agents are configured in the desk directory.'],
    };
  }

  for (const agent of orderedAgents) {
    const c = checkSlotConflicts({
      property,
      agent,
      visitDate: preferredDate,
      startTime: preferredTime,
      endTime: preferredEndTime,
      existingVisits,
    });
    if (c.length === 0) {
      preferredSlotAvailable = true;
      break;
    } else if (preferredConflicts.length < 4) {
      preferredConflicts.push(...c);
    }
  }

  const slots: AvailabilitySlot[] = [];
  const prefMinutes = timeToMinutes(preferredTime);
  const propStart = timeToMinutes(property.availability.startTime);
  const propEnd = timeToMinutes(property.availability.endTime);

  for (let dateIdx = 0; dateIdx < candidateDates.length; dateIdx++) {
    const dateStr = candidateDates[dateIdx];
    const weekday = getWeekdayName(dateStr);
    if (!property.active || !property.availability.days.includes(weekday)) continue;

    for (const agent of orderedAgents) {
      if (!agent.workingDays.includes(weekday)) continue;
      if (agent.unavailableDates.includes(dateStr)) continue;

      const agStart = timeToMinutes(agent.workingHours.start);
      const agEnd = timeToMinutes(agent.workingHours.end);
      const windowStart = Math.max(propStart, agStart);
      const windowEnd = Math.min(propEnd, agEnd);

      for (let startMin = windowStart; startMin + duration <= windowEnd; startMin += 30) {
        const startTime = minutesToTime(startMin);
        const endTime = minutesToTime(startMin + duration);
        const c = checkSlotConflicts({
          property,
          agent,
          visitDate: dateStr,
          startTime,
          endTime,
          existingVisits,
        });
        if (c.length === 0) {
          const timeDelta = Math.abs(startMin - prefMinutes);
          const datePenalty = dateStr === preferredDate ? 0 : (dateIdx + 1) * 180;
          const agentBonus = preferredAgentId && agent.agentId === preferredAgentId ? -20 : 0;
          const score = Math.max(0, 1000 - timeDelta - datePenalty - agentBonus);

          const matchesDate = dateStr === preferredDate;
          const matchesTime = startTime === preferredTime;

          slots.push({
            visitDate: dateStr,
            startTime,
            endTime,
            agentId: agent.agentId,
            agentName: agent.fullName,
            agentEmail: agent.email,
            propertyId: property.propertyId,
            propertyName: property.propertyName,
            matchesPreferredDate: matchesDate,
            matchesPreferredTime: matchesTime,
            score,
            reason:
              matchesDate && matchesTime
                ? `Matches requested ${dateStr} at ${startTime}; both ${property.propertyName} and ${agent.fullName} are clear.`
                : matchesDate
                ? `Same-day opening on ${dateStr} (${startTime}–${endTime}) within ${agent.fullName}'s active window.`
                : `Conflict-free alternative on ${dateStr} (${startTime}–${endTime}) with ${agent.fullName}.`,
          });
        }
      }
    }
  }

  slots.sort((a, b) => b.score - a.score);

  // Deduplicate slots by date+startTime (keep highest scoring agent)
  const uniqueSlots: AvailabilitySlot[] = [];
  const seen = new Set<string>();
  for (const s of slots) {
    const key = `${s.visitDate}_${s.startTime}`;
    if (!seen.has(key)) {
      seen.add(key);
      uniqueSlots.push(s);
    }
  }

  const recommendedSlot = uniqueSlots[0] ?? null;
  const alternatives = uniqueSlots.slice(1, 5);

  return {
    preferredSlotAvailable,
    recommendedSlot,
    alternatives,
    conflictsDetected: preferredSlotAvailable ? [] : Array.from(new Set(preferredConflicts)).slice(0, 4),
  };
}
