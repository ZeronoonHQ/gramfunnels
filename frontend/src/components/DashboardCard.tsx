import React from 'react';

export const DashboardCard = ({ children, className }: { children: React.ReactNode, className?: string }) => (
    <div className={`bg-[#121212] border border-[#2A2A2A] rounded-[24px] p-5 ${className || ''}`}>
        {children}
    </div>
);
