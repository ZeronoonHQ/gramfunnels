import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    X,
    ChevronLeft,
    ChevronRight,
    Clock,
    MoreHorizontal,
    Plus,
    Calendar as CalendarIcon,
    Loader2,
    Lock,
    Edit,
    Trash2
} from 'lucide-react';
import {
    format,
    addMonths,
    subMonths,
    startOfMonth,
    endOfMonth,
    startOfWeek,
    endOfWeek,
    eachDayOfInterval,
    isSameMonth,
    isSameDay,
    isToday
} from 'date-fns';
import { useAllCalendarItems } from '../hooks/useCalendarEvents';
import { getEventColor, getEventCardBackground, getEventCardBorder } from '../utils/calendarColors';
import type { CalendarEvent, PersonalEvent } from '../types/calendar';
import EventCreateModal from './calendar/EventCreateModal';
import EventDetailView from './calendar/EventDetailView';
import AgendaView from './calendar/AgendaView';

interface AdvancedCalendarModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const AdvancedCalendarModal: React.FC<AdvancedCalendarModalProps> = ({ isOpen, onClose }) => {
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [editingEvent, setEditingEvent] = useState<PersonalEvent | null>(null);
    const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
    const [viewMode, setViewMode] = useState<'month' | 'agenda'>('month');

    const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
    const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
    const goToToday = () => {
        const today = new Date();
        setCurrentMonth(today);
        setSelectedDate(today);
    };

    // Generate calendar days
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);

    const calendarDays = eachDayOfInterval({
        start: startDate,
        end: endDate,
    });

    const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    // Fetch events for the current month
    const { data: events = [], isLoading, isError } = useAllCalendarItems(startDate, endDate);

    // Get events for a specific day
    const getEventsForDay = (day: Date) => {
        return events.filter(event => {
            const eventDate = new Date(event.eventDate);
            return isSameDay(eventDate, day);
        });
    };

    // Get events for selected date
    const selectedDateEvents = useMemo(() => {
        return getEventsForDay(selectedDate);
    }, [selectedDate, events]);

    // Handle event click
    const handleEventClick = (event: CalendarEvent) => {
        if (event.editable) {
            setEditingEvent(event as PersonalEvent);
            setShowCreateModal(true);
        } else {
            setSelectedEvent(event);
        }
    };

    // Handle new event button
    const handleNewEvent = () => {
        setEditingEvent(null);
        setShowCreateModal(true);
    };

    // Handle keyboard shortcuts
    useEffect(() => {
        if (!isOpen || showCreateModal || selectedEvent) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose, showCreateModal, selectedEvent]);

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

    // Format time for display
    const formatEventTime = (event: CalendarEvent) => {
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

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100]"
                    />

                    {/* Modal Container */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
                        className="fixed inset-0 z-[101] flex items-center justify-center p-4 sm:p-6"
                    >
                        <div className="bg-[#121212] w-full max-w-6xl h-[90vh] rounded-2xl border border-[#2A2A2A] shadow-2xl flex flex-col overflow-hidden">

                            {/* Header */}
                            <div className="flex items-center justify-between p-6 border-b border-[#2A2A2A] bg-[#121212]">
                                <div className="flex items-center gap-6">
                                    <div>
                                        <h2 className="text-2xl font-bold text-[#F5F5F5]">Calendar</h2>
                                        <p className="text-[#808080] text-sm">Manage your schedule and campaigns</p>
                                    </div>

                                    {/* View Mode Toggle */}
                                    <div className="flex items-center bg-[#1A1A1A] rounded-lg p-1 border border-[#2A2A2A]">
                                        <button
                                            onClick={() => setViewMode('month')}
                                            className={`px-4 py-2 rounded-md text-sm font-medium transition ${
                                                viewMode === 'month'
                                                    ? 'bg-[#F5F5F5] text-black'
                                                    : 'text-[#808080] hover:text-[#F5F5F5]'
                                            }`}
                                        >
                                            Month
                                        </button>
                                        <button
                                            onClick={() => setViewMode('agenda')}
                                            className={`px-4 py-2 rounded-md text-sm font-medium transition ${
                                                viewMode === 'agenda'
                                                    ? 'bg-[#F5F5F5] text-black'
                                                    : 'text-[#808080] hover:text-[#F5F5F5]'
                                            }`}
                                        >
                                            Agenda
                                        </button>
                                    </div>

                                    {viewMode === 'month' && (
                                        <>
                                    <div className="flex items-center bg-[#1A1A1A] rounded-lg p-1 border border-[#2A2A2A]">
                                        <button onClick={prevMonth} className="p-1.5 hover:bg-[#2A2A2A] rounded-md text-[#808080] hover:text-[#F5F5F5] transition">
                                            <ChevronLeft size={18} />
                                        </button>
                                        <div className="px-4 font-medium text-[#F5F5F5] min-w-[140px] text-center">
                                            {format(currentMonth, 'MMMM yyyy')}
                                        </div>
                                        <button onClick={nextMonth} className="p-1.5 hover:bg-[#2A2A2A] rounded-md text-[#808080] hover:text-[#F5F5F5] transition">
                                            <ChevronRight size={18} />
                                        </button>
                                    </div>
                                        <button
                                            onClick={goToToday}
                                            className="text-sm font-medium text-[#808080] hover:text-[#F5F5F5] transition px-3 py-1.5 rounded-lg border border-[#2A2A2A] hover:border-[#F5F5F5]"
                                        >
                                            Today
                                        </button>
                                    </>
                                    )}
                                </div>

                                <div className="flex items-center gap-3">
                                    <button
                                        onClick={handleNewEvent}
                                        className="flex items-center gap-2 bg-[#F5F5F5] text-black px-4 py-2 rounded-lg font-bold hover:bg-white transition"
                                    >
                                        <Plus size={18} strokeWidth={3} />
                                        <span>New Event</span>
                                    </button>
                                    <button
                                        onClick={onClose}
                                        className="p-2 hover:bg-[#1A1A1A] rounded-full text-[#808080] hover:text-[#F5F5F5] transition"
                                    >
                                        <X size={24} />
                                    </button>
                                </div>
                            </div>

                            {/* Main Content */}
                            <div className="flex flex-1 overflow-hidden">
                                {viewMode === 'agenda' ? (
                                    /* Agenda View */
                                    <div className="flex-1">
                                        <AgendaView
                                            startDate={startDate}
                                            endDate={endDate}
                                            onEventClick={handleEventClick}
                                        />
                                    </div>
                                ) : (
                                    /* Month View Grid */
                                    <>

                                {/* Calendar Grid */}
                                <div className="flex-1 flex flex-col border-r border-[#2A2A2A]">
                                    {/* Weekday Headers */}
                                    <div className="grid grid-cols-7 border-b border-[#2A2A2A]">
                                        {weekDays.map(day => (
                                            <div key={day} className="py-3 text-center text-sm font-medium text-[#808080] uppercase tracking-wider">
                                                {day}
                                            </div>
                                        ))}
                                    </div>

                                    {/* Days Grid */}
                                    <div className="flex-1 grid grid-cols-7 auto-rows-fr bg-[#1A1A1A]/30">
                                        {isLoading ? (
                                            <div className="col-span-7 flex items-center justify-center min-h-[400px]">
                                                <Loader2 className="w-8 h-8 animate-spin text-[#808080]" />
                                            </div>
                                        ) : (
                                            calendarDays.map((day) => {
                                                const isCurrentMonth = isSameMonth(day, currentMonth);
                                                const isSelected = isSameDay(day, selectedDate);
                                                const isTodayDate = isToday(day);
                                                const dayEvents = getEventsForDay(day);

                                                return (
                                                    <div
                                                        key={day.toISOString()}
                                                        onClick={() => setSelectedDate(day)}
                                                        className={`
                                                            relative p-2 border-b border-r border-[#2A2A2A] transition-colors cursor-pointer group
                                                            ${!isCurrentMonth ? 'bg-[#121212] text-[#404040]' : 'bg-[#121212] hover:bg-[#1A1A1A]'}
                                                            ${isSelected ? 'bg-[#1A1A1A]' : ''}
                                                        `}
                                                    >
                                                        <div className="flex justify-between items-start">
                                                            <span className={`
                                                                w-7 h-7 flex items-center justify-center rounded-full text-sm font-medium
                                                                ${isTodayDate ? 'bg-[#F5F5F5] text-black font-bold shadow-[0_0_10px_rgba(255,255,255,0.3)]' : isSelected ? 'bg-[#2A2A2A] text-[#F5F5F5]' : isCurrentMonth ? 'text-[#F5F5F5]' : 'text-[#404040]'}
                                                            `}>
                                                                {format(day, 'd')}
                                                            </span>
                                                            {dayEvents.length > 0 && (
                                                                <span className="text-[10px] text-[#808080] font-medium">{dayEvents.length}</span>
                                                            )}
                                                        </div>

                                                        {/* Event Dots/Bars */}
                                                        <div className="mt-2 space-y-1">
                                                            {dayEvents.slice(0, 3).map(event => {
                                                                return (
                                                                    <div
                                                                        key={event.id}
                                                                        className="flex items-center gap-1.5 px-1.5 py-1 rounded bg-[#1E1E1E] border border-[#2A2A2A] group-hover:border-[#333] cursor-pointer hover:bg-[#252525]"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleEventClick(event);
                                                                        }}
                                                                    >
                                                                        <span className="text-[10px] text-[#B0B0B0] truncate font-medium flex-1">
                                                                            {event.title}
                                                                        </span>
                                                                    </div>
                                                                );
                                                            })}
                                                            {dayEvents.length > 3 && (
                                                                <div className="text-[10px] text-[#666] pl-1">+{dayEvents.length - 3} more</div>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>

                                {/* Sidebar: Selected Day Details */}
                                <div className="w-[350px] bg-[#121212] flex flex-col">
                                    <div className="p-6 border-b border-[#2A2A2A]">
                                        <h3 className="text-xl font-bold text-[#F5F5F5] mb-1">{format(selectedDate, 'EEEE')}</h3>
                                        <p className="text-[#808080]">{format(selectedDate, 'MMMM d, yyyy')}</p>
                                    </div>

                                    <div className="flex-1 overflow-y-auto p-4 space-y-4">
                                        {isLoading ? (
                                            <div className="flex items-center justify-center h-full">
                                                <Loader2 className="w-8 h-8 animate-spin text-[#808080]" />
                                            </div>
                                        ) : selectedDateEvents.length === 0 ? (
                                            <div className="flex flex-col items-center justify-center h-full text-[#404040]">
                                                <CalendarIcon size={48} strokeWidth={1} className="mb-4 opacity-50" />
                                                <p className="text-sm">No events scheduled</p>
                                            </div>
                                        ) : (
                                            selectedDateEvents.map(event => {
                                                return (
                                                    <div
                                                        key={event.id}
                                                        className="bg-[#1E1E1E] rounded-xl p-4 border border-[#2A2A2A] hover:border-[#333] transition group cursor-pointer"
                                                        onClick={() => handleEventClick(event)}
                                                    >
                                                        <div className="flex justify-between items-start mb-2">
                                                            <div className="flex-1">
                                                                <h4 className="text-[#F5F5F5] font-bold text-base leading-tight">{event.title}</h4>
                                                                {event.description && (
                                                                    <p className="text-[#B0B0B0] text-xs mt-1 line-clamp-2">{event.description}</p>
                                                                )}
                                                            </div>
                                                            {event.editable && (
                                                                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition">
                                                                    <button
                                                                        className="text-[#808080] hover:text-[#F5F5F5] transition p-1"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleEventClick(event);
                                                                        }}
                                                                    >
                                                                        <Edit size={14} />
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>

                                                        <div className="flex items-center gap-4 text-[#808080] text-xs">
                                                            <div className="flex items-center gap-1.5">
                                                                <Clock size={12} />
                                                                <span>{formatEventTime(event)}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                                </>
                                )}
                            </div>

                        </div>
                    </motion.div>

                    {/* Event Create/Edit Modal */}
                    <EventCreateModal
                        isOpen={showCreateModal}
                        onClose={() => {
                            setShowCreateModal(false);
                            setEditingEvent(null);
                        }}
                        initialDate={selectedDate}
                        editingEvent={editingEvent}
                    />

                    {/* Event Detail View (for read-only scheduled activities) */}
                    <EventDetailView
                        event={selectedEvent}
                        isOpen={!!selectedEvent}
                        onClose={() => setSelectedEvent(null)}
                        onEdit={(event) => {
                            setEditingEvent(event);
                            setShowCreateModal(true);
                            setSelectedEvent(null);
                        }}
                    />
                </>
            )}
        </AnimatePresence>
    );
};

export default AdvancedCalendarModal;
