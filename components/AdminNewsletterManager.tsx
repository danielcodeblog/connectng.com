import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Send,
  Plus,
  Search,
  Trash2,
  Download,
  RefreshCw,
  AlertTriangle,
  Copy,
  Check,
  X,
  Monitor,
  Smartphone,
  Edit3,
  Save,
  Bold,
  List,
  Heading2,
  Mail,
  Link2,
  Quote,
  Minus,
} from 'lucide-react';
import { supabase } from '../services/supabaseClient';
import { AdminUser } from './AdminDashboard';
import {
  NEWSLETTER_AUDIENCE_OPTIONS,
  NEWSLETTER_EMAIL_REGEX,
  NEWSLETTER_SQL_SCHEMA,
  NEWSLETTER_TEMPLATES,
  NEWSLETTER_TEMPLATE_STYLES,
  NewsletterAudience,
  NewsletterCampaign,
  NewsletterSubscriber,
  NewsletterTemplateStyle,
  renderNewsletterEmail,
  sanitizeNewsletterHttpUrl,
} from '../lib/newsletter';

interface AdminNewsletterManagerProps {
  users: AdminUser[];
  adminEmail?: string;
  showToast?: (title: string, message?: string, type?: 'success' | 'warning' | 'error' | 'info') => void;
  onRecordLog?: (action: string, details: string) => void | Promise<void>;
}

type NewsletterSubTab = 'compose' | 'subscribers' | 'campaigns';

function csvSafeCell(value: unknown): string {
  const str = String(value ?? '').replace(/"/g, '""');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized}"`;
}

export const AdminNewsletterManager: React.FC<AdminNewsletterManagerProps> = ({
  users,
  adminEmail = '',
  showToast,
  onRecordLog,
}) => {
  const [subTab, setSubTab] = useState<NewsletterSubTab>('compose');
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [campaigns, setCampaigns] = useState<NewsletterCampaign[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [smtpConfigured, setSmtpConfigured] = useState(true);
  const [showSqlModal, setShowSqlModal] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  // Composer state
  const [activeTemplateId, setActiveTemplateId] = useState<string>(NEWSLETTER_TEMPLATES[0].id);
  const [templateStyle, setTemplateStyle] = useState<NewsletterTemplateStyle>(NEWSLETTER_TEMPLATES[0].style);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [badge, setBadge] = useState(NEWSLETTER_TEMPLATES[0].badge);
  const [subject, setSubject] = useState(NEWSLETTER_TEMPLATES[0].subject);
  const [preheader, setPreheader] = useState(NEWSLETTER_TEMPLATES[0].preheader);
  const [headline, setHeadline] = useState(NEWSLETTER_TEMPLATES[0].headline);
  const [body, setBody] = useState(NEWSLETTER_TEMPLATES[0].body);
  const [ctaLabel, setCtaLabel] = useState(NEWSLETTER_TEMPLATES[0].ctaLabel);
  const [ctaUrl, setCtaUrl] = useState(NEWSLETTER_TEMPLATES[0].ctaUrl);
  const [audience, setAudience] = useState<NewsletterAudience>('subscribers');
  const [testEmail, setTestEmail] = useState(adminEmail || '');
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [showConfirmSendModal, setShowConfirmSendModal] = useState(false);

  // Subscribers state
  const [subSearch, setSubSearch] = useState('');
  const [subStatusFilter, setSubStatusFilter] = useState<'all' | 'subscribed' | 'unsubscribed'>('all');
  const [showAddSubModal, setShowAddSubModal] = useState(false);
  const [addSubTab, setAddSubTab] = useState<'single' | 'bulk'>('single');
  const [newSubEmail, setNewSubEmail] = useState('');
  const [newSubName, setNewSubName] = useState('');
  const [newSubRole, setNewSubRole] = useState('SUBSCRIBER');
  const [bulkEmailsText, setBulkEmailsText] = useState('');
  const [isSubmittingSub, setIsSubmittingSub] = useState(false);
  const [busySubId, setBusySubId] = useState<string | null>(null);
  const [deleteSubCandidate, setDeleteSubCandidate] = useState<NewsletterSubscriber | null>(null);

  // Campaigns state
  const [busyCampaignId, setBusyCampaignId] = useState<string | null>(null);
  const [deleteCampaignCandidate, setDeleteCampaignCandidate] = useState<NewsletterCampaign | null>(null);

  useEffect(() => {
    if (adminEmail && !testEmail) {
      setTestEmail(adminEmail);
    }
  }, [adminEmail, testEmail]);

  const notify = useCallback(
    (title: string, message?: string, type: 'success' | 'warning' | 'error' | 'info' = 'info') => {
      if (showToast) {
        showToast(title, message, type);
      }
    },
    [showToast]
  );

  const getAuthHeaders = async (): Promise<Record<string, string>> => {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (!token) {
      throw new Error('Your admin session expired. Please sign in again.');
    }
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };
  };

  const fetchNewsletterData = useCallback(async () => {
    setIsLoading(true);
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch('/api/newsletter/manage', {
        method: 'GET',
        headers,
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(json?.error || 'Could not load newsletter data.');
      }
      setSubscribers(Array.isArray(json.subscribers) ? json.subscribers : []);
      setCampaigns(Array.isArray(json.campaigns) ? json.campaigns : []);
      setSchemaMissing(Boolean(json.schemaMissing));
      setSmtpConfigured(json.smtpConfigured !== false);
    } catch (err: any) {
      notify('Newsletter Load Failed', err?.message || 'Unable to load newsletter data.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchNewsletterData();
  }, [fetchNewsletterData]);

  const audienceCounts = useMemo(() => {
    const unsubSet = new Set(
      subscribers
        .filter((s) => s.status === 'unsubscribed')
        .map((s) => s.email.trim().toLowerCase())
    );
    const subEmails = new Set(
      subscribers
        .filter((s) => s.status === 'subscribed')
        .map((s) => s.email.trim().toLowerCase())
        .filter(Boolean)
    );

    const activeUsers = users.filter(
      (u) =>
        u.isActive !== false &&
        u.status !== 'deactivated' &&
        Boolean(u.email) &&
        !unsubSet.has(u.email.trim().toLowerCase())
    );
    const allActiveSet = new Set(activeUsers.map((u) => u.email.trim().toLowerCase()));
    const foundersSet = new Set(
      activeUsers.filter((u) => u.role === 'FOUNDER').map((u) => u.email.trim().toLowerCase())
    );
    const investorsSet = new Set(
      activeUsers.filter((u) => u.role === 'INVESTOR').map((u) => u.email.trim().toLowerCase())
    );
    const proSet = new Set(
      activeUsers.filter((u) => u.plan === 'pro').map((u) => u.email.trim().toLowerCase())
    );
    const combinedSet = new Set([...subEmails, ...allActiveSet]);

    return {
      subscribers: subEmails.size,
      all_active: allActiveSet.size,
      founders: foundersSet.size,
      investors: investorsSet.size,
      pro: proSet.size,
      all_and_subscribers: combinedSet.size,
      test: 1,
    } satisfies Record<NewsletterAudience, number>;
  }, [subscribers, users]);

  const activeSubscriberCount = useMemo(
    () => subscribers.filter((s) => s.status === 'subscribed').length,
    [subscribers]
  );
  const unsubscribedCount = useMemo(
    () => subscribers.filter((s) => s.status === 'unsubscribed').length,
    [subscribers]
  );
  const sentCampaignCount = useMemo(
    () => campaigns.filter((c) => c.status === 'sent' || c.status === 'partial').length,
    [campaigns]
  );

  const filteredSubscribers = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    return subscribers.filter((s) => {
      if (subStatusFilter !== 'all' && s.status !== subStatusFilter) return false;
      if (!q) return true;
      return (
        s.email.toLowerCase().includes(q) ||
        (s.name || '').toLowerCase().includes(q) ||
        (s.role || '').toLowerCase().includes(q) ||
        (s.source || '').toLowerCase().includes(q)
      );
    });
  }, [subscribers, subSearch, subStatusFilter]);

  const previewHtml = useMemo(() => {
    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : 'https://connectupp.com';
    return renderNewsletterEmail({
      subject: subject || 'Newsletter Subject Preview',
      preheader,
      headline: headline || 'Your newsletter headline appears here',
      body: body || 'Write your newsletter body in the editor to see a live preview.',
      ctaLabel: ctaLabel.trim() || undefined,
      ctaUrl: ctaLabel.trim() ? ctaUrl.trim() || undefined : undefined,
      unsubscribeUrl: `${origin}/api/newsletter/unsubscribe?token=preview`,
      siteUrl: origin,
      badge: badge || 'DISPATCH',
      templateStyle,
    }).html;
  }, [subject, preheader, headline, body, ctaLabel, ctaUrl, badge, templateStyle]);

  const applyTemplate = (templateId: string) => {
    const tpl = NEWSLETTER_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setActiveTemplateId(tpl.id);
    setTemplateStyle(tpl.style);
    setEditingDraftId(null);
    setBadge(tpl.badge);
    setSubject(tpl.subject);
    setPreheader(tpl.preheader);
    setHeadline(tpl.headline);
    setBody(tpl.body);
    setCtaLabel(tpl.ctaLabel);
    setCtaUrl(tpl.ctaUrl);
  };

  const insertFormattingSnippet = (snippet: string) => {
    setBody((prev) => {
      const prefix = prev && !prev.endsWith('\n') ? '\n\n' : '';
      return `${prev}${prefix}${snippet}`;
    });
  };

  const handleSaveDraft = async () => {
    if (!subject.trim() || !headline.trim() || !body.trim()) {
      notify('Missing Fields', 'Subject, headline, and body are required to save a draft.', 'warning');
      return;
    }
    if (ctaUrl.trim() && !sanitizeNewsletterHttpUrl(ctaUrl.trim())) {
      notify('Invalid CTA URL', 'Please enter a valid http:// or https:// URL for the button.', 'warning');
      return;
    }

    setIsSavingDraft(true);
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch('/api/newsletter/manage', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'save_draft',
          id: editingDraftId || undefined,
          subject: subject.trim(),
          preheader: preheader.trim(),
          headline: headline.trim(),
          body: body.trim(),
          ctaLabel: ctaLabel.trim(),
          ctaUrl: ctaUrl.trim(),
          audience,
        }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        if (json?.schemaMissing) {
          setSchemaMissing(true);
          setShowSqlModal(true);
        }
        throw new Error(json?.error || 'Could not save newsletter draft.');
      }
      if (json.campaign) {
        setEditingDraftId(json.campaign.id);
        setCampaigns((prev) => {
          const rest = prev.filter((c) => c.id !== json.campaign.id);
          return [json.campaign, ...rest];
        });
      }
      notify('Draft Saved', `"${subject.trim()}" saved to Campaigns.`, 'success');
    } catch (err: any) {
      notify('Save Failed', err?.message || 'Failed to save newsletter draft.', 'error');
    } finally {
      setIsSavingDraft(false);
    }
  };

  const executeSend = async (targetAudience: NewsletterAudience) => {
    if (!subject.trim() || !headline.trim() || !body.trim()) {
      notify('Missing Fields', 'Subject, headline, and message body are required.', 'warning');
      return;
    }
    if (ctaUrl.trim() && !sanitizeNewsletterHttpUrl(ctaUrl.trim())) {
      notify('Invalid CTA URL', 'Please enter a valid http:// or https:// URL for the button.', 'warning');
      return;
    }
    if (targetAudience === 'test') {
      const cleanTest = testEmail.trim().toLowerCase();
      if (!NEWSLETTER_EMAIL_REGEX.test(cleanTest)) {
        notify('Invalid Test Email', 'Enter a valid email address for the test preview.', 'warning');
        return;
      }
    }

    setIsSending(true);
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch('/api/newsletter/manage', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'send',
          draftId: targetAudience !== 'test' ? editingDraftId || undefined : undefined,
          subject: subject.trim(),
          preheader: preheader.trim(),
          headline: headline.trim(),
          body: body.trim(),
          badge: badge.trim() || 'DISPATCH',
          templateStyle,
          ctaLabel: ctaLabel.trim(),
          ctaUrl: ctaUrl.trim(),
          audience: targetAudience,
          testEmail: targetAudience === 'test' ? testEmail.trim().toLowerCase() : undefined,
        }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        if (json?.schemaMissing) {
          setSchemaMissing(true);
          setShowSqlModal(true);
        }
        throw new Error(json?.error || 'Newsletter send failed.');
      }

      if (targetAudience === 'test') {
        notify('Test Email Sent', `Preview delivered to ${testEmail.trim().toLowerCase()}.`, 'success');
      } else {
        setShowConfirmSendModal(false);
        setEditingDraftId(null);
        if (json.campaign) {
          setCampaigns((prev) => {
            const rest = prev.filter((c) => c.id !== json.campaign.id);
            return [json.campaign, ...rest];
          });
        }
        if (onRecordLog) {
          await onRecordLog(
            'Sent Newsletter Broadcast',
            `Dispatched "${subject.trim()}" to ${targetAudience} (${json.sentCount}/${json.recipientCount} delivered)`
          );
        }
        notify(
          json.failedCount > 0 ? 'Broadcast Partially Sent' : 'Newsletter Sent',
          `Delivered ${json.sentCount} of ${json.recipientCount} emails.`,
          json.failedCount > 0 ? 'warning' : 'success'
        );
      }
    } catch (err: any) {
      notify('Delivery Failed', err?.message || 'Could not send newsletter.', 'error');
    } finally {
      setIsSending(false);
    }
  };

  const handleAddSubscribers = async (e: React.FormEvent) => {
    e.preventDefault();
    let items: Array<{ email: string; name?: string; role?: string }> = [];

    if (addSubTab === 'single') {
      const cleanEmail = newSubEmail.trim().toLowerCase();
      if (!NEWSLETTER_EMAIL_REGEX.test(cleanEmail)) {
        notify('Invalid Email', 'Enter a valid subscriber email address.', 'warning');
        return;
      }
      items = [{ email: cleanEmail, name: newSubName.trim() || undefined, role: newSubRole }];
    } else {
      const tokens = bulkEmailsText
        .split(/[\s,;]+/)
        .map((s) => s.trim().toLowerCase())
        .filter((s) => NEWSLETTER_EMAIL_REGEX.test(s));
      const unique = Array.from(new Set(tokens)).slice(0, 200);
      if (unique.length === 0) {
        notify('No Valid Emails', 'Paste valid email addresses separated by commas or new lines.', 'warning');
        return;
      }
      items = unique.map((email) => ({ email, role: 'SUBSCRIBER' }));
    }

    setIsSubmittingSub(true);
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch('/api/newsletter/manage', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'add_subscriber', items }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        if (json?.schemaMissing) {
          setSchemaMissing(true);
          setShowSqlModal(true);
        }
        throw new Error(json?.error || 'Could not add subscriber(s).');
      }
      await fetchNewsletterData();
      setShowAddSubModal(false);
      setNewSubEmail('');
      setNewSubName('');
      setBulkEmailsText('');
      if (onRecordLog) {
        await onRecordLog(
          'Added Newsletter Subscribers',
          `Added ${json.addedCount || items.length} subscriber contact(s)`
        );
      }
      notify('Subscribers Added', `Added ${json.addedCount || items.length} subscriber(s).`, 'success');
    } catch (err: any) {
      notify('Add Subscriber Failed', err?.message || 'Could not save subscriber(s).', 'error');
    } finally {
      setIsSubmittingSub(false);
    }
  };

  const handleToggleSubscriberStatus = async (sub: NewsletterSubscriber) => {
    const nextStatus = sub.status === 'subscribed' ? 'unsubscribed' : 'subscribed';
    setBusySubId(sub.id);
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch('/api/newsletter/manage', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'update_subscriber_status',
          id: sub.id,
          status: nextStatus,
        }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(json?.error || 'Could not update subscriber status.');
      }
      if (json.subscriber) {
        setSubscribers((prev) => prev.map((row) => (row.id === sub.id ? json.subscriber : row)));
      }
      notify(
        nextStatus === 'subscribed' ? 'Subscriber Reactivated' : 'Subscriber Unsubscribed',
        `${sub.email} marked ${nextStatus}.`,
        'info'
      );
    } catch (err: any) {
      notify('Update Failed', err?.message || 'Failed to update subscriber.', 'error');
    } finally {
      setBusySubId(null);
    }
  };

  const handleDeleteSubscriber = async () => {
    if (!deleteSubCandidate) return;
    setBusySubId(deleteSubCandidate.id);
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch('/api/newsletter/manage', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'delete_subscriber',
          id: deleteSubCandidate.id,
        }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(json?.error || 'Could not delete subscriber.');
      }
      setSubscribers((prev) => prev.filter((row) => row.id !== deleteSubCandidate.id));
      notify('Subscriber Removed', `${deleteSubCandidate.email} removed.`, 'info');
      setDeleteSubCandidate(null);
    } catch (err: any) {
      notify('Delete Failed', err?.message || 'Failed to delete subscriber.', 'error');
    } finally {
      setBusySubId(null);
    }
  };

  const handleDeleteCampaign = async () => {
    if (!deleteCampaignCandidate) return;
    setBusyCampaignId(deleteCampaignCandidate.id);
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch('/api/newsletter/manage', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'delete_campaign',
          id: deleteCampaignCandidate.id,
        }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(json?.error || 'Could not delete campaign.');
      }
      if (editingDraftId === deleteCampaignCandidate.id) {
        setEditingDraftId(null);
      }
      setCampaigns((prev) => prev.filter((c) => c.id !== deleteCampaignCandidate.id));
      notify('Campaign Deleted', `"${deleteCampaignCandidate.subject}" deleted.`, 'info');
      setDeleteCampaignCandidate(null);
    } catch (err: any) {
      notify('Delete Failed', err?.message || 'Failed to delete campaign.', 'error');
    } finally {
      setBusyCampaignId(null);
    }
  };

  const handleLoadCampaignIntoComposer = (camp: NewsletterCampaign) => {
    setActiveTemplateId('custom');
    setEditingDraftId(camp.status === 'draft' ? camp.id : null);
    setSubject(camp.subject);
    setPreheader(camp.preheader || '');
    setHeadline(camp.headline);
    setBody(camp.body);
    setCtaLabel(camp.ctaLabel || '');
    setCtaUrl(camp.ctaUrl || 'https://connectupp.com');
    setAudience(camp.audience === 'test' ? 'subscribers' : camp.audience);
    setSubTab('compose');
    notify(
      camp.status === 'draft' ? 'Draft Loaded' : 'Campaign Cloned',
      camp.status === 'draft' ? 'Continue editing your draft.' : 'Loaded into composer.',
      'info'
    );
  };

  const handleExportSubscribersCsv = () => {
    const header = ['Email', 'Name', 'Role', 'Source', 'Status', 'Subscribed At'];
    const rows = filteredSubscribers.map((s) => [
      csvSafeCell(s.email),
      csvSafeCell(s.name || ''),
      csvSafeCell(s.role || 'SUBSCRIBER'),
      csvSafeCell(s.source || 'website'),
      csvSafeCell(s.status),
      csvSafeCell(s.subscribedAt || ''),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `connectup-newsletter-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify('Export Ready', `Exported ${filteredSubscribers.length} subscriber(s).`, 'success');
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(NEWSLETTER_SQL_SCHEMA);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
      notify('SQL Copied', 'Newsletter schema SQL copied.', 'success');
    } catch {
      notify('Copy Failed', 'Copy the SQL script manually.', 'warning');
    }
  };

  const selectedAudienceOption = NEWSLETTER_AUDIENCE_OPTIONS.find((opt) => opt.id === audience);
  const selectedAudienceCount = audienceCounts[audience] ?? 0;

  const inputClass =
    'w-full px-3 py-2 rounded-lg text-[13px] bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 transition-colors';

  return (
    <div className="space-y-6">
      {/* Page Title & Utility Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">
            Newsletter
          </h2>
          <p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-0.5">
            Write email dispatches, manage opted-in subscribers, and track broadcasts.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchNewsletterData}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white dark:bg-[#111114] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Notices (Hairline Callouts) */}
      {schemaMissing && (
        <div className="rounded-xl border border-amber-300/80 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/5 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
              <strong className="font-semibold text-zinc-950 dark:text-white">Database tables not initialized.</strong>{' '}
              Run the setup script once in Supabase to persist subscribers, drafts, and broadcast logs.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSqlModal(true)}
            className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-zinc-950 transition-colors cursor-pointer whitespace-nowrap"
          >
            Open Setup SQL
          </button>
        </div>
      )}

      {!smtpConfigured && (
        <div className="rounded-xl border border-rose-300/80 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/5 px-4 py-3 flex items-start gap-2.5">
          <AlertTriangle size={16} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
            <strong className="font-semibold text-zinc-950 dark:text-white">SMTP credentials missing.</strong>{' '}
            Set <code className="font-mono">GMAIL_USER</code> and <code className="font-mono">GMAIL_APP_PASSWORD</code> (or <code className="font-mono">SMTP_*</code>) on the server to deliver emails.
          </p>
        </div>
      )}

      {/* Single Hairline Metric Summary Bar */}
      <div className="bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-zinc-200/80 dark:divide-zinc-800/80">
        <div className="px-4 py-3.5">
          <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Active Subscribers</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-zinc-950 dark:text-white">
            {activeSubscriberCount}
          </div>
        </div>
        <div className="px-4 py-3.5">
          <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Total Reachable</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-zinc-950 dark:text-white">
            {audienceCounts.all_and_subscribers}
          </div>
        </div>
        <div className="px-4 py-3.5">
          <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Sent Broadcasts</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-zinc-950 dark:text-white">
            {sentCampaignCount}
          </div>
        </div>
        <div className="px-4 py-3.5">
          <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Opted Out</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-zinc-950 dark:text-white">
            {unsubscribedCount}
          </div>
        </div>
      </div>

      {/* Sub-Navigation */}
      <div className="flex items-center gap-6 border-b border-zinc-200 dark:border-zinc-800">
        {(
          [
            { id: 'compose', label: 'Compose', count: null },
            { id: 'subscribers', label: 'Subscribers', count: subscribers.length },
            { id: 'campaigns', label: 'Campaigns', count: campaigns.length },
          ] as Array<{ id: NewsletterSubTab; label: string; count: number | null }>
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`pb-2.5 text-[13px] border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
                active
                  ? 'border-[#EAB308] text-zinc-950 dark:text-white font-semibold'
                  : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 font-medium'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span className="text-xs font-mono tabular-nums text-zinc-400 dark:text-zinc-500">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* COMPOSE TAB */}
      {subTab === 'compose' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Editor Surface */}
          <div className="xl:col-span-7 bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 rounded-xl divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
            {/* Template Switcher Strip */}
            <div className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800">
                {NEWSLETTER_TEMPLATES.map((tpl) => {
                  const isActive = activeTemplateId === tpl.id && !editingDraftId;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl.id)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {tpl.name}
                    </button>
                  );
                })}
              </div>
              {editingDraftId && (
                <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                  Editing saved draft
                </span>
              )}
            </div>

            {/* Message Details */}
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Subject line
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="ConnectUp Dispatch: What shipped this week"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Label
                  </label>
                  <input
                    type="text"
                    maxLength={32}
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    placeholder="DISPATCH"
                    className={`${inputClass} uppercase`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Inbox preheader
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={preheader}
                    onChange={(e) => setPreheader(e.target.value)}
                    placeholder="Short summary shown in inbox preview"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Email headline
                  </label>
                  <input
                    type="text"
                    maxLength={220}
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="Main headline inside the email"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Body copy
                  </label>
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => insertFormattingSnippet('## Section Heading')}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer whitespace-nowrap"
                    >
                      <Heading2 size={12} />
                      <span>Heading</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormattingSnippet('- **Highlight**: Key detail')}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer whitespace-nowrap"
                    >
                      <List size={12} />
                      <span>Bullet</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormattingSnippet('> Key insight or quote to spotlight.')}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer whitespace-nowrap"
                    >
                      <Quote size={12} />
                      <span>Callout</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormattingSnippet('[Read more](https://connectupp.com/blog)')}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer whitespace-nowrap"
                    >
                      <Link2 size={12} />
                      <span>Link</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormattingSnippet('---')}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer whitespace-nowrap"
                    >
                      <Minus size={12} />
                      <span>Divider</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormattingSnippet('**Bold text**')}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer whitespace-nowrap"
                    >
                      <Bold size={12} />
                      <span>Bold</span>
                    </button>
                  </div>
                </div>
                <textarea
                  rows={10}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Supports ## headings, - bullets, 1. lists, > callouts, [links](https://connectupp.com), and --- dividers."
                  className={`${inputClass} leading-relaxed resize-y`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Button text (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={ctaLabel}
                    onChange={(e) => setCtaLabel(e.target.value)}
                    placeholder="Explore ConnectUp Blog"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Button link URL
                  </label>
                  <input
                    type="url"
                    maxLength={500}
                    value={ctaUrl}
                    onChange={(e) => setCtaUrl(e.target.value)}
                    placeholder="https://connectupp.com/blog"
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            {/* Audience & Test Send */}
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      Audience
                    </label>
                    <span className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                      {audience === 'test' ? '1 recipient' : `${selectedAudienceCount} recipients`}
                    </span>
                  </div>
                  <select
                    value={audience}
                    onChange={(e) => setAudience(e.target.value as NewsletterAudience)}
                    className={inputClass}
                  >
                    {NEWSLETTER_AUDIENCE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                        {opt.id !== 'test' ? ` (${audienceCounts[opt.id] ?? 0})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Quick test send
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="email"
                      value={testEmail}
                      onChange={(e) => setTestEmail(e.target.value)}
                      placeholder="admin@connectupp.com"
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() => executeSend('test')}
                      disabled={isSending || !smtpConfigured}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <Mail size={13} />
                      <span>{isSending ? 'Sending' : 'Test'}</span>
                    </button>
                  </div>
                </div>
              </div>
              {selectedAudienceOption && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {selectedAudienceOption.description}. Opted-out addresses are excluded automatically.
                </p>
              )}
            </div>

            {/* Footer Action Bar */}
            <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-zinc-50/60 dark:bg-zinc-900/30 rounded-b-xl">
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={isSavingDraft}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Save size={13} />
                <span>{isSavingDraft ? 'Saving...' : editingDraftId ? 'Update Draft' : 'Save Draft'}</span>
              </button>

              {audience === 'test' ? (
                <button
                  type="button"
                  onClick={() => executeSend('test')}
                  disabled={isSending || !smtpConfigured}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-zinc-950 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Send size={13} />
                  <span>{isSending ? 'Sending...' : 'Send Test Email'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowConfirmSendModal(true)}
                  disabled={isSending || !smtpConfigured}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-zinc-950 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Send size={13} />
                  <span>Review &amp; Send</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Live Preview Surface */}
          <div className="xl:col-span-5 bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-0.5 bg-zinc-100 dark:bg-zinc-900 p-0.5 rounded-lg border border-zinc-200/70 dark:border-zinc-800">
                {NEWSLETTER_TEMPLATE_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setTemplateStyle(st.id)}
                    title={st.description}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      templateStyle === st.id
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-0.5 bg-zinc-100 dark:bg-zinc-900 p-0.5 rounded-lg border border-zinc-200/70 dark:border-zinc-800 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewMode('desktop')}
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    previewMode === 'desktop'
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                  title="Desktop preview"
                >
                  <Monitor size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('mobile')}
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    previewMode === 'mobile'
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                  title="Mobile preview"
                >
                  <Smartphone size={13} />
                </button>
              </div>
            </div>
            {/* Inbox Envelope Preview Strip */}
            <div className="px-4 py-2.5 border-b border-zinc-200/70 dark:border-zinc-800/70 bg-zinc-50/70 dark:bg-zinc-900/40 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-zinc-900 dark:text-white truncate">
                  {subject || 'Untitled newsletter'}
                </span>
                <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 shrink-0">
                  ConnectUp
                </span>
              </div>
              {preheader && (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                  {preheader}
                </p>
              )}
            </div>
            <div className="p-3 sm:p-4 bg-zinc-50 dark:bg-zinc-950/70 flex justify-center">
              <iframe
                title="Newsletter Email Preview"
                sandbox=""
                srcDoc={previewHtml}
                style={{ width: previewMode === 'mobile' ? '375px' : '100%' }}
                className="h-[640px] rounded-lg border border-zinc-200/80 dark:border-zinc-800/80 bg-white transition-all duration-200"
              />
            </div>
          </div>
        </div>
      )}

      {/* SUBSCRIBERS TAB */}
      {subTab === 'subscribers' && (
        <div className="bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-200/80 dark:border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={subSearch}
                  onChange={(e) => setSubSearch(e.target.value)}
                  placeholder="Search email or name..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-400"
                />
              </div>

              <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800">
                {(['all', 'subscribed', 'unsubscribed'] as const).map((statusKey) => (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => setSubStatusFilter(statusKey)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                      subStatusFilter === statusKey
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    {statusKey}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportSubscribersCsv}
                disabled={filteredSubscribers.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Download size={13} />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAddSubModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-zinc-950 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus size={13} />
                <span>Add Subscribers</span>
              </button>
            </div>
          </div>

          {isLoading ? (
            <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="px-4 py-3.5 flex items-center justify-between gap-4 animate-pulse">
                  <div className="h-3.5 w-48 rounded bg-zinc-200 dark:bg-zinc-800" />
                  <div className="h-3.5 w-24 rounded bg-zinc-200 dark:bg-zinc-800" />
                </div>
              ))}
            </div>
          ) : filteredSubscribers.length === 0 ? (
            <div className="py-14 px-4 text-center space-y-3">
              <div>
                <p className="text-sm font-medium text-zinc-900 dark:text-white">
                  {subscribers.length === 0 ? 'No subscribers yet' : 'No matching subscribers'}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-sm mx-auto">
                  {subscribers.length === 0
                    ? 'Add contacts directly or invite readers to subscribe from the ConnectUp blog.'
                    : 'Adjust your search query or status filter to see subscribers.'}
                </p>
              </div>
              {subscribers.length === 0 && (
                <button
                  type="button"
                  onClick={() => setShowAddSubModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-zinc-950 cursor-pointer"
                >
                  <Plus size={13} />
                  <span>Add First Subscriber</span>
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200/80 dark:border-zinc-800/80 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    <th className="py-2.5 px-4">Subscriber</th>
                    <th className="py-2.5 px-4">Source</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Subscribed</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 text-[13px]">
                  {filteredSubscribers.map((sub) => (
                    <tr key={sub.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-zinc-950 dark:text-white">{sub.email}</div>
                        {(sub.name || sub.role) && (
                          <div className="text-xs text-zinc-500 dark:text-zinc-400">
                            {[sub.name, sub.role].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 capitalize text-xs text-zinc-600 dark:text-zinc-400">
                        {sub.source || 'website'}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`text-xs font-medium ${
                            sub.status === 'subscribed'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {sub.status === 'subscribed' ? 'Subscribed' : 'Unsubscribed'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                        {sub.subscribedAt ? new Date(sub.subscribedAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busySubId === sub.id}
                            onClick={() => handleToggleSubscriberStatus(sub)}
                            className="text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white cursor-pointer disabled:opacity-50"
                          >
                            {sub.status === 'subscribed' ? 'Unsubscribe' : 'Reactivate'}
                          </button>
                          <button
                            type="button"
                            disabled={busySubId === sub.id}
                            onClick={() => setDeleteSubCandidate(sub)}
                            className="p-1.5 rounded-md text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                            title="Delete subscriber"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* CAMPAIGNS TAB */}
      {subTab === 'campaigns' && (
        <div className="bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 rounded-xl overflow-hidden">
          {isLoading ? (
            <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
              {[0, 1, 2].map((row) => (
                <div key={row} className="p-4 flex items-center justify-between gap-4 animate-pulse">
                  <div className="space-y-2">
                    <div className="h-3.5 w-64 rounded bg-zinc-200 dark:bg-zinc-800" />
                    <div className="h-3 w-40 rounded bg-zinc-200 dark:bg-zinc-800" />
                  </div>
                  <div className="h-7 w-20 rounded bg-zinc-200 dark:bg-zinc-800" />
                </div>
              ))}
            </div>
          ) : campaigns.length === 0 ? (
            <div className="py-14 px-4 text-center space-y-3">
              <div>
                <p className="text-sm font-medium text-zinc-900 dark:text-white">No campaigns or drafts yet</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-sm mx-auto">
                  Save a draft or dispatch your first newsletter broadcast from Compose.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('compose')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-zinc-950 cursor-pointer"
              >
                <Edit3 size={13} />
                <span>Open Composer</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
              {campaigns.map((camp) => {
                const statusStyles: Record<NewsletterCampaign['status'], string> = {
                  sent: 'text-emerald-600 dark:text-emerald-400',
                  partial: 'text-amber-600 dark:text-amber-400',
                  failed: 'text-rose-600 dark:text-rose-400',
                  sending: 'text-blue-600 dark:text-blue-400',
                  draft: 'text-zinc-500 dark:text-zinc-400',
                };
                const statusLabels: Record<NewsletterCampaign['status'], string> = {
                  sent: 'Sent',
                  partial: 'Partial',
                  failed: 'Failed',
                  sending: 'Sending',
                  draft: 'Draft',
                };
                const audienceLabel =
                  NEWSLETTER_AUDIENCE_OPTIONS.find((a) => a.id === camp.audience)?.label || camp.audience;
                return (
                  <div
                    key={camp.id}
                    className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        <span className={`font-semibold ${statusStyles[camp.status]}`}>
                          {statusLabels[camp.status]}
                        </span>
                        <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                        <span className="text-zinc-500 dark:text-zinc-400">{audienceLabel}</span>
                        {camp.status !== 'draft' && (
                          <>
                            <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                              {camp.sentCount}/{camp.recipientCount} delivered
                            </span>
                          </>
                        )}
                        <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-zinc-400 dark:text-zinc-500">
                          {new Date(camp.sentAt || camp.updatedAt || camp.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <h3 className="text-sm font-semibold text-zinc-950 dark:text-white mt-1 truncate">
                        {camp.subject}
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 line-clamp-1">
                        {camp.headline}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleLoadCampaignIntoComposer(camp)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Edit3 size={12} />
                        <span>{camp.status === 'draft' ? 'Edit' : 'Reuse'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyCampaignId === camp.id}
                        onClick={() => setDeleteCampaignCandidate(camp)}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                        title="Delete campaign"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* CONFIRM BROADCAST MODAL */}
      {showConfirmSendModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-zinc-950 dark:text-white">
                Send Newsletter Broadcast
              </h3>
              <button
                type="button"
                onClick={() => setShowConfirmSendModal(false)}
                className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>
            <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80 border-y border-zinc-200/80 dark:border-zinc-800/80 text-xs">
              <div className="py-2.5 flex justify-between gap-4">
                <span className="text-zinc-500 dark:text-zinc-400">Subject</span>
                <span className="font-medium text-zinc-950 dark:text-white text-right truncate">
                  {subject}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <span className="text-zinc-500 dark:text-zinc-400">Audience</span>
                <span className="font-medium text-zinc-950 dark:text-white">
                  {selectedAudienceOption?.label || audience}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <span className="text-zinc-500 dark:text-zinc-400">Estimated recipients</span>
                <span className="font-mono tabular-nums font-semibold text-zinc-950 dark:text-white">
                  {selectedAudienceCount}
                </span>
              </div>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Includes a signed one-click unsubscribe link and skips opted-out contacts.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowConfirmSendModal(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSending}
                onClick={() => executeSend(audience)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-zinc-950 cursor-pointer disabled:opacity-50"
              >
                <Send size={13} />
                <span>{isSending ? 'Sending...' : 'Send Broadcast'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD SUBSCRIBERS MODAL */}
      {showAddSubModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <form
            onSubmit={handleAddSubscribers}
            className="w-full max-w-md rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-zinc-950 dark:text-white">
                Add Subscribers
              </h3>
              <button
                type="button"
                onClick={() => setShowAddSubModal(false)}
                className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            <div className="flex gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setAddSubTab('single')}
                className={`flex-1 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  addSubTab === 'single'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                Single
              </button>
              <button
                type="button"
                onClick={() => setAddSubTab('bulk')}
                className={`flex-1 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  addSubTab === 'bulk'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                Bulk Paste
              </button>
            </div>

            {addSubTab === 'single' ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                    Email address
                  </label>
                  <input
                    type="email"
                    required
                    value={newSubEmail}
                    onChange={(e) => setNewSubEmail(e.target.value)}
                    placeholder="founder@startup.com"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                    Name (optional)
                  </label>
                  <input
                    type="text"
                    value={newSubName}
                    onChange={(e) => setNewSubName(e.target.value)}
                    placeholder="Alex Rivera"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                    Role
                  </label>
                  <select
                    value={newSubRole}
                    onChange={(e) => setNewSubRole(e.target.value)}
                    className={inputClass}
                  >
                    <option value="SUBSCRIBER">Subscriber</option>
                    <option value="FOUNDER">Founder</option>
                    <option value="INVESTOR">Investor</option>
                    <option value="PARTNER">Partner</option>
                  </select>
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Email addresses (up to 200)
                </label>
                <textarea
                  rows={6}
                  value={bulkEmailsText}
                  onChange={(e) => setBulkEmailsText(e.target.value)}
                  placeholder={'alex@acme.io\nmaya@seedfund.vc, jordan@labs.dev'}
                  className={`${inputClass} font-mono text-xs`}
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddSubModal(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingSub}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-zinc-950 cursor-pointer disabled:opacity-50"
              >
                {isSubmittingSub ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DELETE SUBSCRIBER MODAL */}
      {deleteSubCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 shadow-2xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-zinc-950 dark:text-white">
              Remove subscriber?
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Remove <strong>{deleteSubCandidate.email}</strong> from the newsletter list. Use Unsubscribe instead if you want broadcasts to keep skipping this address.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteSubCandidate(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busySubId === deleteSubCandidate.id}
                onClick={handleDeleteSubscriber}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer disabled:opacity-50"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CAMPAIGN MODAL */}
      {deleteCampaignCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 shadow-2xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-zinc-950 dark:text-white">
              Delete campaign?
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Delete <strong>{deleteCampaignCandidate.subject}</strong> from campaign history.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteCampaignCandidate(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyCampaignId === deleteCampaignCandidate.id}
                onClick={handleDeleteCampaign}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer disabled:opacity-50"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SETUP SQL MODAL */}
      {showSqlModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                Supabase Newsletter Schema &amp; RLS Setup
              </h3>
              <button
                type="button"
                onClick={() => setShowSqlModal(false)}
                className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3">
              <p className="text-xs text-zinc-600 dark:text-zinc-300">
                Run this script once in the Supabase SQL Editor to create <code className="font-mono">newsletter_subscribers</code> and <code className="font-mono">newsletter_campaigns</code>.
              </p>
              <pre className="p-4 rounded-lg bg-zinc-950 text-zinc-100 text-[11px] font-mono overflow-x-auto leading-relaxed border border-zinc-800">
                {NEWSLETTER_SQL_SCHEMA}
              </pre>
            </div>
            <div className="px-5 py-3.5 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleCopySql}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-zinc-950 cursor-pointer"
              >
                {copiedSql ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedSql ? 'Copied' : 'Copy SQL'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSqlModal(false);
                  fetchNewsletterData();
                }}
                className="px-4 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
