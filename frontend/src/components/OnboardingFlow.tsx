import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  CheckCircle,
  Clock,
  Activity,
  Shield,
  Zap
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useToast } from '../contexts/ToastContext';
import { supabase } from '../lib/supabase';
import { API_BASE_URL } from '../config/api';

interface OnboardingFlowProps {
  userId: string;
  userProfile: {
    full_name?: string;
    [key: string]: any;
  };
  onComplete: () => void;
}

export default function OnboardingFlow({ userId, userProfile, onComplete }: OnboardingFlowProps) {
  const { success: showSuccessToast, error: showErrorToast } = useToast();
  const hasPaid = userProfile?.subscription_status === 'active' || userProfile?.subscription_status === 'trialing';
  // Custom CSS for range slider and animations
  React.useEffect(() => {
    const style = document.createElement('style');
    style.textContent = `
      .slider::-webkit-slider-thumb {
        appearance: none;
        height: 20px;
        width: 20px;
        border-radius: 50%;
        background: #0D47A1;
        cursor: pointer;
        border: 2px solid #ffffff;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
      }
      .slider::-moz-range-thumb {
        height: 20px;
        width: 20px;
        border-radius: 50%;
        background: #0D47A1;
        cursor: pointer;
        border: 2px solid #ffffff;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
      }
      .slider::-webkit-slider-track {
        background: #1A1A1A;
        border-radius: 5px;
      }
      .slider::-moz-range-track {
        background: #1A1A1A;
        border-radius: 5px;
      }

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

      @keyframes slideInFromRight {
        from {
          opacity: 0;
          transform: translateX(50px);
        }
        to {
          opacity: 1;
          transform: translateX(0);
        }
      }

      @keyframes scaleIn {
        from {
          opacity: 0;
          transform: scale(0.95);
        }
        to {
          opacity: 1;
          transform: scale(1);
        }
      }

      .step-content {
        animation: fadeInUp 0.6s ease-out;
      }

      .plan-card {
        animation: scaleIn 0.4s ease-out;
      }

      .plan-card:nth-child(1) {
        animation-delay: 0.1s;
        opacity: 0;
        animation-fill-mode: forwards;
      }

      .plan-card:nth-child(2) {
        animation-delay: 0.2s;
        opacity: 0;
        animation-fill-mode: forwards;
      }

      .plan-card:nth-child(3) {
        animation-delay: 0.3s;
        opacity: 0;
        animation-fill-mode: forwards;
      }

      .billing-toggle {
        animation: slideInFromRight 0.5s ease-out;
      }
    `;
    document.head.appendChild(style);
    return () => {
      document.head.removeChild(style);
    };
  }, []);
  const [currentStep, setCurrentStep] = useState(() => {
    const isPaid = userProfile?.subscription_status === 'active' || userProfile?.subscription_status === 'trialing';
    return isPaid ? 3 : 1;
  });
  const [stepKey, setStepKey] = useState(0); // For triggering re-animations
  const [loading, setLoading] = useState<string | null>(null);
  const [showCustomIndustry, setShowCustomIndustry] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisProgress, setAnalysisProgress] = useState(0);

  // ICP Mapping input states
  const [jobTitleInput, setJobTitleInput] = useState('');
  const [excludeCompanyInput, setExcludeCompanyInput] = useState('');
  const [keywordInput, setKeywordInput] = useState('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [customIndustryInput, setCustomIndustryInput] = useState('');
  const [customCompanyTypeInput, setCustomCompanyTypeInput] = useState('');

  // Intent Signals input states
  const [trackKeywordInput, setTrackKeywordInput] = useState('');
  const [influencerProfileInput, setInfluencerProfileInput] = useState('');
  const [competitorPageInput, setCompetitorPageInput] = useState('');

  // Form data state
  const [formData, setFormData] = useState({
    // Step 2: Website & Company Info
    website: '',
    websiteAnalyzed: false,
    companyName: '',
    industry: '',
    companyDescription: '',
    // Step 3: LinkedIn & Country
    country: '',
    // Step 5: ICP Mapping
    targetJobTitles: [] as string[],
    targetLocations: [] as string[],
    targetIndustries: [] as string[],
    companyTypes: [] as string[],
    companySizes: [] as string[],
    excludedCompanies: [] as string[],
    additionalCriteria: '',
    mandatoryKeywords: [] as string[],
    excludeServiceProviders: false,
    skipIcpFiltering: false,
    includeOpenToWork: false,
    // Step 6: Intent Signals
    trackKeywords: [] as string[],
    topActiveProfiles: true,
    recentJobChanges: true,
    companiesRaisedFunds: false,
    influencerProfiles: [] as string[],
    competitorPages: [] as string[],
    // Step 7: Objectives
    painPoints: '',
    campaignGoal: 'conversations' as 'conversations' | 'demos',
    offerDetails: '',
    valueProposition: '',
    keyMessaging: '',
    uniqueDifferentiators: '',
    // Legacy fields (kept for compatibility)
    targetAudience: '',
    dailyMessageGoal: 50,
    businessType: '',
    mainGoals: [] as string[],

    // Plan Selection (removed from onboarding)
    billingPeriod: 'yearly' as 'monthly' | 'yearly' | 'special',
    selectedPlan: 'growth',
    accountCount: 1, // Start at 1 account
  });

  const steps = [
    {
      id: 1,
      title: 'Welcome',
      subtitle: 'Let\'s get you set up',
      description: 'Get your outreach automation ready in just a few minutes'
    },
    {
      id: 2,
      title: 'Choose Your Plan',
      subtitle: 'Select the best plan for your needs',
      description: 'Start your automated outreach today'
    },
    {
      id: 3,
      title: 'Create your first AI campaign',
      subtitle: 'Enter your website',
      description: 'We\'ll use your website and AI to generate it automatically'
    },
    // {
    //   id: 4,
    //   title: 'Connect Your LinkedIn',
    //   subtitle: 'Link your account',
    //   description: 'Set up your LinkedIn connection for outreach (optional)'
    // },
    {
      id: 4,
      title: 'ICP Mapping',
      subtitle: 'Define your ideal customer',
      description: 'Tell us who you want to reach'
    },
    {
      id: 5,
      title: 'Intent Signals',
      subtitle: 'What GramFunnels will detect',
      description: 'We\'ve pre-selected the most relevant buying-intent signals'
    },
    {
      id: 6,
      title: 'Define Your Objectives',
      subtitle: 'Set your campaign goals',
      description: 'We\'ll craft your campaign around your goals'
    }
  ];

  // AI SDR Starter features ($99/mo)
  const starterFeatures = [
    '2 LinkedIn accounts included',
    '1 AI SDR account - fully automated prospecting',
    'AI-personalized outreach messaging',
    '100% brand safety - external infrastructure'
  ];

  // Done-For-You Full Intent Engine features ($500/mo)
  const doneForYouFeatures = [
    'Demand Surface mapping (300+ live intent signals)',
    'Full-scale automated intent interception',
    'Inbox management & warm handoffs',
    'Calls booked directly to your calendar',
    'Weekly intelligence reports & optimization',
    'Full setup refund if we don\'t deliver 20 calls'
  ];

  // Pricing for the 2 tiers
  const starterPrice = 99;
  const doneForYouPrice = 500;

  const goals = [
    { id: 'lead_generation', label: 'Generate more leads', icon: '📈' },
    { id: 'sales', label: 'Increase sales', icon: '💰' },
    { id: 'brand_awareness', label: 'Build brand awareness', icon: '🎭' },
    { id: 'network', label: 'Grow my network', icon: '🤝' },
    { id: 'recruiting', label: 'Recruit talent', icon: '👥' },
    { id: 'other', label: 'Other', icon: '🎯' }
  ];

  const industries = [
    // Technology & Software
    'SaaS / Software',
    'IT Services & Consulting',
    'Cybersecurity',
    'Cloud Computing',
    'AI / Machine Learning',
    'Web Development',
    'Mobile App Development',
    'Data Analytics',
    'DevOps / Infrastructure',
    'Blockchain / Web3',

    // Marketing & Creative
    'Marketing Agency',
    'Digital Marketing',
    'SEO / Content Marketing',
    'Social Media Marketing',
    'Advertising / PPC',
    'Branding & Design',
    'PR & Communications',
    'Video Production',
    'Graphic Design',
    'Copywriting',

    // Business Services
    'Consulting',
    'Business Coaching',
    'HR / Recruiting',
    'Staffing Agency',
    'Legal Services',
    'Accounting / Bookkeeping',
    'Tax Services',
    'Virtual Assistant Services',
    'Business Process Outsourcing',

    // Sales & Commerce
    'E-commerce',
    'Retail',
    'Wholesale / Distribution',
    'Dropshipping',
    'Amazon / Marketplace Seller',
    'B2B Sales',
    'Sales Training',

    // Finance & Insurance
    'Financial Services',
    'Investment / Wealth Management',
    'Banking',
    'Insurance',
    'Fintech',
    'Cryptocurrency',
    'Mortgage / Lending',

    // Real Estate
    'Real Estate',
    'Property Management',
    'Real Estate Investment',
    'Commercial Real Estate',
    'Real Estate Development',

    // Healthcare & Wellness
    'Healthcare',
    'Medical Devices',
    'Pharmaceuticals',
    'Mental Health Services',
    'Fitness / Gym',
    'Wellness / Spa',
    'Nutrition / Diet',
    'Telemedicine',
    'Dental',
    'Chiropractic',

    // Education & Training
    'Education',
    'Online Courses / E-learning',
    'Coaching / Mentoring',
    'Corporate Training',
    'Tutoring',
    'Test Prep',
    'Language Learning',

    // Manufacturing & Industrial
    'Manufacturing',
    'Industrial Equipment',
    'Automotive',
    'Aerospace',
    'Construction',
    'Architecture',
    'Engineering Services',

    // Media & Entertainment
    'Media & Entertainment',
    'Gaming',
    'Music',
    'Film / TV Production',
    'Publishing',
    'Podcasting',
    'Streaming / Content Creation',

    // Travel & Hospitality
    'Travel & Hospitality',
    'Hotels / Lodging',
    'Restaurants / Food Service',
    'Event Planning',
    'Tourism',
    'Airlines / Transportation',

    // Professional Services
    'Photography',
    'Interior Design',
    'Home Services',
    'Cleaning Services',
    'Landscaping',
    'Security Services',
    'Logistics / Shipping',

    // Other
    'Agriculture / Farming',
    'Energy / Utilities',
    'Environmental Services',
    'Non-profit / NGO',
    'Government / Public Sector',
    'Religious Organization',
    'Other'
  ];

  const countries = [
    'Afghanistan',
    'Albania',
    'Algeria',
    'Andorra',
    'Angola',
    'Antigua and Barbuda',
    'Argentina',
    'Armenia',
    'Australia',
    'Austria',
    'Azerbaijan',
    'Bahamas',
    'Bahrain',
    'Bangladesh',
    'Barbados',
    'Belarus',
    'Belgium',
    'Belize',
    'Benin',
    'Bhutan',
    'Bolivia',
    'Bosnia and Herzegovina',
    'Botswana',
    'Brazil',
    'Brunei',
    'Bulgaria',
    'Burkina Faso',
    'Burundi',
    'Cambodia',
    'Cameroon',
    'Canada',
    'Cape Verde',
    'Central African Republic',
    'Chad',
    'Chile',
    'China',
    'Colombia',
    'Comoros',
    'Congo (Brazzaville)',
    'Congo (Kinshasa)',
    'Costa Rica',
    'Croatia',
    'Cuba',
    'Cyprus',
    'Czech Republic',
    'Denmark',
    'Djibouti',
    'Dominica',
    'Dominican Republic',
    'East Timor',
    'Ecuador',
    'Egypt',
    'El Salvador',
    'Equatorial Guinea',
    'Eritrea',
    'Estonia',
    'Eswatini',
    'Ethiopia',
    'Fiji',
    'Finland',
    'France',
    'Gabon',
    'Gambia',
    'Georgia',
    'Germany',
    'Ghana',
    'Greece',
    'Grenada',
    'Guatemala',
    'Guinea',
    'Guinea-Bissau',
    'Guyana',
    'Haiti',
    'Honduras',
    'Hungary',
    'Iceland',
    'India',
    'Indonesia',
    'Iran',
    'Iraq',
    'Ireland',
    'Israel',
    'Italy',
    'Ivory Coast',
    'Jamaica',
    'Japan',
    'Jordan',
    'Kazakhstan',
    'Kenya',
    'Kiribati',
    'Kosovo',
    'Kuwait',
    'Kyrgyzstan',
    'Laos',
    'Latvia',
    'Lebanon',
    'Lesotho',
    'Liberia',
    'Libya',
    'Liechtenstein',
    'Lithuania',
    'Luxembourg',
    'Madagascar',
    'Malawi',
    'Malaysia',
    'Maldives',
    'Mali',
    'Malta',
    'Marshall Islands',
    'Mauritania',
    'Mauritius',
    'Mexico',
    'Micronesia',
    'Moldova',
    'Monaco',
    'Mongolia',
    'Montenegro',
    'Morocco',
    'Mozambique',
    'Myanmar',
    'Namibia',
    'Nauru',
    'Nepal',
    'Netherlands',
    'New Zealand',
    'Nicaragua',
    'Niger',
    'Nigeria',
    'North Korea',
    'North Macedonia',
    'Norway',
    'Oman',
    'Pakistan',
    'Palau',
    'Palestine',
    'Panama',
    'Papua New Guinea',
    'Paraguay',
    'Peru',
    'Philippines',
    'Poland',
    'Portugal',
    'Qatar',
    'Romania',
    'Russia',
    'Rwanda',
    'Saint Kitts and Nevis',
    'Saint Lucia',
    'Saint Vincent and the Grenadines',
    'Samoa',
    'San Marino',
    'Sao Tome and Principe',
    'Saudi Arabia',
    'Senegal',
    'Serbia',
    'Seychelles',
    'Sierra Leone',
    'Singapore',
    'Slovakia',
    'Slovenia',
    'Solomon Islands',
    'Somalia',
    'South Africa',
    'South Korea',
    'South Sudan',
    'Spain',
    'Sri Lanka',
    'Sudan',
    'Suriname',
    'Sweden',
    'Switzerland',
    'Syria',
    'Taiwan',
    'Tajikistan',
    'Tanzania',
    'Thailand',
    'Togo',
    'Tonga',
    'Trinidad and Tobago',
    'Tunisia',
    'Turkey',
    'Turkmenistan',
    'Tuvalu',
    'Uganda',
    'Ukraine',
    'United Arab Emirates',
    'United Kingdom',
    'United States',
    'Uruguay',
    'Uzbekistan',
    'Vanuatu',
    'Vatican City',
    'Venezuela',
    'Vietnam',
    'Yemen',
    'Zambia',
    'Zimbabwe'
  ];

  const targetLocationOptions = [
    'North America',
    'South America',
    'Europe',
    'Asia Pacific',
    'Middle East',
    'Africa',
    'United States',
    'United Kingdom',
    'Canada',
    'Australia',
    'Germany',
    'France',
    'India',
    'Singapore',
    'United Arab Emirates'
  ];

  const companyTypeOptions = [
    'Startup',
    'Private Company',
    'Public Company',
    'Non-Profit',
    'Government',
    'Educational Institution',
    'Self-Employed',
    'Partnership',
    'Other (Custom)'
  ];

  const companySizeOptions = [
    '1-10 employees',
    '11-50 employees',
    '51-200 employees',
    '201-500 employees',
    '501-1000 employees',
    '1001-5000 employees',
    '5001-10000 employees',
    '10001+ employees'
  ];


  const updateFormData = (field: string, value: string | number | string[] | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const toggleGoal = (goalId: string) => {
    setFormData(prev => ({
      ...prev,
      mainGoals: prev.mainGoals.includes(goalId)
        ? prev.mainGoals.filter(id => id !== goalId)
        : [...prev.mainGoals, goalId]
    }));
  };

  const handleAnalyzeWebsite = async () => {
    if (!formData.website) return;

    setIsAnalyzing(true);
    setAnalysisError(null);
    setAnalysisProgress(0);

    // Animate progress from 0 to 90% over 180 seconds (3 minutes - actual Apify time)
    const progressInterval = setInterval(() => {
      setAnalysisProgress((prev) => {
        if (prev >= 90) return 90; // Cap at 90% until complete
        return prev + 0.5; // Increment by 0.5% every second (90% / 180s = 0.5% per second)
      });
    }, 1000);

    try {
      const { data: { session } } = await supabase.auth.getSession();

      const response = await fetch(`${API_BASE_URL}/website-analysis/analyze`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session?.access_token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ url: formData.website })
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Analysis failed');
      }

      // Complete progress to 100%
      setAnalysisProgress(100);

      // Prefill form fields
      const { data } = result;

      // Step 2: Website & Company Info
      if (data.companyName) updateFormData('companyName', data.companyName);
      if (data.industry) updateFormData('industry', data.industry);
      if (data.companyDescription) updateFormData('companyDescription', data.companyDescription);

      // Step 5: ICP Mapping
      if (data.targetJobTitles?.length > 0) updateFormData('targetJobTitles', data.targetJobTitles);
      if (data.targetLocations?.length > 0) updateFormData('targetLocations', data.targetLocations);
      if (data.targetIndustries?.length > 0) updateFormData('targetIndustries', data.targetIndustries);
      if (data.companyTypes?.length > 0) updateFormData('companyTypes', data.companyTypes);
      if (data.companySizes?.length > 0) updateFormData('companySizes', data.companySizes);
      if (data.excludedCompaniesKeywords?.length > 0) updateFormData('excludedCompanies', data.excludedCompaniesKeywords);

      // Step 6: Intent Signals
      if (data.trackKeywords?.length > 0) updateFormData('trackKeywords', data.trackKeywords);

      // Step 7: Define Your Objectives (CRITICAL for AI message generation)
      if (data.painPoints) updateFormData('painPoints', data.painPoints);
      if (data.offerDetails) updateFormData('offerDetails', data.offerDetails);
      if (data.valueProposition) updateFormData('valueProposition', data.valueProposition);
      if (data.keyMessaging) updateFormData('keyMessaging', data.keyMessaging);
      if (data.uniqueDifferentiators) updateFormData('uniqueDifferentiators', data.uniqueDifferentiators);

      updateFormData('websiteAnalyzed', true);

      if (result.partial) {
        showSuccessToast(`Analysis complete! You may want to review: ${result.missing.join(', ')}`);
      } else {
        showSuccessToast('Website analyzed successfully!');
      }

    } catch (error) {
      console.error('Website analysis error:', error);
      setAnalysisProgress(0);
      setAnalysisError("Couldn't analyze your website. Please try again.");
      showErrorToast("Couldn't analyze your website — please try again.");
    } finally {
      clearInterval(progressInterval);
      setIsAnalyzing(false);
    }
  };


  const nextStep = async () => {
    if (currentStep < steps.length) {
      let next = currentStep + 1;
      // Skip plan selection (step 2) if user has already paid
      if (next === 2 && hasPaid) {
        next = 3;
      }
      setStepKey(prev => prev + 1); // Trigger re-animation
      setCurrentStep(next);
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      let prev = currentStep - 1;
      // Skip plan selection (step 2) if user has already paid
      if (prev === 2 && hasPaid) {
        prev = 1;
      }
      setStepKey(p => p + 1); // Trigger re-animation
      setCurrentStep(prev);
    }
  };

  const [isSaving, setIsSaving] = useState(false);

  const handleCompleteSetup = async () => {
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('user_profiles')
        .update({
          onboarding_completed: true,
          business_name: formData.companyName || null,
          target_industry: formData.industry || null,
          business_description: formData.companyDescription || null,
          icp_description: JSON.stringify({
            targetJobTitles: formData.targetJobTitles,
            targetLocations: formData.targetLocations,
            targetIndustries: formData.targetIndustries,
            companyTypes: formData.companyTypes,
            companySizes: formData.companySizes,
            excludedCompanies: formData.excludedCompanies,
            mandatoryKeywords: formData.mandatoryKeywords,
            excludeServiceProviders: formData.excludeServiceProviders,
            skipIcpFiltering: formData.skipIcpFiltering,
            includeOpenToWork: formData.includeOpenToWork,
          }),
          pain_points: formData.painPoints || null,
          value_proposition: formData.valueProposition || null,
          target_job_titles: formData.targetJobTitles,
          website_url: formData.website || null,
          campaign_goal: formData.campaignGoal || null,
          offer_details: formData.offerDetails || null,
          key_messaging: formData.keyMessaging || null,
          unique_differentiators: formData.uniqueDifferentiators || null,
          intent_signals: JSON.stringify({
            trackKeywords: formData.trackKeywords,
            topActiveProfiles: formData.topActiveProfiles,
            recentJobChanges: formData.recentJobChanges,
            companiesRaisedFunds: formData.companiesRaisedFunds,
            influencerProfiles: formData.influencerProfiles,
            competitorPages: formData.competitorPages,
          }),
        })
        .eq('id', userId);

      if (error) {
        console.error('Failed to save onboarding data:', error);
        showErrorToast('Failed to save your setup. Please try again.');
        return;
      }

      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
      });
      showSuccessToast('Setup complete! Welcome to GramFunnels.');
      onComplete();
    } catch (err) {
      console.error('Error completing setup:', err);
      showErrorToast('Something went wrong. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="text-center space-y-8">


            <div className="space-y-6">
              <h1 className="text-4xl sm:text-5xl font-bold text-[#F5F5F5] mb-6">
                Welcome {userProfile?.full_name?.split(' ')[0] || 'to GramFunnels'}! 👋
              </h1>
              <p className="text-xl text-[#B0B0B0] max-w-3xl mx-auto leading-relaxed">
                Let's intercept buyers while they're raising their hand on LinkedIn.
              </p>
              <p className="text-lg text-[#808080] max-w-3xl mx-auto leading-relaxed">
                GramFunnels monitors LinkedIn 24/7 for buying signals-competitor engagement, keyword discussions, new role announcements-
                <span className="text-[#00C853] font-semibold"> then strikes with precision outreach before your competition even knows they exist.</span>
              </p>

              {/* Safety Badge */}
              {/*<div className="flex items-center justify-center gap-2 py-2 px-4 rounded-lg mx-auto w-fit bg-[#1A1A1A] border border-[#00C853]/30 mt-6">*/}
              {/*  <CheckCircle size={16} className="text-[#00C853]" />*/}
              {/*  <span className="text-sm text-[#00C853] font-medium">*/}
              {/*    🔒 Your LinkedIn profile is never touched*/}
              {/*  </span>*/}
              {/*</div>*/}
            </div>

            {/*<div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto mt-12">*/}
            {/*  {[*/}
            {/*    { icon: Activity, title: 'Real-Time Monitoring', desc: '24/7 LinkedIn signal detection' },*/}
            {/*    { icon: Shield, title: 'Zero Risk', desc: 'External profiles only' },*/}
            {/*    { icon: Zap, title: 'Strike Fast', desc: 'Outreach within 24 hours' }*/}
            {/*  ].map((feature, index) => (*/}
            {/*    <div key={index} className="bg-[#1A1A1A] p-6 rounded-xl border border-[#2A2A2A]">*/}
            {/*      <feature.icon className="w-8 h-8 text-[#0D47A1] mx-auto mb-3" />*/}
            {/*      <h3 className="font-semibold text-[#F5F5F5] mb-2">{feature.title}</h3>*/}
            {/*      <p className="text-sm text-[#B0B0B0]">{feature.desc}</p>*/}
            {/*    </div>*/}
            {/*  ))}*/}
            {/*</div>*/}

            <button
              onClick={nextStep}
              className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-8 py-4 rounded-xl font-semibold text-lg transition-all duration-300 flex items-center space-x-2 mx-auto"
            >
              <span>Let's Get Started</span>
              <ArrowRight size={20} />
            </button>
          </div>
        );


      case 2:
        return (
          <div className="space-y-6">
            <div className="bg-[#1A1A1A] rounded-xl border border-[#2A2A2A] p-8">
              <h3 className="text-2xl font-semibold text-[#F5F5F5] mb-2 text-center">Validate First. Scale Second.</h3>
              <p className="text-[#B0B0B0] mb-8 text-center">Know your market wants what you're selling before you invest in infrastructure.</p>

              <div className="grid gap-8 lg:grid-cols-2 items-stretch">
                {/* AI SDR Starter */}
                <article className="relative overflow-hidden rounded-3xl border"
                  style={{
                    background: 'linear-gradient(150deg, rgba(25,118,210,0.12) 0%, rgba(25,118,210,0.02) 55%, rgba(18,18,18,0.6) 100%)',
                    borderColor: 'rgba(25,118,210,0.3)',
                    boxShadow: '0 25px 60px rgba(0,0,0,0.3)'
                  }}>
                  <div className="relative flex h-full flex-col p-8">
                    <span className="self-start rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em]"
                      style={{ backgroundColor: 'rgba(25,118,210,0.15)', color: '#0D47A1', border: '1px solid #0D47A1' }}>
                      Starter
                    </span>

                    <h3 className="mt-6 text-2xl font-bold text-[#F5F5F5]">
                      AI SDR Starter
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#B0B0B0]">
                      Automated outreach with AI-powered SDR infrastructure
                    </p>

                    <div className="mt-8">
                      <div className="flex items-baseline gap-2">
                        <span className="text-5xl font-bold text-[#F5F5F5]">$99</span>
                        <span className="text-sm text-[#B0B0B0]">/month</span>
                      </div>
                      <p className="mt-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#0D47A1]">
                        Always-On Outreach Engine
                      </p>
                    </div>

                    <ul className="mt-8 flex-1 space-y-4">
                      {starterFeatures.map((feature, index) => (
                        <li key={index} className="flex items-start gap-3">
                          <CheckCircle size={18} className="text-[#0D47A1] flex-shrink-0 mt-0.5" />
                          <span className="text-sm text-[#F5F5F5]">{feature}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-10">
                      <button
                        onClick={async () => {
                          setLoading('starter');
                          const trafficSource = sessionStorage.getItem('traffic_source') || localStorage.getItem('conversion_source') || 'onboarding';

                          const response = await fetch('/api/create-starter-checkout', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ userId, trafficSource }),
                          });
                          const data = await response.json();
                          if (data.url) window.location.href = data.url;
                          else setLoading(null);
                        }}
                        disabled={loading === 'starter'}
                        className="w-full rounded-xl py-4 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
                        style={{
                          backgroundColor: '#0D47A1',
                          color: '#F5F5F5',
                          boxShadow: '0 18px 45px rgba(13, 71, 161, 0.45)'
                        }}
                      >
                        {loading === 'starter' ? 'Loading...' : 'Get Started With Starter Plan'}
                        {/*{loading === 'starter' ? 'Loading...' : 'Try GramFunnels for Free'}*/}
                      </button>
                    </div>
                  </div>
                </article>

                {/* Done-For-You Full Intent Engine */}
                <article className="relative overflow-hidden rounded-3xl border"
                  style={{
                    background: 'linear-gradient(150deg, rgba(0,200,83,0.08) 0%, rgba(0,200,83,0.01) 55%, rgba(18,18,18,0.5) 100%)',
                    borderColor: 'rgba(0,200,83,0.3)',
                    boxShadow: '0 25px 60px rgba(0,0,0,0.3)'
                  }}>
                  <div className="relative flex h-full flex-col p-8">
                    <span className="self-start rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em]"
                      style={{ backgroundColor: 'rgba(0,200,83,0.15)', color: '#00C853', border: '1px solid #00C853' }}>
                      Done-For-You
                    </span>

                    <h3 className="mt-6 text-2xl font-bold text-[#F5F5F5]">
                      Full Intent Engine
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#B0B0B0]">
                      We handle everything - validation, outreach, and booked calls
                    </p>

                    <div className="mt-8">
                      <div className="flex items-baseline gap-2">
                        <span className="text-5xl font-bold text-[#F5F5F5]">$500</span>
                        <span className="text-sm text-[#B0B0B0]">/month</span>
                      </div>
                      <p className="mt-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#00C853]">
                        20 Booked Calls in 60 Days Guaranteed
                      </p>
                    </div>

                    <ul className="mt-8 flex-1 space-y-4">
                      {doneForYouFeatures.map((feature, index) => (
                        <li key={index} className="flex items-start gap-3">
                          <CheckCircle size={18} className="text-[#00C853] flex-shrink-0 mt-0.5" />
                          <span className={`text-sm ${feature.includes('Full setup refund') ? 'font-semibold text-[#00C853]' : 'text-[#F5F5F5]'}`}>{feature}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-10">
                      <button
                        onClick={() => { window.location.href = 'https://cal.com/gramfunnels/10-min-signal-calibration'; }}
                        className="w-full rounded-xl py-4 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5"
                        style={{
                          backgroundColor: '#00C853',
                          color: '#121212',
                          boxShadow: '0 12px 30px rgba(0,200,83,0.4)'
                        }}
                      >
                        Book a Strategy Session
                      </button>
                    </div>
                  </div>
                </article>
              </div>
            </div>

            {/*<div className="text-center pt-4">*/}
            {/*  <button*/}
            {/*    onClick={nextStep}*/}
            {/*    className="text-sm text-[#808080] hover:text-[#B0B0B0] transition-colors duration-200"*/}
            {/*  >*/}
            {/*    Skip for now*/}
            {/*  </button>*/}
            {/*</div>*/}
          </div>
        );

      case 3:
        return (
          <div className="max-w-2xl mx-auto space-y-8">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-[#F5F5F5] mb-3">Create your first AI campaign</h2>
              <p className="text-lg text-[#B0B0B0]">We'll use your website and AI to generate it automatically</p>
            </div>

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-[#F5F5F5] mb-3">Website</label>
                <div className="relative flex items-center">
                  <input
                    type="url"
                    value={formData.website}
                    onChange={(e) => updateFormData('website', e.target.value)}
                    placeholder="https://yourcompany.com"
                    className="w-full bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-5 py-4 pr-28 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300"
                  />
                  <button
                    onClick={handleAnalyzeWebsite}
                    disabled={!formData.website || isAnalyzing || formData.websiteAnalyzed}
                    className="absolute right-2 bg-[#0D47A1] hover:bg-[#1976D2] disabled:bg-[#2A2A2A] disabled:text-[#808080] text-white px-5 py-2 rounded-lg text-sm font-semibold transition-all duration-300"
                  >
                    {isAnalyzing ? (
                      <span className="flex items-center space-x-2">
                        <Clock size={16} className="animate-spin" />
                        <span>Analyzing...</span>
                      </span>
                    ) : formData.websiteAnalyzed ? (
                      'Analyzed'
                    ) : (
                      'Analyze'
                    )}
                  </button>
                </div>

                {/* Progress Bar */}
                {isAnalyzing && (
                  <div className="mt-3">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs text-[#B0B0B0]">Analyzing your website...</span>
                      <span className="text-xs text-[#B0B0B0] font-medium">{Math.round(analysisProgress)}%</span>
                    </div>
                    <div className="w-full bg-[#2A2A2A] rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-[#0D47A1] to-[#1976D2] h-full rounded-full transition-all duration-500 ease-out"
                        style={{ width: `${analysisProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {analysisError && (
                  <p className="text-sm text-yellow-400 mt-2">
                    {analysisError} Click <strong>Analyze</strong> to try again, or{' '}
                    <button
                      onClick={() => {
                        setAnalysisError(null);
                        updateFormData('websiteAnalyzed', true);
                      }}
                      className="underline hover:text-yellow-200 transition-colors"
                    >
                      continue manually
                    </button>
                    .
                  </p>
                )}
              </div>

              {!formData.websiteAnalyzed && (
                <div className="text-center">
                  <button
                    onClick={() => {
                      updateFormData('website', '');
                      updateFormData('websiteAnalyzed', true);
                    }}
                    className="text-sm text-[#808080] hover:text-[#B0B0B0] transition-colors duration-200"
                  >
                    I don't have a website
                  </button>
                </div>
              )}

              {/* Company Info Fields - Appear after analysis */}
              {formData.websiteAnalyzed && (
                <div className="space-y-5 pt-2" style={{ animation: 'fadeInUp 0.5s ease-out' }}>
                  <div>
                    <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Company Name</label>
                    <input
                      type="text"
                      value={formData.companyName}
                      onChange={(e) => updateFormData('companyName', e.target.value)}
                      placeholder="Your Company Name"
                      className="w-full bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-5 py-4 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Company Description</label>
                    <textarea
                      value={formData.companyDescription}
                      onChange={(e) => updateFormData('companyDescription', e.target.value)}
                      placeholder="Briefly describe what your company does..."
                      rows={3}
                      className="w-full bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-5 py-4 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 resize-none"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex space-x-4 pt-4">
              <button
                onClick={prevStep}
                className="flex-1 bg-[#2A2A2A] hover:bg-[#3A3A3A] text-[#F5F5F5] px-6 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center space-x-2"
              >
                <ArrowLeft size={20} />
                <span>Back</span>
              </button>
              <button
                onClick={nextStep}
                disabled={!formData.websiteAnalyzed}
                className="flex-1 bg-[#0D47A1] hover:bg-[#1976D2] disabled:bg-[#2A2A2A] disabled:text-[#808080] text-white px-6 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center space-x-2"
              >
                <span>Next Step</span>
                <ArrowRight size={20} />
              </button>
            </div>
          </div>
        );

      // case 4:
      //   return (
      //     <div className="max-w-2xl mx-auto space-y-8">
      //       <div className="text-center mb-8">
      //         <h2 className="text-3xl font-bold text-[#F5F5F5] mb-3">Connect Your LinkedIn</h2>
      //         <p className="text-lg text-[#B0B0B0]">Set up your LinkedIn connection for automated outreach</p>
      //       </div>
      //
      //       <div className="space-y-6">
      //         <div>
      //           <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Select your country</label>
      //           <p className="text-sm text-[#808080] mb-3">This helps us locate the best proxy server for your region</p>
      //           <select
      //             value={formData.country}
      //             onChange={(e) => updateFormData('country', e.target.value)}
      //             className="w-full bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-5 py-4 text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 appearance-none cursor-pointer"
      //             style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%23808080' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 16px center' }}
      //           >
      //             <option value="" disabled>Select your country</option>
      //             {countries.map((country) => (
      //               <option key={country} value={country}>{country}</option>
      //             ))}
      //           </select>
      //         </div>
      //
      //         {/* LinkedIn Connection Card */}
      //         <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6">
      //           <div className="flex items-center space-x-4 mb-4">
      //             <div className="w-12 h-12 bg-[#0A66C2] rounded-lg flex items-center justify-center">
      //               <svg className="w-7 h-7 text-white" fill="currentColor" viewBox="0 0 24 24">
      //                 <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
      //               </svg>
      //             </div>
      //             <div>
      //               <h3 className="text-lg font-semibold text-[#F5F5F5]">LinkedIn Account</h3>
      //               <p className="text-sm text-[#808080]">Connect your LinkedIn to start outreach</p>
      //             </div>
      //           </div>
      //           <p className="text-sm text-[#B0B0B0] mb-4">
      //             We use secure authentication to protect your credentials.
      //           </p>
      //           <div className="flex items-center space-x-2 text-sm text-[#00C853]">
      //             <CheckCircle size={16} />
      //             <span>Bank-level encryption</span>
      //           </div>
      //         </div>
      //       </div>
      //
      //       <div className="flex space-x-4 pt-4">
      //         <button
      //           onClick={prevStep}
      //           className="flex-1 bg-[#2A2A2A] hover:bg-[#3A3A3A] text-[#F5F5F5] px-6 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center space-x-2"
      //         >
      //           <ArrowLeft size={20} />
      //           <span>Back</span>
      //         </button>
      //         <button
      //           onClick={nextStep}
      //           className="flex-1 bg-[#0D47A1] hover:bg-[#1976D2] text-white px-6 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center space-x-2"
      //         >
      //           <span>Next Step</span>
      //           <ArrowRight size={20} />
      //         </button>
      //       </div>
      //
      //       <div className="text-center">
      //         <button
      //           onClick={nextStep}
      //           className="text-sm text-[#808080] hover:text-[#B0B0B0] transition-colors duration-200"
      //         >
      //           Skip for now
      //         </button>
      //       </div>
      //     </div>
      //   );

      case 4: // ICP Mapping (was case 5, adjusted after commenting out LinkedIn connection step)
        return (
          <div className="max-w-4xl mx-auto space-y-8">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-[#F5F5F5] mb-3">ICP Mapping</h2>
              <p className="text-lg text-[#B0B0B0]">Define your Ideal Customer Profile</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Target Job Titles */}
              <div>
                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Target Job Titles</label>
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={jobTitleInput}
                    onChange={(e) => setJobTitleInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && jobTitleInput.trim()) {
                        updateFormData('targetJobTitles', [...formData.targetJobTitles, jobTitleInput.trim()]);
                        setJobTitleInput('');
                      }
                    }}
                    placeholder="e.g., Sales Manager"
                    className="flex-1 bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300"
                  />
                  <button
                    onClick={() => {
                      if (jobTitleInput.trim()) {
                        updateFormData('targetJobTitles', [...formData.targetJobTitles, jobTitleInput.trim()]);
                        setJobTitleInput('');
                      }
                    }}
                    className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-5 py-3 rounded-xl font-semibold transition-all duration-300"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 mt-3">
                  {formData.targetJobTitles.map((title, index) => (
                    <span key={index} className="inline-flex items-center bg-[#0D47A1]/20 text-[#0D47A1] px-3 py-1 rounded-full text-sm">
                      {title}
                      <button
                        onClick={() => updateFormData('targetJobTitles', formData.targetJobTitles.filter((_, i) => i !== index))}
                        className="ml-2 hover:text-[#1976D2]"
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Target Industries */}
              <div>
                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Target Industries</label>
                <select
                  onChange={(e) => {
                    if (e.target.value === 'Other') {
                      // Show custom input field
                      e.target.value = '';
                    } else if (e.target.value && !formData.targetIndustries.includes(e.target.value)) {
                      updateFormData('targetIndustries', [...formData.targetIndustries, e.target.value]);
                      e.target.value = '';
                    }
                  }}
                  className="w-full bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 appearance-none cursor-pointer"
                  style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%23808080' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 16px center' }}
                >
                  <option value="">{formData.targetIndustries.length} selected</option>
                  {industries.filter(ind => ind !== 'Other').map((ind) => (
                    <option key={ind} value={ind} disabled={formData.targetIndustries.includes(ind)}>{ind}</option>
                  ))}
                  <option value="Other">Other (Custom)</option>
                </select>

                {/* Custom Industry Input */}
                <div className="flex space-x-2 mt-3">
                  <input
                    type="text"
                    value={customIndustryInput}
                    onChange={(e) => setCustomIndustryInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && customIndustryInput.trim()) {
                        if (!formData.targetIndustries.includes(customIndustryInput.trim())) {
                          updateFormData('targetIndustries', [...formData.targetIndustries, customIndustryInput.trim()]);
                        }
                        setCustomIndustryInput('');
                      }
                    }}
                    placeholder="Add custom industry..."
                    className="flex-1 bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300"
                  />
                  <button
                    onClick={() => {
                      if (customIndustryInput.trim() && !formData.targetIndustries.includes(customIndustryInput.trim())) {
                        updateFormData('targetIndustries', [...formData.targetIndustries, customIndustryInput.trim()]);
                        setCustomIndustryInput('');
                      }
                    }}
                    disabled={!customIndustryInput.trim()}
                    className="bg-[#0D47A1] hover:bg-[#1976D2] disabled:bg-[#2A2A2A] disabled:text-[#808080] text-white px-5 py-3 rounded-xl font-semibold transition-all duration-300"
                  >
                    Add
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 mt-3">
                  {formData.targetIndustries.map((ind, index) => (
                    <span key={index} className="inline-flex items-center bg-[#0D47A1]/20 text-[#0D47A1] px-3 py-1 rounded-full text-sm">
                      {ind}
                      <button
                        onClick={() => updateFormData('targetIndustries', formData.targetIndustries.filter((_, i) => i !== index))}
                        className="ml-2 hover:text-[#1976D2]"
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Company Types */}
              <div>
                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Company Types</label>
                <select
                  onChange={(e) => {
                    if (e.target.value === 'Other (Custom)') {
                      // Show custom input field
                      e.target.value = '';
                    } else if (e.target.value && !formData.companyTypes.includes(e.target.value)) {
                      updateFormData('companyTypes', [...formData.companyTypes, e.target.value]);
                      e.target.value = '';
                    }
                  }}
                  className="w-full bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 appearance-none cursor-pointer"
                  style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%23808080' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 16px center' }}
                >
                  <option value="">{formData.companyTypes.length} selected</option>
                  {companyTypeOptions.filter(type => type !== 'Other (Custom)').map((type) => (
                    <option key={type} value={type} disabled={formData.companyTypes.includes(type)}>{type}</option>
                  ))}
                  <option value="Other (Custom)">Other (Custom)</option>
                </select>

                {/* Custom Company Type Input */}
                <div className="flex space-x-2 mt-3">
                  <input
                    type="text"
                    value={customCompanyTypeInput}
                    onChange={(e) => setCustomCompanyTypeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && customCompanyTypeInput.trim()) {
                        if (!formData.companyTypes.includes(customCompanyTypeInput.trim())) {
                          updateFormData('companyTypes', [...formData.companyTypes, customCompanyTypeInput.trim()]);
                        }
                        setCustomCompanyTypeInput('');
                      }
                    }}
                    placeholder="Add custom company type..."
                    className="flex-1 bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300"
                  />
                  <button
                    onClick={() => {
                      if (customCompanyTypeInput.trim() && !formData.companyTypes.includes(customCompanyTypeInput.trim())) {
                        updateFormData('companyTypes', [...formData.companyTypes, customCompanyTypeInput.trim()]);
                        setCustomCompanyTypeInput('');
                      }
                    }}
                    disabled={!customCompanyTypeInput.trim()}
                    className="bg-[#0D47A1] hover:bg-[#1976D2] disabled:bg-[#2A2A2A] disabled:text-[#808080] text-white px-5 py-3 rounded-xl font-semibold transition-all duration-300"
                  >
                    Add
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 mt-3">
                  {formData.companyTypes.map((type, index) => (
                    <span key={index} className="inline-flex items-center bg-[#0D47A1]/20 text-[#0D47A1] px-3 py-1 rounded-full text-sm">
                      {type}
                      <button
                        onClick={() => updateFormData('companyTypes', formData.companyTypes.filter((_, i) => i !== index))}
                        className="ml-2 hover:text-[#1976D2]"
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Companies & Keywords to exclude */}
              <div>
                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Companies & Keywords to exclude</label>
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={excludeCompanyInput}
                    onChange={(e) => setExcludeCompanyInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && excludeCompanyInput.trim()) {
                        updateFormData('excludedCompanies', [...formData.excludedCompanies, excludeCompanyInput.trim()]);
                        setExcludeCompanyInput('');
                      }
                    }}
                    placeholder="e.g., Google"
                    className="flex-1 bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300"
                  />
                  <button
                    onClick={() => {
                      if (excludeCompanyInput.trim()) {
                        updateFormData('excludedCompanies', [...formData.excludedCompanies, excludeCompanyInput.trim()]);
                        setExcludeCompanyInput('');
                      }
                    }}
                    className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-5 py-3 rounded-xl font-semibold transition-all duration-300"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 mt-3">
                  {formData.excludedCompanies.map((company, index) => (
                    <span key={index} className="inline-flex items-center bg-[#0D47A1]/20 text-[#0D47A1] px-3 py-1 rounded-full text-sm">
                      {company}
                      <button
                        onClick={() => updateFormData('excludedCompanies', formData.excludedCompanies.filter((_, i) => i !== index))}
                        className="ml-2 hover:text-[#1976D2]"
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Advanced Filters Toggle */}
            <div className="text-center">
              <button
                onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                className="text-[#0D47A1] hover:text-[#1976D2] font-medium transition-colors duration-200"
              >
                Advanced filters {showAdvancedFilters ? '▲' : '▼'}
              </button>
            </div>

            {/* Advanced Filters Section */}
            {showAdvancedFilters && (
              <div className="space-y-6 pt-4" style={{ animation: 'fadeInUp 0.3s ease-out' }}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Company Sizes */}
                  <div>
                    <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Company Sizes</label>
                    <select
                      onChange={(e) => {
                        if (e.target.value && !formData.companySizes.includes(e.target.value)) {
                          updateFormData('companySizes', [...formData.companySizes, e.target.value]);
                        }
                        e.target.value = '';
                      }}
                      className="w-full bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 appearance-none cursor-pointer"
                      style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%23808080' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 16px center' }}
                    >
                      <option value="">{formData.companySizes.length} selected</option>
                      {companySizeOptions.map((size) => (
                        <option key={size} value={size} disabled={formData.companySizes.includes(size)}>{size}</option>
                      ))}
                    </select>
                    <div className="flex flex-wrap gap-2 mt-3">
                      {formData.companySizes.map((size, index) => (
                        <span key={index} className="inline-flex items-center bg-[#0D47A1]/20 text-[#0D47A1] px-3 py-1 rounded-full text-sm">
                          {size}
                          <button
                            onClick={() => updateFormData('companySizes', formData.companySizes.filter((_, i) => i !== index))}
                            className="ml-2 hover:text-[#1976D2]"
                          >
                            &times;
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Additional Criteria */}
                  <div>
                    <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Additional Criteria (Optional)</label>
                    <textarea
                      value={formData.additionalCriteria}
                      onChange={(e) => updateFormData('additionalCriteria', e.target.value)}
                      placeholder="Any additional criteria or specific requirements for your ideal customer. This will be sent to our AI Scoring system and used as a prompt to evaluate leads. e.g. specific sub-industries, cities to target, or..."
                      rows={4}
                      maxLength={200}
                      className="w-full bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 resize-none"
                    />
                    <p className="text-right text-sm text-[#808080] mt-1">{formData.additionalCriteria.length}/200</p>
                  </div>

                  {/* Checkboxes */}
                  <div className="space-y-4">
                    <label className="flex items-start space-x-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.excludeServiceProviders}
                        onChange={(e) => updateFormData('excludeServiceProviders', e.target.checked)}
                        className="mt-1 w-5 h-5 rounded border-2 border-[#2A2A2A] bg-[#1A1A1A] checked:bg-[#0D47A1] checked:border-[#0D47A1] cursor-pointer"
                      />
                      <div>
                        <span className="text-[#F5F5F5] font-medium">Exclude service providers, freelancers, and consultants</span>
                        <p className="text-sm text-[#808080]">Filter out agencies, consultants, and B2B service companies from your results</p>
                      </div>
                    </label>

                    <label className="flex items-start space-x-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.skipIcpFiltering}
                        onChange={(e) => updateFormData('skipIcpFiltering', e.target.checked)}
                        className="mt-1 w-5 h-5 rounded border-2 border-[#2A2A2A] bg-[#1A1A1A] checked:bg-[#0D47A1] checked:border-[#0D47A1] cursor-pointer"
                      />
                      <div>
                        <span className="text-[#F5F5F5] font-medium">Skip ICP Filtering & Scoring</span>
                        <p className="text-sm text-[#808080]">If checked, ICP filtering and scoring will be skipped for this agent, and all found leads will be added.</p>
                      </div>
                    </label>

                    <label className="flex items-start space-x-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.includeOpenToWork}
                        onChange={(e) => updateFormData('includeOpenToWork', e.target.checked)}
                        className="mt-1 w-5 h-5 rounded border-2 border-[#2A2A2A] bg-[#1A1A1A] checked:bg-[#0D47A1] checked:border-[#0D47A1] cursor-pointer"
                      />
                      <div>
                        <span className="text-[#F5F5F5] font-medium">Include Open to Work Profiles</span>
                        <p className="text-sm text-[#808080]">If not checked, profiles with "Open to Work" status will be excluded from the results.</p>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Preferred Keywords */}
                <div>
                  <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Preferred keywords</label>
                  <div className="flex space-x-2 max-w-md">
                    <input
                      type="text"
                      value={keywordInput}
                      onChange={(e) => setKeywordInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && keywordInput.trim()) {
                          updateFormData('mandatoryKeywords', [...formData.mandatoryKeywords, keywordInput.trim()]);
                          setKeywordInput('');
                        }
                      }}
                      placeholder="e.g., AI, Machine Learning, etc."
                      className="flex-1 bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300"
                    />
                    <button
                      onClick={() => {
                        if (keywordInput.trim()) {
                          updateFormData('mandatoryKeywords', [...formData.mandatoryKeywords, keywordInput.trim()]);
                          setKeywordInput('');
                        }
                      }}
                      className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-5 py-3 rounded-xl font-semibold transition-all duration-300"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {formData.mandatoryKeywords.map((keyword, index) => (
                      <span key={index} className="inline-flex items-center bg-[#0D47A1]/20 text-[#0D47A1] px-3 py-1 rounded-full text-sm">
                        {keyword}
                        <button
                          onClick={() => updateFormData('mandatoryKeywords', formData.mandatoryKeywords.filter((_, i) => i !== index))}
                          className="ml-2 hover:text-[#1976D2]"
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Tip */}
            <div className="flex items-start space-x-2 text-sm text-[#808080]">
              <span className="text-[#0D47A1]">💡</span>
              <p>Think of this ICP as your starting point. You'll be able to fine-tune it and stack extra filters later.</p>
            </div>

            <div className="flex space-x-4 pt-4">
              <button
                onClick={prevStep}
                className="flex-1 bg-[#2A2A2A] hover:bg-[#3A3A3A] text-[#F5F5F5] px-6 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center space-x-2"
              >
                <ArrowLeft size={20} />
                <span>Back</span>
              </button>
              <button
                onClick={nextStep}
                className="flex-1 bg-[#0D47A1] hover:bg-[#1976D2] text-white px-6 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center space-x-2"
              >
                <span>Next Step</span>
                <ArrowRight size={20} />
              </button>
            </div>

            <div className="text-center">
              <button
                onClick={nextStep}
                className="text-sm text-[#808080] hover:text-[#B0B0B0] transition-colors duration-200"
              >
                Skip for now
              </button>
            </div>
          </div>
        );

      case 5: // Intent Signals (was case 6, adjusted after commenting out LinkedIn connection step)
        return (
          <div className="max-w-4xl mx-auto space-y-8">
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
                          updateFormData('trackKeywords', [...formData.trackKeywords, trackKeywordInput.trim()]);
                          setTrackKeywordInput('');
                        }
                      }}
                      placeholder="e.g., AI, sales automation"
                      className="flex-1 bg-[#121212] border-2 border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 text-sm"
                    />
                    <button
                      onClick={() => {
                        if (trackKeywordInput.trim()) {
                          updateFormData('trackKeywords', [...formData.trackKeywords, trackKeywordInput.trim()]);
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
                          onClick={() => updateFormData('trackKeywords', formData.trackKeywords.filter((_, i) => i !== index))}
                          className="ml-2 hover:text-[#1976D2]"
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Change & Trigger Events */}
              {/*<div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6">*/}
              {/*  <div className="flex items-start space-x-3 mb-4">*/}
              {/*    <span className="text-2xl">⚡</span>*/}
              {/*    <div>*/}
              {/*      <h3 className="text-lg font-semibold text-[#F5F5F5]">Change & Trigger Events</h3>*/}
              {/*      <p className="text-sm text-[#808080]">Job changes, funding, and other signals that suggest buying intent</p>*/}
              {/*    </div>*/}
              {/*  </div>*/}
              {/*  <div className="space-y-3">*/}
              {/*    <label className="flex items-center space-x-3 cursor-pointer">*/}
              {/*      <input*/}
              {/*        type="checkbox"*/}
              {/*        checked={formData.topActiveProfiles}*/}
              {/*        onChange={(e) => updateFormData('topActiveProfiles', e.target.checked)}*/}
              {/*        className="w-5 h-5 rounded border-2 border-[#2A2A2A] bg-[#121212] checked:bg-[#0D47A1] checked:border-[#0D47A1] cursor-pointer"*/}
              {/*      />*/}
              {/*      <span className="text-[#F5F5F5]">Top 5% active profiles</span>*/}
              {/*    </label>*/}
              {/*    <label className="flex items-center space-x-3 cursor-pointer">*/}
              {/*      <input*/}
              {/*        type="checkbox"*/}
              {/*        checked={formData.recentJobChanges}*/}
              {/*        onChange={(e) => updateFormData('recentJobChanges', e.target.checked)}*/}
              {/*        className="w-5 h-5 rounded border-2 border-[#2A2A2A] bg-[#121212] checked:bg-[#0D47A1] checked:border-[#0D47A1] cursor-pointer"*/}
              {/*      />*/}
              {/*      <span className="text-[#F5F5F5]">Recent job changes (&lt; 90 days)</span>*/}
              {/*    </label>*/}
              {/*    <label className="flex items-center space-x-3 cursor-pointer">*/}
              {/*      <input*/}
              {/*        type="checkbox"*/}
              {/*        checked={formData.companiesRaisedFunds}*/}
              {/*        onChange={(e) => updateFormData('companiesRaisedFunds', e.target.checked)}*/}
              {/*        className="w-5 h-5 rounded border-2 border-[#2A2A2A] bg-[#121212] checked:bg-[#0D47A1] checked:border-[#0D47A1] cursor-pointer"*/}
              {/*      />*/}
              {/*      <span className="text-[#F5F5F5]">Companies that raised funds</span>*/}
              {/*    </label>*/}
              {/*  </div>*/}
              {/*</div>*/}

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
                          updateFormData('influencerProfiles', [...formData.influencerProfiles, influencerProfileInput.trim()]);
                          setInfluencerProfileInput('');
                        }
                      }}
                      placeholder="https://linkedin.com/in/influencer-profile"
                      className="flex-1 bg-[#121212] border-2 border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 text-sm"
                    />
                    <button
                      onClick={() => {
                        if (influencerProfileInput.trim()) {
                          updateFormData('influencerProfiles', [...formData.influencerProfiles, influencerProfileInput.trim()]);
                          setInfluencerProfileInput('');
                        }
                      }}
                      className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg font-semibold transition-all duration-300 text-sm"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {formData.influencerProfiles.map((profile, index) => (
                      <span key={index} className="inline-flex items-center bg-[#0D47A1]/20 text-[#0D47A1] px-3 py-1 rounded-full text-sm max-w-full">
                        <span className="truncate max-w-[200px]">{profile}</span>
                        <button
                          onClick={() => updateFormData('influencerProfiles', formData.influencerProfiles.filter((_, i) => i !== index))}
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
                          updateFormData('competitorPages', [...formData.competitorPages, competitorPageInput.trim()]);
                          setCompetitorPageInput('');
                        }
                      }}
                      placeholder="https://linkedin.com/company/competitor"
                      className="flex-1 bg-[#121212] border-2 border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 text-sm"
                    />
                    <button
                      onClick={() => {
                        if (competitorPageInput.trim()) {
                          updateFormData('competitorPages', [...formData.competitorPages, competitorPageInput.trim()]);
                          setCompetitorPageInput('');
                        }
                      }}
                      className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg font-semibold transition-all duration-300 text-sm"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {formData.competitorPages.map((page, index) => (
                      <span key={index} className="inline-flex items-center bg-[#0D47A1]/20 text-[#0D47A1] px-3 py-1 rounded-full text-sm max-w-full">
                        <span className="truncate max-w-[200px]">{page}</span>
                        <button
                          onClick={() => updateFormData('competitorPages', formData.competitorPages.filter((_, i) => i !== index))}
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

            <div className="flex space-x-4 pt-4">
              <button
                onClick={prevStep}
                className="flex-1 bg-[#2A2A2A] hover:bg-[#3A3A3A] text-[#F5F5F5] px-6 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center space-x-2"
              >
                <ArrowLeft size={20} />
                <span>Back</span>
              </button>
              <button
                onClick={nextStep}
                className="flex-1 bg-[#0D47A1] hover:bg-[#1976D2] text-white px-6 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center space-x-2"
              >
                <span>Next Step</span>
                <ArrowRight size={20} />
              </button>
            </div>

            <div className="text-center">
              <button
                onClick={nextStep}
                className="text-sm text-[#808080] hover:text-[#B0B0B0] transition-colors duration-200"
              >
                Skip for now
              </button>
            </div>
          </div>
        );

      case 6: // Define Your Objectives (was case 7, adjusted after commenting out LinkedIn connection step)
        return (
          <div className="max-w-2xl mx-auto space-y-8">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-[#F5F5F5] mb-3">Define Your Objectives</h2>
              <p className="text-lg text-[#B0B0B0]">Provide campaign context to help AI craft personalized messages</p>
            </div>

            <div className="space-y-6">
              {/* Pain Points */}
              <div>
                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                  What pain points does your offer solve? <span className="text-[#D32F2F]">*</span>
                </label>
                <textarea
                  value={formData.painPoints}
                  onChange={(e) => updateFormData('painPoints', e.target.value)}
                  placeholder="e.g., Our tool helps companies reduce customer acquisition costs by 40%"
                  rows={4}
                  className="w-full bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300"
                />
              </div>

              {/* Offer Details */}
              <div>
                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                  What are you offering? <span className="text-[#D32F2F]">*</span>
                </label>
                <textarea
                  value={formData.offerDetails}
                  onChange={(e) => updateFormData('offerDetails', e.target.value)}
                  placeholder="e.g., AI-powered sales automation platform that integrates with LinkedIn"
                  rows={3}
                  className="w-full bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300"
                />
                <p className="text-xs text-[#808080] mt-2">
                  Describe your product/service in simple terms
                </p>
              </div>

              {/* Value Proposition */}
              <div>
                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                  What's your unique value proposition?
                </label>
                <textarea
                  value={formData.valueProposition}
                  onChange={(e) => updateFormData('valueProposition', e.target.value)}
                  placeholder="e.g., 10x faster lead generation with 3x higher conversion rates"
                  rows={2}
                  className="w-full bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300"
                />
              </div>

              {/* Key Messaging */}
              <div>
                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                  Key messaging points to include
                </label>
                <textarea
                  value={formData.keyMessaging}
                  onChange={(e) => updateFormData('keyMessaging', e.target.value)}
                  placeholder="e.g., Focus on ROI, ease of integration, proven results with similar companies"
                  rows={3}
                  className="w-full bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300"
                />
                <p className="text-xs text-[#808080] mt-2">
                  AI will use these points to craft personalized messages
                </p>
              </div>

              {/* Unique Differentiators */}
              <div>
                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                  What makes you different from competitors?
                </label>
                <textarea
                  value={formData.uniqueDifferentiators}
                  onChange={(e) => updateFormData('uniqueDifferentiators', e.target.value)}
                  placeholder="e.g., Only solution with native LinkedIn integration, 24/7 support, no setup fees"
                  rows={2}
                  className="w-full bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300"
                />
              </div>

              {/* Campaign Goal */}
              <div>
                <label className="block text-sm font-medium text-[#F5F5F5] mb-3">
                  What's your primary campaign goal?
                </label>
                <div className="space-y-3">
                  <label
                    className={`flex items-start p-4 bg-[#1A1A1A] border-2 rounded-lg cursor-pointer hover:border-[#0D47A1] transition-colors ${
                      formData.campaignGoal === 'conversations'
                        ? 'border-[#0D47A1]'
                        : 'border-[#2A2A2A]'
                    }`}
                  >
                    <input
                      type="radio"
                      value="conversations"
                      checked={formData.campaignGoal === 'conversations'}
                      onChange={(e) => updateFormData('campaignGoal', e.target.value)}
                      className="mt-1"
                    />
                    <div className="ml-3">
                      <div className="text-[#F5F5F5] font-medium">Start Conversations</div>
                      <div className="text-sm text-[#808080]">Build relationships and gauge interest</div>
                    </div>
                  </label>
                  <label
                    className={`flex items-start p-4 bg-[#1A1A1A] border-2 rounded-lg cursor-pointer hover:border-[#0D47A1] transition-colors ${
                      formData.campaignGoal === 'demos'
                        ? 'border-[#0D47A1]'
                        : 'border-[#2A2A2A]'
                    }`}
                  >
                    <input
                      type="radio"
                      value="demos"
                      checked={formData.campaignGoal === 'demos'}
                      onChange={(e) => updateFormData('campaignGoal', e.target.value)}
                      className="mt-1"
                    />
                    <div className="ml-3">
                      <div className="text-[#F5F5F5] font-medium">Book Meetings</div>
                      <div className="text-sm text-[#808080]">Schedule demos or discovery calls</div>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            <div className="flex space-x-4 pt-4">
              <button
                onClick={prevStep}
                className="flex-1 bg-[#2A2A2A] hover:bg-[#3A3A3A] text-[#F5F5F5] px-6 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center space-x-2"
              >
                <ArrowLeft size={20} />
                <span>Back</span>
              </button>
              <button
                onClick={handleCompleteSetup}
                disabled={isSaving}
                className="flex-1 bg-[#00C853] hover:bg-[#00E676] text-white px-6 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span>{isSaving ? 'Saving...' : 'Complete Setup'}</span>
                <CheckCircle size={20} />
              </button>
            </div>

            <div className="text-center">
              <button
                onClick={handleCompleteSetup}
                disabled={isSaving}
                className="text-sm text-[#808080] hover:text-[#B0B0B0] transition-colors duration-200 disabled:opacity-50"
              >
                Skip for now
              </button>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-[#121212] overflow-y-auto">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Progress Bar */}
        <div className="mb-12">
          <div className="flex items-center justify-between mb-6">
            {steps.map((step, index) => (
              <div key={step.id} className="flex items-center">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${
                  currentStep > step.id
                    ? 'bg-[#00C853] border-[#00C853] text-white'
                    : currentStep === step.id
                    ? 'bg-[#0D47A1] border-[#0D47A1] text-white'
                    : 'bg-[#2A2A2A] border-[#2A2A2A] text-[#808080]'
                }`}>
                  {currentStep > step.id ? (
                    <CheckCircle size={20} />
                  ) : (
                    <span className="text-sm font-semibold">{step.id}</span>
                  )}
                </div>
                {index < steps.length - 1 && (
                  <div className={`w-20 h-0.5 mx-4 transition-all duration-300 ${
                    currentStep > step.id ? 'bg-[#00C853]' : 'bg-[#2A2A2A]'
                  }`} />
                )}
              </div>
            ))}
          </div>

          <div className="text-center">
            <h3 className="text-lg font-semibold text-[#F5F5F5] mb-1">
              {steps[currentStep - 1]?.title}
            </h3>
            <p className="text-sm text-[#B0B0B0]">
              {steps[currentStep - 1]?.description}
            </p>
          </div>
        </div>

        {/* Step Content */}
        <div className="min-h-[600px] flex items-center justify-center">
          <div key={stepKey} className="step-content w-full">
            {renderStepContent()}
          </div>
        </div>
      </div>
    </div>
  );
}