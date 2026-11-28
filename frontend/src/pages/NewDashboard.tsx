import React, { useState } from 'react';
import {
    Search,
    Settings,
    Bell,
    Mail,
    Linkedin,
    Instagram,
    Check,
    Edit2,
    ArrowUpRight,
    MoreHorizontal,
    Menu
} from 'lucide-react';
import { FaTwitter } from 'react-icons/fa';
import DashboardSidebar from '../components/DashboardSidebar';

const NewDashboard = () => {
    // Determine active page for sidebar (hardcoded for now as we are on new-dash)
    const [activePage, setActivePage] = useState('new-dash');
    const [showMobileSidebar, setShowMobileSidebar] = useState(false);

    // --- Components ---

    // 1. The "Super-Rounded" Card - ADAPTED to #121212 to sit on #1E1E1E Surface
    const DashboardCard = ({ children, className }: { children: React.ReactNode, className?: string }) => (
        <div className={`bg-[#121212] border border-[#2A2A2A] rounded-[24px] p-5 ${className}`}>
            {children}
        </div>
    );

    // 2. The "Neon Waveform" Header - ADAPTED to #121212
    const SystemPulse = () => (
        <div className="flex items-center justify-between bg-[#121212] border border-[#2A2A2A] rounded-full px-6 py-3 mb-6">
            <div className="flex items-center gap-4">
                <div className="relative">
                    <div className="w-2.5 h-2.5 bg-[#00C853] rounded-full animate-ping absolute opacity-75"></div>
                    <div className="w-2.5 h-2.5 bg-[#00C853] rounded-full relative"></div>
                </div>
                <div>
                    <h2 className="text-[#F5F5F5] font-bold text-xs tracking-wide">Global Engine Health</h2>
                    <p className="text-[#808080] text-[10px] font-medium">System Online • Protecting Accounts</p>
                </div>
            </div>

            <div className="flex items-center gap-1 h-6">
                {Array.from({ length: 20 }).map((_, i) => (
                    <div
                        key={i}
                        className="w-1 bg-gradient-to-t from-[#00C853]/20 to-[#00C853] rounded-full"
                        style={{
                            height: `${Math.random() * 100}%`,
                            opacity: Math.random() > 0.5 ? 1 : 0.3
                        }}
                    />
                ))}
            </div>
        </div>
    );

    // 3. Active Playbooks (Wide List) - Compacted
    const ActiveEngines = () => (
        <DashboardCard className="h-full flex flex-col">
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-[#F5F5F5] tracking-tight">Active Playbooks</h3>
                <button className="p-1.5 rounded-full hover:bg-[#2A2A2A] transition group">
                    <Search className="text-[#808080] group-hover:text-[#F5F5F5]" size={16} />
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Item 1 - LinkedIn */}
                <div className="group flex flex-col justify-between p-4 rounded-2xl bg-[#1E1E1E] hover:bg-[#2A2A2A] transition border border-[#2A2A2A] hover:border-[#333] cursor-pointer h-32">
                    <div className="flex justify-between items-start">
                        <div className="w-10 h-10 rounded-full bg-[#0077B5]/20 flex items-center justify-center text-[#0077B5]">
                            <Linkedin size={20} fill="currentColor" />
                        </div>
                        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#00C853]/10 border border-[#00C853]/20">
                            <div className="w-1 h-1 rounded-full bg-[#00C853]"></div>
                            <span className="text-[#00C853] text-[9px] font-bold tracking-wider uppercase">Active</span>
                        </div>
                    </div>
                    <div>
                        <span className="block text-2xl font-bold text-[#F5F5F5] mb-0.5">45</span>
                        <h4 className="text-[#808080] font-medium text-[10px] uppercase tracking-wide">Freelancer Hunt</h4>
                    </div>
                </div>

                {/* Item 2 - Instagram */}
                <div className="group flex flex-col justify-between p-4 rounded-2xl bg-[#1E1E1E] hover:bg-[#2A2A2A] transition border border-[#2A2A2A] hover:border-[#333] cursor-pointer h-32">
                    <div className="flex justify-between items-start">
                        <div className="w-10 h-10 rounded-full bg-[#E1306C]/20 flex items-center justify-center text-[#E1306C]">
                            <Instagram size={20} />
                        </div>
                        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#FF9800]/10 border border-[#FF9800]/20">
                            <div className="w-1 h-1 rounded-full bg-[#FF9800]"></div>
                            <span className="text-[#FF9800] text-[9px] font-bold tracking-wider uppercase">Paused</span>
                        </div>
                    </div>
                    <div>
                        <span className="block text-2xl font-bold text-[#666] mb-0.5">0</span>
                        <h4 className="text-[#808080] font-medium text-[10px] uppercase tracking-wide">Story Warmer</h4>
                    </div>
                </div>

                {/* Item 3 - X/Twitter */}
                <div className="group flex flex-col justify-between p-4 rounded-2xl bg-[#1E1E1E] hover:bg-[#2A2A2A] transition border border-[#2A2A2A] hover:border-[#333] cursor-pointer h-32">
                    <div className="flex justify-between items-start">
                        <div className="w-10 h-10 rounded-full bg-[#1DA1F2]/20 flex items-center justify-center text-[#1DA1F2]">
                            <FaTwitter size={20} />
                        </div>
                        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#00C853]/10 border border-[#00C853]/20">
                            <div className="w-1 h-1 rounded-full bg-[#00C853]"></div>
                            <span className="text-[#00C853] text-[9px] font-bold tracking-wider uppercase">Active</span>
                        </div>
                    </div>
                    <div>
                        <span className="block text-2xl font-bold text-[#F5F5F5] mb-0.5">128</span>
                        <h4 className="text-[#808080] font-medium text-[10px] uppercase tracking-wide">X Growth</h4>
                    </div>
                </div>
            </div>
        </DashboardCard>
    );

    // 4. Key Fields (Sidebar) - Compacted
    const KeyFields = () => (
        <DashboardCard>
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-[#F5F5F5] tracking-tight">Key Fields</h3>
                <button className="text-[10px] font-bold text-[#808080] hover:text-[#F5F5F5] transition uppercase">Edit</button>
            </div>

            <div className="space-y-2">
                {['Decision Maker', 'Project Defined', 'Has Budget'].map((label, i) => (
                    <div key={i} className="flex items-stretch gap-2 group cursor-pointer">
                        <div className="flex-1 flex items-center gap-3 pl-3 pr-4 py-2 border border-[#2A2A2A] bg-[#1E1E1E] rounded-full hover:bg-[#2A2A2A] transition group-hover:border-[#333]">
                            <div className="w-6 h-6 rounded-full bg-[#121212] flex items-center justify-center shadow-sm border border-[#2A2A2A] shrink-0">
                                <Check size={10} strokeWidth={4} className="text-[#F5F5F5]" />
                            </div>
                            <span className="font-bold text-[#F5F5F5] text-sm tracking-tight truncate">{label}</span>
                        </div>
                    </div>
                ))}
            </div>
        </DashboardCard>
    );

    // 5. Gauge Chart Component - Compacted
    const GaugeChart = ({ score = 92, size = 120 }) => {
        const totalTicks = 35;
        return (
            <div style={{ width: size, height: size }} className="relative flex items-center justify-center">
                <div className="relative w-full h-full flex items-center justify-center">
                    {Array.from({ length: totalTicks }).map((_, i) => {
                        const angleRange = 260;
                        const startAngle = -220;
                        const tickAngle = startAngle + (i / (totalTicks - 1)) * angleRange;

                        const activeTicks = Math.floor((score / 100) * totalTicks);
                        const isActive = i <= activeTicks;

                        let color = '#2A2A2A';
                        if (isActive) {
                            const prog = i / activeTicks;
                            if (prog < 0.25) color = '#D32F2F';
                            else if (prog < 0.5) color = '#F472B6';
                            else if (prog < 0.75) color = '#1976D2';
                            else color = '#00C853';
                        }

                        return (
                            <div
                                key={i}
                                className="absolute w-[3px]"
                                style={{
                                    height: '12px',
                                    backgroundColor: color,
                                    borderRadius: '10px',
                                    transform: `rotate(${tickAngle}deg) translate(0, -${size * 0.35}px)`
                                }}
                            ></div>
                        );
                    })}

                    <div className="absolute flex flex-col items-center justify-center inset-0 top-3">
                        <div className="text-4xl font-light text-[#F5F5F5] leading-none tracking-tight">{score}</div>
                        <div className="text-[10px] text-[#808080] font-bold uppercase tracking-widest mt-1">Score</div>
                    </div>
                </div>
            </div>
        );
    };

    // 6. Calendar Widget (Sidebar) - Compacted
    const CalendarWidget = () => (
        <DashboardCard className="h-full flex flex-col">
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-[#F5F5F5] tracking-tight">Calendar</h3>
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#2A2A2A] bg-[#1E1E1E] cursor-pointer hover:border-[#333] transition">
                    <span className="text-xs font-medium text-[#F5F5F5]">June</span>
                    <Check size={10} className="rotate-180 text-[#808080]" />
                </div>
            </div>

            {/* Day Strip (Compact) */}
            <div className="flex justify-between items-center mb-4 px-1 border-b border-[#2A2A2A] pb-3">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, i) => {
                    const dates = [5, 6, 7, 8, 9, 10, 11];
                    const isActive = day === 'W';
                    return (
                        <div key={i} className="flex flex-col items-center gap-1.5 cursor-pointer group">
                            <span className={`text-[9px] font-medium ${isActive ? 'text-[#F5F5F5]' : 'text-[#808080] group-hover:text-[#B0B0B0]'}`}>{day}</span>
                            <span className={`text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full transition-all ${isActive ? 'bg-[#F5F5F5] text-black shadow' : 'text-[#F5F5F5] group-hover:bg-[#2A2A2A]'}`}>
                                {dates[i]}
                            </span>
                        </div>
                    )
                })}
            </div>

            {/* Timeline Events (Compact) */}
            <div className="space-y-3">
                <div className="bg-[#1E1E1E] rounded-xl p-3 border border-[#2A2A2A] hover:border-[#333] transition">
                    <h4 className="text-[#F5F5F5] font-bold text-xs mb-0.5">Mesh Weekly</h4>
                    <p className="text-[#808080] text-[10px] font-medium mb-2">9:00 - 10:00 am</p>
                    <div className="flex -space-x-1.5">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="w-5 h-5 rounded-full border border-[#121212] bg-[#2A2A2A] overflow-hidden">
                                <img src={`https://i.pravatar.cc/150?u=${i + 20}`} alt="User" className="w-full h-full object-cover" />
                            </div>
                        ))}
                    </div>
                </div>
                <div className="bg-[#1E1E1E] rounded-xl p-3 border border-[#2A2A2A] hover:border-[#333] transition">
                    <h4 className="text-[#F5F5F5] font-bold text-xs mb-0.5">Gamification Demo</h4>
                    <p className="text-[#808080] text-[10px] font-medium mb-2">10:45 - 11:45 am</p>
                    <div className="flex -space-x-1.5">
                        {[4, 5].map(i => (
                            <div key={i} className="w-5 h-5 rounded-full border border-[#121212] bg-[#2A2A2A] overflow-hidden">
                                <img src={`https://i.pravatar.cc/150?u=${i + 30}`} alt="User" className="w-full h-full object-cover" />
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </DashboardCard>
    );

    return (
        <div className="h-screen bg-[#121212] flex fixed inset-0 font-sans selection:bg-[#0D47A1]/30">
            {/* Sidebar - Fixed */}
            <DashboardSidebar activePage={activePage} setActivePage={setActivePage} />

            {/* Main Content Container - Floating Panel (Copied from Dashboard.tsx structure) */}
            <div className="fixed left-0 lg:left-72 right-0 top-0 bottom-0 p-2 sm:pl-4 sm:pr-6 lg:pl-2 lg:pr-6 py-4 sm:py-6">
                <div className="bg-[#1E1E1E] rounded-[2rem] shadow-2xl h-full flex flex-col overflow-hidden relative">

                    {/* Top Navbar (Pinned inside the Rounded Card) */}
                    <nav className="px-8 py-6 flex items-center justify-between bg-[#1E1E1E] z-40 mb-2">
                        <div className="flex items-center gap-3 lg:hidden">
                            <button
                                className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors"
                                onClick={() => setShowMobileSidebar(true)}
                            >
                                <Menu className="w-5 h-5 text-[#808080]" />
                            </button>

                        </div>


                        <div className="flex items-center gap-3">
                            <button className="w-8 h-8 rounded-full border border-[#2A2A2A] bg-[#121212] flex items-center justify-center text-[#B0B0B0] hover:text-[#F5F5F5] hover:bg-[#2A2A2A] transition">
                                <Settings size={16} />
                            </button>
                            <button className="w-8 h-8 rounded-full border border-[#2A2A2A] bg-[#121212] flex items-center justify-center text-[#B0B0B0] hover:text-[#F5F5F5] hover:bg-[#2A2A2A] transition relative">
                                <div className="absolute top-1.5 right-2 w-1.5 h-1.5 bg-[#D32F2F] rounded-full border border-[#121212]"></div>
                                <Bell size={16} />
                            </button>
                        </div>
                    </nav>

                    {/* Scrollable Main Content */}
                    <main className="px-8 pb-12 overflow-y-auto flex-1 scrollbar-hide">
                        <div className="max-w-[1400px] mx-auto">
                            <SystemPulse />

                            {/* 12-Column Grid with 8/4 Split (Reduced Gap) */}
                            <div className="grid grid-cols-12 gap-6">

                                {/* Main Column (Col-8) */}
                                <div className="col-span-12 xl:col-span-8 space-y-6">

                                    {/* Hero Card: Wide & Integrated - Compacted */}
                                    <DashboardCard className="relative overflow-hidden group border border-[#0D47A1]/20 p-6">
                                        {/* BGs */}
                                        <div className="absolute top-0 right-0 w-80 h-80 bg-[#0D47A1]/10 rounded-full blur-[80px] -z-10 group-hover:bg-[#0D47A1]/20 transition duration-700"></div>

                                        <div className="flex justify-between items-start mb-6">
                                            <div className="flex items-center gap-3">
                                                <div className="bg-[#1E1E1E] px-2.5 py-1 rounded-full border border-[#2A2A2A] flex items-center gap-1.5">
                                                    <div className="w-1.5 h-1.5 bg-[#00C853] rounded-full animate-pulse"></div>
                                                    <span className="text-[10px] font-bold text-[#F5F5F5] tracking-wide">Reply 2m ago</span>
                                                </div>
                                                <div className="bg-[#00C853]/10 px-2.5 py-1 rounded-full border border-[#00C853]/20 text-[#00C853] text-[9px] font-bold uppercase tracking-wider">
                                                    High Intent
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex flex-col md:flex-row items-center gap-6 mb-6">
                                            {/* Left: Avatar & Message */}
                                            <div className="flex-1 flex gap-5">
                                                <div className="w-20 h-20 rounded-full border-2 border-[#2A2A2A] p-0.5 relative shrink-0">
                                                    <img src="https://i.pravatar.cc/150?u=marty" alt="Lead" className="w-full h-full rounded-full object-cover" />
                                                    <div className="absolute bottom-1 right-1 w-6 h-6 bg-[#0077B5] rounded-full border-[3px] border-[#121212] flex items-center justify-center text-white text-[10px]">
                                                        <Linkedin size={12} fill="currentColor" />
                                                    </div>
                                                </div>
                                                <div className="flex-1 space-y-3">
                                                    <div>
                                                        <h2 className="text-3xl font-bold text-[#F5F5F5] tracking-tight leading-tight">Omimex Canada Ltd</h2>
                                                        <div className="flex items-center gap-2 mt-0.5">
                                                            <span className="text-[#B0B0B0] font-medium text-xs">Marty Lottenberg</span>
                                                            <span className="text-[#2A2A2A] text-[10px]">•</span>
                                                            <span className="text-[#808080] text-xs">CEO at Madira Ink</span>
                                                        </div>
                                                    </div>
                                                    <div className="bg-[#1E1E1E] rounded-xl p-4 border border-[#2A2A2A] relative">
                                                        <div className="absolute top-4 -left-1.5 w-3 h-3 bg-[#1E1E1E] transform rotate-45 border-l border-b border-[#2A2A2A]"></div>
                                                        <p className="text-[#B0B0B0] italic text-base leading-relaxed">
                                                            "Hey Dylan, thanks for the intro. I'd love to see a demo of the automation suite next Tuesday. Does 2pm work?"
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Right: Integrated AI Gauge */}
                                            <div className="shrink-0 flex flex-col items-center justify-center pl-6 md:border-l border-[#2A2A2A]">
                                                <GaugeChart score={92} size={145} />
                                            </div>
                                        </div>

                                        <button className="w-full bg-[#F5F5F5] text-black py-4 rounded-full font-bold text-lg hover:scale-[1.01] transition shadow-[0_0_30px_rgba(255,255,255,0.1)] active:scale-95">
                                            Reply Now
                                        </button>
                                    </DashboardCard>

                                    {/* Active Playbooks (Wide) */}
                                    <ActiveEngines />
                                </div>

                                {/* Sidebar Column (Col-4) */}
                                <div className="col-span-12 xl:col-span-4 space-y-6">
                                    <CalendarWidget />
                                    <KeyFields />
                                </div>

                            </div>
                        </div>
                    </main>
                </div>
            </div>
        </div>
    );
};

export default NewDashboard;
