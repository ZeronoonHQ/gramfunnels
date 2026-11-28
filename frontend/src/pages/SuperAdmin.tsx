import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Modal } from '../components/ui/Modal';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { adminApi } from '../utils/adminApi';
import RichEditor from '../components/TiptapEditor';

type Section = 'blog' | 'sdr';
type ViewMode = 'queue' | 'review' | 'published';

function timeAgo(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diff = now - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}


const statusDotColor: Record<string, string> = {
  pending: 'bg-yellow-400',
  generating: 'bg-blue-400 animate-pulse',
  generated: 'bg-green-400',
  failed: 'bg-red-400',
  needs_review: 'bg-orange-400',
  published: 'bg-green-400',
  draft: 'bg-gray-400',
  provisioning: 'bg-blue-400 animate-pulse',
  active: 'bg-green-400',
  suspended: 'bg-red-400',
};

const statusBadgeStyle: Record<string, string> = {
  pending: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
  generating: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  generated: 'bg-green-500/15 text-green-400 border-green-500/30',
  failed: 'bg-red-500/15 text-red-400 border-red-500/30',
  needs_review: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  published: 'bg-green-500/15 text-green-400 border-green-500/30',
  draft: 'bg-gray-500/15 text-[#B0B0B0] border-gray-500/30',
  provisioning: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  active: 'bg-green-500/15 text-green-400 border-green-500/30',
  suspended: 'bg-red-500/15 text-red-400 border-red-500/30',
};

// ─── New Keyword Modal ──────────────────────────────────────────────────────────

function NewKeywordModal({ isOpen, onClose, onSubmitted }: { isOpen: boolean; onClose: () => void; onSubmitted: () => void }) {
  const [bulkMode, setBulkMode] = useState(false);
  const [formData, setFormData] = useState({
    primaryKeyword: '',
    secondaryKeywords: '',
    outline: '',
    questions: '',
    instructions: '',
  });
  const [bulkText, setBulkText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setBulkText('');
      setBulkProgress(null);
      setFormData({ primaryKeyword: '', secondaryKeywords: '', outline: '', questions: '', instructions: '' });
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (bulkMode) {
      const keywords = bulkText.split('\n').map((l) => l.trim()).filter(Boolean);
      if (keywords.length === 0) return;
      setSubmitting(true);
      setBulkProgress({ done: 0, total: keywords.length });
      for (let i = 0; i < keywords.length; i++) {
        try {
          await adminApi.post('/admin/blog-queue', {
            primaryKeyword: keywords[i],
            secondaryKeywords: formData.secondaryKeywords,
            instructions: formData.instructions,
          });
        } catch (error) {
          console.error(`Failed to submit: ${keywords[i]}`, error);
        }
        setBulkProgress({ done: i + 1, total: keywords.length });
      }
      setBulkText('');
      setBulkProgress(null);
      setFormData({ primaryKeyword: '', secondaryKeywords: '', outline: '', questions: '', instructions: '' });
      setSubmitting(false);
      onSubmitted();
      onClose();
      return;
    }

    if (!formData.primaryKeyword.trim()) return;
    setSubmitting(true);
    try {
      await adminApi.post('/admin/blog-queue', formData);
      setFormData({ primaryKeyword: '', secondaryKeywords: '', outline: '', questions: '', instructions: '' });
      onSubmitted();
      onClose();
    } catch (error) {
      console.error('Failed to submit keyword:', error);
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = 'w-full bg-[#121212] text-[#F5F5F5] px-4 py-2.5 rounded-lg border border-[#2A2A2A] focus:border-[#0D47A1] focus:outline-none focus:ring-1 focus:ring-[#0D47A1]/30 text-sm transition-colors';
  const bulkKeywordCount = bulkText.split('\n').filter((l) => l.trim()).length;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={bulkMode ? 'Bulk Add Keywords' : 'New Keyword'} size="lg">
      <form onSubmit={handleSubmit} className="space-y-4 p-1">
        {/* Mode toggle */}
        <div className="flex bg-[#1E1E1E] rounded-lg p-0.5 w-fit">
          <button
            type="button"
            onClick={() => setBulkMode(false)}
            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${!bulkMode ? 'bg-[#2A2A2A] text-[#F5F5F5]' : 'text-[#B0B0B0] hover:text-[#F5F5F5]'}`}
          >
            Single
          </button>
          <button
            type="button"
            onClick={() => setBulkMode(true)}
            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${bulkMode ? 'bg-[#2A2A2A] text-[#F5F5F5]' : 'text-[#B0B0B0] hover:text-[#F5F5F5]'}`}
          >
            Bulk
          </button>
        </div>

        {bulkMode ? (
          <>
            <div>
              <label className="block text-sm text-[#B0B0B0] mb-1.5">
                Keywords <span className="text-red-400">*</span>
                {bulkKeywordCount > 0 && (
                  <span className="ml-2 text-[#0D47A1]">({bulkKeywordCount} keyword{bulkKeywordCount !== 1 ? 's' : ''})</span>
                )}
              </label>
              <textarea
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={'twitter automation tools 2025\nbest linkedin outreach software\ncold email tools for b2b\n...'}
                rows={10}
                className={`${inputClass} font-mono resize-y`}
                required
                autoFocus
              />
              <p className="text-xs text-[#808080] mt-1">One primary keyword per line.</p>
            </div>
            <div>
              <label className="block text-sm text-[#B0B0B0] mb-1.5">
                Shared Secondary Keywords <span className="text-xs text-[#808080]">(applied to all)</span>
              </label>
              <input
                type="text"
                value={formData.secondaryKeywords}
                onChange={(e) => setFormData({ ...formData, secondaryKeywords: e.target.value })}
                placeholder="comma-separated, applied to every keyword above"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-sm text-[#B0B0B0] mb-1.5">
                Shared Instructions <span className="text-xs text-[#808080]">(applied to all)</span>
              </label>
              <textarea
                value={formData.instructions}
                onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
                placeholder="Optional: instructions applied to every post"
                rows={2}
                className={inputClass}
              />
            </div>
          </>
        ) : (
          <>
            <div>
              <label className="block text-sm text-[#B0B0B0] mb-1.5">Primary Keyword <span className="text-red-400">*</span></label>
              <input
                type="text"
                value={formData.primaryKeyword}
                onChange={(e) => setFormData({ ...formData, primaryKeyword: e.target.value })}
                placeholder="e.g. twitter automation tools 2025"
                className={inputClass}
                required
                autoFocus
              />
            </div>
            <div>
              <label className="block text-sm text-[#B0B0B0] mb-1.5">Secondary Keywords</label>
              <input
                type="text"
                value={formData.secondaryKeywords}
                onChange={(e) => setFormData({ ...formData, secondaryKeywords: e.target.value })}
                placeholder="comma-separated: x automation, twitter dm tool, cold outreach"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-sm text-[#B0B0B0] mb-1.5">Outline / Headings</label>
              <textarea
                value={formData.outline}
                onChange={(e) => setFormData({ ...formData, outline: e.target.value })}
                placeholder={'H2: What is Twitter Automation\nH3: Key Features to Look For\nH2: Top 5 Tools Compared'}
                rows={3}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className="block text-sm text-[#B0B0B0] mb-1.5">Questions to Answer</label>
              <textarea
                value={formData.questions}
                onChange={(e) => setFormData({ ...formData, questions: e.target.value })}
                placeholder={'What are the best twitter automation tools?\nIs twitter automation legal?'}
                rows={2}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className="block text-sm text-[#B0B0B0] mb-1.5">Free-form Instructions</label>
              <textarea
                value={formData.instructions}
                onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
                placeholder="Focus on comparing GramFunnels vs Drippi. Include pricing comparison table."
                rows={2}
                className={inputClass}
              />
            </div>
          </>
        )}

        {/* Bulk progress bar */}
        {bulkProgress && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-[#B0B0B0]">
              <span>Submitting keywords...</span>
              <span>{bulkProgress.done} / {bulkProgress.total}</span>
            </div>
            <div className="h-1.5 bg-[#2A2A2A] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0D47A1] rounded-full transition-all duration-300"
                style={{ width: `${(bulkProgress.done / bulkProgress.total) * 100}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-[#B0B0B0] hover:text-[#F5F5F5] transition-colors">
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || (bulkMode ? bulkKeywordCount === 0 : !formData.primaryKeyword.trim())}
            className="px-5 py-2 text-sm font-medium bg-[#0D47A1] text-[#F5F5F5] rounded-lg hover:bg-[#1976D2] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {submitting
              ? (bulkMode ? `Adding ${bulkProgress?.done ?? 0}/${bulkProgress?.total ?? 0}...` : 'Submitting...')
              : (bulkMode ? `Submit ${bulkKeywordCount > 0 ? bulkKeywordCount : ''} Keyword${bulkKeywordCount !== 1 ? 's' : ''}` : 'Submit & Generate')
            }
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ─── Queue Detail Pane ──────────────────────────────────────────────────────────

function QueueDetail({ item, onDelete, onRefresh }: { item: any; onDelete: (id: string) => void; onRefresh: () => void }) {
  const [running, setRunning] = useState(false);

  const handleRunNow = async () => {
    setRunning(true);
    try {
      await adminApi.post(`/admin/blog-queue/${item.id}/run`);
      onRefresh();
    } catch (error) {
      console.error('Failed to trigger generation:', error);
      alert('Failed to trigger generation. Please try again.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Header */}
        <div>
          <div className="flex items-center gap-3 mb-2">
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${statusDotColor[item.status] || 'bg-gray-400'}`} />
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${statusBadgeStyle[item.status] || 'bg-gray-500/15 text-[#B0B0B0] border-gray-500/30'}`}>
              {item.status}
            </span>
          </div>
          <h2 className="text-xl font-semibold text-[#F5F5F5] mt-3">{item.primary_keyword}</h2>
        </div>

        {/* Fields */}
        <div className="space-y-4">
          {item.secondary_keywords?.length > 0 && (
            <Field label="Secondary Keywords">
              <div className="flex flex-wrap gap-1.5">
                {(Array.isArray(item.secondary_keywords) ? item.secondary_keywords : [item.secondary_keywords]).map((kw: string, i: number) => (
                  <span key={i} className="px-2 py-0.5 bg-[#0D47A1]/10 text-[#0D47A1] rounded text-xs">{kw}</span>
                ))}
              </div>
            </Field>
          )}
          {item.outline && <Field label="Outline"><pre className="text-sm text-[#B0B0B0] whitespace-pre-wrap font-mono bg-[#121212] p-3 rounded-lg">{item.outline}</pre></Field>}
          {item.questions && <Field label="Questions"><pre className="text-sm text-[#B0B0B0] whitespace-pre-wrap font-mono bg-[#121212] p-3 rounded-lg">{item.questions}</pre></Field>}
          {item.instructions && <Field label="Instructions"><p className="text-sm text-[#B0B0B0]">{item.instructions}</p></Field>}
          {item.blog_post?.title && <Field label="Generated Post"><p className="text-sm text-green-400">{item.blog_post.title}</p></Field>}
          {item.generation_cost?.totalCost && (
            <div className="p-3 bg-green-500/10 border border-green-500/30 rounded-lg">
              <p className="text-sm text-green-400 font-medium mb-2">
                Generation Cost: ${item.generation_cost.totalCost < 0.01 ? item.generation_cost.totalCost.toFixed(4) : item.generation_cost.totalCost.toFixed(2)}
              </p>
              {item.generation_cost.costBreakdown && (
                <div className="space-y-1 text-xs text-green-300/80 font-mono">
                  {item.generation_cost.costBreakdown.map((step: any, idx: number) => (
                    <div key={idx} className="flex justify-between">
                      <span>{step.step.replace(/_/g, ' ')}:</span>
                      <span>${step.cost < 0.01 ? step.cost.toFixed(4) : step.cost.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {item.error_message && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
              <p className="text-sm text-red-400 font-medium mb-1">Error</p>
              <p className="text-xs text-red-300">{item.error_message}</p>
            </div>
          )}
        </div>

        {/* Timestamps */}
        <div className="text-xs text-[#808080] space-y-1 pt-4 border-t border-[#2A2A2A]/50">
          <p>Created: {new Date(item.created_at).toLocaleString()}</p>
          {item.updated_at && <p>Updated: {new Date(item.updated_at).toLocaleString()}</p>}
        </div>
      </div>

      {/* Action Bar */}
      {(item.status === 'pending' || item.status === 'failed') && (
        <div className="shrink-0 p-4 border-t border-[#2A2A2A] flex items-center gap-3">
          <button
            onClick={handleRunNow}
            disabled={running}
            className="px-4 py-2 text-sm font-medium bg-[#0D47A1] text-white rounded-lg hover:bg-[#1565C0] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {running ? 'Running...' : 'Run Now'}
          </button>
          <button
            onClick={() => onDelete(item.id)}
            className="px-4 py-2 text-sm font-medium bg-red-500/10 text-red-400 border border-red-500/30 rounded-lg hover:bg-red-500/20 transition-colors"
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Review Detail Pane ─────────────────────────────────────────────────────────

function ReviewDetail({ post, onAction, readOnly }: { post: any; onAction: (action: string, data?: any) => Promise<void>; readOnly?: boolean }) {
  const [editMode, setEditMode] = useState(false);
  const [sourceView, setSourceView] = useState(false);
  const [editData, setEditData] = useState({
    title: '',
    metaTitle: '',
    metaDescription: '',
    excerpt: '',
    bodyHtml: '',
  });
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);

  useEffect(() => {
    setEditMode(false);
    setSourceView(false);
    setUploadedImageUrl(null);
  }, [post?.id]);

  const openEdit = () => {
    setEditData({
      title: post.title || '',
      metaTitle: post.meta_title || '',
      metaDescription: post.meta_description || '',
      excerpt: post.excerpt || '',
      bodyHtml: post.body_html || '',
    });
    setEditMode(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onAction('save', editData);
      setEditMode(false);
    } finally {
      setSaving(false);
    }
  };

  const doAction = async (action: string) => {
    setActionLoading(action);
    try {
      await onAction(action);
    } finally {
      setActionLoading(null);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('Image must be smaller than 5MB');
      return;
    }

    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('image', file);

      const response = await adminApi.post(`/admin/blog-review/${post.id}/upload-image`, formData);

      setUploadedImageUrl(response.imageUrl);
      await onAction('refresh');
    } catch (error) {
      console.error('Failed to upload image:', error);
      alert('Failed to upload image. Please try again.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  let factCheckInfo: any = null;
  try {
    factCheckInfo = post.validation_notes ? JSON.parse(post.validation_notes) : null;
  } catch { /* ignore */ }

  const inputClass = 'w-full bg-[#121212] text-[#F5F5F5] px-4 py-2.5 rounded-lg border border-[#2A2A2A] focus:border-[#0D47A1] focus:outline-none focus:ring-1 focus:ring-[#0D47A1]/30 text-sm transition-colors';

  // ── Edit Mode ──
  if (editMode) {
    return (
      <div className="h-full flex flex-col">
        <div className="shrink-0 p-4 border-b border-[#2A2A2A] flex items-center justify-between">
          <button onClick={() => setEditMode(false)} className="text-sm text-[#B0B0B0] hover:text-[#F5F5F5] transition-colors">
            Back to Preview
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSourceView(!sourceView)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${sourceView ? 'bg-[#0D47A1] text-[#F5F5F5]' : 'bg-[#2A2A2A] text-[#B0B0B0] hover:text-[#F5F5F5]'}`}
            >
              {sourceView ? 'Source' : 'Visual'}
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-1.5 text-sm font-medium bg-[#0D47A1] text-[#F5F5F5] rounded-lg hover:bg-[#1976D2] disabled:opacity-50 transition-colors"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div>
            <label className="block text-sm text-[#B0B0B0] mb-1.5">Title</label>
            <input type="text" value={editData.title} onChange={(e) => setEditData({ ...editData, title: e.target.value })} className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-[#B0B0B0] mb-1.5">Meta Title</label>
              <input type="text" value={editData.metaTitle} onChange={(e) => setEditData({ ...editData, metaTitle: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className="block text-sm text-[#B0B0B0] mb-1.5">Excerpt</label>
              <input type="text" value={editData.excerpt} onChange={(e) => setEditData({ ...editData, excerpt: e.target.value })} className={inputClass} />
            </div>
          </div>
          <div>
            <label className="block text-sm text-[#B0B0B0] mb-1.5">Meta Description</label>
            <input type="text" value={editData.metaDescription} onChange={(e) => setEditData({ ...editData, metaDescription: e.target.value })} className={inputClass} />
            <p className="text-xs text-[#808080] mt-1">{editData.metaDescription.length}/160</p>
          </div>
          <div>
            <label className="block text-sm text-[#B0B0B0] mb-1.5">Featured Image</label>
            <div className="space-y-3">
              {(uploadedImageUrl || post.featured_image) && (
                <div className="flex gap-3 items-start">
                  <img
                    src={uploadedImageUrl || post.featured_image}
                    alt="Featured"
                    className="w-48 h-auto rounded border border-[#2A2A2A]"
                  />
                  <div className="flex-1 text-xs text-[#808080] space-y-1">
                    {post.featured_image_width && post.featured_image_height && (
                      <p>Size: {post.featured_image_width}x{post.featured_image_height}</p>
                    )}
                    <p className="font-mono break-all">{uploadedImageUrl || post.featured_image}</p>
                    {uploadedImageUrl && (
                      <p className="text-green-400 font-medium">✓ New image uploaded</p>
                    )}
                  </div>
                </div>
              )}
              <div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  disabled={uploadingImage}
                  className="hidden"
                  id="image-upload"
                />
                <label
                  htmlFor="image-upload"
                  className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                    uploadingImage
                      ? 'bg-[#2A2A2A] text-[#808080] border-[#2A2A2A] cursor-not-allowed'
                      : 'bg-[#0D47A1]/10 text-[#0D47A1] border-[#0D47A1]/30 hover:bg-[#0D47A1]/20'
                  }`}
                >
                  {uploadingImage ? (
                    <>
                      <LoadingSpinner size="sm" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      {post.featured_image ? 'Replace Image' : 'Upload Image'}
                    </>
                  )}
                </label>
                <p className="text-xs text-[#808080] mt-1.5">Max 5MB. JPG, PNG, WebP, or GIF.</p>
              </div>
            </div>
          </div>
          <div>
            <label className="block text-sm text-[#B0B0B0] mb-1.5">Body Content</label>
            {sourceView ? (
              <textarea
                value={editData.bodyHtml}
                onChange={(e) => setEditData({ ...editData, bodyHtml: e.target.value })}
                className={`${inputClass} h-[500px] font-mono text-green-300 resize-y`}
                spellCheck={false}
              />
            ) : (
              <RichEditor
                content={editData.bodyHtml}
                onChange={(html) => setEditData({ ...editData, bodyHtml: html })}
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── Preview Mode ──
  return (
    <div className="h-full flex flex-col">
      {/* Meta Bar */}
      <div className="shrink-0 p-5 border-b border-[#2A2A2A] space-y-3">
        <h2 className="text-lg font-semibold text-[#F5F5F5] leading-tight">{post.title}</h2>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#B0B0B0]">
          {post.slug && <span className="font-mono">/blog/{post.slug}</span>}
          {post.word_count && <span>{post.word_count} words</span>}
          {post.reading_time_minutes && <span>{post.reading_time_minutes} min read</span>}
          {post.generation_source && <span>src: {post.generation_source}</span>}
          {post.status && (
            <span className={`px-2 py-0.5 rounded-full font-medium border ${statusBadgeStyle[post.status] || 'bg-gray-500/15 text-[#B0B0B0] border-gray-500/30'}`}>
              {post.status}
            </span>
          )}
        </div>
        {post.target_keywords?.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {post.target_keywords.map((kw: string, i: number) => (
              <span key={i} className="px-2 py-0.5 bg-[#0D47A1]/10 text-[#0D47A1] rounded text-xs">{kw}</span>
            ))}
          </div>
        )}
        {factCheckInfo && factCheckInfo.totalErrors > 0 && (
          <div className="p-2.5 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
            <p className="text-yellow-400 text-xs font-medium mb-1">Fact-Check Issues ({factCheckInfo.totalErrors})</p>
            {factCheckInfo.errors?.map((err: any, i: number) => (
              <p key={i} className="text-yellow-300 text-xs">[{err.severity}] {err.category}: {err.issue}</p>
            ))}
          </div>
        )}
      </div>

      {/* Body Preview */}
      <div className="flex-1 overflow-y-auto p-6">
        {post.featured_image && (
          <div className="mb-6">
            <img
              src={post.featured_image}
              alt={post.title}
              className="w-full h-auto rounded-lg border border-[#2A2A2A]"
            />
            <p className="text-xs text-[#808080] mt-2">
              Featured Image ({post.featured_image_width}x{post.featured_image_height})
            </p>
          </div>
        )}
        <div
          className="blog-preview"
          dangerouslySetInnerHTML={{ __html: post.body_html || '<p class="text-[#808080]">No content</p>' }}
        />
      </div>

      {/* Action Bar */}
      {!readOnly && (
        <div className="shrink-0 p-4 border-t border-[#2A2A2A] flex items-center justify-between">
          <div className="flex gap-2">
            <ActionBtn label="Edit" onClick={openEdit} style="default" />
            <ActionBtn label="Regenerate" onClick={() => doAction('regenerate')} loading={actionLoading === 'regenerate'} style="default" />
          </div>
          <div className="flex gap-2">
            <ActionBtn label="Reject" onClick={() => doAction('reject')} loading={actionLoading === 'reject'} style="danger" />
            <ActionBtn label="Approve & Publish" onClick={() => doAction('approve')} loading={actionLoading === 'approve'} style="primary" />
          </div>
        </div>
      )}

      {/* Published: link to live */}
      {readOnly && post.slug && (
        <div className="shrink-0 p-4 border-t border-[#2A2A2A]">
          <a
            href={`/blog/${post.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-[#0D47A1] hover:underline"
          >
            View live post &rarr;
          </a>
        </div>
      )}
    </div>
  );
}

// ─── SDR Detail Pane ─────────────────────────────────────────────────────────

const SDR_STATUSES = ['pending', 'provisioning', 'active', 'suspended'] as const;

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button
      onClick={handleCopy}
      className="px-2 py-1 text-[10px] font-medium rounded bg-[#2A2A2A] text-[#B0B0B0] hover:text-[#F5F5F5] hover:bg-[#3A3A3A] transition-colors shrink-0"
    >
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

function SdrDetail({ account, onRefresh }: { account: any; onRefresh: () => void }) {
  const [showDetails, setShowDetails] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);
  const [editingLogin, setEditingLogin] = useState(false);
  const [loginForm, setLoginForm] = useState({
    login_email: account.login_email || '',
    login_password: account.login_password || '',
    email_password: account.email_password || '',
    profile_link: account.profile_link || '',
  });
  const [notesForm, setNotesForm] = useState(account.notes || '');
  const [editingNotes, setEditingNotes] = useState(false);

  useEffect(() => {
    setShowDetails(false);
    setShowPassword(false);
    setEditingLogin(false);
    setEditingNotes(false);
    setLoginForm({
      login_email: account.login_email || '',
      login_password: account.login_password || '',
      email_password: account.email_password || '',
      profile_link: account.profile_link || '',
    });
    setNotesForm(account.notes || '');
  }, [account.id]);

  const handleStatusChange = async (newStatus: string) => {
    setStatusSaving(true);
    try {
      await adminApi.patch(`/admin/sdr-accounts/${account.id}`, { status: newStatus });
      onRefresh();
    } catch (err) {
      console.error('Failed to update status:', err);
    } finally {
      setStatusSaving(false);
    }
  };

  const handleSaveLogin = async () => {
    setSaving(true);
    try {
      await adminApi.patch(`/admin/sdr-accounts/${account.id}`, {
        login_email: loginForm.login_email,
        login_password: loginForm.login_password,
        email_password: loginForm.email_password,
        profile_link: loginForm.profile_link,
      });
      setEditingLogin(false);
      onRefresh();
    } catch (err) {
      console.error('Failed to save credentials:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotes = async () => {
    setSaving(true);
    try {
      await adminApi.patch(`/admin/sdr-accounts/${account.id}`, { notes: notesForm });
      setEditingNotes(false);
      onRefresh();
    } catch (err) {
      console.error('Failed to save notes:', err);
    } finally {
      setSaving(false);
    }
  };

  const profile = account.user_profile;
  const otherAccounts = (account.all_user_accounts || []).filter((a: any) => a.id !== account.id);

  const inputClass = 'w-full bg-[#121212] text-[#F5F5F5] px-3 py-2 rounded-lg border border-[#2A2A2A] focus:border-[#0D47A1] focus:outline-none text-sm transition-colors font-mono';

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 overflow-y-auto">
        {/* User Info Bar */}
        <div className="p-5 border-b border-[#2A2A2A] space-y-1">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-[#F5F5F5]">{profile?.full_name || 'Unknown User'}</p>
              <p className="text-xs text-[#808080] font-mono">{profile?.email || account.user_id}</p>
            </div>
            <div className="text-right">
              {profile?.subscription_plan && (
                <span className="px-2 py-0.5 text-xs rounded border bg-[#0D47A1]/10 text-[#0D47A1] border-[#0D47A1]/30">
                  {profile.subscription_plan}
                </span>
              )}
              {account.all_user_accounts?.length > 1 && (
                <p className="text-[10px] text-[#808080] mt-1">{account.all_user_accounts.length} accounts total</p>
              )}
            </div>
          </div>
        </div>

        {/* Account Header */}
        <div className="p-5 border-b border-[#2A2A2A]">
          <div className="flex items-center gap-3 mb-2">
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${statusDotColor[account.status] || 'bg-gray-400'}`} />
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${statusBadgeStyle[account.status] || 'bg-gray-500/15 text-[#B0B0B0] border-gray-500/30'}`}>
              {account.status}
            </span>
            <span className="text-xs text-[#808080] ml-auto">{timeAgo(account.created_at)}</span>
          </div>
          <h2 className="text-lg font-semibold text-[#F5F5F5]">{account.headline || 'No headline set'}</h2>

          {/* Status buttons */}
          <div className="flex flex-wrap gap-1.5 mt-3">
            {SDR_STATUSES.map((s) => (
              <button
                key={s}
                onClick={() => handleStatusChange(s)}
                disabled={statusSaving || account.status === s}
                className={`px-3 py-1 text-xs rounded-lg border transition-colors disabled:cursor-not-allowed ${
                  account.status === s
                    ? `${statusBadgeStyle[s]} font-medium`
                    : 'bg-[#1E1E1E] text-[#808080] border-[#2A2A2A] hover:text-[#F5F5F5] hover:border-[#3A3A3A]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Show Details Toggle */}
        <div className="p-5 border-b border-[#2A2A2A]">
          <button
            onClick={() => setShowDetails(!showDetails)}
            className="flex items-center gap-2 text-sm font-medium text-[#0D47A1] hover:text-[#1976D2] transition-colors"
          >
            <svg
              className={`w-4 h-4 transition-transform ${showDetails ? 'rotate-90' : ''}`}
              fill="none" stroke="currentColor" viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            {showDetails ? 'Hide Details' : 'Show Details'}
          </button>

          {showDetails && (
            <div className="mt-4 space-y-4">
              {/* Login Credentials */}
              <div className="bg-[#121212] border border-[#2A2A2A] rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#808080] uppercase tracking-wider">Login Credentials</p>
                  {!editingLogin && (
                    <button
                      onClick={() => setEditingLogin(true)}
                      className="text-xs text-[#0D47A1] hover:text-[#1976D2] transition-colors"
                    >
                      {account.login_email ? 'Edit' : '+ Set credentials'}
                    </button>
                  )}
                </div>

                {editingLogin ? (
                  <div className="space-y-2">
                    <div>
                      <label className="block text-[10px] text-[#808080] mb-1">LinkedIn Email</label>
                      <input
                        type="text"
                        value={loginForm.login_email}
                        onChange={(e) => setLoginForm({ ...loginForm, login_email: e.target.value })}
                        placeholder="email@example.com"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#808080] mb-1">LinkedIn Password</label>
                      <input
                        type="text"
                        value={loginForm.login_password}
                        onChange={(e) => setLoginForm({ ...loginForm, login_password: e.target.value })}
                        placeholder="linkedin password"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#808080] mb-1">Email Password</label>
                      <input
                        type="text"
                        value={loginForm.email_password}
                        onChange={(e) => setLoginForm({ ...loginForm, email_password: e.target.value })}
                        placeholder="email account password"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#808080] mb-1">LinkedIn Profile Link</label>
                      <input
                        type="text"
                        value={loginForm.profile_link}
                        onChange={(e) => setLoginForm({ ...loginForm, profile_link: e.target.value })}
                        placeholder="https://linkedin.com/in/username"
                        className={inputClass}
                      />
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={handleSaveLogin}
                        disabled={saving}
                        className="px-3 py-1.5 text-xs font-medium bg-[#0D47A1] text-white rounded-lg hover:bg-[#1976D2] transition-colors disabled:opacity-50"
                      >
                        {saving ? 'Saving...' : 'Save'}
                      </button>
                      <button
                        onClick={() => {
                          setEditingLogin(false);
                          setLoginForm({
                            login_email: account.login_email || '',
                            login_password: account.login_password || '',
                            email_password: account.email_password || '',
                            profile_link: account.profile_link || '',
                          });
                        }}
                        className="px-3 py-1.5 text-xs text-[#808080] hover:text-[#F5F5F5] transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : account.login_email ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-[#808080] w-24 shrink-0">LinkedIn Email</span>
                      <span className="flex-1 text-xs text-[#F5F5F5] font-mono truncate">{account.login_email}</span>
                      <CopyButton value={account.login_email} />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-[#808080] w-24 shrink-0">LinkedIn Pass</span>
                      <span className="flex-1 text-xs text-[#F5F5F5] font-mono truncate">
                        {showPassword ? account.login_password : '••••••••••••'}
                      </span>
                      <button
                        onClick={() => setShowPassword(!showPassword)}
                        className="px-2 py-1 text-[10px] font-medium rounded bg-[#2A2A2A] text-[#B0B0B0] hover:text-[#F5F5F5] hover:bg-[#3A3A3A] transition-colors shrink-0"
                      >
                        {showPassword ? 'Hide' : 'Show'}
                      </button>
                      {account.login_password && <CopyButton value={account.login_password} />}
                    </div>
                    {account.email_password && (
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-[#808080] w-24 shrink-0">Email Pass</span>
                        <span className="flex-1 text-xs text-[#F5F5F5] font-mono truncate">
                          {showPassword ? account.email_password : '••••••••••••'}
                        </span>
                        <CopyButton value={account.email_password} />
                      </div>
                    )}
                    {account.profile_link && (
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-[#808080] w-24 shrink-0">Profile Link</span>
                        <span className="flex-1 text-xs text-[#0D47A1] font-mono truncate">
                          <a href={account.profile_link} target="_blank" rel="noopener noreferrer" className="hover:underline">
                            {account.profile_link}
                          </a>
                        </span>
                        <CopyButton value={account.profile_link} />
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#808080] italic">No credentials set yet.</p>
                )}
              </div>

              {/* Account Notes / Warnings */}
              <div className="bg-yellow-500/5 border border-yellow-500/20 rounded-xl p-4 space-y-2">
                <p className="text-xs font-semibold text-yellow-400 uppercase tracking-wider">Important Notes for Customer</p>
                <ul className="space-y-1.5 text-xs text-[#B0B0B0]">
                  <li className="flex gap-2">
                    <span className="text-yellow-500 shrink-0">•</span>
                    <span className="text-[#F5F5F5] font-medium">Customize your profile immediately.</span> LinkedIn may not send connection notifications or requests if there's no profile image and other basic details filled out.
                  </li>
                  <li className="flex gap-2">
                    <span className="text-yellow-500 shrink-0">•</span>
                    Log into your account and customize the details. Use a proxy, or submit a customization request and we will do it for you.
                  </li>
                  <li className="flex gap-2">
                    <span className="text-yellow-500 shrink-0">•</span>
                    Account bans are <span className="text-[#F5F5F5] font-medium">not replaceable</span> and will be charged an extra <span className="text-[#F5F5F5] font-medium">$20 USD</span> per account.
                      {/*Risk is low - at your own risk.*/}
                  </li>
                  <li className="flex gap-2">
                    <span className="text-yellow-500 shrink-0">•</span>
                    For paid replacements, email{' '}
                    <span className="text-[#0D47A1] font-mono">team@gramfunnels.com</span>
                    {/*{' '}— do not go through Stripe.*/}
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Profile Details */}
        <div className="p-5 space-y-4">
          {account.avatar_url && (
            <div className="flex items-center gap-3">
              <img src={account.avatar_url} alt="Avatar" className="w-12 h-12 rounded-full border border-[#2A2A2A] object-cover" />
              <p className="text-xs text-[#808080] font-mono truncate">{account.avatar_url}</p>
            </div>
          )}
          {account.about && <Field label="About"><p className="text-sm text-[#B0B0B0]">{account.about}</p></Field>}
          {account.experience && <Field label="Experience"><p className="text-sm text-[#B0B0B0]">{account.experience}</p></Field>}
          {account.first_post && <Field label="First Post"><p className="text-sm text-[#B0B0B0]">{account.first_post}</p></Field>}
          {account.skills && (
            <Field label="Skills">
              <div className="flex flex-wrap gap-1.5">
                {account.skills.split(',').map((s: string, i: number) => (
                  <span key={i} className="px-2 py-0.5 text-xs bg-[#1E1E1E] border border-[#2A2A2A] rounded text-[#B0B0B0]">{s.trim()}</span>
                ))}
              </div>
            </Field>
          )}

          {/* Admin Notes */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-xs text-[#808080] uppercase tracking-wider">Admin Notes</p>
              {!editingNotes && (
                <button onClick={() => setEditingNotes(true)} className="text-xs text-[#0D47A1] hover:text-[#1976D2] transition-colors">
                  {account.notes ? 'Edit' : '+ Add'}
                </button>
              )}
            </div>
            {editingNotes ? (
              <div className="space-y-2">
                <textarea
                  value={notesForm}
                  onChange={(e) => setNotesForm(e.target.value)}
                  rows={3}
                  placeholder="Internal notes about this account..."
                  className="w-full bg-[#121212] text-[#F5F5F5] px-3 py-2 rounded-lg border border-[#2A2A2A] focus:border-[#0D47A1] focus:outline-none text-sm transition-colors resize-none"
                />
                <div className="flex gap-2">
                  <button onClick={handleSaveNotes} disabled={saving} className="px-3 py-1.5 text-xs font-medium bg-[#0D47A1] text-white rounded-lg hover:bg-[#1976D2] disabled:opacity-50 transition-colors">
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                  <button onClick={() => { setEditingNotes(false); setNotesForm(account.notes || ''); }} className="px-3 py-1.5 text-xs text-[#808080] hover:text-[#F5F5F5] transition-colors">
                    Cancel
                  </button>
                </div>
              </div>
            ) : account.notes ? (
              <p className="text-sm text-[#B0B0B0]">{account.notes}</p>
            ) : (
              <p className="text-xs text-[#808080] italic">No admin notes.</p>
            )}
          </div>

          {/* Other accounts from this user */}
          {otherAccounts.length > 0 && (
            <div>
              <p className="text-xs text-[#808080] uppercase tracking-wider mb-2">Other Accounts ({otherAccounts.length})</p>
              <div className="space-y-1.5">
                {otherAccounts.map((a: any) => (
                  <div key={a.id} className="flex items-center gap-2 px-3 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${statusDotColor[a.status] || 'bg-gray-400'}`} />
                    <span className="text-xs text-[#F5F5F5] flex-1 truncate">{a.headline || 'No headline'}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${statusBadgeStyle[a.status] || 'bg-gray-500/15 text-[#B0B0B0] border-gray-500/30'}`}>
                      {a.status}
                    </span>
                    <span className="text-[10px] text-[#808080]">{timeAgo(a.created_at)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Timestamps */}
          <div className="text-xs text-[#808080] space-y-1 pt-4 border-t border-[#2A2A2A]/50">
            <p>Created: {new Date(account.created_at).toLocaleString()}</p>
            {account.activated_at && <p>Activated: {new Date(account.activated_at).toLocaleString()}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Small helpers ──────────────────────────────────────────────────────────────

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-[#808080] uppercase tracking-wider mb-1.5">{label}</p>
      {children}
    </div>
  );
}

function ActionBtn({ label, onClick, loading, style }: { label: string; onClick: () => void; loading?: boolean; style: 'primary' | 'danger' | 'default' }) {
  const base = 'px-4 py-2 text-sm font-medium rounded-lg transition-colors disabled:opacity-50';
  const variants = {
    primary: 'bg-[#0D47A1] text-[#F5F5F5] hover:bg-[#1976D2]',
    danger: 'bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20',
    default: 'bg-[#2A2A2A] text-[#B0B0B0] hover:text-[#F5F5F5] hover:bg-[#3A3A3A]',
  };
  return (
    <button onClick={onClick} disabled={loading} className={`${base} ${variants[style]}`}>
      {loading ? 'Working...' : label}
    </button>
  );
}

// ─── Main Page ──────────────────────────────────────────────────────────────────

export default function SuperAdmin() {
  const [activeSection, setActiveSection] = useState<Section>('blog');

  // ── Blog state ──
  const [activeView, setActiveView] = useState<ViewMode>('queue');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<any>(null);
  const [showNewKeyword, setShowNewKeyword] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReviewIds, setSelectedReviewIds] = useState<Set<string>>(new Set());
  const [bulkApproving, setBulkApproving] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── SDR state ──
  const [sdrAccounts, setSdrAccounts] = useState<any[]>([]);
  const [sdrLoading, setSdrLoading] = useState(false);
  const [selectedSdrId, setSelectedSdrId] = useState<string | null>(null);
  const [selectedSdrDetail, setSelectedSdrDetail] = useState<any>(null);
  const [sdrSearchQuery, setSdrSearchQuery] = useState('');

  // ── Blog: Data Fetching ──

  const fetchItems = useCallback(async (view?: ViewMode) => {
    const v = view ?? activeView;
    try {
      let data: any[];
      if (v === 'queue') {
        data = await adminApi.get('/admin/blog-queue');
      } else if (v === 'review') {
        data = await adminApi.get('/admin/blog-review');
      } else {
        data = await adminApi.get('/admin/blog-queue?status=generated');
      }
      setItems(data);
    } catch (error) {
      console.error('Failed to fetch items:', error);
    } finally {
      setLoading(false);
    }
  }, [activeView]);

  useEffect(() => {
    if (activeSection !== 'blog') return;
    setLoading(true);
    setSelectedId(null);
    setSelectedDetail(null);
    setSearchQuery('');
    setSelectedReviewIds(new Set());
    fetchItems(activeView);

    if (intervalRef.current) clearInterval(intervalRef.current);
    const pollMs = activeView === 'queue' ? 10000 : 15000;
    intervalRef.current = setInterval(() => fetchItems(activeView), pollMs);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [activeView, activeSection]);

  // ── SDR: Data Fetching ──

  const fetchSdrAccounts = useCallback(async () => {
    setSdrLoading(true);
    try {
      const data = await adminApi.get('/admin/sdr-accounts');
      setSdrAccounts(data);
    } catch (error) {
      console.error('Failed to fetch SDR accounts:', error);
    } finally {
      setSdrLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeSection !== 'sdr') return;
    setSelectedSdrId(null);
    setSelectedSdrDetail(null);
    setSdrSearchQuery('');
    fetchSdrAccounts();
  }, [activeSection]);

  // ── Blog: Selection ──

  const handleSelect = async (id: string) => {
    setSelectedId(id);
    if (activeView === 'queue') {
      const item = items.find((i) => i.id === id);
      setSelectedDetail(item || null);
    } else if (activeView === 'review') {
      try {
        const data = await adminApi.get(`/admin/blog-review/${id}`);
        setSelectedDetail(data);
      } catch (error) {
        console.error('Failed to fetch post detail:', error);
      }
    } else {
      const item = items.find((i) => i.id === id);
      if (item?.blog_post_id) {
        try {
          const data = await adminApi.get(`/admin/blog-review/${item.blog_post_id}`);
          setSelectedDetail(data);
        } catch (error) {
          console.error('Failed to fetch published post detail:', error);
          setSelectedDetail(null);
        }
      } else {
        setSelectedDetail(null);
      }
    }
  };

  // ── SDR: Selection ──

  const handleSdrSelect = async (id: string) => {
    setSelectedSdrId(id);
    try {
      const data = await adminApi.get(`/admin/sdr-accounts/${id}`);
      setSelectedSdrDetail(data);
    } catch (error) {
      console.error('Failed to fetch SDR account detail:', error);
    }
  };

  // ── Blog: Actions ──

  const toggleReviewSelect = (id: string) => {
    setSelectedReviewIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkApprove = async () => {
    if (selectedReviewIds.size === 0 || bulkApproving) return;
    setBulkApproving(true);
    try {
      await Promise.all([...selectedReviewIds].map((id) => adminApi.post(`/admin/blog-review/${id}/approve`)));
      setSelectedReviewIds(new Set());
      setSelectedId(null);
      setSelectedDetail(null);
      fetchItems();
    } catch (error) {
      console.error('Bulk approve failed:', error);
    } finally {
      setBulkApproving(false);
    }
  };

  const handleDeleteQueueItem = async (id: string) => {
    try {
      await adminApi.delete(`/admin/blog-queue/${id}`);
      setSelectedId(null);
      setSelectedDetail(null);
      fetchItems();
    } catch (error) {
      console.error('Failed to delete:', error);
    }
  };

  const handleReviewAction = async (action: string, data?: any) => {
    if (!selectedDetail?.id) return;
    const id = selectedDetail.id;
    try {
      if (action === 'save') {
        const result = await adminApi.put(`/admin/blog-review/${id}`, data);
        setSelectedDetail(result.post);
        return;
      }
      if (action === 'refresh') {
        const updated = await adminApi.get(`/admin/blog-review/${id}`);
        setSelectedDetail(updated);
        return;
      }
      if (action === 'approve') {
        await adminApi.post(`/admin/blog-review/${id}/approve`);
      } else if (action === 'reject') {
        await adminApi.post(`/admin/blog-review/${id}/reject`);
      } else if (action === 'regenerate') {
        await adminApi.post(`/admin/blog-review/${id}/regenerate`);
      }
      setSelectedId(null);
      setSelectedDetail(null);
      fetchItems();
    } catch (error) {
      console.error(`Failed to ${action}:`, error);
    }
  };

  // ── Blog: Filtering ──

  const filteredItems = items.filter((item) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    const title = (activeView === 'queue' ? item.primary_keyword : item.title) || '';
    const desc = (activeView === 'queue'
      ? (item.secondary_keywords?.join?.(', ') || '')
      : (item.excerpt || item.meta_description || ''));
    return title.toLowerCase().includes(q) || desc.toLowerCase().includes(q);
  });

  // ── SDR: Filtering ──

  const filteredSdrAccounts = sdrAccounts.filter((account) => {
    if (!sdrSearchQuery) return true;
    const q = sdrSearchQuery.toLowerCase();
    return (
      (account.user_profile?.email || '').toLowerCase().includes(q) ||
      (account.user_profile?.full_name || '').toLowerCase().includes(q) ||
      (account.headline || '').toLowerCase().includes(q) ||
      (account.status || '').toLowerCase().includes(q)
    );
  });

  // ── SDR: Refresh after update ──

  const handleSdrRefresh = async () => {
    fetchSdrAccounts();
    if (selectedSdrId) {
      try {
        const data = await adminApi.get(`/admin/sdr-accounts/${selectedSdrId}`);
        setSelectedSdrDetail(data);
      } catch { /* ignore */ }
    }
  };

  const viewTabs: { key: ViewMode; label: string; count?: number }[] = [
    { key: 'queue', label: 'Queue', count: activeView === 'queue' ? items.length : undefined },
    { key: 'review', label: 'Review', count: activeView === 'review' ? items.length : undefined },
    { key: 'published', label: 'Published' },
  ];

  // ── Render ──

  return (
    <div className="h-screen flex flex-col bg-[#121212] text-[#F5F5F5] overflow-hidden">
      {/* ── Header ── */}
      <div className="shrink-0 px-6 py-3 border-b border-[#2A2A2A] flex items-center gap-6">
        {/* Section Switcher */}
        <div className="flex bg-[#1E1E1E] rounded-lg p-0.5 shrink-0">
          <button
            onClick={() => setActiveSection('blog')}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
              activeSection === 'blog' ? 'bg-[#0D47A1] text-[#F5F5F5]' : 'text-[#B0B0B0] hover:text-[#F5F5F5]'
            }`}
          >
            Blog Queue
          </button>
          <button
            onClick={() => setActiveSection('sdr')}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
              activeSection === 'sdr' ? 'bg-[#0D47A1] text-[#F5F5F5]' : 'text-[#B0B0B0] hover:text-[#F5F5F5]'
            }`}
          >
            AI SDR
            {sdrAccounts.length > 0 && (
              <span className="ml-1.5 px-1.5 py-0.5 text-xs rounded-full bg-white/10">{sdrAccounts.length}</span>
            )}
          </button>
        </div>

        {/* Section-specific controls */}
        {activeSection === 'blog' ? (
          <>
            <div className="flex bg-[#1E1E1E] rounded-lg p-0.5">
              {viewTabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveView(tab.key)}
                  className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
                    activeView === tab.key ? 'bg-[#2A2A2A] text-[#F5F5F5]' : 'text-[#B0B0B0] hover:text-[#F5F5F5]'
                  }`}
                >
                  {tab.label}
                  {tab.count !== undefined && tab.count > 0 && (
                    <span className="ml-1.5 px-1.5 py-0.5 text-xs rounded-full bg-white/10">{tab.count}</span>
                  )}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3 ml-auto">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                className="bg-[#1E1E1E] text-sm text-[#F5F5F5] px-3 py-1.5 rounded-lg border border-[#2A2A2A] focus:border-[#0D47A1] focus:outline-none w-48 placeholder:text-[#808080]"
              />
              <button
                onClick={() => setShowNewKeyword(true)}
                className="px-4 py-1.5 text-sm font-medium bg-[#0D47A1] text-[#F5F5F5] rounded-lg hover:bg-[#1976D2] transition-colors flex items-center gap-1.5 shrink-0"
              >
                <span className="text-lg leading-none">+</span> New Keyword
              </button>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-3 ml-auto">
            <input
              type="text"
              value={sdrSearchQuery}
              onChange={(e) => setSdrSearchQuery(e.target.value)}
              placeholder="Search by email, name, status..."
              className="bg-[#1E1E1E] text-sm text-[#F5F5F5] px-3 py-1.5 rounded-lg border border-[#2A2A2A] focus:border-[#0D47A1] focus:outline-none w-64 placeholder:text-[#808080]"
            />
          </div>
        )}
      </div>

      {/* ── Content ── */}
      {activeSection === 'blog' ? (
        /* ── Blog Dual Pane ── */
        <div className="flex-1 flex overflow-hidden">
          {/* Left: Item List */}
          <div className="w-[380px] shrink-0 border-r border-[#2A2A2A] flex flex-col overflow-hidden">
            {loading ? (
              <div className="flex-1 flex items-center justify-center">
                <LoadingSpinner size="md" />
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="flex-1 flex items-center justify-center p-6">
                <p className="text-[#808080] text-sm text-center">
                  {searchQuery ? 'No matching items' : activeView === 'queue' ? 'No items in queue' : activeView === 'review' ? 'No posts to review' : 'No published items'}
                </p>
              </div>
            ) : (
              <>
                {/* Select-all bar (review only) */}
                {activeView === 'review' && (
                  <div className="shrink-0 px-4 py-2 border-b border-[#2A2A2A] flex items-center gap-3 bg-[#1E1E1E]/50">
                    <input
                      type="checkbox"
                      checked={selectedReviewIds.size === filteredItems.length && filteredItems.length > 0}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedReviewIds(new Set(filteredItems.map((i) => i.id)));
                        else setSelectedReviewIds(new Set());
                      }}
                      className="w-3.5 h-3.5 accent-[#0D47A1] cursor-pointer"
                    />
                    <span className="text-xs text-[#808080]">
                      {selectedReviewIds.size > 0
                        ? `${selectedReviewIds.size} of ${filteredItems.length} selected`
                        : `${filteredItems.length} posts`}
                    </span>
                  </div>
                )}
                <div className="flex-1 overflow-y-auto">
                  {filteredItems.map((item) => {
                    const id = item.id;
                    const isSelected = id === selectedId;
                    const isQueue = activeView === 'queue';
                    const title = isQueue ? item.primary_keyword : item.title;
                    const desc = isQueue
                      ? (item.secondary_keywords?.join?.(', ') || item.outline?.slice(0, 60) || '')
                      : (item.excerpt || item.meta_description || '');
                    const status = item.status;
                    const date = item.created_at;
                    const wc = isQueue ? null : item.word_count;
                    const cost = isQueue && item.generation_cost?.totalCost ? item.generation_cost.totalCost : null;

                    if (activeView === 'review') {
                      return (
                        <div
                          key={id}
                          className={`flex items-stretch border-b border-[#2A2A2A]/50 transition-colors ${
                            isSelected
                              ? 'bg-[#0D47A1]/10 border-l-2 border-l-[#0D47A1]'
                              : 'hover:bg-[#1E1E1E] border-l-2 border-l-transparent'
                          }`}
                        >
                          <div
                            className="flex items-start px-3 py-3.5 cursor-pointer"
                            onClick={(e) => { e.stopPropagation(); toggleReviewSelect(id); handleSelect(id); }}
                          >
                            <input
                              type="checkbox"
                              checked={selectedReviewIds.has(id)}
                              onChange={() => { toggleReviewSelect(id); handleSelect(id); }}
                              onClick={(e) => e.stopPropagation()}
                              className="w-3.5 h-3.5 mt-0.5 accent-[#0D47A1] cursor-pointer"
                            />
                          </div>
                          <button
                            onClick={() => handleSelect(id)}
                            className="flex-1 text-left py-3 pr-4 min-w-0"
                          >
                            <div className="flex items-start gap-2.5">
                              <span className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${statusDotColor[status] || 'bg-gray-400'}`} />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-[#F5F5F5] truncate">{title}</p>
                                {desc && <p className="text-xs text-[#808080] truncate mt-0.5">{desc}</p>}
                                <div className="flex items-center gap-2 mt-1.5">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${statusBadgeStyle[status] || 'bg-gray-500/15 text-[#B0B0B0] border-gray-500/30'}`}>
                                    {status}
                                  </span>
                                  {wc && <span className="text-[10px] text-[#808080]">{wc} words</span>}
                                  <span className="text-[10px] text-[#808080] ml-auto">{timeAgo(date)}</span>
                                </div>
                              </div>
                            </div>
                          </button>
                        </div>
                      );
                    }

                    return (
                      <button
                        key={id}
                        onClick={() => handleSelect(id)}
                        className={`w-full text-left px-4 py-3 border-b border-[#2A2A2A]/50 transition-colors ${
                          isSelected
                            ? 'bg-[#0D47A1]/10 border-l-2 border-l-[#0D47A1]'
                            : 'hover:bg-[#1E1E1E] border-l-2 border-l-transparent'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <span className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${statusDotColor[status] || 'bg-gray-400'}`} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-[#F5F5F5] truncate">{title}</p>
                            {desc && <p className="text-xs text-[#808080] truncate mt-0.5">{desc}</p>}
                            <div className="flex items-center gap-2 mt-1.5">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${statusBadgeStyle[status] || 'bg-gray-500/15 text-[#B0B0B0] border-gray-500/30'}`}>
                                {status}
                              </span>
                              {wc && <span className="text-[10px] text-[#808080]">{wc} words</span>}
                              {cost && (
                                <span className="text-[10px] text-green-400 font-mono">
                                  ${cost < 0.01 ? cost.toFixed(4) : cost.toFixed(2)}
                                </span>
                              )}
                              <span className="text-[10px] text-[#808080] ml-auto">{timeAgo(date)}</span>
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {/* Bulk action bar */}
                {activeView === 'review' && selectedReviewIds.size > 0 && (
                  <div className="shrink-0 p-3 border-t border-[#2A2A2A] bg-[#0D47A1]/5 flex items-center gap-3">
                    <span className="text-xs text-[#B0B0B0] flex-1">{selectedReviewIds.size} selected</span>
                    <button
                      onClick={handleBulkApprove}
                      disabled={bulkApproving}
                      className="px-3 py-1.5 text-xs font-medium bg-[#0D47A1] text-white rounded-lg hover:bg-[#1976D2] disabled:opacity-50 transition-colors"
                    >
                      {bulkApproving ? 'Publishing...' : `Approve & Publish (${selectedReviewIds.size})`}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right: Detail */}
          <div className="flex-1 flex flex-col overflow-hidden bg-[#1E1E1E]/30">
            {!selectedDetail ? (
              <div className="flex-1 flex items-center justify-center">
                <p className="text-[#808080] text-sm">Select an item to view details</p>
              </div>
            ) : activeView === 'queue' ? (
              <QueueDetail item={selectedDetail} onDelete={handleDeleteQueueItem} onRefresh={fetchItems} />
            ) : activeView === 'review' ? (
              <ReviewDetail post={selectedDetail} onAction={handleReviewAction} />
            ) : (
              <ReviewDetail post={selectedDetail} onAction={handleReviewAction} readOnly />
            )}
          </div>
        </div>
      ) : (
        /* ── SDR Dual Pane ── */
        <div className="flex-1 flex overflow-hidden">
          {/* Left: SDR Account List */}
          <div className="w-[380px] shrink-0 border-r border-[#2A2A2A] flex flex-col overflow-hidden">
            {sdrLoading ? (
              <div className="flex-1 flex items-center justify-center">
                <LoadingSpinner size="md" />
              </div>
            ) : filteredSdrAccounts.length === 0 ? (
              <div className="flex-1 flex items-center justify-center p-6">
                <p className="text-[#808080] text-sm text-center">
                  {sdrSearchQuery ? 'No matching accounts' : 'No AI SDR accounts yet'}
                </p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto">
                {filteredSdrAccounts.map((account) => {
                  const isSelected = account.id === selectedSdrId;
                  return (
                    <button
                      key={account.id}
                      onClick={() => handleSdrSelect(account.id)}
                      className={`w-full text-left px-4 py-3 border-b border-[#2A2A2A]/50 transition-colors ${
                        isSelected
                          ? 'bg-[#0D47A1]/10 border-l-2 border-l-[#0D47A1]'
                          : 'hover:bg-[#1E1E1E] border-l-2 border-l-transparent'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${statusDotColor[account.status] || 'bg-gray-400'}`} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[#F5F5F5] truncate">
                            {account.user_profile?.email || account.user_id}
                          </p>
                          <p className="text-xs text-[#808080] truncate mt-0.5">
                            {account.headline || 'No headline set'}
                          </p>
                          <div className="flex items-center gap-2 mt-1.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${statusBadgeStyle[account.status] || 'bg-gray-500/15 text-[#B0B0B0] border-gray-500/30'}`}>
                              {account.status}
                            </span>
                            {account.login_email && (
                              <span className="text-[10px] text-green-400">credentials set</span>
                            )}
                            <span className="text-[10px] text-[#808080] ml-auto">{timeAgo(account.created_at)}</span>
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: SDR Detail */}
          <div className="flex-1 flex flex-col overflow-hidden bg-[#1E1E1E]/30">
            {!selectedSdrDetail ? (
              <div className="flex-1 flex items-center justify-center">
                <p className="text-[#808080] text-sm">Select an account to view details</p>
              </div>
            ) : (
              <SdrDetail account={selectedSdrDetail} onRefresh={handleSdrRefresh} />
            )}
          </div>
        </div>
      )}

      {/* New Keyword Modal */}
      <NewKeywordModal
        isOpen={showNewKeyword}
        onClose={() => setShowNewKeyword(false)}
        onSubmitted={() => { if (activeView === 'queue') fetchItems(); }}
      />
    </div>
  );
}
