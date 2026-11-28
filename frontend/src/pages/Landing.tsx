import React, { useState, useEffect } from 'react';
import {
    ArrowRight, Menu, X, ShieldCheck, Users, Filter,
    Activity, Target, FileText, MessageSquare, CheckCircle,
    Zap, User, Check, X as XIcon, ArrowRightCircle, Clock, DollarSign
} from 'lucide-react';
import { authUtils } from '../utils/auth';

const colors = {
    // Core Palette - Premium Dark
    void: '#0A0A0B',
    obsidian: '#111113',
    slate: '#1A1A1F',
    charcoal: '#242429',

    // Accent Colors
    electricBlue: '#0066FF',
    electricBlueGlow: 'rgba(0, 102, 255, 0.4)',
    electricBlueLight: 'rgba(0, 102, 255, 0.08)',
    electricBlueBorder: 'rgba(0, 102, 255, 0.25)',
    gold: '#D4A853',
    goldGlow: 'rgba(212, 168, 83, 0.3)',

    // Text Hierarchy
    white: '#FFFFFF',
    silver: '#E8E8E8',
    muted: '#8A8A8A',
    dim: '#5A5A5A',

    // Status
    success: '#00D26A',
    successGlow: 'rgba(0, 210, 106, 0.15)',
    warning: '#F59E0B',
    warningGlow: 'rgba(245, 158, 11, 0.1)',
    error: '#EF4444',

    // Borders
    border: 'rgba(255, 255, 255, 0.06)',
    borderHover: 'rgba(255, 255, 255, 0.12)'
};

// Animated Flow Visualization Component - Intent Strike Model
const SDRFlowVisualization = () => {
    const [activeStep, setActiveStep] = useState(0);

    useEffect(() => {
        const stepInterval = setInterval(() => {
            setActiveStep(prev => (prev + 1) % 4);
        }, 2500);
        return () => clearInterval(stepInterval);
    }, []);

    // Signal triggers - representing the monitoring phase
    const signalTriggers = [
        { id: 1, type: 'competitor', active: true, delay: 0 },
        { id: 2, type: 'keyword', active: false, delay: 1 },
        { id: 3, type: 'competitor', active: true, delay: 2 },
        { id: 4, type: 'job-change', active: true, delay: 3 },
        { id: 5, type: 'keyword', active: false, delay: 4 },
        { id: 6, type: 'competitor', active: true, delay: 5 },
        { id: 7, type: 'influencer', active: true, delay: 6 },
        { id: 8, type: 'keyword', active: false, delay: 7 },
        { id: 9, type: 'competitor', active: true, delay: 8 },
        { id: 10, type: 'job-change', active: true, delay: 9 },
    ];

    return (
        <div className="relative w-full max-w-5xl mx-auto mt-16 mb-8">
            {/* Main Flow Container */}
            <div
                className="relative rounded-3xl border overflow-hidden p-6 md:p-10"
                style={{
                    background: 'linear-gradient(180deg, rgba(0, 163, 255, 0.05) 0%, #0A0A0A 100%)',
                    borderColor: 'rgba(0, 255, 65, 0.2)',
                    boxShadow: '0 40px 80px rgba(0, 0, 0, 0.6), 0 0 40px rgba(0, 255, 65, 0.1)'
                }}
            >
                {/* Animated grid background */}
                <div
                    className="absolute inset-0 opacity-[0.03]"
                    style={{
                        backgroundImage: `linear-gradient(#00FF41 1px, transparent 1px), linear-gradient(90deg, #00FF41 1px, transparent 1px)`,
                        backgroundSize: '32px 32px'
                    }}
                />

                {/* Safety Banner */}
                <div
                    className="relative z-10 mb-8 flex items-center justify-center gap-2 py-2 px-4 rounded-lg mx-auto w-fit"
                    style={{
                        backgroundColor: 'rgba(0, 255, 65, 0.08)',
                        border: '1px solid rgba(0, 255, 65, 0.3)',
                        boxShadow: '0 0 20px rgba(0, 255, 65, 0.1)'
                    }}
                >
                    <ShieldCheck size={14} style={{ color: '#00FF41' }} />
                    <span className="text-xs font-medium" style={{ color: '#00FF41' }}>
                        🔒 Your LinkedIn profile is never touched
                    </span>
                </div>

                {/* Flow Steps - Horizontal */}
                <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-6 lg:gap-2">

                    {/* Step 1: Signal Monitoring */}
                    <div className="flex flex-col items-center gap-3 flex-1">
                        <div
                            className="px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
                            style={{
                                backgroundColor: activeStep >= 0 ? 'rgba(0, 163, 255, 0.15)' : 'transparent',
                                color: activeStep >= 0 ? '#00A3FF' : colors.dim,
                                border: `1px solid ${activeStep >= 0 ? 'rgba(0, 163, 255, 0.4)' : colors.border}`,
                                boxShadow: activeStep >= 0 ? '0 0 15px rgba(0, 163, 255, 0.2)' : 'none'
                            }}
                        >
                            Signal Monitoring
                        </div>
                        <div
                            className="relative p-5 rounded-xl transition-all duration-500"
                            style={{
                                backgroundColor: colors.slate,
                                border: `2px solid ${activeStep >= 0 ? 'rgba(0, 163, 255, 0.5)' : colors.border}`,
                                boxShadow: activeStep >= 0 ? '0 0 40px rgba(0, 163, 255, 0.3)' : 'none'
                            }}
                        >
                            {/* Radar Scanner Effect */}
                            <div className="relative w-20 h-20 flex items-center justify-center">
                                {/* Outer Ring */}
                                <div
                                    className="absolute inset-0 rounded-full border-2 transition-all duration-500"
                                    style={{
                                        borderColor: activeStep >= 0 ? '#00A3FF' : colors.border,
                                        opacity: activeStep >= 0 ? 0.3 : 0.1
                                    }}
                                />
                                {/* Middle Ring */}
                                <div
                                    className="absolute inset-2 rounded-full border-2 transition-all duration-500"
                                    style={{
                                        borderColor: activeStep >= 0 ? '#00A3FF' : colors.border,
                                        opacity: activeStep >= 0 ? 0.5 : 0.1
                                    }}
                                />
                                {/* Inner Ring */}
                                <div
                                    className="absolute inset-4 rounded-full border-2 transition-all duration-500"
                                    style={{
                                        borderColor: activeStep >= 0 ? '#00A3FF' : colors.border,
                                        opacity: activeStep >= 0 ? 0.7 : 0.1
                                    }}
                                />
                                {/* Radar Sweep Line */}
                                {activeStep >= 0 && (
                                    <div
                                        className="absolute w-10 h-0.5 origin-left"
                                        style={{
                                            background: 'linear-gradient(90deg, transparent, #00A3FF)',
                                            left: '50%',
                                            top: '50%',
                                            animation: 'spin 2s linear infinite'
                                        }}
                                    />
                                )}
                                {/* Center Icon */}
                                <Activity
                                    size={24}
                                    style={{
                                        color: activeStep >= 0 ? '#00A3FF' : colors.dim,
                                        filter: activeStep >= 0 ? 'drop-shadow(0 0 8px #00A3FF)' : 'none'
                                    }}
                                    className={activeStep >= 0 ? 'animate-pulse' : ''}
                                />
                            </div>
                            {/* Signal Pulses */}
                            {activeStep >= 1 && (
                                <div className="absolute -right-3 top-1/2 -translate-y-1/2 flex gap-1">
                                    {[0, 1, 2].map((i) => (
                                        <div
                                            key={i}
                                            className="w-2 h-2 rounded-full animate-ping"
                                            style={{
                                                backgroundColor: '#00FF41',
                                                animationDelay: `${i * 300}ms`,
                                                animationDuration: '1.5s'
                                            }}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                        <div className="text-center">
                            <div className="text-xs font-bold" style={{ color: '#00A3FF' }}>Sniper Triggers</div>
                            <div className="text-[10px]" style={{ color: colors.muted }}>24/7 monitoring</div>
                        </div>
                    </div>

                    {/* Arrow 1 */}
                    <div className="hidden lg:flex items-center px-2">
                        <svg width="60" height="24" viewBox="0 0 60 24">
                            <defs>
                                <marker id="arrowhead1" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                                    <path d="M0,0 L8,4 L0,8 Z" fill={activeStep >= 1 ? '#00FF41' : colors.dim} />
                                </marker>
                            </defs>
                            <line
                                x1="0" y1="12" x2="50" y2="12"
                                stroke={activeStep >= 1 ? '#00FF41' : colors.dim}
                                strokeWidth="2"
                                strokeDasharray={activeStep >= 1 ? "none" : "4 4"}
                                markerEnd="url(#arrowhead1)"
                                opacity={activeStep >= 1 ? 1 : 0.4}
                            />
                            {activeStep >= 1 && (
                                <circle r="3" fill="#00FF41">
                                    <animate attributeName="cx" from="0" to="50" dur="1s" repeatCount="indefinite" />
                                    <animate attributeName="cy" values="12" dur="1s" repeatCount="indefinite" />
                                </circle>
                            )}
                        </svg>
                    </div>
                    <div className="lg:hidden">
                        <ArrowRightCircle size={24} className="rotate-90" style={{ color: activeStep >= 1 ? '#00FF41' : colors.dim }} />
                    </div>

                    {/* Step 2: Contextual Interception */}
                    <div className="flex flex-col items-center gap-3 flex-1">
                        <div
                            className="px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
                            style={{
                                backgroundColor: activeStep >= 1 ? 'rgba(0, 255, 65, 0.15)' : 'transparent',
                                color: activeStep >= 1 ? '#00FF41' : colors.dim,
                                border: `1px solid ${activeStep >= 1 ? 'rgba(0, 255, 65, 0.4)' : colors.border}`,
                                boxShadow: activeStep >= 1 ? '0 0 15px rgba(0, 255, 65, 0.2)' : 'none'
                            }}
                        >
                            Contextual Interception
                        </div>
                        <div className="space-y-3">
                            {/* External SDR Profiles */}
                            <div className="flex justify-center gap-2">
                                {[1, 2, 3].map((i) => (
                                    <div
                                        key={i}
                                        className="relative transition-all duration-500"
                                        style={{
                                            opacity: activeStep >= 1 ? 1 : 0.3,
                                            transform: activeStep >= 1 ? 'scale(1)' : 'scale(0.9)',
                                            transitionDelay: `${i * 100}ms`
                                        }}
                                    >
                                        <div
                                            className="w-10 h-10 rounded-full flex items-center justify-center"
                                            style={{
                                                backgroundColor: colors.charcoal,
                                                border: `2px solid ${activeStep >= 1 ? '#00FF41' : colors.border}`,
                                                boxShadow: activeStep >= 1 ? '0 0 15px rgba(0, 255, 65, 0.3)' : 'none'
                                            }}
                                        >
                                            <User size={16} style={{ color: activeStep >= 1 ? '#00FF41' : colors.dim }} />
                                        </div>
                                        {/* Active Sending Indicator */}
                                        {activeStep >= 1 && (
                                            <div
                                                className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 animate-pulse"
                                                style={{
                                                    backgroundColor: '#00FF41',
                                                    borderColor: colors.slate,
                                                    boxShadow: '0 0 8px #00FF41'
                                                }}
                                            />
                                        )}
                                    </div>
                                ))}
                            </div>
                            {/* Connection Grid */}
                            <div className="grid grid-cols-5 gap-1.5">
                                {signalTriggers.map((signal) => {
                                    const isActive = activeStep >= 1;
                                    const isAccepted = activeStep >= 2 && signal.active;

                                    return (
                                        <div
                                            key={signal.id}
                                            className="relative w-7 h-7 rounded-md flex items-center justify-center transition-all duration-500"
                                            style={{
                                                backgroundColor: isAccepted
                                                    ? 'rgba(0, 255, 65, 0.2)'
                                                    : 'rgba(255, 255, 255, 0.03)',
                                                border: `1px solid ${isAccepted ? 'rgba(0, 255, 65, 0.5)' : colors.border}`,
                                                opacity: isActive ? 1 : 0.3,
                                                transform: isActive ? 'scale(1)' : 'scale(0.9)',
                                                transitionDelay: `${signal.delay * 80}ms`,
                                                boxShadow: isAccepted ? '0 0 10px rgba(0, 255, 65, 0.3)' : 'none'
                                            }}
                                        >
                                            {isAccepted ? (
                                                <Check size={12} style={{ color: '#00FF41' }} />
                                            ) : (
                                                <div
                                                    className="w-2 h-2 rounded-full"
                                                    style={{ backgroundColor: colors.dim }}
                                                />
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                        <div className="text-center">
                            <div className="text-xs font-bold" style={{ color: '#00FF41' }}>30-45% Accept Rate</div>
                            <div className="text-[10px]" style={{ color: colors.muted }}>Intent-based targeting</div>
                        </div>
                    </div>

                    {/* Arrow 2 with Filter */}
                    <div className="hidden lg:flex flex-col items-center gap-1 px-2">
                        <svg width="60" height="40" viewBox="0 0 60 40">
                            <defs>
                                <marker id="arrowhead2" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                                    <path d="M0,0 L8,4 L0,8 Z" fill={activeStep >= 2 ? '#00FF41' : colors.dim} />
                                </marker>
                            </defs>
                            {/* Funnel shape */}
                            <path
                                d="M5,8 L25,8 L20,20 L10,20 Z"
                                fill={activeStep >= 2 ? 'rgba(0, 255, 65, 0.15)' : 'transparent'}
                                stroke={activeStep >= 2 ? '#00FF41' : colors.dim}
                                strokeWidth="1.5"
                                opacity={activeStep >= 2 ? 1 : 0.4}
                            />
                            <line
                                x1="25" y1="20" x2="55" y2="20"
                                stroke={activeStep >= 2 ? '#00FF41' : colors.dim}
                                strokeWidth="2"
                                markerEnd="url(#arrowhead2)"
                                opacity={activeStep >= 2 ? 1 : 0.4}
                            />
                            {activeStep >= 2 && (
                                <circle r="3" fill="#00FF41">
                                    <animate attributeName="cx" from="15" to="55" dur="1.5s" repeatCount="indefinite" />
                                    <animate attributeName="cy" values="14;20;20" keyTimes="0;0.3;1" dur="1.5s" repeatCount="indefinite" />
                                </circle>
                            )}
                        </svg>
                        <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: activeStep >= 2 ? '#00FF41' : colors.dim }}>
                            AI Intelligence
                        </span>
                    </div>
                    <div className="lg:hidden flex flex-col items-center gap-1">
                        <Filter size={24} style={{ color: activeStep >= 2 ? '#00FF41' : colors.dim }} />
                        <span className="text-[9px] font-bold" style={{ color: activeStep >= 2 ? '#00FF41' : colors.dim }}>API Intelligence</span>
                    </div>

                    {/* Step 4: High-Value Handoff */}
                    <div className="flex flex-col items-center gap-3 flex-1">
                        <div
                            className="px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
                            style={{
                                backgroundColor: activeStep >= 3 ? 'rgba(0, 255, 65, 0.15)' : 'transparent',
                                color: activeStep >= 3 ? '#00FF41' : colors.dim,
                                border: `1px solid ${activeStep >= 3 ? 'rgba(0, 255, 65, 0.4)' : colors.border}`,
                                boxShadow: activeStep >= 3 ? '0 0 15px rgba(0, 255, 65, 0.2)' : 'none'
                            }}
                        >
                            High-Value Handoff
                        </div>
                        <div
                            className="relative px-5 py-4 rounded-xl transition-all duration-500"
                            style={{
                                backgroundColor: activeStep >= 3 ? 'rgba(0, 255, 65, 0.08)' : colors.slate,
                                border: `2px solid ${activeStep >= 3 ? '#00FF41' : colors.border}`,
                                boxShadow: activeStep >= 3 ? '0 0 40px rgba(0, 255, 65, 0.25)' : 'none'
                            }}
                        >
                            <div className="flex items-center gap-3">
                                <div
                                    className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-sm relative"
                                    style={{
                                        background: activeStep >= 3
                                            ? `linear-gradient(135deg, #00FF41, #00A3FF)`
                                            : colors.charcoal,
                                        color: activeStep >= 3 ? '#0A0A0B' : colors.white,
                                        boxShadow: activeStep >= 3 ? '0 0 20px rgba(0, 255, 65, 0.5)' : 'none'
                                    }}
                                >
                                    YOU
                                    {activeStep >= 3 && (
                                        <div
                                            className="absolute -top-1 -right-1 w-3 h-3 rounded-full border-2 animate-pulse"
                                            style={{
                                                backgroundColor: '#00FF41',
                                                borderColor: colors.slate,
                                                boxShadow: '0 0 10px #00FF41'
                                            }}
                                        />
                                    )}
                                </div>
                                <div>
                                    <div className="text-sm font-bold" style={{ color: colors.white }}>
                                        {activeStep >= 3 ? 'High-Intent Leads' : 'Waiting...'}
                                    </div>
                                    {activeStep >= 3 && (
                                        <div className="flex items-center gap-1.5 mt-1">
                                            <div className="flex -space-x-1.5">
                                                {[1, 2, 3].map((i) => (
                                                    <div
                                                        key={i}
                                                        className="w-5 h-5 rounded-full border flex items-center justify-center"
                                                        style={{
                                                            backgroundColor: '#00FF41',
                                                            borderColor: colors.slate,
                                                            boxShadow: '0 0 8px rgba(0, 255, 65, 0.5)'
                                                        }}
                                                    >
                                                        <Check size={8} style={{ color: '#0A0A0B' }} />
                                                    </div>
                                                ))}
                                            </div>
                                            <span className="text-xs font-bold" style={{ color: '#00FF41' }}>
                                                Ready to close
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>
                            {activeStep >= 3 && (
                                <div
                                    className="absolute -top-2 -right-2 px-2.5 py-1 rounded-full text-xs font-bold animate-pulse"
                                    style={{
                                        backgroundColor: '#00FF41',
                                        color: '#0A0A0B',
                                        boxShadow: '0 0 20px rgba(0, 255, 65, 0.6)'
                                    }}
                                >
                                    5–12
                                </div>
                            )}
                        </div>
                        <div className="text-center">
                            <div className="text-xs font-bold" style={{ color: '#00FF41' }}>15-20% Reply Rate</div>
                            <div className="text-[10px]" style={{ color: colors.muted }}>Only qualified leads</div>
                        </div>
                    </div>
                </div>

                {/* Progress Steps */}
                <div className="mt-8 pt-6 border-t relative" style={{ borderColor: colors.border }}>
                    <div className="flex justify-between items-center">
                        {[
                            { label: '24/7 Signal Monitoring', step: 0, color: '#00A3FF' },
                            { label: 'Contextual Interception', step: 1, color: '#00FF41' },
                            { label: 'Intent Filtering', step: 2, color: '#00FF41' },
                            { label: 'Instant Lead Handoff', step: 3, color: '#00FF41' }
                        ].map((item, i) => (
                            <div key={i} className="flex flex-col items-center gap-2 flex-1">
                                <div
                                    className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-500"
                                    style={{
                                        backgroundColor: activeStep >= item.step ? item.color : colors.charcoal,
                                        color: activeStep >= item.step ? '#0A0A0B' : colors.dim,
                                        boxShadow: activeStep === item.step ? `0 0 20px ${item.color}` : 'none',
                                        border: `2px solid ${activeStep >= item.step ? item.color : colors.border}`
                                    }}
                                >
                                    {i + 1}
                                </div>
                                <span
                                    className="text-[10px] font-bold text-center hidden md:block transition-colors duration-300 uppercase tracking-wider"
                                    style={{ color: activeStep >= item.step ? item.color : colors.dim }}
                                >
                                    {item.label}
                                </span>
                            </div>
                        ))}
                    </div>
                    {/* Progress line */}
                    <div
                        className="absolute top-[30px] left-[16%] right-[16%] h-0.5 -z-10"
                        style={{ backgroundColor: colors.charcoal }}
                    >
                        <div
                            className="h-full transition-all duration-1000 ease-out"
                            style={{
                                width: `${(activeStep / 3) * 100}%`,
                                background: 'linear-gradient(90deg, #00A3FF, #00FF41)',
                                boxShadow: '0 0 10px rgba(0, 255, 65, 0.5)'
                            }}
                        />
                    </div>
                </div>

                {/* Stats Row - Intent-Driven Metrics */}
                <div className="mt-6 grid grid-cols-3 gap-3">
                    {[
                        { label: 'Signal Triggers', value: '10+', subtext: 'Custom monitoring', color: '#00A3FF' },
                        { label: 'Accept Rate', value: '30-45%', subtext: 'Intent-based targeting', color: '#00FF41' },
                        { label: 'High-Intent Leads', value: '5–12', subtext: 'Ready to close', color: '#00FF41' }
                    ].map((stat, i) => (
                        <div
                            key={i}
                            className="text-center p-3 rounded-xl transition-all duration-300 hover:scale-105"
                            style={{
                                backgroundColor: 'rgba(0, 0, 0, 0.4)',
                                border: `1px solid ${stat.color}40`,
                                boxShadow: `0 0 15px ${stat.color}20`
                            }}
                        >
                            <div className="text-xl font-bold" style={{ color: stat.color }}>{stat.value}</div>
                            <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: colors.silver }}>{stat.label}</div>
                            <div className="text-[9px] mt-0.5" style={{ color: colors.muted }}>{stat.subtext}</div>
                        </div>
                    ))}
                </div>

                {/* Pilot Offer Summary */}
                {/*<div*/}
                {/*    className="mt-8 p-6 rounded-2xl border-2"*/}
                {/*    style={{*/}
                {/*        background: 'linear-gradient(135deg, rgba(0, 163, 255, 0.1) 0%, rgba(0, 255, 65, 0.1) 100%)',*/}
                {/*        borderColor: '#00FF41',*/}
                {/*        boxShadow: '0 0 30px rgba(0, 255, 65, 0.2)'*/}
                {/*    }}*/}
                {/*>*/}
                {/*    <div className="text-center">*/}
                {/*        <div className="flex items-center justify-center gap-2 mb-3">*/}
                {/*            <Zap size={20} style={{ color: '#00FF41' }} />*/}
                {/*            <h3 className="text-xl font-bold" style={{ color: colors.white }}>*/}
                {/*                The LinkedIn Intent Strike Pilot*/}
                {/*            </h3>*/}
                {/*        </div>*/}
                {/*        <div className="flex items-center justify-center gap-6 text-sm">*/}
                {/*            <div className="flex items-center gap-2">*/}
                {/*                <Clock size={16} style={{ color: '#00A3FF' }} />*/}
                {/*                <span className="font-semibold" style={{ color: colors.silver }}>*/}
                {/*                    14-Day Sprint*/}
                {/*                </span>*/}
                {/*            </div>*/}
                {/*            <div*/}
                {/*                className="w-1 h-1 rounded-full"*/}
                {/*                style={{ backgroundColor: colors.muted }}*/}
                {/*            />*/}
                {/*            <div className="flex items-center gap-2">*/}
                {/*                <DollarSign size={16} style={{ color: '#00FF41' }} />*/}
                {/*                <span className="font-bold text-lg" style={{ color: '#00FF41' }}>*/}
                {/*                    $1,000*/}
                {/*                </span>*/}
                {/*                <span className="text-xs" style={{ color: colors.muted }}>*/}
                {/*                    One-Time*/}
                {/*                </span>*/}
                {/*            </div>*/}
                {/*        </div>*/}
                {/*    </div>*/}
                {/*</div>*/}
            </div>
        </div>
    );
};

const GramFunnelsLanding = () => {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [user, setUser] = useState<any>(null);

    useEffect(() => {
        const checkAuth = async () => {
            try {
                const currentUser = await authUtils.getCurrentUser();
                if (currentUser) {
                    setUser(currentUser);
                    setIsAuthenticated(true);
                }
            } catch (error) {
                console.error('Auth check error:', error);
            }
        };
        checkAuth();
    }, []);

    const handleStartPilot = () => {
        window.open('https://buy.stripe.com/14A14fdut2d01248o5fEk0e', '_blank');
    };

    const scrollToSection = (id: string) => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
        setIsMenuOpen(false);
    };

    const deliverables = [
        {
            icon: Target,
            title: "Real-Time Signal Monitoring",
            description: "We watch LinkedIn 24/7 for buying signals-competitor engagement, keyword discussions, job changes-so you strike while the iron is hot."
        },
        {
            icon: Activity,
            title: "AI-Powered Intent Scoring",
            description: "Not all signals are created equal. Our AI ranks prospects by buying intent so you focus on the hottest leads first."
        },
        {
            icon: Users,
            title: "External SDR Infrastructure",
            description: "All outreach executed from dedicated scout accounts-not your personal profile. Zero risk to your LinkedIn reputation."
        },
        {
            icon: MessageSquare,
            title: "Context-Aware Messaging",
            description: "No generic templates. Every message references their recent activity-because timing without relevance is just spam."
        },
        {
            icon: Filter,
            title: "Daily Intent Filtering",
            description: "We screen out 'Not Interested' replies and noise. You only engage when someone shows genuine buying intent."
        },
        {
            icon: FileText,
            title: "The Warm Handoff",
            description: "Interested leads delivered with full context, conversation history, and activity timeline. You close. We hunt."
        }
    ];

    const processSteps = [
        {
            step: "01",
            title: "Signal Mapping",
            description: "We define your ICP's digital fingerprint: which competitors they follow, what keywords trigger buying intent, what job changes signal budget availability, which influencers they engage with. This isn't targeting. This is behavioral profiling."
        },
        {
            step: "02",
            title: "Live Monitoring",
            description: "Our system watches LinkedIn in real-time for comments on competitor posts (they're shopping), engagement with industry keywords (they're researching), new role announcements <90 days (they're building a stack), and 'looking for recommendations' posts (they're ready to buy). When someone raises their hand, we see it."
        },
        {
            step: "03",
            title: "Rapid Signal-Match Outreach",
            description: "Within 24 hours of detecting a signal, we strike with personalized messages referencing their recent activity, sent from external SDR profiles (not your account), timed to catch them while the problem is fresh. This is why our reply rates are 6x higher than cold outreach."
        },
        {
            step: "04",
            title: "The High-Value Handoff",
            description: "We filter replies for genuine interest, then hand you warm conversations (not cold leads) with full context on what triggered the outreach, activity history showing their buyer journey, and only prospects who replied with interest. You close. We hunt."
        }
    ];

    const safetyPoints = [
        "Your personal LinkedIn profile is never touched.",
        "No password or access required to your account.",
        "Zero risk of restrictions or bans on your main handle.",
        "All outreach executed through external SDR infrastructure."
    ];

    const antiSalesPoints = [
        "NOT a long-term contract. (14 days, then you decide.)",
        "NOT a guarantee of meetings or sales. (It's a data test.)",
        "NOT a mass blast. (We target specific ICPs with personalized copy.)"
    ];

    return (
        <div className="relative min-h-screen" style={{ backgroundColor: colors.void }}>
            {/* Premium gradient overlay */}
            <div
                className="pointer-events-none fixed inset-0"
                style={{
                    background: 'radial-gradient(ellipse at 50% 0%, rgba(0, 102, 255, 0.08) 0%, transparent 50%)'
                }}
            />

            <div className="relative z-10">
                {/* Navbar */}
                <nav
                    className="sticky top-0 z-50 px-6 py-4"
                    style={{
                        background: 'rgba(10, 10, 11, 0.85)',
                        backdropFilter: 'blur(20px)',
                        borderBottom: `1px solid ${colors.border}`
                    }}
                >
                    <div className="mx-auto flex max-w-6xl items-center justify-between">
                        <div className="flex items-center gap-3">
                            <img className="h-9 w-9 rounded-lg" src="/logo.png" alt="GramFunnels" />
                            <span className="text-lg font-semibold tracking-tight" style={{ color: colors.white }}>
                                Gram<span style={{ color: colors.electricBlue }}>Funnels</span>
                            </span>
                        </div>

                        <div className="hidden items-center gap-10 md:flex">
                            <button
                                onClick={() => scrollToSection('deliverables')}
                                className="text-sm font-medium transition-colors duration-200 hover:text-white"
                                style={{ color: colors.muted }}
                            >
                                Deliverables
                            </button>
                            <button
                                onClick={() => scrollToSection('process')}
                                className="text-sm font-medium transition-colors duration-200 hover:text-white"
                                style={{ color: colors.muted }}
                            >
                                Process
                            </button>
                            <button
                                onClick={() => scrollToSection('pricing')}
                                className="text-sm font-medium transition-colors duration-200 hover:text-white"
                                style={{ color: colors.muted }}
                            >
                                Pricing
                            </button>
                        </div>

                        <div className="hidden items-center gap-4 md:flex">
                            {isAuthenticated ? (
                                <a
                                    href="/dashboard"
                                    className="rounded-lg px-5 py-2.5 text-sm font-semibold transition-all duration-200"
                                    style={{
                                        backgroundColor: colors.electricBlue,
                                        color: colors.white,
                                        boxShadow: `0 4px 20px ${colors.electricBlueGlow}`
                                    }}
                                >
                                    Dashboard
                                </a>
                            ) : (
                                <>
                                    <a
                                        href="/login"
                                        className="text-sm font-medium transition-colors duration-200 hover:text-white"
                                        style={{ color: colors.muted }}
                                    >
                                        Client Login
                                    </a>
                                    <button
                                        onClick={handleStartPilot}
                                        className="rounded-lg px-5 py-2.5 text-sm font-semibold transition-all duration-200 hover:scale-[1.02]"
                                        style={{
                                            backgroundColor: colors.electricBlue,
                                            color: colors.white,
                                            boxShadow: `0 4px 20px ${colors.electricBlueGlow}`
                                        }}
                                    >
                                        Deploy Pilot Sprint
                                    </button>
                                </>
                            )}
                        </div>

                        <button
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg md:hidden"
                            style={{ border: `1px solid ${colors.border}`, color: colors.white }}
                            onClick={() => setIsMenuOpen(!isMenuOpen)}
                        >
                            {isMenuOpen ? <X size={18} /> : <Menu size={18} />}
                        </button>
                    </div>

                    {/* Mobile Menu */}
                    {isMenuOpen && (
                        <div
                            className="mt-4 space-y-4 rounded-xl border p-5 md:hidden"
                            style={{
                                backgroundColor: colors.obsidian,
                                borderColor: colors.border
                            }}
                        >
                            <div className="flex flex-col gap-3">
                                {[
                                    { id: 'deliverables', label: 'Deliverables' },
                                    { id: 'process', label: 'Process' },
                                    { id: 'pricing', label: 'Pricing' }
                                ].map((link) => (
                                    <button
                                        key={link.id}
                                        onClick={() => scrollToSection(link.id)}
                                        className="text-sm font-medium py-2 text-left"
                                        style={{ color: colors.silver }}
                                    >
                                        {link.label}
                                    </button>
                                ))}
                            </div>
                            <div className="flex flex-col gap-3 pt-3 border-t" style={{ borderColor: colors.border }}>
                                {isAuthenticated ? (
                                    <a
                                        href="/dashboard"
                                        className="rounded-lg px-5 py-3 text-center text-sm font-semibold"
                                        style={{ backgroundColor: colors.electricBlue, color: colors.white }}
                                    >
                                        Dashboard
                                    </a>
                                ) : (
                                    <>
                                        <a
                                            href="/login"
                                            className="text-sm font-medium py-2 text-center"
                                            style={{ color: colors.muted }}
                                        >
                                            Client Login
                                        </a>
                                        <button
                                            onClick={handleStartPilot}
                                            className="rounded-lg px-5 py-3 text-sm font-semibold"
                                            style={{ backgroundColor: colors.electricBlue, color: colors.white }}
                                        >
                                            Deploy Pilot Sprint
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    )}
                </nav>

                <main>
                    {/* Hero Section */}
                    <section className="relative px-6 pt-16 pb-16 md:pt-20 md:pb-20">
                        <div className="mx-auto max-w-6xl">
                            <div className="text-center">
                                {/* Data Badge */}
                                <div
                                    className="mb-8 inline-flex items-center gap-3 rounded-full px-5 py-2.5"
                                    style={{
                                        background: 'linear-gradient(135deg, rgba(0, 102, 255, 0.15) 0%, rgba(0, 102, 255, 0.05) 100%)',
                                        border: `1px solid ${colors.electricBlueBorder}`,
                                        boxShadow: '0 4px 24px rgba(0, 102, 255, 0.1)'
                                    }}
                                >
                                    <span className="text-sm font-semibold" style={{ color: colors.electricBlue }}>
                                        Zero Spam
                                    </span>
                                    <span style={{ color: colors.dim }}>·</span>
                                    <span className="text-sm font-semibold" style={{ color: colors.electricBlue }}>
                                        Zero Account Risk
                                    </span>
                                    <span style={{ color: colors.dim }}>·</span>
                                    <span className="text-sm font-semibold" style={{ color: colors.electricBlue }}>
                                        Just Timing Advantage
                                    </span>
                                </div>

                                {/* Headline */}
                                <h1
                                    className="text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl md:text-6xl lg:text-7xl"
                                    style={{ color: colors.white }}
                                >
                                    Intercept Buyers While<br />
                                    <span style={{ color: colors.electricBlue }}>They're Raising Their Hand.</span>
                                </h1>

                                {/* Subheadline */}
                                <p
                                    className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed md:text-xl"
                                    style={{ color: colors.muted }}
                                >
                                    GramFunnels monitors LinkedIn in real-time for buying signals-competitor engagement, keyword-rich discussions, new role announcements-
                                    <span style={{ color: colors.silver }}> then strikes with precision outreach before your competition even knows they exist.</span>
                                </p>

                                {/* CTAs */}
                                <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-center">
                                    <button
                                        onClick={() => scrollToSection('pricing')}
                                        className="group inline-flex items-center justify-center gap-2 rounded-xl px-8 py-4 text-base font-semibold transition-all duration-300 hover:scale-[1.02]"
                                        style={{
                                            backgroundColor: colors.electricBlue,
                                            color: colors.white,
                                            boxShadow: '0 20px 50px rgba(0, 102, 255, 0.35)'
                                        }}
                                    >
                                        Start Your Intent Strike Pilot
                                        <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                                    </button>
                                    <button
                                        onClick={() => scrollToSection('process')}
                                        className="inline-flex items-center justify-center gap-2 rounded-xl px-8 py-4 text-base font-semibold transition-all duration-200 hover:bg-white/5"
                                        style={{
                                            backgroundColor: 'transparent',
                                            color: colors.silver,
                                            border: `1px solid ${colors.border}`
                                        }}
                                    >
                                        How Intent Interception Works
                                    </button>
                                </div>
                            </div>

                            {/* Animated Flow Visualization */}
                            <SDRFlowVisualization />
                        </div>
                    </section>

                    {/* Old Way vs Intent Strike Section */}
                    <section className="px-6 py-24" style={{ backgroundColor: colors.obsidian }}>
                        <div className="mx-auto max-w-6xl">
                            <div className="text-center mb-12">
                                <span
                                    className="text-xs font-semibold uppercase tracking-[0.2em]"
                                    style={{ color: colors.gold }}
                                >
                                    THE OLD WAY IS DEAD
                                </span>
                                <h2
                                    className="mt-4 text-3xl font-bold md:text-4xl lg:text-5xl"
                                    style={{ color: colors.white }}
                                >
                                    Cold Outreach Died When LinkedIn<br />Started Banning Accounts.
                                </h2>
                                <p
                                    className="mt-4 text-lg"
                                    style={{ color: colors.muted }}
                                >
                                    Intent-Driven Interception just got started.
                                </p>
                            </div>

                            <div className="grid md:grid-cols-2 gap-8">
                                {/* Old Cold Outreach */}
                                <div
                                    className="rounded-2xl border p-8 md:p-10"
                                    style={{
                                        background: 'linear-gradient(180deg, rgba(239, 68, 68, 0.05) 0%, rgba(239, 68, 68, 0.01) 100%)',
                                        borderColor: 'rgba(239, 68, 68, 0.2)',
                                        boxShadow: '0 20px 40px rgba(0, 0, 0, 0.3)'
                                    }}
                                >
                                    <h3 className="text-2xl font-bold mb-6" style={{ color: colors.white }}>
                                        "Old Cold Outreach"
                                    </h3>
                                    <ul className="space-y-4">
                                        {[
                                            'Blast 500 strangers per week',
                                            '2-4% reply rates (mostly "not interested")',
                                            'Your account flagged after 100 connection requests',
                                            'Generic messaging that screams "automation"',
                                            'No context. No timing. Just hope.'
                                        ].map((item, i) => (
                                            <li key={i} className="flex items-start gap-3">
                                                <XIcon size={20} style={{ color: colors.error }} className="flex-shrink-0 mt-0.5" />
                                                <span className="text-base" style={{ color: colors.silver }}>{item}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                {/* The Intent Strike */}
                                <div
                                    className="rounded-2xl border p-8 md:p-10"
                                    style={{
                                        background: 'linear-gradient(180deg, rgba(0, 210, 106, 0.08) 0%, rgba(0, 210, 106, 0.02) 100%)',
                                        borderColor: 'rgba(0, 210, 106, 0.3)',
                                        boxShadow: '0 20px 40px rgba(0, 210, 106, 0.1)'
                                    }}
                                >
                                    <h3 className="text-2xl font-bold mb-6" style={{ color: colors.white }}>
                                        "The Intent Strike"
                                    </h3>
                                    <ul className="space-y-4">
                                        {[
                                            'Target 50-100 high-signal prospects per week',
                                            '15-25% engagement rates (they\'re already interested)',
                                            'External SDR profiles handle all outreach (zero risk to you)',
                                            'Context-aware messaging based on their recent activity',
                                            'Perfect timing. Perfect relevance. Perfect safety.'
                                        ].map((item, i) => (
                                            <li key={i} className="flex items-start gap-3">
                                                <CheckCircle size={20} style={{ color: colors.success }} className="flex-shrink-0 mt-0.5" />
                                                <span className="text-base" style={{ color: colors.silver }}>{item}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>

                            <div className="mt-12 text-center">
                                <p className="text-xl leading-relaxed" style={{ color: colors.silver }}>
                                    The difference? <span className="font-bold" style={{ color: colors.electricBlue }}>You're not interrupting strangers.</span><br />
                                    You're intercepting buyers who already care about what you sell.
                                </p>
                            </div>
                        </div>
                    </section>

                    {/* Deliverables Section */}
                    <section id="deliverables" className="px-6 py-24" style={{ backgroundColor: colors.void }}>
                        <div className="mx-auto max-w-6xl">
                            <div className="text-center mb-16">
                                <span
                                    className="text-xs font-semibold uppercase tracking-[0.2em]"
                                    style={{ color: colors.gold }}
                                >
                                    THE INTENT ADVANTAGE
                                </span>
                                <h2
                                    className="mt-4 text-3xl font-bold md:text-4xl lg:text-5xl"
                                    style={{ color: colors.white }}
                                >
                                    How We Find Buyers<br />Before They Find You
                                </h2>
                            </div>

                            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                                {deliverables.map((item, index) => {
                                    const Icon = item.icon;
                                    return (
                                        <div
                                            key={index}
                                            className="group rounded-2xl border p-8 transition-all duration-300 hover:border-[rgba(0,102,255,0.3)]"
                                            style={{
                                                backgroundColor: colors.slate,
                                                borderColor: colors.border
                                            }}
                                        >
                                            <div
                                                className="inline-flex h-12 w-12 items-center justify-center rounded-xl mb-6 transition-all duration-300 group-hover:scale-110"
                                                style={{
                                                    background: 'linear-gradient(135deg, rgba(0, 102, 255, 0.15) 0%, rgba(0, 102, 255, 0.05) 100%)',
                                                    boxShadow: '0 4px 20px rgba(0, 102, 255, 0.1)'
                                                }}
                                            >
                                                <Icon size={24} style={{ color: colors.electricBlue }} />
                                            </div>
                                            <h3 className="text-lg font-bold mb-3" style={{ color: colors.white }}>
                                                {item.title}
                                            </h3>
                                            <p className="text-base leading-relaxed" style={{ color: colors.muted }}>
                                                {item.description}
                                            </p>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </section>

                    {/* Process Section */}
                    <section id="process" className="px-6 py-24" style={{ backgroundColor: colors.obsidian }}>
                        <div className="mx-auto max-w-5xl">
                            <div className="text-center mb-16">
                                <span
                                    className="text-xs font-semibold uppercase tracking-[0.2em]"
                                    style={{ color: colors.gold }}
                                >
                                    THE INTENT STRIKE SYSTEM
                                </span>
                                <h2
                                    className="mt-4 text-3xl font-bold md:text-4xl lg:text-5xl"
                                    style={{ color: colors.white }}
                                >
                                    We Don't Guess Who's Interested.<br />We Monitor LinkedIn Until They Tell Us.
                                </h2>
                            </div>

                            <div className="space-y-6">
                                {processSteps.map((item, index) => (
                                    <div
                                        key={index}
                                        className="group relative rounded-2xl border p-8 transition-all duration-300 hover:border-[rgba(0,102,255,0.2)]"
                                        style={{
                                            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.02) 0%, rgba(255, 255, 255, 0.01) 100%)',
                                            borderColor: colors.border
                                        }}
                                    >
                                        <div className="flex flex-col md:flex-row md:items-start gap-6">
                                            <div
                                                className="flex-shrink-0 inline-flex h-14 w-14 items-center justify-center rounded-xl text-lg font-bold"
                                                style={{
                                                    backgroundColor: colors.electricBlue,
                                                    color: colors.white,
                                                    boxShadow: '0 8px 24px rgba(0, 102, 255, 0.3)'
                                                }}
                                            >
                                                {item.step}
                                            </div>
                                            <div>
                                                <h3 className="text-xl font-bold mb-2" style={{ color: colors.white }}>
                                                    {item.title}
                                                </h3>
                                                <p className="text-base leading-relaxed" style={{ color: colors.muted }}>
                                                    {item.description}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* Safety Protocol Section */}
                    <section className="px-6 py-24" style={{ backgroundColor: colors.void }}>
                        <div className="mx-auto max-w-4xl">
                            <div
                                className="rounded-3xl border p-10 md:p-14"
                                style={{
                                    background: `linear-gradient(180deg, ${colors.successGlow} 0%, rgba(0, 210, 106, 0.02) 100%)`,
                                    borderColor: 'rgba(0, 210, 106, 0.2)',
                                    boxShadow: '0 40px 80px rgba(0, 0, 0, 0.3)'
                                }}
                            >
                                <div className="flex flex-col md:flex-row md:items-start gap-6 mb-10">
                                    <div
                                        className="flex-shrink-0 inline-flex h-14 w-14 items-center justify-center rounded-xl"
                                        style={{
                                            backgroundColor: 'rgba(0, 210, 106, 0.15)',
                                            boxShadow: '0 8px 24px rgba(0, 210, 106, 0.2)'
                                        }}
                                    >
                                        <ShieldCheck size={28} style={{ color: colors.success }} />
                                    </div>
                                    <div>
                                        <h2 className="text-2xl font-bold md:text-3xl lg:text-4xl" style={{ color: colors.white }}>
                                            Safety First: External Execution
                                        </h2>
                                        <p className="mt-3 text-lg" style={{ color: colors.muted }}>
                                            Your account is never at risk. Here's how we protect you.
                                        </p>
                                    </div>
                                </div>

                                <div className="grid gap-4 md:grid-cols-2">
                                    {safetyPoints.map((point, index) => (
                                        <div
                                            key={index}
                                            className="flex items-center gap-4 rounded-xl p-5"
                                            style={{
                                                backgroundColor: 'rgba(0, 0, 0, 0.2)',
                                                border: `1px solid ${colors.border}`
                                            }}
                                        >
                                            <CheckCircle size={20} style={{ color: colors.success }} className="flex-shrink-0" />
                                            <span className="text-base font-medium" style={{ color: colors.silver }}>
                                                {point}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Anti-Sales Pitch Section */}
                    <section className="px-6 py-20" style={{ backgroundColor: colors.obsidian }}>
                        <div className="mx-auto max-w-3xl">
                            <div
                                className="rounded-2xl border-2 p-8 md:p-10"
                                style={{
                                    background: `linear-gradient(180deg, ${colors.warningGlow} 0%, rgba(245, 158, 11, 0.02) 100%)`,
                                    borderColor: 'rgba(245, 158, 11, 0.3)'
                                }}
                            >
                                <div className="flex items-center gap-3 mb-8">
                                    <div
                                        className="h-2.5 w-2.5 rounded-full animate-pulse"
                                        style={{ backgroundColor: colors.warning }}
                                    />
                                    <span className="text-xs font-bold uppercase tracking-[0.15em]" style={{ color: colors.warning }}>
                                        What This Is NOT
                                    </span>
                                </div>

                                <div className="space-y-5">
                                    {antiSalesPoints.map((point, index) => (
                                        <div key={index} className="flex items-start gap-4">
                                            <X size={20} style={{ color: colors.dim }} className="flex-shrink-0 mt-0.5" />
                                            <span className="text-lg" style={{ color: colors.silver }}>
                                                {point}
                                            </span>
                                        </div>
                                    ))}
                                </div>

                                <div
                                    className="mt-8 pt-6 border-t"
                                    style={{ borderColor: 'rgba(245, 158, 11, 0.15)' }}
                                >
                                    <p className="text-base" style={{ color: colors.muted }}>
                                        This is a signal test. You get data, not promises. If the data shows outbound works for your offer, you can scale. If not, you learned that for $500.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* What Happens After Section */}
                    <section className="px-6 py-24" style={{ backgroundColor: colors.void }}>
                        <div className="mx-auto max-w-5xl">
                            <div className="text-center mb-16">
                                <span
                                    className="text-xs font-semibold uppercase tracking-[0.2em]"
                                    style={{ color: colors.gold }}
                                >
                                    After The Sprint
                                </span>
                                <h2
                                    className="mt-4 text-3xl font-bold md:text-4xl lg:text-5xl"
                                    style={{ color: colors.white }}
                                >
                                    What Happens After the Pilot
                                </h2>
                                <p
                                    className="mt-4 text-lg"
                                    style={{ color: colors.muted }}
                                >
                                    After the 14-day pilot, you choose what makes sense - no pressure.
                                </p>
                            </div>

                            <div className="grid gap-6 md:grid-cols-3">
                                {/* Option 1: Exit Clean */}
                                <div
                                    className="relative rounded-2xl border p-8 transition-all duration-300 hover:border-[rgba(255,255,255,0.15)]"
                                    style={{
                                        backgroundColor: colors.slate,
                                        borderColor: colors.border
                                    }}
                                >
                                    <div
                                        className="inline-flex h-12 w-12 items-center justify-center rounded-xl mb-6"
                                        style={{
                                            backgroundColor: 'rgba(255, 255, 255, 0.05)',
                                            border: `1px solid ${colors.border}`
                                        }}
                                    >
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={colors.silver} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M18 6L6 18M6 6l12 12" />
                                        </svg>
                                    </div>
                                    <h3 className="text-xl font-bold mb-3" style={{ color: colors.white }}>
                                        Exit Clean
                                    </h3>
                                    <p className="text-base leading-relaxed" style={{ color: colors.muted }}>
                                        Keep any interested leads. No follow-ups. No lock-in. Walk away with your data.
                                    </p>
                                    <div
                                        className="mt-6 pt-4 border-t"
                                        style={{ borderColor: colors.border }}
                                    >
                                        <span className="text-sm font-medium" style={{ color: colors.dim }}>
                                            No commitment required
                                        </span>
                                    </div>
                                </div>

                                {/* Option 2: Continue Monthly */}
                                <div
                                    className="relative rounded-2xl border p-8 transition-all duration-300 hover:border-[rgba(0,102,255,0.4)]"
                                    style={{
                                        backgroundColor: colors.slate,
                                        borderColor: colors.electricBlueBorder
                                    }}
                                >
                                    {/* Popular badge */}
                                    <div
                                        className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider"
                                        style={{
                                            backgroundColor: colors.electricBlue,
                                            color: colors.white,
                                            boxShadow: `0 4px 12px ${colors.electricBlueGlow}`
                                        }}
                                    >
                                        Most Popular
                                    </div>
                                    <div
                                        className="inline-flex h-12 w-12 items-center justify-center rounded-xl mb-6"
                                        style={{
                                            background: `linear-gradient(135deg, ${colors.electricBlueLight} 0%, rgba(0, 102, 255, 0.05) 100%)`,
                                            boxShadow: `0 4px 20px ${colors.electricBlueGlow}`
                                        }}
                                    >
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={colors.electricBlue} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            <path d="M9 12l2 2 4-4" />
                                        </svg>
                                    </div>
                                    <h3 className="text-xl font-bold mb-3" style={{ color: colors.white }}>
                                        Continue Monthly
                                    </h3>
                                    <p className="text-base leading-relaxed" style={{ color: colors.muted }}>
                                        We keep running outbound using the same SDR infrastructure. Consistent pipeline.
                                    </p>
                                    <div
                                        className="mt-6 pt-4 border-t"
                                        style={{ borderColor: colors.border }}
                                    >
                                        <span className="text-sm font-medium" style={{ color: colors.electricBlue }}>
                                            Cancel anytime
                                        </span>
                                    </div>
                                </div>

                                {/* Option 3: Upgrade to Full DFY */}
                                <div
                                    className="relative rounded-2xl border p-8 transition-all duration-300 hover:border-[rgba(0,210,106,0.4)]"
                                    style={{
                                        backgroundColor: colors.slate,
                                        borderColor: 'rgba(0, 210, 106, 0.25)'
                                    }}
                                >
                                    <div
                                        className="inline-flex h-12 w-12 items-center justify-center rounded-xl mb-6"
                                        style={{
                                            backgroundColor: 'rgba(0, 210, 106, 0.1)',
                                            boxShadow: '0 4px 20px rgba(0, 210, 106, 0.15)'
                                        }}
                                    >
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={colors.success} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                                        </svg>
                                    </div>
                                    <h3 className="text-xl font-bold mb-3" style={{ color: colors.white }}>
                                        Upgrade to Full DFY
                                    </h3>
                                    <p className="text-base leading-relaxed" style={{ color: colors.muted }}>
                                        We scale volume, add reply handling, and optimize for bookings. Full done-for-you.
                                    </p>
                                    <div
                                        className="mt-6 pt-4 border-t"
                                        style={{ borderColor: colors.border }}
                                    >
                                        <span className="text-sm font-medium" style={{ color: colors.success }}>
                                            Maximum results
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Bottom note */}
                            <div className="mt-12 text-center">
                                <p className="text-base" style={{ color: colors.muted }}>
                                    Your call. We'll share results + recommendations at the end of the sprint.
                                </p>
                            </div>
                        </div>
                    </section>

                    {/* Pricing Section */}
                    <section id="pricing" className="px-6 py-24" style={{ backgroundColor: colors.obsidian }}>
                        <div className="mx-auto max-w-lg">
                            <div className="text-center mb-12">
                                <span
                                    className="text-xs font-semibold uppercase tracking-[0.2em]"
                                    style={{ color: colors.gold }}
                                >
                                    Investment
                                </span>
                                <h2
                                    className="mt-4 text-3xl font-bold md:text-4xl"
                                    style={{ color: colors.white }}
                                >
                                    Start With The Intent Strike Pilot
                                </h2>
                            </div>

                            <div
                                className="relative rounded-3xl border overflow-hidden"
                                style={{
                                    background: 'linear-gradient(180deg, rgba(0, 102, 255, 0.08) 0%, rgba(10, 10, 11, 0.95) 100%)',
                                    borderColor: colors.electricBlueBorder,
                                    boxShadow: '0 40px 100px rgba(0, 102, 255, 0.15)'
                                }}
                            >
                                {/* Glow effect */}
                                <div
                                    className="absolute top-0 left-1/2 -translate-x-1/2 h-px w-2/3"
                                    style={{
                                        background: 'linear-gradient(90deg, transparent, rgba(0, 102, 255, 0.5), transparent)'
                                    }}
                                />

                                <div className="p-10 md:p-12">
                                    {/* Price */}
                                    <div className="text-center mb-10">
                                        <div className="flex items-baseline justify-center gap-2">
                                            <span className="text-6xl font-bold" style={{ color: colors.white }}>
                                                $1,000
                                            </span>
                                            <span className="text-xl" style={{ color: colors.muted }}>
                                                one-time
                                            </span>
                                        </div>
                                        <p className="mt-3 text-sm" style={{ color: colors.muted }}>
                                            14-day sprint. No recurring fees. No hidden costs.
                                        </p>
                                    </div>

                                    {/* Divider */}
                                    <div className="h-px w-full mb-10" style={{ backgroundColor: colors.border }} />

                                    {/* Inclusions */}
                                    <ul className="space-y-4 mb-10">
                                        {[
                                            "Full signal mapping session (we define your ICP's digital fingerprint)",
                                            "14 days of live monitoring across all signal types",
                                            "300-500 high-signal prospects contacted via external SDR infrastructure",
                                            "Personalized, context-aware messaging (no generic templates)",
                                            "Daily intent filtering (we screen out noise and 'not interested' replies)",
                                            "Warm handoff of interested conversations",
                                            "Full activity + intent report delivered at end of sprint",
                                            "Zero risk to your LinkedIn account (external profiles only)"
                                        ].map((item, index) => (
                                            <li key={index} className="flex items-center gap-4">
                                                <div
                                                    className="flex h-6 w-6 items-center justify-center rounded-full flex-shrink-0"
                                                    style={{ backgroundColor: 'rgba(0, 102, 255, 0.15)' }}
                                                >
                                                    <CheckCircle size={14} style={{ color: colors.electricBlue }} />
                                                </div>
                                                <span className="text-base" style={{ color: colors.silver }}>
                                                    {item}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>

                                    {/* CTA */}
                                    <button
                                        onClick={handleStartPilot}
                                        className="group w-full rounded-xl py-5 text-base font-semibold transition-all duration-300 hover:scale-[1.02] flex items-center justify-center gap-2"
                                        style={{
                                            backgroundColor: colors.electricBlue,
                                            color: colors.white,
                                            boxShadow: '0 20px 50px rgba(0, 102, 255, 0.35)'
                                        }}
                                    >
                                        Deploy Your Intent Strike Pilot
                                        <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                                    </button>

                                    <p className="mt-5 text-center text-sm" style={{ color: colors.dim }}>
                                        After the pilot, you decide: walk away clean, continue monthly, or scale to full DFY.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </section>
                </main>

                {/* Footer */}
                <footer
                    className="px-6 py-12"
                    style={{
                        backgroundColor: colors.void,
                        borderTop: `1px solid ${colors.border}`
                    }}
                >
                    <div className="mx-auto max-w-6xl">
                        <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
                            <div className="flex items-center gap-3">
                                <img src="/logo.png" alt="GramFunnels" className="h-8 w-8 rounded-lg" />
                                <span className="text-base font-semibold" style={{ color: colors.white }}>
                                    GramFunnels
                                </span>
                            </div>

                            <div className="flex items-center gap-6 text-sm">
                                <a href="/login" className="transition-colors hover:text-white" style={{ color: colors.muted }}>
                                    Client Login
                                </a>
                                <a href="/privacy" className="transition-colors hover:text-white" style={{ color: colors.muted }}>
                                    Privacy
                                </a>
                            </div>

                            <p className="text-sm" style={{ color: colors.dim }}>
                                © {new Date().getFullYear()} GramFunnels. All rights reserved.
                            </p>
                        </div>
                    </div>
                </footer>
            </div>

            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

                * {
                    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                }

                @keyframes float {
                    0%, 100% { transform: translateY(0); }
                    50% { transform: translateY(-10px); }
                }

                @keyframes pulse-glow {
                    0%, 100% { box-shadow: 0 0 20px rgba(0, 255, 65, 0.3); }
                    50% { box-shadow: 0 0 40px rgba(0, 255, 65, 0.5); }
                }

                @keyframes spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
            `}</style>
        </div>
    );
};

export default GramFunnelsLanding;
