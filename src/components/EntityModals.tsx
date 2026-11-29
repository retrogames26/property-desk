import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type {
  DeskAgent,
  DeskClient,
  DeskProperty,
  DeskRealtor,
  DeskVisit,
  PropertyImageKey,
  PropertyType,
  VisitStatus,
} from '../types';
import {
  IMAGE_KEYS,
  LIMITS,
  PROPERTY_IMAGE_ASSETS,
  PROPERTY_TYPES,
  VISIT_STATUSES,
  WEEKDAYS,
} from '../validation/schemas';

/* ============================================================================
 * Property Modal
 * ==========================================================================*/
export function PropertyModal({
  isOpen,
  initial,
  onClose,
  onSave,
}: {
  isOpen: boolean;
  initial: DeskProperty | null;
  onClose: () => void;
  onSave: (payload: Omit<DeskProperty, 'propertyId'> & { propertyId?: string }) => Promise<void>;
}) {
  const [propertyName, setPropertyName] = useState('');
  const [address, setAddress] = useState('');
  const [propertyType, setPropertyType] = useState<PropertyType>('Manor');
  const [price, setPrice] = useState('1850000');
  const [visitDuration, setVisitDuration] = useState('45');
  const [days, setDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:30');
  const [imageKey, setImageKey] = useState<PropertyImageKey>('manor');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErr(null);
    if (initial) {
      setPropertyName(initial.propertyName);
      setAddress(initial.address);
      setPropertyType(initial.propertyType);
      setPrice(String(initial.price));
      setVisitDuration(String(initial.visitDuration));
      setDays(initial.availability.days);
      setStartTime(initial.availability.startTime);
      setEndTime(initial.availability.endTime);
      setImageKey(initial.imageKey);
      setActive(initial.active);
    } else {
      setPropertyName('');
      setAddress('');
      setPropertyType('Manor');
      setPrice('1850000');
      setVisitDuration('45');
      setDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
      setStartTime('09:00');
      setEndTime('17:30');
      setImageKey('manor');
      setActive(true);
    }
  }, [isOpen, initial]);

  if (!isOpen) return null;

  const toggleDay = (d: string) => {
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      await onSave({
        propertyId: initial?.propertyId,
        propertyName,
        address,
        propertyType,
        price: Number(price) || 0,
        visitDuration: Number(visitDuration) || 45,
        availability: { days, startTime, endTime },
        imageKey,
        active,
      });
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to save property.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={initial ? 'Edit Property' : 'Add Property'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {err && <ErrorBanner message={err} />}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Property Name">
            <input
              type="text"
              required
              maxLength={LIMITS.PROPERTY_NAME_MAX}
              value={propertyName}
              onChange={(e) => setPropertyName(e.target.value)}
              className={INPUT_CLS}
            />
          </Field>
          <Field label="Property Type">
            <select
              value={propertyType}
              onChange={(e) => setPropertyType(e.target.value as PropertyType)}
              className={INPUT_CLS}
            >
              {PROPERTY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Street Address">
          <input
            type="text"
            required
            maxLength={LIMITS.ADDRESS_MAX}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className={INPUT_CLS}
          />
        </Field>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Field label="Price ($)">
            <input
              type="number"
              min={0}
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className={`${INPUT_CLS} font-mono tabular-nums`}
            />
          </Field>
          <Field label="Visit Duration (m)">
            <input
              type="number"
              min={15}
              max={240}
              required
              value={visitDuration}
              onChange={(e) => setVisitDuration(e.target.value)}
              className={`${INPUT_CLS} font-mono tabular-nums`}
            />
          </Field>
          <Field label="Open From">
            <input
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className={`${INPUT_CLS} font-mono`}
            />
          </Field>
          <Field label="Open Until">
            <input
              type="time"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className={`${INPUT_CLS} font-mono`}
            />
          </Field>
        </div>

        <Field label="Available Days">
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => toggleDay(d)}
                className={`px-2.5 py-1 text-xs rounded-sm border ${
                  days.includes(d)
                    ? 'border-[#C9A24D] bg-[#C9A24D]/15 text-[#F5F6F8]'
                    : 'border-[#282E3A] text-[#8D96A6]'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Architectural Plate">
          <div className="grid grid-cols-4 gap-2">
            {IMAGE_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setImageKey(k)}
                className={`p-1.5 rounded-sm border text-left ${
                  imageKey === k ? 'border-[#C9A24D] bg-[#C9A24D]/10' : 'border-[#282E3A]'
                }`}
              >
                <img
                  src={PROPERTY_IMAGE_ASSETS[k].src}
                  alt={PROPERTY_IMAGE_ASSETS[k].label}
                  referrerPolicy="no-referrer"
                  className="w-full h-10 object-cover rounded-xs mb-1"
                />
                <span className="block text-[11px] text-[#E6E8EC] truncate">{k}</span>
              </button>
            ))}
          </div>
        </Field>

        <label className="inline-flex items-center gap-2 text-xs text-[#E6E8EC]">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="accent-[#C9A24D]"
          />
          Property active for scheduling
        </label>

        <ModalFooter saving={saving} onClose={onClose} />
      </form>
    </ModalShell>
  );
}

/* ============================================================================
 * Agent Modal
 * ==========================================================================*/
export function AgentModal({
  isOpen,
  initial,
  onClose,
  onSave,
}: {
  isOpen: boolean;
  initial: DeskAgent | null;
  onClose: () => void;
  onSave: (payload: {
    agentId?: string;
    userUid?: string;
    fullName: string;
    phoneNumber: string;
    email: string;
    workingDays: string[];
    workingHours: { start: string; end: string };
    unavailableDates: string[];
    active: boolean;
  }) => Promise<void>;
}) {
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [workingDays, setWorkingDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('17:30');
  const [unavailableText, setUnavailableText] = useState('');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErr(null);
    if (initial) {
      setFullName(initial.fullName);
      setPhoneNumber(initial.phoneNumber);
      setEmail(initial.email);
      setWorkingDays(initial.workingDays);
      setStart(initial.workingHours.start);
      setEnd(initial.workingHours.end);
      setUnavailableText(initial.unavailableDates.join(', '));
      setActive(initial.active);
    } else {
      setFullName('');
      setPhoneNumber('');
      setEmail('');
      setWorkingDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
      setStart('09:00');
      setEnd('17:30');
      setUnavailableText('');
      setActive(true);
    }
  }, [isOpen, initial]);

  if (!isOpen) return null;

  const toggleDay = (d: string) => {
    setWorkingDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    const unavailableDates = unavailableText
      .split(',')
      .map((s) => s.trim())
      .filter((d) => LIMITS.DATE_REGEX.test(d));
    try {
      await onSave({
        agentId: initial?.agentId,
        userUid: initial?.userUid || '',
        fullName,
        phoneNumber,
        email,
        workingDays,
        workingHours: { start, end },
        unavailableDates,
        active,
      });
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to save viewing agent.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={initial ? 'Edit Viewing Agent' : 'Add Viewing Agent'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {err && <ErrorBanner message={err} />}
        <Field label="Agent Full Name">
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={INPUT_CLS}
          />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Phone Number">
            <input
              type="text"
              required
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              className={`${INPUT_CLS} font-mono`}
            />
          </Field>
          <Field label="Google Account Email">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={INPUT_CLS}
            />
          </Field>
        </div>

        <Field label="Working Days">
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => toggleDay(d)}
                className={`px-2.5 py-1 text-xs rounded-sm border ${
                  workingDays.includes(d)
                    ? 'border-[#C9A24D] bg-[#C9A24D]/15 text-[#F5F6F8]'
                    : 'border-[#282E3A] text-[#8D96A6]'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Shift Start">
            <input
              type="time"
              required
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className={`${INPUT_CLS} font-mono`}
            />
          </Field>
          <Field label="Shift End">
            <input
              type="time"
              required
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              className={`${INPUT_CLS} font-mono`}
            />
          </Field>
        </div>

        <Field label="Unavailable Dates (YYYY-MM-DD, comma separated)">
          <input
            type="text"
            value={unavailableText}
            onChange={(e) => setUnavailableText(e.target.value)}
            placeholder="2026-12-03, 2026-12-10"
            className={`${INPUT_CLS} font-mono`}
          />
        </Field>

        <label className="inline-flex items-center gap-2 text-xs text-[#E6E8EC]">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="accent-[#C9A24D]"
          />
          Agent active for visit assignments
        </label>

        <ModalFooter saving={saving} onClose={onClose} />
      </form>
    </ModalShell>
  );
}

/* ============================================================================
 * Realtor Modal
 * ==========================================================================*/
export function RealtorModal({
  isOpen,
  initial,
  onClose,
  onSave,
}: {
  isOpen: boolean;
  initial: DeskRealtor | null;
  onClose: () => void;
  onSave: (payload: {
    realtorId?: string;
    fullName: string;
    agencyName: string;
    phoneNumber: string;
    email: string;
  }) => Promise<void>;
}) {
  const [fullName, setFullName] = useState('');
  const [agencyName, setAgencyName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErr(null);
    setFullName(initial?.fullName || '');
    setAgencyName(initial?.agencyName || '');
    setPhoneNumber(initial?.phoneNumber || '');
    setEmail(initial?.email || '');
  }, [isOpen, initial]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      await onSave({ realtorId: initial?.realtorId, fullName, agencyName, phoneNumber, email });
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to save realtor.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={initial ? 'Edit Referral Realtor' : 'Add Referral Realtor'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {err && <ErrorBanner message={err} />}
        <Field label="Realtor Full Name">
          <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className={INPUT_CLS} />
        </Field>
        <Field label="Brokerage / Agency Name">
          <input type="text" required value={agencyName} onChange={(e) => setAgencyName(e.target.value)} className={INPUT_CLS} />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Phone Number">
            <input type="text" required value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} className={`${INPUT_CLS} font-mono`} />
          </Field>
          <Field label="Email">
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={INPUT_CLS} />
          </Field>
        </div>
        <ModalFooter saving={saving} onClose={onClose} />
      </form>
    </ModalShell>
  );
}

/* ============================================================================
 * Client Modal
 * ==========================================================================*/
export function ClientModal({
  isOpen,
  initial,
  properties,
  realtors,
  onClose,
  onSave,
}: {
  isOpen: boolean;
  initial: DeskClient | null;
  properties: DeskProperty[];
  realtors: DeskRealtor[];
  onClose: () => void;
  onSave: (payload: {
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
  }) => Promise<void>;
}) {
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [realtorId, setRealtorId] = useState('');
  const [propertyId, setPropertyId] = useState('');
  const [preferredVisitDate, setPreferredVisitDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('11:00');
  const [requirements, setRequirements] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErr(null);
    setFullName(initial?.fullName || '');
    setPhoneNumber(initial?.phoneNumber || '');
    setEmail(initial?.email || '');
    setRealtorId(initial?.realtorId || '');
    setPropertyId(initial?.propertyId || properties[0]?.propertyId || '');
    setPreferredVisitDate(initial?.preferredVisitDate || new Date().toISOString().slice(0, 10));
    setPreferredTime(initial?.preferredTime || '11:00');
    setRequirements(initial?.requirements || '');
  }, [isOpen, initial, properties]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      await onSave({
        clientId: initial?.clientId,
        fullName,
        phoneNumber,
        email,
        realtorId,
        propertyId,
        requirements,
        preferredVisitDate,
        preferredTime,
        assignedAgentEmails: initial?.assignedAgentEmails ?? [],
      });
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to save client.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={initial ? 'Edit Client' : 'Add Client'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {err && <ErrorBanner message={err} />}
        <Field label="Client Full Name">
          <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className={INPUT_CLS} />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Phone Number">
            <input type="text" required value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} className={`${INPUT_CLS} font-mono`} />
          </Field>
          <Field label="Email">
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={INPUT_CLS} />
          </Field>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Target Property">
            <select value={propertyId} onChange={(e) => setPropertyId(e.target.value)} className={INPUT_CLS}>
              {properties.map((p) => (
                <option key={p.propertyId} value={p.propertyId}>
                  {p.propertyName}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Referral Realtor">
            <select value={realtorId} onChange={(e) => setRealtorId(e.target.value)} className={INPUT_CLS}>
              <option value="">Direct Inquiry</option>
              {realtors.map((r) => (
                <option key={r.realtorId} value={r.realtorId}>
                  {r.fullName} ({r.agencyName})
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Preferred Date">
            <input type="date" value={preferredVisitDate} onChange={(e) => setPreferredVisitDate(e.target.value)} className={`${INPUT_CLS} font-mono`} />
          </Field>
          <Field label="Preferred Time">
            <input type="time" value={preferredTime} onChange={(e) => setPreferredTime(e.target.value)} className={`${INPUT_CLS} font-mono`} />
          </Field>
        </div>
        <Field label="Requirements">
          <textarea rows={2} value={requirements} onChange={(e) => setRequirements(e.target.value)} className={INPUT_CLS} />
        </Field>
        <ModalFooter saving={saving} onClose={onClose} />
      </form>
    </ModalShell>
  );
}

/* ============================================================================
 * Visit Modal (Create or Reschedule / Reassign with Backend Conflict Check)
 * ==========================================================================*/
export function VisitModal({
  isOpen,
  initial,
  clients,
  properties,
  agents,
  realtors,
  onClose,
  onSave,
}: {
  isOpen: boolean;
  initial: DeskVisit | null;
  clients: DeskClient[];
  properties: DeskProperty[];
  agents: DeskAgent[];
  realtors: DeskRealtor[];
  onClose: () => void;
  onSave: (payload: {
    visit: DeskVisit | null;
    clientId: string;
    property: DeskProperty;
    realtorId: string;
    agent: DeskAgent;
    visitDate: string;
    startTime: string;
    status: VisitStatus;
    notes: string;
  }) => Promise<void>;
}) {
  const [clientId, setClientId] = useState('');
  const [propertyId, setPropertyId] = useState('');
  const [realtorId, setRealtorId] = useState('');
  const [agentId, setAgentId] = useState('');
  const [visitDate, setVisitDate] = useState('');
  const [startTime, setStartTime] = useState('11:00');
  const [status, setStatus] = useState<VisitStatus>('confirmed');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErr(null);
    if (initial) {
      setClientId(initial.clientId);
      setPropertyId(initial.propertyId);
      setRealtorId(initial.realtorId);
      setAgentId(initial.assignedAgentId);
      setVisitDate(initial.visitDate);
      setStartTime(initial.startTime);
      setStatus(initial.status);
      setNotes(initial.notes);
    } else {
      setClientId(clients[0]?.clientId || '');
      setPropertyId(properties[0]?.propertyId || '');
      setRealtorId(clients[0]?.realtorId || '');
      setAgentId(agents[0]?.agentId || '');
      setVisitDate(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
      setStartTime('11:00');
      setStatus('confirmed');
      setNotes('');
    }
  }, [isOpen, initial, clients, properties, agents]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const property = properties.find((p) => p.propertyId === propertyId);
    const agent = agents.find((a) => a.agentId === agentId);
    if (!property || !agent || !clientId) {
      setErr('Client, property, and viewing agent are required.');
      return;
    }

    setSaving(true);
    setErr(null);
    try {
      await onSave({
        visit: initial,
        clientId,
        property,
        realtorId,
        agent,
        visitDate,
        startTime,
        status,
        notes,
      });
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to save appointment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={initial ? 'Reschedule / Assign Visit' : 'Schedule Validated Visit'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {err && <ErrorBanner message={err} />}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Client">
            <select
              disabled={Boolean(initial)}
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className={INPUT_CLS}
            >
              {clients.map((c) => (
                <option key={c.clientId} value={c.clientId}>
                  {c.fullName}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Property">
            <select value={propertyId} onChange={(e) => setPropertyId(e.target.value)} className={INPUT_CLS}>
              {properties.map((p) => (
                <option key={p.propertyId} value={p.propertyId}>
                  {p.propertyName} ({p.visitDuration}m)
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Assigned Viewing Agent">
            <select value={agentId} onChange={(e) => setAgentId(e.target.value)} className={INPUT_CLS}>
              {agents.map((a) => (
                <option key={a.agentId} value={a.agentId}>
                  {a.fullName} ({a.workingHours.start}–{a.workingHours.end})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Referral Realtor (Separate)">
            <select
              disabled={Boolean(initial)}
              value={realtorId}
              onChange={(e) => setRealtorId(e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">Direct Inquiry</option>
              {realtors.map((r) => (
                <option key={r.realtorId} value={r.realtorId}>
                  {r.fullName} ({r.agencyName})
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Field label="Visit Date">
            <input type="date" required value={visitDate} onChange={(e) => setVisitDate(e.target.value)} className={`${INPUT_CLS} font-mono`} />
          </Field>
          <Field label="Start Time">
            <input type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} className={`${INPUT_CLS} font-mono`} />
          </Field>
          <Field label="Status">
            <select value={status} onChange={(e) => setStatus(e.target.value as VisitStatus)} className={INPUT_CLS}>
              {VISIT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Appointment Notes">
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={INPUT_CLS} />
        </Field>
        <ModalFooter saving={saving} onClose={onClose} />
      </form>
    </ModalShell>
  );
}

/* ============================================================================
 * Shared Modal Helpers
 * ==========================================================================*/
const INPUT_CLS =
  'w-full px-3 py-2 text-sm bg-[#0B0D10] border border-[#282E3A] rounded-md text-[#F5F6F8] disabled:opacity-50 focus:outline-none focus:border-[#C9A24D]';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-medium text-[#9AA3B2] mb-1.5">{label}</label>
      {children}
    </div>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="px-4 py-2.5 text-xs text-[#FCA5A5] bg-[#DC2626]/10 border border-[#DC2626]/40 rounded-md">
      {message}
    </div>
  );
}

function ModalShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xl bg-[#13171E] border border-[#282E3A] rounded-lg overflow-hidden my-8">
        <div className="px-6 py-4 border-b border-[#242A35] flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold text-[#F5F6F8]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#8D96A6] hover:text-[#F5F6F8]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

function ModalFooter({ saving, onClose }: { saving: boolean; onClose: () => void }) {
  return (
    <div className="pt-3 border-t border-[#242A35] flex items-center justify-end gap-3">
      <button
        type="button"
        onClick={onClose}
        className="px-4 py-2 text-xs font-medium text-[#9AA3B2] border border-[#282E3A] rounded-md hover:text-[#F5F6F8]"
      >
        Cancel
      </button>
      <button
        type="submit"
        disabled={saving}
        className="px-4 py-2 text-xs font-semibold bg-[#C9A24D] text-[#0B0D10] rounded-md hover:bg-[#D8B464] disabled:opacity-50"
      >
        {saving ? 'Validating & Saving...' : 'Save Record'}
      </button>
    </div>
  );
}
