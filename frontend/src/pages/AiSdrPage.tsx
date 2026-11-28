import React, { useState, useEffect, useRef } from 'react';
import { Bot, Plus, Upload, Link, Loader2, CheckCircle, AlertCircle, Clock, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { useToast } from '../contexts/ToastContext';
import DashboardPageLayout from '../components/DashboardPageLayout';

interface AiSdrAccount {
  id: string;
  user_id: string;
  status: 'pending' | 'provisioning' | 'active' | 'suspended';
  avatar_url: string | null;
  headline: string | null;
  about: string | null;
  experience: string | null;
  first_post: string | null;
  skills: string | null;
  assigned_linkedin_account_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  activated_at: string | null;
}

interface FormData {
  avatar_url: string;
  headline: string;
  about: string;
  experience: string;
  first_post: string;
  skills: string;
}

const statusConfig: Record<string, { label: string; color: string; bgColor: string; icon: React.ReactNode }> = {
  pending: {
    label: 'Activating...',
    color: 'text-amber-400',
    bgColor: 'bg-amber-400/10 border-amber-400/20',
    icon: <Clock className="w-3 h-3" />,
  },
  provisioning: {
    label: 'Provisioning',
    color: 'text-blue-400',
    bgColor: 'bg-blue-400/10 border-blue-400/20',
    icon: <Loader2 className="w-3 h-3 animate-spin" />,
  },
  active: {
    label: 'Active',
    color: 'text-[#00C853]',
    bgColor: 'bg-[#00C853]/10 border-[#00C853]/20',
    icon: <CheckCircle className="w-3 h-3" />,
  },
  suspended: {
    label: 'Suspended',
    color: 'text-red-400',
    bgColor: 'bg-red-400/10 border-red-400/20',
    icon: <AlertCircle className="w-3 h-3" />,
  },
};

// ─── LinkedIn Preview Card ───────────────────────────────────────────
const PLACEHOLDER_AVATAR = 'https://mockmind-api.uifaces.co/content/human/219.jpg';

function LinkedInPreview({ formData }: { formData: FormData }) {
  const skillsList = formData.skills
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const avatarSrc = formData.avatar_url || PLACEHOLDER_AVATAR;

  return (
    <div className="bg-[#1A1A1A] border border-[#2A2A2A] rounded-2xl overflow-hidden">
      {/* Banner */}
      <div className="h-20 bg-gradient-to-r from-[#0D47A1]/40 to-[#1976D2]/20" />

      {/* Avatar */}
      <div className="px-5 -mt-10">
        <div className="w-20 h-20 rounded-full border-4 border-[#1A1A1A] overflow-hidden bg-[#2A2A2A]">
          <img
            src={avatarSrc}
            alt="Avatar preview"
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
              (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden');
            }}
          />
          <div className="w-full h-full flex items-center justify-center hidden">
            <Bot className="w-8 h-8 text-[#808080]" />
          </div>
        </div>
      </div>

      {/* Profile Info */}
      <div className="px-5 pt-3 pb-5 space-y-4">
        <div>
          <h3 className="text-lg font-semibold text-[#F5F5F5]">
            {formData.headline ? 'AI SDR Agent' : 'Your AI SDR Agent'}
          </h3>
          <p className="text-sm text-[#B0B0B0] mt-0.5">
            {formData.headline || 'Enter a headline to preview...'}
          </p>
          <p className="text-xs text-[#808080] mt-1">10 connections</p>
        </div>

        {formData.about && (
          <div>
            <h4 className="text-xs font-semibold text-[#808080] uppercase tracking-wide mb-1">About</h4>
            <p className="text-sm text-[#B0B0B0] line-clamp-3">{formData.about}</p>
          </div>
        )}

        {formData.experience && (
          <div>
            <h4 className="text-xs font-semibold text-[#808080] uppercase tracking-wide mb-1">Experience</h4>
            <p className="text-sm text-[#B0B0B0] line-clamp-3">{formData.experience}</p>
          </div>
        )}

        {formData.first_post && (
          <div>
            <h4 className="text-xs font-semibold text-[#808080] uppercase tracking-wide mb-1">First Post</h4>
            <div className="bg-[#121212] border border-[#2A2A2A] rounded-xl p-3">
              <p className="text-sm text-[#B0B0B0] line-clamp-4">{formData.first_post}</p>
            </div>
          </div>
        )}

        {skillsList.length > 0 && (
          <div>
            <h4 className="text-xs font-semibold text-[#808080] uppercase tracking-wide mb-2">Skills</h4>
            <div className="flex flex-wrap gap-1.5">
              {skillsList.map((skill, i) => (
                <span
                  key={i}
                  className="px-2.5 py-1 text-xs text-[#B0B0B0] bg-[#121212] border border-[#2A2A2A] rounded-full"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Account Card ────────────────────────────────────────────────────
function AccountCard({ account, index }: { account: AiSdrAccount; index: number }) {
  const status = statusConfig[account.status] || statusConfig.pending;
  const avatarSrc = account.avatar_url || PLACEHOLDER_AVATAR;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.1 }}
      className="bg-[#121212] rounded-xl border border-[#2A2A2A] overflow-hidden hover:border-[#333] transition-colors"
    >
      {/* Mini banner */}
      <div className="h-12 bg-gradient-to-r from-[#0D47A1]/30 to-[#1976D2]/10 relative">
        <span
          className={`absolute top-2 right-2 inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full border ${status.bgColor} ${status.color}`}
        >
          {status.icon}
          {status.label}
        </span>
      </div>

      <div className="px-5 -mt-6 relative z-10">
        {/* Avatar */}
        <div className="w-14 h-14 rounded-full border-[3px] border-[#121212] overflow-hidden bg-[#121212]">
          <img
            src={avatarSrc}
            alt="SDR Avatar"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="px-5 pt-2 pb-5 space-y-2.5">
        {/* Headline & date */}
        <div>
          <h3 className="text-sm font-semibold text-[#F5F5F5] truncate">
            {account.headline || 'AI SDR Account'}
          </h3>
          <p className="text-xs text-[#808080] mt-0.5">
            Created {new Date(account.created_at).toLocaleDateString()}
          </p>
        </div>

        {/* About preview */}
        {account.about && (
          <p className="text-xs text-[#808080] line-clamp-2">{account.about}</p>
        )}

        {/* Experience preview */}
        {account.experience && !account.about && (
          <p className="text-xs text-[#808080] line-clamp-2">{account.experience}</p>
        )}

        {/* Skills */}
        {account.skills && (
          <div className="flex flex-wrap gap-1.5">
            {account.skills
              .split(',')
              .slice(0, 4)
              .map((skill, i) => (
                <span
                  key={i}
                  className="px-2 py-0.5 text-[10px] text-[#808080] bg-[#1E1E1E] border border-[#2A2A2A] rounded-full"
                >
                  {skill.trim()}
                </span>
              ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────
export default function AiSdrPage() {
  const { success: showSuccessToast } = useToast();
  const [activePage, setActivePage] = useState('ai-sdr');
  const [userId, setUserId] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<AiSdrAccount[]>([]);
  const [aiSdrLimit, setAiSdrLimit] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [avatarMode, setAvatarMode] = useState<'upload' | 'url'>('upload');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  const [formData, setFormData] = useState<FormData>({
    avatar_url: '',
    headline: '',
    about: '',
    experience: '',
    first_post: '',
    skills: '',
  });

  const canActivate = accounts.length < aiSdrLimit;
  const isAtLimit = aiSdrLimit > 0 && accounts.length >= aiSdrLimit;
  const hasNoLimit = aiSdrLimit === 0;

  // ── Load user data ──────────────────────────────────────────────
  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);

      // Fetch subscription for ai_sdr_limit
      const { data: subscriptions } = await supabase
        .from('subscriptions')
        .select('ai_sdr_limit')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1);

      if (subscriptions && subscriptions.length > 0) {
        setAiSdrLimit(subscriptions[0].ai_sdr_limit || 0);
      }

      // Fetch existing AI SDR accounts
      const { data: sdrAccounts } = await supabase
        .from('ai_sdr_accounts')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (sdrAccounts) {
        setAccounts(sdrAccounts);
      }
    } catch (err) {
      console.error('Error loading AI SDR data:', err);
    } finally {
      setLoading(false);
    }
  }

  // ── Show form & scroll ──────────────────────────────────────────
  function handleShowForm() {
    setShowForm(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  }

  // ── Avatar upload ───────────────────────────────────────────────
  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !userId) return;

    setUploadingAvatar(true);
    try {
      const fileExt = file.name.split('.').pop();
      const filePath = `${userId}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('ai-sdr-avatars')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('ai-sdr-avatars')
        .getPublicUrl(filePath);

      setFormData((prev) => ({ ...prev, avatar_url: urlData.publicUrl }));
    } catch (err) {
      console.error('Avatar upload failed:', err);
    } finally {
      setUploadingAvatar(false);
    }
  }

  // ── Submit ──────────────────────────────────────────────────────
  async function handleSubmit() {
    if (!userId || !canActivate) return;

    setSubmitting(true);
    try {
      const { data, error } = await supabase.from('ai_sdr_accounts').insert({
        user_id: userId,
        status: 'pending',
        avatar_url: formData.avatar_url || null,
        headline: formData.headline || null,
        about: formData.about || null,
        experience: formData.experience || null,
        first_post: formData.first_post || null,
        skills: formData.skills || null,
      }).select().single();

      if (error) throw error;

      if (data) {
        setAccounts((prev) => [data, ...prev]);
      }

      setShowForm(false);
      showSuccessToast('AI SDR account is being activated. It will be ready within 24 hours.');
      setFormData({
        avatar_url: '',
        headline: '',
        about: '',
        experience: '',
        first_post: '',
        skills: '',
      });
    } catch (err) {
      console.error('Failed to activate AI SDR account:', err);
    } finally {
      setSubmitting(false);
    }
  }

  // ── Render ──────────────────────────────────────────────────────
  return (
    <DashboardPageLayout
      title="AI SDR Accounts"
      subtitle="Activate pre-warmed LinkedIn accounts powered by AI"
      activePage={activePage}
      setActivePage={setActivePage}
    >
      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="w-6 h-6 text-[#0D47A1] animate-spin" />
        </div>
      ) : (
        <div className="space-y-8">
          {/* ── Header area ─────────────────────────────────── */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 px-3 py-1.5 bg-[#121212] border border-[#2A2A2A] rounded-full">
                <Bot className="w-4 h-4 text-[#0D47A1]" />
                <span className="text-sm text-[#B0B0B0]">
                  <span className="text-[#F5F5F5] font-semibold">{accounts.length}</span>
                  {' / '}
                  <span className="text-[#F5F5F5] font-semibold">{aiSdrLimit}</span>
                  {' accounts activated'}
                </span>
              </div>
            </div>

            <button
              onClick={handleShowForm}
              disabled={!canActivate || showForm}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                canActivate && !showForm
                  ? 'bg-[#0D47A1] hover:bg-[#1976D2] text-white cursor-pointer'
                  : 'bg-[#2A2A2A] text-[#808080] cursor-not-allowed'
              }`}
            >
              <Plus className="w-4 h-4" />
              Activate AI SDR Account
            </button>
          </div>

          {/* ── Upgrade prompt when at limit ─────────────────── */}
          {(hasNoLimit || isAtLimit) && !showForm && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-[#0D47A1]/10 border border-[#0D47A1]/20 rounded-xl p-4 flex items-center gap-3"
            >
              <Sparkles className="w-5 h-5 text-[#1976D2] flex-shrink-0" />
              <div>
                <p className="text-sm text-[#F5F5F5] font-medium">
                  {hasNoLimit
                    ? 'AI SDR accounts are not included in your current plan.'
                    : 'You\'ve reached your AI SDR account limit.'}
                </p>
                <p className="text-xs text-[#808080] mt-0.5">
                  Upgrade your subscription to {hasNoLimit ? 'unlock' : 'add more'} AI SDR accounts.
                </p>
              </div>
            </motion.div>
          )}

          {/* ── Activation Form ──────────────────────────────── */}
          <AnimatePresence>
            {showForm && (
              <motion.div
                ref={formRef}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.35, ease: 'easeInOut' }}
                className="overflow-hidden"
              >
                <div className="bg-[#121212] border border-[#2A2A2A] rounded-2xl p-6 lg:p-8">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h2 className="text-lg font-semibold text-[#F5F5F5]">Activate AI SDR Account</h2>
                      <p className="text-sm text-[#808080] mt-0.5">
                        Customize the branding for your AI-powered LinkedIn account.
                      </p>
                    </div>
                    <button
                      onClick={() => setShowForm(false)}
                      className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors text-[#808080] hover:text-[#F5F5F5]"
                    >
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* ── Left: Form fields ──────────────── */}
                    <div className="lg:col-span-7 space-y-6">
                      {/* Avatar input */}
                      <div>
                        <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                          Avatar
                        </label>
                        <div className="flex gap-2 mb-3">
                          <button
                            onClick={() => setAvatarMode('upload')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                              avatarMode === 'upload'
                                ? 'bg-[#0D47A1] text-white'
                                : 'bg-[#1E1E1E] text-[#808080] hover:text-[#F5F5F5] border border-[#2A2A2A]'
                            }`}
                          >
                            <Upload className="w-3 h-3" />
                            Upload
                          </button>
                          <button
                            onClick={() => setAvatarMode('url')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                              avatarMode === 'url'
                                ? 'bg-[#0D47A1] text-white'
                                : 'bg-[#1E1E1E] text-[#808080] hover:text-[#F5F5F5] border border-[#2A2A2A]'
                            }`}
                          >
                            <Link className="w-3 h-3" />
                            Paste URL
                          </button>
                        </div>

                        {avatarMode === 'url' ? (
                          <input
                            type="text"
                            placeholder="https://mockmind-api.uifaces.co/content/human/219.jpg"
                            value={formData.avatar_url}
                            onChange={(e) =>
                              setFormData((prev) => ({ ...prev, avatar_url: e.target.value }))
                            }
                            className="w-full px-4 py-2.5 text-sm bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:border-[#0D47A1] focus:outline-none transition-colors"
                          />
                        ) : (
                          <div className="relative">
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleAvatarUpload}
                              className="hidden"
                              id="avatar-upload"
                            />
                            <label
                              htmlFor="avatar-upload"
                              className="flex items-center justify-center gap-2 w-full px-4 py-3 bg-[#1E1E1E] border border-dashed border-[#2A2A2A] rounded-lg text-sm text-[#808080] hover:border-[#0D47A1] hover:text-[#F5F5F5] cursor-pointer transition-colors"
                            >
                              {uploadingAvatar ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Upload className="w-4 h-4" />
                              )}
                              {uploadingAvatar ? 'Uploading...' : 'Choose an image file'}
                            </label>
                            {formData.avatar_url && avatarMode === 'upload' && (
                              <p className="text-xs text-[#00C853] mt-1.5">Image uploaded successfully</p>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Profile Name (disabled) */}
                      <div>
                        <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                          Profile Name
                        </label>
                        <input
                          type="text"
                          disabled
                          value="Assigned automatically"
                          className="w-full px-4 py-2.5 text-sm bg-[#1E1E1E]/50 border border-[#2A2A2A] rounded-lg text-[#808080] cursor-not-allowed"
                        />
                        <p className="text-xs text-[#808080] mt-1.5">
                          Each account comes with a pre-set name. It's best not to change the name right away 0 default names work well and avoid triggering LinkedIn flags.
                        </p>
                      </div>

                      {/* Headline */}
                      <div>
                        <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                          Profile Headline
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Helping SaaS companies scale outbound | B2B Growth"
                          value={formData.headline}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, headline: e.target.value }))
                          }
                          className="w-full px-4 py-2.5 text-sm bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:border-[#0D47A1] focus:outline-none transition-colors"
                        />
                      </div>

                      {/* About */}
                      <div>
                        <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                          About Section
                        </label>
                        <textarea
                          rows={4}
                          placeholder="Write a compelling bio that resonates with your target audience..."
                          value={formData.about}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, about: e.target.value }))
                          }
                          className="w-full px-4 py-2.5 text-sm bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:border-[#0D47A1] focus:outline-none transition-colors resize-none"
                        />
                      </div>

                      {/* Experience */}
                      <div>
                        <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                          Experience Section
                        </label>
                        <textarea
                          rows={3}
                          placeholder="Describe the work experience for this profile..."
                          value={formData.experience}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, experience: e.target.value }))
                          }
                          className="w-full px-4 py-2.5 text-sm bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:border-[#0D47A1] focus:outline-none transition-colors resize-none"
                        />
                      </div>

                      {/* First Post */}
                      <div>
                        <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                          First Post
                        </label>
                        <textarea
                          rows={3}
                          placeholder="Write the first LinkedIn post for this account..."
                          value={formData.first_post}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, first_post: e.target.value }))
                          }
                          className="w-full px-4 py-2.5 text-sm bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:border-[#0D47A1] focus:outline-none transition-colors resize-none"
                        />
                      </div>

                      {/* Skills */}
                      <div>
                        <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                          Skills
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Lead Generation, B2B Sales, LinkedIn Marketing"
                          value={formData.skills}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, skills: e.target.value }))
                          }
                          className="w-full px-4 py-2.5 text-sm bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:border-[#0D47A1] focus:outline-none transition-colors"
                        />
                        <p className="text-xs text-[#808080] mt-1.5">Separate skills with commas</p>
                      </div>

                      {/* Submit button */}
                      <div className="pt-2 space-y-2">
                        <button
                          onClick={handleSubmit}
                          disabled={submitting}
                          className="inline-flex items-center gap-2 px-6 py-3 bg-[#0D47A1] hover:bg-[#1976D2] text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {submitting ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Sparkles className="w-4 h-4" />
                          )}
                          {submitting ? 'Activating...' : 'Activate AI SDR Account'}
                        </button>
                        <p className="text-xs text-[#808080]">
                          Your account will be activated within 24 hours after submission.
                        </p>
                      </div>
                    </div>

                    {/* ── Right: Live Preview (sticky) ──── */}
                    <div className="lg:col-span-5">
                      <div className="lg:sticky lg:top-6">
                        <p className="text-xs font-semibold text-[#808080] uppercase tracking-wide mb-3">
                          Live Preview
                        </p>
                        <LinkedInPreview formData={formData} />
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── Accounts grid ────────────────────────────────── */}
          {accounts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {accounts.map((account, i) => (
                <AccountCard key={account.id} account={account} index={i} />
              ))}
            </div>
          ) : (
            !showForm && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex flex-col items-center justify-center py-16 text-center"
              >
                <div className="w-16 h-16 rounded-full bg-[#1E1E1E] border border-[#2A2A2A] flex items-center justify-center mb-4">
                  <Bot className="w-8 h-8 text-[#808080]" />
                </div>
                <h3 className="text-lg font-semibold text-[#F5F5F5] mb-1">No AI SDR accounts yet</h3>
                <p className="text-sm text-[#808080] max-w-md">
                  Activate a pre-warmed LinkedIn account to start reaching prospects with AI-powered outreach.
                </p>
              </motion.div>
            )
          )}
        </div>
      )}
    </DashboardPageLayout>
  );
}
