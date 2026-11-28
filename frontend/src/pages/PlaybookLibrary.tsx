import React from 'react';
import {
    Home,
    Library,
    Settings,
    Linkedin,
    Instagram,
    Globe,
    Lock,
    Play,
    Activity,
    Search,
    Bell,
    Command
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const PlaybookLibrary = () => {
    const navigate = useNavigate();

    // Waveform Component for "Activity" visualization
    const Waveform = ({ active = false }) => (
        <div className="flex items-center gap-[3px] h-8">
            {Array.from({ length: 12 }).map((_, i) => {
                // Random heights for visual variance
                const height = [40, 70, 30, 100, 60, 80, 40, 90, 50, 70, 40, 60][i];
                return (
                    <div
                        key={i}
                        className={`w-[3px] rounded-full transition-all duration-500 ${active ? 'bg-[#00C853]' : 'bg-[#333]'}`}
                        style={{
                            height: `${height}%`,
                            opacity: active ? 1 : 0.3
                        }}
                    />
                );
            })}
        </div>
    );

    return (
        <div className="flex h-screen bg-[#050505] text-white font-sans overflow-hidden selection:bg-[#00C853]/30">
            {/* Sidebar Rail - Minimalist */}
            <div className="w-20 border-r border-[#1E1E1E] flex flex-col items-center py-8 gap-8 shrink-0 relative z-20 bg-[#050505]">
                <div className="w-10 h-10 rounded-full bg-[#121212] flex items-center justify-center border border-[#333] mb-4">
                    <div className="w-4 h-4 bg-[#00C853] rounded-full shadow-[0_0_10px_#00C853]"></div>
                </div>

                <button
                    onClick={() => navigate('/new-dash')}
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-[#808080] hover:text-white hover:bg-[#1E1E1E] transition"
                >
                    <Home size={20} strokeWidth={1.5} />
                </button>
                <button className="w-10 h-10 rounded-xl flex items-center justify-center text-[#00C853] bg-[#1E1E1E] border border-[#333] transition shadow-lg shadow-[#00C853]/10">
                    <Library size={20} strokeWidth={1.5} />
                </button>
                <button className="w-10 h-10 rounded-xl flex items-center justify-center text-[#808080] hover:text-white hover:bg-[#1E1E1E] transition">
                    <Settings size={20} strokeWidth={1.5} />
                </button>

                <div className="mt-auto flex flex-col gap-6">
                    <button className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden border border-[#333]">
                        <img src="https://i.pravatar.cc/150?u=dylan" alt="User" className="w-full h-full object-cover" />
                    </button>
                </div>
            </div>

            {/* Main Content Area */}
            <main className="flex-1 overflow-y-auto relative">
                {/* Subtle Spotlight Background Effect */}
                <div className="fixed top-0 left-0 w-full h-[500px] bg-gradient-to-b from-[#121212] to-transparent pointer-events-none opacity-50 z-0"></div>

                <div className="p-12 max-w-[1600px] mx-auto relative z-10">
                    {/* Header */}
                    <header className="flex justify-between items-end mb-16">
                        <div>
                            <h1 className="text-5xl font-medium tracking-tight mb-3 text-white">Workflow Library</h1>
                            <p className="text-[#808080] text-lg font-medium tracking-wide">Select a strategy to launch your engine.</p>
                        </div>

                        <div className="flex gap-4">
                            <div className="relative group">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#808080] group-focus-within:text-white transition" size={18} />
                                <input
                                    type="text"
                                    placeholder="Search strategies..."
                                    className="bg-[#121212] border border-[#1E1E1E] text-white pl-12 pr-6 py-3 rounded-full w-64 focus:outline-none focus:border-[#333] focus:w-80 transition-all duration-300 placeholder-[#444]"
                                />
                            </div>
                            <button className="w-12 h-12 rounded-full border border-[#1E1E1E] bg-[#121212] flex items-center justify-center text-[#808080] hover:text-white hover:border-[#333] transition">
                                <Bell size={18} />
                            </button>
                        </div>
                    </header>

                    {/* Strategy Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">

                        {/* Card 1: LinkedIn Connector (Active) */}
                        <div className="bg-[#121212] rounded-[2rem] p-8 relative group border border-[#1E1E1E] hover:border-[#333] transition-all duration-300 hover:shadow-[0_0_40px_-10px_rgba(0,0,0,0.5)] flex flex-col justify-between min-h-[420px]">
                            {/* Top Glow Accent */}
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1/2 h-1 bg-[#00C853] rounded-b-full opacity-50 shadow-[0_0_20px_#00C853]"></div>

                            <div>
                                <div className="flex justify-between items-start mb-10">
                                    <div className="w-16 h-16 rounded-[1.5rem] bg-[#0077B5]/10 border border-[#0077B5]/20 flex items-center justify-center text-[#0077B5]">
                                        <Linkedin size={32} strokeWidth={1.5} />
                                    </div>
                                    <div className="bg-[#00C853]/10 border border-[#00C853]/20 px-4 py-1.5 rounded-full flex items-center gap-2">
                                        <div className="w-1.5 h-1.5 bg-[#00C853] rounded-full animate-pulse"></div>
                                        <span className="text-[#00C853] text-[10px] font-bold tracking-widest uppercase">Active</span>
                                    </div>
                                </div>

                                <h3 className="text-3xl font-medium text-white mb-2 tracking-tight">LinkedIn Connector</h3>
                                <p className="text-[#808080] text-sm leading-relaxed mb-8">
                                    Automated connection requests and follow-ups. Expand your network with precision targeting.
                                </p>

                                {/* Visual Hook */}
                                <div className="mb-8 p-6 rounded-[1.5rem] bg-[#0A0A0A] border border-[#1E1E1E] flex items-center justify-between">
                                    <span className="text-xs uppercase text-[#444] font-bold tracking-widest">Live Activity</span>
                                    <Waveform active={true} />
                                </div>
                            </div>

                            <button className="w-full bg-white text-black py-4 rounded-full font-bold text-sm tracking-wide hover:scale-[1.02] transition active:scale-95 shadow-[0_0_20px_rgba(255,255,255,0.1)] flex items-center justify-center gap-2">
                                <Play size={16} fill="black" />
                                LAUNCH CAMPAIGN
                            </button>
                        </div>

                        {/* Card 2: Instagram Warm-up (Locked) */}
                        <div className="bg-[#121212] rounded-[2rem] p-8 relative group border border-[#1E1E1E] hover:border-[#333] transition-all duration-300 flex flex-col justify-between min-h-[420px]">
                            <div>
                                <div className="flex justify-between items-start mb-10">
                                    <div className="w-16 h-16 rounded-[1.5rem] bg-[#E1306C]/10 border border-[#E1306C]/20 flex items-center justify-center text-[#E1306C]">
                                        <Instagram size={32} strokeWidth={1.5} />
                                    </div>
                                    <div className="bg-[#1E1E1E] border border-[#333] px-4 py-1.5 rounded-full flex items-center gap-2">
                                        <Lock size={10} className="text-[#808080]" />
                                        <span className="text-[#808080] text-[10px] font-bold tracking-widest uppercase">Pro Tier</span>
                                    </div>
                                </div>

                                <h3 className="text-3xl font-medium text-white mb-2 tracking-tight opacity-80">Instagram Warm-up</h3>
                                <p className="text-[#666] text-sm leading-relaxed mb-8">
                                    Engage with story views and likes before DMing. Increases response rate by 40%.
                                </p>

                                {/* Visual Hook - Inactive */}
                                <div className="mb-8 p-6 rounded-[1.5rem] bg-[#0A0A0A] border border-[#1E1E1E] flex items-center justify-between opacity-50">
                                    <span className="text-xs uppercase text-[#444] font-bold tracking-widest">Preview</span>
                                    <Waveform active={false} />
                                </div>
                            </div>

                            <button className="w-full bg-transparent border border-[#333] text-[#808080] py-4 rounded-full font-bold text-sm tracking-wide hover:border-white hover:text-white transition active:scale-95 group-hover:bg-[#1E1E1E] flex items-center justify-center gap-2">
                                <Lock size={14} />
                                UNLOCK - $149
                            </button>
                        </div>

                        {/* Card 3: Omni-Channel God Mode (Locked/Gold) */}
                        <div className="bg-[#121212] rounded-[2rem] p-8 relative group border border-[#1E1E1E] hover:border-[#FFB300]/30 transition-all duration-300 flex flex-col justify-between min-h-[420px]">
                            <div>
                                <div className="flex justify-between items-start mb-10">
                                    <div className="w-16 h-16 rounded-[1.5rem] bg-[#FFB300]/10 border border-[#FFB300]/20 flex items-center justify-center text-[#FFB300]">
                                        <Globe size={32} strokeWidth={1.5} />
                                    </div>
                                    <div className="bg-[#FFB300]/10 border border-[#FFB300]/20 px-4 py-1.5 rounded-full flex items-center gap-2">
                                        <span className="text-[#FFB300] text-[10px] font-bold tracking-widest uppercase">Ultimate</span>
                                    </div>
                                </div>

                                <h3 className="text-3xl font-medium text-white mb-2 tracking-tight">Omni-Channel God Mode</h3>
                                <p className="text-[#808080] text-sm leading-relaxed mb-8">
                                    Synchronize outreach across Email, LinkedIn, and X. The ultimate growth engine.
                                </p>

                                {/* Visual Hook - Gold Accent */}
                                <div className="mb-8 p-6 rounded-[1.5rem] bg-[#0A0A0A] border border-[#1E1E1E] flex items-center justify-between opacity-60">
                                    <span className="text-xs uppercase text-[#444] font-bold tracking-widest">Network Map</span>
                                    <Activity className="text-[#FFB300]" size={20} />
                                </div>
                            </div>

                            <button className="w-full bg-gradient-to-r from-[#FFB300] to-[#FFA000] text-black py-4 rounded-full font-bold text-sm tracking-wide hover:scale-[1.02] transition active:scale-95 shadow-[0_0_20px_rgba(255,179,0,0.2)] flex items-center justify-center gap-2 border-none">
                                <Lock size={14} />
                                UNLOCK - $299
                            </button>
                        </div>

                        {/* Placeholder for expansion */}
                        <div className="col-span-1 md:col-span-2 xl:col-span-3 border border-dashed border-[#1E1E1E] rounded-[2rem] p-8 flex items-center justify-center min-h-[200px] text-[#333] font-medium hover:border-[#333] hover:text-[#444] transition cursor-pointer">
                            + Import Custom Workflow
                        </div>

                    </div>
                </div>
            </main>
        </div>
    );
};

export default PlaybookLibrary;
