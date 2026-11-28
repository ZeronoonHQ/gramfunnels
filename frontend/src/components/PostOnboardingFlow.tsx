import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  CheckCircle,
  Shield,
  Eye,
  EyeOff,
  Settings,
  Users,
  Key,
  Cookie,
  Globe,
  Instagram,
  Twitter,
  Loader2,
  AlertTriangle,
  Info,
  X
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useToast } from '../contexts/ToastContext';
import { supabase } from '../lib/supabase';
import { API_BASE_URL } from '../config/api';
import { checkAccountLimits, getAccountLimitMessage, type AccountLimitCheck } from '../utils/accountLimits';

interface Platform {
  id: string;
  name: string;
  display_name: string;
  is_active: boolean;
  coming_soon: boolean;
}

interface PostOnboardingFlowProps {
  userId: string;
  userProfile: {
    full_name?: string;
    [key: string]: any;
  };
  onComplete: () => void;
  onDismiss: () => void;
}

export default function PostOnboardingFlow({ userId, userProfile, onComplete, onDismiss }: PostOnboardingFlowProps) {
  const { success: showSuccessToast } = useToast();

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
    `;
    document.head.appendChild(style);
    return () => {
      document.head.removeChild(style);
    };
  }, []);

  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showSecretKey, setShowSecretKey] = useState(false);
  const [stepKey, setStepKey] = useState(0);
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [selectedPlatform, setSelectedPlatform] = useState<Platform | null>(null);
  const [validatingCookies, setValidatingCookies] = useState(false);
  const [cookieValidation, setCookieValidation] = useState<{success: boolean, error?: string} | null>(null);
  const [accountLimitCheck, setAccountLimitCheck] = useState<AccountLimitCheck | null>(null);
  const [checkingLimits, setCheckingLimits] = useState(false);

  // Form data state
  const [formData, setFormData] = useState({
    // Step 1: Social Account
    username: '',
    password: '',
    secretKey: '',
    cookies: '',
    proxyUrl: '',

    // Step 2: Campaign Setup
    campaignName: '',
    messageTemplate: ''
  });

  const steps = [
    {
      id: 1,
      title: 'Connect Social Account',
      subtitle: 'Add your social media account',
      description: 'Connect your account to start automated outreach'
    },
    // {
    //   id: 2,
    //   title: 'Build Your First Campaign',
    //   subtitle: 'Create your first automation',
    //   description: 'Set up a campaign to start getting leads today'
    // }
  ];

  // Helper functions
  React.useEffect(() => {
    if (currentStep === 1) {
      fetchPlatforms();
      checkLimits();
    }
  }, [currentStep]);

  const checkLimits = async () => {
    setCheckingLimits(true);
    try {
      const limitCheck = await checkAccountLimits();
      setAccountLimitCheck(limitCheck);
    } catch (error) {
      console.error('Error checking account limits:', error);
      setAccountLimitCheck({
        canAddAccount: false,
        currentCount: 0,
        limit: 0,
        planType: 'unknown',
        error: 'Failed to check account limits'
      });
    } finally {
      setCheckingLimits(false);
    }
  };

  const fetchPlatforms = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      const response = await fetch(`${API_BASE_URL}/social-accounts/platforms`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const platformsData = await response.json();
        setPlatforms(platformsData);
      }
    } catch (error) {
      console.error('Error fetching platforms:', error);
    }
  };

  const validateCookies = async () => {
    if (!formData.cookies.trim() || !selectedPlatform) return;

    setValidatingCookies(true);
    setCookieValidation(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      const response = await fetch(`${API_BASE_URL}/social-accounts/validate-cookies`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          platform: selectedPlatform.name,
          cookies: JSON.parse(formData.cookies)
        })
      });

      const result = await response.json();
      setCookieValidation({
        success: response.ok,
        error: response.ok ? undefined : result.error || 'Validation failed'
      });
    } catch (error) {
      setCookieValidation({ success: false, error: 'Invalid cookie format or validation failed' });
    } finally {
      setValidatingCookies(false);
    }
  };

  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case 'instagram':
        return <Instagram className="w-5 h-5" />;
      case 'twitter':
        return <Twitter className="w-5 h-5" />;
      default:
        return <Users className="w-5 h-5" />;
    }
  };

  const updateFormData = (field: string, value: string | number | string[]) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const nextStep = () => {
    if (currentStep < steps.length) {
      setStepKey(prev => prev + 1);
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setStepKey(prev => prev + 1);
      setCurrentStep(currentStep - 1);
    }
  };

  const handleConnectAccount = async () => {
    // Validate required fields based on platform
    if (!formData.username || !selectedPlatform) {
      alert('Please fill in all required account details');
      return;
    }

    if (selectedPlatform.name === 'instagram' && !formData.password) {
      alert('Password is required for Instagram accounts');
      return;
    }

    if (selectedPlatform.name === 'twitter' && !formData.cookies) {
      alert('Cookies are required for Twitter accounts');
      return;
    }

    // Check account limits before submitting
    const limitCheck = await checkAccountLimits();
    if (!limitCheck.canAddAccount) {
      alert(limitCheck.error || 'Account limit reached. Please upgrade your plan to add more accounts.');
      return;
    }

    setLoading('connecting');

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      let authData: any = {};

      if (selectedPlatform.name === 'instagram') {
        authData = {
          password: formData.password,
          secretKey: formData.secretKey || null
        };
      } else if (selectedPlatform.name === 'twitter') {
        authData = {
          cookies: formData.cookies
        };
      }

      const accountPayload = {
        platform: selectedPlatform.name,
        username: formData.username,
        authData,
        proxyUrl: formData.proxyUrl || null
      };

      const response = await fetch(`${API_BASE_URL}/social-accounts`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(accountPayload)
      });

      if (response.ok) {
        setLoading(null);

        // Show success toast
        showSuccessToast('Account connected successfully!', {
          title: '🎉 Ready for outreach',
          duration: 4000
        });

        // Subtle, elegant confetti celebration
        confetti({
          particleCount: 50,
          spread: 45,
          origin: { y: 0.7 },
          colors: ['#0D47A1', '#00C853'],
          scalar: 0.8,
          gravity: 1.2,
          drift: 0,
          ticks: 100
        });

        // Brief pause to let the moment feel special
        setTimeout(() => {
          nextStep();
        }, 800);
      } else {
        const error = await response.json();
        setLoading(null);
        alert(`Failed to add account: ${error.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Error adding account:', error);
      setLoading(null);
      alert('Failed to add account. Please try again.');
    }
  };

  const handleCreateCampaign = async () => {
    if (!formData.campaignName || !formData.messageTemplate) {
      alert('Please fill in campaign details');
      return;
    }

    setLoading('creating');
    // Simulate campaign creation
    setTimeout(() => {
      setLoading(null);

      // Mark post-onboarding as complete
      handlePostOnboardingComplete();
    }, 2000);
  };

  const handlePostOnboardingComplete = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        await supabase
          .from('user_profiles')
          .update({ post_onboarding: true })
          .eq('id', session.user.id);
      }
      onComplete();
    } catch (error) {
      console.error('Error updating post_onboarding status:', error);
      onComplete(); // Still complete even if the update fails
    }
  };

  const handleDontShowAgain = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        await supabase
          .from('user_profiles')
          .update({ post_onboarding: true })
          .eq('id', session.user.id);
      }
      onDismiss();
    } catch (error) {
      console.error('Error updating post_onboarding status:', error);
      onDismiss(); // Still dismiss even if the update fails
    }
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-[#F5F5F5] mb-2">Connect Your Social Account</h2>
              <p className="text-[#B0B0B0]">Choose a platform and add your account details</p>
              <p className="text-sm text-[#808080] mt-2">You can always add accounts later from your dashboard</p>
            </div>

            {/* Account Limit Information */}
            {accountLimitCheck && (
              <div className={`p-4 rounded-lg ${
                accountLimitCheck.canAddAccount
                  ? 'bg-[#16A34A]/10 border border-[#16A34A]/20'
                  : 'bg-[#D32F2F]/10 border border-[#D32F2F]/20'
              }`}>
                <div className="flex items-start space-x-3">
                  {accountLimitCheck.canAddAccount ? (
                    <CheckCircle className="w-5 h-5 text-[#16A34A] flex-shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-[#D32F2F] flex-shrink-0 mt-0.5" />
                  )}
                  <div>
                    <h4 className={`font-medium mb-1 ${
                      accountLimitCheck.canAddAccount ? 'text-[#16A34A]' : 'text-[#D32F2F]'
                    }`}>
                      {accountLimitCheck.canAddAccount ? 'Ready to Add Account' : 'Account Limit Reached'}
                    </h4>
                    <p className={`text-sm ${
                      accountLimitCheck.canAddAccount ? 'text-[#16A34A]/80' : 'text-[#D32F2F]/80'
                    }`}>
                      {getAccountLimitMessage(accountLimitCheck)}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Loading State for Limit Check */}
            {checkingLimits && (
              <div className="p-4 bg-[#2A2A2A] border border-[#333333] rounded-lg">
                <div className="flex items-center space-x-3">
                  <Loader2 className="w-5 h-5 animate-spin text-[#1D9BF0]" />
                  <p className="text-sm text-[#808080]">Checking account limits...</p>
                </div>
              </div>
            )}

            {/* Platform Selection */}
            {!selectedPlatform && (
              <div className="space-y-4">
                <h3 className="text-lg font-medium text-[#F5F5F5]">Select Platform</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {platforms.map((platform) => (
                    <button
                      key={platform.id}
                      onClick={() => {
                        if (!platform.coming_soon && platform.is_active) {
                          setSelectedPlatform(platform);
                        }
                      }}
                      disabled={platform.coming_soon || !platform.is_active}
                      className={`
                        p-4 border rounded-lg text-left transition-all
                        ${platform.coming_soon || !platform.is_active
                          ? 'border-[#333333] bg-[#1A1A1A] cursor-not-allowed opacity-50'
                          : 'border-[#2A2A2A] bg-[#1A1A1A] hover:border-[#0D47A1]/50 hover:bg-[#2A2A2A]'
                        }
                      `}
                    >
                      <div className="flex items-center space-x-3">
                        {getPlatformIcon(platform.name)}
                        <div>
                          <h4 className="font-medium text-[#F5F5F5]">{platform.display_name}</h4>
                          {platform.coming_soon && (
                            <span className="text-xs text-[#F59E0B]">Coming Soon</span>
                          )}
                          {platform.name === 'twitter' && !platform.coming_soon && (
                            <p className="text-xs text-[#808080] mt-1">
                              Uses cookie authentication for easier setup
                            </p>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Account Form */}
            {selectedPlatform && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3 p-4 bg-[#2A2A2A] rounded-lg border border-[#2A2A2A]">
                    {getPlatformIcon(selectedPlatform.name)}
                    <span className="font-medium text-[#F5F5F5]">{selectedPlatform.display_name}</span>
                  </div>
                  <button
                    onClick={() => setSelectedPlatform(null)}
                    className="text-[#808080] hover:text-[#F5F5F5] text-sm"
                  >
                    Change Platform
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-[#B0B0B0] mb-2">Username</label>
                    <input
                      type="text"
                      value={formData.username}
                      onChange={(e) => updateFormData('username', e.target.value)}
                      placeholder={`${selectedPlatform.display_name} username (without @)`}
                      className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors"
                    />
                  </div>

                  {selectedPlatform.name === 'instagram' && (
                    <>
                      <div>
                        <label className="block text-sm font-medium text-[#B0B0B0] mb-2">Password</label>
                        <div className="relative">
                          <Key className="absolute left-3 top-3.5 w-4 h-4 text-[#808080]" />
                          <input
                            type={showPassword ? 'text' : 'password'}
                            value={formData.password}
                            onChange={(e) => updateFormData('password', e.target.value)}
                            placeholder="Instagram password"
                            className="w-full pl-10 pr-10 py-3 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-3.5 text-[#808080] hover:text-[#F5F5F5]"
                          >
                            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-[#B0B0B0] mb-2">2FA Secret Key (Optional)</label>
                        <div className="relative">
                          <Shield className="absolute left-3 top-3.5 w-4 h-4 text-[#808080]" />
                          <input
                            type={showSecretKey ? 'text' : 'password'}
                            value={formData.secretKey}
                            onChange={(e) => updateFormData('secretKey', e.target.value)}
                            placeholder="Only if 2FA is enabled"
                            className="w-full pl-10 pr-10 py-3 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => setShowSecretKey(!showSecretKey)}
                            className="absolute right-3 top-3.5 text-[#808080] hover:text-[#F5F5F5]"
                          >
                            {showSecretKey ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                        <p className="text-xs text-[#808080] mt-1">
                          Find this in Instagram Settings → Security → Two-Factor Authentication
                        </p>
                      </div>
                    </>
                  )}

                  {selectedPlatform.name === 'twitter' && (
                    <div>
                      <label className="block text-sm font-medium text-[#B0B0B0] mb-2">Browser Cookies (JSON Format)</label>
                      <div className="relative">
                        <Cookie className="absolute left-3 top-3 w-4 h-4 text-[#808080]" />
                        <textarea
                          value={formData.cookies}
                          onChange={(e) => updateFormData('cookies', e.target.value)}
                          placeholder='[{"name":"auth_token","value":"...","domain":".X.com"}]'
                          rows={4}
                          className="w-full pl-10 pr-3 py-3 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors resize-none font-mono text-sm"
                        />
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <p className="text-xs text-[#808080]">
                          Export cookies from your browser after logging into Twitter
                        </p>
                        <button
                          type="button"
                          onClick={validateCookies}
                          disabled={!formData.cookies.trim() || validatingCookies}
                          className="px-3 py-1 bg-[#0D47A1] hover:bg-[#1976D2] disabled:bg-[#333333] disabled:text-[#808080] text-white text-xs rounded transition-colors"
                        >
                          {validatingCookies ? (
                            <>
                              <Loader2 className="w-3 h-3 animate-spin inline mr-1" />
                              Validating...
                            </>
                          ) : (
                            'Validate'
                          )}
                        </button>
                      </div>

                      {cookieValidation && (
                        <div className={`
                          p-3 rounded-lg border flex items-start space-x-2 mt-2
                          ${cookieValidation.success
                            ? 'bg-[#16A34A]/10 border-[#16A34A]/20 text-[#16A34A]'
                            : 'bg-[#D32F2F]/10 border-[#D32F2F]/20 text-[#D32F2F]'}
                        `}>
                          {cookieValidation.success ? (
                            <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                          )}
                          <div className="text-sm">
                            <p className="font-medium">
                              {cookieValidation.success ? 'Cookies valid!' : 'Validation failed'}
                            </p>
                            {cookieValidation.error && (
                              <p className="text-xs mt-1 opacity-80">{cookieValidation.error}</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-[#B0B0B0] mb-2">Proxy URL (Optional)</label>
                    <div className="relative">
                      <Globe className="absolute left-3 top-3.5 w-4 h-4 text-[#808080]" />
                      <input
                        type="text"
                        value={formData.proxyUrl}
                        onChange={(e) => updateFormData('proxyUrl', e.target.value)}
                        placeholder="http://username:password@proxy:port"
                        className="w-full pl-10 pr-3 py-3 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors"
                      />
                    </div>
                    <p className="text-xs text-[#808080] mt-1">
                      Optional proxy for account safety and bypassing restrictions
                    </p>
                  </div>
                </div>

                <div className="bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg p-4">
                  <div className="flex items-start space-x-3">
                    <Shield size={20} className="text-[#00C853] mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm text-[#B0B0B0]">
                        <span className="font-semibold text-[#00C853]">Your data is secure.</span> We use enterprise-grade encryption and never store your credentials in plain text.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="flex space-x-4">
              <button
                onClick={handleDontShowAgain}
                className="bg-[#3A3A3A] hover:bg-[#4A4A4A] text-[#F5F5F5] px-6 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center space-x-2"
              >
                <span>Don't show again</span>
              </button>

              {/*<button*/}
              {/*  onClick={nextStep}*/}
              {/*  className="bg-[#3A3A3A] hover:bg-[#4A4A4A] text-[#F5F5F5] px-6 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center space-x-2"*/}
              {/*>*/}
              {/*  <span>Skip for now</span>*/}
              {/*  <ArrowRight size={20} />*/}
              {/*</button>*/}

              <button
                onClick={handleConnectAccount}
                disabled={
                  !selectedPlatform ||
                  !formData.username ||
                  (selectedPlatform?.name === 'instagram' && !formData.password) ||
                  (selectedPlatform?.name === 'twitter' && !formData.cookies) ||
                  loading === 'connecting' ||
                  (accountLimitCheck && !accountLimitCheck.canAddAccount)
                }
                className="flex-1 bg-[#0D47A1] hover:bg-[#1976D2] disabled:bg-[#2A2A2A] disabled:text-[#808080] text-white px-6 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center space-x-2"
              >
                {loading === 'connecting' ? (
                  <>
                    <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                    <span>Connecting...</span>
                  </>
                ) : (
                  <>
                    <span>Connect Account</span>
                    <ArrowRight size={20} />
                  </>
                )}
              </button>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="max-w-2xl mx-auto space-y-8">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-[#F5F5F5] mb-2">Build Your First Campaign</h2>
              <p className="text-[#B0B0B0]">Create your first automation to start getting leads today</p>
            </div>

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">Campaign Name</label>
                <input
                  type="text"
                  value={formData.campaignName}
                  onChange={(e) => updateFormData('campaignName', e.target.value)}
                  placeholder="e.g., SaaS Leads Q1 2024"
                  className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">Initial Message Template</label>
                <textarea
                  value={formData.messageTemplate}
                  onChange={(e) => updateFormData('messageTemplate', e.target.value)}
                  placeholder={`Hey {{name}},

I noticed your profile and thought you might be interested in [your solution].

Would love to share how we've helped similar businesses [specific benefit].

Quick 15-min call this week?

Best,
${userProfile?.full_name || '[Your Name]'}`}
                  rows={8}
                  className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors resize-none"
                />
                <p className="text-xs text-[#808080] mt-2">
                  Tip: Use {'{name}'} to personalize messages. We'll automatically replace it with the prospect's name.
                </p>
              </div>

              <div className="bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg p-6">
                <h3 className="text-lg font-semibold text-[#F5F5F5] mb-4">🎯 Your Campaign Preview</h3>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#B0B0B0]">Social Account:</span>
                    <span className="text-[#F5F5F5]">
                      {selectedPlatform ? `${selectedPlatform.display_name}: @${formData.username}` : 'Not connected'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#B0B0B0]">Campaign Name:</span>
                    <span className="text-[#F5F5F5]">{formData.campaignName || 'Not set'}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex space-x-4">
              <button
                onClick={prevStep}
                className="bg-[#2A2A2A] hover:bg-[#3A3A3A] text-[#F5F5F5] px-6 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center space-x-2"
              >
                <ArrowLeft size={20} />
                <span>Back</span>
              </button>

              <button
                onClick={handleDontShowAgain}
                className="bg-[#3A3A3A] hover:bg-[#4A4A4A] text-[#F5F5F5] px-6 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center space-x-2"
              >
                <span>Don't show again</span>
              </button>

              <button
                onClick={handleCreateCampaign}
                disabled={!formData.campaignName || !formData.messageTemplate || loading === 'creating'}
                className="flex-1 bg-gradient-to-r from-[#00C853] to-[#00E676] hover:from-[#00B946] hover:to-[#00E676] disabled:from-[#2A2A2A] disabled:to-[#2A2A2A] disabled:text-[#808080] text-white px-6 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center space-x-2"
              >
                {loading === 'creating' ? (
                  <>
                    <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                    <span>Creating Campaign...</span>
                  </>
                ) : (
                  <>
                    <span>🚀 Complete Setup</span>
                  </>
                )}
              </button>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-[#121212] border border-[#333333] rounded-xl w-full max-w-6xl my-8 flex flex-col max-h-[calc(100vh-4rem)]">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-[#333333] flex-shrink-0">
          <div>
            <h1 className="text-2xl font-bold text-white">Complete Your Setup</h1>
            <p className="text-sm text-[#808080] mt-1">Step {currentStep} of {steps.length}</p>
          </div>
          <button
            onClick={onDismiss}
            className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-[#808080]" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">


            {/* Step Content */}
            <div className="pb-8">
              <div key={stepKey} className="step-content w-full">
                {renderStepContent()}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}