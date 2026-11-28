import React, { useState } from 'react';
import { X, Archive, Ban, AlertCircle } from 'lucide-react';

interface LeadDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  lead: {
    id: string;
    name: string;
    headline?: string;
  };
  onArchive: (leadId: string, reason?: string) => Promise<void>;
  onBlock: (leadId: string, reason?: string) => Promise<void>;
}

export const LinkedInIntentLeadDeleteModal: React.FC<LeadDeleteModalProps> = ({
  isOpen,
  onClose,
  lead,
  onArchive,
  onBlock
}) => {
  const [selectedAction, setSelectedAction] = useState<'archive' | 'block' | null>(null);
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (!selectedAction) return;

    setIsSubmitting(true);
    try {
      if (selectedAction === 'archive') {
        await onArchive(lead.id, reason || undefined);
      } else {
        await onBlock(lead.id, reason || undefined);
      }
      onClose();
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      setSelectedAction(null);
      setReason('');
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-[#121212] border border-[#2A2A2A] rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-[#2A2A2A]">
          <div>
            <h2 className="text-xl font-bold text-[#F5F5F5] tracking-tight">Remove Lead</h2>
            <p className="text-sm text-[#808080] mt-1">Choose how to handle this lead</p>
          </div>
          <button
            onClick={handleClose}
            disabled={isSubmitting}
            className="p-2 rounded-lg hover:bg-[#2A2A2A] transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5 text-[#808080]" />
          </button>
        </div>

        {/* Lead Info */}
        <div className="px-6 py-4 bg-[#1A1A1A] border-b border-[#2A2A2A]">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-[#0D47A1] flex items-center justify-center">
              <span className="text-lg font-bold text-white">
                {lead.name?.charAt(0).toUpperCase() || 'L'}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#F5F5F5] truncate">{lead.name}</p>
              {lead.headline && (
                <p className="text-xs text-[#808080] truncate">{lead.headline}</p>
              )}
            </div>
          </div>
        </div>

        {/* Options */}
        <div className="p-6 space-y-3">
          {/* Archive Option */}
          <button
            onClick={() => setSelectedAction('archive')}
            disabled={isSubmitting}
            className={`w-full p-4 rounded-xl border-2 transition-all text-left ${
              selectedAction === 'archive'
                ? 'border-[#1976D2] bg-[#1976D2]/10'
                : 'border-[#2A2A2A] bg-[#1A1A1A] hover:border-[#333] hover:bg-[#1E1E1E]'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            <div className="flex items-start gap-3">
              <div className={`p-2 rounded-lg ${
                selectedAction === 'archive' ? 'bg-[#1976D2]' : 'bg-[#2A2A2A]'
              }`}>
                <Archive className={`w-5 h-5 ${
                  selectedAction === 'archive' ? 'text-white' : 'text-[#808080]'
                }`} />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className={`font-bold ${
                    selectedAction === 'archive' ? 'text-[#1976D2]' : 'text-[#F5F5F5]'
                  }`}>
                    Remove Lead
                  </h3>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-[#1976D2]/20 text-[#1976D2] font-medium">
                    Temporary
                  </span>
                </div>
                <p className="text-sm text-[#808080] mt-1">
                  Remove from this campaign. If they engage again later, they'll be captured as a new lead.
                </p>
              </div>
            </div>
          </button>

          {/* Block Option */}
          <button
            onClick={() => setSelectedAction('block')}
            disabled={isSubmitting}
            className={`w-full p-4 rounded-xl border-2 transition-all text-left ${
              selectedAction === 'block'
                ? 'border-[#D32F2F] bg-[#D32F2F]/10'
                : 'border-[#2A2A2A] bg-[#1A1A1A] hover:border-[#333] hover:bg-[#1E1E1E]'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            <div className="flex items-start gap-3">
              <div className={`p-2 rounded-lg ${
                selectedAction === 'block' ? 'bg-[#D32F2F]' : 'bg-[#2A2A2A]'
              }`}>
                <Ban className={`w-5 h-5 ${
                  selectedAction === 'block' ? 'text-white' : 'text-[#808080]'
                }`} />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className={`font-bold ${
                    selectedAction === 'block' ? 'text-[#D32F2F]' : 'text-[#F5F5F5]'
                  }`}>
                    Block Forever
                  </h3>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-[#D32F2F]/20 text-[#D32F2F] font-medium">
                    Permanent
                  </span>
                </div>
                <p className="text-sm text-[#808080] mt-1">
                  Block this LinkedIn profile permanently. They will never appear as a lead again.
                </p>
              </div>
            </div>
          </button>

          {/* Warning for Block */}
          {selectedAction === 'block' && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-[#D32F2F]/10 border border-[#D32F2F]/30">
              <AlertCircle className="w-4 h-4 text-[#D32F2F] flex-shrink-0 mt-0.5" />
              <p className="text-xs text-[#D32F2F] font-medium">
                This action cannot be undone. Even if they engage with your posts again, they won't become a lead.
              </p>
            </div>
          )}

          {/* Reason Input (Optional) */}
          {selectedAction && (
            <div className="pt-2">
              <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                Reason (Optional)
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., Not interested, Spam, Wrong target..."
                disabled={isSubmitting}
                className="w-full px-4 py-2 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#1976D2] disabled:opacity-50"
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 p-6 border-t border-[#2A2A2A]">
          <button
            onClick={handleClose}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-lg border border-[#2A2A2A] text-[#F5F5F5] hover:bg-[#2A2A2A] transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!selectedAction || isSubmitting}
            className={`px-6 py-2 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
              selectedAction === 'archive'
                ? 'bg-[#1976D2] text-white hover:bg-[#1565C0]'
                : selectedAction === 'block'
                ? 'bg-[#D32F2F] text-white hover:bg-[#C62828]'
                : 'bg-[#2A2A2A] text-[#808080]'
            }`}
          >
            {isSubmitting ? 'Processing...' : selectedAction === 'archive' ? 'Remove Lead' : selectedAction === 'block' ? 'Block Forever' : 'Select Option'}
          </button>
        </div>
      </div>
    </div>
  );
};
