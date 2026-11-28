// src/components/HealthIndicator.tsx - Reusable Health Indicator Component

import React from 'react';
import type { HealthIndicator as HealthIndicatorType, HealthStatus, HealthEmoji } from '../types/monitoring';
import { CheckCircle, AlertTriangle, XCircle, Clock, HelpCircle } from 'lucide-react';

interface HealthIndicatorProps {
    indicator: HealthIndicatorType;
    size?: 'sm' | 'md' | 'lg';
    showReason?: boolean;
    showDetails?: boolean;
    className?: string;
}

const HealthIndicator: React.FC<HealthIndicatorProps> = ({
    indicator,
    size = 'md',
    showReason = false,
    showDetails = false,
    className = ''
}) => {
    const statusColors: Record<HealthStatus, string> = {
        stable: 'text-green-600 bg-green-50 border-green-200',
        slow: 'text-yellow-600 bg-yellow-50 border-yellow-200',
        dead: 'text-red-600 bg-red-50 border-red-200',
        stale: 'text-gray-600 bg-gray-50 border-gray-200',
        unknown: 'text-gray-400 bg-gray-50 border-gray-300'
    };

    const statusTextColors: Record<HealthStatus, string> = {
        stable: 'text-green-700',
        slow: 'text-yellow-700',
        dead: 'text-red-700',
        stale: 'text-gray-700',
        unknown: 'text-gray-500'
    };

    const sizeClasses = {
        sm: 'text-sm',
        md: 'text-base',
        lg: 'text-lg'
    };

    const emojiSizeClasses = {
        sm: 'text-lg',
        md: 'text-2xl',
        lg: 'text-3xl'
    };

    return (
        <div className={`flex items-start gap-2 ${className}`}>
            {/* Emoji Indicator */}
            <div className={`flex-shrink-0 ${emojiSizeClasses[size]}`}>
                {indicator.emoji}
            </div>

            {/* Status Info */}
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                    <span className={`font-medium ${statusTextColors[indicator.status]} ${sizeClasses[size]} capitalize`}>
                        {indicator.status}
                    </span>
                    {indicator.details.health_score !== undefined && indicator.details.health_score !== null && (
                        <span className="text-xs text-gray-500">
                            {indicator.details.health_score}/100
                        </span>
                    )}
                </div>

                {showReason && (
                    <p className={`text-gray-600 mt-0.5 ${size === 'sm' ? 'text-xs' : 'text-sm'}`}>
                        {indicator.reason}
                    </p>
                )}

                {showDetails && indicator.details && (
                    <div className={`mt-2 space-y-1 ${size === 'sm' ? 'text-xs' : 'text-sm'} text-gray-500`}>
                        {indicator.details.pool_size !== undefined && (
                            <div>Pool Size: {indicator.details.pool_size} leads</div>
                        )}
                        {indicator.details.dm_rate !== undefined && (
                            <div>DM Rate: {indicator.details.dm_rate} DMs/hr</div>
                        )}
                        {indicator.details.yield_rate !== undefined && (
                            <div>Yield Rate: {indicator.details.yield_rate} leads/hr</div>
                        )}
                        {indicator.details.error_rate !== undefined && (
                            <div>Error Rate: {Math.round(indicator.details.error_rate)}%</div>
                        )}
                        {indicator.details.minutes_since_activity !== undefined && (
                            <div>Last Activity: {indicator.details.minutes_since_activity} min ago</div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default HealthIndicator;

// Compact badge version
export const HealthBadge: React.FC<{ indicator: HealthIndicatorType; className?: string }> = ({
    indicator,
    className = ''
}) => {
    const statusColors: Record<HealthStatus, string> = {
        stable: 'bg-green-100 text-green-800 border-green-200',
        slow: 'bg-yellow-100 text-yellow-800 border-yellow-200',
        dead: 'bg-red-100 text-red-800 border-red-200',
        stale: 'bg-gray-100 text-gray-800 border-gray-200',
        unknown: 'bg-gray-50 text-gray-600 border-gray-300'
    };

    return (
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium ${statusColors[indicator.status]} ${className}`}>
            <span>{indicator.emoji}</span>
            <span className="capitalize">{indicator.status}</span>
        </span>
    );
};

// Health score bar
export const HealthScoreBar: React.FC<{ score: number; className?: string }> = ({
    score,
    className = ''
}) => {
    const getColor = (score: number) => {
        if (score >= 80) return 'bg-green-500';
        if (score >= 60) return 'bg-yellow-500';
        if (score >= 40) return 'bg-orange-500';
        return 'bg-red-500';
    };

    const getTextColor = (score: number) => {
        if (score >= 80) return 'text-green-700';
        if (score >= 60) return 'text-yellow-700';
        if (score >= 40) return 'text-orange-700';
        return 'text-red-700';
    };

    return (
        <div className={`flex items-center gap-3 ${className}`}>
            <div className="flex-1 bg-gray-200 rounded-full h-2 overflow-hidden">
                <div
                    className={`h-full transition-all duration-300 ${getColor(score)}`}
                    style={{ width: `${score}%` }}
                />
            </div>
            <span className={`text-sm font-medium ${getTextColor(score)} min-w-[3rem] text-right`}>
                {score}/100
            </span>
        </div>
    );
};
