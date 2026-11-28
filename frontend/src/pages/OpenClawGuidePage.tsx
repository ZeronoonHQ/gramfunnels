import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, CheckCircle, ExternalLink, ArrowRight, Zap, Calendar, MessageSquare, Bot, Download } from 'lucide-react';
import DashboardPageLayout from '../components/DashboardPageLayout';
import { API_BASE_URL } from '../config/api';

// Public origin of the backend (the MCP server appends /api itself)
const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

export default function OpenClawGuidePage() {
    const navigate = useNavigate();
    const [activePage, setActivePage] = useState('openclaw-guide');
    const [copiedStates, setCopiedStates] = useState<{ [key: string]: boolean }>({});

    const handleCopy = async (text: string, id: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedStates({ ...copiedStates, [id]: true });
            setTimeout(() => {
                setCopiedStates({ ...copiedStates, [id]: false });
            }, 2000);
        } catch (err) {
            console.error('Failed to copy:', err);
        }
    };

    const handleDownload = (text: string, filename: string) => {
        const blob = new Blob([text], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    };

    const CopyButton = ({ text, id, downloadFilename }: { text: string; id: string; downloadFilename?: string }) => (
        <div className="absolute top-2 right-2 flex gap-1">
            {downloadFilename && (
                <button
                    onClick={() => handleDownload(text, downloadFilename)}
                    className="p-2 rounded-md bg-gray-700 hover:bg-gray-600 text-white text-sm flex items-center gap-1 transition-colors"
                    title={`Download ${downloadFilename}`}
                >
                    <Download className="h-4 w-4" />
                    Download
                </button>
            )}
            <button
                onClick={() => handleCopy(text, id)}
                className="p-2 rounded-md bg-gray-700 hover:bg-gray-600 text-white text-sm flex items-center gap-1 transition-colors"
            >
                {copiedStates[id] ? (
                    <>
                        <CheckCircle className="h-4 w-4" />
                        Copied!
                    </>
                ) : (
                    <>
                        <Copy className="h-4 w-4" />
                        Copy
                    </>
                )}
            </button>
        </div>
    );

    const configExample = `{
  "mcpServers": {
    "gramfunnels": {
      "command": "node",
      "args": ["/path/to/gramfunnels-mcp-server.js"],
      "env": {
        "GRAMFUNNELS_API_TOKEN": "PASTE_YOUR_TOKEN_HERE",
        "GRAMFUNNELS_API_URL": "${API_ORIGIN}"
      }
    }
  }
}`;

    const configExistingServers = `{
  "mcpServers": {
    "your-existing-server": {
      "command": "...",
      "args": ["..."]
    },
    "gramfunnels": {
      "command": "node",
      "args": ["/path/to/gramfunnels-mcp-server.js"],
      "env": {
        "GRAMFUNNELS_API_TOKEN": "PASTE_YOUR_TOKEN_HERE",
        "GRAMFUNNELS_API_URL": "${API_ORIGIN}"
      }
    }
  }
}`;

    return (
        <DashboardPageLayout
            title="OpenClaw Setup Guide"
            subtitle="Schedule LinkedIn posts with AI"
            activePage={activePage}
            setActivePage={setActivePage}
        >
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

                    {/* What You'll Get */}
                    <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg p-6 mb-8 relative overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-r from-[#0D47A1]/10 to-transparent pointer-events-none"></div>
                        <div className="relative">
                            <h2 className="text-2xl font-semibold text-[#F5F5F5] mb-4">What You'll Get</h2>
                            <div className="bg-[#121212] rounded-lg p-4 border border-[#2A2A2A]">
                                <div className="flex gap-4">
                                    <MessageSquare className="h-6 w-6 flex-shrink-0 mt-1 text-[#1976D2]" />
                                    <div>
                                        <p className="font-mono text-sm mb-2 text-[#B0B0B0]">
                                            <span className="text-[#808080]">You:</span> <span className="text-[#F5F5F5]">"Post to LinkedIn tomorrow at 9am: Excited to announce our new product launch! 🚀"</span>
                                        </p>
                                        <p className="font-mono text-sm text-[#B0B0B0]">
                                            <span className="text-[#808080]">OpenClaw:</span> <span className="text-[#00C853]">✅ I'll post that to your LinkedIn tomorrow at 9:00 AM</span>
                                        </p>
                                    </div>
                                </div>
                            </div>
                            <p className="mt-4 text-[#B0B0B0]">
                                OpenClaw handles all the scheduling - you just talk to it naturally!
                            </p>
                        </div>
                    </div>

                    {/* Steps */}
                    <div className="space-y-8">
                        {/* Step 1 */}
                        <div className="bg-[#1E1E1E] rounded-lg border border-[#2A2A2A] p-6">
                            <div className="flex items-center mb-4">
                                <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-[#0D47A1] text-white font-bold mr-3">
                                    1
                                </div>
                                <h3 className="text-xl font-semibold text-[#F5F5F5]">Get Your API Token (2 minutes)</h3>
                            </div>
                            <ol className="space-y-2 ml-11 text-[#B0B0B0]">
                                <li className="flex items-start">
                                    <ArrowRight className="h-5 w-5 text-[#0D47A1] mr-2 flex-shrink-0 mt-0.5" />
                                    <span>Navigate to <button onClick={() => navigate('/settings/api-tokens')} className="text-[#0D47A1] hover:text-indigo-700 font-medium underline">Settings → API Tokens</button></span>
                                </li>
                                <li className="flex items-start">
                                    <ArrowRight className="h-5 w-5 text-[#0D47A1] mr-2 flex-shrink-0 mt-0.5" />
                                    <span>Click <strong>"Generate New Token"</strong></span>
                                </li>
                                <li className="flex items-start">
                                    <ArrowRight className="h-5 w-5 text-[#0D47A1] mr-2 flex-shrink-0 mt-0.5" />
                                    <span>Name it: <code className="bg-[#121212] px-2 py-1 rounded text-sm">OpenClaw</code></span>
                                </li>
                                <li className="flex items-start">
                                    <ArrowRight className="h-5 w-5 text-[#0D47A1] mr-2 flex-shrink-0 mt-0.5" />
                                    <span>Click <strong>"Create Token"</strong></span>
                                </li>
                                <li className="flex items-start">
                                    <ArrowRight className="h-5 w-5 text-red-600 mr-2 flex-shrink-0 mt-0.5" />
                                    <span className="font-bold text-red-600">⚠️ IMPORTANT: Copy the token immediately - you'll only see it once!</span>
                                </li>
                            </ol>
                            <div className="mt-4 ml-11">
                                <button
                                    onClick={() => navigate('/settings/api-tokens')}
                                    className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-[#0D47A1] hover:bg-[#1976D2]"
                                >
                                    Go to API Tokens
                                    <ExternalLink className="ml-2 h-4 w-4" />
                                </button>
                            </div>
                        </div>

                        {/* Step 2 */}
                        <div className="bg-[#1E1E1E] rounded-lg shadow-sm border border-[#2A2A2A] p-6">
                            <div className="flex items-center mb-4">
                                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-[#0D47A1] text-white font-bold mr-3">
                                    2
                                </div>
                                <h3 className="text-xl font-bold text-[#F5F5F5]">Connect LinkedIn (1 minute)</h3>
                            </div>
                            <ol className="space-y-2 ml-11 text-[#B0B0B0]">
                                <li className="flex items-start">
                                    <ArrowRight className="h-5 w-5 text-[#0D47A1] mr-2 flex-shrink-0 mt-0.5" />
                                    <span>Go to <button onClick={() => navigate('/dashboard')} className="text-[#0D47A1] hover:text-indigo-700 font-medium underline">Dashboard</button> → Accounts</span>
                                </li>
                                <li className="flex items-start">
                                    <ArrowRight className="h-5 w-5 text-[#0D47A1] mr-2 flex-shrink-0 mt-0.5" />
                                    <span>Click <strong>"Connect LinkedIn Account"</strong></span>
                                </li>
                                <li className="flex items-start">
                                    <ArrowRight className="h-5 w-5 text-[#0D47A1] mr-2 flex-shrink-0 mt-0.5" />
                                    <span>Follow the login flow</span>
                                </li>
                                <li className="flex items-start">
                                    <ArrowRight className="h-5 w-5 text-[#0D47A1] mr-2 flex-shrink-0 mt-0.5" />
                                    <span>Wait for status to show <strong className="text-[#00C853]">"Active" ✅</strong></span>
                                </li>
                            </ol>
                        </div>

                        {/* Step 3 */}
                        <div className="bg-[#1E1E1E] rounded-lg shadow-sm border border-[#2A2A2A] p-6">
                            <div className="flex items-center mb-4">
                                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-[#0D47A1] text-white font-bold mr-3">
                                    3
                                </div>
                                <h3 className="text-xl font-bold text-[#F5F5F5]">Download the MCP Server</h3>
                            </div>

                            <div className="ml-11 space-y-4">
                                <p className="text-[#B0B0B0]">
                                    Download the pre-built MCP server file and save it somewhere on the machine where OpenClaw runs. No build step needed — it's a single self-contained file.
                                </p>

                                <a
                                    href="/mcp-server.js"
                                    download="gramfunnels-mcp-server.js"
                                    className="inline-flex items-center gap-2 px-5 py-3 bg-[#0D47A1] hover:bg-[#1976D2] text-white font-semibold rounded-lg transition-colors"
                                >
                                    <Download className="h-5 w-5" />
                                    Download gramfunnels-mcp-server.js
                                </a>

                                <p className="text-sm text-[#808080]">
                                    Save it anywhere — for example <code className="bg-[#121212] px-2 py-0.5 rounded">~/gramfunnels-mcp-server.js</code> — and note the full path. You'll need it in the next step.
                                </p>
                            </div>
                        </div>

                        {/* Step 4 */}
                        <div className="bg-[#1E1E1E] rounded-lg shadow-sm border border-[#2A2A2A] p-6">
                            <div className="flex items-center mb-4">
                                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-[#0D47A1] text-white font-bold mr-3">
                                    4
                                </div>
                                <h3 className="text-xl font-bold text-[#F5F5F5]">Configure OpenClaw (2 minutes)</h3>
                            </div>

                            <div className="ml-11 space-y-4">
                                <div>
                                    <h4 className="font-semibold text-[#F5F5F5] mb-2">Open your OpenClaw config file:</h4>
                                    <div className="relative">
                                        <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto text-sm">
{`# macOS/Linux
nano ~/.openclaw/config.json

# Windows
notepad %USERPROFILE%\\.openclaw\\config.json`}
                                        </pre>
                                        <CopyButton
                                            text="nano ~/.openclaw/config.json"
                                            id="config-path"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <h4 className="font-semibold text-[#F5F5F5] mb-2">Add this to your config:</h4>
                                    <div className="relative">
                                        <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto text-sm">
{configExample}
                                        </pre>
                                        <CopyButton
                                            text={configExample}
                                            id="config-new"
                                            downloadFilename="gramfunnels-mcp-config.json"
                                        />
                                    </div>
                                    <div className="mt-2 space-y-1">
                                        <p className="text-sm text-red-600 font-medium">
                                            ⚠️ Replace <code className="bg-[#2a1a1a] px-2 py-0.5 rounded">/path/to/gramfunnels-mcp-server.js</code> with the actual path where you saved the file!
                                        </p>
                                        <p className="text-sm text-red-600 font-medium">
                                            ⚠️ Replace <code className="bg-[#2a1a1a] px-2 py-0.5 rounded">PASTE_YOUR_TOKEN_HERE</code> with your actual token from Step 1!
                                        </p>
                                    </div>
                                </div>

                                <div>
                                    <h4 className="font-semibold text-[#F5F5F5] mb-2">If you already have other MCP servers:</h4>
                                    <p className="text-sm text-[#B0B0B0] mb-2">Just add the <code className="bg-[#121212] px-2 py-1 rounded">gramfunnels</code> section:</p>
                                    <div className="relative">
                                        <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto text-sm">
{configExistingServers}
                                        </pre>
                                        <CopyButton
                                            text={configExistingServers}
                                            id="config-existing"
                                            downloadFilename="gramfunnels-mcp-config.json"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Step 5 */}
                        <div className="bg-[#1E1E1E] rounded-lg shadow-sm border border-[#2A2A2A] p-6">
                            <div className="flex items-center mb-4">
                                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-[#0D47A1] text-white font-bold mr-3">
                                    5
                                </div>
                                <h3 className="text-xl font-bold text-[#F5F5F5]">Restart OpenClaw</h3>
                            </div>
                            <div className="ml-11">
                                <div className="relative">
                                    <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto text-sm">
{`# Restart OpenClaw (choose the method that works for you)

# If using systemd
sudo systemctl restart openclaw

# If running as a service
openclaw restart

# If running manually
# Stop the current process (Ctrl+C) and start it again
openclaw start`}
                                    </pre>
                                    <CopyButton
                                        text="sudo systemctl restart openclaw"
                                        id="restart"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Step 6 */}
                        <div className="bg-[#1E1E1E] rounded-lg shadow-sm border border-[#2A2A2A] p-6">
                            <div className="flex items-center mb-4">
                                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-green-600 text-white font-bold mr-3">
                                    6
                                </div>
                                <h3 className="text-xl font-bold text-[#F5F5F5]">Test It! 🎉</h3>
                            </div>
                            <div className="ml-11">
                                <p className="text-[#B0B0B0] mb-4">
                                    Open your chat app (WhatsApp/Telegram/Discord/Slack) and message OpenClaw:
                                </p>
                                <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-lg p-4">
                                    <p className="font-mono text-sm">
                                        <span className="text-[#B0B0B0]">You:</span> <span className="text-green-700 font-medium">List my LinkedIn accounts</span>
                                    </p>
                                </div>
                                <p className="mt-3 text-[#B0B0B0]">
                                    OpenClaw should respond with your connected LinkedIn account(s). ✅
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Usage Examples */}
                    <div className="mt-12 bg-[#1E1E1E] rounded-lg p-8 border border-[#2A2A2A]">
                        <h2 className="text-2xl font-bold text-[#F5F5F5] mb-6 flex items-center">
                            <Zap className="h-6 w-6 text-[#0D47A1] mr-2" />
                            Usage Examples
                        </h2>
                        <div className="space-y-4">
                            <div className="bg-[#1E1E1E] rounded-lg p-4 shadow-sm">
                                <h3 className="font-semibold text-[#F5F5F5] mb-2">Schedule for tomorrow</h3>
                                <p className="font-mono text-sm text-[#B0B0B0]">
                                    "Post to LinkedIn tomorrow at 9am: Excited to share our new product! 🚀 #innovation"
                                </p>
                            </div>
                            <div className="bg-[#1E1E1E] rounded-lg p-4 shadow-sm">
                                <h3 className="font-semibold text-[#F5F5F5] mb-2">Schedule for a specific date</h3>
                                <p className="font-mono text-sm text-[#B0B0B0]">
                                    "Post to LinkedIn on Monday at 2pm: Check out our latest blog post! https://example.com/blog"
                                </p>
                            </div>
                            <div className="bg-[#1E1E1E] rounded-lg p-4 shadow-sm">
                                <h3 className="font-semibold text-[#F5F5F5] mb-2">Post immediately</h3>
                                <p className="font-mono text-sm text-[#B0B0B0]">
                                    "Post this to my LinkedIn right now: Just finished an amazing project! #productivity"
                                </p>
                            </div>
                            <div className="bg-[#1E1E1E] rounded-lg p-4 shadow-sm">
                                <h3 className="font-semibold text-[#F5F5F5] mb-2">Recurring posts</h3>
                                <p className="font-mono text-sm text-[#B0B0B0]">
                                    "Every Monday at 9am, post a motivational quote to my LinkedIn"
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Quick Reference */}
                    <div className="mt-12 bg-[#1E1E1E] rounded-lg shadow-sm border border-[#2A2A2A] p-6">
                        <h2 className="text-2xl font-bold text-[#F5F5F5] mb-6 flex items-center">
                            <Calendar className="h-6 w-6 text-[#0D47A1] mr-2" />
                            Quick Reference Card
                        </h2>
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-[#121212]">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-[#808080] uppercase tracking-wider">
                                            What you want
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-[#808080] uppercase tracking-wider">
                                            What to say
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="bg-[#1E1E1E] divide-y divide-gray-200">
                                    <tr>
                                        <td className="px-6 py-4 text-sm text-[#F5F5F5]">Post now</td>
                                        <td className="px-6 py-4 text-sm font-mono text-[#B0B0B0]">"Post to LinkedIn: [your content]"</td>
                                    </tr>
                                    <tr>
                                        <td className="px-6 py-4 text-sm text-[#F5F5F5]">Schedule for later</td>
                                        <td className="px-6 py-4 text-sm font-mono text-[#B0B0B0]">"Post to LinkedIn tomorrow at 9am: [content]"</td>
                                    </tr>
                                    <tr>
                                        <td className="px-6 py-4 text-sm text-[#F5F5F5]">Check accounts</td>
                                        <td className="px-6 py-4 text-sm font-mono text-[#B0B0B0]">"List my LinkedIn accounts"</td>
                                    </tr>
                                    <tr>
                                        <td className="px-6 py-4 text-sm text-[#F5F5F5]">Recurring posts</td>
                                        <td className="px-6 py-4 text-sm font-mono text-[#B0B0B0]">"Every [day] at [time], post [content]"</td>
                                    </tr>
                                    <tr>
                                        <td className="px-6 py-4 text-sm text-[#F5F5F5]">Cancel scheduled</td>
                                        <td className="px-6 py-4 text-sm font-mono text-[#B0B0B0]">"Cancel my LinkedIn post scheduled for tomorrow"</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Success Message */}
                    <div className="mt-12 text-center">
                        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[#00C853]/20 mb-4">
                            <CheckCircle className="h-8 w-8 text-[#00C853]" />
                        </div>
                        <h2 className="text-3xl font-bold text-[#F5F5F5] mb-4">Success! 🎊</h2>
                        <p className="text-lg text-[#B0B0B0] max-w-2xl mx-auto mb-6">
                            You're all set! Start chatting with OpenClaw to schedule your LinkedIn posts.
                        </p>
                        <p className="text-sm text-[#808080] italic">
                            Pro tip: Try scheduling a week's worth of content on Sunday evening, then forget about it - OpenClaw handles the rest! 🚀
                        </p>
                    </div>

                    {/* Footer Links */}
                    <div className="mt-12 flex justify-center gap-4">
                        <button
                            onClick={() => navigate('/settings/api-tokens')}
                            className="inline-flex items-center px-6 py-3 border border-transparent rounded-md shadow-sm text-base font-medium text-white bg-[#0D47A1] hover:bg-[#1976D2]"
                        >
                            Manage API Tokens
                            <ExternalLink className="ml-2 h-5 w-5" />
                        </button>
                        <button
                            onClick={() => navigate('/dashboard')}
                            className="inline-flex items-center px-6 py-3 border border-[#2A2A2A] rounded-md shadow-sm text-base font-medium text-[#B0B0B0] bg-[#1E1E1E] hover:bg-[#121212]"
                        >
                            Back to Dashboard
                        </button>
                    </div>
                </div>
        </DashboardPageLayout>
    );
}
