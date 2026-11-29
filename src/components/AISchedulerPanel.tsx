import React, { useEffect, useState } from 'react';
import { CalendarCheck, MessageSquare, Send, Sparkles, UserCheck } from 'lucide-react';
import { getAuthToken } from '../firebase';
import type {
  AIChatBookingProposal,
  AIChatResponse,
  AIScheduleResponse,
  CandidateSlot,
  DeskAgent,
  DeskProperty,
  DeskRealtor,
  DeskVisit,
} from '../types';
import { createValidatedVisit, saveClient, saveRealtor } from '../services/deskService';
import { LIMITS } from '../validation/schemas';

interface AISchedulerPanelProps {
  properties: DeskProperty[];
  agents: DeskAgent[];
  realtors: DeskRealtor[];
  visits: DeskVisit[];
  onBookingConfirmed: (message: string) => void;
}

function getDefaultDateOffset(days: number): string {
  const dt = new Date(Date.now() + days * 86400000);
  return dt.toISOString().slice(0, 10);
}

export function AISchedulerPanel({
  properties,
  agents,
  realtors,
  visits,
  onBookingConfirmed,
}: AISchedulerPanelProps) {
  const [mode, setMode] = useState<'structured' | 'assistant'>('structured');

  // Structured Intake State (Section 3)
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');

  const [selectedRealtorId, setSelectedRealtorId] = useState<string>('new');
  const [realtorName, setRealtorName] = useState('');
  const [realtorAgency, setRealtorAgency] = useState('');
  const [realtorPhone, setRealtorPhone] = useState('');
  const [realtorEmail, setRealtorEmail] = useState('');

  const [propertyId, setPropertyId] = useState(properties[0]?.propertyId || '');
  const [preferredAgentId, setPreferredAgentId] = useState('');
  const [preferredDate, setPreferredDate] = useState(getDefaultDateOffset(1));
  const [preferredTime, setPreferredTime] = useState('11:00');
  const [altDate1, setAltDate1] = useState(getDefaultDateOffset(2));
  const [altDate2, setAltDate2] = useState('');
  const [requirements, setRequirements] = useState('');

  const [analyzing, setAnalyzing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AIScheduleResponse | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<CandidateSlot | null>(null);

  // Natural Language Assistant State (Section 6)
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<
    Array<{
      role: 'user' | 'assistant';
      text: string;
      proposal?: AIChatBookingProposal | null;
      selectedProposalSlot?: CandidateSlot | null;
    }>
  >([
    {
      role: 'assistant',
      text: 'Describe a property visit request in plain language—for example: "Schedule Rahul Sharma to visit Ravenscroft Stone Manor tomorrow at 11:00 with realtor Priya Nair." I will verify property hours, agent schedules, and existing bookings before you confirm.',
    },
  ]);
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  useEffect(() => {
    if (!propertyId && properties.length > 0) {
      setPropertyId(properties[0].propertyId);
    }
  }, [properties, propertyId]);

  const handleAnalyzeAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    setScheduleError(null);
    setAiResult(null);
    setSelectedSlot(null);

    const property = properties.find((p) => p.propertyId === propertyId);
    if (!property) {
      setScheduleError('Please select a property first.');
      return;
    }
    if (!clientName.trim() || !clientPhone.trim() || !clientEmail.trim()) {
      setScheduleError('Client name, phone, and email are required.');
      return;
    }

    const activeRealtor =
      selectedRealtorId !== 'new'
        ? realtors.find((r) => r.realtorId === selectedRealtorId)
        : null;

    setAnalyzing(true);
    try {
      const token = await getAuthToken();
      const response = await fetch('/api/ai/schedule', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          clientName: clientName.trim(),
          clientPhone: clientPhone.trim(),
          clientEmail: clientEmail.trim(),
          realtorName: activeRealtor ? activeRealtor.fullName : realtorName.trim(),
          realtorAgency: activeRealtor ? activeRealtor.agencyName : realtorAgency.trim(),
          property,
          agents,
          existingVisits: visits,
          preferredDate,
          preferredTime,
          alternativeDates: [altDate1, altDate2].filter(Boolean),
          requirements: requirements.trim(),
          preferredAgentId: preferredAgentId || undefined,
        }),
      });

      const data = (await response.json()) as AIScheduleResponse & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || 'Failed to analyze availability.');
      }
      setAiResult(data);
      setSelectedSlot(data.recommendedSlot);
    } catch (err) {
      setScheduleError(err instanceof Error ? err.message : 'Unable to reach AI scheduling backend.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleConfirmStructuredBooking = async () => {
    if (!selectedSlot) return;
    const property = properties.find((p) => p.propertyId === selectedSlot.propertyId);
    const agent = agents.find((a) => a.agentId === selectedSlot.agentId);
    if (!property || !agent) {
      setScheduleError('Selected property or viewing agent is no longer available.');
      return;
    }

    setConfirming(true);
    setScheduleError(null);
    try {
      let resolvedRealtorId = selectedRealtorId !== 'new' ? selectedRealtorId : '';
      if (selectedRealtorId === 'new' && realtorName.trim()) {
        resolvedRealtorId = await saveRealtor({
          fullName: realtorName.trim(),
          agencyName: realtorAgency.trim() || 'Independent Referral',
          phoneNumber: realtorPhone.trim() || '+1-555-0100',
          email: realtorEmail.trim() || 'referral@agency.example.com',
        });
      }

      const clientId = await saveClient({
        fullName: clientName.trim(),
        phoneNumber: clientPhone.trim(),
        email: clientEmail.trim(),
        realtorId: resolvedRealtorId,
        propertyId: property.propertyId,
        requirements: requirements.trim(),
        preferredVisitDate: preferredDate,
        preferredTime,
        assignedAgentEmails: [agent.email],
      });

      await createValidatedVisit({
        clientId,
        property,
        realtorId: resolvedRealtorId,
        agent,
        visitDate: selectedSlot.visitDate,
        startTime: selectedSlot.startTime,
        status: 'confirmed',
        notes: requirements.trim() || `AI-validated booking via ${selectedSlot.reason}`,
        existingVisits: visits,
      });

      setAiResult(null);
      setSelectedSlot(null);
      setClientName('');
      setClientPhone('');
      setClientEmail('');
      setRequirements('');
      onBookingConfirmed(
        `Confirmed visit for ${clientName.trim()} at ${property.propertyName} on ${selectedSlot.visitDate} at ${selectedSlot.startTime} with ${agent.fullName}.`,
      );
    } catch (err) {
      setScheduleError(err instanceof Error ? err.message : 'Booking validation failed.');
    } finally {
      setConfirming(false);
    }
  };

  const handleSendChat = async (promptText?: string) => {
    const message = (promptText ?? chatInput).trim();
    if (!message || chatBusy) return;

    setChatError(null);
    setChatMessages((prev) => [...prev, { role: 'user', text: message }]);
    if (!promptText) setChatInput('');
    setChatBusy(true);

    try {
      const token = await getAuthToken();
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message,
          todayIso: new Date().toISOString().slice(0, 10),
          properties,
          agents,
          existingVisits: visits,
          realtors,
        }),
      });

      const data = (await response.json()) as AIChatResponse & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || 'AI Assistant could not process the request.');
      }

      setChatMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.reply,
          proposal: data.proposal,
          selectedProposalSlot: data.proposal?.recommendedSlot ?? null,
        },
      ]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Assistant request failed.');
    } finally {
      setChatBusy(false);
    }
  };

  const handleConfirmChatProposal = async (
    proposal: AIChatBookingProposal,
    slot: CandidateSlot,
  ) => {
    const property = properties.find((p) => p.propertyId === slot.propertyId);
    const agent = agents.find((a) => a.agentId === slot.agentId);
    if (!property || !agent) {
      setChatError('Referenced property or viewing agent could not be found.');
      return;
    }

    setConfirming(true);
    setChatError(null);
    try {
      const existingRealtor = realtors.find(
        (r) => r.fullName.toLowerCase() === proposal.realtorName.toLowerCase(),
      );
      const realtorId = existingRealtor
        ? existingRealtor.realtorId
        : await saveRealtor({
            fullName: proposal.realtorName,
            agencyName: proposal.realtorAgency,
            phoneNumber: proposal.realtorPhone,
            email: proposal.realtorEmail,
          });

      const clientId = await saveClient({
        fullName: proposal.clientName,
        phoneNumber: proposal.clientPhone,
        email: proposal.clientEmail,
        realtorId,
        propertyId: property.propertyId,
        requirements: proposal.requirements,
        preferredVisitDate: proposal.preferredDate,
        preferredTime: proposal.preferredTime,
        assignedAgentEmails: [agent.email],
      });

      await createValidatedVisit({
        clientId,
        property,
        realtorId,
        agent,
        visitDate: slot.visitDate,
        startTime: slot.startTime,
        status: 'confirmed',
        notes: proposal.requirements,
        existingVisits: visits,
      });

      onBookingConfirmed(
        `Backend validated and saved visit for ${proposal.clientName} at ${property.propertyName} on ${slot.visitDate} (${slot.startTime}–${slot.endTime}) with ${agent.fullName}.`,
      );
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Backend rejected booking confirmation.');
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F5F6F8]">
            AI Scheduling Desk
          </h1>
          <p className="text-sm text-[#9AA3B2] mt-1">
            Internal conflict-checked scheduling powered by Gemini and enforced by backend availability validation.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#13171E] border border-[#282E3A] rounded-md">
          <button
            type="button"
            onClick={() => setMode('structured')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
              mode === 'structured'
                ? 'bg-[#C9A24D] text-[#0B0D10]'
                : 'text-[#9AA3B2] hover:text-[#F5F6F8]'
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            Intake &amp; Slot Finder
          </button>
          <button
            type="button"
            onClick={() => setMode('assistant')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
              mode === 'assistant'
                ? 'bg-[#C9A24D] text-[#0B0D10]'
                : 'text-[#9AA3B2] hover:text-[#F5F6F8]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            AI Assistant
          </button>
        </div>
      </div>

      {mode === 'structured' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Intake Form */}
          <form
            onSubmit={handleAnalyzeAvailability}
            className="lg:col-span-7 bg-[#11141B] border border-[#242A35] rounded-md p-6 space-y-6"
          >
            {scheduleError && (
              <div className="px-4 py-3 text-xs text-[#FCA5A5] bg-[#DC2626]/10 border border-[#DC2626]/40 rounded-md">
                {scheduleError}
              </div>
            )}

            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-[#F5F6F8]">1. Client Details</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  maxLength={LIMITS.NAME_MAX}
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Client Full Name"
                  className="px-3 py-2 text-sm bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#F5F6F8] focus:outline-none focus:border-[#C9A24D]"
                />
                <input
                  type="text"
                  required
                  maxLength={LIMITS.PHONE_MAX}
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder="Client Phone"
                  className="px-3 py-2 text-sm font-mono bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#F5F6F8] focus:outline-none focus:border-[#C9A24D]"
                />
                <input
                  type="email"
                  required
                  maxLength={LIMITS.EMAIL_MAX}
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="Client Email"
                  className="px-3 py-2 text-sm bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#F5F6F8] focus:outline-none focus:border-[#C9A24D]"
                />
              </div>
            </div>

            <div className="space-y-4 border-t border-[#242A35] pt-5">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-sm font-semibold text-[#F5F6F8]">
                  2. Referral Realtor (Separate from Viewing Agent)
                </h2>
                <select
                  value={selectedRealtorId}
                  onChange={(e) => setSelectedRealtorId(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#E6E8EC] focus:outline-none focus:border-[#C9A24D]"
                >
                  <option value="new">New Referral Realtor</option>
                  {realtors.map((r) => (
                    <option key={r.realtorId} value={r.realtorId}>
                      {r.fullName} · {r.agencyName}
                    </option>
                  ))}
                </select>
              </div>

              {selectedRealtorId === 'new' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    maxLength={LIMITS.NAME_MAX}
                    value={realtorName}
                    onChange={(e) => setRealtorName(e.target.value)}
                    placeholder="Realtor Full Name"
                    className="px-3 py-2 text-sm bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#F5F6F8] focus:outline-none focus:border-[#C9A24D]"
                  />
                  <input
                    type="text"
                    maxLength={LIMITS.AGENCY_MAX}
                    value={realtorAgency}
                    onChange={(e) => setRealtorAgency(e.target.value)}
                    placeholder="Brokerage / Agency Name"
                    className="px-3 py-2 text-sm bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#F5F6F8] focus:outline-none focus:border-[#C9A24D]"
                  />
                  <input
                    type="text"
                    maxLength={LIMITS.PHONE_MAX}
                    value={realtorPhone}
                    onChange={(e) => setRealtorPhone(e.target.value)}
                    placeholder="Realtor Phone"
                    className="px-3 py-2 text-sm font-mono bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#F5F6F8] focus:outline-none focus:border-[#C9A24D]"
                  />
                  <input
                    type="email"
                    maxLength={LIMITS.EMAIL_MAX}
                    value={realtorEmail}
                    onChange={(e) => setRealtorEmail(e.target.value)}
                    placeholder="Realtor Email"
                    className="px-3 py-2 text-sm bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#F5F6F8] focus:outline-none focus:border-[#C9A24D]"
                  />
                </div>
              )}
            </div>

            <div className="space-y-4 border-t border-[#242A35] pt-5">
              <h2 className="text-sm font-semibold text-[#F5F6F8]">
                3. Property, Preferences &amp; Requirements
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#8D96A6] mb-1">Property to Visit</label>
                  <select
                    value={propertyId}
                    onChange={(e) => setPropertyId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#F5F6F8] focus:outline-none focus:border-[#C9A24D]"
                  >
                    {properties.map((p) => (
                      <option key={p.propertyId} value={p.propertyId}>
                        {p.propertyName} ({p.visitDuration}m)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#8D96A6] mb-1">
                    Preferred Viewing Agent (Optional)
                  </label>
                  <select
                    value={preferredAgentId}
                    onChange={(e) => setPreferredAgentId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#F5F6F8] focus:outline-none focus:border-[#C9A24D]"
                  >
                    <option value="">Auto-assign best available agent</option>
                    {agents
                      .filter((a) => a.active)
                      .map((a) => (
                        <option key={a.agentId} value={a.agentId}>
                          {a.fullName} ({a.workingHours.start}–{a.workingHours.end})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#8D96A6] mb-1">Preferred Date</label>
                  <input
                    type="date"
                    required
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#F5F6F8] focus:outline-none focus:border-[#C9A24D]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#8D96A6] mb-1">Preferred Time</label>
                  <input
                    type="time"
                    required
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#F5F6F8] focus:outline-none focus:border-[#C9A24D]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#8D96A6] mb-1">Alternative Date 1</label>
                  <input
                    type="date"
                    value={altDate1}
                    onChange={(e) => setAltDate1(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#F5F6F8] focus:outline-none focus:border-[#C9A24D]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#8D96A6] mb-1">Alternative Date 2</label>
                  <input
                    type="date"
                    value={altDate2}
                    onChange={(e) => setAltDate2(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#F5F6F8] focus:outline-none focus:border-[#C9A24D]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#8D96A6] mb-1">Special Requirements</label>
                <textarea
                  rows={2}
                  maxLength={LIMITS.REQUIREMENTS_MAX}
                  value={requirements}
                  onChange={(e) => setRequirements(e.target.value)}
                  placeholder="Key access notes, architect walkthrough, or cellar inspection request..."
                  className="w-full px-3 py-2 text-sm bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#F5F6F8] focus:outline-none focus:border-[#C9A24D]"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={analyzing || properties.length === 0 || agents.length === 0}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#C9A24D] text-[#0B0D10] rounded-md hover:bg-[#D8B464] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-4 h-4" />
                {analyzing ? 'Checking Availability...' : 'Analyze & Suggest Slots'}
              </button>
            </div>
          </form>

          {/* AI Recommendation Panel */}
          <div className="lg:col-span-5 bg-[#11141B] border border-[#242A35] rounded-md p-6 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#F5F6F8]">
              Verified Slot Recommendation
            </h2>

            {!aiResult ? (
              <p className="text-sm text-[#8D96A6] leading-relaxed">
                Submit client preferences on the left to evaluate property availability, agent
                working hours, unavailable dates, and existing appointment conflicts. Bookings are
                only confirmed after backend validation succeeds.
              </p>
            ) : (
              <div className="space-y-5">
                <div className="p-4 bg-[#161A22] border border-[#282E3A] rounded-md">
                  <p className="text-xs font-mono text-[#C9A24D] mb-1">AI Analysis</p>
                  <p className="text-sm text-[#E6E8EC] leading-relaxed">{aiResult.explanation}</p>
                </div>

                {aiResult.conflictsDetected.length > 0 && (
                  <div className="p-4 bg-[#DC2626]/10 border border-[#DC2626]/30 rounded-md space-y-1.5">
                    <p className="text-xs font-semibold text-[#FCA5A5]">
                      Conflicts Detected on Preferred Slot
                    </p>
                    <ul className="space-y-1 text-xs text-[#FECACA]">
                      {aiResult.conflictsDetected.map((c, idx) => (
                        <li key={idx}>· {c}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {aiResult.recommendedSlot && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-[#9AA3B2]">Select a Verified Slot</p>
                    {[aiResult.recommendedSlot, ...aiResult.alternatives].map((slot) => {
                      const isSelected =
                        selectedSlot?.visitDate === slot.visitDate &&
                        selectedSlot?.startTime === slot.startTime &&
                        selectedSlot?.agentId === slot.agentId;
                      return (
                        <button
                          key={`${slot.visitDate}_${slot.startTime}_${slot.agentId}`}
                          type="button"
                          onClick={() => setSelectedSlot(slot)}
                          className={`w-full text-left p-3.5 rounded-md border transition-colors ${
                            isSelected
                              ? 'border-[#C9A24D] bg-[#C9A24D]/10'
                              : 'border-[#282E3A] bg-[#0B0D10] hover:border-[#3A4252]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono tabular-nums text-sm font-semibold text-[#F5F6F8]">
                              {slot.visitDate} · {slot.startTime}–{slot.endTime}
                            </span>
                            <span className="text-xs text-[#34D399]">
                              {slot === aiResult.recommendedSlot ? 'Best Match' : 'Alternative'}
                            </span>
                          </div>
                          <p className="text-xs text-[#9AA3B2] mt-1">
                            Viewing Agent: <span className="text-[#E6E8EC]">{slot.agentName}</span>
                          </p>
                          <p className="text-xs text-[#7B8494] mt-0.5">{slot.reason}</p>
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedSlot && (
                  <button
                    type="button"
                    disabled={confirming}
                    onClick={handleConfirmStructuredBooking}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#C9A24D] text-[#0B0D10] rounded-md hover:bg-[#D8B464] disabled:opacity-50 transition-colors"
                  >
                    <UserCheck className="w-4 h-4" />
                    {confirming ? 'Validating & Saving...' : 'Validate & Confirm Booking'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Natural-Language AI Assistant Mode (Section 6) */
        <div className="bg-[#11141B] border border-[#242A35] rounded-md overflow-hidden flex flex-col max-w-4xl">
          <div className="px-5 py-3.5 border-b border-[#242A35] flex flex-wrap items-center justify-between gap-3 bg-[#141820]">
            <span className="text-xs font-medium text-[#C9A24D]">
              Natural-Language Booking Assistant
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  handleSendChat(
                    `Schedule Rahul Sharma to visit ${properties[0]?.propertyName || 'Ravenscroft Stone Manor'} tomorrow at 11:00 with realtor Priya Nair from Sterling Heritage.`,
                  )
                }
                className="px-2.5 py-1 text-xs text-[#C7CEDB] bg-[#0B0D10] border border-[#282E3A] rounded-sm hover:border-[#C9A24D] transition-colors whitespace-nowrap"
              >
                Example: Schedule Rahul Sharma
              </button>
              <button
                type="button"
                onClick={() =>
                  handleSendChat(
                    `Book Vikram Mehta for ${properties[1]?.propertyName || 'Bramwell Rowhouse Terrace'} in 2 days at 14:30; needs cellar inspection.`,
                  )
                }
                className="px-2.5 py-1 text-xs text-[#C7CEDB] bg-[#0B0D10] border border-[#282E3A] rounded-sm hover:border-[#C9A24D] transition-colors whitespace-nowrap"
              >
                Example: Book Vikram Mehta
              </button>
            </div>
          </div>

          <div className="p-5 space-y-4 max-h-[520px] overflow-y-auto">
            {chatMessages.map((msg, idx) => (
              <div
                key={idx}
                className={`p-4 rounded-md border ${
                  msg.role === 'user'
                    ? 'bg-[#171C26] border-[#2C3342] ml-8'
                    : 'bg-[#0B0D10] border-[#242A35] mr-4'
                }`}
              >
                <p className="text-xs font-mono text-[#8D96A6] mb-1">
                  {msg.role === 'user' ? 'Administrator' : 'Blackthorn AI Scheduler'}
                </p>
                <p className="text-sm text-[#E6E8EC] leading-relaxed">{msg.text}</p>

                {msg.proposal && (
                  <div className="mt-4 pt-4 border-t border-[#242A35] space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <span className="text-[#8D96A6] block">Client</span>
                        <span className="text-[#F5F6F8] font-medium">{msg.proposal.clientName}</span>
                      </div>
                      <div>
                        <span className="text-[#8D96A6] block">Referral Realtor</span>
                        <span className="text-[#F5F6F8] font-medium">
                          {msg.proposal.realtorName}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#8D96A6] block">Property</span>
                        <span className="text-[#F5F6F8] font-medium">{msg.proposal.propertyName}</span>
                      </div>
                    </div>

                    {msg.proposal.recommendedSlot ? (
                      <div className="space-y-2">
                        {[msg.proposal.recommendedSlot, ...msg.proposal.alternatives]
                          .slice(0, 3)
                          .map((slot) => {
                            const active =
                              msg.selectedProposalSlot?.visitDate === slot.visitDate &&
                              msg.selectedProposalSlot?.startTime === slot.startTime &&
                              msg.selectedProposalSlot?.agentId === slot.agentId;
                            return (
                              <button
                                key={`${slot.visitDate}_${slot.startTime}_${slot.agentId}`}
                                type="button"
                                onClick={() =>
                                  setChatMessages((prev) =>
                                    prev.map((m, i) =>
                                      i === idx ? { ...m, selectedProposalSlot: slot } : m,
                                    ),
                                  )
                                }
                                className={`w-full text-left p-3 rounded-md border text-xs transition-colors ${
                                  active
                                    ? 'border-[#C9A24D] bg-[#C9A24D]/10'
                                    : 'border-[#282E3A] bg-[#13171E] hover:border-[#3A4252]'
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-mono tabular-nums font-semibold text-[#F5F6F8]">
                                    {slot.visitDate} · {slot.startTime}–{slot.endTime}
                                  </span>
                                  <span className="text-[#34D399]">Agent: {slot.agentName}</span>
                                </div>
                                <p className="text-[#9AA3B2] mt-1">{slot.reason}</p>
                              </button>
                            );
                          })}

                        {msg.selectedProposalSlot && (
                          <button
                            type="button"
                            disabled={confirming}
                            onClick={() =>
                              handleConfirmChatProposal(msg.proposal!, msg.selectedProposalSlot!)
                            }
                            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#C9A24D] text-[#0B0D10] rounded-md hover:bg-[#D8B464] disabled:opacity-50 transition-colors"
                          >
                            <CalendarCheck className="w-3.5 h-3.5" />
                            {confirming ? 'Validating...' : 'Validate & Confirm Booking'}
                          </button>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-[#FCA5A5]">
                        No open slots found. Try another date or adjust agent working hours.
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {chatError && (
            <div className="mx-5 mb-3 px-4 py-2.5 text-xs text-[#FCA5A5] bg-[#DC2626]/10 border border-[#DC2626]/40 rounded-md">
              {chatError}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendChat();
            }}
            className="p-4 border-t border-[#242A35] flex items-center gap-3 bg-[#141820]"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder='e.g. "Schedule Rahul Sharma to visit Ravenscroft Stone Manor tomorrow at 11:00"'
              className="flex-1 px-3.5 py-2 text-sm bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#F5F6F8] focus:outline-none focus:border-[#C9A24D]"
            />
            <button
              type="submit"
              disabled={chatBusy || !chatInput.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[#C9A24D] text-[#0B0D10] rounded-md hover:bg-[#D8B464] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              {chatBusy ? 'Thinking...' : 'Ask Assistant'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
