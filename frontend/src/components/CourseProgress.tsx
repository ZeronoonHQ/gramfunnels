import React from 'react';
import { CheckCircle2, Clock, BookOpen } from 'lucide-react';

interface CourseProgressProps {
    lessonsCompleted: number;
    totalLessons: number;
    progressPercentage: number;
    variant?: 'linear' | 'circular' | 'compact';
    size?: 'small' | 'medium' | 'large';
    showStats?: boolean;
    className?: string;
}

const CourseProgress: React.FC<CourseProgressProps> = ({
    lessonsCompleted,
    totalLessons,
    progressPercentage,
    variant = 'linear',
    size = 'medium',
    showStats = true,
    className = ''
}) => {
    // Circular progress variant
    if (variant === 'circular') {
        const circumference = 2 * Math.PI * 45; // radius = 45
        const strokeDashoffset = circumference - (progressPercentage / 100) * circumference;

        const sizeMap = {
            small: 'w-16 h-16',
            medium: 'w-24 h-24',
            large: 'w-32 h-32'
        };

        const textSizeMap = {
            small: 'text-xs',
            medium: 'text-sm',
            large: 'text-base'
        };

        return (
            <div className={`flex flex-col items-center ${className}`}>
                <div className={`relative ${sizeMap[size]}`}>
                    <svg className="transform -rotate-90 w-full h-full">
                        {/* Background circle */}
                        <circle
                            cx="50%"
                            cy="50%"
                            r="45%"
                            stroke="currentColor"
                            strokeWidth="8"
                            fill="none"
                            className="text-[#2A2A2A]"
                        />
                        {/* Progress circle */}
                        <circle
                            cx="50%"
                            cy="50%"
                            r="45%"
                            stroke="currentColor"
                            strokeWidth="8"
                            fill="none"
                            strokeDasharray={circumference}
                            strokeDashoffset={strokeDashoffset}
                            className="text-[#0D47A1] transition-all duration-500"
                            strokeLinecap="round"
                        />
                    </svg>
                    {/* Percentage text */}
                    <div className="absolute inset-0 flex items-center justify-center">
                        <span className={`font-bold text-[#F5F5F5] ${textSizeMap[size]}`}>
                            {Math.round(progressPercentage)}%
                        </span>
                    </div>
                </div>
                {showStats && (
                    <div className="mt-2 text-center">
                        <p className="text-xs text-[#808080]">
                            {lessonsCompleted} of {totalLessons} lessons
                        </p>
                    </div>
                )}
            </div>
        );
    }

    // Compact variant
    if (variant === 'compact') {
        return (
            <div className={`flex items-center space-x-2 ${className}`}>
                <div className="flex-1 h-1.5 bg-[#2A2A2A] rounded-full overflow-hidden">
                    <div
                        className="h-full bg-[#0D47A1] transition-all duration-300"
                        style={{ width: `${progressPercentage}%` }}
                    />
                </div>
                <span className="text-xs font-medium text-[#0D47A1] whitespace-nowrap">
                    {Math.round(progressPercentage)}%
                </span>
            </div>
        );
    }

    // Linear progress variant (default)
    const heightMap = {
        small: 'h-1.5',
        medium: 'h-2',
        large: 'h-3'
    };

    return (
        <div className={className}>
            {showStats && (
                <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-2 text-sm text-[#B0B0B0]">
                        <BookOpen className="w-4 h-4" />
                        <span>Progress</span>
                    </div>
                    <span className="text-sm font-medium text-[#0D47A1]">
                        {Math.round(progressPercentage)}%
                    </span>
                </div>
            )}

            <div className={`w-full bg-[#2A2A2A] rounded-full overflow-hidden ${heightMap[size]}`}>
                <div
                    className="h-full bg-gradient-to-r from-[#0D47A1] to-[#1976D2] transition-all duration-500 ease-out"
                    style={{ width: `${progressPercentage}%` }}
                />
            </div>

            {showStats && (
                <div className="flex items-center justify-between mt-2">
                    <div className="flex items-center space-x-4 text-xs text-[#808080]">
                        <div className="flex items-center space-x-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#00C853]" />
                            <span>{lessonsCompleted} completed</span>
                        </div>
                        <div className="flex items-center space-x-1">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{totalLessons - lessonsCompleted} remaining</span>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CourseProgress;
