import React, { useState } from 'react';
import { Sparkles, Loader2, CheckCircle2, XCircle } from 'lucide-react';
import type { AIParseResponse, CreateTaskDTO } from '../../types/internalTasks.v2';

interface AITaskInputProps {
    onTaskCreated: () => void;
}

export const AITaskInput: React.FC<AITaskInputProps> = ({ onTaskCreated }) => {
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [showPreview, setShowPreview] = useState(false);
    const [parseResult, setParseResult] = useState<AIParseResponse | null>(null);
    const [error, setError] = useState<string | null>(null);

    const handleParse = async () => {
        if (!input.trim()) {
            return;
        }

        setIsLoading(true);
        setError(null);

        try {
            const response = await fetch('/api/internal/parse-task', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ input: input.trim() })
            });

            const data: AIParseResponse = await response.json();

            if (!data.success || !data.parsed) {
                throw new Error(data.error || 'Failed to parse task');
            }

            setParseResult(data);
            setShowPreview(true);
        } catch (err) {
            console.error('[AITaskInput] Parse error:', err);
            setError(err instanceof Error ? err.message : 'Failed to parse task');
        } finally {
            setIsLoading(false);
        }
    };

    const handleCreateTask = async () => {
        if (!parseResult?.parsed) {
            return;
        }

        setIsLoading(true);
        setError(null);

        try {
            const { createTask } = await import('../../utils/internalTasksApi.v2');

            const taskDTO: CreateTaskDTO = {
                title: parseResult.parsed.title,
                notes: parseResult.parsed.notes,
                ai_parsed: true,
                ai_original_input: input.trim(),
                ai_confidence_score: parseResult.parsed.confidence_score,
                ai_parsing_metadata: parseResult.parsed.parsing_metadata,
                subtasks: parseResult.parsed.subtasks?.map((s, index) => ({
                    title: s.title,
                    notes: s.notes,
                    display_order: index
                }))
            };

            // Add recurrence if parsed
            if (parseResult.parsed.recurrence) {
                taskDTO.is_recurring = true;
                taskDTO.recurrence_type = parseResult.parsed.recurrence.type;
                taskDTO.recurrence_interval = parseResult.parsed.recurrence.interval;
                taskDTO.recurrence_weekdays = parseResult.parsed.recurrence.weekdays;
                taskDTO.recurrence_end_date = parseResult.parsed.recurrence.end_date;
            }

            await createTask(taskDTO);

            // Reset form
            setInput('');
            setParseResult(null);
            setShowPreview(false);
            onTaskCreated();
        } catch (err) {
            console.error('[AITaskInput] Create error:', err);
            setError(err instanceof Error ? err.message : 'Failed to create task');
        } finally {
            setIsLoading(false);
        }
    };

    const handleCancel = () => {
        setShowPreview(false);
        setParseResult(null);
        setError(null);
    };

    const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' && !showPreview) {
            handleParse();
        }
    };

    return (
        <div className="space-y-4">
            {/* Input Field */}
            <div className="flex gap-3">
                <div className="relative flex-1">
                    <Sparkles className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#0D47A1]" />
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder='Try "five account outreach a day" or "post on YouTube every three days"'
                        disabled={isLoading || showPreview}
                        className="w-full bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl pl-12 pr-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                    />
                </div>
                <button
                    onClick={handleParse}
                    disabled={!input.trim() || isLoading || showPreview}
                    className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-6 py-3 rounded-xl font-medium transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                    {isLoading ? (
                        <>
                            <Loader2 className="w-5 h-5 animate-spin" />
                            Parsing...
                        </>
                    ) : (
                        'Add Task'
                    )}
                </button>
            </div>

            {/* Error Message */}
            {error && (
                <div className="bg-[#1A1A1A] border-2 border-[#F44336] rounded-xl p-4 flex items-start gap-3">
                    <XCircle className="w-5 h-5 text-[#F44336] flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                        <p className="text-[#F44336] font-medium">Error</p>
                        <p className="text-[#B0B0B0] text-sm mt-1">{error}</p>
                    </div>
                </div>
            )}

            {/* Preview Panel */}
            {showPreview && parseResult?.parsed && (
                <div className="bg-[#1A1A1A] border-2 border-[#0D47A1] rounded-xl p-6 space-y-4 animate-in fade-in duration-300">
                    <div className="flex items-start justify-between">
                        <div className="flex-1">
                            <h3 className="text-[#F5F5F5] font-semibold text-lg">
                                {parseResult.parsed.title}
                            </h3>
                            {parseResult.parsed.notes && (
                                <p className="text-[#B0B0B0] text-sm mt-1">{parseResult.parsed.notes}</p>
                            )}
                        </div>
                        <div className="flex items-center gap-2 px-3 py-1 bg-[#121212] rounded-lg">
                            <CheckCircle2 className="w-4 h-4 text-[#00C853]" />
                            <span className="text-[#00C853] text-sm font-medium">
                                {Math.round(parseResult.parsed.confidence_score * 100)}% confident
                            </span>
                        </div>
                    </div>

                    {/* Recurrence Info */}
                    {parseResult.parsed.recurrence && (
                        <div className="bg-[#121212] rounded-lg p-4">
                            <p className="text-[#808080] text-xs uppercase font-semibold mb-2">Recurrence</p>
                            <p className="text-[#F5F5F5]">
                                {parseResult.parsed.recurrence.type === 'daily' && 'Daily'}
                                {parseResult.parsed.recurrence.type === 'every_x_days' &&
                                    `Every ${parseResult.parsed.recurrence.interval} days`}
                                {parseResult.parsed.recurrence.type === 'weekdays' &&
                                    `Every ${parseResult.parsed.recurrence.weekdays?.map(d =>
                                        ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]
                                    ).join(', ')}`}
                                {parseResult.parsed.recurrence.end_date &&
                                    ` (until ${parseResult.parsed.recurrence.end_date})`}
                            </p>
                        </div>
                    )}

                    {/* Subtasks */}
                    {parseResult.parsed.subtasks && parseResult.parsed.subtasks.length > 0 && (
                        <div className="bg-[#121212] rounded-lg p-4">
                            <p className="text-[#808080] text-xs uppercase font-semibold mb-3">
                                Subtasks ({parseResult.parsed.subtasks.length})
                            </p>
                            <div className="space-y-2">
                                {parseResult.parsed.subtasks.map((subtask, index) => (
                                    <div key={index} className="flex items-center gap-3">
                                        <div className="w-2 h-2 rounded-full bg-[#0D47A1]"></div>
                                        <p className="text-[#F5F5F5] text-sm">{subtask.title}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Actions */}
                    <div className="flex gap-3 pt-2">
                        <button
                            onClick={handleCreateTask}
                            disabled={isLoading}
                            className="flex-1 bg-[#00C853] hover:bg-[#00E676] text-white py-3 rounded-xl font-medium transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                            {isLoading ? (
                                <>
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    Creating...
                                </>
                            ) : (
                                'Create Task'
                            )}
                        </button>
                        <button
                            onClick={handleCancel}
                            disabled={isLoading}
                            className="px-6 py-3 bg-[#121212] hover:bg-[#2A2A2A] text-[#F5F5F5] rounded-xl font-medium transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AITaskInput;
