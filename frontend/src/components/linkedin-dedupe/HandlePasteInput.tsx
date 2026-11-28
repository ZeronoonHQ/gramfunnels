import React, { useState, useRef, useEffect } from 'react';
import { checkAndInsert } from '../../utils/linkedinDedupeApi';
import { Check, AlertCircle, Loader2 } from 'lucide-react';

interface HandlePasteInputProps {
    onHandleSaved?: () => void;
}

type FeedbackStatus = 'idle' | 'loading' | 'saved' | 'exists' | 'error';

const HandlePasteInput: React.FC<HandlePasteInputProps> = ({ onHandleSaved }) => {
    const [value, setValue] = useState('');
    const [status, setStatus] = useState<FeedbackStatus>('idle');
    const [errorMessage, setErrorMessage] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);
    const timeoutRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        return () => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }
        };
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        const trimmedValue = value.trim();
        if (!trimmedValue) return;

        setStatus('loading');
        setErrorMessage('');

        try {
            const result = await checkAndInsert(trimmedValue);

            if (result.inserted) {
                setStatus('saved');
                onHandleSaved?.();
            } else {
                setStatus('exists');
            }

            // Clear after 2 seconds
            timeoutRef.current = setTimeout(() => {
                setValue('');
                setStatus('idle');
                inputRef.current?.focus();
            }, 2000);
        } catch (error) {
            setStatus('error');
            setErrorMessage(error instanceof Error ? error.message : 'Failed to check handle');

            // Clear error after 3 seconds
            timeoutRef.current = setTimeout(() => {
                setStatus('idle');
                setErrorMessage('');
            }, 3000);
        }
    };

    const getInputClassName = () => {
        const base = 'w-full px-4 py-3 bg-[#1A1A1A] border rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none transition-colors';

        switch (status) {
            case 'saved':
                return `${base} border-[#00C853] focus:border-[#00C853]`;
            case 'exists':
                return `${base} border-[#FFB300] focus:border-[#FFB300]`;
            case 'error':
                return `${base} border-[#F44336] focus:border-[#F44336]`;
            default:
                return `${base} border-[#2A2A2A] focus:border-[#0D47A1]`;
        }
    };

    return (
        <div className="space-y-3">
            <form onSubmit={handleSubmit}>
                <div className="relative">
                    <input
                        ref={inputRef}
                        type="text"
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        placeholder="Paste LinkedIn URL or handle..."
                        className={getInputClassName()}
                        disabled={status === 'loading'}
                        autoFocus
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        {status === 'loading' && (
                            <Loader2 className="w-5 h-5 text-[#808080] animate-spin" />
                        )}
                        {status === 'saved' && (
                            <Check className="w-5 h-5 text-[#00C853]" />
                        )}
                        {status === 'exists' && (
                            <AlertCircle className="w-5 h-5 text-[#FFB300]" />
                        )}
                        {status === 'error' && (
                            <AlertCircle className="w-5 h-5 text-[#F44336]" />
                        )}
                    </div>
                </div>
            </form>

            {/* Feedback Messages */}
            {status === 'saved' && (
                <div className="flex items-center gap-2 text-[#00C853] text-sm">
                    <Check className="w-4 h-4" />
                    <span>Saved! Handle added to your list.</span>
                </div>
            )}
            {status === 'exists' && (
                <div className="flex items-center gap-2 text-[#FFB300] text-sm">
                    <AlertCircle className="w-4 h-4" />
                    <span>Already contacted - this handle is in your list.</span>
                </div>
            )}
            {status === 'error' && (
                <div className="flex items-center gap-2 text-[#F44336] text-sm">
                    <AlertCircle className="w-4 h-4" />
                    <span>{errorMessage}</span>
                </div>
            )}
            {status === 'idle' && (
                <p className="text-[#808080] text-sm">
                    Press Enter to check and save the handle.
                </p>
            )}
        </div>
    );
};

export default HandlePasteInput;
