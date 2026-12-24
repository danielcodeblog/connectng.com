import React, { useMemo, useState } from 'react';
import {
  Search,
  UserPlus,
  ShieldCheck,
  Edit3,
  PauseCircle,
  PlayCircle,
  Trash2,
  X,
  Check,
  AlertCircle,
  KeyRound,
  Users,
  Database,
  Loader2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ADMIN_FEATURES,
  AdminFeaturePermission,
  STAFF_ASSIGNABLE_PERMISSIONS,
  STAFF_ROLE_PRESETS,
  getFeatureDefinition,
} from '../lib/adminPermissions';
import type { AdminUser } from './AdminDashboard';

export interface AdminStaffRecord {
  userId: string;
  title: string;
  permissions: AdminFeaturePermission[];
  isActive: boolean;
  notes?: string | null;
  assignedBy?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

interface AdminStaffManagerProps {
  staffRecords: AdminStaffRecord[];
  users: AdminUser[];
  isLoading: boolean;
  schemaMissing: boolean;
  isFullAdmin: boolean;
  onRefresh: () => void;
  onSaveStaff: (payload: {
    userId: string;
    title: string;
    permissions: AdminFeaturePermission[];
    notes: string;
    isActive: boolean;
  }) => Promise<void>;
  onToggleStaffActive: (userId: string, setActive: boolean) => Promise<void>;
  onRemoveStaff: (userId: string) => Promise<void>;
  onOpenCreateUser?: () => void;
}

const ASSIGNABLE_FEATURES = ADMIN_FEATURES.filter((f) => !f.fullAdminOnly);

export const AdminStaffManager: React.FC<AdminStaffManagerProps> = ({
  staffRecords,
  users,
  isLoading,
  schemaMissing,
  isFullAdmin,
  onRefresh,
  onSaveStaff,
  onToggleStaffActive,
  onRemoveStaff,
  onOpenCreateUser,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [memberPickerSearch, setMemberPickerSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [staffTitle, setStaffTitle] = useState('Support Specialist');
  const [staffNotes, setStaffNotes] = useState('');
  const [staffPermissions, setStaffPermissions] = useState<AdminFeaturePermission[]>(['dashboards', 'users']);
  const [staffActive, setStaffActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const userMap = useMemo(() => {
    const map = new Map<string, AdminUser>();
    users.forEach((u) => map.set(u.id, u));
    return map;
  }, [users]);

  const adminUsers = useMemo(
    () => users.filter((u) => u.role === 'ADMIN'),
    [users]
  );

  const staffRows = useMemo(() => {
    return staffRecords
      .map((rec) => {
        const user = userMap.get(rec.userId);
        return {
          ...rec,
          name: user?.name || 'Unknown User',
          email: user?.email || rec.userId,
          avatarUrl: user?.avatarUrl,
          baseRole: user?.role || 'MEMBER',
        };
      })
      .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.name.localeCompare(b.name));
  }, [staffRecords, userMap]);

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staffRows.filter((row) => {
      if (statusFilter === 'active' && !row.isActive) return false;
      if (statusFilter === 'suspended' && row.isActive) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        row.title.toLowerCase().includes(q) ||
        row.permissions.some((p) => getFeatureDefinition(p).label.toLowerCase().includes(q))
      );
    });
  }, [staffRows, search, statusFilter]);

  const activeStaffCount = useMemo(
    () => staffRecords.filter((s) => s.isActive).length,
    [staffRecords]
  );
  const suspendedStaffCount = staffRecords.length - activeStaffCount;

  const eligibleUsers = useMemo(() => {
    const existingStaffIds = new Set(staffRecords.map((s) => s.userId));
    const q = memberPickerSearch.trim().toLowerCase();
    return users
      .filter((u) => u.role !== 'ADMIN' && !existingStaffIds.has(u.id))
      .filter((u) => {
        if (!q) return true;
        return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
      })
      .slice(0, 30);
  }, [users, staffRecords, memberPickerSearch]);

  const openAddModal = () => {
    setEditingUserId(null);
    setSelectedUserId('');
    setMemberPickerSearch('');
    setStaffTitle('Support Specialist');
    setStaffNotes('');
    setStaffPermissions(['dashboards', 'users']);
    setStaffActive(true);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (record: AdminStaffRecord) => {
    setEditingUserId(record.userId);
    setSelectedUserId(record.userId);
    setMemberPickerSearch('');
    setStaffTitle(record.title || 'Staff Member');
    setStaffNotes(record.notes || '');
    setStaffPermissions(
      record.permissions.filter((p) => STAFF_ASSIGNABLE_PERMISSIONS.includes(p))
    );
    setStaffActive(record.isActive);
    setFormError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
    setFormError(null);
  };

  const togglePermission = (perm: AdminFeaturePermission) => {
    setStaffPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const applyPreset = (presetId: string) => {
    const preset = STAFF_ROLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setStaffTitle(preset.title);
    setStaffPermissions([...preset.permissions]);
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = editingUserId || selectedUserId;
    if (!targetId) {
      setFormError('Select a member account to assign staff access.');
      return;
    }
    if (!staffTitle.trim()) {
      setFormError('Enter a staff role or title.');
      return;
    }
    if (staffPermissions.length === 0) {
      setFormError('Enable at least one dashboard feature for this staff member.');
      return;
    }
    setFormError(null);
    setIsSaving(true);
    try {
      await onSaveStaff({
        userId: targetId,
        title: staffTitle.trim(),
        permissions: staffPermissions,
        notes: staffNotes.trim(),
        isActive: staffActive,
      });
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save staff access.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (userId: string, setActive: boolean) => {
    setBusyUserId(userId);
    try {
      await onToggleStaffActive(userId, setActive);
    } finally {
      setBusyUserId(null);
    }
  };

  const handleConfirmRemove = async (userId: string) => {
    setBusyUserId(userId);
    try {
      await onRemoveStaff(userId);
      setConfirmRemoveId(null);
    } finally {
      setBusyUserId(null);
    }
  };

  const selectedMember = selectedUserId ? userMap.get(selectedUserId) : undefined;

  return (
    <div className="space-y-5">
      {/* Database migration notice if table/RPC not yet deployed */}
      {schemaMissing && (
        <div className="p-4 rounded-xl border border-amber-300/80 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <Database size={16} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-semibold text-zinc-950 dark:text-white">
                Staff permissions table not set up in Supabase yet
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                Run the updated <code className="font-mono text-[11px] bg-white/80 dark:bg-zinc-900 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-800">admin_user_lifecycle.sql</code> script in your Supabase SQL Editor to enable staff accounts and feature permissions.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-900 dark:text-zinc-100 hover:bg-amber-100/60 dark:hover:bg-amber-950/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Re-check
          </button>
        </div>
      )}

      {/* Unified Summary Strip */}
      <div className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl overflow-hidden grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/75 dark:divide-zinc-800/75">
        {[
          { label: 'Total Staff', value: staffRecords.length, sub: 'Delegated seats' },
          { label: 'Active Staff', value: activeStaffCount, sub: 'Can access /admin' },
          { label: 'Suspended', value: suspendedStaffCount, sub: 'Access paused' },
          { label: 'Full Admins', value: adminUsers.length, sub: 'Unrestricted access' },
        ].map((metric, idx) => (
          <div
            key={metric.label}
            className={`px-5 py-4 ${idx % 2 === 0 ? 'border-r lg:border-r-0 border-zinc-200/75 dark:border-zinc-800/75' : ''}`}
          >
            <div className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">
              {metric.label}
            </div>
            <div className="admin-num mt-1.5 text-2xl font-semibold text-zinc-950 dark:text-white leading-none">
              {metric.value.toLocaleString()}
            </div>
            <div className="mt-1.5 text-[11px] text-zinc-400 dark:text-zinc-500">
              {metric.sub}
            </div>
          </div>
        ))}
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search staff, title, or feature..."
              className="w-full h-9 pl-9 pr-8 rounded-lg bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-[#EAB308]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X size={12} />
              </button>
            )}
          </div>

          <div className="flex items-center p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800">
            {(['all', 'active', 'suspended'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                  statusFilter === status
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {isFullAdmin && (
          <button
            type="button"
            onClick={openAddModal}
            disabled={schemaMissing}
            className="h-9 px-3.5 rounded-lg bg-[#EAB308] hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <UserPlus size={14} strokeWidth={2.25} />
            <span>Add Staff Member</span>
          </button>
        )}
      </div>

      {/* Staff Directory Table */}
      <div className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200/75 dark:border-zinc-800/75 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-white truncate">
            Delegated Staff Members
          </h2>
          <span className="admin-num text-xs text-zinc-400">
            {filteredStaff.length} of {staffRecords.length}
          </span>
        </div>

        {isLoading ? (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="px-4 py-3.5 flex items-center justify-between gap-4 animate-pulse">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-8 h-8 rounded-lg bg-zinc-200 dark:bg-zinc-800 shrink-0" />
                  <div className="space-y-1.5 flex-1 max-w-[200px]">
                    <div className="h-3 bg-zinc-200 dark:bg-zinc-800 rounded w-2/3" />
                    <div className="h-2.5 bg-zinc-100 dark:bg-zinc-800/60 rounded w-full" />
                  </div>
                </div>
                <div className="h-5 w-32 bg-zinc-100 dark:bg-zinc-800 rounded hidden sm:block" />
                <div className="h-7 w-20 bg-zinc-100 dark:bg-zinc-800 rounded" />
              </div>
            ))}
          </div>
        ) : filteredStaff.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-center mx-auto text-zinc-400">
              <Users size={18} />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                {staffRecords.length === 0 ? 'No staff members assigned yet' : 'No matching staff members'}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                {staffRecords.length === 0
                  ? 'Grant specific members access to Users, Reports, Transactions, Town Hall, or Editorial without giving full admin control.'
                  : 'Try clearing your search or status filter.'}
              </p>
            </div>
            {staffRecords.length === 0 && isFullAdmin && !schemaMissing && (
              <button
                type="button"
                onClick={openAddModal}
                className="h-9 px-3.5 rounded-lg bg-[#EAB308] hover:bg-amber-400 text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <UserPlus size={14} />
                <span>Add First Staff Member</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200/70 dark:border-zinc-800/70 bg-zinc-50/70 dark:bg-zinc-900/40 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  <th className="py-2.5 px-4">Member</th>
                  <th className="py-2.5 px-3">Title</th>
                  <th className="py-2.5 px-3">Feature Access</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70 text-xs">
                {filteredStaff.map((row) => {
                  const isBusy = busyUserId === row.userId;
                  const isConfirmingRemove = confirmRemoveId === row.userId;
                  const visiblePerms = row.permissions.slice(0, 4);
                  const remainingCount = Math.max(0, row.permissions.length - visiblePerms.length);

                  return (
                    <tr
                      key={row.userId}
                      className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={
                              row.avatarUrl ||
                              `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(row.name)}&backgroundColor=18181b&textColor=f4f4f5`
                            }
                            alt={row.name}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-lg object-cover bg-zinc-200 dark:bg-zinc-800 border border-zinc-200/70 dark:border-zinc-700/70 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-zinc-950 dark:text-white truncate">
                              {row.name}
                            </div>
                            <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                              {row.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="font-medium text-zinc-800 dark:text-zinc-200">
                          {row.title}
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <div className="text-xs text-zinc-600 dark:text-zinc-300 max-w-md leading-relaxed">
                          {visiblePerms.map((perm, idx) => (
                            <React.Fragment key={perm}>
                              {idx > 0 && (
                                <span aria-hidden="true" className="mx-1.5 text-zinc-300 dark:text-zinc-700">·</span>
                              )}
                              <span className="whitespace-nowrap">{getFeatureDefinition(perm).shortLabel}</span>
                            </React.Fragment>
                          ))}
                          {remainingCount > 0 && (
                            <span className="admin-num ml-1.5 text-zinc-400">
                              +{remainingCount} more
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`text-xs font-medium ${row.isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500 dark:text-zinc-400'}`}>
                          {row.isActive ? 'Active' : 'Suspended'}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isFullAdmin && (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {isConfirmingRemove ? (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleConfirmRemove(row.userId)}
                                  className="px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  {isBusy ? 'Removing...' : 'Remove'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmRemoveId(null)}
                                  className="px-2 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 text-[11px] font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => openEditModal(row)}
                                  title="Edit permissions"
                                  className="px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-[#EAB308] text-zinc-800 dark:text-zinc-200 text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  <Edit3 size={12} />
                                  <span>Access</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleToggleActive(row.userId, !row.isActive)}
                                  title={row.isActive ? 'Suspend staff access' : 'Restore staff access'}
                                  className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  {row.isActive ? <PauseCircle size={13} /> : <PlayCircle size={13} className="text-emerald-600 dark:text-emerald-400" />}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmRemoveId(row.userId)}
                                  title="Remove staff access"
                                  className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-rose-300 dark:hover:border-rose-800 hover:text-rose-600 text-zinc-500 dark:text-zinc-400 transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Full Administrators Reference List */}
      <div className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200/75 dark:border-zinc-800/75 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
            Full Administrators
          </h3>
          <span className="text-xs text-zinc-400">
            Unrestricted access to all features
          </span>
        </div>
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
          {adminUsers.map((admin) => (
            <div key={admin.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={admin.avatarUrl}
                  alt={admin.name}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover bg-zinc-200 dark:bg-zinc-800 shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-semibold text-zinc-950 dark:text-white truncate">{admin.name}</div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">{admin.email}</div>
                </div>
              </div>
              <span className="text-xs font-medium text-amber-600 dark:text-[#EAB308] shrink-0">
                Full access
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Add / Edit Staff Access Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.16 }}
              className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-[#111114] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden"
            >
              {/* Modal Header */}
              <div className="px-5 py-4 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-3 shrink-0">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                    {editingUserId ? 'Edit Staff Access' : 'Add Staff Member'}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {editingUserId
                      ? 'Update role title and which admin features this person can open.'
                      : 'Choose an existing member account and select the features they can access.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
                {formError && (
                  <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                    <AlertCircle size={14} className="shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* Member Picker / Display */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Member Account
                    </label>
                    {!editingUserId && onOpenCreateUser && (
                      <button
                        type="button"
                        onClick={() => {
                          closeModal();
                          onOpenCreateUser();
                        }}
                        className="text-[11px] font-medium text-amber-700 dark:text-[#EAB308] hover:underline cursor-pointer"
                      >
                        Create new user first
                      </button>
                    )}
                  </div>

                  {editingUserId || selectedMember ? (
                    <div className="p-3 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={selectedMember?.avatarUrl}
                          alt={selectedMember?.name || 'Member'}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-lg object-cover shrink-0 bg-zinc-200 dark:bg-zinc-800"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                            {selectedMember?.name || 'Member'}
                          </div>
                          <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                            {selectedMember?.email || selectedUserId}
                          </div>
                        </div>
                      </div>
                      {!editingUserId && (
                        <button
                          type="button"
                          onClick={() => setSelectedUserId('')}
                          className="text-[11px] font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                        >
                          Change
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="relative">
                        <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                        <input
                          type="text"
                          value={memberPickerSearch}
                          onChange={(e) => setMemberPickerSearch(e.target.value)}
                          placeholder="Search by name or email..."
                          className="w-full h-9 pl-8 pr-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-[#EAB308]"
                        />
                      </div>
                      <div className="max-h-40 overflow-y-auto rounded-lg border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800/70">
                        {eligibleUsers.length === 0 ? (
                          <div className="p-4 text-center text-xs text-zinc-400">
                            No eligible accounts found.
                          </div>
                        ) : (
                          eligibleUsers.map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => {
                                setSelectedUserId(u.id);
                                setFormError(null);
                              }}
                              className="w-full px-3 py-2 flex items-center justify-between gap-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900/70 transition-colors cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <img
                                  src={u.avatarUrl}
                                  alt={u.name}
                                  referrerPolicy="no-referrer"
                                  className="w-7 h-7 rounded-md object-cover bg-zinc-200 dark:bg-zinc-800 shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-medium text-zinc-950 dark:text-white truncate">{u.name}</div>
                                  <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate">{u.email}</div>
                                </div>
                              </div>
                              <span className="text-[10px] font-mono uppercase text-zinc-400 shrink-0">{u.role}</span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Staff Title & Status */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Staff Title
                    </label>
                    <input
                      type="text"
                      value={staffTitle}
                      onChange={(e) => setStaffTitle(e.target.value)}
                      maxLength={80}
                      placeholder="e.g. Trust & Safety Lead"
                      className="w-full h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#EAB308]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Status
                    </label>
                    <button
                      type="button"
                      onClick={() => setStaffActive((v) => !v)}
                      className={`w-full h-9 px-3 rounded-lg border text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                        staffActive
                          ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      <span>{staffActive ? 'Active' : 'Suspended'}</span>
                      <span
                        className={`w-2 h-2 rounded-full ${
                          staffActive ? 'bg-emerald-500' : 'bg-zinc-400'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Role Presets */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Quick Presets
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {STAFF_ROLE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset.id)}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 hover:border-[#EAB308] text-[11px] font-medium text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Feature Access Grid */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Feature Access
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {staffPermissions.length} of {ASSIGNABLE_FEATURES.length} features enabled
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setStaffPermissions([...STAFF_ASSIGNABLE_PERMISSIONS])}
                        className="font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
                      >
                        Select all
                      </button>
                      <span className="text-zinc-300 dark:text-zinc-700">·</span>
                      <button
                        type="button"
                        onClick={() => setStaffPermissions([])}
                        className="font-medium text-zinc-500 hover:text-rose-600 cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ASSIGNABLE_FEATURES.map((feature) => {
                      const enabled = staffPermissions.includes(feature.id);
                      return (
                        <button
                          key={feature.id}
                          type="button"
                          onClick={() => togglePermission(feature.id)}
                          aria-pressed={enabled}
                          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                            enabled
                              ? 'border-[#EAB308] bg-amber-50/50 dark:bg-[#EAB308]/10'
                              : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 hover:border-zinc-300 dark:hover:border-zinc-700'
                          }`}
                        >
                          <div
                            className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-colors ${
                              enabled
                                ? 'bg-[#EAB308] border-[#EAB308] text-zinc-950'
                                : 'border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900'
                            }`}
                          >
                            {enabled && <Check size={11} strokeWidth={3} />}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-zinc-950 dark:text-white leading-tight">
                              {feature.label}
                            </div>
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                              {feature.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Internal Notes */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Internal Notes <span className="font-normal text-zinc-400">(optional)</span>
                  </label>
                  <textarea
                    value={staffNotes}
                    onChange={(e) => setStaffNotes(e.target.value)}
                    rows={2}
                    maxLength={500}
                    placeholder="Scope, shift, or access notes..."
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-[#EAB308] resize-none"
                  />
                </div>
              </form>

              {/* Modal Footer */}
              <div className="px-5 py-3.5 border-t border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/60 dark:bg-zinc-900/40 flex items-center justify-between gap-3 shrink-0">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Staff sign in via <span className="font-mono">/admin</span> and only see enabled tabs.
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={closeModal}
                    className="h-9 px-3.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleSubmit}
                    className="h-9 px-4 rounded-lg bg-[#EAB308] hover:bg-amber-400 text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isSaving && <Loader2 size={13} className="animate-spin" />}
                    <span>{editingUserId ? 'Save Access' : 'Grant Access'}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
