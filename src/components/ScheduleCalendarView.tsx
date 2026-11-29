import { useMemo, useState } from 'react';
import { Calendar, Check, Clock, Edit3, XCircle } from 'lucide-react';
import type { DeskAgent, DeskClient, DeskProperty, DeskRealtor, DeskVisit, VisitStatus } from '../types';

interface ScheduleCalendarViewProps {
  visits: DeskVisit[];
  properties: DeskProperty[];
  clients: DeskClient[];
  agents: DeskAgent[];
  realtors: DeskRealtor[];
  onQuickStatus: (visit: DeskVisit, status: VisitStatus) => Promise<void>;
  onOpenEditVisit: (visit: DeskVisit) => void;
}

export function ScheduleCalendarView({
  visits,
  properties,
  clients,
  agents,
  realtors,
  onQuickStatus,
  onOpenEditVisit,
}: ScheduleCalendarViewProps) {
  const [viewMode, setViewMode] = useState<'daily' | 'weekly'>('weekly');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));

  const propMap = useMemo(() => new Map(properties.map((p) => [p.propertyId, p])), [properties]);
  const clientMap = useMemo(() => new Map(clients.map((c) => [c.clientId, c])), [clients]);
  const agentMap = useMemo(() => new Map(agents.map((a) => [a.agentId, a])), [agents]);
  const realtorMap = useMemo(() => new Map(realtors.map((r) => [r.realtorId, r])), [realtors]);

  const weekDates = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const base = new Date(Date.UTC(y, m - 1, d));
    const list: Array<{ iso: string; label: string }> = [];
    for (let i = 0; i < 7; i++) {
      const dt = new Date(base.getTime() + i * 86400000);
      const iso = dt.toISOString().slice(0, 10);
      const label = dt.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      });
      list.push({ iso, label });
    }
    return list;
  }, [selectedDate]);

  const dailyVisits = useMemo(
    () => visits.filter((v) => v.visitDate === selectedDate),
    [visits, selectedDate],
  );

  const statusColor = (status: VisitStatus) => {
    if (status === 'confirmed') return 'text-[#34D399]';
    if (status === 'pending') return 'text-[#FBBF24]';
    if (status === 'completed') return 'text-[#93C5FD]';
    return 'text-[#F87171]';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F5F6F8]">
            Daily &amp; Weekly Schedule
          </h1>
          <p className="text-sm text-[#9AA3B2] mt-1">
            Inspect upcoming property appointments, approve pending requests, or reschedule slots.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-[#11141B] border border-[#282E3A] rounded-md px-3 py-1.5">
            <Calendar className="w-4 h-4 text-[#C9A24D]" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="text-xs font-mono bg-transparent text-[#F5F6F8] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#13171E] border border-[#282E3A] rounded-md">
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'daily'
                  ? 'bg-[#C9A24D] text-[#0B0D10]'
                  : 'text-[#9AA3B2] hover:text-[#F5F6F8]'
              }`}
            >
              Daily
            </button>
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'weekly'
                  ? 'bg-[#C9A24D] text-[#0B0D10]'
                  : 'text-[#9AA3B2] hover:text-[#F5F6F8]'
              }`}
            >
              7-Day Week
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'daily' ? (
        <div className="bg-[#11141B] border border-[#242A35] rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#242A35] flex items-center justify-between">
            <span className="font-mono text-xs text-[#C9A24D]">{selectedDate}</span>
            <span className="text-xs text-[#8D96A6] tabular-nums">
              {dailyVisits.length} scheduled visits
            </span>
          </div>

          {dailyVisits.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#8D96A6]">
              No appointments scheduled on {selectedDate}.
            </div>
          ) : (
            <div className="divide-y divide-[#242A35]">
              {dailyVisits.map((visit) => {
                const prop = propMap.get(visit.propertyId);
                const client = clientMap.get(visit.clientId);
                const agent = agentMap.get(visit.assignedAgentId);
                const realtor = realtorMap.get(visit.realtorId);
                return (
                  <div
                    key={visit.visitId}
                    className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-[#151922] transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono tabular-nums font-semibold text-[#F5F6F8] inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#C9A24D]" />
                          {visit.startTime}–{visit.endTime}
                        </span>
                        <span aria-hidden="true" className="text-[#4B5565]">·</span>
                        <span className={`font-medium capitalize ${statusColor(visit.status)}`}>
                          {visit.status}
                        </span>
                      </div>
                      <p className="font-display text-lg text-[#F5F6F8]">
                        {prop?.propertyName || 'Property'} <span className="text-[#6B7484]">for</span>{' '}
                        {client?.fullName || 'Client'}
                      </p>
                      <p className="text-xs text-[#9AA3B2]">
                        Viewing Agent: <span className="text-[#E6E8EC]">{agent?.fullName || visit.assignedAgentEmail}</span>
                        {realtor && (
                          <>
                            {' '}<span aria-hidden="true">·</span> Referral Realtor:{' '}
                            <span className="text-[#C7CEDB]">{realtor.fullName}</span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {visit.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => onQuickStatus(visit, 'confirmed')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#34D399] border border-[#34D399]/30 rounded-md hover:bg-[#34D399]/10 transition-colors"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Approve
                        </button>
                      )}
                      {visit.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => onQuickStatus(visit, 'completed')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#93C5FD] border border-[#93C5FD]/30 rounded-md hover:bg-[#93C5FD]/10 transition-colors"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Complete
                        </button>
                      )}
                      {visit.status !== 'cancelled' && visit.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => onQuickStatus(visit, 'cancelled')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#F87171] border border-[#DC2626]/30 rounded-md hover:bg-[#DC2626]/10 transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Cancel
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenEditVisit(visit)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#E6E8EC] border border-[#282E3A] rounded-md hover:border-[#C9A24D] transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Reschedule
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-px bg-[#242A35] border border-[#242A35] rounded-md overflow-hidden">
          {weekDates.map((day) => {
            const dayList = visits.filter((v) => v.visitDate === day.iso);
            return (
              <div key={day.iso} className="bg-[#11141B] min-h-[260px] flex flex-col">
                <div className="px-3 py-2.5 border-b border-[#242A35] flex items-center justify-between">
                  <span className="text-xs font-medium text-[#E6E8EC]">{day.label}</span>
                  <span className="font-mono text-xs text-[#6B7484] tabular-nums">
                    {dayList.length}
                  </span>
                </div>

                <div className="p-2.5 space-y-2 flex-1">
                  {dayList.length === 0 ? (
                    <p className="text-xs text-[#555E6E] py-4 text-center">Open</p>
                  ) : (
                    dayList.map((visit) => {
                      const prop = propMap.get(visit.propertyId);
                      const client = clientMap.get(visit.clientId);
                      const agent = agentMap.get(visit.assignedAgentId);
                      return (
                        <button
                          key={visit.visitId}
                          type="button"
                          onClick={() => onOpenEditVisit(visit)}
                          className="w-full text-left p-2.5 rounded-sm bg-[#161A22] border border-[#282E3A] hover:border-[#C9A24D] transition-colors space-y-1"
                        >
                          <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums">
                            <span className="text-[#C9A24D]">{visit.startTime}</span>
                            <span className={`capitalize ${statusColor(visit.status)}`}>
                              {visit.status}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-[#F5F6F8] truncate">
                            {prop?.propertyName || 'Property'}
                          </p>
                          <p className="text-[11px] text-[#9AA3B2] truncate">
                            {client?.fullName || 'Client'}
                          </p>
                          <p className="text-[11px] text-[#6B7484] truncate">
                            {agent?.fullName || visit.assignedAgentEmail}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
