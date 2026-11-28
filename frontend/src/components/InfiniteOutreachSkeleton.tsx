/**
 * Skeleton Loader for Infinite Outreach Campaign Cards
 * Matches the exact layout of InfiniteOutreachCard for seamless loading transition
 */

import React from 'react';

interface InfiniteOutreachSkeletonProps {
    count?: number;
}

const InfiniteOutreachSkeleton: React.FC<InfiniteOutreachSkeletonProps> = ({ count = 4 }) => {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {Array.from({ length: count }).map((_, index) => (
                <div
                    key={index}
                    className="bg-[#121212] rounded-[1.5rem] p-4 border border-[#1E1E1E] min-h-[280px] flex flex-col justify-between"
                >
                    <div>
                        {/* Header with Icon and Status Badge */}
                        <div className="flex justify-between items-start mb-4">
                            {/* Icon placeholder */}
                            <div className="w-10 h-10 rounded-xl bg-[#2A2A2A] animate-pulse"></div>

                            {/* Status badge placeholder */}
                            <div className="h-5 w-20 rounded-full bg-[#2A2A2A] animate-pulse"></div>
                        </div>

                        {/* Title */}
                        <div className="h-6 w-3/4 rounded bg-[#2A2A2A] animate-pulse mb-1.5"></div>

                        {/* Description (keywords · DMs/day) */}
                        <div className="h-4 w-1/2 rounded bg-[#2A2A2A] animate-pulse mb-3"></div>

                        {/* Status visual box (Live/Paused/etc) */}
                        <div className="mb-3 p-2.5 h-9 rounded-xl bg-[#0A0A0A] border border-[#1E1E1E] flex items-center">
                            <div className="h-3 w-16 rounded bg-[#2A2A2A] animate-pulse"></div>
                        </div>

                        {/* Stats Summary box */}
                        <div className="mb-3 p-2.5 rounded-xl bg-[#0A0A0A] border border-[#1E1E1E]">
                            {/* Quota line */}
                            <div className="h-3 w-full rounded bg-[#2A2A2A] animate-pulse mb-2"></div>
                            {/* Progress bar */}
                            <div className="h-1.5 w-full rounded-full bg-[#2A2A2A] animate-pulse"></div>
                        </div>
                    </div>

                    {/* Bottom Stats Grid */}
                    <div className="grid grid-cols-3 gap-2">
                        <div className="h-12 rounded-lg bg-[#0A0A0A] border border-[#1E1E1E] p-2">
                            <div className="h-2 w-8 rounded bg-[#2A2A2A] animate-pulse mb-1"></div>
                            <div className="h-3 w-10 rounded bg-[#2A2A2A] animate-pulse"></div>
                        </div>
                        <div className="h-12 rounded-lg bg-[#0A0A0A] border border-[#1E1E1E] p-2">
                            <div className="h-2 w-8 rounded bg-[#2A2A2A] animate-pulse mb-1"></div>
                            <div className="h-3 w-10 rounded bg-[#2A2A2A] animate-pulse"></div>
                        </div>
                        <div className="h-12 rounded-lg bg-[#0A0A0A] border border-[#1E1E1E] p-2">
                            <div className="h-2 w-8 rounded bg-[#2A2A2A] animate-pulse mb-1"></div>
                            <div className="h-3 w-10 rounded bg-[#2A2A2A] animate-pulse"></div>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
};

export default InfiniteOutreachSkeleton;
