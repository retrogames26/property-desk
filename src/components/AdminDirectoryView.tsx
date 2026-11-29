import { useMemo, useState } from 'react';
import { Check, Edit3, Plus, Search, Trash2, XCircle } from 'lucide-react';
import type {
  DeskAgent,
  DeskClient,
  DeskProperty,
  DeskRealtor,
  DeskVisit,
  DirectoryTab,
  VisitStatus,
} from '../types';
import { formatCurrency } from '../utils/formatters';
import { PropertyImage } from './PropertyImage';

interface AdminDirectoryViewProps {
  activeTab: DirectoryTab;
  onChangeTab: (tab: DirectoryTab) => void;
  visits: DeskVisit[];
  properties: DeskProperty[];
  clients: DeskClient[];
  realtors: DeskRealtor[];
  agents: DeskAgent[];
  onAddVisit: () => void;
  onEditVisit: (visit: DeskVisit) => void;
  onQuickVisitStatus: (visit: DeskVisit, status: VisitStatus) => Promise<void>;
  onDeleteVisit: (visitId: string) => Promise<void>;
  onAddProperty: () => void;
  onEditProperty: (property: DeskProperty) => void;
  onDeleteProperty: (propertyId: string) => Promise<void>;
  onAddClient: () => void;
  onEditClient: (client: DeskClient) => void;
  onDeleteClient: (clientId: string) => Promise<void>;
  onAddRealtor: () => void;
  onEditRealtor: (realtor: DeskRealtor) => void;
  onDeleteRealtor: (realtorId: string) => Promise<void>;
  onAddAgent: () => void;
  onEditAgent: (agent: DeskAgent) => void;
  onDeleteAgent: (agentId: string) => Promise<void>;
}

export function AdminDirectoryView({
  activeTab,
  onChangeTab,
  visits,
  properties,
  clients,
  realtors,
  agents,
  onAddVisit,
  onEditVisit,
  onQuickVisitStatus,
  onDeleteVisit,
  onAddProperty,
  onEditProperty,
  onDeleteProperty,
  onAddClient,
  onEditClient,
  onDeleteClient,
  onAddRealtor,
  onEditRealtor,
  onDeleteRealtor,
  onAddAgent,
  onEditAgent,
  onDeleteAgent,
}: AdminDirectoryViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [visitFilter, setVisitFilter] = useState<'all' | VisitStatus>('all');

  const propMap = useMemo(() => new Map(properties.map((p) => [p.propertyId, p])), [properties]);
  const clientMap = useMemo(() => new Map(clients.map((c) => [c.clientId, c])), [clients]);
  const realtorMap = useMemo(() => new Map(realtors.map((r) => [r.realtorId, r])), [realtors]);
  const agentMap = useMemo(() => new Map(agents.map((a) => [a.agentId, a])), [agents]);

  const q = searchTerm.trim().toLowerCase();

  const filteredVisits = useMemo(() => {
    return visits.filter((v) => {
      if (visitFilter !== 'all' && v.status !== visitFilter) return false;
      if (!q) return true;
      const prop = propMap.get(v.propertyId)?.propertyName.toLowerCase() || '';
      const client = clientMap.get(v.clientId)?.fullName.toLowerCase() || '';
      const agent = agentMap.get(v.assignedAgentId)?.fullName.toLowerCase() || '';
      return prop.includes(q) || client.includes(q) || agent.includes(q) || v.visitDate.includes(q);
    });
  }, [visits, visitFilter, q, propMap, clientMap, agentMap]);

  const filteredProperties = useMemo(() => {
    if (!q) return properties;
    return properties.filter(
      (p) =>
        p.propertyName.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q) ||
        p.propertyType.toLowerCase().includes(q),
    );
  }, [properties, q]);

  const filteredClients = useMemo(() => {
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phoneNumber.toLowerCase().includes(q),
    );
  }, [clients, q]);

  const filteredRealtors = useMemo(() => {
    if (!q) return realtors;
    return realtors.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.agencyName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q),
    );
  }, [realtors, q]);

  const filteredAgents = useMemo(() => {
    if (!q) return agents;
    return agents.filter(
      (a) =>
        a.fullName.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.phoneNumber.toLowerCase().includes(q),
    );
  }, [agents, q]);

  const addActionMap: Record<DirectoryTab, { label: string; handler: () => void }> = {
    visits: { label: 'New Visit', handler: onAddVisit },
    properties: { label: 'Add Property', handler: onAddProperty },
    clients: { label: 'Add Client', handler: onAddClient },
    realtors: { label: 'Add Realtor', handler: onAddRealtor },
    agents: { label: 'Add Agent', handler: onAddAgent },
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F5F6F8]">
            Desk Directory &amp; Records
          </h1>
          <p className="text-sm text-[#9AA3B2] mt-1">
            Manage visits, properties, prospective clients, referral realtors, and internal viewing agents.
          </p>
        </div>

        <button
          type="button"
          onClick={addActionMap[activeTab].handler}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#C9A24D] text-[#0B0D10] rounded-md hover:bg-[#D8B464] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {addActionMap[activeTab].label}
        </button>
      </div>

      {/* Sub-navigation & Search */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#242A35] pb-3">
        <div className="flex items-center gap-6 text-sm overflow-x-auto">
          {(
            [
              { id: 'visits', label: `Visits (${visits.length})` },
              { id: 'properties', label: `Properties (${properties.length})` },
              { id: 'clients', label: `Clients (${clients.length})` },
              { id: 'realtors', label: `Realtors (${realtors.length})` },
              { id: 'agents', label: `Agents (${agents.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`pb-2 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'border-[#C9A24D] text-[#F5F6F8] font-medium'
                  : 'border-transparent text-[#8D96A6] hover:text-[#E6E8EC]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          {activeTab === 'visits' && (
            <select
              value={visitFilter}
              onChange={(e) => setVisitFilter(e.target.value as 'all' | VisitStatus)}
              className="px-3 py-1.5 text-xs bg-[#11141B] border border-[#282E3A] rounded-md text-[#E6E8EC] focus:outline-none focus:border-[#C9A24D]"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          )}

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6B7484] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter records..."
              className="pl-8 pr-3 py-1.5 text-xs bg-[#11141B] border border-[#282E3A] rounded-md text-[#F5F6F8] focus:outline-none focus:border-[#C9A24D] w-52"
            />
          </div>
        </div>
      </div>

      {/* Visits Table */}
      {activeTab === 'visits' && (
        <div className="bg-[#11141B] border border-[#242A35] rounded-md overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#242A35] text-xs text-[#8D96A6]">
                <th className="py-3 px-4 font-medium">Date &amp; Time</th>
                <th className="py-3 px-4 font-medium">Property</th>
                <th className="py-3 px-4 font-medium">Client</th>
                <th className="py-3 px-4 font-medium">Viewing Agent</th>
                <th className="py-3 px-4 font-medium">Referral Realtor</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242A35] text-sm">
              {filteredVisits.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-[#8D96A6]">
                    No visit appointments match your current filter.
                  </td>
                </tr>
              ) : (
                filteredVisits.map((v) => {
                  const prop = propMap.get(v.propertyId);
                  const client = clientMap.get(v.clientId);
                  const agent = agentMap.get(v.assignedAgentId);
                  const realtor = realtorMap.get(v.realtorId);
                  return (
                    <tr key={v.visitId} className="hover:bg-[#151A23] transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#E6E8EC] whitespace-nowrap">
                        {v.visitDate} · {v.startTime}–{v.endTime}
                      </td>
                      <td className="py-3 px-4 text-[#F5F6F8] font-medium">
                        {prop?.propertyName || v.propertyId}
                      </td>
                      <td className="py-3 px-4 text-[#D1D6E0]">
                        {client?.fullName || v.clientId}
                      </td>
                      <td className="py-3 px-4 text-[#D1D6E0]">
                        {agent?.fullName || v.assignedAgentEmail}
                      </td>
                      <td className="py-3 px-4 text-[#9AA3B2]">
                        {realtor ? `${realtor.fullName} (${realtor.agencyName})` : 'Direct'}
                      </td>
                      <td className="py-3 px-4 text-xs capitalize">
                        <span
                          className={
                            v.status === 'confirmed'
                              ? 'text-[#34D399]'
                              : v.status === 'pending'
                              ? 'text-[#FBBF24]'
                              : v.status === 'completed'
                              ? 'text-[#93C5FD]'
                              : 'text-[#F87171]'
                          }
                        >
                          {v.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {v.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => onQuickVisitStatus(v, 'confirmed')}
                              title="Approve visit"
                              className="p-1.5 text-[#34D399] hover:bg-[#34D399]/10 rounded-sm"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {v.status !== 'cancelled' && v.status !== 'completed' && (
                            <button
                              type="button"
                              onClick={() => onQuickVisitStatus(v, 'cancelled')}
                              title="Cancel visit"
                              className="p-1.5 text-[#F87171] hover:bg-[#DC2626]/10 rounded-sm"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditVisit(v)}
                            title="Reschedule / Assign Agent"
                            className="p-1.5 text-[#9AA3B2] hover:text-[#F5F6F8] rounded-sm"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteVisit(v.visitId)}
                            title="Delete visit"
                            className="p-1.5 text-[#6B7484] hover:text-[#F87171] rounded-sm"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Properties Grid */}
      {activeTab === 'properties' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredProperties.map((prop) => (
            <div
              key={prop.propertyId}
              className="bg-[#11141B] border border-[#242A35] rounded-md overflow-hidden flex flex-col"
            >
              <div className="relative aspect-[4/3]">
                <PropertyImage
                  imageKey={prop.imageKey}
                  title={prop.propertyName}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-[#C9A24D]">
                      {prop.propertyType} · {prop.active ? 'Active' : 'Inactive'}
                    </p>
                    <h3 className="font-display text-xl font-semibold text-[#F5F6F8] truncate">
                      {prop.propertyName}
                    </h3>
                  </div>
                  <span className="font-mono tabular-nums text-sm font-semibold text-[#F5F6F8] shrink-0">
                    {formatCurrency(prop.price)}
                  </span>
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-1.5 text-xs text-[#9AA3B2]">
                  <p className="text-[#E6E8EC]">{prop.address}</p>
                  <p className="font-mono tabular-nums">
                    Slot {prop.visitDuration} min <span aria-hidden="true">·</span>{' '}
                    {prop.availability.startTime}–{prop.availability.endTime}
                  </p>
                  <p>{prop.availability.days.join(', ')}</p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#242A35]">
                  <button
                    type="button"
                    onClick={() => onEditProperty(prop)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-[#E6E8EC] border border-[#282E3A] rounded-md hover:border-[#C9A24D]"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteProperty(prop.propertyId)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-[#F87171] border border-[#DC2626]/30 rounded-md hover:bg-[#DC2626]/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Clients Table */}
      {activeTab === 'clients' && (
        <div className="bg-[#11141B] border border-[#242A35] rounded-md overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#242A35] text-xs text-[#8D96A6]">
                <th className="py-3 px-4 font-medium">Client</th>
                <th className="py-3 px-4 font-medium">Contact</th>
                <th className="py-3 px-4 font-medium">Target Property</th>
                <th className="py-3 px-4 font-medium">Referral Realtor</th>
                <th className="py-3 px-4 font-medium">Preferred Window</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242A35] text-sm">
              {filteredClients.map((c) => {
                const prop = propMap.get(c.propertyId);
                const realtor = realtorMap.get(c.realtorId);
                return (
                  <tr key={c.clientId} className="hover:bg-[#151A23] transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#F5F6F8]">{c.fullName}</p>
                      {c.requirements && (
                        <p className="text-xs text-[#8D96A6] truncate max-w-xs">
                          {c.requirements}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#D1D6E0] font-mono">
                      <div>{c.phoneNumber}</div>
                      <div className="text-[#8D96A6]">{c.email}</div>
                    </td>
                    <td className="py-3 px-4 text-[#E6E8EC]">
                      {prop?.propertyName || 'Unassigned'}
                    </td>
                    <td className="py-3 px-4 text-[#9AA3B2]">
                      {realtor ? `${realtor.fullName} · ${realtor.agencyName}` : 'Direct'}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#E6E8EC]">
                      {c.preferredVisitDate || 'Flexible'} {c.preferredTime}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onEditClient(c)}
                        className="p-1.5 text-[#9AA3B2] hover:text-[#F5F6F8] mr-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteClient(c.clientId)}
                        className="p-1.5 text-[#6B7484] hover:text-[#F87171]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Realtors Table */}
      {activeTab === 'realtors' && (
        <div className="bg-[#11141B] border border-[#242A35] rounded-md overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#242A35] text-xs text-[#8D96A6]">
                <th className="py-3 px-4 font-medium">Referral Realtor</th>
                <th className="py-3 px-4 font-medium">Brokerage / Agency</th>
                <th className="py-3 px-4 font-medium">Phone</th>
                <th className="py-3 px-4 font-medium">Email</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242A35] text-sm">
              {filteredRealtors.map((r) => (
                <tr key={r.realtorId} className="hover:bg-[#151A23] transition-colors">
                  <td className="py-3 px-4 font-medium text-[#F5F6F8]">{r.fullName}</td>
                  <td className="py-3 px-4 text-[#D1D6E0]">{r.agencyName}</td>
                  <td className="py-3 px-4 font-mono text-xs text-[#D1D6E0]">{r.phoneNumber}</td>
                  <td className="py-3 px-4 text-xs text-[#9AA3B2]">{r.email}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onEditRealtor(r)}
                      className="p-1.5 text-[#9AA3B2] hover:text-[#F5F6F8] mr-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRealtor(r.realtorId)}
                      className="p-1.5 text-[#6B7484] hover:text-[#F87171]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Agents Table */}
      {activeTab === 'agents' && (
        <div className="bg-[#11141B] border border-[#242A35] rounded-md overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#242A35] text-xs text-[#8D96A6]">
                <th className="py-3 px-4 font-medium">Viewing Agent</th>
                <th className="py-3 px-4 font-medium">Contact</th>
                <th className="py-3 px-4 font-medium">Working Days &amp; Hours</th>
                <th className="py-3 px-4 font-medium">Unavailable Dates</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242A35] text-sm">
              {filteredAgents.map((a) => (
                <tr key={a.agentId} className="hover:bg-[#151A23] transition-colors">
                  <td className="py-3 px-4 font-medium text-[#F5F6F8]">{a.fullName}</td>
                  <td className="py-3 px-4 text-xs font-mono text-[#D1D6E0]">
                    <div>{a.phoneNumber}</div>
                    <div className="text-[#8D96A6]">{a.email}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#D1D6E0]">
                    <div>{a.workingDays.join(', ')}</div>
                    <div className="font-mono tabular-nums text-[#8D96A6]">
                      {a.workingHours.start}–{a.workingHours.end}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#9AA3B2]">
                    {a.unavailableDates.length > 0 ? a.unavailableDates.join(', ') : 'None'}
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <span className={a.active ? 'text-[#34D399]' : 'text-[#F87171]'}>
                      {a.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onEditAgent(a)}
                      className="p-1.5 text-[#9AA3B2] hover:text-[#F5F6F8] mr-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteAgent(a.agentId)}
                      className="p-1.5 text-[#6B7484] hover:text-[#F87171]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
