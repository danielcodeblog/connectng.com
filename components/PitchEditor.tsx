import React, { useState, useRef, useEffect } from 'react';
import { Startup } from '../types';
import { StorageService, normalizeVideoUrl } from '../services/storageService';
import { 
  Loading03Icon, Cancel01Icon, Upload01Icon, PencilEdit02Icon, 
  DashboardSquare01Icon, Activity02Icon, Video01Icon
} from 'hugeicons-react';
import { Globe, Award, Plus, Trash2, Tag, X } from 'lucide-react';
import { IconWrapper } from './IconWrapper';
import { motion } from 'motion/react';

interface PitchEditorProps {
  startup: Startup | null;
  onSave: (updatedStartup: Startup) => void;
  onCancel: () => void;
}

const STANDARD_STAGES = ['Pre-Seed', 'Seed', 'Series A', 'Series B', 'Growth'];

const normalizeFundingStage = (stage?: string): string => {
  if (!stage) return '';
  const trimmed = stage.trim();
  const matched = STANDARD_STAGES.find(s => s.toLowerCase() === trimmed.toLowerCase());
  return matched || trimmed;
};

const normalizeStartupForEditor = (startup: Startup | null): Partial<Startup> => {
  if (!startup) {
    return {
      name: '',
      oneLiner: '',
      description: '',
      industry: '',
      fundingStage: '',
      askAmount: 0,
      valuationCap: 0,
      websiteUrl: '',
      socialMediaUrl: '',
      videoUrl: '',
      imageUrl: '',
      tags: [],
      wins: []
    };
  }

  const raw = startup as any;
  const rawAsk = raw.askAmount ?? raw.ask_amount ?? 0;
  const rawVal = raw.valuationCap ?? raw.valuation_cap ?? 0;
  const parsedAsk = typeof rawAsk === 'number' ? rawAsk : Number(String(rawAsk).replace(/[^0-9.-]+/g, '')) || 0;
  const parsedVal = typeof rawVal === 'number' ? rawVal : Number(String(rawVal).replace(/[^0-9.-]+/g, '')) || 0;
  const rawSocial = raw.socialMediaUrl || raw.social_media_url || '';
  const rawVideo = raw.videoUrl || raw.video_url || '';

  return {
    ...startup,
    name: raw.name || '',
    oneLiner: raw.oneLiner ?? raw.one_liner ?? '',
    description: raw.description || '',
    industry: raw.industry || '',
    fundingStage: normalizeFundingStage(raw.fundingStage ?? raw.funding_stage ?? ''),
    askAmount: parsedAsk,
    valuationCap: parsedVal,
    websiteUrl: raw.websiteUrl ?? raw.website_url ?? '',
    socialMediaUrl: rawSocial,
    social_media_url: rawSocial,
    videoUrl: rawVideo ? normalizeVideoUrl(rawVideo) : '',
    imageUrl: raw.imageUrl ?? raw.image_url ?? '',
    tags: Array.isArray(raw.tags) ? raw.tags.filter((t: string) => typeof t === 'string' && !t.startsWith('vc:')) : [],
    wins: Array.isArray(raw.wins) ? raw.wins.filter((w: string) => typeof w === 'string' && w.trim().length > 0) : []
  };
};

export const PitchEditor: React.FC<PitchEditorProps> = ({ startup, onSave, onCancel }) => {
  const [formData, setFormData] = useState<Partial<Startup>>(() => normalizeStartupForEditor(startup));
  const [newWinText, setNewWinText] = useState('');
  const [newTagText, setNewTagText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, boolean>>({});
  const videoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setFormData(normalizeStartupForEditor(startup));
    setNewWinText('');
    setNewTagText('');
    setUploadMessage(null);
    setValidationError(null);
    setFieldErrors({});
  }, [startup]);

  const isEditingExisting = Boolean(startup);
  const currentStage = formData.fundingStage || '';
  const hasCustomStage = Boolean(currentStage && !STANDARD_STAGES.includes(currentStage));

  const clearFieldError = (field: string) => {
    if (fieldErrors[field]) {
      setFieldErrors(prev => ({ ...prev, [field]: false }));
      setValidationError(null);
    }
  };

  const handleAddWin = () => {
    const trimmed = newWinText.trim();
    if (!trimmed) return;
    const currentWins = formData.wins || [];
    setFormData({
      ...formData,
      wins: [...currentWins, trimmed]
    });
    setNewWinText('');
  };

  const handleRemoveWin = (indexToRemove: number) => {
    const currentWins = formData.wins || [];
    setFormData({
      ...formData,
      wins: currentWins.filter((_, idx) => idx !== indexToRemove)
    });
  };

  const handleAddTag = () => {
    const cleaned = newTagText.trim().replace(/^#+/, '');
    if (!cleaned) return;
    const currentTags = formData.tags || [];
    if (currentTags.some(t => t.toLowerCase() === cleaned.toLowerCase())) {
      setNewTagText('');
      return;
    }
    setFormData({
      ...formData,
      tags: [...currentTags, cleaned]
    });
    setNewTagText('');
  };

  const handleRemoveTag = (indexToRemove: number) => {
    const currentTags = formData.tags || [];
    setFormData({
      ...formData,
      tags: currentTags.filter((_, idx) => idx !== indexToRemove)
    });
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
        setIsUploadingVideo(true);
        setUploadMessage(null);
        const file = e.target.files[0];
        try {
            const url = await StorageService.uploadVideo(file);
            if (url) {
                setFormData(prev => ({...prev, videoUrl: url}));
                setUploadMessage("Video uploaded successfully!");
                setTimeout(() => setUploadMessage(null), 3000);
            } else {
                setUploadMessage("Failed to upload video. Please try again.");
                setTimeout(() => setUploadMessage(null), 3000);
            }
        } catch (error) {
            console.error("Video upload error:", error);
            setUploadMessage("An error occurred during upload.");
            setTimeout(() => setUploadMessage(null), 3000);
        } finally {
            setIsUploadingVideo(false);
        }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const errors: Record<string, boolean> = {};
    const missingLabels: string[] = [];

    if (!formData.name?.trim()) {
      errors.name = true;
      missingLabels.push('Startup Name');
    }
    if (!formData.industry?.trim()) {
      errors.industry = true;
      missingLabels.push('Industry');
    }
    if (!formData.oneLiner?.trim()) {
      errors.oneLiner = true;
      missingLabels.push('One Liner');
    }
    if (!formData.fundingStage?.trim()) {
      errors.fundingStage = true;
      missingLabels.push('Funding Stage');
    }
    if (!formData.askAmount || Number(formData.askAmount) <= 0) {
      errors.askAmount = true;
      missingLabels.push('Target Ask ($)');
    }
    if (!formData.description?.trim()) {
      errors.description = true;
      missingLabels.push('Full Description');
    }

    if (missingLabels.length > 0) {
      setFieldErrors(errors);
      setValidationError(`Please fill in required fields: ${missingLabels.join(', ')}.`);
      return;
    }

    setValidationError(null);
    setFieldErrors({});
    setIsSaving(true);
    try {
      const normalizedVideo = formData.videoUrl ? normalizeVideoUrl(formData.videoUrl) : '';
      await onSave({
        ...(startup || {}),
        ...formData,
        name: formData.name!.trim(),
        industry: formData.industry!.trim(),
        oneLiner: formData.oneLiner!.trim(),
        description: formData.description!.trim(),
        videoUrl: normalizedVideo,
        socialMediaUrl: formData.socialMediaUrl || formData.social_media_url || '',
        tags: formData.tags || [],
        wins: formData.wins || []
      } as Startup);
    } catch (error) {
      console.error('Failed to save pitch:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const isEmbeddableDirectVideo = Boolean(
    formData.videoUrl &&
    !formData.videoUrl.includes('youtube.com') &&
    !formData.videoUrl.includes('youtu.be') &&
    !formData.videoUrl.includes('vimeo.com')
  );

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xl"
    >
      <motion.div 
        initial={{ y: 100, opacity: 0, scale: 0.95 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 w-full h-full sm:h-auto sm:max-w-lg md:max-w-xl lg:max-w-2xl sm:rounded-[32px] md:rounded-[40px] shadow-2xl overflow-hidden flex flex-col relative sm:max-h-[88vh] transition-colors"
      >
        {/* Header */}
        <div className="px-6 sm:px-8 pt-8 pb-5 flex justify-between items-start border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <div>
            <h2 className="text-3xl sm:text-4xl font-display font-black text-zinc-950 dark:text-white tracking-tighter leading-none mb-2">
              {isEditingExisting ? 'Edit Pitch' : 'Create Pitch'}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">
              {isEditingExisting
                ? `Update pitch details${formData.name ? ` for ${formData.name}` : ''}.`
                : 'Set your venture identity, valuation, links, investment ask, traction wins, and pitch media.'}
            </p>
          </div>
          <button 
            type="button"
            onClick={onCancel}
            className="p-2 text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <IconWrapper icon={Cancel01Icon} size={22} />
          </button>
        </div>

        {/* Form Body */}
        <form id="pitch-editor-form" onSubmit={handleSubmit} noValidate className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 sm:py-8 space-y-8 no-scrollbar bg-white dark:bg-zinc-900">

          {validationError && (
            <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 text-xs font-bold text-red-700 dark:text-red-300">
              {validationError}
            </div>
          )}
          
          {/* Basic Info Section */}
          <div className="space-y-5">
            <h3 className="text-[10px] font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest flex items-center gap-2">
              <IconWrapper icon={PencilEdit02Icon} size={12} /> Core Identity
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              <div className="space-y-1.5">
                <label className="text-[9px] font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest ml-1">Startup Name *</label>
                <input 
                  type="text" 
                  required
                  value={formData.name || ''} 
                  onChange={e => {
                    clearFieldError('name');
                    setFormData({...formData, name: e.target.value});
                  }}
                  placeholder="e.g. QuantumFlow"
                  className={`w-full bg-zinc-50 dark:bg-zinc-950 border ${fieldErrors.name ? 'border-red-500' : 'border-zinc-200 dark:border-zinc-800'} rounded-xl px-5 py-3.5 text-sm sm:text-base font-bold text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-4 focus:ring-brand-primary/10 focus:border-brand-primary transition-all`}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[9px] font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest ml-1">Industry *</label>
                <input 
                  type="text" 
                  required
                  value={formData.industry || ''} 
                  onChange={e => {
                    clearFieldError('industry');
                    setFormData({...formData, industry: e.target.value});
                  }}
                  placeholder="e.g. Fintech, AI, Health"
                  className={`w-full bg-zinc-50 dark:bg-zinc-950 border ${fieldErrors.industry ? 'border-red-500' : 'border-zinc-200 dark:border-zinc-800'} rounded-xl px-5 py-3.5 text-sm sm:text-base font-bold text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-4 focus:ring-brand-primary/10 focus:border-brand-primary transition-all`}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest ml-1">One Liner *</label>
              <input 
                type="text" 
                required
                value={formData.oneLiner || ''} 
                onChange={e => {
                  clearFieldError('oneLiner');
                  setFormData({...formData, oneLiner: e.target.value});
                }}
                placeholder="The world's first decentralized..."
                className={`w-full bg-zinc-50 dark:bg-zinc-950 border ${fieldErrors.oneLiner ? 'border-red-500' : 'border-zinc-200 dark:border-zinc-800'} rounded-xl px-5 py-3.5 text-sm sm:text-base font-bold text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-4 focus:ring-brand-primary/10 focus:border-brand-primary transition-all`}
              />
            </div>
          </div>

          {/* Investment & Valuation Details */}
          <div className="space-y-6">
            <h3 className="text-xs font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest flex items-center gap-2">
              <IconWrapper icon={Activity02Icon} size={14} /> Investment & Valuation
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest ml-1">Funding Stage *</label>
                <select 
                  required
                  value={currentStage} 
                  onChange={e => {
                    clearFieldError('fundingStage');
                    setFormData({...formData, fundingStage: e.target.value});
                  }}
                  className={`w-full bg-zinc-50 dark:bg-zinc-950 border ${fieldErrors.fundingStage ? 'border-red-500' : 'border-zinc-200 dark:border-zinc-800'} rounded-2xl px-4 py-3.5 text-sm font-bold text-zinc-950 dark:text-white focus:outline-none focus:ring-4 focus:ring-brand-primary/10 focus:border-brand-primary transition-all appearance-none cursor-pointer`}
                >
                  <option value="">Select Stage</option>
                  {hasCustomStage && <option value={currentStage}>{currentStage}</option>}
                  {STANDARD_STAGES.map(stage => (
                    <option key={stage} value={stage}>{stage}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest ml-1">Target Ask ($) *</label>
                <input 
                  type="number" 
                  required
                  min={1}
                  value={formData.askAmount ? formData.askAmount : ''} 
                  onChange={e => {
                    clearFieldError('askAmount');
                    setFormData({...formData, askAmount: e.target.value === '' ? 0 : parseInt(e.target.value, 10) || 0});
                  }}
                  placeholder="e.g. 500000"
                  className={`w-full bg-zinc-50 dark:bg-zinc-950 border ${fieldErrors.askAmount ? 'border-red-500' : 'border-zinc-200 dark:border-zinc-800'} rounded-2xl px-4 py-3.5 text-sm font-bold text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-4 focus:ring-brand-primary/10 focus:border-brand-primary transition-all`}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest ml-1">Valuation / Cap ($)</label>
                <input 
                  type="number" 
                  value={formData.valuationCap ? formData.valuationCap : ''} 
                  onChange={e => setFormData({...formData, valuationCap: e.target.value === '' ? 0 : parseInt(e.target.value, 10) || 0})}
                  placeholder="e.g. 4000000"
                  className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-4 py-3.5 text-sm font-bold text-amber-600 dark:text-amber-400 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-4 focus:ring-brand-primary/10 focus:border-brand-primary transition-all"
                />
              </div>
            </div>
          </div>

          {/* Links & Online Presence */}
          <div className="space-y-5">
            <h3 className="text-xs font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest flex items-center gap-2">
              <Globe className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" /> Links & Web Presence
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              <div className="space-y-1.5">
                <label className="text-[9px] font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest ml-1">Company Website URL</label>
                <input 
                  type="url" 
                  value={formData.websiteUrl || ''} 
                  onChange={e => setFormData({...formData, websiteUrl: e.target.value})}
                  placeholder="https://yourcompany.com"
                  className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-5 py-3.5 text-sm font-bold text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-4 focus:ring-brand-primary/10 focus:border-brand-primary transition-all"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[9px] font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest ml-1">Social Media / Pitch Link</label>
                <input 
                  type="url" 
                  value={formData.socialMediaUrl || formData.social_media_url || ''} 
                  onChange={e => setFormData({...formData, socialMediaUrl: e.target.value, social_media_url: e.target.value})}
                  placeholder="https://x.com/yourstartup or https://linkedin.com/company/..."
                  className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-5 py-3.5 text-sm font-bold text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-4 focus:ring-brand-primary/10 focus:border-brand-primary transition-all"
                />
              </div>
            </div>
          </div>

          {/* Wins & Milestones Section */}
          <div className="space-y-4">
            <h3 className="text-xs font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest flex items-center gap-2">
              <Award className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" /> Wins & Key Milestones
            </h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Add traction wins (e.g. "Hit $25k MRR with 40% MoM growth", "Closed pilot with Fortune 500 partner").</p>
            
            <div className="flex gap-2">
              <input 
                type="text" 
                value={newWinText} 
                onChange={e => setNewWinText(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddWin();
                  }
                }}
                placeholder="e.g. Onboarded 10,000 active users in 60 days"
                className="flex-1 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-3 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:border-amber-400"
              />
              <button 
                type="button"
                onClick={handleAddWin}
                className="px-4 py-3 bg-amber-400 hover:bg-amber-300 text-zinc-950 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add Win</span>
              </button>
            </div>

            {formData.wins && formData.wins.length > 0 && (
              <div className="space-y-2 pt-1">
                {formData.wins.map((win, idx) => (
                  <div 
                    key={idx} 
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-200 dark:border-zinc-800 text-sm"
                  >
                    <div className="flex items-center gap-2 text-zinc-800 dark:text-zinc-200">
                      <span className="w-2 h-2 rounded-full bg-amber-500 dark:bg-amber-400 shrink-0" />
                      <span>{win}</span>
                    </div>
                    <button 
                      type="button"
                      onClick={() => handleRemoveWin(idx)}
                      className="p-1 text-zinc-400 hover:text-red-500 dark:text-zinc-500 dark:hover:text-red-400 transition-colors cursor-pointer"
                      title="Remove win"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tags & Categories Section */}
          <div className="space-y-4">
            <h3 className="text-xs font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest flex items-center gap-2">
              <Tag className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" /> Pitch Tags
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newTagText}
                onChange={e => setNewTagText(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder="e.g. AI, SaaS, B2B"
                className="flex-1 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-3 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:border-amber-400"
              />
              <button
                type="button"
                onClick={handleAddTag}
                className="px-4 py-3 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0 border border-zinc-200 dark:border-zinc-700"
              >
                <Plus className="w-4 h-4" />
                <span>Add Tag</span>
              </button>
            </div>

            {formData.tags && formData.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {formData.tags.map((tag, idx) => (
                  <span
                    key={`${tag}-${idx}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-bold text-zinc-800 dark:text-zinc-200"
                  >
                    <span>#{tag}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(idx)}
                      className="text-zinc-400 hover:text-red-500 dark:text-zinc-500 dark:hover:text-red-400 transition-colors cursor-pointer"
                      title="Remove tag"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Media Section */}
          <div className="space-y-4">
            <h3 className="text-xs font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest flex items-center gap-2">
              <IconWrapper icon={Video01Icon} size={14} /> Media Assets
            </h3>
            <div className="space-y-4">
              {uploadMessage && (
                <div className={`flex items-center gap-2 text-xs font-bold p-3 rounded-xl ${uploadMessage.includes('successfully') ? 'text-green-700 bg-green-50 border-green-200 dark:text-green-400 dark:bg-green-950/40 dark:border-green-800/60' : 'text-red-700 bg-red-50 border-red-200 dark:text-red-400 dark:bg-red-950/40 dark:border-red-800/60'} border`}>
                  <IconWrapper icon={Activity02Icon} size={14} />
                  <span>{uploadMessage}</span>
                </div>
              )}

              {formData.videoUrl && (
                <div className="rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950">
                  {isEmbeddableDirectVideo ? (
                    <video
                      src={formData.videoUrl}
                      className="w-full max-h-56 object-cover bg-black"
                      controls
                      playsInline
                    />
                  ) : (
                    <div className="p-4 text-xs text-zinc-700 dark:text-zinc-300 break-all">
                      <span className="text-[10px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-400 block mb-1">Attached Pitch Video Link</span>
                      {formData.videoUrl}
                    </div>
                  )}
                  <div className="px-4 py-2.5 flex items-center justify-between border-t border-zinc-200 dark:border-zinc-800 text-xs">
                    <span className="text-zinc-500 dark:text-zinc-400 truncate max-w-[70%]">Current pitch video attached</span>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, videoUrl: '' })}
                      className="text-red-600 hover:text-red-500 dark:text-red-400 dark:hover:text-red-300 font-bold cursor-pointer flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button 
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="px-4 py-2.5 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 rounded-xl text-xs font-bold text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-700 transition-colors cursor-pointer"
                >
                  {isUploadingVideo ? 'Uploading...' : (formData.videoUrl ? 'Replace Video File' : 'Upload Video File')}
                </button>
                <input type="file" ref={videoInputRef} className="hidden" accept="video/*" onChange={handleVideoUpload} />
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest ml-1">Or Pitch Video URL</label>
                <input
                  type="url"
                  value={formData.videoUrl || ''}
                  onChange={e => setFormData({ ...formData, videoUrl: e.target.value })}
                  placeholder="https://... (MP4, YouTube, Vimeo, or uploaded video link)"
                  className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-3 text-xs sm:text-sm font-medium text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-4 focus:ring-brand-primary/10 focus:border-brand-primary transition-all"
                />
              </div>
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400 font-medium ml-1">Upload a video file or paste a video link for your pitch.</p>
            </div>
          </div>

          {/* Detailed Description */}
          <div className="space-y-6">
            <h3 className="text-xs font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest flex items-center gap-2">
              <IconWrapper icon={DashboardSquare01Icon} size={14} /> The Opportunity
            </h3>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest ml-1">Full Description *</label>
              <textarea 
                required
                value={formData.description || ''} 
                onChange={e => {
                  clearFieldError('description');
                  setFormData({...formData, description: e.target.value});
                }}
                rows={6}
                placeholder="Describe your vision, traction, and team..."
                className={`w-full bg-zinc-50 dark:bg-zinc-950 border ${fieldErrors.description ? 'border-red-500' : 'border-zinc-200 dark:border-zinc-800'} rounded-3xl px-6 py-5 text-base font-medium text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-4 focus:ring-brand-primary/10 focus:border-brand-primary transition-all resize-none`}
              />
            </div>
          </div>

        </form>

        {/* Footer Actions */}
        <div className="px-6 sm:px-8 py-5 sm:py-6 bg-zinc-50/90 dark:bg-zinc-950/80 border-t border-zinc-200 dark:border-zinc-800 flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 h-14 sm:h-16 bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 rounded-xl sm:rounded-2xl font-bold text-sm sm:text-base transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="pitch-editor-form"
            disabled={isSaving || isUploadingVideo}
            className={`flex-1 h-14 sm:h-16 bg-brand-primary text-black rounded-xl sm:rounded-2xl font-black text-base sm:text-lg hover:bg-yellow-500 transition-all active:scale-[0.98] shadow-xl flex items-center justify-center gap-3 cursor-pointer ${(isSaving || isUploadingVideo) ? 'opacity-50 pointer-events-none' : ''}`}
          >
            {isSaving ? (
              <IconWrapper icon={Loading03Icon} size={24} className="animate-spin text-black" />
            ) : (
              <>
                <span>Save</span>
                <IconWrapper icon={Upload01Icon} size={20} className="text-black" />
              </>
            )}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

