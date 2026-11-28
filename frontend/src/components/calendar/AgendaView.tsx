// ============================================================================
// Agenda View Component - List-based Calendar View
// ============================================================================

import React, { useState, useMemo } from 'react';
import { Calendar, Clock, Lock, Edit, Search, Filter, Loader2, ChevronRight } from 'lucide-react';
import { format, isSameDay, parseISO, startOfDay, isAfter, isBefore } from 'date-fns';
import { useAllCalendarItems } from '../../hooks/useCalendarEvents';
import { getEventColor, getEventCardBackground, getEventCardBorder, getEventTypeLabel, getSourceTypeLabel } from '../../utils/calendarColors';
import type { CalendarEvent, EventType, EventStatus, PersonalEvent } from '../../types/calendar';

interface AgendaViewProps {
    startDate: Date;
    endDate: Date;
    onEventClick: (event: CalendarEvent) => void;
}

const AgendaView: React.FC<AgendaViewProps> = ({ startDate, endDate, onEventClick }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [filterType, setFilterType] = useState<EventType | 'all'>('all');
    const [filterStatus, setFilterStatus] = useState<EventStatus | 'all'>('all');
    const [showFilters, setShowFilters] = useState(false);

    // Fetch all calendar items for the date range
    const { data: allEvents = [], isLoading, isError } = useAllCalendarItems(startDate, endDate);

    // Filter and search events
    const filteredEvents = useMemo(() => {
        let filtered = [...allEvents];

        // Search filter
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            filtered = filtered.filter(event =>
                event.title.toLowerCase().includes(query) ||
                event.description?.toLowerCase().includes(query)
            );
        }

        // Type filter
        if (filterType !== 'all') {
            filtered = filtered.filter(event =>
                event.type === 'personal' && event.eventType === filterType
            );
        }

        // Status filter
        if (filterStatus !== 'all') {
            filtered = filtered.filter(event =>
                event.type === 'personal' && event.status === filterStatus
            );
        }

        return filtered;
    }, [allEvents, searchQuery, filterType, filterStatus]);

    // Group events by date
    const groupedEvents = useMemo(() => {
        const groups: Record<string, CalendarEvent[]> = {};

        filteredEvents.forEach(event => {
            const dateKey = event.eventDate;
            if (!groups[dateKey]) {
                groups[dateKey] = [];
            }
            groups[dateKey].push(event);
        });

        // Sort events within each day by time
        Object.keys(groups).forEach(dateKey => {
            groups[dateKey].sort((a, b) => {
                const timeA = a.startTime || '00:00:00';
                const timeB = b.startTime || '00:00:00';
                return timeA.localeCompare(timeB);
            });
        });

        // Sort dates
        const sortedDates = Object.keys(groups).sort((a, b) => a.localeCompare(b));

        return sortedDates.map(date => ({
            date,
            events: groups[date]
        }));
    }, [filteredEvents]);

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

    // Determine if date is in the past, today, or future
    const getDateCategory = (dateStr: string): 'past' | 'today' | 'future' => {
        const date = parseISO(dateStr);
        const today = startOfDay(new Date());

        if (isSameDay(date, today)) return 'today';
        if (isBefore(date, today)) return 'past';
        return 'future';
    };

    return (
        <div className="flex flex-col h-full">
            {/* Header with Search and Filters */}
            <div className="p-4 border-b border-[#2A2A2A] space-y-3">
                {/* Search Bar */}
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#808080]" size={18} />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search events..."
                        className="w-full pl-11 pr-4 py-2.5 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#666] focus:outline-none focus:border-[#00C853] transition"
                    />
                </div>

                {/* Filter Toggle */}
                <div className="flex items-center justify-between">
                    <button
                        onClick={() => setShowFilters(!showFilters)}
                        className="flex items-center gap-2 px-3 py-2 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] hover:bg-[#2A2A2A] transition text-sm"
                    >
                        <Filter size={16} />
                        <span>Filters</span>
                        {(filterType !== 'all' || filterStatus !== 'all') && (
                            <span className="w-2 h-2 rounded-full bg-[#00C853]"></span>
                        )}
                    </button>

                    <div className="text-xs text-[#808080]">
                        {filteredEvents.length} {filteredEvents.length === 1 ? 'event' : 'events'}
                    </div>
                </div>

                {/* Filter Controls */}
                {showFilters && (
                    <div className="grid grid-cols-2 gap-3 pt-2">
                        {/* Type Filter */}
                        <div>
                            <label className="block text-xs font-medium text-[#808080] mb-1.5">Type</label>
                            <select
                                value={filterType}
                                onChange={(e) => setFilterType(e.target.value as EventType | 'all')}
                                className="w-full px-3 py-2 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] text-sm focus:outline-none focus:border-[#00C853] transition"
                            >
                                <option value="all">All Types</option>
                                <option value="event">Events</option>
                                <option value="task">Tasks</option>
                                <option value="reminder">Reminders</option>
                            </select>
                        </div>

                        {/* Status Filter */}
                        <div>
                            <label className="block text-xs font-medium text-[#808080] mb-1.5">Status</label>
                            <select
                                value={filterStatus}
                                onChange={(e) => setFilterStatus(e.target.value as EventStatus | 'all')}
                                className="w-full px-3 py-2 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] text-sm focus:outline-none focus:border-[#00C853] transition"
                            >
                                <option value="all">All Status</option>
                                <option value="pending">Pending</option>
                                <option value="in_progress">In Progress</option>
                                <option value="completed">Completed</option>
                                <option value="cancelled">Cancelled</option>
                            </select>
                        </div>
                    </div>
                )}
            </div>

            {/* Events List */}
            <div className="flex-1 overflow-y-auto">
                {isLoading ? (
                    <div className="flex items-center justify-center h-64">
                        <Loader2 className="w-8 h-8 animate-spin text-[#808080]" />
                    </div>
                ) : isError ? (
                    <div className="flex flex-col items-center justify-center h-64 text-[#808080]">
                        <Calendar size={48} strokeWidth={1} className="mb-4 opacity-50" />
                        <p className="text-sm">Error loading events</p>
                    </div>
                ) : groupedEvents.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-64 text-[#808080]">
                        <Calendar size={48} strokeWidth={1} className="mb-4 opacity-50" />
                        <p className="text-sm">
                            {searchQuery || filterType !== 'all' || filterStatus !== 'all'
                                ? 'No events match your filters'
                                : 'No events scheduled'
                            }
                        </p>
                    </div>
                ) : (
                    <div className="space-y-6 p-4">
                        {groupedEvents.map(({ date, events }) => {
                            const dateObj = parseISO(date);
                            const dateCategory = getDateCategory(date);
                            const isToday = dateCategory === 'today';
                            const isPast = dateCategory === 'past';

                            return (
                                <div key={date} className="space-y-3">
                                    {/* Date Header */}
                                    <div className="sticky top-0 bg-[#121212] z-10 pb-2">
                                        <div className={`
                                            inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border
                                            ${isToday ? 'bg-[#00C853]/10 border-[#00C853]/30 text-[#00C853]' : 'bg-[#1E1E1E] border-[#2A2A2A] text-[#F5F5F5]'}
                                        `}>
                                            <Calendar size={14} />
                                            <span className="font-bold text-sm">
                                                {format(dateObj, 'EEEE, MMMM d, yyyy')}
                                            </span>
                                            {isToday && (
                                                <span className="text-xs px-2 py-0.5 rounded-full bg-[#00C853] text-black font-bold">
                                                    Today
                                                </span>
                                            )}
                                            <span className="text-xs text-[#808080]">
                                                {events.length} {events.length === 1 ? 'event' : 'events'}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Events for this date */}
                                    <div className="space-y-2">
                                        {events.map(event => {
                                            return (
                                                <div
                                                    key={event.id}
                                                    onClick={() => onEventClick(event)}
                                                    className="group bg-[#1E1E1E] rounded-xl p-4 border border-[#2A2A2A] hover:border-[#333] transition cursor-pointer"
                                                    style={{
                                                        opacity: isPast && event.status !== 'completed' ? 0.7 : 1
                                                    }}
                                                >
                                                    <div className="flex items-start gap-3">
                                                        {/* Time */}
                                                        <div className="flex-shrink-0 w-24">
                                                            <div className="flex items-center gap-1.5 text-[#808080]">
                                                                <Clock size={14} />
                                                                <span className="text-sm font-medium">
                                                                    {formatEventTime(event)}
                                                                </span>
                                                            </div>
                                                        </div>

                                                        {/* Event Details */}
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-start justify-between gap-3">
                                                                <div className="flex-1 min-w-0">
                                                                    <h3 className="text-[#F5F5F5] font-bold text-base leading-tight mb-1">
                                                                        {event.title}
                                                                    </h3>
                                                                    {event.description && (
                                                                        <p className="text-[#B0B0B0] text-sm line-clamp-2">
                                                                            {event.description}
                                                                        </p>
                                                                    )}
                                                                </div>

                                                                {event.editable && (
                                                                    <button
                                                                        className="text-[#808080] hover:text-[#F5F5F5] opacity-0 group-hover:opacity-100 transition p-1 flex-shrink-0"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            onEventClick(event);
                                                                        }}
                                                                    >
                                                                        <Edit size={16} />
                                                                    </button>
                                                                )}
                                                            </div>

                                                            {/* Additional metadata */}
                                                            {event.type === 'personal' && (event.category || event.location) && (
                                                                <div className="flex items-center gap-3 text-xs text-[#808080] mt-2">
                                                                    {event.category && (
                                                                        <span className="flex items-center gap-1">
                                                                            <span className="w-1 h-1 rounded-full bg-[#808080]"></span>
                                                                            {event.category}
                                                                        </span>
                                                                    )}
                                                                    {event.location && (
                                                                        <span className="flex items-center gap-1">
                                                                            <span className="w-1 h-1 rounded-full bg-[#808080]"></span>
                                                                            {event.location}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* Arrow indicator */}
                                                        <ChevronRight
                                                            size={16}
                                                            className="text-[#666] opacity-0 group-hover:opacity-100 transition flex-shrink-0 mt-1"
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

export default AgendaView;
