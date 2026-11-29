import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Calendar,
  Check,
  Database,
  LogOut,
  Plus,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  signInWithGoogle,
  signOutDesk,
  testConnection,
} from './firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  createValidatedVisit,
  deleteAgent,
  deleteClient,
  deleteProperty,
  deleteRealtor,
  deleteVisit,
  ensureUserProfile,
  rescheduleValidatedVisit,
  saveAgent,
  saveClient,
  saveProperty,
  saveRealtor,
  seedPropertyDeskData,
  subscribeAgents,
  subscribeClients,
  subscribeProperties,
  subscribeRealtors,
  subscribeVisits,
  updateAgentUnavailableDates,
  updateVisitStatusAndNotes,
} from './services/deskService';
import type {
  AdminSection,
  DeskAgent,
  DeskClient,
  DeskProperty,
  DeskRealtor,
  DeskUser,
  DeskVisit,
  DirectoryTab,
  VisitStatus,
} from './types';
import { formatCurrency } from './utils/formatters';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignedOutLanding } from './components/SignedOutLanding';
import { AISchedulerPanel } from './components/AISchedulerPanel';
import { ScheduleCalendarView } from './components/ScheduleCalendarView';
import { AdminDirectoryView } from './components/AdminDirectoryView';
import { AgentConsoleView } from './components/AgentConsoleView';
import { PropertyImage } from './components/PropertyImage';
import {
  AgentModal,
  ClientModal,
  PropertyModal,
  RealtorModal,
  VisitModal,
} from './components/EntityModals';

function DeskShell() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [deskUser, setDeskUser] = useState<DeskUser | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [properties, setProperties] = useState<DeskProperty[]>([]);
  const [agents, setAgents] = useState<DeskAgent[]>([]);
  const [realtors, setRealtors] = useState<DeskRealtor[]>([]);
  const [clients, setClients] = useState<DeskClient[]>([]);
  const [visits, setVisits] = useState<DeskVisit[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [runtimeError, setRuntimeError] = useState<Error | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Navigation & View Mode
  const [adminSection, setAdminSection] = useState<AdminSection>('overview');
  const [directoryTab, setDirectoryTab] = useState<DirectoryTab>('visits');
  const [previewAgentId, setPreviewAgentId] = useState<string | null>(null);

  // Modals
  const [propertyModalOpen, setPropertyModalOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<DeskProperty | null>(null);

  const [agentModalOpen, setAgentModalOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<DeskAgent | null>(null);

  const [realtorModalOpen, setRealtorModalOpen] = useState(false);
  const [editingRealtor, setEditingRealtor] = useState<DeskRealtor | null>(null);

  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<DeskClient | null>(null);

  const [visitModalOpen, setVisitModalOpen] = useState(false);
  const [editingVisit, setEditingVisit] = useState<DeskVisit | null>(null);

  if (runtimeError) {
    throw runtimeError;
  }

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const profile = await ensureUserProfile(user);
          setDeskUser(profile);
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      } else {
        setDeskUser(null);
        setProperties([]);
        setAgents([]);
        setRealtors([]);
        setClients([]);
        setVisits([]);
        setPreviewAgentId(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const isAdmin = Boolean(
    deskUser &&
      (deskUser.role === 'admin' ||
        deskUser.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL),
  );

  useEffect(() => {
    if (!authReady || !firebaseUser || !deskUser) return;

    setDataLoading(true);
    const unsubs: Array<() => void> = [];
    const userEmail = deskUser.email;

    unsubs.push(
      subscribeProperties(
        (items) => {
          setProperties(items);
          setDataLoading(false);
        },
        (err) => setRuntimeError(err),
      ),
    );

    unsubs.push(
      subscribeAgents(
        userEmail,
        isAdmin,
        (items) => setAgents(items),
        (err) => setRuntimeError(err),
      ),
    );

    unsubs.push(
      subscribeClients(
        userEmail,
        isAdmin,
        (items) => setClients(items),
        (err) => setRuntimeError(err),
      ),
    );

    unsubs.push(
      subscribeVisits(
        userEmail,
        isAdmin,
        (items) => setVisits(items),
        (err) => setRuntimeError(err),
      ),
    );

    if (isAdmin) {
      unsubs.push(
        subscribeRealtors(
          (items) => setRealtors(items),
          (err) => setRuntimeError(err),
        ),
      );
    }

    return () => {
      for (const u of unsubs) u();
    };
  }, [authReady, firebaseUser, deskUser, isAdmin]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 6000);
  };

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSeedData = async () => {
    setSeeding(true);
    try {
      await seedPropertyDeskData();
      showToast('Loaded sample properties, viewing agents, realtors, clients, and visits into Firestore.');
    } catch (err) {
      setRuntimeError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setSeeding(false);
    }
  };

  const matchedAgentForUser = useMemo(() => {
    if (!deskUser) return null;
    if (isAdmin && previewAgentId) {
      return agents.find((a) => a.agentId === previewAgentId) ?? null;
    }
    return (
      agents.find(
        (a) =>
          a.userUid === deskUser.uid ||
          a.email.toLowerCase() === deskUser.email.toLowerCase(),
      ) ?? null
    );
  }, [deskUser, isAdmin, previewAgentId, agents]);

  const upcomingVisits = useMemo(
    () => visits.filter((v) => v.status === 'pending' || v.status === 'confirmed'),
    [visits],
  );
  const pendingCount = useMemo(
    () => visits.filter((v) => v.status === 'pending').length,
    [visits],
  );

  const propMap = useMemo(() => new Map(properties.map((p) => [p.propertyId, p])), [properties]);
  const clientMap = useMemo(() => new Map(clients.map((c) => [c.clientId, c])), [clients]);
  const agentMap = useMemo(() => new Map(agents.map((a) => [a.agentId, a])), [agents]);

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#E6E8EC] flex flex-col">
      {/* Top Bar Contract: 3 exact zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#0B0D10]/95 backdrop-blur-xs border-b border-[#242A35]">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setPreviewAgentId(null);
              setAdminSection('overview');
            }}
            className="font-display text-2xl font-semibold tracking-tight text-[#F5F6F8] whitespace-nowrap shrink-0"
          >
            Blackthorn
          </a>

          {firebaseUser && isAdmin && !previewAgentId ? (
            <nav className="hidden md:flex items-center gap-7 text-sm">
              {(
                [
                  { id: 'overview', label: 'Overview' },
                  { id: 'schedule', label: 'Schedule' },
                  { id: 'ai-scheduler', label: 'AI Scheduler' },
                  { id: 'directory', label: 'Directory' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAdminSection(item.id)}
                  className={`py-1 border-b transition-colors whitespace-nowrap shrink-0 ${
                    adminSection === item.id
                      ? 'border-[#C9A24D] text-[#F5F6F8] font-medium'
                      : 'border-transparent text-[#9AA3B2] hover:text-[#F5F6F8]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          ) : (
            <div className="hidden md:flex items-center gap-6 text-sm text-[#9AA3B2]">
              {firebaseUser && (
                <span className="whitespace-nowrap shrink-0">
                  {previewAgentId ? 'Agent Console Preview' : 'Agent Field Console'}
                </span>
              )}
            </div>
          )}

          <div className="flex items-center shrink-0">
            {!firebaseUser ? (
              <button
                type="button"
                disabled={signingIn || !authReady}
                onClick={handleSignIn}
                className="px-4 py-2 text-xs font-semibold bg-[#C9A24D] text-[#0B0D10] rounded-md hover:bg-[#D8B464] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                {signingIn ? 'Signing in...' : 'Sign in with Google'}
              </button>
            ) : isAdmin && !previewAgentId ? (
              <button
                type="button"
                onClick={() => {
                  setEditingVisit(null);
                  setVisitModalOpen(true);
                }}
                disabled={properties.length === 0 || agents.length === 0 || clients.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#C9A24D] text-[#0B0D10] rounded-md hover:bg-[#D8B464] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                New Visit
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (previewAgentId) {
                    setPreviewAgentId(null);
                  } else {
                    void signOutDesk();
                  }
                }}
                className="px-4 py-2 text-xs font-medium text-[#E6E8EC] border border-[#282E3A] rounded-md hover:border-[#C9A24D] transition-colors whitespace-nowrap shrink-0"
              >
                {previewAgentId ? 'Exit Agent Preview' : 'Sign Out'}
              </button>
            )}
          </div>
        </div>
      </header>

      {!authReady ? (
        <div className="flex-1 flex items-center justify-center p-12 text-sm text-[#8D96A6]">
          Connecting to Firebase Authentication and Firestore...
        </div>
      ) : !firebaseUser ? (
        <SignedOutLanding
          onSignIn={handleSignIn}
          signingIn={signingIn}
          authError={authError}
        />
      ) : (
        <div className="flex-1 max-w-[1440px] w-full mx-auto flex flex-col lg:flex-row">
          {/* Left Sidebar */}
          <aside className="lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-[#242A35] p-5 flex flex-col justify-between gap-6 bg-[#0D1015]">
            <div className="space-y-6">
              {isAdmin && (
                <div className="space-y-1.5">
                  <p className="text-xs font-mono text-[#8D96A6] px-2">Admin Workspace</p>
                  {(
                    [
                      { id: 'overview', label: 'Overview', icon: Database },
                      { id: 'schedule', label: 'Daily & Weekly', icon: Calendar },
                      { id: 'ai-scheduler', label: 'AI Scheduler', icon: Sparkles },
                      { id: 'directory', label: 'All Records', icon: Users },
                    ] as const
                  ).map((nav) => {
                    const Icon = nav.icon;
                    const active = !previewAgentId && adminSection === nav.id;
                    return (
                      <button
                        key={nav.id}
                        type="button"
                        onClick={() => {
                          setPreviewAgentId(null);
                          setAdminSection(nav.id);
                        }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-md transition-colors ${
                          active
                            ? 'bg-[#171C25] text-[#F5F6F8] font-medium border border-[#282E3A]'
                            : 'text-[#9AA3B2] hover:text-[#F5F6F8] hover:bg-[#13171E]'
                        }`}
                      >
                        <Icon className="w-4 h-4 text-[#C9A24D] shrink-0" />
                        <span>{nav.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {isAdmin && agents.length > 0 && (
                <div className="space-y-2 border-t border-[#242A35] pt-4">
                  <label className="block text-xs font-mono text-[#8D96A6] px-1">
                    Preview Agent Console
                  </label>
                  <select
                    value={previewAgentId || ''}
                    onChange={(e) => setPreviewAgentId(e.target.value || null)}
                    className="w-full px-2.5 py-1.5 text-xs bg-[#13171E] border border-[#282E3A] rounded-md text-[#E6E8EC] focus:outline-none focus:border-[#C9A24D]"
                  >
                    <option value="">Admin Desk View</option>
                    {agents.map((a) => (
                      <option key={a.agentId} value={a.agentId}>
                        Agent: {a.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="border-t border-[#242A35] pt-4 space-y-2 text-xs px-1">
                <div className="flex items-center justify-between text-[#9AA3B2]">
                  <span>Upcoming Visits</span>
                  <span className="font-mono tabular-nums text-[#F5F6F8]">
                    {upcomingVisits.length}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#9AA3B2]">
                  <span>Pending Approval</span>
                  <span className="font-mono tabular-nums text-[#FBBF24]">{pendingCount}</span>
                </div>
                <div className="flex items-center justify-between text-[#9AA3B2]">
                  <span>Active Properties</span>
                  <span className="font-mono tabular-nums text-[#F5F6F8]">
                    {properties.filter((p) => p.active).length}
                  </span>
                </div>
              </div>
            </div>

            {/* Signed-in Operator Footer */}
            <div className="border-t border-[#242A35] pt-4 space-y-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#F5F6F8] truncate">
                  {deskUser?.name || firebaseUser.displayName}
                </p>
                <p className="text-[11px] font-mono text-[#8D96A6] truncate">
                  {deskUser?.email || firebaseUser.email}
                </p>
                <p className="text-[11px] text-[#C9A24D] mt-0.5 capitalize">
                  Role: {isAdmin ? 'Administrator' : 'Viewing Agent'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void signOutDesk()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs text-[#9AA3B2] hover:text-[#F5F6F8] border border-[#282E3A] rounded-md transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </aside>

          {/* Main Workspace */}
          <main className="flex-1 p-6 lg:p-8 space-y-6 min-w-0">
            {toastMsg && (
              <div className="px-4 py-3 text-xs text-[#A7F3D0] bg-[#16A34A]/10 border border-[#16A34A]/40 rounded-md flex items-center justify-between gap-4">
                <span>{toastMsg}</span>
                <button
                  type="button"
                  onClick={() => setToastMsg(null)}
                  className="text-[#A7F3D0] hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {!isAdmin || previewAgentId ? (
              <AgentConsoleView
                agent={matchedAgentForUser}
                userEmail={deskUser?.email || ''}
                userUid={deskUser?.uid || ''}
                visits={visits}
                properties={properties}
                clients={clients}
                isReadOnlyPreview={Boolean(isAdmin && previewAgentId)}
                onUpdateVisit={async (visitId, status, notes) => {
                  await updateVisitStatusAndNotes(visitId, status, notes);
                  showToast(`Updated appointment status to ${status}.`);
                }}
                onUpdateUnavailableDates={async (agentId, dates, userUid) => {
                  await updateAgentUnavailableDates(agentId, dates, userUid);
                  showToast('Updated unavailable dates in Firestore.');
                }}
              />
            ) : (
              <>
                {adminSection === 'overview' && (
                  <div className="space-y-8">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h1 className="font-display text-3xl font-semibold text-[#F5F6F8]">
                          Property Desk Console
                        </h1>
                        <p className="text-sm text-[#9AA3B2] mt-1">
                          Real-time Firebase Firestore operations for property visits, agent dispatch, and AI scheduling.
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setAdminSection('ai-scheduler')}
                          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#C9A24D] text-[#0B0D10] rounded-md hover:bg-[#D8B464] transition-colors whitespace-nowrap shrink-0"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Open AI Scheduler
                        </button>
                      </div>
                    </div>

                    {/* 4-column KPI Strip */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#242A35] border border-[#242A35] rounded-md overflow-hidden">
                      <div className="bg-[#11141B] p-5">
                        <span className="text-xs text-[#8D96A6]">Upcoming Visits</span>
                        <p className="font-mono tabular-nums text-2xl font-semibold text-[#F5F6F8] mt-1">
                          {upcomingVisits.length}
                        </p>
                      </div>
                      <div className="bg-[#11141B] p-5">
                        <span className="text-xs text-[#8D96A6]">Pending Approval</span>
                        <p className="font-mono tabular-nums text-2xl font-semibold text-[#FBBF24] mt-1">
                          {pendingCount}
                        </p>
                      </div>
                      <div className="bg-[#11141B] p-5">
                        <span className="text-xs text-[#8D96A6]">Managed Properties</span>
                        <p className="font-mono tabular-nums text-2xl font-semibold text-[#F5F6F8] mt-1">
                          {properties.length}
                        </p>
                      </div>
                      <div className="bg-[#11141B] p-5">
                        <span className="text-xs text-[#8D96A6]">Active Viewing Agents</span>
                        <p className="font-mono tabular-nums text-2xl font-semibold text-[#34D399] mt-1">
                          {agents.filter((a) => a.active).length}
                        </p>
                      </div>
                    </div>

                    {dataLoading ? (
                      <div className="py-12 text-center text-sm text-[#8D96A6]">
                        Synchronizing Firestore collections...
                      </div>
                    ) : properties.length === 0 && visits.length === 0 ? (
                      <div className="bg-[#11141B] border border-[#242A35] rounded-md p-10 text-center space-y-4">
                        <h2 className="font-display text-2xl font-semibold text-[#F5F6F8]">
                          Initialize Your Property Desk
                        </h2>
                        <p className="text-sm text-[#9AA3B2] max-w-lg mx-auto">
                          Your Firestore database is connected and empty. Seed starter Gothic
                          properties, internal viewing agents, referral realtors, clients, and
                          visits—or register your first property manually.
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                          <button
                            type="button"
                            disabled={seeding}
                            onClick={handleSeedData}
                            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#C9A24D] text-[#0B0D10] rounded-md hover:bg-[#D8B464] disabled:opacity-50"
                          >
                            <Database className="w-3.5 h-3.5" />
                            {seeding ? 'Seeding Firestore...' : 'Seed Sample Desk Data'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProperty(null);
                              setPropertyModalOpen(true);
                            }}
                            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#E6E8EC] border border-[#282E3A] rounded-md hover:border-[#C9A24D]"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Add Property Manually
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                        {/* Upcoming Visits Queue */}
                        <div className="xl:col-span-7 bg-[#11141B] border border-[#242A35] rounded-md overflow-hidden">
                          <div className="px-5 py-3.5 border-b border-[#242A35] flex items-center justify-between">
                            <h2 className="font-display text-xl font-semibold text-[#F5F6F8]">
                              Upcoming Appointments
                            </h2>
                            <button
                              type="button"
                              onClick={() => setAdminSection('schedule')}
                              className="text-xs text-[#C9A24D] hover:underline"
                            >
                              Full Calendar
                            </button>
                          </div>

                          {upcomingVisits.length === 0 ? (
                            <div className="p-8 text-center text-sm text-[#8D96A6]">
                              No upcoming visits scheduled. Use the AI Scheduler to book one.
                            </div>
                          ) : (
                            <div className="divide-y divide-[#242A35]">
                              {upcomingVisits.slice(0, 6).map((v) => {
                                const prop = propMap.get(v.propertyId);
                                const client = clientMap.get(v.clientId);
                                const agent = agentMap.get(v.assignedAgentId);
                                return (
                                  <div
                                    key={v.visitId}
                                    className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-[#151A23] transition-colors"
                                  >
                                    <div className="space-y-1 min-w-0">
                                      <div className="flex items-center gap-2 text-xs">
                                        <span className="font-mono tabular-nums text-[#C9A24D]">
                                          {v.visitDate} · {v.startTime}–{v.endTime}
                                        </span>
                                        <span aria-hidden="true" className="text-[#4B5565]">·</span>
                                        <span
                                          className={`capitalize ${
                                            v.status === 'confirmed'
                                              ? 'text-[#34D399]'
                                              : 'text-[#FBBF24]'
                                          }`}
                                        >
                                          {v.status}
                                        </span>
                                      </div>
                                      <p className="text-sm font-medium text-[#F5F6F8]">
                                        {prop?.propertyName || 'Property'} —{' '}
                                        <span className="text-[#9AA3B2]">
                                          {client?.fullName || 'Client'}
                                        </span>
                                      </p>
                                      <p className="text-xs text-[#8D96A6]">
                                        Assigned Viewing Agent: {agent?.fullName || v.assignedAgentEmail}
                                      </p>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                      {v.status === 'pending' && (
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            await updateVisitStatusAndNotes(
                                              v.visitId,
                                              'confirmed',
                                              v.notes,
                                            );
                                            showToast('Appointment approved and confirmed.');
                                          }}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-[#34D399] border border-[#34D399]/30 rounded-sm hover:bg-[#34D399]/10"
                                        >
                                          <Check className="w-3.5 h-3.5" />
                                          Approve
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingVisit(v);
                                          setVisitModalOpen(true);
                                        }}
                                        className="px-2.5 py-1 text-xs text-[#E6E8EC] border border-[#282E3A] rounded-sm hover:border-[#C9A24D]"
                                      >
                                        Reschedule
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Properties Snapshot */}
                        <div className="xl:col-span-5 bg-[#11141B] border border-[#242A35] rounded-md overflow-hidden">
                          <div className="px-5 py-3.5 border-b border-[#242A35] flex items-center justify-between">
                            <h2 className="font-display text-xl font-semibold text-[#F5F6F8]">
                              Portfolio Properties
                            </h2>
                            <button
                              type="button"
                              onClick={() => {
                                setDirectoryTab('properties');
                                setAdminSection('directory');
                              }}
                              className="text-xs text-[#C9A24D] hover:underline"
                            >
                              Manage All
                            </button>
                          </div>

                          <div className="divide-y divide-[#242A35]">
                            {properties.slice(0, 4).map((p) => (
                              <div key={p.propertyId} className="p-3.5 flex items-center gap-3.5">
                                <PropertyImage
                                  imageKey={p.imageKey}
                                  title={p.propertyName}
                                  className="w-20 h-14 object-cover rounded-sm shrink-0 border border-[#242A35]"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-medium text-[#F5F6F8] truncate">
                                    {p.propertyName}
                                  </p>
                                  <p className="text-xs text-[#8D96A6] truncate">{p.address}</p>
                                  <p className="text-xs font-mono tabular-nums text-[#C9A24D] mt-0.5">
                                    {formatCurrency(p.price)} · {p.visitDuration}m slot
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {adminSection === 'schedule' && (
                  <ScheduleCalendarView
                    visits={visits}
                    properties={properties}
                    clients={clients}
                    agents={agents}
                    realtors={realtors}
                    onQuickStatus={async (visit, status) => {
                      await updateVisitStatusAndNotes(visit.visitId, status, visit.notes);
                      showToast(`Visit status updated to ${status}.`);
                    }}
                    onOpenEditVisit={(visit) => {
                      setEditingVisit(visit);
                      setVisitModalOpen(true);
                    }}
                  />
                )}

                {adminSection === 'ai-scheduler' && (
                  <AISchedulerPanel
                    properties={properties}
                    agents={agents}
                    realtors={realtors}
                    visits={visits}
                    onBookingConfirmed={(msg) => {
                      showToast(msg);
                      setAdminSection('schedule');
                    }}
                  />
                )}

                {adminSection === 'directory' && (
                  <AdminDirectoryView
                    activeTab={directoryTab}
                    onChangeTab={setDirectoryTab}
                    visits={visits}
                    properties={properties}
                    clients={clients}
                    realtors={realtors}
                    agents={agents}
                    onAddVisit={() => {
                      setEditingVisit(null);
                      setVisitModalOpen(true);
                    }}
                    onEditVisit={(v) => {
                      setEditingVisit(v);
                      setVisitModalOpen(true);
                    }}
                    onQuickVisitStatus={async (v, status) => {
                      await updateVisitStatusAndNotes(v.visitId, status, v.notes);
                      showToast(`Visit status updated to ${status}.`);
                    }}
                    onDeleteVisit={async (id) => {
                      await deleteVisit(id);
                      showToast('Visit deleted.');
                    }}
                    onAddProperty={() => {
                      setEditingProperty(null);
                      setPropertyModalOpen(true);
                    }}
                    onEditProperty={(p) => {
                      setEditingProperty(p);
                      setPropertyModalOpen(true);
                    }}
                    onDeleteProperty={async (id) => {
                      await deleteProperty(id);
                      showToast('Property deleted.');
                    }}
                    onAddClient={() => {
                      setEditingClient(null);
                      setClientModalOpen(true);
                    }}
                    onEditClient={(c) => {
                      setEditingClient(c);
                      setClientModalOpen(true);
                    }}
                    onDeleteClient={async (id) => {
                      await deleteClient(id);
                      showToast('Client removed.');
                    }}
                    onAddRealtor={() => {
                      setEditingRealtor(null);
                      setRealtorModalOpen(true);
                    }}
                    onEditRealtor={(r) => {
                      setEditingRealtor(r);
                      setRealtorModalOpen(true);
                    }}
                    onDeleteRealtor={async (id) => {
                      await deleteRealtor(id);
                      showToast('Realtor removed.');
                    }}
                    onAddAgent={() => {
                      setEditingAgent(null);
                      setAgentModalOpen(true);
                    }}
                    onEditAgent={(a) => {
                      setEditingAgent(a);
                      setAgentModalOpen(true);
                    }}
                    onDeleteAgent={async (id) => {
                      await deleteAgent(id);
                      showToast('Agent removed.');
                    }}
                  />
                )}
              </>
            )}
          </main>
        </div>
      )}

      {/* Modals */}
      <PropertyModal
        isOpen={propertyModalOpen}
        initial={editingProperty}
        onClose={() => setPropertyModalOpen(false)}
        onSave={async (payload) => {
          await saveProperty(payload);
          showToast(payload.propertyId ? 'Property updated.' : 'Property added.');
        }}
      />

      <AgentModal
        isOpen={agentModalOpen}
        initial={editingAgent}
        onClose={() => setAgentModalOpen(false)}
        onSave={async (payload) => {
          await saveAgent(payload);
          showToast(payload.agentId ? 'Viewing agent updated.' : 'Viewing agent added.');
        }}
      />

      <RealtorModal
        isOpen={realtorModalOpen}
        initial={editingRealtor}
        onClose={() => setRealtorModalOpen(false)}
        onSave={async (payload) => {
          await saveRealtor(payload);
          showToast(payload.realtorId ? 'Realtor updated.' : 'Realtor added.');
        }}
      />

      <ClientModal
        isOpen={clientModalOpen}
        initial={editingClient}
        properties={properties}
        realtors={realtors}
        onClose={() => setClientModalOpen(false)}
        onSave={async (payload) => {
          await saveClient(payload);
          showToast(payload.clientId ? 'Client updated.' : 'Client added.');
        }}
      />

      <VisitModal
        isOpen={visitModalOpen}
        initial={editingVisit}
        clients={clients}
        properties={properties}
        agents={agents}
        realtors={realtors}
        onClose={() => setVisitModalOpen(false)}
        onSave={async (payload) => {
          if (payload.visit) {
            await rescheduleValidatedVisit({
              visit: payload.visit,
              property: payload.property,
              agent: payload.agent,
              visitDate: payload.visitDate,
              startTime: payload.startTime,
              status: payload.status,
              notes: payload.notes,
              existingVisits: visits,
            });
            showToast('Appointment validated and updated.');
          } else {
            await createValidatedVisit({
              clientId: payload.clientId,
              property: payload.property,
              realtorId: payload.realtorId,
              agent: payload.agent,
              visitDate: payload.visitDate,
              startTime: payload.startTime,
              status: payload.status,
              notes: payload.notes,
              existingVisits: visits,
            });
            showToast('Appointment validated and scheduled.');
          }
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DeskShell />
    </ErrorBoundary>
  );
}
