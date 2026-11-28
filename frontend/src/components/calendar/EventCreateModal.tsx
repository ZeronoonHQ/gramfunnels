// ============================================================================
// Event Create/Edit Modal Component
// ============================================================================

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Calendar, Clock, Tag, AlertCircle, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { useCalendarMutations } from '../../hooks/useCalendarMutations';
import { getEventTypeColor } from '../../utils/calendarColors';
import { useToast } from '../Toast';
import type { PersonalEvent, EventType, CreateEventDTO, UpdateEventDTO } from '../../types/calendar';

interface EventCreateModalProps {
    isOpen: boolean;
    onClose: () => void;
    initialDate?: Date;
    editingEvent?: PersonalEvent | null;
}

const EventCreateModal: React.FC<EventCreateModalProps> = ({
    isOpen,
    onClose,
    initialDate,
    editingEvent
}) => {
    const { createEvent, updateEvent, isCreating, isUpdating } = useCalendarMutations();
    const { showToast, ToastComponent } = useToast();
    const titleInputRef = useRef<HTMLInputElement>(null);

    // Form state
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [eventDate, setEventDate] = useState('');
    const [startTime, setStartTime] = useState('');
    const [endTime, setEndTime] = useState('');
    const [eventType, setEventType] = useState<EventType>('event');
    const [category, setCategory] = useState('');
    const [priority, setPriority] = useState(0);
    const [color, setColor] = useState('#00C853');
    const [location, setLocation] = useState('');
    const [isAllDay, setIsAllDay] = useState(false);
    const [error, setError] = useState('');

    // Initialize form when editing or opening
    useEffect(() => {
        if (isOpen) {
            if (editingEvent) {
                // Editing existing event
                setTitle(editingEvent.title);
                setDescription(editingEvent.description || '');
                setEventDate(editingEvent.eventDate);
                setStartTime(editingEvent.startTime || '');
                setEndTime(editingEvent.endTime || '');
                setEventType(editingEvent.eventType);
                setCategory(editingEvent.category || '');
                setPriority(editingEvent.priority);
                setColor(editingEvent.color);
                setLocation(editingEvent.location || '');
                setIsAllDay(editingEvent.isAllDay);
            } else {
                // Creating new event
                const date = initialDate || new Date();
                setTitle('');
                setDescription('');
                setEventDate(format(date, 'yyyy-MM-dd'));
                setStartTime('');
                setEndTime('');
                setEventType('event');
                setCategory('');
                setPriority(0);
                setColor(getEventTypeColor('event'));
                setLocation('');
                setIsAllDay(false);
            }
            setError('');
        }
    }, [isOpen, editingEvent, initialDate]);

    // Handle keyboard shortcuts and focus management
    useEffect(() => {
        if (!isOpen) return;

        // Auto-focus on title input
        const focusTimer = setTimeout(() => {
            titleInputRef.current?.focus();
        }, 100);

        // Handle ESC key to close modal
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !isCreating && !isUpdating) {
                onClose();
            }
        };

        document.addEventListener('keydown', handleKeyDown);

        return () => {
            clearTimeout(focusTimer);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, onClose, isCreating, isUpdating]);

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

    // Handle event type change
    const handleEventTypeChange = (type: EventType) => {
        setEventType(type);
        setColor(getEventTypeColor(type));
    };

    // Validate form
    const validateForm = (): boolean => {
        if (!title.trim()) {
            setError('Title is required');
            return false;
        }
        if (!eventDate) {
            setError('Date is required');
            return false;
        }
        if (!isAllDay && startTime && endTime && startTime >= endTime) {
            setError('End time must be after start time');
            return false;
        }
        return true;
    };

    // Handle submit
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!validateForm()) return;

        const eventData: CreateEventDTO = {
            title: title.trim(),
            description: description.trim() || undefined,
            event_date: eventDate,
            start_time: !isAllDay && startTime ? startTime + ':00' : undefined,
            end_time: !isAllDay && endTime ? endTime + ':00' : undefined,
            event_type: eventType,
            category: category.trim() || undefined,
            priority,
            color,
            location: location.trim() || undefined,
            is_all_day: isAllDay,
            timezone: 'UTC'
        };

        try {
            if (editingEvent) {
                // Update existing event
                await updateEvent.mutateAsync({
                    id: editingEvent.id,
                    data: eventData as UpdateEventDTO
                });
                showToast('Event updated successfully', 'success');
            } else {
                // Create new event
                await createEvent.mutateAsync(eventData);
                showToast('Event created successfully', 'success');
            }
            onClose();
        } catch (err: any) {
            const errorMessage = err.message || 'Failed to save event';
            setError(errorMessage);
            showToast(errorMessage, 'error');
        }
    };

    const isSubmitting = isCreating || isUpdating;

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
                        <div className="bg-[#121212] w-full max-w-2xl rounded-2xl border border-[#2A2A2A] shadow-2xl overflow-hidden">
                            {/* Header */}
                            <div className="flex items-center justify-between p-6 border-b border-[#2A2A2A]">
                                <h2 className="text-2xl font-bold text-[#F5F5F5]">
                                    {editingEvent ? 'Edit Event' : 'New Event'}
                                </h2>
                                <button
                                    onClick={onClose}
                                    className="p-2 hover:bg-[#1A1A1A] rounded-full text-[#808080] hover:text-[#F5F5F5] transition"
                                >
                                    <X size={24} />
                                </button>
                            </div>

                            {/* Form */}
                            <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[calc(100vh-200px)] overflow-y-auto">
                                {/* Error Message */}
                                {error && (
                                    <div className="flex items-center gap-2 p-4 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400">
                                        <AlertCircle size={18} />
                                        <span className="text-sm">{error}</span>
                                    </div>
                                )}

                                {/* Title */}
                                <div>
                                    <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                        Title <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        ref={titleInputRef}
                                        type="text"
                                        value={title}
                                        onChange={(e) => setTitle(e.target.value)}
                                        placeholder="Event title..."
                                        className="w-full px-4 py-2.5 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#666] focus:outline-none focus:border-[#00C853] transition"
                                        required
                                    />
                                </div>

                                {/* Description */}
                                <div>
                                    <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                        Description
                                    </label>
                                    <textarea
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        placeholder="Add description..."
                                        rows={3}
                                        className="w-full px-4 py-2.5 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#666] focus:outline-none focus:border-[#00C853] transition resize-none"
                                    />
                                </div>

                                {/* Event Type */}
                                <div>
                                    <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                        Type <span className="text-red-500">*</span>
                                    </label>
                                    <div className="flex gap-3">
                                        {(['event', 'task', 'reminder'] as EventType[]).map((type) => (
                                            <button
                                                key={type}
                                                type="button"
                                                onClick={() => handleEventTypeChange(type)}
                                                className={`
                                                    flex-1 px-4 py-2.5 rounded-lg font-medium transition border
                                                    ${eventType === type
                                                        ? 'bg-[#F5F5F5] text-black border-[#F5F5F5]'
                                                        : 'bg-[#1E1E1E] text-[#808080] hover:bg-[#2A2A2A] border-[#2A2A2A]'
                                                    }
                                                `}
                                            >
                                                {type.charAt(0).toUpperCase() + type.slice(1)}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Date and Time */}
                                <div className="grid grid-cols-2 gap-4">
                                    {/* Date */}
                                    <div className="col-span-2">
                                        <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                            Date <span className="text-red-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-[#808080]" size={18} />
                                            <input
                                                type="date"
                                                value={eventDate}
                                                onChange={(e) => setEventDate(e.target.value)}
                                                className="w-full pl-11 pr-4 py-2.5 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] focus:outline-none focus:border-[#00C853] transition"
                                                required
                                            />
                                        </div>
                                    </div>

                                    {/* All Day Toggle */}
                                    <div className="col-span-2">
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={isAllDay}
                                                onChange={(e) => setIsAllDay(e.target.checked)}
                                                className="w-4 h-4 rounded bg-[#1E1E1E] border-[#2A2A2A] text-[#00C853] focus:ring-[#00C853] focus:ring-offset-0"
                                            />
                                            <span className="text-sm text-[#F5F5F5]">All day event</span>
                                        </label>
                                    </div>

                                    {/* Start Time */}
                                    {!isAllDay && (
                                        <div>
                                            <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                                Start Time
                                            </label>
                                            <div className="relative">
                                                <Clock className="absolute left-3 top-1/2 -translate-y-1/2 text-[#808080]" size={18} />
                                                <input
                                                    type="time"
                                                    value={startTime}
                                                    onChange={(e) => setStartTime(e.target.value)}
                                                    className="w-full pl-11 pr-4 py-2.5 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] focus:outline-none focus:border-[#00C853] transition"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {/* End Time */}
                                    {!isAllDay && (
                                        <div>
                                            <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                                End Time
                                            </label>
                                            <div className="relative">
                                                <Clock className="absolute left-3 top-1/2 -translate-y-1/2 text-[#808080]" size={18} />
                                                <input
                                                    type="time"
                                                    value={endTime}
                                                    onChange={(e) => setEndTime(e.target.value)}
                                                    className="w-full pl-11 pr-4 py-2.5 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] focus:outline-none focus:border-[#00C853] transition"
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Category and Priority */}
                                <div className="grid grid-cols-2 gap-4">
                                    {/* Category */}
                                    <div>
                                        <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                            Category
                                        </label>
                                        <div className="relative">
                                            <Tag className="absolute left-3 top-1/2 -translate-y-1/2 text-[#808080]" size={18} />
                                            <input
                                                type="text"
                                                value={category}
                                                onChange={(e) => setCategory(e.target.value)}
                                                placeholder="e.g., Work, Personal"
                                                className="w-full pl-11 pr-4 py-2.5 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#666] focus:outline-none focus:border-[#00C853] transition"
                                            />
                                        </div>
                                    </div>

                                    {/* Priority */}
                                    <div>
                                        <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                            Priority
                                        </label>
                                        <select
                                            value={priority}
                                            onChange={(e) => setPriority(parseInt(e.target.value))}
                                            className="w-full px-4 py-2.5 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] focus:outline-none focus:border-[#00C853] transition"
                                        >
                                            <option value={0}>None</option>
                                            <option value={1}>Low</option>
                                            <option value={2}>Medium-Low</option>
                                            <option value={3}>Medium</option>
                                            <option value={4}>Medium-High</option>
                                            <option value={5}>High</option>
                                        </select>
                                    </div>
                                </div>

                                {/* Location */}
                                <div>
                                    <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                        Location
                                    </label>
                                    <input
                                        type="text"
                                        value={location}
                                        onChange={(e) => setLocation(e.target.value)}
                                        placeholder="Add location..."
                                        className="w-full px-4 py-2.5 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#666] focus:outline-none focus:border-[#00C853] transition"
                                    />
                                </div>

                                {/* Form Actions */}
                                <div className="flex gap-3 pt-4">
                                    <button
                                        type="button"
                                        onClick={onClose}
                                        className="flex-1 px-4 py-2.5 bg-[#1E1E1E] text-[#F5F5F5] rounded-lg font-medium hover:bg-[#2A2A2A] transition border border-[#2A2A2A]"
                                        disabled={isSubmitting}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        className="flex-1 px-4 py-2.5 bg-[#F5F5F5] text-black rounded-lg font-bold hover:bg-white transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                        disabled={isSubmitting}
                                    >
                                        {isSubmitting && <Loader2 size={18} className="animate-spin" />}
                                        {editingEvent ? 'Update Event' : 'Create Event'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </motion.div>
                </>
                )}
            </AnimatePresence>
        </>
    );
};

export default EventCreateModal;
