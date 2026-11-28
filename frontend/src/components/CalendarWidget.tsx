import React, { useState } from 'react';
import { ChevronRight, Loader2, Lock, Maximize2, ChevronDown } from 'lucide-react';
import { format, addDays, startOfWeek } from 'date-fns';
import { DashboardCard } from './DashboardCard';
import { useEventsForDay } from '../hooks/useCalendarEvents';
import { getEventColor, getEventCardBackground, getEventCardBorder } from '../utils/calendarColors';
import type { CalendarEvent } from '../types/calendar';

interface CalendarWidgetProps {
    isExpanded: boolean;
    onHoverChange: (val: boolean) => void;
    onExpand?: () => void;
    className?: string;
}

const CalendarWidget: React.FC<CalendarWidgetProps> = ({ isExpanded, onHoverChange, onExpand, className }) => {
    // Suppress unused warning
    void onHoverChange;

    // State
    const [selectedDate, setSelectedDate] = useState(new Date());
    const startDate = startOfWeek(new Date());
    const weekDays = Array.from({ length: 7 }).map((_, i) => addDays(startDate, i));

    // Fetch events for selected date
    const { data: events = [], isLoading, isError } = useEventsForDay(selectedDate, true);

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
        <DashboardCard
            className={`h-full flex flex-col ${className || ''}`}
        >
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-[#F5F5F5] tracking-tight">Calendar</h3>
                <button
                    onClick={onExpand}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#2A2A2A] bg-[#1E1E1E] cursor-pointer hover:border-[#333] transition"
                    title="Open Full Calendar"
                >
                    <Maximize2 size={12} className="text-[#808080]" />
                    <span className="text-xs font-medium text-[#F5F5F5]">Expand</span>
                </button>
            </div>

            {/* Day Strip (Compact) */}
            <div className="flex justify-between items-center mb-4 px-1 border-b border-[#2A2A2A] pb-3">
                {weekDays.map((day, i) => {
                    const isSelected = format(day, 'd') === format(selectedDate, 'd');
                    return (
                        <div
                            key={i}
                            className="flex flex-col items-center gap-1.5 cursor-pointer group"
                            onClick={(e) => {
                                e.stopPropagation();
                                setSelectedDate(day);
                            }}
                        >
                            <span className={`text-[9px] font-medium ${isSelected ? 'text-[#F5F5F5]' : 'text-[#808080] group-hover:text-[#B0B0B0]'}`}>
                                {format(day, 'EEEEE')}
                            </span>
                            <span className={`
                                text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full transition-all
                                ${isSelected
                                    ? 'bg-[#F5F5F5] text-black shadow'
                                    : 'text-[#F5F5F5] group-hover:bg-[#2A2A2A]'}
                            `}>
                                {format(day, 'd')}
                            </span>
                        </div>
                    );
                })}
            </div>

            {/* Timeline Events (Compact) */}
            <div className="space-y-3 flex-1 overflow-y-auto pr-1 custom-scrollbar">
                {isLoading ? (
                    <div className="flex items-center justify-center h-32">
                        <Loader2 className="w-5 h-5 animate-spin text-[#808080]" />
                    </div>
                ) : isError ? (
                    <div className="flex items-center justify-center h-32 text-[#808080] text-xs">
                        Error loading events
                    </div>
                ) : events.length === 0 ? (
                    <div className="flex items-center justify-center h-32 text-[#808080] text-xs">
                        No events for this day
                    </div>
                ) : (
                    events.slice(0, 5).map((event) => {
                        return (
                            <div
                                key={event.id}
                                className="bg-[#1E1E1E] rounded-xl p-3 border border-[#2A2A2A] hover:border-[#333] transition"
                            >
                                <h4 className="text-[#F5F5F5] font-bold text-xs mb-0.5">{event.title}</h4>
                                <p className="text-[#808080] text-[10px] font-medium">
                                    {formatEventTime(event)}
                                </p>

                                {event.type === 'personal' && event.description && (
                                    <p className="text-[#B0B0B0] text-[10px] line-clamp-1 mt-1">
                                        {event.description}
                                    </p>
                                )}
                            </div>
                        );
                    })
                )}
            </div>
        </DashboardCard>
    );
};

export default CalendarWidget;
