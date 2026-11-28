import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  CheckCircle,
  Users,
  Zap,
  Flag,
  X,
  Loader2,
  Send,
  AlertTriangle
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../contexts/ToastContext';
import { supabase } from '../lib/supabase';
import DashboardPageLayout from '../components/DashboardPageLayout';
import SenderAccountSelector from '../components/SenderAccountSelector';
import SocialAccountForm from './components/SocialAccountForm';

interface NewLinkedInIntentCampaignPageProps {
  activePage: string;
  setActivePage: (page: string) => void;
  realCampaigns?: any[];
  realLeads?: any[];
  realScrapingCampaigns?: any[];
}

export default function NewLinkedInIntentCampaignPage({
  activePage,
  setActivePage,
  realCampaigns = [],
  realLeads = [],
  realScrapingCampaigns = []
}: NewLinkedInIntentCampaignPageProps) {
  const navigate = useNavigate();
  const { success: showSuccessToast, error: showErrorToast } = useToast();
  const [userId, setUserId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);

  // Campaign limit state
  const [limitCheck, setLimitCheck] = useState<{
    loading: boolean;
    limitReached: boolean;
    current: number;
    limit: number;
  }>({ loading: true, limitReached: false, current: 0, limit: 1 });

  // Step management
  const [currentStep, setCurrentStep] = useState(1);
  const [stepKey, setStepKey] = useState(0);

  // Social Account Form modal state
  const [showSocialAccountForm, setShowSocialAccountForm] = useState(false);
  const [senderAccountKey, setSenderAccountKey] = useState(0); // Key to force refresh

  // Dynamic total steps based on outreach enabled
  const getTotalSteps = () => {
    if (!formData.enableOutreach) return 3; // Skip objectives step if outreach disabled
    if (!formData.senderAccountId) return 3; // If outreach enabled but no sender account, show 3 steps
    return 4; // All steps visible
  };

  const steps = [
    { id: 1, title: 'Campaign Setup', description: 'Name your campaign' },
    { id: 2, title: 'Intent Signals', description: 'Configure buying signals' },
    { id: 3, title: 'Outreach Setup', description: 'Configure LinkedIn outreach' },
    { id: 4, title: 'Lead Qualification', description: 'ICP + qualification mode' }
  ];

  // Form data
  const [formData, setFormData] = useState({
    // Step 1: Campaign Name
    campaignName: '',

    // Step 2: Intent Signals
    trackKeywords: [] as string[],
    activeProfiles: true,
    recentJobChanges: true,
    companiesRaisedFunds: false,
    trackInfluencerProfiles: [] as string[],
    monitorCompetitorPages: [] as string[],

    // Step 3: Outreach Configuration
    enableOutreach: true, // Default ON
    senderAccountId: null as string | null,
    qualificationMode: 'quality' as 'volume' | 'quality', // Default: Quality (AI-based)
    qualificationContextSource: 'account' as 'account' | 'custom',
    qualificationContext: null as Record<string, string> | null,
    aiPersonalizationEnabled: true, // Default: AI personalization enabled
    aiPersonalizationPrompt: `You are a LinkedIn outreach specialist. Your job is to write a short, personalized LinkedIn connection request message.

Rules:
1. Keep the message under 300 characters (LinkedIn limit).
2. Start with the person's first name.
3. Be professional but warm - not salesy or generic.
4. Reference something specific from the person's profile (role, company, skills, recent work).
5. Don't mention you saw their engagement or that you're using AI.
6. End with a clear, low-friction reason to connect.
7. Never use filler phrases like "I came across your profile" or "I'd love to connect".
8. Write only the message - no subject line, no greeting prefix, no signature.
9. Use only plain ASCII characters - no em dashes, curly quotes, or special unicode punctuation.`,

    // Step 4: Campaign Objectives (CONDITIONAL - only if outreach enabled)
    painPoints: '',
    campaignGoal: 'conversations' as 'conversations' | 'bookings',
    offerDetails: '',
    valueProposition: '',
    keyMessaging: '',
    uniqueDifferentiators: '',

    // Dedup config
    dedupMode: 'all_contacted' as 'none' | 'all_contacted' | 'specific_campaigns',
    dedupExcludeCampaignIds: [] as string[],

    // Hidden: Advanced Settings (submitted with defaults, not shown in UI)
    maxPostsPerSourcePerRun: 50,
    maxCommentsPerPost: 100,
    maxReactionsPerPost: 100
  });

  // Temporary input states
  const [trackKeywordInput, setTrackKeywordInput] = useState('');
  const [influencerProfileInput, setInfluencerProfileInput] = useState('');
  const [competitorPageInput, setCompetitorPageInput] = useState('');

  // AI Test state
  const [testProfileUrl, setTestProfileUrl] = useState('');
  const [testResult, setTestResult] = useState<{ message: string; profile: any; characterCount: number; model: string } | null>(null);
  const [isTestingAI, setIsTestingAI] = useState(false);

  // Qualification context state (offer fields)
  const [qualificationDefaults, setQualificationDefaults] = useState<Record<string, string>>({});
  const [qualificationContextEditing, setQualificationContextEditing] = useState<Record<string, string>>({});
  const [isSavingDefaults, setIsSavingDefaults] = useState(false);
  const [isCustomContext, setIsCustomContext] = useState(false);

  // Existing campaigns for dedup multi-select
  const [existingCampaigns, setExistingCampaigns] = useState<{id: string, name: string}[]>([]);

  // CSV exclusion list (advanced dedup)
  const [showDedupAdvanced, setShowDedupAdvanced] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvColumns, setCsvColumns] = useState<string[]>([]);
  const [csvSelectedColumn, setCsvSelectedColumn] = useState('');
  const [csvParsedProfiles, setCsvParsedProfiles] = useState<string[]>([]);

  // ICP structured fields (parsed from icp_description JSON stored during onboarding)
  const [icpJobTitles, setIcpJobTitles] = useState<string[]>([]);
  const [icpIndustries, setIcpIndustries] = useState<string[]>([]);
  const [icpLocations, setIcpLocations] = useState<string[]>([]);
  const [icpCompanySizes, setIcpCompanySizes] = useState<string[]>([]);
  const [icpJobTitleInput, setIcpJobTitleInput] = useState('');
  const [icpIndustryInput, setIcpIndustryInput] = useState('');
  const [icpLocationInput, setIcpLocationInput] = useState('');
  const [icpCompanySizeInput, setIcpCompanySizeInput] = useState('');

  // Load user ID and check campaign limit
  useEffect(() => {
    const loadUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setUserId(session.user.id);

        // Check campaign limit
        try {
          const { data: subscription } = await supabase
            .from('subscriptions')
            .select('linkedin_intent_campaign_limit')
            .eq('user_id', session.user.id)
            .eq('status', 'active')
            .order('created_at', { ascending: false })
            .limit(1)
            .single();

          const campaignLimit = subscription?.linkedin_intent_campaign_limit ?? 1;

          const { count } = await supabase
            .from('linkedin_intent_campaigns')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', session.user.id)
            .in('status', ['active', 'draft']);

          const activeCampaignCount = count || 0;

          setLimitCheck({
            loading: false,
            limitReached: activeCampaignCount >= campaignLimit,
            current: activeCampaignCount,
            limit: campaignLimit
          });
        } catch (err) {
          console.error('Error checking campaign limit:', err);
          setLimitCheck(prev => ({ ...prev, loading: false }));
        }
      }
    };
    loadUser();
  }, []);

  const loadQualificationDefaults = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;

      const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';
      const response = await fetch(`${apiBaseUrl}/linkedin-intent/user/qualification-defaults`, {
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      });

      if (response.ok) {
        const data = await response.json();

        // Parse ICP fields into structured state (kept separate from the text offer fields)
        const icpRaw = data.icp_description;
        if (icpRaw) {
          let icpObj: Record<string, any> | null = null;
          if (typeof icpRaw === 'object' && !Array.isArray(icpRaw)) {
            icpObj = icpRaw;
          } else if (typeof icpRaw === 'string') {
            const t = icpRaw.trim();
            if (t.startsWith('{')) try { icpObj = JSON.parse(t); } catch { /* ignore */ }
          }
          if (icpObj) {
            setIcpJobTitles(Array.isArray(icpObj.targetJobTitles) ? icpObj.targetJobTitles : []);
            setIcpIndustries(Array.isArray(icpObj.targetIndustries) ? icpObj.targetIndustries : []);
            setIcpLocations(Array.isArray(icpObj.targetLocations) ? icpObj.targetLocations : []);
            setIcpCompanySizes(Array.isArray(icpObj.companySizes) ? icpObj.companySizes : []);
          }
        }

        // Normalize text fields (exclude icp_description — handled above)
        const { icp_description: _drop, ...rest } = data;
        const normalized = normalizeQualificationData(rest);
        setQualificationDefaults(normalized);
        setQualificationContextEditing(normalized);
      }
    } catch (err) {
      console.error('Error loading qualification defaults:', err);
    }
  };

  /**
   * Convert any JSON-serialized fields (like icp_description from onboarding) to plain text.
   */
  const normalizeQualificationData = (data: Record<string, any>): Record<string, string> => {
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(data)) {
      if (value == null) {
        result[key] = '';
      } else if (typeof value === 'string') {
        // Try to detect and parse JSON-encoded ICP objects
        const trimmed = value.trim();
        if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
          try {
            const parsed = JSON.parse(trimmed);
            result[key] = icpJsonToText(parsed);
          } catch {
            result[key] = value;
          }
        } else {
          result[key] = value;
        }
      } else if (typeof value === 'object') {
        // Already a parsed object (Supabase may return JSONB as object)
        result[key] = icpJsonToText(value);
      } else {
        result[key] = String(value);
      }
    }
    return result;
  };

  /**
   * Convert a structured ICP object from onboarding into a human-readable summary.
   * Handles both the onboarding ICP structure and arbitrary objects gracefully.
   */
  const icpJsonToText = (obj: Record<string, any>): string => {
    if (!obj || typeof obj !== 'object') return String(obj);

    const lines: string[] = [];

    const labelMap: Record<string, string> = {
      targetJobTitles: 'Job titles',
      targetLocations: 'Locations',
      targetIndustries: 'Industries',
      companyTypes: 'Company types',
      companySizes: 'Company sizes',
      excludedCompanies: 'Excluded companies',
      mandatoryKeywords: 'Required keywords',
      excludeServiceProviders: 'Exclude service providers',
      includeOpenToWork: 'Open to work only',
      skipIcpFiltering: null, // internal flag, skip
    };

    for (const [key, value] of Object.entries(obj)) {
      const label = key in labelMap ? labelMap[key] : key;
      if (label === null) continue; // skip internal flags

      if (Array.isArray(value)) {
        if (value.length > 0) {
          lines.push(`${label}: ${value.join(', ')}`);
        }
      } else if (typeof value === 'boolean') {
        if (value) lines.push(`${label}: Yes`);
      } else if (value !== null && value !== undefined && value !== '') {
        lines.push(`${label}: ${value}`);
      }
    }

    return lines.join('\n');
  };

  /** Convert ICP state arrays into a human-readable text string for AI context */
  const buildIcpText = () => {
    const lines: string[] = [];
    if (icpJobTitles.length > 0) lines.push(`Job titles: ${icpJobTitles.join(', ')}`);
    if (icpIndustries.length > 0) lines.push(`Industries: ${icpIndustries.join(', ')}`);
    if (icpLocations.length > 0) lines.push(`Locations: ${icpLocations.join(', ')}`);
    if (icpCompanySizes.length > 0) lines.push(`Company sizes: ${icpCompanySizes.join(', ')}`);
    return lines.join('\n');
  };

  const handleSaveAccountDefaults = async () => {
    try {
      setIsSavingDefaults(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('No session');

      const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';
      const response = await fetch(`${apiBaseUrl}/linkedin-intent/user/qualification-defaults`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          ...qualificationContextEditing,
          // Save ICP back as structured JSON so it can be parsed on next load
          icp_description: JSON.stringify({
            targetJobTitles: icpJobTitles,
            targetIndustries: icpIndustries,
            targetLocations: icpLocations,
            companySizes: icpCompanySizes,
          })
        })
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to save');
      }

      setQualificationDefaults({ ...qualificationContextEditing });
      showSuccessToast('Account defaults updated');
    } catch (err: any) {
      showErrorToast(err.message || 'Failed to save account defaults');
    } finally {
      setIsSavingDefaults(false);
    }
  };

  /** Add item to an ICP array, deduplicating and trimming */
  const addToIcpArray = (setter: React.Dispatch<React.SetStateAction<string[]>>, value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setter(prev => prev.includes(trimmed) ? prev : [...prev, trimmed]);
  };

  /** Remove item from an ICP array by index */
  const removeFromIcpArray = (setter: React.Dispatch<React.SetStateAction<string[]>>, index: number) => {
    setter(prev => prev.filter((_, i) => i !== index));
  };

  // Load qualification defaults when entering step 4
  useEffect(() => {
    if (currentStep === 4) {
      loadQualificationDefaults();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep]);

  // Fetch existing campaigns when specific_campaigns dedup mode is selected
  useEffect(() => {
    if (formData.dedupMode !== 'specific_campaigns') return;
    const fetchCampaigns = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) return;
        const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';
        const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns`, {
          headers: { 'Authorization': `Bearer ${session.access_token}` }
        });
        if (response.ok) {
          const data = await response.json();
          setExistingCampaigns((data || []).map((c: any) => ({ id: c.id, name: c.name })));
        }
      } catch (err) {
        console.error('Error fetching campaigns for dedup:', err);
      }
    };
    fetchCampaigns();
  }, [formData.dedupMode]);

  // Custom CSS for animations
  React.useEffect(() => {
    const style = document.createElement('style');
    style.textContent = `
      @keyframes fadeInUp {
        from {
          opacity: 0;
          transform: translateY(30px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }
      .animate-fadeInUp {
        animation: fadeInUp 0.5s ease-out forwards;
      }
    `;
    document.head.appendChild(style);
    return () => {
      document.head.removeChild(style);
    };
  }, []);

  const updateFormData = (updates: Partial<typeof formData>) => {
    setFormData(prev => ({ ...prev, ...updates }));
  };

  const nextStep = () => {
    // Validation
    if (currentStep === 1 && !formData.campaignName.trim()) {
      showErrorToast('Please enter a campaign name');
      return;
    }

    if (currentStep === 3 && formData.enableOutreach && !formData.senderAccountId) {
      showErrorToast('Please select a sender account or disable outreach');
      return;
    }

    const totalSteps = getTotalSteps();
    const nextStepNumber = currentStep + 1;

    // Skip step 4 (Campaign Goals) if outreach is disabled
    if (nextStepNumber === 4 && (!formData.enableOutreach || !formData.senderAccountId)) {
      handleComplete();
      return;
    }

    if (currentStep < totalSteps) {
      setCurrentStep(nextStepNumber);
      setStepKey(prev => prev + 1);
    } else {
      handleComplete();
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      const prevStepNumber = currentStep - 1;
      setCurrentStep(prevStepNumber);
      setStepKey(prev => prev + 1);
    }
  };

  // ---- CSV exclusion helpers ----
  const normalizeLinkedInProfile = (raw: string): string => {
    const trimmed = raw.trim();
    const match = trimmed.match(/linkedin\.com\/in\/([^/?#\s]+)/i);
    if (match) return match[1].toLowerCase().replace(/\/$/, '');
    return trimmed.toLowerCase().replace(/\/$/, '');
  };

  const handleCsvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setCsvFile(file);
    setCsvColumns([]);
    setCsvSelectedColumn('');
    setCsvParsedProfiles([]);
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      const lines = text.split(/\r?\n/).filter(l => l.trim());
      if (lines.length < 2) return;

      const header = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
      setCsvColumns(header);

      const autoCol = header.length === 1 ? header[0] : '';
      setCsvSelectedColumn(autoCol);
      if (autoCol) {
        parseProfilesFromCsv(lines, header, autoCol);
      }
    };
    reader.readAsText(file);
  };

  const parseProfilesFromCsv = (lines: string[], header: string[], colName: string) => {
    const colIdx = header.indexOf(colName);
    if (colIdx < 0) { setCsvParsedProfiles([]); return; }

    const profiles: string[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cells = lines[i].split(',').map(c => c.trim().replace(/^"|"$/g, ''));
      const val = cells[colIdx];
      if (val) {
        const normalized = normalizeLinkedInProfile(val);
        if (normalized) profiles.push(normalized);
      }
    }
    setCsvParsedProfiles(profiles);
  };

  const handleCsvColumnChange = (colName: string) => {
    setCsvSelectedColumn(colName);
    if (!csvFile) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      const lines = text.split(/\r?\n/).filter(l => l.trim());
      if (lines.length < 2) return;
      const header = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
      parseProfilesFromCsv(lines, header, colName);
    };
    reader.readAsText(csvFile);
  };
  // ---- End CSV exclusion helpers ----

  const handleComplete = async () => {
    try {
      setIsLoading(true);

      if (!userId) {
        throw new Error('No user session found');
      }

      // Get auth token
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error('No authentication token found');
      }

      // Get API base URL from environment
      const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';

      // Create campaign via API
      const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          name: formData.campaignName,
          description: qualificationContextEditing.pain_points || '',
          check_frequency_minutes: 60,
          max_post_age_days: 7,
          scoring_threshold: 50,
          auto_add_to_lead_list: false,
          max_posts_per_source_per_run: formData.maxPostsPerSourcePerRun,
          max_comments_per_post: formData.maxCommentsPerPost,
          max_reactions_per_post: formData.maxReactionsPerPost,
          // Outreach fields
          enable_outreach: formData.enableOutreach,
          sender_account_id: formData.senderAccountId,
          outreach_config: {
            auto_send_followup: false,
            followup_delay_days: 3,
            max_pending_invites: 100
          },
          // AI Personalization fields — use unified qualification context as source of truth
          ai_personalization_enabled: formData.aiPersonalizationEnabled,
          ai_personalization_prompt: formData.aiPersonalizationEnabled ? formData.aiPersonalizationPrompt : null,
          ai_personalization_config: {
            offer_details: qualificationContextEditing.offer_details || '',
            value_proposition: qualificationContextEditing.value_proposition || '',
            key_messaging: qualificationContextEditing.key_messaging || '',
            unique_differentiators: qualificationContextEditing.unique_differentiators || ''
          },
          // Campaign context
          pain_points: qualificationContextEditing.pain_points || '',
          campaign_goal: formData.campaignGoal,
          // Qualification fields
          qualification_mode: formData.qualificationMode,
          qualification_context_source: formData.qualificationContextSource,
          qualification_context: formData.qualificationContextSource === 'custom' ? {
            ...qualificationContextEditing,
            icp_description: buildIcpText()
          } : null,
          // Dedup config
          dedup_config: {
            mode: formData.dedupMode,
            exclude_campaign_ids: formData.dedupMode === 'specific_campaigns'
              ? formData.dedupExcludeCampaignIds
              : []
          }
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Failed to create campaign' }));
        throw new Error(errorData.error || 'Failed to create campaign');
      }

      const { campaign } = await response.json();

      // Add sources (keywords, influencer profiles, competitor pages)
      const sources = [];

      // Add keyword sources
      for (const keyword of formData.trackKeywords) {
        sources.push({
          source_type: 'keyword',
          source_value: keyword
        });
      }

      // Add influencer profile sources
      for (const profile of formData.trackInfluencerProfiles) {
        sources.push({
          source_type: 'influencer_profile',
          source_value: profile
        });
      }

      // Add company page sources
      for (const page of formData.monitorCompetitorPages) {
        sources.push({
          source_type: 'company_page',
          source_value: page
        });
      }

      // Add all sources
      for (const source of sources) {
        await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaign.id}/sources`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`
          },
          body: JSON.stringify(source)
        });
      }

      // Import CSV exclusion list if provided
      if (csvParsedProfiles.length > 0) {
        await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaign.id}/excluded-profiles`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`
          },
          body: JSON.stringify({ profiles: csvParsedProfiles })
        });
      }

      // Start the campaign automatically
      await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaign.id}/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        }
      });

      showSuccessToast('LinkedIn Intent campaign created and started successfully!');
      navigate('/dashboard', { state: { activePage: 'campaigns' } });
    } catch (error: any) {
      console.error('Error creating campaign:', error);
      showErrorToast(error.message || 'Failed to create campaign');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestAI = async () => {
    if (!testProfileUrl.trim()) {
      showErrorToast('Please enter a LinkedIn profile URL');
      return;
    }
    try {
      setIsTestingAI(true);
      setTestResult(null);

      const { data: { session } } = await supabase.auth.getSession();
      const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';

      const response = await fetch(`${apiBaseUrl}/linkedin-intent/test-ai-message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token}`
        },
        body: JSON.stringify({
          linkedin_profile_url: testProfileUrl,
          ai_personalization_prompt: formData.aiPersonalizationPrompt,
          campaign_name: formData.campaignName,
          pain_points: qualificationContextEditing.pain_points || '',
          offer_details: qualificationContextEditing.offer_details || '',
          value_proposition: qualificationContextEditing.value_proposition || '',
          key_messaging: qualificationContextEditing.key_messaging || '',
          unique_differentiators: qualificationContextEditing.unique_differentiators || ''
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate test message');
      }

      setTestResult(data);
    } catch (error: any) {
      showErrorToast(error.message || 'Failed to generate test message');
    } finally {
      setIsTestingAI(false);
    }
  };

  const addToArray = (field: keyof typeof formData, value: string) => {
    const currentArray = formData[field] as string[];
    if (value && !currentArray.includes(value)) {
      updateFormData({ [field]: [...currentArray, value] });
    }
  };

  const removeFromArray = (field: keyof typeof formData, index: number) => {
    updateFormData({
      [field]: (formData[field] as string[]).filter((_, i) => i !== index)
    });
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 1: // Campaign Setup
        return (
          <div key={stepKey} className="animate-fadeInUp max-w-2xl mx-auto space-y-8">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-[#F5F5F5] mb-3">Campaign Setup</h2>
              <p className="text-lg text-[#B0B0B0]">Name your LinkedIn Intent campaign</p>
            </div>

            <div className="space-y-6">
              {/* Campaign Name */}
              <div>
                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Campaign Name <span className="text-[#D32F2F]">*</span></label>
                <input
                  type="text"
                  value={formData.campaignName}
                  onChange={(e) => updateFormData({ campaignName: e.target.value })}
                  placeholder="e.g., Q1 2024 Intent Campaign"
                  className="w-full bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300"
                />
                <p className="text-sm text-[#808080] mt-2">Choose a descriptive name to identify this campaign</p>
              </div>
            </div>
          </div>
        );

      case 2: // Intent Signals (moved before Outreach)
        return (
          <div key={stepKey} className="animate-fadeInUp max-w-4xl mx-auto space-y-8">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-[#F5F5F5] mb-3">What GramFunnels will detect for you</h2>
              <p className="text-lg text-[#B0B0B0]">We've pre-selected the most relevant buying-intent signals for your business and ideal customer.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Engagement & Interest */}
              <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6">
                <div className="flex items-start space-x-3 mb-4">
                  <span className="text-2xl">🎯</span>
                  <div>
                    <h3 className="text-lg font-semibold text-[#F5F5F5]">Engagement & Interest</h3>
                    <p className="text-sm text-[#808080]">Find people who recently engaged with relevant content on LinkedIn</p>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Track Keywords</label>
                  <div className="flex space-x-2">
                    <input
                      type="text"
                      value={trackKeywordInput}
                      onChange={(e) => setTrackKeywordInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && trackKeywordInput.trim()) {
                          addToArray('trackKeywords', trackKeywordInput.trim());
                          setTrackKeywordInput('');
                        }
                      }}
                      placeholder="e.g., AI, sales automation"
                      className="flex-1 bg-[#121212] border-2 border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 text-sm"
                    />
                    <button
                      onClick={() => {
                        if (trackKeywordInput.trim()) {
                          addToArray('trackKeywords', trackKeywordInput.trim());
                          setTrackKeywordInput('');
                        }
                      }}
                      className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg font-semibold transition-all duration-300 text-sm"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {formData.trackKeywords.map((keyword, index) => (
                      <span key={index} className="inline-flex items-center bg-[#0D47A1]/20 text-[#0D47A1] px-3 py-1 rounded-full text-sm">
                        "{keyword}"
                        <button
                          onClick={() => removeFromArray('trackKeywords', index)}
                          className="ml-2 hover:text-[#1976D2]"
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* LinkedIn Profiles */}
              <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6">
                <div className="flex items-start space-x-3 mb-4">
                  <span className="text-2xl">👤</span>
                  <div>
                    <h3 className="text-lg font-semibold text-[#F5F5F5]">LinkedIn Profiles</h3>
                    <p className="text-sm text-[#808080]">Track people engaging with influencers and thought leaders in your niche</p>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Track Influencer Profiles</label>
                  <div className="flex space-x-2">
                    <input
                      type="text"
                      value={influencerProfileInput}
                      onChange={(e) => setInfluencerProfileInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && influencerProfileInput.trim()) {
                          addToArray('trackInfluencerProfiles', influencerProfileInput.trim());
                          setInfluencerProfileInput('');
                        }
                      }}
                      placeholder="https://linkedin.com/in/influencer-profile"
                      className="flex-1 bg-[#121212] border-2 border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 text-sm"
                    />
                    <button
                      onClick={() => {
                        if (influencerProfileInput.trim()) {
                          addToArray('trackInfluencerProfiles', influencerProfileInput.trim());
                          setInfluencerProfileInput('');
                        }
                      }}
                      className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg font-semibold transition-all duration-300 text-sm"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {formData.trackInfluencerProfiles.map((profile, index) => (
                      <span key={index} className="inline-flex items-center bg-[#0D47A1]/20 text-[#0D47A1] px-3 py-1 rounded-full text-sm max-w-full">
                        <span className="truncate max-w-[200px]">{profile}</span>
                        <button
                          onClick={() => removeFromArray('trackInfluencerProfiles', index)}
                          className="ml-2 hover:text-[#1976D2] flex-shrink-0"
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Competitor Engagement */}
              <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6">
                <div className="flex items-start space-x-3 mb-4">
                  <span className="text-2xl">🏢</span>
                  <div>
                    <h3 className="text-lg font-semibold text-[#F5F5F5]">Competitor Engagement</h3>
                    <p className="text-sm text-[#808080]">Track people following or interacting with competitors</p>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Monitor Competitor LinkedIn Pages</label>
                  <div className="flex space-x-2">
                    <input
                      type="text"
                      value={competitorPageInput}
                      onChange={(e) => setCompetitorPageInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && competitorPageInput.trim()) {
                          addToArray('monitorCompetitorPages', competitorPageInput.trim());
                          setCompetitorPageInput('');
                        }
                      }}
                      placeholder="https://linkedin.com/company/competitor"
                      className="flex-1 bg-[#121212] border-2 border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 text-sm"
                    />
                    <button
                      onClick={() => {
                        if (competitorPageInput.trim()) {
                          addToArray('monitorCompetitorPages', competitorPageInput.trim());
                          setCompetitorPageInput('');
                        }
                      }}
                      className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg font-semibold transition-all duration-300 text-sm"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {formData.monitorCompetitorPages.map((page, index) => (
                      <span key={index} className="inline-flex items-center bg-[#0D47A1]/20 text-[#0D47A1] px-3 py-1 rounded-full text-sm max-w-full">
                        <span className="truncate max-w-[200px]">{page}</span>
                        <button
                          onClick={() => removeFromArray('monitorCompetitorPages', index)}
                          className="ml-2 hover:text-[#1976D2] flex-shrink-0"
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Tip */}
            <div className="flex items-start space-x-2 text-sm text-[#808080]">
              <span className="text-[#0D47A1]">💡</span>
              <p>You can always add more intent signals later, so no pressure to pick everything now.</p>
            </div>
          </div>
        );

      case 3: // Outreach Setup (moved after Intent Signals)
        return (
          <div key={stepKey} className="animate-fadeInUp max-w-3xl mx-auto space-y-8">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-[#F5F5F5] mb-3">Outreach Configuration</h2>
              <p className="text-lg text-[#B0B0B0]">Automate LinkedIn connection requests to qualified leads</p>
            </div>

            <div className="space-y-8">
              {/* Enable Outreach Toggle */}
              <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <Send className="w-6 h-6 text-[#0D47A1]" />
                      <h3 className="text-lg font-semibold text-[#F5F5F5]">Enable LinkedIn Outreach</h3>
                    </div>
                    <p className="text-sm text-[#808080] mb-4">
                      Automatically send connection requests to qualified leads detected by this campaign. Safe, LinkedIn-compliant limits apply.
                    </p>
                    <div className="flex items-center space-x-3">
                      <button
                        onClick={() => updateFormData({ enableOutreach: !formData.enableOutreach })}
                        className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors ${
                          formData.enableOutreach ? 'bg-[#0D47A1]' : 'bg-[#2A2A2A]'
                        }`}
                      >
                        <span
                          className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform ${
                            formData.enableOutreach ? 'translate-x-7' : 'translate-x-1'
                          }`}
                        />
                      </button>
                      <span className="text-sm font-medium text-[#F5F5F5]">
                        {formData.enableOutreach ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sender Account Selection - Only show if outreach enabled */}
              {formData.enableOutreach && (
                <div>
                  <SenderAccountSelector
                    key={senderAccountKey}
                    selectedAccountId={formData.senderAccountId}
                    onChange={(accountId) => updateFormData({ senderAccountId: accountId })}
                    onConnectNew={() => setShowSocialAccountForm(true)}
                  />
                </div>
              )}

              {/* AI Personalization Toggle - Only show if outreach enabled */}
              {formData.enableOutreach && formData.senderAccountId && (
                <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-[#F5F5F5]">
                        AI-Powered Personalization
                      </h3>
                      <p className="text-sm text-[#808080] mt-1">
                        Use AI to craft personalized messages based on full LinkedIn profiles
                      </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.aiPersonalizationEnabled}
                        onChange={(e) => updateFormData({ aiPersonalizationEnabled: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-[#2A2A2A] peer-focus:ring-4 peer-focus:ring-[#0D47A1]/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0D47A1]"></div>
                    </label>
                  </div>

                  {formData.aiPersonalizationEnabled ? (
                    <div className="mt-4 space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                          Personalization Prompt
                        </label>
                        <textarea
                          value={formData.aiPersonalizationPrompt}
                          onChange={(e) => updateFormData({ aiPersonalizationPrompt: e.target.value })}
                          placeholder="Instructions for AI on how to write connection messages..."
                          className="w-full bg-[#0A0A0A] border-2 border-[#2A2A2A] rounded-lg px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 font-mono text-sm"
                          rows={8}
                        />
                        <p className="text-xs text-[#808080] mt-2">
                          This prompt is sent as the system message to Claude Sonnet 4.5. The lead's full LinkedIn profile and your campaign context are provided automatically.
                        </p>
                      </div>

                      <div className="bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg p-4">
                        <div className="flex items-start">
                          <div className="text-[#0D47A1] mr-3">i</div>
                          <div className="text-sm text-[#B0B0B0]">
                            <p className="font-medium text-[#F5F5F5] mb-1">How it works:</p>
                            <ul className="list-disc list-inside space-y-1">
                              <li>Fetches full LinkedIn profile for each lead (experience, skills, education)</li>
                              <li>Claude Sonnet 4.5 generates a unique message per lead using your prompt</li>
                              <li>If AI fails for a lead, the connection request is sent without a message</li>
                            </ul>
                          </div>
                        </div>
                      </div>

                      {/* Test AI Message */}
                      <div className="border-t border-[#2A2A2A] pt-4">
                        <h4 className="text-sm font-semibold text-[#F5F5F5] mb-2">Test Your Prompt</h4>
                        <p className="text-xs text-[#808080] mb-3">
                          Paste a LinkedIn profile URL to preview what the AI would generate
                        </p>

                        <div className="flex space-x-2 mb-3">
                          <input
                            type="text"
                            value={testProfileUrl}
                            onChange={(e) => setTestProfileUrl(e.target.value)}
                            placeholder="https://linkedin.com/in/example-profile"
                            className="flex-1 bg-[#0A0A0A] border-2 border-[#2A2A2A] rounded-lg px-4 py-2.5 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 text-sm"
                          />
                          <button
                            onClick={handleTestAI}
                            disabled={isTestingAI || !testProfileUrl.trim()}
                            className="px-5 py-2.5 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg font-semibold transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 text-sm"
                          >
                            {isTestingAI ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Generating...</span>
                              </>
                            ) : (
                              <span>Test</span>
                            )}
                          </button>
                        </div>

                        {testResult && (
                          <div className="bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg p-4 space-y-3">
                            <div>
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-medium text-[#808080] uppercase tracking-wide">Generated Message</span>
                                <span className="text-xs text-[#808080]">{testResult.characterCount}/300 chars</span>
                              </div>
                              <p className="text-[#F5F5F5] text-sm leading-relaxed bg-[#121212] rounded-lg p-3 border border-[#2A2A2A]">
                                {testResult.message}
                              </p>
                            </div>
                            <div>
                              <span className="text-xs font-medium text-[#808080] uppercase tracking-wide">Profile Detected</span>
                              <p className="text-sm text-[#B0B0B0] mt-1">
                                {testResult.profile.first_name} {testResult.profile.last_name}
                                {testResult.profile.current_position && ` - ${testResult.profile.current_position}`}
                                {testResult.profile.current_company && ` at ${testResult.profile.current_company}`}
                              </p>
                            </div>
                            {/*<p className="text-xs text-[#808080]">*/}
                            {/*  Model: {testResult.model}*/}
                            {/*</p>*/}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg p-4">
                      <div className="flex items-start">
                        <div className="text-yellow-500 mr-3">!</div>
                        <div className="text-sm text-[#B0B0B0]">
                          <p className="font-medium text-[#F5F5F5] mb-1">No message mode</p>
                          <p>Connection requests will be sent without a message. LinkedIn still allows this, and some users prefer the clean approach.</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Contact Deduplication - Only show if outreach enabled and sender account selected */}
              {formData.enableOutreach && formData.senderAccountId && (
                <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-[#F5F5F5] mb-1">Contact Deduplication</h3>
                  <p className="text-sm text-[#808080] mb-5">Prevent contacting people you've already reached out to from another campaign</p>

                  <div className="space-y-3">
                    {/* None */}
                    <button
                      onClick={() => updateFormData({ dedupMode: 'none' })}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all duration-200 ${
                        formData.dedupMode === 'none'
                          ? 'border-[#0D47A1] bg-[#0D47A1]/10'
                          : 'border-[#2A2A2A] hover:border-[#0D47A1]/40'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
                          formData.dedupMode === 'none' ? 'border-[#0D47A1]' : 'border-[#808080]'
                        }`}>
                          {formData.dedupMode === 'none' && <div className="w-2 h-2 rounded-full bg-[#0D47A1]" />}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-[#F5F5F5]">No deduplication</div>
                          <div className="text-xs text-[#808080] mt-0.5">Same person can receive requests from multiple campaigns</div>
                        </div>
                      </div>
                    </button>

                    {/* All contacted */}
                    <button
                      onClick={() => updateFormData({ dedupMode: 'all_contacted' })}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all duration-200 ${
                        formData.dedupMode === 'all_contacted'
                          ? 'border-[#0D47A1] bg-[#0D47A1]/10'
                          : 'border-[#2A2A2A] hover:border-[#0D47A1]/40'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
                          formData.dedupMode === 'all_contacted' ? 'border-[#0D47A1]' : 'border-[#808080]'
                        }`}>
                          {formData.dedupMode === 'all_contacted' && <div className="w-2 h-2 rounded-full bg-[#0D47A1]" />}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-[#F5F5F5]">Skip anyone already contacted</span>
                            <span className="text-xs bg-[#0D47A1]/20 text-[#0D47A1] px-2 py-0.5 rounded-full">Default</span>
                          </div>
                          <div className="text-xs text-[#808080] mt-0.5">Skip across all your campaigns</div>
                        </div>
                      </div>
                    </button>

                    {/* Specific campaigns */}
                    <button
                      onClick={() => updateFormData({ dedupMode: 'specific_campaigns' })}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all duration-200 ${
                        formData.dedupMode === 'specific_campaigns'
                          ? 'border-[#0D47A1] bg-[#0D47A1]/10'
                          : 'border-[#2A2A2A] hover:border-[#0D47A1]/40'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
                          formData.dedupMode === 'specific_campaigns' ? 'border-[#0D47A1]' : 'border-[#808080]'
                        }`}>
                          {formData.dedupMode === 'specific_campaigns' && <div className="w-2 h-2 rounded-full bg-[#0D47A1]" />}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-[#F5F5F5]">Skip from specific campaigns</div>
                          <div className="text-xs text-[#808080] mt-0.5">Choose which campaigns to check for prior contact</div>
                        </div>
                      </div>
                    </button>

                    {/* Campaign checkbox list - only when specific_campaigns selected */}
                    {formData.dedupMode === 'specific_campaigns' && (
                      <div className="ml-7 mt-2 space-y-2">
                        {existingCampaigns.length === 0 ? (
                          <p className="text-sm text-[#808080]">No other campaigns found.</p>
                        ) : (
                          existingCampaigns.map((c) => (
                            <label key={c.id} className="flex items-center gap-3 cursor-pointer group">
                              <input
                                type="checkbox"
                                checked={formData.dedupExcludeCampaignIds.includes(c.id)}
                                onChange={(e) => {
                                  const ids = e.target.checked
                                    ? [...formData.dedupExcludeCampaignIds, c.id]
                                    : formData.dedupExcludeCampaignIds.filter(id => id !== c.id);
                                  updateFormData({ dedupExcludeCampaignIds: ids });
                                }}
                                className="w-4 h-4 rounded border-[#2A2A2A] bg-[#0A0A0A] text-[#0D47A1] focus:ring-[#0D47A1]/30"
                              />
                              <span className="text-sm text-[#B0B0B0] group-hover:text-[#F5F5F5] transition-colors">{c.name}</span>
                            </label>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  {/* Advanced: CSV exclusion list */}
                  <div className="mt-4 border-t border-[#2A2A2A] pt-4">
                    <button
                      type="button"
                      onClick={() => setShowDedupAdvanced(v => !v)}
                      className="flex items-center gap-2 text-sm text-[#808080] hover:text-[#F5F5F5] transition-colors"
                    >
                      <span className="text-xs">{showDedupAdvanced ? '▼' : '▶'}</span>
                      Advanced: upload exclusion list (CSV)
                    </button>
                    {showDedupAdvanced && (
                      <div className="mt-3 p-4 bg-[#0A0A0A] rounded-xl border border-[#2A2A2A] space-y-3">
                        <div>
                          <label className="block text-xs text-[#808080] mb-1">CSV file</label>
                          <input
                            type="file"
                            accept=".csv,text/csv"
                            onChange={handleCsvFileChange}
                            className="text-sm text-[#B0B0B0] file:mr-3 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-medium file:bg-[#0D47A1]/20 file:text-[#0D47A1] hover:file:bg-[#0D47A1]/30 cursor-pointer"
                          />
                        </div>
                        {csvColumns.length > 1 && (
                          <div>
                            <label className="block text-xs text-[#808080] mb-1">LinkedIn URL/username column</label>
                            <select
                              value={csvSelectedColumn}
                              onChange={(e) => handleCsvColumnChange(e.target.value)}
                              className="w-full bg-[#1A1A1A] border border-[#2A2A2A] rounded-md px-3 py-1.5 text-sm text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1]"
                            >
                              <option value="">Select column…</option>
                              {csvColumns.map(col => (
                                <option key={col} value={col}>{col}</option>
                              ))}
                            </select>
                          </div>
                        )}
                        {csvParsedProfiles.length > 0 && (
                          <p className="text-sm text-green-400">✓ {csvParsedProfiles.length} profiles detected</p>
                        )}
                        {csvFile && csvParsedProfiles.length === 0 && csvSelectedColumn && (
                          <p className="text-sm text-[#808080]">No valid profiles found in selected column.</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Info Box */}
              {formData.enableOutreach && (
                <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4">
                  <h4 className="text-sm font-semibold text-blue-400 mb-2">Safe Outreach Limits</h4>
                  <ul className="text-sm text-[#B0B0B0] space-y-1">
                    <li>• Max 20 connection requests per day (default)</li>
                    <li>• Business hours only (9am-6pm your timezone)</li>
                    <li>• 2-5 minute delays between requests (human-like behavior)</li>
                    <li>• Automatic health monitoring and cooldowns</li>
                    <li>• Idempotency: same lead won't be contacted twice</li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        );

      case 4: // Lead Qualification
        return (
          <div key={stepKey} className="animate-fadeInUp max-w-5xl mx-auto space-y-8">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-[#F5F5F5] mb-3">Lead Qualification</h2>
              <p className="text-lg text-[#B0B0B0]">Define who to target and how the AI should evaluate leads</p>
            </div>

            {/* Volume / Quality Mode Selector */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <button
                onClick={() => updateFormData({ qualificationMode: 'volume' })}
                className={`p-6 rounded-xl border-2 text-left transition-all duration-300 ${
                  formData.qualificationMode === 'volume'
                    ? 'border-[#0D47A1] bg-[#0D47A1]/10'
                    : 'border-[#2A2A2A] bg-[#1A1A1A] hover:border-[#0D47A1]/50'
                }`}
              >
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-2xl">⚡</span>
                  <div className="flex-1">
                    <div className="font-semibold text-[#F5F5F5]">Volume Mode</div>
                    <div className="text-xs text-[#808080]">Score-based filtering</div>
                  </div>
                  {formData.qualificationMode === 'volume' && (
                    <CheckCircle className="w-5 h-5 text-[#0D47A1]" />
                  )}
                </div>
                <p className="text-sm text-[#B0B0B0]">More leads, faster. Leads are qualified automatically by their intent score. No AI cost.</p>
              </button>

              <button
                onClick={() => updateFormData({ qualificationMode: 'quality' })}
                className={`p-6 rounded-xl border-2 text-left transition-all duration-300 ${
                  formData.qualificationMode === 'quality'
                    ? 'border-[#0D47A1] bg-[#0D47A1]/10'
                    : 'border-[#2A2A2A] bg-[#1A1A1A] hover:border-[#0D47A1]/50'
                }`}
              >
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-2xl">🎯</span>
                  <div className="flex-1">
                    <div className="font-semibold text-[#F5F5F5]">Quality Mode</div>
                    <div className="text-xs text-[#808080]">AI-evaluated leads</div>
                  </div>
                  {formData.qualificationMode === 'quality' && (
                    <CheckCircle className="w-5 h-5 text-[#0D47A1]" />
                  )}
                </div>
                <p className="text-sm text-[#B0B0B0]">AI evaluates each lead against your ICP. Higher precision, lower volume. Uses Claude Haiku.</p>
              </button>
            </div>

            {/* ICP + Offer context — only shown in Quality mode */}
            {formData.qualificationMode === 'quality' && (
              <>
                {/* Account defaults notice bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1A1A1A] border border-[#2A2A2A] rounded-xl px-5 py-3">
                  <div className="flex items-center gap-2 text-sm text-[#B0B0B0]">
                    <span className="text-[#0D47A1] font-bold">i</span>
                    {isCustomContext
                      ? 'Using campaign-specific settings'
                      : 'Pre-filled from your account defaults (onboarding)'}
                  </div>
                  <div className="flex items-center gap-3">
                    {isCustomContext && (
                      <button
                        onClick={() => {
                          setIsCustomContext(false);
                          updateFormData({ qualificationContextSource: 'account' });
                          setQualificationContextEditing({ ...qualificationDefaults });
                        }}
                        className="text-xs text-[#808080] hover:text-[#F5F5F5] underline transition-colors"
                      >
                        Revert to account defaults
                      </button>
                    )}
                    <button
                      onClick={handleSaveAccountDefaults}
                      disabled={isSavingDefaults}
                      className="text-xs px-3 py-1.5 rounded-lg bg-[#2A2A2A] hover:bg-[#3A3A3A] text-[#F5F5F5] transition-colors disabled:opacity-50 flex items-center gap-1.5"
                    >
                      {isSavingDefaults && <Loader2 className="w-3 h-3 animate-spin" />}
                      Update account defaults
                    </button>
                    {!isCustomContext && (
                      <button
                        onClick={() => {
                          setIsCustomContext(true);
                          updateFormData({ qualificationContextSource: 'custom' });
                        }}
                        className="text-xs px-3 py-1.5 rounded-lg bg-[#0D47A1]/20 hover:bg-[#0D47A1]/30 text-[#0D47A1] transition-colors"
                      >
                        Use different settings for this campaign
                      </button>
                    )}
                  </div>
                </div>

                {/* 2-column: ICP left, Offer right */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Left: ICP */}
                  <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6 space-y-5">
                    <div>
                      <h3 className="text-base font-semibold text-[#F5F5F5] mb-1">Who to target (ICP)</h3>
                      <p className="text-xs text-[#808080]">The AI uses this to determine if a lead matches your ideal customer profile.</p>
                    </div>

                    {/* Job Titles */}
                    <div>
                      <label className="block text-xs font-medium text-[#B0B0B0] mb-1.5">Job Titles</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={icpJobTitleInput}
                          onChange={(e) => setIcpJobTitleInput(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') { addToIcpArray(setIcpJobTitles, icpJobTitleInput); setIcpJobTitleInput(''); } }}
                          placeholder="e.g., VP of Sales"
                          className="flex-1 bg-[#121212] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] text-sm"
                        />
                        <button onClick={() => { addToIcpArray(setIcpJobTitles, icpJobTitleInput); setIcpJobTitleInput(''); }} className="px-3 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg text-sm">Add</button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {icpJobTitles.map((t, i) => (
                          <span key={i} className="inline-flex items-center bg-[#0D47A1]/20 text-[#7EB3FF] px-2.5 py-1 rounded-full text-xs">
                            {t}
                            <button onClick={() => removeFromIcpArray(setIcpJobTitles, i)} className="ml-1.5 hover:text-white"><X className="w-3 h-3" /></button>
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Industries */}
                    <div>
                      <label className="block text-xs font-medium text-[#B0B0B0] mb-1.5">Industries</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={icpIndustryInput}
                          onChange={(e) => setIcpIndustryInput(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') { addToIcpArray(setIcpIndustries, icpIndustryInput); setIcpIndustryInput(''); } }}
                          placeholder="e.g., SaaS, FinTech"
                          className="flex-1 bg-[#121212] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] text-sm"
                        />
                        <button onClick={() => { addToIcpArray(setIcpIndustries, icpIndustryInput); setIcpIndustryInput(''); }} className="px-3 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg text-sm">Add</button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {icpIndustries.map((t, i) => (
                          <span key={i} className="inline-flex items-center bg-[#0D47A1]/20 text-[#7EB3FF] px-2.5 py-1 rounded-full text-xs">
                            {t}
                            <button onClick={() => removeFromIcpArray(setIcpIndustries, i)} className="ml-1.5 hover:text-white"><X className="w-3 h-3" /></button>
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Locations */}
                    <div>
                      <label className="block text-xs font-medium text-[#B0B0B0] mb-1.5">Locations</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={icpLocationInput}
                          onChange={(e) => setIcpLocationInput(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') { addToIcpArray(setIcpLocations, icpLocationInput); setIcpLocationInput(''); } }}
                          placeholder="e.g., United States, UK"
                          className="flex-1 bg-[#121212] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] text-sm"
                        />
                        <button onClick={() => { addToIcpArray(setIcpLocations, icpLocationInput); setIcpLocationInput(''); }} className="px-3 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg text-sm">Add</button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {icpLocations.map((t, i) => (
                          <span key={i} className="inline-flex items-center bg-[#0D47A1]/20 text-[#7EB3FF] px-2.5 py-1 rounded-full text-xs">
                            {t}
                            <button onClick={() => removeFromIcpArray(setIcpLocations, i)} className="ml-1.5 hover:text-white"><X className="w-3 h-3" /></button>
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Company Sizes */}
                    <div>
                      <label className="block text-xs font-medium text-[#B0B0B0] mb-1.5">Company Sizes</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={icpCompanySizeInput}
                          onChange={(e) => setIcpCompanySizeInput(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') { addToIcpArray(setIcpCompanySizes, icpCompanySizeInput); setIcpCompanySizeInput(''); } }}
                          placeholder="e.g., 10-50, SMB, Enterprise"
                          className="flex-1 bg-[#121212] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] text-sm"
                        />
                        <button onClick={() => { addToIcpArray(setIcpCompanySizes, icpCompanySizeInput); setIcpCompanySizeInput(''); }} className="px-3 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg text-sm">Add</button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {icpCompanySizes.map((t, i) => (
                          <span key={i} className="inline-flex items-center bg-[#0D47A1]/20 text-[#7EB3FF] px-2.5 py-1 rounded-full text-xs">
                            {t}
                            <button onClick={() => removeFromIcpArray(setIcpCompanySizes, i)} className="ml-1.5 hover:text-white"><X className="w-3 h-3" /></button>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Right: Offer Context */}
                  <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6 space-y-5">
                    <div>
                      <h3 className="text-base font-semibold text-[#F5F5F5] mb-1">Your Offer</h3>
                      <p className="text-xs text-[#808080]">Helps the AI understand your solution and score leads against it.</p>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#B0B0B0] mb-1.5">Pain points you solve</label>
                      <textarea
                        value={qualificationContextEditing.pain_points || ''}
                        onChange={(e) => setQualificationContextEditing(prev => ({ ...prev, pain_points: e.target.value }))}
                        placeholder="e.g., Companies struggle with high CAC and manual outreach..."
                        rows={3}
                        className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] text-sm resize-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#B0B0B0] mb-1.5">What you're offering</label>
                      <textarea
                        value={qualificationContextEditing.offer_details || ''}
                        onChange={(e) => setQualificationContextEditing(prev => ({ ...prev, offer_details: e.target.value }))}
                        placeholder="e.g., AI-powered LinkedIn outreach automation..."
                        rows={2}
                        className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] text-sm resize-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#B0B0B0] mb-1.5">Value proposition</label>
                      <textarea
                        value={qualificationContextEditing.value_proposition || ''}
                        onChange={(e) => setQualificationContextEditing(prev => ({ ...prev, value_proposition: e.target.value }))}
                        placeholder="e.g., 10x faster pipeline with 3x higher conversion..."
                        rows={2}
                        className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] text-sm resize-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#B0B0B0] mb-1.5">Key messaging</label>
                      <textarea
                        value={qualificationContextEditing.key_messaging || ''}
                        onChange={(e) => setQualificationContextEditing(prev => ({ ...prev, key_messaging: e.target.value }))}
                        placeholder="e.g., Focus on ROI, ease of integration, proven results..."
                        rows={2}
                        className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] text-sm resize-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#B0B0B0] mb-1.5">Unique differentiators</label>
                      <textarea
                        value={qualificationContextEditing.unique_differentiators || ''}
                        onChange={(e) => setQualificationContextEditing(prev => ({ ...prev, unique_differentiators: e.target.value }))}
                        placeholder="e.g., Only solution with native LinkedIn integration, no setup fees..."
                        rows={2}
                        className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] text-sm resize-none"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Campaign Goal */}
            <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6">
              <label className="block text-sm font-semibold text-[#F5F5F5] mb-4">
                Primary campaign goal
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className={`flex items-start p-4 bg-[#121212] border-2 rounded-lg cursor-pointer hover:border-[#0D47A1] transition-colors ${formData.campaignGoal === 'conversations' ? 'border-[#0D47A1]' : 'border-[#2A2A2A]'}`}>
                  <input
                    type="radio"
                    value="conversations"
                    checked={formData.campaignGoal === 'conversations'}
                    onChange={(e) => updateFormData({ campaignGoal: e.target.value as 'conversations' | 'bookings' })}
                    className="mt-1"
                  />
                  <div className="ml-3">
                    <div className="text-[#F5F5F5] font-medium text-sm">Start Conversations</div>
                    <div className="text-xs text-[#808080]">Build relationships and gauge interest</div>
                  </div>
                </label>
                <label className={`flex items-start p-4 bg-[#121212] border-2 rounded-lg cursor-pointer hover:border-[#0D47A1] transition-colors ${formData.campaignGoal === 'bookings' ? 'border-[#0D47A1]' : 'border-[#2A2A2A]'}`}>
                  <input
                    type="radio"
                    value="bookings"
                    checked={formData.campaignGoal === 'bookings'}
                    onChange={(e) => updateFormData({ campaignGoal: e.target.value as 'conversations' | 'bookings' })}
                    className="mt-1"
                  />
                  <div className="ml-3">
                    <div className="text-[#F5F5F5] font-medium text-sm">Book Meetings</div>
                    <div className="text-xs text-[#808080]">Schedule demos or discovery calls</div>
                  </div>
                </label>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <>
      <DashboardPageLayout
        title="Create LinkedIn Intent Campaign"
        subtitle="Set up your targeting and goals"
        activePage={activePage}
        setActivePage={setActivePage}
        realCampaigns={realCampaigns}
        realLeads={realLeads}
        realScrapingCampaigns={realScrapingCampaigns}
      >
      {/* Campaign Limit Check */}
      {limitCheck.loading ? (
        <div className="max-w-7xl mx-auto pb-32">
          <div className="flex items-center justify-center py-24">
            <Loader2 className="w-8 h-8 animate-spin text-[#0D47A1]" />
          </div>
        </div>
      ) : limitCheck.limitReached ? (
        <div className="max-w-7xl mx-auto pb-32">
          <div className="max-w-lg mx-auto py-16">
            <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-2xl p-8 text-center">
              <div className="w-16 h-16 bg-yellow-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <AlertTriangle className="w-8 h-8 text-yellow-500" />
              </div>
              <h2 className="text-2xl font-bold text-[#F5F5F5] mb-3">Campaign Limit Reached</h2>
              <p className="text-[#B0B0B0] mb-6">
                You currently have {limitCheck.current} active campaign{limitCheck.current !== 1 ? 's' : ''} out of {limitCheck.limit} allowed.
                Please pause or delete an existing campaign before creating a new one, or upgrade your plan for more.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  onClick={() => navigate('/dashboard', { state: { activePage: 'campaigns' } })}
                  className="px-6 py-3 bg-[#2A2A2A] hover:bg-[#3A3A3A] text-[#F5F5F5] rounded-lg font-semibold transition-all duration-300"
                >
                  Manage Campaigns
                </button>
                <button
                  onClick={() => navigate('/billing')}
                  className="px-6 py-3 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg font-semibold transition-all duration-300"
                >
                  Upgrade Plan
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
      <div className="max-w-7xl mx-auto pb-32">
        {/* Progress Bar */}
        <div className="mb-12">
          <div className="flex items-center justify-between mb-8">
            {steps.map((step, index) => {
              // Hide step 4 (Campaign Goals) if outreach is disabled or no sender account
              if (step.id === 4 && (!formData.enableOutreach || !formData.senderAccountId)) {
                return null;
              }

              return (
                <div key={step.id} className="flex items-center flex-1">
                  <div className="flex flex-col items-center flex-1">
                    <div
                      className={`w-12 h-12 rounded-full flex items-center justify-center border-2 transition-all duration-300 shadow-lg ${
                        currentStep > step.id
                          ? 'bg-[#00C853] border-[#00C853] text-white shadow-[#00C853]/50'
                          : currentStep === step.id
                          ? 'bg-[#0D47A1] border-[#0D47A1] text-white shadow-[#0D47A1]/50'
                          : 'bg-[#2A2A2A] border-[#2A2A2A] text-[#808080]'
                      }`}
                    >
                      {currentStep > step.id ? (
                        <CheckCircle size={24} />
                      ) : (
                        <span className="text-base font-bold">{Math.ceil(step.id)}</span>
                      )}
                    </div>
                    <div className="mt-3 text-center">
                      <div className={`text-xs font-semibold ${
                        currentStep >= step.id ? 'text-[#F5F5F5]' : 'text-[#808080]'
                      }`}>
                        {step.title}
                      </div>
                      <div className="text-xs text-[#666] mt-1 hidden sm:block">
                        {step.description}
                      </div>
                    </div>
                  </div>
                  {index < steps.filter(s => s.id !== 4 || (formData.enableOutreach && formData.senderAccountId)).length - 1 && (
                    <div className={`h-0.5 flex-1 mx-4 transition-all duration-300 ${
                      currentStep > step.id ? 'bg-[#00C853]' : 'bg-[#2A2A2A]'
                    }`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Step Content */}
        <div className="mb-8">
          {renderStepContent()}
        </div>
      </div>

      {/* Fixed Navigation Buttons */}
      <div className="fixed bottom-0 lg:left-72 left-0 right-0 bg-[#1E1E1E] border-t border-[#2A2A2A] z-50">
        <div className="w-full px-6 py-4" style={{ paddingRight: '120px' }}>
          <div className="flex justify-between items-center">
            <button
              onClick={prevStep}
              disabled={currentStep === 1 || isLoading}
              className={`flex items-center gap-2 px-6 py-3 rounded-lg font-semibold transition-all duration-300 ${
                currentStep === 1 || isLoading
                  ? 'text-[#666] cursor-not-allowed opacity-50 bg-[#2A2A2A]'
                  : 'text-[#F5F5F5] bg-[#2A2A2A] hover:bg-[#3A3A3A]'
              }`}
            >
              <ArrowLeft size={20} />
              <span>Back</span>
            </button>

            <div className="flex items-center gap-3">
              <button
                onClick={nextStep}
                disabled={isLoading}
                className="flex items-center gap-2 px-6 py-3 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg font-semibold transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {(currentStep === getTotalSteps() || (currentStep === 3 && (!formData.enableOutreach || !formData.senderAccountId))) ? (
                  <>
                    {isLoading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>Creating...</span>
                      </>
                    ) : (
                      <>
                        <span>Complete Setup</span>
                        <CheckCircle size={20} />
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <span>Next Step</span>
                    <ArrowRight size={20} />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
        </>
        )}
    </DashboardPageLayout>

      {/* Social Account Form Modal */}
      <SocialAccountForm
        isOpen={showSocialAccountForm}
        onClose={() => setShowSocialAccountForm(false)}
        onSuccess={() => {
          setShowSocialAccountForm(false);
          setSenderAccountKey(prev => prev + 1); // Force refresh SenderAccountSelector
          showSuccessToast('LinkedIn account connected successfully!');
        }}
      />
    </>
  );
}
