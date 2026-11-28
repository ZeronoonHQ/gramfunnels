// ============================================================================
// Event Detail View Component (Read-Only)
// ============================================================================

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Clock, Lock, Calendar, ExternalLink, Trash2, Edit, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { getEventColor, getSourceTypeLabel } from '../../utils/calendarColors';
import { useCalendarMutations } from '../../hooks/useCalendarMutations';
import { useToast } from '../Toast';
import type { CalendarEvent, ScheduledActivity, PersonalEvent } from '../../types/calendar';

interface EventDetailViewProps {
    event: CalendarEvent | null;
    isOpen: boolean;
    onClose: () => void;
    onEdit?: (event: PersonalEvent) => void;
}

const EventDetailView: React.FC<EventDetailViewProps> = ({ event, isOpen, onClose, onEdit }) => {
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const { deleteEvent, isDeleting } = useCalendarMutations();
    const { showToast, ToastComponent } = useToast();

    // Handle keyboard shortcuts
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !showDeleteConfirm && !isDeleting) {
                onClose();
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose, showDeleteConfirm, isDeleting]);

    // Prevent body scroll when modal is open
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }

        return () => {
            document.body.style.overflow = '';
        };
    }, [isOpen]);

    if (!event) return null;

    const eventColor = getEventColor(event);

    // Handle delete
    const handleDelete = async () => {
        if (!event.editable) return;

        try {
            await deleteEvent.mutateAsync(event.id);
            showToast('Event deleted successfully', 'success');
            onClose();
        } catch (err: any) {
            showToast(err.message || 'Failed to delete event', 'error');
        }
    };

    // Handle edit
    const handleEdit = () => {
        if (event.editable && onEdit) {
            onEdit(event as PersonalEvent);
            onClose();
        }
    };

    // Format time for display
    const formatEventTime = () => {
        if (!event.startTime) return 'All day';

        try {
            const startTime = event.startTime.split(':');
            const startHour = parseInt(startTime[0]);
            const startMin = startTime[1];
            const startPeriod = startHour >= 12 ? 'pm' : 'am';
            const displayStartHour = startHour > 12 ? startHour - 12 : (startHour === 0 ? 12 : startHour);

            if (event.endTime) {
                const endTime = event.endTime.split(':');
                const endHour = parseInt(endTime[0]);
                const endMin = endTime[1];
                const endPeriod = endHour >= 12 ? 'pm' : 'am';
                const displayEndHour = endHour > 12 ? endHour - 12 : (endHour === 0 ? 12 : endHour);

                return `${displayStartHour}:${startMin} ${startPeriod} - ${displayEndHour}:${endMin} ${endPeriod}`;
            }

            return `${displayStartHour}:${startMin} ${startPeriod}`;
        } catch (err) {
            return 'Time TBD';
        }
    };

    // Format date for display
    const formattedDate = format(new Date(event.eventDate), 'EEEE, MMMM d, yyyy');

    // Get source-specific information for scheduled activities
    const getSourceInfo = () => {
        if (event.editable) return null;

        const scheduledActivity = event as ScheduledActivity;

        return {
            label: getSourceTypeLabel(scheduledActivity.sourceType),
            campaignName: scheduledActivity.metadata.campaignName,
            workflowName: scheduledActivity.metadata.workflowName,
            sequenceName: scheduledActivity.metadata.sequenceName,
            leadUsername: scheduledActivity.metadata.leadUsername,
            currentStep: scheduledActivity.metadata.currentStep
        };
    };

    const sourceInfo = getSourceInfo();

    return (
        <>
            <ToastComponent />
            <AnimatePresence>
                {isOpen && (
                    <>
                        {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[102]"
                    />

                    {/* Modal */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
                        className="fixed inset-0 z-[103] flex items-center justify-center p-4"
                    >
                        <div className="bg-[#121212] w-full max-w-xl rounded-2xl border border-[#2A2A2A] shadow-2xl overflow-hidden">
                            {/* Header with color accent */}
                            <div
                                className="p-6 border-b border-[#2A2A2A] relative overflow-hidden"
                                style={{
                                    background: `linear-gradient(135deg, ${eventColor}15 0%, transparent 100%)`
                                }}
                            >
                                <div
                                    className="absolute left-0 top-0 bottom-0 w-1"
                                    style={{ backgroundColor: eventColor }}
                                />

                                <div className="flex items-start justify-between pl-4">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-2">
                                            <div
                                                className="text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wide"
                                                style={{
                                                    backgroundColor: eventColor + '33',
                                                    color: eventColor
                                                }}
                                            >
                                                {event.type === 'personal' ? event.eventType : event.type.replace('_', ' ')}
                                            </div>
                                            {!event.editable && (
                                                <div className="flex items-center gap-1 text-[#808080] text-xs">
                                                    <Lock size={12} />
                                                    <span>Read-only</span>
                                                </div>
                                            )}
                                        </div>
                                        <h2 className="text-2xl font-bold text-[#F5F5F5] mb-1">
                                            {event.title}
                                        </h2>
                                        {event.description && (
                                            <p className="text-[#B0B0B0] text-sm">
                                                {event.description}
                                            </p>
                                        )}
                                    </div>
                                    <button
                                        onClick={onClose}
                                        className="p-2 hover:bg-[#1A1A1A] rounded-full text-[#808080] hover:text-[#F5F5F5] transition"
                                    >
                                        <X size={20} />
                                    </button>
                                </div>
                            </div>

                            {/* Content */}
                            <div className="p-6 space-y-6">
                                {/* Date and Time */}
                                <div className="space-y-3">
                                    <div className="flex items-start gap-3">
                                        <Calendar size={18} className="text-[#808080] mt-0.5 flex-shrink-0" />
                                        <div>
                                            <div className="text-sm font-medium text-[#F5F5F5]">{formattedDate}</div>
                                        </div>
                                    </div>

                                    <div className="flex items-start gap-3">
                                        <Clock size={18} className="text-[#808080] mt-0.5 flex-shrink-0" />
                                        <div>
                                            <div className="text-sm font-medium text-[#F5F5F5]">{formatEventTime()}</div>
                                        </div>
                                    </div>
                                </div>

                                {/* Source Information (for scheduled activities) */}
                                {sourceInfo && (
                                    <div className="p-4 bg-[#1E1E1E] rounded-xl border border-[#2A2A2A]">
                                        <h3 className="text-sm font-bold text-[#F5F5F5] mb-3 flex items-center gap-2">
                                            <ExternalLink size={16} />
                                            Source Information
                                        </h3>
                                        <div className="space-y-2 text-sm">
                                            <div className="flex items-center justify-between">
                                                <span className="text-[#808080]">Type:</span>
                                                <span className="text-[#F5F5F5] font-medium">{sourceInfo.label}</span>
                                            </div>

                                            {sourceInfo.campaignName && (
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[#808080]">Campaign:</span>
                                                    <span className="text-[#F5F5F5] font-medium">{sourceInfo.campaignName}</span>
                                                </div>
                                            )}

                                            {sourceInfo.workflowName && (
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[#808080]">Workflow:</span>
                                                    <span className="text-[#F5F5F5] font-medium">{sourceInfo.workflowName}</span>
                                                </div>
                                            )}

                                            {sourceInfo.sequenceName && (
                                                <>
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-[#808080]">Sequence:</span>
                                                        <span className="text-[#F5F5F5] font-medium">{sourceInfo.sequenceName}</span>
                                                    </div>
                                                    {sourceInfo.currentStep && (
                                                        <div className="flex items-center justify-between">
                                                            <span className="text-[#808080]">Step:</span>
                                                            <span className="text-[#F5F5F5] font-medium">{sourceInfo.currentStep}</span>
                                                        </div>
                                                    )}
                                                </>
                                            )}

                                            {sourceInfo.leadUsername && (
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[#808080]">Target:</span>
                                                    <span className="text-[#F5F5F5] font-medium">@{sourceInfo.leadUsername}</span>
                                                </div>
                                            )}

                                            <div className="flex items-center justify-between pt-2 border-t border-[#2A2A2A]">
                                                <span className="text-[#808080]">Status:</span>
                                                <span className="text-[#F5F5F5] font-medium capitalize">{event.status}</span>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Personal Event Details */}
                                {event.type === 'personal' && (
                                    <div className="space-y-3">
                                        {event.category && (
                                            <div className="flex items-center justify-between">
                                                <span className="text-sm text-[#808080]">Category:</span>
                                                <span className="text-sm text-[#F5F5F5] font-medium">{event.category}</span>
                                            </div>
                                        )}

                                        {event.priority > 0 && (
                                            <div className="flex items-center justify-between">
                                                <span className="text-sm text-[#808080]">Priority:</span>
                                                <span className="text-sm text-[#F5F5F5] font-medium">
                                                    {['None', 'Low', 'Medium-Low', 'Medium', 'Medium-High', 'High'][event.priority]}
                                                </span>
                                            </div>
                                        )}

                                        {event.location && (
                                            <div className="flex items-center justify-between">
                                                <span className="text-sm text-[#808080]">Location:</span>
                                                <span className="text-sm text-[#F5F5F5] font-medium">{event.location}</span>
                                            </div>
                                        )}

                                        {event.status && (
                                            <div className="flex items-center justify-between">
                                                <span className="text-sm text-[#808080]">Status:</span>
                                                <span className="text-sm text-[#F5F5F5] font-medium capitalize">{event.status.replace('_', ' ')}</span>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Footer */}
                            <div className="p-6 border-t border-[#2A2A2A]">
                                {event.editable ? (
                                    showDeleteConfirm ? (
                                        /* Delete Confirmation */
                                        <div className="space-y-3">
                                            <p className="text-sm text-[#F5F5F5] text-center">
                                                Are you sure you want to delete this event?
                                            </p>
                                            <div className="flex gap-3">
                                                <button
                                                    onClick={() => setShowDeleteConfirm(false)}
                                                    className="flex-1 px-4 py-2.5 bg-[#1E1E1E] text-[#F5F5F5] rounded-lg font-medium hover:bg-[#2A2A2A] transition border border-[#2A2A2A]"
                                                    disabled={isDeleting}
                                                >
                                                    Cancel
                                                </button>
                                                <button
                                                    onClick={handleDelete}
                                                    className="flex-1 px-4 py-2.5 bg-red-500 text-white rounded-lg font-medium hover:bg-red-600 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                                    disabled={isDeleting}
                                                >
                                                    {isDeleting && <Loader2 size={16} className="animate-spin" />}
                                                    Delete Event
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        /* Action Buttons */
                                        <div className="flex gap-3">
                                            <button
                                                onClick={handleEdit}
                                                className="flex-1 px-4 py-2.5 bg-[#00C853] text-black rounded-lg font-bold hover:bg-[#00E676] transition flex items-center justify-center gap-2"
                                            >
                                                <Edit size={18} />
                                                Edit Event
                                            </button>
                                            <button
                                                onClick={() => setShowDeleteConfirm(true)}
                                                className="px-4 py-2.5 bg-red-500/10 text-red-400 rounded-lg font-medium hover:bg-red-500/20 transition border border-red-500/30 flex items-center justify-center gap-2"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        </div>
                                    )
                                ) : (
                                    /* Close Button for Read-only Events */
                                    <button
                                        onClick={onClose}
                                        className="w-full px-4 py-2.5 bg-[#1E1E1E] text-[#F5F5F5] rounded-lg font-medium hover:bg-[#2A2A2A] transition border border-[#2A2A2A]"
                                    >
                                        Close
                                    </button>
                                )}
                            </div>
                        </div>
                    </motion.div>
                </>
                )}
            </AnimatePresence>
        </>
    );
};

export default EventDetailView;
