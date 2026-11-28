import React from 'react';
import { ExternalLink, Download } from 'lucide-react';

interface ConnectionTutorialProps {
  platform?: string;
}

const ConnectionTutorial: React.FC<ConnectionTutorialProps> = ({ platform = 'twitter' }) => {
  const steps = [
    {
      number: 1,
      title: 'Install Cookie Editor extension',
      description: 'Download and install the Cookie Editor browser extension',
      action: {
        label: 'Install Extension',
        url: 'https://cookie-editor.com',
        icon: Download
      }
    },
    {
      number: 2,
      title: 'Login to X.com and export cookies',
      description: 'Sign in to your X/Twitter account, then use Cookie Editor to export your cookies as JSON',
      action: {
        label: 'Open X.com',
        url: 'https://x.com',
        icon: ExternalLink
      }
    },
    {
      number: 3,
      title: 'Fill in your details below',
      description: 'Paste the exported cookies into the form below along with your username'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Video Tutorial */}
      <div className="bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg overflow-hidden">
        <div className="p-4 border-b border-[#2A2A2A]">
          <h3 className="text-lg font-semibold text-[#F5F5F5]">How to Connect Your Account</h3>
          <p className="text-sm text-[#B0B0B0] mt-1">Follow this quick tutorial to connect your social media account</p>
        </div>

        <div className="relative aspect-video bg-black">
          <video
            controls
            className="w-full h-full"
            poster="/dashboard/connect-account-poster.jpg"
          >
            <source src="/dashboard/connect-account.mp4" type="video/mp4" />
            Your browser does not support the video tag.
          </video>
        </div>
      </div>

      {/* Step-by-step Guide */}
      <div className="space-y-4">
        <h4 className="text-md font-semibold text-[#F5F5F5]">Step-by-Step Instructions</h4>

        {steps.map((step) => (
          <div
            key={step.number}
            className="bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg p-4 hover:border-[#3A3A3A] transition-colors"
          >
            <div className="flex items-start space-x-4">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#0D47A1] flex items-center justify-center">
                <span className="text-white font-semibold text-sm">{step.number}</span>
              </div>

              <div className="flex-1">
                <h5 className="text-[#F5F5F5] font-medium mb-1">{step.title}</h5>
                <p className="text-sm text-[#B0B0B0] mb-3">{step.description}</p>

                {step.action && (
                  <a
                    href={step.action.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center space-x-2 px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white text-sm rounded-lg transition-colors"
                  >
                    <step.action.icon className="w-4 h-4" />
                    <span>{step.action.label}</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ConnectionTutorial;
