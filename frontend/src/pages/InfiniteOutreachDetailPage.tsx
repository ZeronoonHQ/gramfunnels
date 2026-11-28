/**
 * Infinite Outreach Detail Page
 * Full-page view for campaign details with routing
 */

import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import DashboardSidebar from '../components/DashboardSidebar';
import InfiniteOutreachDetailContent from '../components/InfiniteOutreachDetailContent';

const InfiniteOutreachDetailPage: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();

    // Redirect if no ID provided
    if (!id) {
        navigate('/infinite-outreach');
        return null;
    }

    return (
        <>
            <DashboardSidebar activePage="infinite-outreach" setActivePage={() => {}} />
            <div className="fixed left-0 lg:left-72 right-0 top-0 bottom-0 bg-[#121212] p-2 sm:pl-4 sm:pr-6 lg:pl-2 lg:pr-6 py-4 sm:py-6">
                <InfiniteOutreachDetailContent
                    campaignId={id}
                    onBack={() => navigate('/infinite-outreach')}
                />
            </div>
        </>
    );
};

export default InfiniteOutreachDetailPage;
