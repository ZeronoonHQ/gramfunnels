import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthState } from './utils/auth';
import { supabase } from './lib/supabase';
import Landing from './pages/Landing.tsx';
import SaasLanding from './pages/SaasLanding.tsx';
import Limited from './pages/Limited.tsx';
import FacebookAdsLanding from './pages/FacebookAdsLanding.tsx';
import GoogleAdsLanding from './pages/GoogleAdsLanding.tsx';
import OutreachEngine from './pages/OutreachEngine.tsx';
import OutEngine from './pages/OutEngine.tsx';
import Login from './pages/Login.tsx';
import OldDashboard from './pages/OldDashboard.tsx';
import Dashboard from './pages/Dashboard.tsx';
import DashboardDump from './pages/DashboardDump.tsx';
import NewDashboardDump from './pages/NewDashboardDump.tsx';
import AdminDashboard from './pages/AdminDashboard.tsx';
import MyAdminDashboard from './pages/MyAdminDashboard.tsx';
import NewDashboard from './pages/NewDashboard.tsx';
import UnifiedDashboard from './pages/UnifiedDashboard.tsx';
import PlaybookLibrary from './pages/PlaybookLibrary.tsx';
import Settings from './pages/Settings.tsx';
import Billing from './pages/Billing.tsx';
import Inbox from './pages/Inbox.tsx';
import SuccessPage from './pages/payment/SuccessPage.tsx';
import CancelPage from './pages/payment/CancelPage.tsx';
import OnboardingFlow from './components/OnboardingFlow';
import PostOnboardingFlow from './components/PostOnboardingFlow';
import WorkflowCanvas from './pages/WorkflowCanvas.tsx';
import WorkflowBuilder from './pages/WorkflowBuilder.tsx';
import WorkflowEditor from './pages/WorkflowEditor.tsx';
import { ToastProvider } from './contexts/ToastContext';
import { TestimonialToastProvider } from './contexts/TestimonialToastContext';
import DesignSystem from "./components/DesignSystem.tsx";
import Course from './pages/Course.tsx';
import MonitoringDashboard from './pages/MonitoringDashboard.tsx';
import WorkflowDetailView from './pages/WorkflowDetailView.tsx';
import InfiniteOutreachDashboard from './pages/InfiniteOutreachDashboard.tsx';
import InfiniteOutreachDetailPage from './pages/InfiniteOutreachDetailPage.tsx';
import InstagramOffer from './pages/InstagramOffer.tsx';
import ContactListsPage from './pages/ContactListsPage.tsx';
import ContactListDetailPage from './pages/ContactListDetailPage.tsx';
import DFY from './pages/DFY.tsx';
import LinkedInDedupeTool from './pages/LinkedInDedupeTool.tsx';
import NewLinkedInIntentCampaignPage from './pages/NewLinkedInIntentCampaignPage.tsx';
import LinkedInIntentCampaignDetailPage from './pages/LinkedInIntentCampaignDetailPage.tsx';
import CompetitorAnalysisTool from './pages/CompetitorAnalysisTool.tsx';
import OutboundLanding from './pages/OutboundLanding.tsx';
import IntentRadar from './pages/IntentRadar.tsx';
import AiSdrPage from './pages/AiSdrPage.tsx';
import SuperAdmin from './pages/SuperAdmin.tsx';
import InternalTasksPage from './pages/InternalTasksPage.tsx';
import CreateLinkedInPost from './pages/CreateLinkedInPost.tsx';
import ApiTokensPage from './pages/ApiTokensPage.tsx';
import OpenClawGuidePage from './pages/OpenClawGuidePage.tsx';

function App() {
  return (
    <ToastProvider>
      <TestimonialToastProvider position="bottom-left" defaultDuration={9000} maxTestimonials={2}>
        <Router>
          <Routes>
            <Route path="/" element={<OutboundLanding />} />
            <Route path="/landing" element={<Landing />} />
            <Route path="/saas-landing" element={<SaasLanding />} />
            <Route path="/limited" element={<Limited />} />
            <Route path="/fb-offer" element={<FacebookAdsLanding />} />
            <Route path="/google-ads" element={<GoogleAdsLanding />} />
            <Route path="/outreach-engine" element={<OutreachEngine />} />
            <Route path="/out-engine" element={<OutEngine />} />
            <Route path="/ig-offer" element={<InstagramOffer />} />
            <Route path="/dfy" element={<DFY />} />
            <Route path="/outbound" element={<OutboundLanding />} />
            <Route path="/intent-radar" element={<IntentRadar />} />
            <Route path="/login" element={<Login />} />
            <Route path="/deprecated-dashboard" element={<ProtectedRoute><DashboardDump /></ProtectedRoute>} />
            <Route path="/hero-dashboard" element={<ProtectedRoute><NewDashboardDump /></ProtectedRoute>} />
            {/*<Route path="/workflows" element={<ProtectedRoute><WorkflowCanvas /></ProtectedRoute>} />*/}
            {/*<Route path="/workflows/new" element={<ProtectedRoute><WorkflowEditor /></ProtectedRoute>} />*/}
            {/*<Route path="/workflows/:id/edit" element={<ProtectedRoute><WorkflowEditor /></ProtectedRoute>} />*/}
            <Route path="/workflows" element={<ProtectedRoute><InfiniteOutreachDashboard /></ProtectedRoute>} />
            <Route path="/workflows/new" element={<ProtectedRoute><InfiniteOutreachDashboard /></ProtectedRoute>} />
            <Route path="/workflows/:id/edit" element={<ProtectedRoute><InfiniteOutreachDashboard /></ProtectedRoute>} />
            <Route path="/ai-sdr" element={<ProtectedRoute><AiSdrPage /></ProtectedRoute>} />
            <Route path="/create-post" element={<ProtectedRoute><CreateLinkedInPost /></ProtectedRoute>} />
            <Route path="/settings/api-tokens" element={<ProtectedRoute><ApiTokensPage /></ProtectedRoute>} />
            <Route path="/settings/openclaw-guide" element={<ProtectedRoute><OpenClawGuidePage /></ProtectedRoute>} />
            <Route path="/inbox" element={<ProtectedRoute><Inbox /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
            <Route path="/new-dash" element={<ProtectedRoute><NewDashboard /></ProtectedRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute><UnifiedDashboard /></ProtectedRoute>} />
            <Route path="/playbook-library" element={<ProtectedRoute><PlaybookLibrary /></ProtectedRoute>} />
            <Route path="/my-admin" element={<AdminRoute><MyAdminDashboard /></AdminRoute>} />
            <Route path="/super" element={<AdminRoute><SuperAdmin /></AdminRoute>} />
            <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
            <Route path="/billing" element={<ProtectedRoute><Billing /></ProtectedRoute>} />
            <Route path="/course/:courseId" element={<ProtectedRoute><Course /></ProtectedRoute>} />
            <Route path="/monitoring" element={<ProtectedRoute><MonitoringDashboard /></ProtectedRoute>} />
            <Route path="/monitoring/workflows/:id" element={<ProtectedRoute><WorkflowDetailView /></ProtectedRoute>} />
            <Route path="/infinite-outreach" element={<ProtectedRoute><InfiniteOutreachDashboard /></ProtectedRoute>} />
            <Route path="/infinite-outreach/:id" element={<ProtectedRoute><InfiniteOutreachDetailPage /></ProtectedRoute>} />
            <Route path="/tools/linkedin-dedupe" element={<ProtectedRoute><LinkedInDedupeTool /></ProtectedRoute>} />
            {/*<Route path="/tools/competitor-analysis" element={<ProtectedRoute><CompetitorAnalysisTool /></ProtectedRoute>} />*/}
            <Route path="/dashboard/contact-lists" element={<ProtectedRoute><UnifiedDashboard /></ProtectedRoute>} />
            <Route path="/dashboard/contact-lists/:id" element={<ProtectedRoute><UnifiedDashboard /></ProtectedRoute>} />
            <Route path="/dashboard/new-campaign" element={<ProtectedRoute><NewLinkedInIntentCampaignPage activePage="campaigns" setActivePage={() => {}} /></ProtectedRoute>} />
            <Route path="/dashboard/campaigns/:campaignId" element={<ProtectedRoute><LinkedInIntentCampaignDetailPage /></ProtectedRoute>} />
            <Route path="/internal/tasks" element={<ProtectedRoute><InternalTasksPage /></ProtectedRoute>} />
            <Route path="/success" element={<SuccessPage />} />
            {/*<Route path="/design-system" element={<DesignSystem />} />*/}
            <Route path="/cancel" element={<CancelPage />} />
          </Routes>
        </Router>
      </TestimonialToastProvider>
    </ToastProvider>
  );
}

// Admin route protection wrapper
function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuthState();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [checkingAdmin, setCheckingAdmin] = useState(true);

  useEffect(() => {
    const checkAdminStatus = async () => {
      if (!user) {
        setCheckingAdmin(false);
        return;
      }

      try {
        const { data: profile, error } = await supabase
          .from('user_profiles')
          .select('role')
          .eq('id', user.id)
          .single();

        if (!error && profile) {
          setIsAdmin(profile.role === 'admin');
        } else {
          setIsAdmin(false);
        }
      } catch (error) {
        console.error('Error checking admin status:', error);
        setIsAdmin(false);
      } finally {
        setCheckingAdmin(false);
      }
    };

    if (user) {
      checkAdminStatus();
    } else {
      setCheckingAdmin(false);
    }
  }, [user]);

  if (loading || checkingAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#121212]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0D47A1] mx-auto mb-4"></div>
          <p className="text-[#B0B0B0]">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#121212]">
        <div className="text-center">
          <h2 className="text-2xl text-white mb-4">Access Denied</h2>
          <p className="text-[#B0B0B0] mb-6">You do not have admin privileges to access this page.</p>
          <button
            onClick={() => window.location.href = '/dashboard'}
            className="px-6 py-2 bg-[#0D47A1] text-white rounded hover:bg-[#1565C0]"
          >
            Go to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

// Protected route component with onboarding guard
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuthState();
  const [checkingOnboarding, setCheckingOnboarding] = useState(true);
  const [onboardingCompleted, setOnboardingCompleted] = useState(true);
  const [postOnboardingCompleted, setPostOnboardingCompleted] = useState(true);
  const [userProfile, setUserProfile] = useState<any>(null);

  useEffect(() => {
    const checkOnboardingStatus = async () => {
      if (!user) {
        setCheckingOnboarding(false);
        return;
      }

      try {
        // Check URL parameters for payment/checkout success
        const urlParams = new URLSearchParams(window.location.search);
        const paymentStatus = urlParams.get('payment');
        const checkoutStatus = urlParams.get('checkout');

        if (paymentStatus === 'success' || checkoutStatus === 'success') {
          // Clean up URL
          window.history.replaceState({}, document.title, window.location.pathname);
          // Small delay to ensure webhook has processed
          await new Promise(resolve => setTimeout(resolve, 2000));
        }

        const { data: profile, error } = await supabase
          .from('user_profiles')
          .select('onboarding_completed, post_onboarding, subscription_status, subscription_plan, full_name')
          .eq('id', user.id)
          .single();

        if (!error && profile) {
          setUserProfile(profile);
          setOnboardingCompleted(profile.onboarding_completed !== false);
          setPostOnboardingCompleted(profile.post_onboarding !== false);
        }
      } catch (error) {
        console.error('Error checking onboarding status:', error);
      } finally {
        setCheckingOnboarding(false);
      }
    };

    if (user) {
      checkOnboardingStatus().catch(error => {
        console.error('Failed to check onboarding status:', error);
        setCheckingOnboarding(false);
      });
    } else {
      setCheckingOnboarding(false);
    }
  }, [user]);

  // Show loading spinner while checking auth or onboarding
  if (loading || checkingOnboarding) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#121212]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0D47A1] mx-auto mb-4"></div>
          <p className="text-[#B0B0B0]">Loading...</p>
        </div>
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Show onboarding flow if not completed
  if (!onboardingCompleted && user) {
    const handleOnboardingComplete = async () => {
      setOnboardingCompleted(true);
      // Refresh the page to load dashboard
      window.location.reload();
    };

    return (
      <div className="min-h-screen bg-[#121212]">
        <OnboardingFlow
          userId={user.id}
          userProfile={userProfile}
          onComplete={handleOnboardingComplete}
        />
      </div>
    );
  }

  // Show post-onboarding flow if onboarding is completed but post-onboarding is not
  // if (onboardingCompleted && !postOnboardingCompleted && user && userProfile) {
  //   const handlePostOnboardingComplete = async () => {
  //     setPostOnboardingCompleted(true);
  //   };
  //
  //   const handlePostOnboardingDismiss = async () => {
  //     setPostOnboardingCompleted(true);
  //   };
  //
  //   return (
  //     <>
  //       {children}
  //       <PostOnboardingFlow
  //         userId={user.id}
  //         userProfile={userProfile}
  //         onComplete={handlePostOnboardingComplete}
  //         onDismiss={handlePostOnboardingDismiss}
  //       />
  //     </>
  //   );
  // }

  // User is authenticated and both onboarding flows are completed, show protected content
  return <>{children}</>;
}

export default App;
