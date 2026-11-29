import React, { useMemo, useState } from 'react';
import { CalendarOff, CheckCircle2, Clock, MapPin, Phone, Plus, Trash2 } from 'lucide-react';
import type { DeskAgent, DeskClient, DeskProperty, DeskVisit, VisitStatus } from '../types';

interface AgentConsoleViewProps {
  agent: DeskAgent | null;
  userEmail: string;
  userUid: string;
  visits: DeskVisit[];
  properties: DeskProperty[];
  clients: DeskClient[];
  isReadOnlyPreview?: boolean;
  onUpdateVisit: (visitId: string, status: VisitStatus, notes: string) => Promise<void>;
  onUpdateUnavailableDates: (agentId: string, dates: string[], userUid?: string) => Promise<void>;
}

export function AgentConsoleView({
  agent,
  userEmail,
  userUid,
  visits,
  properties,
  clients,
  isReadOnlyPreview = false,
  onUpdateVisit,
  onUpdateUnavailableDates,
}: AgentConsoleViewProps) {
  const [newUnavailableDate, setNewUnavailableDate] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const propMap = useMemo(() => new Map(properties.map((p) => [p.propertyId, p])), [properties]);
  const clientMap = useMemo(() => new Map(clients.map((c) => [c.clientId, c])), [clients]);

  const scopedVisits = useMemo(() => {
    if (!agent) return [];
    return visits.filter(
      (v) =>
        v.assignedAgentId === agent.agentId ||
        v.assignedAgentEmail.toLowerCase() === agent.email.toLowerCase(),
    );
  }, [visits, agent]);

  if (!agent) {
    return (
      <div className="max-w-xl mx-auto my-12 bg-[#11141B] border border-[#242A35] rounded-md p-8 space-y-3 text-center">
        <h1 className="font-display text-2xl font-semibold text-[#F5F6F8]">
          Agent Profile Pending Assignment
        </h1>
        <p className="text-sm text-[#9AA3B2] leading-relaxed">
          Signed in as <span className="font-mono text-[#E6E8EC]">{userEmail}</span>. Ask your
          Blackthorn Desk Administrator to register this email under the Viewing Agents directory to
          receive appointment assignments.
        </p>
      </div>
    );
  }

  const handleStatusChange = async (visit: DeskVisit, status: VisitStatus) => {
    setBusyId(visit.visitId);
    setErrorMsg(null);
    try {
      const notes = noteDrafts[visit.visitId] ?? visit.notes;
      await onUpdateVisit(visit.visitId, status, notes);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update visit.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddUnavailableDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUnavailableDate) return;
    setErrorMsg(null);
    setBusyId('dates');
    try {
      const next = Array.from(new Set([...agent.unavailableDates, newUnavailableDate])).sort();
      await onUpdateUnavailableDates(agent.agentId, next, isReadOnlyPreview ? undefined : userUid);
      setNewUnavailableDate('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update unavailable dates.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveUnavailableDate = async (dateToRemove: string) => {
    setErrorMsg(null);
    setBusyId('dates');
    try {
      const next = agent.unavailableDates.filter((d) => d !== dateToRemove);
      await onUpdateUnavailableDates(agent.agentId, next, isReadOnlyPreview ? undefined : userUid);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove unavailable date.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#C9A24D]">
            Viewing Agent Portal {isReadOnlyPreview ? '· Admin Preview' : ''}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#F5F6F8] mt-0.5">
            {agent.fullName}
          </h1>
          <p className="text-sm text-[#9AA3B2] mt-1">
            Assigned appointments, relevant client contact details, and personal availability.
          </p>
        </div>

        <div className="px-4 py-2.5 bg-[#11141B] border border-[#242A35] rounded-md text-xs space-y-1">
          <div className="text-[#8D96A6]">Working Schedule</div>
          <div className="text-[#F5F6F8] font-medium">
            {agent.workingDays.join(', ')} <span aria-hidden="true">·</span>{' '}
            <span className="font-mono tabular-nums">
              {agent.workingHours.start}–{agent.workingHours.end}
            </span>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="px-4 py-3 text-xs text-[#FCA5A5] bg-[#DC2626]/10 border border-[#DC2626]/40 rounded-md">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Assigned Visits */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-[#F5F6F8]">
              Assigned Visits ({scopedVisits.length})
            </h2>
          </div>

          {scopedVisits.length === 0 ? (
            <div className="bg-[#11141B] border border-[#242A35] rounded-md p-10 text-center text-sm text-[#8D96A6]">
              No appointments are currently assigned to {agent.fullName}.
            </div>
          ) : (
            <div className="space-y-3">
              {scopedVisits.map((visit) => {
                const prop = propMap.get(visit.propertyId);
                const client = clientMap.get(visit.clientId);
                const isClosed = visit.status === 'completed' || visit.status === 'cancelled';
                const draftNote = noteDrafts[visit.visitId] ?? visit.notes;

                return (
                  <div
                    key={visit.visitId}
                    className="bg-[#11141B] border border-[#242A35] rounded-md p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono tabular-nums text-[#C9A24D] inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {visit.visitDate} · {visit.startTime}–{visit.endTime}
                          </span>
                          <span aria-hidden="true" className="text-[#4B5565]">·</span>
                          <span
                            className={`capitalize font-medium ${
                              visit.status === 'confirmed'
                                ? 'text-[#34D399]'
                                : visit.status === 'pending'
                                ? 'text-[#FBBF24]'
                                : visit.status === 'completed'
                                ? 'text-[#93C5FD]'
                                : 'text-[#F87171]'
                            }`}
                          >
                            {visit.status}
                          </span>
                        </div>
                        <h3 className="font-display text-xl font-semibold text-[#F5F6F8]">
                          {prop?.propertyName || 'Assigned Property'}
                        </h3>
                        {prop && (
                          <p className="text-xs text-[#9AA3B2] inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#8D96A6]" />
                            {prop.address}
                          </p>
                        )}
                      </div>

                      {!isClosed && (
                        <div className="flex items-center gap-2 shrink-0">
                          {visit.status === 'pending' && (
                            <button
                              type="button"
                              disabled={busyId === visit.visitId}
                              onClick={() => handleStatusChange(visit, 'confirmed')}
                              className="px-3 py-1.5 text-xs font-medium text-[#34D399] border border-[#34D399]/30 rounded-md hover:bg-[#34D399]/10"
                            >
                              Confirm Visit
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === visit.visitId}
                            onClick={() => handleStatusChange(visit, 'completed')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#C9A24D] text-[#0B0D10] rounded-md hover:bg-[#D8B464]"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Mark Completed
                          </button>
                        </div>
                      )}
                    </div>

                    {client && (
                      <div className="p-3.5 bg-[#161A22] border border-[#242A35] rounded-md grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-[#8D96A6] block">Client Contact</span>
                          <span className="text-[#F5F6F8] font-medium">{client.fullName}</span>
                          <div className="text-[#9AA3B2] font-mono mt-0.5 inline-flex items-center gap-1.5">
                            <Phone className="w-3 h-3" />
                            {client.phoneNumber} · {client.email}
                          </div>
                        </div>
                        <div>
                          <span className="text-[#8D96A6] block">Client Requirements</span>
                          <span className="text-[#D1D6E0]">
                            {client.requirements || 'Standard walkthrough'}
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        disabled={isClosed}
                        value={draftNote}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [visit.visitId]: e.target.value }))
                        }
                        placeholder="Field visit notes..."
                        className="flex-1 min-w-[200px] px-3 py-1.5 text-xs bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#F5F6F8] disabled:opacity-50 focus:outline-none focus:border-[#C9A24D]"
                      />
                      {!isClosed && (
                        <button
                          type="button"
                          disabled={busyId === visit.visitId}
                          onClick={() => handleStatusChange(visit, visit.status)}
                          className="px-3 py-1.5 text-xs text-[#E6E8EC] border border-[#282E3A] rounded-md hover:border-[#C9A24D] whitespace-nowrap shrink-0"
                        >
                          Save Notes
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Unavailable Dates Panel */}
        <div className="lg:col-span-4 bg-[#11141B] border border-[#242A35] rounded-md p-5 space-y-4">
          <div className="flex items-center gap-2">
            <CalendarOff className="w-4 h-4 text-[#C9A24D]" />
            <h2 className="font-display text-xl font-semibold text-[#F5F6F8]">
              Unavailable Dates
            </h2>
          </div>
          <p className="text-xs text-[#9AA3B2]">
            Dates blocked here are automatically excluded by the AI scheduler and booking validator.
          </p>

          <form onSubmit={handleAddUnavailableDate} className="flex items-center gap-2">
            <input
              type="date"
              required
              value={newUnavailableDate}
              onChange={(e) => setNewUnavailableDate(e.target.value)}
              className="flex-1 px-3 py-1.5 text-xs font-mono bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#F5F6F8] focus:outline-none focus:border-[#C9A24D]"
            />
            <button
              type="submit"
              disabled={busyId === 'dates'}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#C9A24D] text-[#0B0D10] rounded-md hover:bg-[#D8B464] whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Block Date
            </button>
          </form>

          {agent.unavailableDates.length === 0 ? (
            <p className="text-xs text-[#6B7484] py-2">No blocked dates on your calendar.</p>
          ) : (
            <ul className="divide-y divide-[#242A35] border border-[#242A35] rounded-md">
              {agent.unavailableDates.map((d) => (
                <li key={d} className="px-3 py-2 flex items-center justify-between text-xs font-mono">
                  <span className="text-[#E6E8EC]">{d}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveUnavailableDate(d)}
                    aria-label={`Unblock ${d}`}
                    className="text-[#6B7484] hover:text-[#F87171]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
