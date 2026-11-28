import React, { useState, useEffect } from 'react';
import { Calendar, Repeat, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import type { InternalTask, InternalTaskInstance } from '../../types/internalTasks';
import { getTasks, getTaskInstances } from '../../utils/internalTasksApi';

export const TaskScheduleView: React.FC = () => {
    const [recurringTasks, setRecurringTasks] = useState<InternalTask[]>([]);
    const [instances, setInstances] = useState<InternalTaskInstance[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [currentMonth, setCurrentMonth] = useState(new Date());

    const loadScheduleData = async () => {
        setIsLoading(true);
        setError(null);

        try {
            // Get all recurring tasks
            const tasks = await getTasks({
                is_recurring: true,
                include_completed: false
            });
            setRecurringTasks(tasks);

            // Get instances for current month
            const startOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
            const endOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);

            // For now, just get all instances (we'd filter by date range in a real implementation)
            const allInstances = await getTaskInstances({});

            // Filter instances to current month
            const monthInstances = allInstances.filter(instance => {
                const instanceDate = new Date(instance.scheduledDate);
                return instanceDate >= startOfMonth && instanceDate <= endOfMonth;
            });

            setInstances(monthInstances);
        } catch (err) {
            console.error('[TaskScheduleView] Error loading schedule:', err);
            setError('Failed to load schedule');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadScheduleData();
    }, [currentMonth]);

    const formatRecurrenceDescription = (task: InternalTask): string => {
        if (!task.recurrenceType) return 'Unknown';

        switch (task.recurrenceType) {
            case 'daily':
                return 'Every day';
            case 'every_x_days':
                return `Every ${task.recurrenceInterval} days`;
            case 'weekdays':
                const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
                return `Every ${task.recurrenceWeekdays?.map(d => weekdayNames[d]).join(', ')}`;
            default:
                return 'Unknown';
        }
    };

    const navigateMonth = (direction: 'prev' | 'next') => {
        const newMonth = new Date(currentMonth);
        if (direction === 'prev') {
            newMonth.setMonth(newMonth.getMonth() - 1);
        } else {
            newMonth.setMonth(newMonth.getMonth() + 1);
        }
        setCurrentMonth(newMonth);
    };

    const goToToday = () => {
        setCurrentMonth(new Date());
    };

    const formatMonthYear = (date: Date) => {
        return date.toLocaleDateString('en-US', {
            month: 'long',
            year: 'numeric'
        });
    };

    // Generate calendar grid
    const generateCalendarDays = () => {
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();

        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const startDate = new Date(firstDay);
        startDate.setDate(startDate.getDate() - firstDay.getDay());

        const days: Date[] = [];
        const current = new Date(startDate);

        for (let i = 0; i < 42; i++) {
            days.push(new Date(current));
            current.setDate(current.getDate() + 1);
        }

        return days;
    };

    const getInstancesForDate = (date: Date): InternalTaskInstance[] => {
        const dateStr = date.toISOString().split('T')[0];
        return instances.filter(instance => instance.scheduledDate === dateStr);
    };

    const isToday = (date: Date): boolean => {
        const today = new Date();
        return date.toDateString() === today.toDateString();
    };

    const isCurrentMonth = (date: Date): boolean => {
        return date.getMonth() === currentMonth.getMonth();
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 text-[#0D47A1] animate-spin" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-[#1A1A1A] border-2 border-[#F44336] rounded-xl p-6 text-center">
                <p className="text-[#F44336] font-medium">{error}</p>
                <button
                    onClick={loadScheduleData}
                    className="mt-4 px-6 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg font-medium transition-all duration-300"
                >
                    Retry
                </button>
            </div>
        );
    }

    const calendarDays = generateCalendarDays();

    return (
        <div className="space-y-6">
            {/* Recurring Tasks List */}
            <div className="bg-[#1A1A1A] rounded-xl p-6 border-2 border-[#2A2A2A]">
                <div className="flex items-center gap-3 mb-4">
                    <Repeat className="w-6 h-6 text-[#0D47A1]" />
                    <h3 className="text-xl font-semibold text-[#F5F5F5]">
                        Recurring Tasks
                    </h3>
                    <span className="text-[#808080] text-sm">
                        {recurringTasks.length} active
                    </span>
                </div>

                {recurringTasks.length === 0 ? (
                    <div className="text-center py-8">
                        <p className="text-[#808080]">No recurring tasks configured</p>
                        <p className="text-[#606060] text-sm mt-2">
                            Create recurring tasks to see their schedule here
                        </p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {recurringTasks.map(task => (
                            <div
                                key={task.id}
                                className="bg-[#121212] rounded-lg p-4 hover:bg-[#1E1E1E] transition-colors duration-200"
                            >
                                <div className="flex items-start justify-between">
                                    <div className="flex-1">
                                        <h4 className="text-[#F5F5F5] font-medium">{task.title}</h4>
                                        {task.notes && (
                                            <p className="text-[#B0B0B0] text-sm mt-1">{task.notes}</p>
                                        )}
                                        <div className="flex items-center gap-3 mt-2">
                                            <span className="text-[#0D47A1] text-sm font-medium">
                                                {formatRecurrenceDescription(task)}
                                            </span>
                                            {task.nextInstanceDate && (
                                                <span className="text-[#808080] text-sm">
                                                    Next: {new Date(task.nextInstanceDate).toLocaleDateString('en-US', {
                                                        month: 'short',
                                                        day: 'numeric'
                                                    })}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Calendar View */}
            <div className="bg-[#1A1A1A] rounded-xl p-6 border-2 border-[#2A2A2A]">
                {/* Calendar Header */}
                <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                        <Calendar className="w-6 h-6 text-[#0D47A1]" />
                        <h3 className="text-xl font-semibold text-[#F5F5F5]">
                            {formatMonthYear(currentMonth)}
                        </h3>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => navigateMonth('prev')}
                            className="p-2 bg-[#121212] hover:bg-[#2A2A2A] rounded-lg transition-colors duration-200"
                        >
                            <ChevronLeft className="w-5 h-5 text-[#F5F5F5]" />
                        </button>
                        <button
                            onClick={goToToday}
                            className="px-4 py-2 bg-[#121212] hover:bg-[#2A2A2A] rounded-lg text-[#F5F5F5] text-sm font-medium transition-colors duration-200"
                        >
                            Today
                        </button>
                        <button
                            onClick={() => navigateMonth('next')}
                            className="p-2 bg-[#121212] hover:bg-[#2A2A2A] rounded-lg transition-colors duration-200"
                        >
                            <ChevronRight className="w-5 h-5 text-[#F5F5F5]" />
                        </button>
                    </div>
                </div>

                {/* Calendar Grid */}
                <div className="grid grid-cols-7 gap-2">
                    {/* Weekday Headers */}
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                        <div
                            key={day}
                            className="text-center text-[#808080] text-sm font-semibold py-2"
                        >
                            {day}
                        </div>
                    ))}

                    {/* Calendar Days */}
                    {calendarDays.map((date, index) => {
                        const dayInstances = getInstancesForDate(date);
                        const isCurrentDay = isToday(date);
                        const isInCurrentMonth = isCurrentMonth(date);

                        return (
                            <div
                                key={index}
                                className={`min-h-[80px] p-2 rounded-lg border-2 transition-all duration-200 ${
                                    isCurrentDay
                                        ? 'bg-[#0D47A1] bg-opacity-10 border-[#0D47A1]'
                                        : 'bg-[#121212] border-[#2A2A2A] hover:border-[#0D47A1]'
                                } ${
                                    !isInCurrentMonth ? 'opacity-40' : ''
                                }`}
                            >
                                <div className="text-right">
                                    <span
                                        className={`text-sm font-medium ${
                                            isCurrentDay
                                                ? 'text-[#0D47A1]'
                                                : isInCurrentMonth
                                                ? 'text-[#F5F5F5]'
                                                : 'text-[#606060]'
                                        }`}
                                    >
                                        {date.getDate()}
                                    </span>
                                </div>

                                {/* Task dots */}
                                {dayInstances.length > 0 && (
                                    <div className="mt-1 space-y-1">
                                        {dayInstances.slice(0, 3).map(instance => (
                                            <div
                                                key={instance.id}
                                                className={`w-full h-1.5 rounded-full ${
                                                    instance.status === 'completed'
                                                        ? 'bg-[#00C853]'
                                                        : 'bg-[#0D47A1]'
                                                }`}
                                                title={instance.title}
                                            />
                                        ))}
                                        {dayInstances.length > 3 && (
                                            <div className="text-[#808080] text-xs text-center mt-1">
                                                +{dayInstances.length - 3}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                {/* Legend */}
                <div className="flex items-center gap-6 mt-6 pt-4 border-t border-[#2A2A2A]">
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-[#0D47A1]"></div>
                        <span className="text-[#B0B0B0] text-sm">Scheduled</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-[#00C853]"></div>
                        <span className="text-[#B0B0B0] text-sm">Completed</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TaskScheduleView;
