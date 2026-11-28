import React from 'react';
import {
    Send,
    Users,
    MessageCircle,
    TrendingUp,
    Plus,
    Search,
    ChevronDown,
    MoreHorizontal,
    Circle,
    CheckCircle2,
    Clock,
    Eye,
    ArrowRight,
    Filter,
    Download,
    Calendar,
    Mail,
    User,
    Building,
    Target,
    BarChart3,
    Activity,
    Settings,
    Bell,
    Zap,
    DollarSign,
    Percent,
    Edit3,
    Trash2,
    Play,
    Pause,
    Copy,
    ExternalLink,
    MessageSquare,
    Phone,
    LinkedinIcon,
    X,
    Home,
    Folder,
    FileText,
    HelpCircle,
    ChevronRight,
    PlusCircle,
    Database,
    Shield,
    Loader2,
    CreditCard,
    Slack,
    Menu,
    RefreshCw,
    StopCircle
} from 'lucide-react';

/**
 * GramFunnels Design System Component
 *
 * This component showcases all design patterns, colors, typography, and UI elements
 * used throughout the GramFunnels application. It serves as a living style guide
 * and reference for consistent design implementation.
 */

export const DesignSystem = () => {
    return (
        <div className="min-h-screen bg-[#121212] text-[#F5F5F5] p-8">
            <div className="max-w-7xl mx-auto space-y-12">

                {/* Header */}
                <header className="border-b border-[#2A2A2A] pb-8">
                    <div className="flex items-center space-x-3 mb-4">
                        <img className="w-10 h-10" src="/logo.png" alt="GramFunnels Logo" />
                        <div>
                            <h1 className="text-3xl font-semibold text-[#F5F5F5]">GramFunnels Design System</h1>
                            <p className="text-[#808080] text-sm">A comprehensive guide to our design patterns and components</p>
                        </div>
                    </div>
                </header>

                {/* Color Palette */}
                <section>
                    <h2 className="text-2xl font-semibold mb-6 text-[#F5F5F5]">Color Palette</h2>

                    <div className="space-y-6">
                        {/* Primary Colors */}
                        <div>
                            <h3 className="text-lg font-medium mb-3 text-[#B0B0B0]">Primary Colors</h3>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <ColorSwatch color="#0D47A1" name="Primary Blue" usage="Primary actions, active states" />
                                <ColorSwatch color="#1976D2" name="Primary Blue Hover" usage="Hover states for primary actions" />
                                <ColorSwatch color="#00C853" name="Success Green" usage="Success messages, active indicators" />
                                <ColorSwatch color="#D32F2F" name="Error Red" usage="Errors, delete actions" />
                            </div>
                        </div>

                        {/* Secondary Colors */}
                        <div>
                            <h3 className="text-lg font-medium mb-3 text-[#B0B0B0]">Secondary Colors</h3>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <ColorSwatch color="#FFB300" name="Warning Orange" usage="Warnings, pending states" />
                                <ColorSwatch color="#FF9800" name="Pause Orange" usage="Paused campaigns" />
                                <ColorSwatch color="#9C27B0" name="Accent Purple" usage="Special features, meetings" />
                                <ColorSwatch color="#808080" name="Gray" usage="Inactive, disabled states" />
                            </div>
                        </div>

                        {/* Background & Surface Colors */}
                        <div>
                            <h3 className="text-lg font-medium mb-3 text-[#B0B0B0]">Background & Surface Colors</h3>
                            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                                <ColorSwatch color="#121212" name="Background Dark" usage="Main background" />
                                <ColorSwatch color="#1A1A1A" name="Surface Darker" usage="Elevated surfaces" />
                                <ColorSwatch color="#1E1E1E" name="Surface Dark" usage="Cards, panels" />
                                <ColorSwatch color="#2A2A2A" name="Border Dark" usage="Borders, dividers" />
                                <ColorSwatch color="#B0B0B0" name="Text Secondary" usage="Secondary text" />
                            </div>
                        </div>

                        {/* Text Colors */}
                        <div>
                            <h3 className="text-lg font-medium mb-3 text-[#B0B0B0]">Text Colors</h3>
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                <ColorSwatch color="#F5F5F5" name="Text Primary" usage="Primary text content" />
                                <ColorSwatch color="#B0B0B0" name="Text Secondary" usage="Secondary text, labels" />
                                <ColorSwatch color="#808080" name="Text Muted" usage="Muted text, placeholders" />
                            </div>
                        </div>
                    </div>
                </section>

                {/* Typography */}
                <section>
                    <h2 className="text-2xl font-semibold mb-6 text-[#F5F5F5]">Typography</h2>

                    <div className="space-y-4 bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                        <div className="border-b border-[#2A2A2A] pb-4">
                            <h1 className="text-3xl font-semibold text-[#F5F5F5]">Heading 1 - 3xl/Semibold</h1>
                            <code className="text-xs text-[#808080]">text-3xl font-semibold</code>
                        </div>
                        <div className="border-b border-[#2A2A2A] pb-4">
                            <h2 className="text-2xl font-semibold text-[#F5F5F5]">Heading 2 - 2xl/Semibold</h2>
                            <code className="text-xs text-[#808080]">text-2xl font-semibold</code>
                        </div>
                        <div className="border-b border-[#2A2A2A] pb-4">
                            <h3 className="text-xl font-semibold text-[#F5F5F5]">Heading 3 - xl/Semibold</h3>
                            <code className="text-xs text-[#808080]">text-xl font-semibold</code>
                        </div>
                        <div className="border-b border-[#2A2A2A] pb-4">
                            <h4 className="text-lg font-medium text-[#F5F5F5]">Heading 4 - lg/Medium</h4>
                            <code className="text-xs text-[#808080]">text-lg font-medium</code>
                        </div>
                        <div className="border-b border-[#2A2A2A] pb-4">
                            <p className="text-base text-[#F5F5F5]">Body Text - base/Normal</p>
                            <code className="text-xs text-[#808080]">text-base</code>
                        </div>
                        <div className="border-b border-[#2A2A2A] pb-4">
                            <p className="text-sm text-[#B0B0B0]">Small Text - sm/Secondary</p>
                            <code className="text-xs text-[#808080]">text-sm text-[#B0B0B0]</code>
                        </div>
                        <div>
                            <p className="text-xs text-[#808080]">Extra Small Text - xs/Muted</p>
                            <code className="text-xs text-[#808080]">text-xs text-[#808080]</code>
                        </div>
                    </div>
                </section>

                {/* Buttons */}
                <section>
                    <h2 className="text-2xl font-semibold mb-6 text-[#F5F5F5]">Buttons</h2>

                    <div className="space-y-6">
                        <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                            <h3 className="text-lg font-medium mb-4 text-[#B0B0B0]">Primary Buttons</h3>
                            <div className="flex flex-wrap gap-4">
                                <button className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150">
                                    Primary Button
                                </button>
                                <button className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center space-x-2">
                                    <Plus className="w-4 h-4" />
                                    <span>With Icon</span>
                                </button>
                                <button className="bg-[#0D47A1] text-white px-4 py-2 rounded-lg text-sm font-medium opacity-50 cursor-not-allowed">
                                    Disabled
                                </button>
                            </div>
                        </div>

                        <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                            <h3 className="text-lg font-medium mb-4 text-[#B0B0B0]">Success Buttons</h3>
                            <div className="flex flex-wrap gap-4">
                                <button className="bg-[#00C853] hover:bg-[#00B050] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150">
                                    Success Button
                                </button>
                                <button className="bg-[#00C853] hover:bg-[#00B050] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center space-x-2">
                                    <CheckCircle2 className="w-4 h-4" />
                                    <span>Confirm Action</span>
                                </button>
                            </div>
                        </div>

                        <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                            <h3 className="text-lg font-medium mb-4 text-[#B0B0B0]">Danger Buttons</h3>
                            <div className="flex flex-wrap gap-4">
                                <button className="bg-[#D32F2F] hover:bg-[#B71C1C] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150">
                                    Danger Button
                                </button>
                                <button className="bg-[#D32F2F] hover:bg-[#B71C1C] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center space-x-2">
                                    <Trash2 className="w-4 h-4" />
                                    <span>Delete</span>
                                </button>
                            </div>
                        </div>

                        <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                            <h3 className="text-lg font-medium mb-4 text-[#B0B0B0]">Ghost Buttons</h3>
                            <div className="flex flex-wrap gap-4">
                                <button className="text-[#B0B0B0] hover:text-[#F5F5F5] hover:bg-[#2A2A2A] px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150">
                                    Ghost Button
                                </button>
                                <button className="text-[#B0B0B0] hover:text-[#F5F5F5] hover:bg-[#2A2A2A] px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center space-x-2">
                                    <Filter className="w-4 h-4" />
                                    <span>Filter</span>
                                </button>
                            </div>
                        </div>

                        <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                            <h3 className="text-lg font-medium mb-4 text-[#B0B0B0]">Icon Buttons</h3>
                            <div className="flex flex-wrap gap-4">
                                <button className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors duration-150">
                                    <Settings className="w-4 h-4 text-[#808080]" />
                                </button>
                                <button className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150">
                                    <Edit3 className="w-4 h-4 text-[#808080]" />
                                </button>
                                <button className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150 text-[#D32F2F]">
                                    <Trash2 className="w-4 h-4" />
                                </button>
                                <button className="p-1 hover:bg-[#2A2A2A] rounded transition-colors duration-150">
                                    <MoreHorizontal className="w-4 h-4 text-[#808080]" />
                                </button>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Status Badges */}
                <section>
                    <h2 className="text-2xl font-semibold mb-6 text-[#F5F5F5]">Status Badges</h2>

                    <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                        <div className="flex flex-wrap gap-3">
                            <StatusBadge status="Active" />
                            <StatusBadge status="Running" />
                            <StatusBadge status="Draft" />
                            <StatusBadge status="Completed" />
                            <StatusBadge status="Paused" />
                            <StatusBadge status="Stopped" />
                            <StatusBadge status="Queued" />
                            <StatusBadge status="Inactive" />
                            <StatusBadge status="Responded" />
                            <StatusBadge status="Sent" />
                            <StatusBadge status="Opened" />
                        </div>
                    </div>
                </section>

                {/* Form Inputs */}
                <section>
                    <h2 className="text-2xl font-semibold mb-6 text-[#F5F5F5]">Form Inputs</h2>

                    <div className="space-y-6">
                        <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                            <h3 className="text-lg font-medium mb-4 text-[#B0B0B0]">Text Inputs</h3>
                            <div className="space-y-4 max-w-md">
                                <input
                                    type="text"
                                    placeholder="Default input"
                                    className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                                />
                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[#808080] w-4 h-4" />
                                    <input
                                        type="text"
                                        placeholder="Input with icon"
                                        className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg pl-10 pr-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors duration-150"
                                    />
                                </div>
                                <input
                                    type="text"
                                    placeholder="Focused state"
                                    className="w-full bg-[#1E1E1E] border border-[#0D47A1] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none transition-colors duration-150"
                                />
                            </div>
                        </div>

                        <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                            <h3 className="text-lg font-medium mb-4 text-[#B0B0B0]">Select Dropdowns</h3>
                            <div className="space-y-4 max-w-md">
                                <select className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0D47A1] transition-colors duration-150">
                                    <option>All Campaigns</option>
                                    <option>Campaign 1</option>
                                    <option>Campaign 2</option>
                                </select>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Cards */}
                <section>
                    <h2 className="text-2xl font-semibold mb-6 text-[#F5F5F5]">Cards & Containers</h2>

                    <div className="space-y-6">
                        {/* Stat Card */}
                        <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                            <h3 className="text-lg font-medium mb-4 text-[#B0B0B0]">Stat Cards</h3>
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                <StatCard
                                    icon={Send}
                                    iconColor="text-[#0D47A1]"
                                    value="1,234"
                                    label="Messages Sent"
                                    change="+12%"
                                />
                                <StatCard
                                    icon={MessageCircle}
                                    iconColor="text-[#00C853]"
                                    value="89.5%"
                                    label="Delivery Rate"
                                    change="+5%"
                                />
                                <StatCard
                                    icon={Target}
                                    iconColor="text-[#FFB300]"
                                    value="8"
                                    label="Active Accounts"
                                    change="0"
                                />
                                <StatCard
                                    icon={TrendingUp}
                                    iconColor="text-[#1976D2]"
                                    value="12"
                                    label="Active Campaigns"
                                    change="+2"
                                />
                            </div>
                        </div>

                        {/* Campaign Card */}
                        <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                            <h3 className="text-lg font-medium mb-4 text-[#B0B0B0]">Campaign Card</h3>
                            <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6 hover:border-[#0D47A1] transition-colors duration-150 cursor-pointer">
                                <div className="flex items-start justify-between mb-4">
                                    <div>
                                        <h3 className="text-[#F5F5F5] font-medium text-lg mb-1">Sample Campaign</h3>
                                        <p className="text-[#808080] text-sm">Technology • Active</p>
                                    </div>
                                    <div className="flex items-center space-x-2">
                                        <StatusBadge status="Active" />
                                        <button className="p-1 hover:bg-[#2A2A2A] rounded transition-colors duration-150">
                                            <MoreHorizontal className="w-4 h-4 text-[#808080]" />
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-3 gap-4 mb-4">
                                    <div>
                                        <div className="text-xl font-semibold text-[#F5F5F5]">250</div>
                                        <div className="text-[#808080] text-xs">Total Leads</div>
                                    </div>
                                    <div>
                                        <div className="text-xl font-semibold text-[#0D47A1]">185</div>
                                        <div className="text-[#808080] text-xs">Messages Sent</div>
                                    </div>
                                    <div>
                                        <div className="text-xl font-semibold text-[#FFB300]">74%</div>
                                        <div className="text-[#808080] text-xs">Progress</div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between text-sm mb-4">
                                    <div className="text-[#808080]">
                                        Progress: <span className="text-[#F5F5F5] font-medium">74% contacted</span>
                                    </div>
                                    <div className="text-[#808080]">
                                        Updated 2 days ago
                                    </div>
                                </div>

                                <div className="flex items-center justify-between pt-4 border-t border-[#2A2A2A]">
                                    <div className="flex items-center space-x-2">
                                        <Play className="w-4 h-4 text-[#00C853]" />
                                        <span className="text-[#808080] text-sm">Active</span>
                                    </div>
                                    <div className="flex items-center space-x-1">
                                        <button className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150">
                                            <Edit3 className="w-4 h-4 text-[#808080]" />
                                        </button>
                                        <button className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150">
                                            <BarChart3 className="w-4 h-4 text-[#808080]" />
                                        </button>
                                        <button className="p-1.5 hover:bg-[#2A2A2A] rounded transition-colors duration-150 text-[#D32F2F]">
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Navigation */}
                <section>
                    <h2 className="text-2xl font-semibold mb-6 text-[#F5F5F5]">Navigation Elements</h2>

                    <div className="space-y-6">
                        {/* Tabs */}
                        <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                            <h3 className="text-lg font-medium mb-4 text-[#B0B0B0]">Tab Pills</h3>
                            <div className="flex items-center space-x-1 bg-[#121212] p-1 rounded-lg border border-[#2A2A2A] w-fit">
                                <button className="px-4 py-2 text-sm font-medium rounded-md bg-[#0D47A1] text-white">
                                    Active
                                </button>
                                <button className="px-4 py-2 text-sm font-medium rounded-md text-[#808080] hover:text-[#F5F5F5] hover:bg-[#2A2A2A]">
                                    Completed
                                </button>
                                <button className="px-4 py-2 text-sm font-medium rounded-md text-[#808080] hover:text-[#F5F5F5] hover:bg-[#2A2A2A]">
                                    Stopped
                                </button>
                            </div>
                        </div>

                        {/* Sidebar Navigation */}
                        <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                            <h3 className="text-lg font-medium mb-4 text-[#B0B0B0]">Sidebar Navigation Items</h3>
                            <nav className="flex flex-col space-y-1 max-w-xs">
                                <div className="flex items-center justify-between px-3 py-2 rounded-lg text-[#F5F5F5] bg-[#0D47A1]">
                                    <div className="flex items-center space-x-3">
                                        <Target className="w-4 h-4" />
                                        <span className="text-sm font-medium">Campaigns</span>
                                    </div>
                                    <span className="text-xs bg-[#2A2A2A] text-[#B0B0B0] px-2 py-1 rounded-full">12</span>
                                </div>
                                <div className="flex items-center justify-between px-3 py-2 rounded-lg text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5] cursor-pointer">
                                    <div className="flex items-center space-x-3">
                                        <Users className="w-4 h-4" />
                                        <span className="text-sm font-medium">Leads</span>
                                    </div>
                                    <span className="text-xs bg-[#2A2A2A] text-[#B0B0B0] px-2 py-1 rounded-full">245</span>
                                </div>
                                <div className="flex items-center space-x-3 px-3 py-2 rounded-lg text-[#808080] hover:bg-[#2A2A2A] hover:text-[#F5F5F5] cursor-pointer">
                                    <Settings className="w-4 h-4" />
                                    <span className="text-sm font-medium">Settings</span>
                                </div>
                            </nav>
                        </div>
                    </div>
                </section>

                {/* Loading States */}
                <section>
                    <h2 className="text-2xl font-semibold mb-6 text-[#F5F5F5]">Loading States</h2>

                    <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                        <div className="space-y-6">
                            <div className="flex items-center space-x-2">
                                <Loader2 className="w-5 h-5 animate-spin text-[#0D47A1]" />
                                <span className="text-[#B0B0B0]">Loading...</span>
                            </div>

                            <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6 animate-pulse">
                                <div className="flex items-start justify-between mb-4">
                                    <div className="flex-1">
                                        <div className="h-6 bg-[#2A2A2A] rounded w-3/4 mb-2"></div>
                                        <div className="h-4 bg-[#2A2A2A] rounded w-1/2"></div>
                                    </div>
                                </div>
                                <div className="grid grid-cols-3 gap-4">
                                    <div>
                                        <div className="h-6 bg-[#2A2A2A] rounded w-12 mb-1"></div>
                                        <div className="h-3 bg-[#2A2A2A] rounded w-16"></div>
                                    </div>
                                    <div>
                                        <div className="h-6 bg-[#2A2A2A] rounded w-12 mb-1"></div>
                                        <div className="h-3 bg-[#2A2A2A] rounded w-20"></div>
                                    </div>
                                    <div>
                                        <div className="h-6 bg-[#2A2A2A] rounded w-12 mb-1"></div>
                                        <div className="h-3 bg-[#2A2A2A] rounded w-14"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Spacing & Layout */}
                <section>
                    <h2 className="text-2xl font-semibold mb-6 text-[#F5F5F5]">Spacing Scale</h2>

                    <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                        <div className="space-y-4">
                            <SpacingExample size="1" px="4px" />
                            <SpacingExample size="2" px="8px" />
                            <SpacingExample size="3" px="12px" />
                            <SpacingExample size="4" px="16px" />
                            <SpacingExample size="6" px="24px" />
                            <SpacingExample size="8" px="32px" />
                            <SpacingExample size="12" px="48px" />
                        </div>
                    </div>
                </section>

                {/* Border Radius */}
                <section>
                    <h2 className="text-2xl font-semibold mb-6 text-[#F5F5F5]">Border Radius</h2>

                    <div className="bg-[#1E1E1E] rounded-xl p-6 border border-[#2A2A2A]">
                        <div className="flex flex-wrap gap-6">
                            <div className="text-center">
                                <div className="w-20 h-20 bg-[#0D47A1] rounded mb-2"></div>
                                <span className="text-xs text-[#808080]">rounded (0.25rem)</span>
                            </div>
                            <div className="text-center">
                                <div className="w-20 h-20 bg-[#0D47A1] rounded-md mb-2"></div>
                                <span className="text-xs text-[#808080]">rounded-md (0.375rem)</span>
                            </div>
                            <div className="text-center">
                                <div className="w-20 h-20 bg-[#0D47A1] rounded-lg mb-2"></div>
                                <span className="text-xs text-[#808080]">rounded-lg (0.5rem)</span>
                            </div>
                            <div className="text-center">
                                <div className="w-20 h-20 bg-[#0D47A1] rounded-xl mb-2"></div>
                                <span className="text-xs text-[#808080]">rounded-xl (0.75rem)</span>
                            </div>
                            <div className="text-center">
                                <div className="w-20 h-20 bg-[#0D47A1] rounded-2xl mb-2"></div>
                                <span className="text-xs text-[#808080]">rounded-2xl (1rem)</span>
                            </div>
                            <div className="text-center">
                                <div className="w-20 h-20 bg-[#0D47A1] rounded-full mb-2"></div>
                                <span className="text-xs text-[#808080]">rounded-full</span>
                            </div>
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
};

// Helper Components

const ColorSwatch = ({ color, name, usage }: { color: string; name: string; usage: string }) => (
    <div className="space-y-2">
        <div className="w-full h-20 rounded-lg border border-[#2A2A2A]" style={{ backgroundColor: color }}></div>
        <div>
            <div className="text-sm font-medium text-[#F5F5F5]">{name}</div>
            <div className="text-xs text-[#808080] font-mono">{color}</div>
            <div className="text-xs text-[#B0B0B0] mt-1">{usage}</div>
        </div>
    </div>
);

const StatusBadge = ({ status }: { status: string }) => {
    const styles: { [key: string]: string } = {
        'Active': 'bg-[#00C853] text-white',
        'Draft': 'bg-[#808080] text-white',
        'Completed': 'bg-[#0D47A1] text-white',
        'Paused': 'bg-[#FF9800] text-white',
        'Stopped': 'bg-[#D32F2F] text-white',
        'Responded': 'bg-[#00C853] text-white',
        'Sent': 'bg-[#1976D2] text-white',
        'Opened': 'bg-[#FFB300] text-black',
        'Meeting Scheduled': 'bg-[#9C27B0] text-white',
        'Bounced': 'bg-[#D32F2F] text-white',
        'Running': 'bg-[#00C853] text-white',
        'Queued': 'bg-[#FFB300] text-white',
        'Inactive': 'bg-[#808080] text-white'
    };

    return (
        <span className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium ${styles[status] || 'bg-[#2A2A2A] text-[#B0B0B0]'}`}>
            {status}
        </span>
    );
};

const StatCard = ({ icon: Icon, iconColor, value, label, change }: any) => (
    <div className="bg-[#121212] rounded-xl p-4 border border-[#2A2A2A]">
        <div className="flex items-center justify-between mb-3">
            <Icon className={`w-5 h-5 ${iconColor}`} />
            {change && (
                <div className={`text-xs ${change.startsWith('+') ? 'text-[#00C853]' : change === '0' ? 'text-[#808080]' : 'text-[#D32F2F]'}`}>
                    {change !== '0' && change}
                </div>
            )}
        </div>
        <div className="text-2xl font-semibold text-[#F5F5F5] mb-1">{value}</div>
        <div className="text-[#B0B0B0] text-sm">{label}</div>
    </div>
);

const SpacingExample = ({ size, px }: { size: string; px: string }) => (
    <div className="flex items-center space-x-4">
        <div className="w-24 text-sm text-[#B0B0B0] font-mono">space-{size}</div>
        <div className="bg-[#0D47A1] rounded" style={{ width: px, height: '24px' }}></div>
        <div className="text-xs text-[#808080]">{px}</div>
    </div>
);

export default DesignSystem;
